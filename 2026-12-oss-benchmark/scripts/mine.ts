/**
 * Automated OSS PR miner for `2026-12-oss-benchmark`.
 *
 * Two strictly separate modes:
 * 1. `representative`: Walks recent merged PRs chronologically and applies OBJECTIVE diff filters
 *    (code files, 40–500 additions, <=15 files, not revert/deps/docs-only) BEFORE inspecting any
 *    rival bot comments. Captures whatever reviews the rival bots posted at the earliest reviewed head.
 * 2. `target`: Mines an explicit list of PRs (either `escaped` post-merge fix PRs or `rival-challenge`
 *    hard cases), always tagging `mode=target` so they are never blended into representative scores.
 *
 * Read-only against GitHub (`gh api`); no LLM calls.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ghJson, ghPaginate } from "../../scripts/gh.ts";
import { extractDisclosedModel, identifyRivalBot, sanitizeForBlindJudge } from "./bots.ts";
import { sanitizePrMetadata } from "./run.ts";
import type { BenchmarkMode, CapturedBotReview, ManifestRow, NormalizedFinding, PrMetadata, RivalBot, TargetKind } from "./types.ts";

export interface RepresentativeFilter {
  minAdditions: number;
  maxAdditions: number;
  maxFiles: number;
  maxPrsPerRepo: number;
}

export const DEFAULT_REP_FILTER: RepresentativeFilter = {
  minAdditions: 40,
  maxAdditions: 500,
  maxFiles: 15,
  maxPrsPerRepo: 5,
};

const NON_CODE_FILE = /\.(?:md|mdx|txt|json|yaml|yml|toml|lock|svg|png|jpg|jpeg|gif|ico|snap|css|scss|less)$/i;
const GENERATED_OR_LOCK = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lock|go\.sum|Cargo\.lock|dist\/|build\/|__snapshots__\/|generated\/)/i;
const SKIP_TITLE = /^(?:chore(?:\(deps(?:-dev)?\))?:|build\(deps\):|bump\s|revert\s|docs(?:\([^)]+\))?:|release\b|v?\d+\.\d+\.\d+)/i;

export interface PrSummary {
  number: number;
  title: string;
  body?: string | null;
  html_url: string;
  merged_at: string | null;
  base: { sha: string; ref: string };
  head: { sha: string };
  additions: number;
  deletions: number;
  changed_files: number;
}

export interface PrFile {
  filename: string;
  additions: number;
  deletions: number;
  status: string;
}

/**
 * Pure objective eligibility check for `representative` mode.
 * MUST NOT look at any bot comments, reviews, or finding counts.
 */
export function isEligibleRepresentativePr(
  pr: Pick<PrSummary, "title" | "merged_at" | "additions" | "changed_files">,
  files: PrFile[],
  filter: RepresentativeFilter = DEFAULT_REP_FILTER,
): { ok: boolean; reason: string } {
  if (!pr.merged_at) return { ok: false, reason: "not merged" };
  if (SKIP_TITLE.test(pr.title.trim())) return { ok: false, reason: "chore/deps/docs/revert title" };
  if (pr.changed_files === 0 || pr.changed_files > filter.maxFiles) {
    return { ok: false, reason: `changed_files=${pr.changed_files} outside 1..${filter.maxFiles}` };
  }
  if (pr.additions < filter.minAdditions || pr.additions > filter.maxAdditions) {
    return { ok: false, reason: `additions=${pr.additions} outside ${filter.minAdditions}..${filter.maxAdditions}` };
  }
  const prodCodeAdditions = files
    .filter((f) => !NON_CODE_FILE.test(f.filename) && !GENERATED_OR_LOCK.test(f.filename))
    .reduce((sum, f) => sum + f.additions, 0);
  if (prodCodeAdditions < Math.min(filter.minAdditions, 25)) {
    return { ok: false, reason: `prod_code_additions=${prodCodeAdditions} too small` };
  }
  return { ok: true, reason: "eligible" };
}

interface GhReview {
  id: number;
  user: { login: string } | null;
  body: string;
  commit_id: string | null;
  submitted_at: string;
  html_url: string;
  state: string;
}

interface GhReviewComment {
  id: number;
  user: { login: string } | null;
  body: string;
  path: string;
  line: number | null;
  original_line: number | null;
  commit_id: string;
  original_commit_id: string;
  html_url: string;
  in_reply_to_id?: number;
  pull_request_review_id: number | null;
}

/**
 * Captures the earliest completed review per rival bot on a PR, plus its inline comments at that commit.
 * Returns the selected `head_sha` (the earliest commit reviewed by a rival bot, else PR head).
 */
export async function captureRivalReviews(
  repo: string,
  prNumber: number,
  fallbackHeadSha: string,
  allowedBots?: Set<RivalBot>,
): Promise<{ headSha: string; reviews: CapturedBotReview[] }> {
  const [revRes, cmtRes, issueCmtRes] = await Promise.all([
    ghPaginate<GhReview>(`repos/${repo}/pulls/${prNumber}/reviews?per_page=100`),
    ghPaginate<GhReviewComment>(`repos/${repo}/pulls/${prNumber}/comments?per_page=100`),
    ghPaginate<{ id: number; user: { login: string } | null; body: string; created_at: string; html_url: string }>(
      `repos/${repo}/issues/${prNumber}/comments?per_page=100`,
    ),
  ]);

  const rawReviews = revRes.ok ? revRes.items : [];
  const rawComments = cmtRes.ok ? cmtRes.items : [];
  const rawIssueComments = issueCmtRes.ok ? issueCmtRes.items : [];

  // Map review_id -> commit_id so multi-review bots (like Greptile, which posts one review per inline comment)
  // have all their inline comments on the same `chosenHead` aggregated together.
  const reviewCommitById = new Map<number, string>();
  for (const r of rawReviews) {
    if (r.commit_id) reviewCommitById.set(r.id, r.commit_id);
  }

  // Pick the earliest review per rival bot.
  const earliestByBot = new Map<RivalBot, GhReview>();
  const sortedReviews = [...rawReviews].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));

  for (const r of sortedReviews) {
    const bot = identifyRivalBot(r.user?.login);
    if (!bot) continue;
    if (allowedBots && !allowedBots.has(bot)) continue;
    if (!r.commit_id) continue;
    if (!earliestByBot.has(bot)) earliestByBot.set(bot, r);
  }

  // Greptile posts its summary (and clean 0-finding reviews) as an issue comment with `<!-- greptile_summary -->`.
  if (!earliestByBot.has("greptile") && (!allowedBots || allowedBots.has("greptile"))) {
    const grIssue = rawIssueComments.find(
      (c) => identifyRivalBot(c.user?.login) === "greptile" && /greptile_summary/i.test(c.body ?? ""),
    );
    if (grIssue) {
      const shaMatch = /\/commit\/([0-9a-f]{7,40})/i.exec(grIssue.body ?? "");
      const commitId = shaMatch?.[1] && shaMatch[1].length === 40 ? shaMatch[1] : fallbackHeadSha;
      earliestByBot.set("greptile", {
        id: grIssue.id,
        user: grIssue.user,
        body: grIssue.body,
        commit_id: commitId,
        submitted_at: grIssue.created_at,
        html_url: grIssue.html_url,
        state: "COMMENTED",
      });
    }
  }

  // If multiple bots reviewed the PR, prefer a commit_id reviewed by the most bots (earliest tie-break).
  const commitCounts = new Map<string, number>();
  for (const r of earliestByBot.values()) {
    if (r.commit_id) commitCounts.set(r.commit_id, (commitCounts.get(r.commit_id) ?? 0) + 1);
  }
  let chosenHead = fallbackHeadSha;
  let bestCount = 0;
  for (const r of earliestByBot.values()) {
    if (!r.commit_id) continue;
    const cnt = commitCounts.get(r.commit_id) ?? 0;
    if (cnt > bestCount) {
      bestCount = cnt;
      chosenHead = r.commit_id;
    }
  }

  const captured: CapturedBotReview[] = [];
  for (const [bot, rev] of earliestByBot.entries()) {
    // Only include rival reviews that reviewed the exact same `chosenHead` commit!
    if (rev.commit_id !== chosenHead) continue;
    // Collect ALL top-level inline comments from this bot on `chosenHead` (handles bots that open 1 review per comment).
    const inline = rawComments.filter((c) => {
      if (c.in_reply_to_id) return false;
      if (identifyRivalBot(c.user?.login) !== bot) return false;
      const revCommit = c.pull_request_review_id ? reviewCommitById.get(c.pull_request_review_id) : undefined;
      return c.original_commit_id === chosenHead || revCommit === chosenHead;
    });
    const findings: NormalizedFinding[] = inline.map((c, idx) => ({
      local_id: `f${String(idx + 1).padStart(2, "0")}`,
      path: c.path,
      line: c.original_line ?? c.line ?? 0,
      text: sanitizeForBlindJudge(c.body),
      url: c.html_url,
    }));
    captured.push({
      repo,
      pr: prNumber,
      bot,
      bot_login: rev.user?.login ?? bot,
      commit_id: chosenHead,
      review_id: rev.id,
      submitted_at: rev.submitted_at,
      model_disclosed: extractDisclosedModel(bot, rev.body ?? ""),
      url: rev.html_url,
      findings,
      raw_body_excerpt: (rev.body ?? "").slice(0, 600),
    });
  }

  return { headSha: chosenHead, reviews: captured };
}

/**
 * Resolves the exact merge-base commit between `prBaseSha` (which GitHub advances to the target branch tip
 * when a PR merges) and `headSha` (which may be an earlier bot-reviewed commit).
 *
 * Without this, `git diff prBaseSha..headSha` includes unrelated commits from `main` in reverse as
 * phantom deletions whenever `main` advanced after `headSha` branched.
 */
export async function resolveMergeBaseSha(repo: string, prBaseSha: string, headSha: string): Promise<string> {
  if (!prBaseSha || !headSha || prBaseSha === headSha) return prBaseSha;
  const cmp = await ghJson<{ merge_base_commit?: { sha?: string } }>(
    `repos/${repo}/compare/${prBaseSha}...${headSha}`,
  );
  if (cmp.ok && cmp.value.merge_base_commit?.sha) {
    return cmp.value.merge_base_commit.sha;
  }
  return prBaseSha;
}

export function formatManifestTsv(rows: ManifestRow[]): string {
  const cols: (keyof ManifestRow)[] = [
    "id",
    "mode",
    "target_kind",
    "repo",
    "pr",
    "language",
    "base_sha",
    "head_sha",
    "additions",
    "deletions",
    "changed_files",
    "rivals_present",
    "rival_models",
    "fix_sha",
    "pr_url",
    "notes",
  ];
  const esc = (v: unknown) => String(v ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return [cols.join("\t"), ...rows.map((r) => cols.map((c) => esc(r[c])).join("\t"))].join("\n") + "\n";
}

export async function mineRepresentativeRepo(opts: {
  repo: string;
  language: string;
  outDir: string;
  filter?: Partial<RepresentativeFilter>;
  requireRival?: boolean;
  scanLimit?: number;
}): Promise<ManifestRow[]> {
  const filter: RepresentativeFilter = { ...DEFAULT_REP_FILTER, ...opts.filter };
  const scanLimit = opts.scanLimit ?? 40;
  const botReviewsDir = join(opts.outDir, "bot-reviews");
  const prMetaDir = join(opts.outDir, "pr-meta");
  mkdirSync(botReviewsDir, { recursive: true });
  mkdirSync(prMetaDir, { recursive: true });

  // Use GitHub Search API so we scan 100% merged PRs (avoids closed-unmerged PR spam on active repos).
  const q = encodeURIComponent(`repo:${opts.repo} is:pr is:merged`);
  const searchRes = await ghJson<{ items: { number: number }[] }>(
    `search/issues?q=${q}&sort=updated&order=desc&per_page=${Math.min(scanLimit, 100)}`,
  );
  if (!searchRes.ok) throw new Error(`Failed searching merged PRs for ${opts.repo}: ${searchRes.error}`);

  const mergedNums = searchRes.value.items.map((p) => p.number).slice(0, scanLimit);
  const shortRepo = opts.repo.split("/")[1] ?? opts.repo;
  const rows: ManifestRow[] = [];

  for (const num of mergedNums) {
    if (rows.length >= filter.maxPrsPerRepo) break;
    const [prRes, filesRes] = await Promise.all([
      ghJson<PrSummary>(`repos/${opts.repo}/pulls/${num}`),
      ghPaginate<PrFile>(`repos/${opts.repo}/pulls/${num}/files?per_page=100`),
    ]);
    if (!prRes.ok || !filesRes.ok) continue;

    // STEP 1: Objective diff filter BEFORE looking at any bot comments.
    const check = isEligibleRepresentativePr(prRes.value, filesRes.items, filter);
    if (!check.ok) continue;

    // STEP 2: Capture rival bot reviews on the eligible PR and resolve exact merge-base for `headSha`.
    const { headSha, reviews } = await captureRivalReviews(opts.repo, num, prRes.value.head.sha);
    if (opts.requireRival !== false && reviews.length === 0) continue;
    const baseSha = await resolveMergeBaseSha(opts.repo, prRes.value.base.sha, headSha);

    const id = `${shortRepo}-${num}`;
    writeFileSync(join(botReviewsDir, `${id}.json`), JSON.stringify(reviews, null, 2) + "\n", "utf8");
    const prMeta: PrMetadata = {
      repo: opts.repo,
      pr: num,
      ...sanitizePrMetadata(prRes.value.title, prRes.value.body),
    };
    writeFileSync(join(prMetaDir, `${id}.json`), JSON.stringify(prMeta, null, 2) + "\n", "utf8");

    rows.push({
      id,
      mode: "representative",
      target_kind: "",
      repo: opts.repo,
      pr: num,
      language: opts.language,
      base_sha: baseSha,
      head_sha: headSha,
      additions: prRes.value.additions,
      deletions: prRes.value.deletions,
      changed_files: prRes.value.changed_files,
      rivals_present: reviews.map((r) => r.bot).join(","),
      rival_models: reviews.map((r) => `${r.bot}:${r.model_disclosed}`).join(";"),
      fix_sha: "",
      pr_url: prRes.value.html_url,
      notes: "consecutive-eligible",
    });
  }

  return rows;
}

export async function mineTargetPr(opts: {
  repo: string;
  pr: number;
  language: string;
  targetKind: TargetKind;
  fixSha?: string;
  notes?: string;
  outDir: string;
}): Promise<ManifestRow> {
  const botReviewsDir = join(opts.outDir, "bot-reviews");
  const prMetaDir = join(opts.outDir, "pr-meta");
  mkdirSync(botReviewsDir, { recursive: true });
  mkdirSync(prMetaDir, { recursive: true });

  const prRes = await ghJson<PrSummary>(`repos/${opts.repo}/pulls/${opts.pr}`);
  if (!prRes.ok) throw new Error(`Failed reading ${opts.repo}#${opts.pr}: ${prRes.error}`);

  const { headSha, reviews } = await captureRivalReviews(opts.repo, opts.pr, prRes.value.head.sha);
  const baseSha = await resolveMergeBaseSha(opts.repo, prRes.value.base.sha, headSha);
  const shortRepo = opts.repo.split("/")[1] ?? opts.repo;
  const id = `${shortRepo}-${opts.pr}`;
  writeFileSync(join(botReviewsDir, `${id}.json`), JSON.stringify(reviews, null, 2) + "\n", "utf8");
  const prMeta: PrMetadata = {
    repo: opts.repo,
    pr: opts.pr,
    ...sanitizePrMetadata(prRes.value.title, prRes.value.body),
  };
  writeFileSync(join(prMetaDir, `${id}.json`), JSON.stringify(prMeta, null, 2) + "\n", "utf8");

  return {
    id,
    mode: "target",
    target_kind: opts.targetKind,
    repo: opts.repo,
    pr: opts.pr,
    language: opts.language,
    base_sha: baseSha,
    head_sha: headSha,
    additions: prRes.value.additions,
    deletions: prRes.value.deletions,
    changed_files: prRes.value.changed_files,
    rivals_present: reviews.map((r) => r.bot).join(","),
    rival_models: reviews.map((r) => `${r.bot}:${r.model_disclosed}`).join(";"),
    fix_sha: opts.fixSha ?? "",
    pr_url: prRes.value.html_url,
    notes: opts.notes ?? opts.targetKind,
  };
}
