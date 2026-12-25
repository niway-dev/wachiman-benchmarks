/**
 * Pullfrog BYOK arm for `2026-12-oss-benchmark`.
 *
 * Runs Pullfrog on the SAME Claude model as Wachiman through the benchmark owner's own Anthropic key, so findings AND
 * billed cost are directly comparable. Pipeline:
 *
 *   pullfrog-setup           one isolated replay repo per source repo, one Draft PR per manifest row
 *   pullfrog-trigger         starts a Pullfrog review on every PR, sequentially
 *   pullfrog-harvest         captures reviews (blind-sanitized) + per-PR cost/turns/wall time from the Actions logs
 *   pullfrog-cleanup-secrets deletes the API key from every replay repo
 *
 * Guarantees:
 * - Zero leak: trees come from `git read-tree` + `git checkout-index` of `base_sha` / `head_sha` (never
 *   `git archive`, so `.gitattributes` `export-subst` / `export-ignore` never mutate or drop files); no later
 *   commit ever reaches the replay repo.
 * - Upstream CI never fires: every upstream `.github/workflows/*` file is stripped, and the hardened Pullfrog workflow
 *   is injected identically on `main`, `base/<id>` and `head/<id>`, so `base/<id>..head/<id>` is a pure upstream diff.
 * - Replay repos may be public, so the workflow only runs for the benchmark owner and the Pullfrog bot, and it only
 *   receives the Anthropic credentials.
 * - Idempotent: existing repos, branches and PRs are reused; `--dry-run` performs no GitHub mutation (and no clone).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractDisclosedModel, identifyRivalBot, sanitizeForBlindJudge } from "./bots.ts";
import { parseManifestTsv } from "./packets.ts";
import { ensureRepoCommits, extractTreeFromBareRepo } from "./run.ts";
import type { BenchmarkMode, CapturedBotReview, ExternalArmRunSummary, ManifestRow, NormalizedFinding } from "./types.ts";

// ---------------------------------------------------------------------------------------------------------------------
// Shell plumbing (injectable so the orchestration is testable without touching GitHub)
// ---------------------------------------------------------------------------------------------------------------------

export interface ShellResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  code: number;
}

export type Shell = (
  cmd: string[],
  opts?: { cwd?: string; stdin?: string; env?: Record<string, string | undefined> },
) => ShellResult;

export const defaultShell: Shell = (cmd, opts = {}) => {
  const proc = Bun.spawnSync(cmd, {
    cwd: opts.cwd,
    env: opts.env ?? process.env,
    stdin: opts.stdin !== undefined ? Buffer.from(opts.stdin) : undefined,
    stdout: "pipe",
    stderr: "pipe",
  });
  return {
    ok: proc.exitCode === 0,
    stdout: proc.stdout.toString("utf8"),
    stderr: proc.stderr.toString("utf8"),
    code: proc.exitCode,
  };
};

function must(shell: Shell, cmd: string[], cwd?: string, env?: Record<string, string | undefined>): string {
  const r = shell(cmd, { cwd, env });
  if (!r.ok) throw new Error(`Command failed (${cmd.join(" ")}): ${r.stderr.trim() || r.stdout.trim()}`);
  return r.stdout;
}

// ---------------------------------------------------------------------------------------------------------------------
// Pure parsers
// ---------------------------------------------------------------------------------------------------------------------

export interface PullfrogLogMetrics {
  cost_usd: number | null;
  input_tokens: number | null;
  cache_read_tokens: number | null;
  cache_write_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
  turns: number | null;
  wall_seconds: number | null;
  model: string;
  effort: string;
  tier: string;
}

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
const BOX_ROW_RE =
  /[║|]\s*(\d[\d,]*)\s*[│|]\s*(\d[\d,]*)\s*[│|]\s*(\d[\d,]*)\s*[│|]\s*(\d[\d,]*)\s*[│|]\s*(\d[\d,]*)\s*[│|]\s*(\d[\d,]*(?:\.\d+)?)\s*[║|]/;

/** Strips ANSI codes, the `gh run view --log` `job<TAB>step<TAB>` prefix and the Actions ISO timestamp. */
function cleanLogLine(line: string): string {
  return line
    .replace(ANSI_RE, "")
    .replace(/^[^\t\n]*\t[^\t\n]*\t/, "")
    .replace(/^﻿?\d{4}-\d{2}-\d{2}T[\d:.]+Z\s?/, "");
}

const num = (s: string): number => Number(s.replace(/,/g, ""));

/** Parses Pullfrog's GitHub Actions log: cost box table, turns, wall time, and the model/effort/tier header. */
export function parsePullfrogActionsLog(logText: string): PullfrogLogMetrics {
  const lines = logText.split(/\r?\n/).map(cleanLogLine);
  const out: PullfrogLogMetrics = {
    cost_usd: null,
    input_tokens: null,
    cache_read_tokens: null,
    cache_write_tokens: null,
    output_tokens: null,
    total_tokens: null,
    turns: null,
    wall_seconds: null,
    model: "unknown",
    effort: "unknown",
    tier: "unknown",
  };

  let sawResolvedModel = false;
  let sawResolvedEffort = false;
  for (const line of lines) {
    // The last usage table wins: it is the run total.
    const box = BOX_ROW_RE.exec(line);
    if (box) {
      out.input_tokens = num(box[1]!);
      out.cache_read_tokens = num(box[2]!);
      out.cache_write_tokens = num(box[3]!);
      out.output_tokens = num(box[4]!);
      out.total_tokens = num(box[5]!);
      out.cost_usd = num(box[6]!);
      continue;
    }
    const turns = /Pullfrog result:.*?\bturns=(\d+)/i.exec(line);
    if (turns) out.turns = Number(turns[1]);
    const wall = /Pullfrog completed in (\d+)\s*ms/i.exec(line);
    if (wall) out.wall_seconds = Number(wall[1]) / 1000;
    const model = /^\s*(»\s*)?model:\s+(\S+)/i.exec(line);
    if (model) {
      if (model[1] || !sawResolvedModel) {
        out.model = model[2]!;
        if (model[1]) sawResolvedModel = true;
      }
    }
    const effort = /^\s*(»\s*)?effort:\s+(\S+)/i.exec(line);
    if (effort) {
      if (effort[1] || !sawResolvedEffort) {
        out.effort = effort[2]!;
        if (effort[1]) sawResolvedEffort = true;
      }
    }
    const tier = /^\s*(?:»\s*)?routed:\s+([A-Za-z][\w-]*)/i.exec(line);
    if (tier) out.tier = tier[1]!;
  }
  return out;
}

/** Extracts `<runId>` from `[View workflow run](https://github.com/<o>/<r>/actions/runs/<runId>/...)`. */
export function extractWorkflowRunId(reviewBody: string): string | null {
  const link = /\[\s*View workflow run\s*\]\(\s*https?:\/\/github\.com\/[^)\s]*?\/actions\/runs\/(\d+)/i.exec(reviewBody);
  if (link) return link[1]!;
  const any = /https?:\/\/github\.com\/[^\s)]*?\/actions\/runs\/(\d+)/i.exec(reviewBody);
  return any ? any[1]! : null;
}

const BODY_FINDING_HEADING_RE = /^###\s+(Blocking|Non-blocking|Findings)\s*$/i;
const BLOB_LOC_RE = /https?:\/\/github\.com\/[^/\s]+\/[^/\s]+\/blob\/[0-9a-f]+\/([^#\s)]+)(?:#L(\d+)(?:-L\d+)?)?/i;
const INLINE_LOC_RE = /`([A-Za-z0-9_./-]+\.[A-Za-z0-9]+):(\d+)(?:-\d+)?`/;

/**
 * Extracts structured bullet findings from Pullfrog's PR review body (`### Blocking`, `### Non-blocking`,
 * `### Findings`). Pullfrog posts non-blocking findings as top-level bullets in the review body rather than
 * inline diff comments; harvesting them keeps the blind comparison complete and fair.
 */
export function extractPullfrogBodyFindings(reviewBody: string): Array<{
  path: string;
  line: number;
  raw_severity: string;
  text: string;
}> {
  if (!reviewBody) return [];
  // Strip HTML comments (metadata block) and trailing <sup> footer before parsing sections.
  const cleaned = reviewBody
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<sup[\s\S]*?<\/sup>/gi, "");

  const lines = cleaned.split("\n");
  const out: Array<{ path: string; line: number; raw_severity: string; text: string }> = [];

  let activeSeverity: string | null = null;
  let currentBullet: string[] | null = null;

  const flush = () => {
    if (!currentBullet || !activeSeverity) return;
    const rawItem = currentBullet.join("\n").trim();
    currentBullet = null;
    if (!rawItem) return;
    const blob = BLOB_LOC_RE.exec(rawItem);
    const inlineLoc = blob ? null : INLINE_LOC_RE.exec(rawItem);
    const path = blob?.[1] ?? inlineLoc?.[1] ?? "(review-body)";
    const line = Number(blob?.[2] ?? inlineLoc?.[2] ?? 0);
    const text = sanitizeForBlindJudge(rawItem);
    if (!text) return;
    out.push({ path, line, raw_severity: activeSeverity, text });
  };

  for (const line of lines) {
    const heading = BODY_FINDING_HEADING_RE.exec(line.trim());
    if (heading) {
      flush();
      activeSeverity = heading[1]!.toLowerCase();
      continue;
    }
    if (/^#{1,3}\s+/.test(line)) {
      flush();
      activeSeverity = null;
      continue;
    }
    if (!activeSeverity) continue;

    const bulletStart = /^-\s+(.*)$/.exec(line);
    if (bulletStart) {
      flush();
      currentBullet = [bulletStart[1]!];
    } else if (currentBullet) {
      currentBullet.push(line);
    }
  }
  flush();
  return out;
}

/** `byok-small|ts|routine; ...` -> `byok-small`. */
export function bucketFromNotes(notes: string): string {
  const head = notes.split("|")[0]?.trim() ?? "";
  return /^byok-[a-z]+$/.test(head) ? head : "unbucketed";
}

// ---------------------------------------------------------------------------------------------------------------------
// Hardened workflow + replay repo contents
// ---------------------------------------------------------------------------------------------------------------------

export const PULLFROG_WORKFLOW_PATH = ".github/workflows/pullfrog.yml";

/**
 * Official Pullfrog `workflow_dispatch` workflow, hardened for PUBLIC replay repos:
 * only `allowedOwner` and the Pullfrog bot can run it, and only the Anthropic credentials are exposed to the job.
 */
export function buildHardenedPullfrogWorkflowYaml(allowedOwner: string): string {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(allowedOwner)) {
    throw new Error(`Invalid GitHub owner "${allowedOwner}" for the workflow actor guard.`);
  }
  return `# Hardened Pullfrog workflow for a benchmark replay repository.
# Guard: only the benchmark owner and the Pullfrog bot may run this job.
# Secrets: only the Anthropic credentials are passed; nothing else is exposed.
name: Pullfrog
run-name: \${{ inputs.name || github.workflow }}

on:
  workflow_dispatch:
    inputs:
      prompt:
        type: string
        description: Agent prompt
      name:
        type: string
        description: Run name

permissions:
  contents: read

jobs:
  pullfrog:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    if: github.actor == '${allowedOwner}' || github.actor == 'pullfrog[bot]'
    permissions:
      id-token: write
      contents: read
    steps:
      - name: Checkout code
        uses: actions/checkout@v6
        with:
          fetch-depth: 1

      - name: Run agent
        uses: pullfrog/pullfrog@v0
        with:
          prompt: \${{ inputs.prompt }}
        env:
          ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}
          CLAUDE_CODE_OAUTH_TOKEN: \${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
`;
}

export function buildBenchmarkReadme(sourceRepos: string[]): string {
  return `# Benchmark replay repository

This repository is an isolated, throwaway replay used by an independent code-review benchmark.
It contains source trees copied from the upstream project${sourceRepos.length > 1 ? "s" : ""} below, exactly as they were
at the commits under review, with no later history:

${sourceRepos.map((r) => `- https://github.com/${r}`).join("\n")}

Every upstream file keeps its original license (see the upstream \`LICENSE\`). All credit for the code belongs to
the upstream authors. Upstream CI workflows were removed; the only workflow here runs the review tool being measured.

Each \`base/<id>\` / \`head/<id>\` branch pair differs only by the upstream change under review.
`;
}

export function buildFallbackReadme(sourceRepo: string): string {
  return `# ${sourceRepo.split("/")[1] ?? sourceRepo} (benchmark replay)

Replay of \`${sourceRepo}\` for a code-review benchmark. See \`README-BENCHMARK.md\`.
`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------------------------------------------------

export interface ReplayGroup {
  /** `<owner>/<prefix><shortRepo>` */
  replayRepo: string;
  sourceRepo: string;
  rows: ManifestRow[];
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Groups rows by source repo; one isolated replay repo per source repo. */
export function planReplayRepos(rows: ManifestRow[], owner: string, prefix: string): ReplayGroup[] {
  const bySource = new Map<string, ManifestRow[]>();
  for (const r of rows) {
    const list = bySource.get(r.repo) ?? [];
    list.push(r);
    bySource.set(r.repo, list);
  }
  const shortCount = new Map<string, number>();
  for (const src of bySource.keys()) {
    const short = slug(src.split("/")[1] ?? src);
    shortCount.set(short, (shortCount.get(short) ?? 0) + 1);
  }
  return [...bySource.entries()].map(([sourceRepo, groupRows]) => {
    const [srcOwner = "", srcName = sourceRepo] = sourceRepo.split("/");
    const short = slug(srcName);
    const name = (shortCount.get(short) ?? 0) > 1 ? `${slug(srcOwner)}-${short}` : short;
    return { replayRepo: `${owner}/${prefix}${name}`, sourceRepo, rows: groupRows };
  });
}

export interface PullfrogMapEntry {
  id: string;
  mode: BenchmarkMode;
  bucket: string;
  source_repo: string;
  source_pr: number;
  language: string;
  additions: number;
  deletions: number;
  changed_files: number;
  base_sha: string;
  head_sha: string;
  replay_repo: string;
  replay_pr: number | null;
  replay_pr_url: string | null;
  /** Set by `pullfrog-trigger` so a re-run does not start a second review. */
  triggered_at?: string;
}

export function loadPullfrogMap(path: string): PullfrogMapEntry[] {
  return JSON.parse(readFileSync(path, "utf8")) as PullfrogMapEntry[];
}

function savePullfrogMap(path: string, entries: PullfrogMapEntry[]): void {
  writeFileSync(path, JSON.stringify(entries, null, 2) + "\n", "utf8");
}

// ---------------------------------------------------------------------------------------------------------------------
// Tree materialization
// ---------------------------------------------------------------------------------------------------------------------

const GIT_ID = ["-c", "user.name=bench", "-c", "user.email=bench@invalid"];

/** Replaces the working tree of `dir` (keeping `.git`) with exact blobs from `<sha>` (no `export-subst` / `export-ignore`), stripped of upstream CI, plus `extraFiles`. */
export function materializeReplayTree(
  shell: Shell,
  bareDir: string,
  sha: string,
  dir: string,
  extraFiles: Record<string, string>,
): void {
  for (const entry of readdirSync(dir)) {
    if (entry !== ".git") rmSync(join(dir, entry), { recursive: true, force: true });
  }
  extractTreeFromBareRepo(bareDir, sha, dir, (cmd, opts) => {
    must(shell, cmd, opts?.cwd, opts?.env);
  });
  // Upstream CI must never fire in a replay repo.
  rmSync(join(dir, ".github", "workflows"), { recursive: true, force: true });
  rmSync(join(dir, ".github", "dependabot.yml"), { force: true });
  rmSync(join(dir, ".github", "dependabot.yaml"), { force: true });
  for (const [rel, content] of Object.entries(extraFiles)) {
    mkdirSync(join(dir, rel, ".."), { recursive: true });
    writeFileSync(join(dir, rel), content, "utf8");
  }
}

function treeHasFile(shell: Shell, bareDir: string, sha: string, file: string): boolean {
  const r = shell(["git", "-C", bareDir, "ls-tree", "--name-only", sha, "--", file]);
  return r.ok && r.stdout.trim().length > 0;
}

function commitAll(shell: Shell, dir: string, message: string): void {
  must(shell, ["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "add", "-A", "-f"], dir);
  must(shell, ["git", ...GIT_ID, "commit", "-qm", message, "--allow-empty"], dir);
}

/** Files injected identically into every branch so only the upstream change shows up in `base..head`. */
function injectedFiles(opts: { owner: string; sourceRepos: string[]; needsReadme: boolean; readmeRepo: string }): Record<string, string> {
  const files: Record<string, string> = {
    [PULLFROG_WORKFLOW_PATH]: buildHardenedPullfrogWorkflowYaml(opts.owner),
    "README-BENCHMARK.md": buildBenchmarkReadme(opts.sourceRepos),
  };
  if (opts.needsReadme) files["README.md"] = buildFallbackReadme(opts.readmeRepo);
  return files;
}

// ---------------------------------------------------------------------------------------------------------------------
// pullfrog-setup
// ---------------------------------------------------------------------------------------------------------------------

export interface SetupOptions {
  manifestPath: string;
  owner: string;
  prefix: string;
  outDir: string;
  isPublic?: boolean;
  sshHost?: string;
  dryRun?: boolean;
  /** Reads the key from this env var and stores it as `ANTHROPIC_API_KEY` in every replay repo. */
  setSecretFromEnv?: string;
  cacheRoot?: string;
  workRoot?: string;
  shell?: Shell;
  log?: (line: string) => void;
}

export interface SetupResult {
  map: PullfrogMapEntry[];
  groups: ReplayGroup[];
}

function remoteUrls(replayRepo: string, sshHost?: string): string[] {
  const https = `https://github.com/${replayRepo}.git`;
  return sshHost ? [`git@${sshHost}:${replayRepo}.git`, https] : [https];
}

export function setupPullfrogReplayRepos(opts: SetupOptions): SetupResult {
  const shell = opts.shell ?? defaultShell;
  const log = opts.log ?? ((l: string) => console.log(l));
  const rows = parseManifestTsv(opts.manifestPath);
  if (rows.length === 0) throw new Error(`No rows in manifest ${opts.manifestPath}`);
  const groups = planReplayRepos(rows, opts.owner, opts.prefix);
  const mapPath = join(opts.outDir, "pullfrog-byok-map.json");
  const visibility = opts.isPublic ? "public" : "private";

  const baseEntry = (r: ManifestRow, replayRepo: string): PullfrogMapEntry => ({
    id: r.id,
    mode: r.mode,
    bucket: bucketFromNotes(r.notes),
    source_repo: r.repo,
    source_pr: r.pr,
    language: r.language,
    additions: r.additions,
    deletions: r.deletions,
    changed_files: r.changed_files,
    base_sha: r.base_sha,
    head_sha: r.head_sha,
    replay_repo: replayRepo,
    replay_pr: null,
    replay_pr_url: null,
  });

  if (opts.dryRun) {
    log(`[dry-run] ${groups.length} replay repo(s), ${rows.length} Draft PR(s), visibility=${visibility}, no GitHub mutation`);
    for (const g of groups) {
      log(`  ${g.replayRepo} <- ${g.sourceRepo} (${g.rows.length} PR(s))`);
      for (const r of g.rows) {
        log(`    ${r.id}: base/${r.id} ${r.base_sha.slice(0, 10)} -> head/${r.id} ${r.head_sha.slice(0, 10)} [${bucketFromNotes(r.notes)}]`);
      }
    }
    return { map: groups.flatMap((g) => g.rows.map((r) => baseEntry(r, g.replayRepo))), groups };
  }

  mkdirSync(opts.outDir, { recursive: true });
  const previous = new Map<string, PullfrogMapEntry>(
    (existsSync(mapPath) ? loadPullfrogMap(mapPath) : []).map((e) => [e.id, e]),
  );
  const map: PullfrogMapEntry[] = [];
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");
  const workRoot = opts.workRoot ?? join(tmpdir(), "wachiman-pullfrog-byok-work");
  mkdirSync(workRoot, { recursive: true });

  for (const g of groups) {
    log(`== ${g.replayRepo} <- ${g.sourceRepo}`);

    // 1. Repo
    if (!shell(["gh", "repo", "view", g.replayRepo, "--json", "name"]).ok) {
      must(shell, [
        "gh", "repo", "create", g.replayRepo, `--${visibility}`,
        "--description", `Isolated replay of ${g.sourceRepo} PRs for a code-review benchmark`,
      ]);
      log(`  created ${visibility} repo ${g.replayRepo}`);
    } else {
      log(`  repo exists, reusing`);
    }
    if (opts.setSecretFromEnv) {
      const key = process.env[opts.setSecretFromEnv];
      if (!key) throw new Error(`--set-secret: environment variable ${opts.setSecretFromEnv} is empty`);
      // The key goes through stdin, never argv, so it cannot show up in a process listing.
      const set = shell(["gh", "secret", "set", "ANTHROPIC_API_KEY", "--repo", g.replayRepo], { stdin: key });
      if (!set.ok) throw new Error(`gh secret set failed for ${g.replayRepo}: ${set.stderr.trim()}`);
      log(`  set ANTHROPIC_API_KEY`);
    }

    // 2. What is already on the remote
    let url = "";
    let remoteRefs = new Set<string>();
    for (const candidate of remoteUrls(g.replayRepo, opts.sshHost)) {
      const r = shell(["git", "ls-remote", "--heads", candidate]);
      if (r.ok) {
        url = candidate;
        remoteRefs = new Set(r.stdout.split("\n").map((l) => l.split("\t")[1] ?? "").filter(Boolean));
        break;
      }
    }
    if (!url) throw new Error(`Cannot reach ${g.replayRepo} over ${opts.sshHost ? "SSH or " : ""}HTTPS`);
    const hasMain = remoteRefs.has("refs/heads/main");
    const pending = g.rows.filter((r) => !remoteRefs.has(`refs/heads/base/${r.id}`) || !remoteRefs.has(`refs/heads/head/${r.id}`));

    // 3. Build + push whatever is missing
    if (!hasMain || pending.length > 0) {
      const work = join(workRoot, g.replayRepo.replace("/", "__"));
      rmSync(work, { recursive: true, force: true });
      mkdirSync(work, { recursive: true });
      must(shell, ["git", "init", "-q", "-b", "main"], work);

      const first = g.rows[0]!;
      const firstBare = ensureRepoCommits(cacheRoot, first.repo, first.base_sha, first.head_sha);
      const readmeFor = (bare: string, ...shas: string[]) => !shas.some((s) => treeHasFile(shell, bare, s, "README.md"));
      const common = { owner: opts.owner, sourceRepos: [g.sourceRepo], readmeRepo: g.sourceRepo };

      if (!hasMain) {
        materializeReplayTree(shell, firstBare, first.base_sha, work, injectedFiles({ ...common, needsReadme: readmeFor(firstBare, first.base_sha) }));
        commitAll(shell, work, "benchmark replay: main");
        must(shell, ["git", "push", url, "refs/heads/main:refs/heads/main"], work);
        log(`  pushed main`);
      } else {
        must(shell, ["git", ...GIT_ID, "commit", "-q", "--allow-empty", "-m", "init"], work);
      }

      for (const r of pending) {
        const bare = ensureRepoCommits(cacheRoot, r.repo, r.base_sha, r.head_sha);
        // Orphan start per row: a branch never carries history (or another PR's head) from a sibling row.
        const needsReadme = readmeFor(bare, r.base_sha, r.head_sha);
        const files = injectedFiles({ ...common, needsReadme });
        must(shell, ["git", "checkout", "-q", "--orphan", `work-${r.id}`], work);
        materializeReplayTree(shell, bare, r.base_sha, work, files);
        commitAll(shell, work, `base ${r.id}`);
        must(shell, ["git", "branch", "-f", `base/${r.id}`, "HEAD"], work);
        materializeReplayTree(shell, bare, r.head_sha, work, files);
        commitAll(shell, work, `head ${r.id}`);
        must(shell, ["git", "branch", "-f", `head/${r.id}`, "HEAD"], work);
        must(shell, ["git", "checkout", "-q", "main"], work);
        must(shell, ["git", "branch", "-D", `work-${r.id}`], work);
        must(shell, ["git", "push", url, `refs/heads/base/${r.id}:refs/heads/base/${r.id}`, `refs/heads/head/${r.id}:refs/heads/head/${r.id}`], work);
        log(`  pushed base/${r.id} + head/${r.id}`);
      }
      rmSync(work, { recursive: true, force: true });
    }

    // 4. Draft PRs
    for (const r of g.rows) {
      const entry = baseEntry(r, g.replayRepo);
      const prior = previous.get(r.id);
      if (prior?.replay_pr && prior.replay_repo === g.replayRepo) {
        map.push({ ...entry, replay_pr: prior.replay_pr, replay_pr_url: prior.replay_pr_url, ...(prior.triggered_at ? { triggered_at: prior.triggered_at } : {}) });
        log(`  ${r.id}: PR #${prior.replay_pr} already recorded`);
        continue;
      }
      const existing = shell(["gh", "pr", "list", "--repo", g.replayRepo, "--head", `head/${r.id}`, "--state", "all", "--json", "number,url", "--limit", "1"]);
      const found = existing.ok ? (JSON.parse(existing.stdout || "[]") as Array<{ number: number; url: string }>)[0] : undefined;
      if (found) {
        map.push({ ...entry, replay_pr: found.number, replay_pr_url: found.url });
        log(`  ${r.id}: PR #${found.number} exists, reusing`);
        continue;
      }
      const titleRes = shell(["gh", "api", `repos/${r.repo}/pulls/${r.pr}`, "--jq", ".title"]);
      const title = titleRes.ok && titleRes.stdout.trim() ? titleRes.stdout.trim() : `Replay ${r.id}`;
      const created = must(shell, [
        "gh", "pr", "create", "--repo", g.replayRepo, "--draft",
        "--base", `base/${r.id}`, "--head", `head/${r.id}`,
        "--title", title, "--body", `Replay of one change for a code-review benchmark (${r.id}).`,
      ]).trim();
      const url2 = created.split(/\s+/).find((t) => /\/pull\/\d+/.test(t)) ?? "";
      const n = Number(/\/pull\/(\d+)/.exec(url2)?.[1] ?? 0);
      if (!n) throw new Error(`Could not read PR number from gh output: ${created}`);
      map.push({ ...entry, replay_pr: n, replay_pr_url: url2 });
      log(`  ${r.id}: opened Draft PR #${n}`);
    }
    // Persist progress after every repo so a crash never loses recorded PRs.
    const done = new Set(map.map((e) => e.id));
    savePullfrogMap(mapPath, [...map, ...[...previous.values()].filter((e) => !done.has(e.id))]);
  }

  log(`Wrote ${mapPath} (${map.length} entries)`);
  return { map, groups };
}

// ---------------------------------------------------------------------------------------------------------------------
// pullfrog-trigger
// ---------------------------------------------------------------------------------------------------------------------

export interface TriggerOptions {
  mapPath: string;
  model?: string;
  effort?: string;
  mode?: "ready" | "comment";
  delaySec?: number;
  limit?: number;
  force?: boolean;
  dryRun?: boolean;
  shell?: Shell;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

export async function triggerPullfrogReviews(opts: TriggerOptions): Promise<{ triggered: string[]; skipped: string[] }> {
  const shell = opts.shell ?? defaultShell;
  const log = opts.log ?? ((l: string) => console.log(l));
  const sleep = opts.sleep ?? ((ms: number) => Bun.sleep(ms));
  const model = opts.model ?? "anthropic/claude-opus-5-5";
  const effort = opts.effort ?? "high";
  const mode = opts.mode ?? "ready";
  const delayMs = Math.max(0, (opts.delaySec ?? 10) * 1000);
  const map = loadPullfrogMap(opts.mapPath);
  const triggered: string[] = [];
  const skipped: string[] = [];

  for (const e of map) {
    if (opts.limit !== undefined && triggered.length >= opts.limit) break;
    if (!e.replay_pr) {
      skipped.push(e.id);
      log(`skip ${e.id}: no replay PR in map`);
      continue;
    }
    if (e.triggered_at && !opts.force) {
      skipped.push(e.id);
      log(`skip ${e.id}: already triggered at ${e.triggered_at}`);
      continue;
    }
    const body = `@pullfrog review this pull request --model=${model} --effort=${effort}`;
    if (opts.dryRun) {
      log(`[dry-run] ${e.id}: ${mode === "ready" ? `gh pr ready ${e.replay_pr}` : `comment "${body}"`} on ${e.replay_repo}`);
      triggered.push(e.id);
      continue;
    }
    if (mode === "ready") {
      const view = shell(["gh", "pr", "view", String(e.replay_pr), "--repo", e.replay_repo, "--json", "isDraft"]);
      const isDraft = view.ok ? (JSON.parse(view.stdout) as { isDraft: boolean }).isDraft : true;
      if (isDraft) must(shell, ["gh", "pr", "ready", String(e.replay_pr), "--repo", e.replay_repo]);
    } else {
      must(shell, ["gh", "pr", "comment", String(e.replay_pr), "--repo", e.replay_repo, "--body", body]);
    }
    e.triggered_at = new Date().toISOString();
    savePullfrogMap(opts.mapPath, map);
    triggered.push(e.id);
    log(`triggered ${e.id} (${mode}) -> ${e.replay_pr_url}`);
    if (delayMs > 0) await sleep(delayMs);
  }
  return { triggered, skipped };
}

// ---------------------------------------------------------------------------------------------------------------------
// pullfrog-harvest
// ---------------------------------------------------------------------------------------------------------------------

interface GhUser {
  login?: string;
}
interface GhReview {
  id: number;
  user?: GhUser;
  body?: string | null;
  commit_id?: string;
  submitted_at?: string;
  html_url?: string;
}
interface GhInlineComment {
  id: number;
  user?: GhUser;
  body?: string;
  path?: string;
  line?: number | null;
  original_line?: number | null;
  html_url?: string;
  in_reply_to_id?: number | null;
  pull_request_review_id?: number | null;
}
interface GhIssueComment {
  user?: GhUser;
  body?: string;
  created_at?: string;
}

function ghPages<T>(shell: Shell, endpoint: string): T[] {
  const r = shell(["gh", "api", "--paginate", "--slurp", endpoint]);
  if (!r.ok) throw new Error(`gh api ${endpoint} failed: ${r.stderr.trim()}`);
  const pages = JSON.parse(r.stdout || "[]") as unknown;
  return (Array.isArray(pages) ? pages : []).flat() as T[];
}

const isPullfrog = (u?: GhUser) => identifyRivalBot(u?.login) === "pullfrog";

export interface HarvestOptions {
  mapPath: string;
  outDir: string;
  dryRun?: boolean;
  shell?: Shell;
  log?: (line: string) => void;
}

export function harvestPullfrogByok(opts: HarvestOptions): { reviews: number; summaries: ExternalArmRunSummary[]; missing: string[] } {
  const shell = opts.shell ?? defaultShell;
  const log = opts.log ?? ((l: string) => console.log(l));
  const map = loadPullfrogMap(opts.mapPath);
  const reviewsDir = join(opts.outDir, "pullfrog-byok-reviews");
  const runsDir = join(opts.outDir, "pullfrog-byok-runs");
  const summaries: ExternalArmRunSummary[] = [];
  const missing: string[] = [];
  let reviewsWritten = 0;

  if (opts.dryRun) {
    for (const e of map) log(`[dry-run] would harvest ${e.id} from ${e.replay_repo}#${e.replay_pr ?? "?"}`);
    return { reviews: 0, summaries, missing };
  }
  mkdirSync(reviewsDir, { recursive: true });
  mkdirSync(runsDir, { recursive: true });

  for (const e of map) {
    if (!e.replay_pr) {
      missing.push(e.id);
      continue;
    }
    const base = `repos/${e.replay_repo}`;
    const reviews = ghPages<GhReview>(shell, `${base}/pulls/${e.replay_pr}/reviews`).filter((r) => isPullfrog(r.user));
    const inline = ghPages<GhInlineComment>(shell, `${base}/pulls/${e.replay_pr}/comments`).filter((c) => isPullfrog(c.user));
    const issueComments = ghPages<GhIssueComment>(shell, `${base}/issues/${e.replay_pr}/comments`).filter((c) => isPullfrog(c.user));
    if (reviews.length === 0 && inline.length === 0 && issueComments.length === 0) {
      missing.push(e.id);
      log(`no Pullfrog output yet for ${e.id} (${e.replay_pr_url})`);
      continue;
    }

    reviews.sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
    const latest = reviews[reviews.length - 1];
    const scoped = latest ? inline.filter((c) => !c.pull_request_review_id || c.pull_request_review_id === latest.id) : inline;

    const findings: NormalizedFinding[] = [];
    for (const c of scoped) {
      if (c.in_reply_to_id) continue;
      const raw = c.body ?? "";
      const text = sanitizeForBlindJudge(raw);
      if (!text) continue;
      findings.push({
        local_id: `f${String(findings.length + 1).padStart(2, "0")}`,
        path: c.path ?? "(unknown)",
        line: c.line ?? c.original_line ?? 0,
        text,
        raw_severity: /alt="(P[0-4])"/i.exec(raw)?.[1] ?? "",
        ...(c.html_url ? { url: c.html_url } : {}),
      });
    }

    // Also harvest findings Pullfrog placed in its review body (`### Non-blocking` / `### Blocking`).
    for (const bf of extractPullfrogBodyFindings(latest?.body ?? "")) {
      findings.push({
        local_id: `f${String(findings.length + 1).padStart(2, "0")}`,
        path: bf.path,
        line: bf.line,
        text: bf.text,
        raw_severity: bf.raw_severity,
        ...(latest?.html_url ? { url: latest.html_url } : {}),
      });
    }

    const bodies = [
      ...(latest ? [latest.body ?? ""] : []),
      ...issueComments.reverse().map((c) => c.body ?? ""),
      ...scoped.map((c) => c.body ?? ""),
    ];
    const runId = bodies.map(extractWorkflowRunId).find((id) => id !== null) ?? null;

    let metrics: PullfrogLogMetrics | null = null;
    if (runId) {
      const logRes = shell(["gh", "run", "view", runId, "--repo", e.replay_repo, "--log"]);
      if (logRes.ok) metrics = parsePullfrogActionsLog(logRes.stdout);
      else log(`  could not read run ${runId} log for ${e.id}: ${logRes.stderr.trim()}`);
    } else {
      log(`  no workflow run link found for ${e.id}; cost/turns/wall left null`);
    }

    const disclosed =
      metrics && metrics.model !== "unknown" ? metrics.model : extractDisclosedModel("pullfrog", latest?.body ?? "");
    const captured: CapturedBotReview = {
      repo: e.source_repo,
      pr: e.source_pr,
      bot: "pullfrog-byok",
      bot_login: "pullfrog[bot]",
      commit_id: latest?.commit_id ?? "",
      review_id: latest?.id ?? 0,
      submitted_at: latest?.submitted_at ?? "",
      model_disclosed: disclosed,
      url: latest?.html_url ?? e.replay_pr_url ?? "",
      findings,
      raw_body_excerpt: (latest?.body ?? "").slice(0, 600),
    };
    writeFileSync(join(reviewsDir, `${e.id}.json`), JSON.stringify([captured], null, 2) + "\n", "utf8");
    reviewsWritten++;

    summaries.push({
      id: e.id,
      mode: e.mode,
      repo: e.source_repo,
      pr: e.source_pr,
      tool: "pullfrog-byok",
      bucket: e.bucket,
      model: metrics?.model ?? disclosed,
      effort: metrics?.effort ?? "unknown",
      tier: metrics?.tier ?? "unknown",
      cost_usd: metrics?.cost_usd ?? null,
      input_tokens: metrics?.input_tokens ?? null,
      cache_read_tokens: metrics?.cache_read_tokens ?? null,
      cache_write_tokens: metrics?.cache_write_tokens ?? null,
      output_tokens: metrics?.output_tokens ?? null,
      total_tokens: metrics?.total_tokens ?? null,
      turns: metrics?.turns ?? null,
      wall_seconds: metrics?.wall_seconds ?? null,
      findings_count: findings.length,
      run_id: runId,
      replay_repo: e.replay_repo,
      replay_pr_url: e.replay_pr_url ?? "",
    });
    log(`harvested ${e.id}: ${findings.length} finding(s), cost=${metrics?.cost_usd ?? "n/a"}`);
  }

  writeFileSync(join(runsDir, "summary.json"), JSON.stringify(summaries, null, 2) + "\n", "utf8");
  return { reviews: reviewsWritten, summaries, missing };
}

// ---------------------------------------------------------------------------------------------------------------------
// pullfrog-cleanup-secrets
// ---------------------------------------------------------------------------------------------------------------------

export interface CleanupOptions {
  mapPath: string;
  secrets?: string[];
  dryRun?: boolean;
  shell?: Shell;
  log?: (line: string) => void;
}

export function cleanupPullfrogSecrets(opts: CleanupOptions): { deleted: string[]; failed: string[] } {
  const shell = opts.shell ?? defaultShell;
  const log = opts.log ?? ((l: string) => console.log(l));
  const secrets = opts.secrets && opts.secrets.length > 0 ? opts.secrets : ["ANTHROPIC_API_KEY"];
  const repos = [...new Set(loadPullfrogMap(opts.mapPath).map((e) => e.replay_repo))];
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const repo of repos) {
    for (const secret of secrets) {
      const label = `${repo}:${secret}`;
      if (opts.dryRun) {
        log(`[dry-run] gh secret delete ${secret} --repo ${repo}`);
        continue;
      }
      const r = shell(["gh", "secret", "delete", secret, "--repo", repo]);
      if (r.ok) {
        deleted.push(label);
        log(`deleted ${label}`);
      } else if (/not found|404/i.test(r.stderr)) {
        log(`absent ${label}`);
      } else {
        failed.push(label);
        log(`FAILED ${label}: ${r.stderr.trim()}`);
      }
    }
  }
  return { deleted, failed };
}
