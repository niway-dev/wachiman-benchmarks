/**
 * Automated zero-leak Wachiman runner for `2026-12-oss-benchmark`.
 *
 * Guarantees:
 * - Zero leak: builds a fresh two-commit git fixture (`base` -> `head`) from `git read-tree` +
 *   `git checkout-index` (never `git archive`, so `.gitattributes` `export-subst` / `export-ignore`
 *   never synthesize timestamp diffs or drop files) and never exposes later commits, fix SHAs, or
 *   PR review threads.
 * - Real PR context without leaks: propagates the sanitized upstream PR title + author's initial
 *   description (bot auto-summaries stripped, zero post-review comments) into the fixture commit
 *   message and Wachiman `--input` (`wachiman.review-input/1`), with graceful fallback when absent.
 * - Hard spend cap (`--max-spend-usd`): stops before starting a PR once cumulative spend reaches cap.
 * - Sequential execution: runs one PR at a time so costs and wall-clock times are clean.
 * - Subscription-safe: unsets `ANTHROPIC_API_KEY` by default unless `--allow-api-key` is passed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseManifestTsv } from "./packets.ts";
import type { BenchmarkMode, ManifestRow, PrMetadata, WachimanRunSummary, WachimanStageCosts } from "./types.ts";

function runSync(
  cmd: string[],
  opts: { cwd?: string; env?: Record<string, string | undefined>; stdin?: string } = {},
): {
  ok: boolean;
  stdout: string;
  stderr: string;
  code: number;
} {
  const proc = Bun.spawnSync(cmd, {
    cwd: opts.cwd,
    env: opts.env ?? process.env,
    stdin: opts.stdin !== undefined ? Buffer.from(opts.stdin, "utf8") : undefined,
    stdout: "pipe",
    stderr: "pipe",
  });
  return {
    ok: proc.exitCode === 0,
    stdout: proc.stdout.toString("utf8"),
    stderr: proc.stderr.toString("utf8"),
    code: proc.exitCode,
  };
}

/** Ensures a cached bare clone holds `baseSha` and `headSha` without touching any workspace repo. */
export function ensureRepoCommits(cacheRoot: string, repo: string, baseSha: string, headSha: string): string {
  const repoDir = join(cacheRoot, "clones", `${repo.replace("/", "__")}.git`);
  mkdirSync(join(cacheRoot, "clones"), { recursive: true });
  if (!existsSync(repoDir)) {
    const r = runSync(["git", "clone", "--bare", "--filter=blob:none", `https://github.com/${repo}.git`, repoDir]);
    if (!r.ok) throw new Error(`git clone failed for ${repo}: ${r.stderr}`);
  }
  for (const sha of [baseSha, headSha]) {
    const has = runSync(["git", "-C", repoDir, "cat-file", "-e", `${sha}^{commit}`]);
    if (!has.ok) {
      const f = runSync(["git", "-C", repoDir, "fetch", "--depth=1", "origin", sha]);
      if (!f.ok) throw new Error(`git fetch ${sha} failed for ${repo}: ${f.stderr}`);
    }
  }
  const isAnc = runSync(["git", "-C", repoDir, "merge-base", "--is-ancestor", baseSha, headSha]);
  if (!isAnc.ok) {
    console.warn(
      `[warn-base-drift] ${repo}: base_sha ${baseSha.slice(0, 10)} is not an ancestor of head_sha ${headSha.slice(0, 10)}; diff may include unrelated commits from main. Resolve base_sha via GitHub compare merge_base_commit.sha.`,
    );
  }
  return repoDir;
}

export type TreeExtractRunner = (
  cmd: string[],
  opts?: { cwd?: string; env?: Record<string, string | undefined> },
) => void;

const defaultExtractRunner: TreeExtractRunner = (cmd, opts) => {
  const r = runSync(cmd, opts);
  if (!r.ok) throw new Error(`Command failed (${cmd.join(" ")}): ${r.stderr.trim() || r.stdout.trim()}`);
};

/**
 * Materializes the exact committed tree of `sha` from `bareRepoDir` into `targetDir` using
 * `git read-tree` + `git checkout-index` against an isolated temporary index file.
 *
 * Unlike `git archive`, this NEVER honors `.gitattributes` `export-subst` (which expands
 * `$Format:%ct$` into synthetic per-commit timestamp diffs) or `export-ignore` (which drops
 * committed files from the exported tree), and disables autocrlf / LFS smudge filters.
 */
export function extractTreeFromBareRepo(
  bareRepoDir: string,
  sha: string,
  targetDir: string,
  runner: TreeExtractRunner = defaultExtractRunner,
): void {
  mkdirSync(targetDir, { recursive: true });
  const tempIndex = join(
    tmpdir(),
    `wachiman-bench-idx-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );
  const env: Record<string, string | undefined> = { ...process.env, GIT_INDEX_FILE: tempIndex };
  try {
    runner(["git", "--git-dir", bareRepoDir, "read-tree", sha], { env });
    runner(
      [
        "git",
        "--git-dir",
        bareRepoDir,
        "--work-tree",
        targetDir,
        "-c",
        "core.autocrlf=false",
        "-c",
        "core.eol=lf",
        "-c",
        "filter.lfs.smudge=",
        "-c",
        "filter.lfs.process=",
        "-c",
        "filter.lfs.required=false",
        "checkout-index",
        "-a",
        "-f",
      ],
      { env },
    );
  } finally {
    rmSync(tempIndex, { force: true });
  }
}

const MAX_PR_TITLE_CHARS = 300;
const MAX_PR_BODY_CHARS = 12_000;

/**
 * Sanitizes an upstream PR title and author's initial description so review tools receive authentic
 * author intent with zero bot-injected walkthroughs, review-bot summaries, or post-review markers.
 */
export function sanitizePrMetadata(
  rawTitle: string | null | undefined,
  rawBody: string | null | undefined,
): { title: string; body: string } {
  const title = (rawTitle ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, MAX_PR_TITLE_CHARS);

  let body = (rawBody ?? "").replace(/\r\n/g, "\n");
  // Remove CodeRabbit / Wachiman / generic bot auto-summary blocks edited into PR descriptions.
  body = body.replace(
    /<!--\s*This is an auto-generated comment:[\s\S]*?end of auto-generated comment:[^>]*-->/gi,
    "",
  );
  body = body.replace(/<!--\s*walkthrough_start\s*-->[\s\S]*?<!--\s*walkthrough_end\s*-->/gi, "");
  body = body.replace(/<!--\s*wachiman:[^\n>]*:start\s*-->[\s\S]*?<!--\s*wachiman:[^\n>]*:end\s*-->/gi, "");
  body = body.replace(/<!--\s*wachiman:[^\n>]*-->[\s\S]*?<!--\s*\/wachiman:[^\n>]*-->/gi, "");
  body = body.replace(/<!--\s*(?:summary by|bot-summary)[^>]*-->[\s\S]*?<!--\s*end[^\n>]*-->/gi, "");
  // Remove remaining HTML comments (PR template placeholders and bot markers).
  body = body.replace(/<!--[\s\S]*?-->/g, "");
  // Remove collapsible blocks injected by review bots.
  body = body.replace(
    /<details>\s*<summary>[^<]*(?:CodeRabbit|Pullfrog|Greptile|Cubic|Wachiman|Walkthrough|Summary by|AI Review|Fingerprinting|Review metadata)[^<]*<\/summary>[\s\S]*?<\/details>/gi,
    "",
  );
  // Remove post-review "Addressed in commit ..." markers if edited into the description.
  body = body.replace(/^.*Addressed in commit.*$/gim, "");
  body = body.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (body.length > MAX_PR_BODY_CHARS) {
    body = `${body.slice(0, MAX_PR_BODY_CHARS).trimEnd()}\n\n[truncated]`;
  }

  return { title, body };
}

/** Formats the `head` commit message for a 2-commit benchmark fixture. */
export function formatFixtureHeadCommitMessage(prMeta?: Pick<PrMetadata, "title" | "body"> | null): string {
  if (!prMeta) return "head";
  const { title, body } = sanitizePrMetadata(prMeta.title, prMeta.body);
  if (title && body) return `${title}\n\n${body}`;
  return title || body || "head";
}

/**
 * Resolves sanitized PR title + author description with graceful fallback when absent:
 * 1. Inline `row.pr_title` / `row.pr_body` (if present in the manifest)
 * 2. Local sidecar `<dir>/<row.id>.json` in `prMetaDirs` (written by `mine` / `mine-target`)
 * 3. Cached `<cacheRoot>/pr-meta/<owner>__<repo>__<pr>.json`
 * 4. Optional live `gh api repos/<repo>/pulls/<pr>` read (ONLY `.title` and `.body`; never comments/reviews)
 */
export function resolvePrMetadata(
  row: Pick<ManifestRow, "id" | "repo" | "pr" | "pr_title" | "pr_body">,
  opts: {
    prMetaDirs?: string[];
    cacheRoot?: string;
    fetchFromGitHub?: boolean;
    ghRunner?: (cmd: string[]) => { ok: boolean; stdout: string; stderr: string };
  } = {},
): PrMetadata | null {
  if (row.pr_title || row.pr_body) {
    const clean = sanitizePrMetadata(row.pr_title, row.pr_body);
    if (clean.title || clean.body) return { repo: row.repo, pr: row.pr, ...clean };
  }

  for (const dir of opts.prMetaDirs ?? []) {
    if (!dir) continue;
    const file = join(dir, `${row.id}.json`);
    if (!existsSync(file)) continue;
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as { title?: string; body?: string };
      const clean = sanitizePrMetadata(parsed.title, parsed.body);
      if (clean.title || clean.body) return { repo: row.repo, pr: row.pr, ...clean };
    } catch {
      // Ignore malformed sidecar and continue fallback chain.
    }
  }

  const cacheFile = opts.cacheRoot
    ? join(opts.cacheRoot, "pr-meta", `${row.repo.replace("/", "__")}__${row.pr}.json`)
    : null;
  if (cacheFile && existsSync(cacheFile)) {
    try {
      const parsed = JSON.parse(readFileSync(cacheFile, "utf8")) as { title?: string; body?: string };
      const clean = sanitizePrMetadata(parsed.title, parsed.body);
      if (clean.title || clean.body) return { repo: row.repo, pr: row.pr, ...clean };
    } catch {
      // Ignore corrupted cache entry.
    }
  }

  if (opts.fetchFromGitHub === false || !row.repo || !Number.isFinite(row.pr) || row.pr <= 0) {
    return null;
  }

  const runner = opts.ghRunner ?? ((cmd: string[]) => runSync(cmd));
  const res = runner(["gh", "api", `repos/${row.repo}/pulls/${row.pr}`]);
  if (!res.ok || !res.stdout.trim()) return null;
  try {
    const raw = JSON.parse(res.stdout) as { title?: string | null; body?: string | null };
    const clean = sanitizePrMetadata(raw.title, raw.body);
    if (!clean.title && !clean.body) return null;
    const meta: PrMetadata = { repo: row.repo, pr: row.pr, ...clean };
    if (cacheFile) {
      mkdirSync(dirname(cacheFile), { recursive: true });
      writeFileSync(cacheFile, JSON.stringify(meta, null, 2) + "\n", "utf8");
    }
    return meta;
  } catch {
    return null;
  }
}

/**
 * Builds a zero-leak 2-commit fixture repository from `git read-tree` + `git checkout-index`
 * (no history after `headSha`, no `git archive` `export-subst`/`export-ignore` mutations).
 */
export function buildZeroLeakFixture(
  bareRepoDir: string,
  baseSha: string,
  headSha: string,
  fixtureDir: string,
  prMeta?: Pick<PrMetadata, "title" | "body"> | null,
): string {
  rmSync(fixtureDir, { recursive: true, force: true });
  mkdirSync(fixtureDir, { recursive: true });

  const must = (cmd: string[], cwd?: string, stdin?: string) => {
    const r = runSync(cmd, { cwd, stdin });
    if (!r.ok) throw new Error(`Command failed (${cmd.join(" ")}): ${r.stderr}`);
    return r.stdout;
  };

  must(["git", "init", "-q", "-b", "bench-pr"], fixtureDir);

  // Extract base tree verbatim (no export-subst / export-ignore)
  extractTreeFromBareRepo(bareRepoDir, baseSha, fixtureDir);
  must(["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "add", "-A", "-f"], fixtureDir);
  must(
    ["git", "-c", "user.name=bench", "-c", "user.email=bench@invalid", "commit", "-qm", "base", "--allow-empty"],
    fixtureDir,
  );

  // Replace working tree with head tree verbatim
  for (const entry of readdirSync(fixtureDir)) {
    if (entry !== ".git") rmSync(join(fixtureDir, entry), { recursive: true, force: true });
  }
  extractTreeFromBareRepo(bareRepoDir, headSha, fixtureDir);
  must(["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "add", "-A", "-f"], fixtureDir);
  const headMsg = formatFixtureHeadCommitMessage(prMeta);
  must(
    ["git", "-c", "user.name=bench", "-c", "user.email=bench@invalid", "commit", "-q", "-F", "-", "--allow-empty"],
    fixtureDir,
    headMsg,
  );

  return must(["git", "rev-parse", "HEAD~1"], fixtureDir).trim();
}

const WACHIMAN_DIFF_ARGS = [
  "-c",
  "diff.suppressBlankEmpty=false",
  "diff",
  "-M",
  "--no-ext-diff",
  "--no-textconv",
  "--no-color",
  "--no-relative",
  "--src-prefix=a/",
  "--dst-prefix=b/",
  "--diff-algorithm=default",
  "--indent-heuristic",
  "-O/dev/null",
] as const;

const WACHIMAN_PATCH_ARGS = ["--inter-hunk-context=1", "-U3"] as const;
const WACHIMAN_INSTRUCTION_PATHS = [".github/wachiman.md", "CLAUDE.md", "AGENTS.md"] as const;
const WACHIMAN_OLD_FOCUS_PATHS = [".github/claude-review.md"] as const;
const WACHIMAN_MAX_INSTRUCTION_BYTES = 64 * 1024;
const ZERO_SHA_RE = /^0+$/;

export interface WachimanReviewInputFile {
  filename: string;
  additions: number;
  deletions: number;
  patch?: string;
  sha?: string;
  previous_filename?: string;
}

export interface WachimanReviewInput {
  format: "wachiman.review-input/1";
  change: {
    kind: "pull-request";
    describe: string;
    repository: { name: string; url: string };
    base: { sha: string };
    head: { sha: string };
    title?: string;
    description?: string;
    identifier: string;
  };
  files: WachimanReviewInputFile[];
  instructions: {
    baseSha: string;
    files: Array<{ path: string; content: string; truncated: boolean }>;
  };
  scope: string[];
}

function splitDiffPatches(diff: string): Array<{ header: string; patch: string | undefined }> {
  const sections: Array<{ header: string; patch: string | undefined }> = [];
  const lines = diff.split("\n");
  let current: { header: string; body: string[] } | null = null;
  const close = () => {
    if (!current) return;
    const at = current.body.findIndex((l) => l.startsWith("@@"));
    const patch = at === -1 ? undefined : current.body.slice(at).join("\n").replace(/\n+$/, "");
    sections.push({ header: current.header, patch });
  };
  for (const line of lines) {
    if (line.startsWith("diff --git ")) {
      close();
      current = { header: line, body: [] };
    } else if (current) {
      current.body.push(line);
    }
  }
  close();
  return sections;
}

function readInstructionBlobAtCommit(
  repoDir: string,
  sha: string,
  path: string,
): { path: string; content: string; truncated: boolean } | null {
  const ls = runSync(["git", "ls-tree", "-z", sha, "--", path], { cwd: repoDir });
  if (!ls.ok) return null;
  const first = ls.stdout.split("\0")[0];
  if (!first) return null;
  const [meta, name] = first.split("\t");
  if (!meta || name !== path) return null;
  const [mode, type, blob] = meta.split(" ");
  if (type !== "blob" || (mode !== "100644" && mode !== "100755") || !blob) return null;
  const proc = Bun.spawnSync(["git", "cat-file", "blob", blob], { cwd: repoDir, stdout: "pipe", stderr: "pipe" });
  if (proc.exitCode !== 0) return null;
  const buf = proc.stdout;
  if (buf.includes(0)) return null;
  const truncated = buf.length > WACHIMAN_MAX_INSTRUCTION_BYTES;
  const slice = truncated ? buf.subarray(0, WACHIMAN_MAX_INSTRUCTION_BYTES) : buf;
  return { path, content: Buffer.from(slice).toString("utf8"), truncated };
}

/**
 * Builds a `wachiman.review-input/1` payload for `wachiman local --input <file>` from the
 * zero-leak 2-commit fixture, carrying the sanitized PR title and author description directly
 * (since `wachiman local --base` only reads branch name + single-line commit `%s` subjects).
 */
export function buildWachimanReviewInput(
  fixtureDir: string,
  fixtureBase: string,
  fixtureHead: string,
  row: Pick<ManifestRow, "repo" | "pr">,
  prMeta: Pick<PrMetadata, "title" | "body">,
): WachimanReviewInput {
  const gitOut = (args: string[]) => {
    const r = runSync(["git", ...args], { cwd: fixtureDir });
    if (!r.ok) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
    return r.stdout;
  };

  const range = [fixtureBase, fixtureHead];
  const raw = gitOut([...WACHIMAN_DIFF_ARGS, "--raw", "-z", "--no-abbrev", ...range]).split("\0");
  const numstat = gitOut([...WACHIMAN_DIFF_ARGS, "--numstat", "-z", ...range]).split("\0");
  const rawSections = splitDiffPatches(gitOut([...WACHIMAN_DIFF_ARGS, ...WACHIMAN_PATCH_ARGS, ...range]));

  const entries: Array<{ status: string; dstSha: string; from?: string; to: string }> = [];
  for (let i = 0; i < raw.length; ) {
    const meta = raw[i++];
    if (!meta) continue;
    const parts = meta.slice(1).split(" ");
    const dstSha = parts[3] ?? "";
    const status = parts[4] ?? "";
    const two = status.startsWith("R") || status.startsWith("C");
    const from = raw[i++] ?? "";
    entries.push(two ? { status, dstSha, from, to: raw[i++] ?? "" } : { status, dstSha, to: from });
  }

  let sectionIndex = 0;
  const sections = entries.map((e) => {
    const count = e.status === "T" ? 2 : 1;
    const parts = rawSections.slice(sectionIndex, sectionIndex + count);
    sectionIndex += count;
    const patches = parts.flatMap((p) => (p.patch === undefined ? [] : [p.patch]));
    return { patch: patches.length ? patches.join("\n") : undefined };
  });

  const counts: Array<{ additions: number; deletions: number }> = [];
  for (let i = 0; i < numstat.length; ) {
    const meta = numstat[i++];
    if (!meta) continue;
    const [added = "0", deleted = "0", path = ""] = meta.split("\t");
    if (path === "") i += 2;
    const n = (v: string) => (v === "-" ? 0 : Number(v));
    counts.push({ additions: n(added), deletions: n(deleted) });
  }

  if (counts.length !== entries.length || sectionIndex !== rawSections.length) {
    throw new Error(
      `git diff disagreed with itself on ${fixtureBase.slice(0, 7)}..${fixtureHead.slice(0, 7)}: ${entries.length} raw, ${counts.length} counts, ${rawSections.length} patches`,
    );
  }

  const files: WachimanReviewInputFile[] = entries
    .map((e, i): WachimanReviewInputFile => {
      const patch = sections[i]?.patch;
      return {
        filename: e.to,
        additions: counts[i]?.additions ?? 0,
        deletions: counts[i]?.deletions ?? 0,
        ...(patch !== undefined ? { patch } : {}),
        ...(e.status.startsWith("D") || ZERO_SHA_RE.test(e.dstSha) ? {} : { sha: e.dstSha }),
        ...(e.status.startsWith("R") && e.from !== undefined ? { previous_filename: e.from } : {}),
      };
    })
    .sort((a, b) => (a.filename < b.filename ? -1 : a.filename > b.filename ? 1 : 0));

  const instructionFiles: Array<{ path: string; content: string; truncated: boolean }> = [];
  for (const path of WACHIMAN_INSTRUCTION_PATHS) {
    let found = readInstructionBlobAtCommit(fixtureDir, fixtureBase, path);
    if (!found && path === ".github/wachiman.md") {
      for (const oldPath of WACHIMAN_OLD_FOCUS_PATHS) {
        found = readInstructionBlobAtCommit(fixtureDir, fixtureBase, oldPath);
        if (found) break;
      }
    }
    if (found) instructionFiles.push(found);
  }

  const clean = sanitizePrMetadata(prMeta.title, prMeta.body);
  return {
    format: "wachiman.review-input/1",
    change: {
      kind: "pull-request",
      describe: `pull request #${row.pr} of ${row.repo}`,
      repository: { name: row.repo, url: `https://github.com/${row.repo}` },
      base: { sha: fixtureBase },
      head: { sha: fixtureHead },
      ...(clean.title ? { title: clean.title } : {}),
      ...(clean.body ? { description: clean.body } : {}),
      identifier: `#${row.pr}`,
    },
    files,
    instructions: {
      baseSha: fixtureBase,
      files: instructionFiles,
    },
    scope: [],
  };
}

/** Parses `wachiman-cost` log lines into exact stage spend, calls, and turns. */
export function parseWachimanLogMetrics(logText: string): {
  stageCosts: WachimanStageCosts;
  totalCost: number;
  calls: number;
  turns: number;
  verifierModel: string;
} {
  const stageCosts: WachimanStageCosts = {
    patrol_usd: 0,
    lead_usd: 0,
    specialists_usd: 0,
    verifier_usd: 0,
    other_usd: 0,
  };
  let calls = 0;
  let turns = 0;
  let verifierModel = "off";

  for (const line of logText.split(/\r?\n/)) {
    const vm = /^verify:\s+on\s+\(([^,\s)]+)/i.exec(line.trim());
    if (vm?.[1]) verifierModel = vm[1];
    if (!line.startsWith("wachiman-cost ")) continue;
    try {
      const j = JSON.parse(line.slice("wachiman-cost ".length)) as {
        label?: string;
        cost_usd?: number;
        turns?: number;
        model?: string;
      };
      const cost = Number(j.cost_usd ?? 0);
      const lbl = (j.label ?? "").toLowerCase();
      calls++;
      turns += Number(j.turns ?? 0);
      if (lbl.startsWith("batch") || lbl.startsWith("patrol")) stageCosts.patrol_usd += cost;
      else if (lbl.includes("lead")) stageCosts.lead_usd += cost;
      else if (lbl.includes("specialist") || lbl.includes("k9")) stageCosts.specialists_usd += cost;
      else if (lbl.includes("verif")) {
        stageCosts.verifier_usd += cost;
        if (j.model) verifierModel = j.model;
      } else stageCosts.other_usd += cost;
    } catch {
      // Ignore malformed lines
    }
  }

  const totalCost =
    stageCosts.patrol_usd +
    stageCosts.lead_usd +
    stageCosts.specialists_usd +
    stageCosts.verifier_usd +
    stageCosts.other_usd;

  return { stageCosts, totalCost, calls, turns, verifierModel };
}

export async function runWachimanBenchmark(opts: {
  manifestPath: string;
  outDir: string;
  wachimanBin: string;
  runsSubdir?: string;
  cacheRoot?: string;
  prMetaDir?: string;
  fetchPrMeta?: boolean;
  modeFilter?: BenchmarkMode;
  profile?: string;
  perPrBudgetUsd?: number;
  maxSpendUsd?: number;
  verifierModel?: string;
  extraArgs?: string[];
  allowApiKey?: boolean;
  dryRun?: boolean;
  keepExisting?: boolean;
}): Promise<{ summaries: WachimanRunSummary[]; totalSpentUsd: number; stoppedByCap: boolean }> {
  const allRows = parseManifestTsv(opts.manifestPath);
  const rows = opts.modeFilter ? allRows.filter((r) => r.mode === opts.modeFilter) : allRows;

  const runsDir = join(opts.outDir, opts.runsSubdir ?? "wachiman-runs");
  mkdirSync(runsDir, { recursive: true });
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");
  const prMetaDirs = [opts.prMetaDir, join(opts.outDir, "pr-meta"), join(dirname(opts.manifestPath), "pr-meta")].filter(
    (d): d is string => Boolean(d),
  );
  const hasScopeOverride = (opts.extraArgs ?? []).some((a) => /^--(?:base|from|commit|input)(?:=|$)/.test(a));

  const perPrBudget = opts.perPrBudgetUsd ?? 3.0;
  const maxSpend = opts.maxSpendUsd ?? 25.0;
  const provider = process.env.WACHIMAN_PROVIDER?.trim().toLowerCase() ?? "claude-code";
  const profile =
    opts.profile === "none" || (provider && provider !== "claude-code")
      ? undefined
      : (opts.profile ?? "isolated:personal");

  const summaries: WachimanRunSummary[] = [];
  let totalSpentUsd = 0;
  let stoppedByCap = false;

  for (const row of rows) {
    const outJson = join(runsDir, `${row.id}.json`);
    const logFile = join(runsDir, `${row.id}.log`);

    if (opts.keepExisting !== false && existsSync(outJson) && existsSync(logFile)) {
      const existing = readExistingSummary(row, outJson, logFile);
      summaries.push(existing);
      totalSpentUsd += existing.cost_usd;
      console.log(`[kept] ${row.id} ($${existing.cost_usd.toFixed(2)}, ${existing.findings_count} findings)`);
      continue;
    }

    if (totalSpentUsd >= maxSpend) {
      console.warn(`[stop] Spend cap $${maxSpend.toFixed(2)} reached ($${totalSpentUsd.toFixed(2)} spent).`);
      stoppedByCap = true;
      break;
    }

    const baseArgs = [
      opts.wachimanBin,
      "local",
      "--repo-dir",
      "<fixture>",
      "--base",
      "<base-sha>",
      ...(profile ? ["--profile", profile] : []),
      "--format",
      "json",
      "--result-version",
      "2",
      "--output",
      outJson,
      ...(opts.verifierModel ? ["--verifier-model", opts.verifierModel] : []),
      ...(opts.extraArgs ?? []),
    ];

    if (opts.dryRun) {
      console.log(`[dry-run] ${row.id} (${row.mode}) ${row.repo}#${row.pr}: bun ${baseArgs.join(" ")}`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const prMeta = resolvePrMetadata(row, {
      prMetaDirs,
      cacheRoot,
      fetchFromGitHub: opts.fetchPrMeta,
    });
    const fixtureDir = join(tmpdir(), `wachiman-oss-fix-${row.id}-${Date.now()}`);
    let reviewInputPath: string | null = null;
    try {
      const fixtureBase = buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir, prMeta);
      let realArgs: string[];
      if (prMeta && (prMeta.title || prMeta.body) && !hasScopeOverride) {
        const headRes = runSync(["git", "rev-parse", "HEAD"], { cwd: fixtureDir });
        if (!headRes.ok) throw new Error(`git rev-parse HEAD failed: ${headRes.stderr}`);
        const fixtureHead = headRes.stdout.trim();
        const reviewInput = buildWachimanReviewInput(fixtureDir, fixtureBase, fixtureHead, row, prMeta);
        reviewInputPath = join(tmpdir(), `wachiman-oss-input-${row.id}-${Date.now()}.json`);
        writeFileSync(reviewInputPath, JSON.stringify(reviewInput, null, 2) + "\n", "utf8");
        realArgs = [
          opts.wachimanBin,
          "local",
          "--repo-dir",
          fixtureDir,
          "--input",
          reviewInputPath,
          "--profile",
          profile,
          "--format",
          "json",
          "--result-version",
          "2",
          "--output",
          outJson,
          ...(opts.verifierModel ? ["--verifier-model", opts.verifierModel] : []),
          ...(opts.extraArgs ?? []),
        ];
      } else {
        realArgs = baseArgs.map((a) => (a === "<fixture>" ? fixtureDir : a === "<base-sha>" ? fixtureBase : a));
      }
      const childEnv: Record<string, string | undefined> = {
        ...process.env,
        WACHIMAN_BUDGET_USD: String(perPrBudget),
      };
      if (!opts.allowApiKey) delete childEnv.ANTHROPIC_API_KEY;

      const t0 = Date.now();
      const proc = Bun.spawnSync(["bun", ...realArgs], {
        env: childEnv,
        stdout: "pipe",
        stderr: "pipe",
      });
      const wallSeconds = Math.round((Date.now() - t0) / 1000);
      const logText = `${proc.stdout.toString("utf8")}\n${proc.stderr.toString("utf8")}`;
      writeFileSync(logFile, logText, "utf8");

      if (proc.exitCode !== 0 || !existsSync(outJson)) {
        console.error(`[fail] ${row.id} exited with ${proc.exitCode}; see ${logFile}`);
        continue;
      }

      const summary = readExistingSummary(row, outJson, logFile, wallSeconds);
      summaries.push(summary);
      totalSpentUsd += summary.cost_usd;
      console.log(
        `[ok] ${row.id} (${row.mode}) tier=${summary.tier} $${summary.cost_usd.toFixed(2)} turns=${summary.turns} time=${summary.wall_seconds}s findings=${summary.findings_count}`,
      );
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
      if (reviewInputPath) rmSync(reviewInputPath, { force: true });
    }
  }

  writeFileSync(join(runsDir, "summary.json"), JSON.stringify(summaries, null, 2) + "\n", "utf8");
  return { summaries, totalSpentUsd, stoppedByCap };
}

export const PROMPT_ONLY_FINDINGS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["findings"],
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["severity", "path", "line", "title", "body"],
        properties: {
          severity: { type: "string", enum: ["high", "medium", "low"] },
          path: { type: "string" },
          line: { type: "integer" },
          title: { type: "string" },
          body: { type: "string" },
        },
      },
    },
  },
} as const;

export interface PromptOnlyEnvelope {
  result?: string;
  structured_output?: { findings?: unknown[] };
  total_cost_usd?: number;
  duration_ms?: number;
  num_turns?: number;
  is_error?: boolean;
}

/** Extracts normalized findings + telemetry from a `claude -p --output-format json --json-schema` envelope. */
export function parsePromptOnlyEnvelope(rawJsonText: string): {
  findings: Array<{ severity: string; path: string; line: number; title: string; body: string }>;
  costUsd: number;
  durationMs: number;
  turns: number;
  isError: boolean;
} {
  const env = JSON.parse(rawJsonText) as PromptOnlyEnvelope;
  let rawFindings: unknown[] | undefined = env.structured_output?.findings;
  if (!Array.isArray(rawFindings) && typeof env.result === "string" && env.result.trim()) {
    const trimmed = env.result.trim();
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    const candidate = fenced?.[1]?.trim() ?? trimmed;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      const parsed = JSON.parse(candidate.slice(start, end + 1)) as { findings?: unknown[] };
      if (Array.isArray(parsed.findings)) rawFindings = parsed.findings;
    }
  }
  const findings = (Array.isArray(rawFindings) ? rawFindings : [])
    .filter((f): f is Record<string, unknown> => typeof f === "object" && f !== null)
    .map((f) => ({
      severity: String(f.severity ?? "medium"),
      path: String(f.path ?? "(unknown)").replace(/^\.\//, ""),
      line: Number.isFinite(Number(f.line)) ? Math.max(0, Math.round(Number(f.line))) : 0,
      title: String(f.title ?? "").trim(),
      body: String(f.body ?? "").trim(),
    }));
  return {
    findings,
    costUsd: Number(env.total_cost_usd ?? 0),
    durationMs: Number(env.duration_ms ?? 0),
    turns: Number(env.num_turns ?? 0),
    isError: Boolean(env.is_error),
  };
}

/**
 * Runs a standalone custom prompt in isolated `claude -p` (matching Wachiman's sandbox, model, and
 * zero-leak 2-commit fixture) and writes Wachiman-compatible JSON + summary for blind judging.
 */
export async function runPromptOnlyBenchmark(opts: {
  manifestPath: string;
  outDir: string;
  promptPath: string;
  runsSubdir?: string;
  cacheRoot?: string;
  prMetaDir?: string;
  fetchPrMeta?: boolean;
  modeFilter?: BenchmarkMode;
  model?: string;
  effort?: string;
  perPrBudgetUsd?: number;
  maxSpendUsd?: number;
  claudeConfigDir?: string;
  allowApiKey?: boolean;
  dryRun?: boolean;
  keepExisting?: boolean;
}): Promise<{ summaries: WachimanRunSummary[]; totalSpentUsd: number; stoppedByCap: boolean }> {
  const allRows = parseManifestTsv(opts.manifestPath);
  const rows = opts.modeFilter ? allRows.filter((r) => r.mode === opts.modeFilter) : allRows;

  const runsDir = join(opts.outDir, opts.runsSubdir ?? "prompt-only-runs");
  mkdirSync(runsDir, { recursive: true });
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");
  const prMetaDirs = [opts.prMetaDir, join(opts.outDir, "pr-meta"), join(dirname(opts.manifestPath), "pr-meta")].filter(
    (d): d is string => Boolean(d),
  );
  const promptBody = readFileSync(opts.promptPath, "utf8").trim();
  const model = opts.model ?? "claude-sonnet-5-5";
  const effort = opts.effort ?? "high";
  const perPrBudget = opts.perPrBudgetUsd ?? 3.0;
  const maxSpend = opts.maxSpendUsd ?? 15.0;
  const claudeConfigDir =
    opts.claudeConfigDir ?? process.env.BENCH_CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude-personal");

  const emptyMcpPath = join(tmpdir(), "wachiman-oss-empty-mcp.json");
  writeFileSync(emptyMcpPath, JSON.stringify({ mcpServers: {} }), "utf8");
  const settingsPath = join(tmpdir(), "wachiman-oss-prompt-only-settings.json");
  writeFileSync(
    settingsPath,
    JSON.stringify({
      permissions: { deny: ["Read(//proc/**)", "Grep(//proc/**)", "Glob(//proc/**)"] },
      promptCacheTtl: "5m",
    }),
    "utf8",
  );

  const summaries: WachimanRunSummary[] = [];
  let totalSpentUsd = 0;
  let stoppedByCap = false;

  for (const row of rows) {
    const outJson = join(runsDir, `${row.id}.json`);
    const rawJson = join(runsDir, `${row.id}.raw.json`);
    const logFile = join(runsDir, `${row.id}.log`);

    if (opts.keepExisting !== false && existsSync(outJson) && existsSync(logFile)) {
      const existing = readExistingSummary(row, outJson, logFile);
      summaries.push(existing);
      totalSpentUsd += existing.cost_usd;
      console.log(`[kept-prompt] ${row.id} ($${existing.cost_usd.toFixed(2)}, ${existing.findings_count} findings)`);
      continue;
    }

    if (totalSpentUsd >= maxSpend) {
      console.warn(`[stop-prompt] Spend cap $${maxSpend.toFixed(2)} reached ($${totalSpentUsd.toFixed(2)} spent).`);
      stoppedByCap = true;
      break;
    }

    if (opts.dryRun) {
      console.log(`[dry-run-prompt] ${row.id} (${row.mode}) ${row.repo}#${row.pr}: claude -p (${model}, ${effort})`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const prMeta = resolvePrMetadata(row, {
      prMetaDirs,
      cacheRoot,
      fetchFromGitHub: opts.fetchPrMeta,
    });
    const fixtureDir = join(tmpdir(), `wachiman-oss-prompt-${row.id}-${Date.now()}`);
    try {
      buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir, prMeta);
      const fullPrompt = [
        "Review the change between HEAD~1 and HEAD in this repository (run `git diff HEAD~1..HEAD`).",
        ...(prMeta && (prMeta.title || prMeta.body)
          ? [
              "",
              "## Pull Request Context",
              ...(prMeta.title ? [`Title: ${prMeta.title}`] : []),
              ...(prMeta.body ? ["", prMeta.body] : []),
            ]
          : []),
        "",
        promptBody,
        "",
        'Return your findings matching the JSON schema provided. If you find no real defects, return {"findings": []}.',
      ].join("\n");

      const childEnv: Record<string, string | undefined> = {
        ...process.env,
        CLAUDE_CONFIG_DIR: claudeConfigDir,
        ANTHROPIC_DEFAULT_HAIKU_MODEL: model,
        ANTHROPIC_SMALL_FAST_MODEL: model,
      };
      if (!opts.allowApiKey) delete childEnv.ANTHROPIC_API_KEY;

      const t0 = Date.now();
      const proc = Bun.spawnSync(
        [
          "claude",
          "-p",
          "--output-format",
          "json",
          "--model",
          model,
          "--effort",
          effort,
          "--max-budget-usd",
          String(perPrBudget),
          "--restricted",
          "--strict-mcp-config",
          "--mcp-config",
          emptyMcpPath,
          "--disable-slash-commands",
          "--no-session-persistence",
          "--settings",
          settingsPath,
          "--tools",
          "Read,Grep,Glob,Bash",
          "--allowedTools",
          "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)",
          "--disallowedTools",
          "Read(//proc/**),Grep(//proc/**),Glob(//proc/**)",
          "--json-schema",
          JSON.stringify(PROMPT_ONLY_FINDINGS_SCHEMA),
        ],
        {
          cwd: fixtureDir,
          env: childEnv,
          stdin: new TextEncoder().encode(fullPrompt),
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const wallSeconds = Math.round((Date.now() - t0) / 1000);
      const stdout = proc.stdout.toString("utf8");
      const stderr = proc.stderr.toString("utf8");
      writeFileSync(rawJson, stdout, "utf8");

      if (proc.exitCode !== 0 || !stdout.trim()) {
        writeFileSync(logFile, `exit=${proc.exitCode}\n${stderr}\n`, "utf8");
        console.error(`[fail-prompt] ${row.id} exited with ${proc.exitCode}; see ${logFile}`);
        continue;
      }

      const parsed = parsePromptOnlyEnvelope(stdout);
      const normalizedOut = {
        engine: { version: "claude-code-isolated" },
        execution: {
          model,
          effort,
          costUsdEstimate: parsed.costUsd,
          durationMs: parsed.durationMs || wallSeconds * 1000,
          turns: parsed.turns,
          partial: parsed.isError,
        },
        findings: parsed.findings,
      };
      writeFileSync(outJson, JSON.stringify(normalizedOut, null, 2) + "\n", "utf8");
      const synthLog = [
        `prompt-only: ${opts.promptPath} (${model}, ${effort})`,
        `wachiman-cost ${JSON.stringify({ operation: "review", label: "patrol", model, turns: parsed.turns, cost_usd: parsed.costUsd })}`,
        stderr,
      ].join("\n");
      writeFileSync(logFile, synthLog, "utf8");

      const summary = readExistingSummary(row, outJson, logFile, wallSeconds);
      summaries.push(summary);
      totalSpentUsd += summary.cost_usd;
      console.log(
        `[ok-prompt] ${row.id} (${row.mode}) $${summary.cost_usd.toFixed(2)} turns=${summary.turns} time=${summary.wall_seconds}s findings=${summary.findings_count}`,
      );
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
    }
  }

  writeFileSync(join(runsDir, "summary.json"), JSON.stringify(summaries, null, 2) + "\n", "utf8");
  return { summaries, totalSpentUsd, stoppedByCap };
}

function readExistingSummary(
  row: ManifestRow,
  outJson: string,
  logFile: string,
  fallbackWallSeconds?: number,
): WachimanRunSummary {
  const data = JSON.parse(readFileSync(outJson, "utf8")) as {
    engine?: { version?: string };
    execution?: { costUsdEstimate?: number; durationMs?: number; model?: string; partial?: boolean };
    escalation?: { tier?: string };
    verification?: { dropped?: number };
    findings?: unknown[];
  };
  const logText = readFileSync(logFile, "utf8");
  const parsed = parseWachimanLogMetrics(logText);
  const cost = parsed.totalCost > 0 ? parsed.totalCost : Number(data.execution?.costUsdEstimate ?? 0);
  const wallSeconds =
    data.execution?.durationMs != null
      ? Math.round(data.execution.durationMs / 1000)
      : (fallbackWallSeconds ?? 0);

  return {
    id: row.id,
    mode: row.mode,
    repo: row.repo,
    pr: row.pr,
    engine_version: data.engine?.version ?? "unknown",
    model: data.execution?.model ?? "claude-sonnet-5-5",
    verifier_model: parsed.verifierModel,
    tier: data.escalation?.tier ?? "none",
    cost_usd: Number(cost.toFixed(4)),
    stage_costs: parsed.stageCosts,
    calls: parsed.calls,
    turns: parsed.turns,
    wall_seconds: wallSeconds,
    findings_count: (data.findings ?? []).length,
    verifier_dropped: Number(data.verification?.dropped ?? 0),
    partial: Boolean(data.execution?.partial),
    output_json: outJson,
    log_file: logFile,
  };
}
