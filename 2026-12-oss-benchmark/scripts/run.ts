/**
 * Automated zero-leak Wachiman runner for `2026-12-oss-benchmark`.
 *
 * Guarantees:
 * - Zero leak: builds a fresh two-commit git fixture (`base` -> `head`) from `git archive`
 *   so the engine NEVER sees later commits, fix SHAs, or PR review threads.
 * - Hard spend cap (`--max-spend-usd`): stops before starting a PR once cumulative spend reaches cap.
 * - Sequential execution: runs one PR at a time so costs and wall-clock times are clean.
 * - Subscription-safe: unsets `ANTHROPIC_API_KEY` by default unless `--allow-api-key` is passed.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseManifestTsv } from "./packets.ts";
import type { BenchmarkMode, ManifestRow, WachimanRunSummary, WachimanStageCosts } from "./types.ts";

function runSync(cmd: string[], opts: { cwd?: string; env?: Record<string, string | undefined> } = {}): {
  ok: boolean;
  stdout: string;
  stderr: string;
  code: number;
} {
  const proc = Bun.spawnSync(cmd, {
    cwd: opts.cwd,
    env: opts.env ?? process.env,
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

/** Builds a zero-leak 2-commit fixture repository from `git archive` (no history after `headSha`). */
export function buildZeroLeakFixture(bareRepoDir: string, baseSha: string, headSha: string, fixtureDir: string): string {
  rmSync(fixtureDir, { recursive: true, force: true });
  mkdirSync(fixtureDir, { recursive: true });

  const must = (cmd: string[], cwd?: string) => {
    const r = runSync(cmd, { cwd });
    if (!r.ok) throw new Error(`Command failed (${cmd.join(" ")}): ${r.stderr}`);
    return r.stdout;
  };

  must(["git", "init", "-q", "-b", "bench-pr"], fixtureDir);

  // Extract base archive
  const archiveBase = Bun.spawnSync(
    ["bash", "-lc", `git -C "${bareRepoDir}" archive "${baseSha}" | tar -x -C "${fixtureDir}"`],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (archiveBase.exitCode !== 0) throw new Error(`archive base failed: ${archiveBase.stderr.toString()}`);
  must(["git", "add", "-A"], fixtureDir);
  must(["git", "-c", "user.name=bench", "-c", "user.email=bench@invalid", "commit", "-qm", "base", "--allow-empty"], fixtureDir);

  // Replace tree with head archive
  must(["git", "rm", "-rfq", "--ignore-unmatch", "."], fixtureDir);
  const archiveHead = Bun.spawnSync(
    ["bash", "-lc", `git -C "${bareRepoDir}" archive "${headSha}" | tar -x -C "${fixtureDir}"`],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (archiveHead.exitCode !== 0) throw new Error(`archive head failed: ${archiveHead.stderr.toString()}`);
  must(["git", "add", "-A"], fixtureDir);
  must(["git", "-c", "user.name=bench", "-c", "user.email=bench@invalid", "commit", "-qm", "head", "--allow-empty"], fixtureDir);

  return must(["git", "rev-parse", "HEAD~1"], fixtureDir).trim();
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

  const perPrBudget = opts.perPrBudgetUsd ?? 3.0;
  const maxSpend = opts.maxSpendUsd ?? 25.0;
  const profile = opts.profile ?? "isolated:personal";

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

    const args = [
      opts.wachimanBin,
      "local",
      "--repo-dir",
      "<fixture>",
      "--base",
      "<base-sha>",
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

    if (opts.dryRun) {
      console.log(`[dry-run] ${row.id} (${row.mode}) ${row.repo}#${row.pr}: bun ${args.join(" ")}`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const fixtureDir = join(tmpdir(), `wachiman-oss-fix-${row.id}-${Date.now()}`);
    try {
      const fixtureBase = buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir);
      const realArgs = args.map((a) => (a === "<fixture>" ? fixtureDir : a === "<base-sha>" ? fixtureBase : a));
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
