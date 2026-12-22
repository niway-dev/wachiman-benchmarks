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
import { homedir, tmpdir } from "node:os";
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

    const args = [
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
    const fixtureDir = join(tmpdir(), `wachiman-oss-prompt-${row.id}-${Date.now()}`);
    try {
      buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir);
      const fullPrompt = [
        "Review the change between HEAD~1 and HEAD in this repository (run `git diff HEAD~1..HEAD`).",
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
