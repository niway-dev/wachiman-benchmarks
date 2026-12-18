/**
 * Automated blind judge runner for `2026-12-oss-benchmark`.
 *
 * For each blind packet (`packets/<id>.md`):
 * 1. Checks out the exact zero-leak 2-commit fixture (`base` -> `head`) so the judge verifies every
 *    finding directly against real code at `head` (never judging from prose alone).
 * 2. Invokes `claude -p` with `--strict-mcp-config` (empty MCP config to avoid connector token bloat),
 *    read-only tools (`Read,Glob,Grep`), and the structured rubric in `prompts/judge.md`.
 * 3. Validates strict JSON output (`verdict`, `defect_class`, `evidence_location`, `difficulty`,
 *    `actionability`, `cluster_id`, `rationale`) and enforces a hard cumulative `--max-spend-usd` cap.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseManifestTsv } from "./packets.ts";
import { buildZeroLeakFixture, ensureRepoCommits } from "./run.ts";
import type {
  Actionability,
  DefectClass,
  EvidenceLocation,
  JudgePacketResult,
  JudgeVerdict,
  JudgedFinding,
  ManifestRow,
} from "./types.ts";

export type CrossJudgeProvider = "codex" | "antigravity";

/**
 * Canonical judge defaults for `2026-12-oss-benchmark`:
 * - Primary blind judge: Claude Sonnet 5.5 (`high`), capped by `--max-spend-usd`.
 * - Cross-family judge: Codex `gpt-6.1-sol` (`medium`) by default, or an explicit
 *   stratified 20-PR sample on Antigravity `gemini-4-neon` (`medium`) — never full
 *   51/51 Neon High.
 */
export const BENCHMARK_JUDGE_DEFAULTS = {
  primary: {
    model: "claude-sonnet-5-5",
    effort: "high",
  },
  cross: {
    provider: "codex" as CrossJudgeProvider,
    codex: {
      model: "gpt-6.1-sol",
      effort: "medium",
      maxCases: undefined as number | undefined,
    },
    antigravity: {
      model: "gemini-4-neon",
      effort: "medium",
      maxCases: 20,
    },
  },
} as const;

export function resolveCrossJudgeConfig(opts: {
  provider?: CrossJudgeProvider;
  model?: string;
  effort?: string;
  maxCases?: number;
}): {
  provider: CrossJudgeProvider;
  model: string;
  effort: string;
  maxCases: number | undefined;
} {
  const provider: CrossJudgeProvider =
    opts.provider ?? (opts.model?.startsWith("gemini-") ? "antigravity" : BENCHMARK_JUDGE_DEFAULTS.cross.provider);
  const preset = BENCHMARK_JUDGE_DEFAULTS.cross[provider];
  return {
    provider,
    model: opts.model ?? preset.model,
    effort: opts.effort ?? preset.effort,
    maxCases: opts.maxCases !== undefined ? opts.maxCases : preset.maxCases,
  };
}

/**
 * Deterministic stratified sample of `maxCases` rows balanced across `(mode, language)` buckets.
 * Preserves manifest order in the returned list.
 */
export function selectCrossJudgeSample(rows: ManifestRow[], maxCases?: number): ManifestRow[] {
  if (!maxCases || maxCases <= 0 || rows.length <= maxCases) return rows;
  const buckets = new Map<string, ManifestRow[]>();
  for (const row of rows) {
    const key = `${row.mode}:${row.language}`;
    const list = buckets.get(key) ?? [];
    list.push(row);
    buckets.set(key, list);
  }
  const orderedKeys = [...buckets.keys()].sort();
  for (const k of orderedKeys) {
    buckets.get(k)!.sort((a, b) => a.id.localeCompare(b.id));
  }
  const picked = new Set<string>();
  let round = 0;
  while (picked.size < maxCases) {
    let added = false;
    for (const k of orderedKeys) {
      const list = buckets.get(k)!;
      if (round < list.length) {
        picked.add(list[round]!.id);
        added = true;
        if (picked.size >= maxCases) break;
      }
    }
    if (!added) break;
    round++;
  }
  return rows.filter((r) => picked.has(r.id));
}

const JUDGE_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["case_id", "findings"],
  properties: {
    case_id: { type: "string" },
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "finding_id",
          "arm_label",
          "verdict",
          "defect_class",
          "evidence_location",
          "difficulty",
          "actionability",
          "cluster_id",
          "rationale",
        ],
        properties: {
          finding_id: { type: "string" },
          arm_label: { type: "string" },
          verdict: {
            type: "string",
            enum: ["real-critical", "real-important", "real-minor", "style-nit", "false-positive", "unverifiable"],
          },
          defect_class: {
            type: "string",
            enum: [
              "cross-file-contract",
              "async-concurrency",
              "state-transition",
              "error-handling",
              "security-auth",
              "data-integrity",
              "api-spec-misuse",
              "logic-edge-case",
              "resource-leak",
              "test-gap",
              "other",
            ],
          },
          evidence_location: {
            type: "string",
            enum: ["in-diff", "same-file-outside-diff", "cross-file", "external-api-or-runtime"],
          },
          difficulty: { type: "integer", minimum: 1, maximum: 5 },
          actionability: {
            type: "string",
            enum: ["must-fix-before-merge", "should-fix", "nice-to-have", "noise"],
          },
          cluster_id: { type: ["string", "null"] },
          rationale: { type: "string" },
        },
      },
    },
  },
} as const;

const VALID_VERDICTS = new Set<JudgeVerdict>([
  "real-critical",
  "real-important",
  "real-minor",
  "style-nit",
  "false-positive",
  "unverifiable",
]);

const VALID_CLASSES = new Set<DefectClass>([
  "cross-file-contract",
  "async-concurrency",
  "state-transition",
  "error-handling",
  "security-auth",
  "data-integrity",
  "api-spec-misuse",
  "logic-edge-case",
  "resource-leak",
  "test-gap",
  "other",
]);

const VALID_EVIDENCE = new Set<EvidenceLocation>([
  "in-diff",
  "same-file-outside-diff",
  "cross-file",
  "external-api-or-runtime",
]);

const VALID_ACTIONABILITY = new Set<Actionability>([
  "must-fix-before-merge",
  "should-fix",
  "nice-to-have",
  "noise",
]);

/** Extracts and validates the judge JSON payload from raw model text (tolerates fenced ```json blocks). */
export function parseJudgeJsonResponse(rawText: string, expectedCaseId: string): JudgedFinding[] {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error(`Judge output for ${expectedCaseId} contained no JSON object`);

  const parsed = JSON.parse(candidate.slice(start, end + 1)) as {
    case_id?: string;
    findings?: unknown[];
  };
  if (!Array.isArray(parsed.findings)) {
    throw new Error(`Judge JSON for ${expectedCaseId} missing 'findings' array`);
  }

  return parsed.findings.map((item, idx) => {
    if (typeof item !== "object" || item === null) {
      throw new Error(`Finding #${idx} for ${expectedCaseId} is not an object`);
    }
    const r = item as Record<string, unknown>;
    const verdict = String(r.verdict ?? "") as JudgeVerdict;
    const defect_class = (VALID_CLASSES.has(String(r.defect_class ?? "") as DefectClass)
      ? String(r.defect_class)
      : "other") as DefectClass;
    const evidence_location = (VALID_EVIDENCE.has(String(r.evidence_location ?? "") as EvidenceLocation)
      ? String(r.evidence_location)
      : "in-diff") as EvidenceLocation;
    const actionability = (VALID_ACTIONABILITY.has(String(r.actionability ?? "") as Actionability)
      ? String(r.actionability)
      : "nice-to-have") as Actionability;
    const rawDiff = Number(r.difficulty ?? 3);
    const difficulty = Math.max(1, Math.min(5, Math.round(Number.isFinite(rawDiff) ? rawDiff : 3))) as
      | 1
      | 2
      | 3
      | 4
      | 5;

    if (!VALID_VERDICTS.has(verdict)) {
      throw new Error(`Invalid verdict "${verdict}" for finding ${String(r.finding_id ?? idx)} in ${expectedCaseId}`);
    }

    const clusterId =
      verdict === "false-positive" || verdict === "style-nit" || verdict === "unverifiable"
        ? null
        : typeof r.cluster_id === "string" && r.cluster_id.trim()
          ? r.cluster_id.trim()
          : `solo-${String(r.finding_id ?? idx)}`;

    return {
      finding_id: String(r.finding_id ?? `f${idx + 1}`),
      arm_label: String(r.arm_label ?? ""),
      verdict,
      defect_class,
      evidence_location,
      difficulty,
      actionability,
      cluster_id: clusterId,
      rationale: String(r.rationale ?? "").trim(),
    };
  });
}

export async function runBlindJudge(opts: {
  manifestPath: string;
  outDir: string;
  judgePromptPath?: string;
  model?: string;
  effort?: string;
  maxSpendUsd?: number;
  perCaseBudgetUsd?: number;
  cacheRoot?: string;
  allowApiKey?: boolean;
  dryRun?: boolean;
  keepExisting?: boolean;
}): Promise<{ judged: number; totalCostUsd: number; stoppedByCap: boolean }> {
  const rows = parseManifestTsv(opts.manifestPath);
  const packetsDir = join(opts.outDir, "packets");
  const judgedDir = join(opts.outDir, "judged");
  mkdirSync(judgedDir, { recursive: true });

  const promptPath = opts.judgePromptPath ?? join(dirname(import.meta.dir), "prompts", "judge.md");
  const rubricText = readFileSync(promptPath, "utf8");
  const model = opts.model ?? "claude-sonnet-5-5";
  const effort = opts.effort ?? "high";
  const maxSpend = opts.maxSpendUsd ?? 15.0;
  const perCaseBudget = opts.perCaseBudgetUsd ?? 1.5;
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");

  // Empty MCP config file so claude.ai connectors never bloat judge prompt tokens.
  const emptyMcpPath = join(tmpdir(), "wachiman-oss-empty-mcp.json");
  writeFileSync(emptyMcpPath, JSON.stringify({ mcpServers: {} }), "utf8");

  let totalCostUsd = 0;
  let judged = 0;
  let stoppedByCap = false;

  for (const row of rows) {
    const packetPath = join(packetsDir, `${row.id}.md`);
    if (!existsSync(packetPath)) continue;

    const outPath = join(judgedDir, `${row.id}.json`);
    if (opts.keepExisting !== false && existsSync(outPath)) {
      const existing = JSON.parse(readFileSync(outPath, "utf8")) as JudgePacketResult;
      totalCostUsd += existing.cost_usd;
      judged++;
      console.log(`[kept-judge] ${row.id} ($${existing.cost_usd.toFixed(3)}, ${existing.findings.length} findings)`);
      continue;
    }

    if (totalCostUsd >= maxSpend) {
      console.warn(`[stop-judge] Spend cap $${maxSpend.toFixed(2)} reached ($${totalCostUsd.toFixed(2)} spent).`);
      stoppedByCap = true;
      break;
    }

    if (opts.dryRun) {
      console.log(`[dry-run-judge] ${row.id} model=${model} effort=${effort} packet=${packetPath}`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const fixtureDir = join(tmpdir(), `wachiman-oss-judge-${row.id}-${Date.now()}`);
    try {
      buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir);
      const diffProc = Bun.spawnSync(["git", "-C", fixtureDir, "diff", "HEAD~1", "HEAD"], {
        stdout: "pipe",
        stderr: "pipe",
      });
      const diffText = diffProc.stdout.toString("utf8").slice(0, 80_000);
      const packetText = readFileSync(packetPath, "utf8");

      const fullPrompt = [
        rubricText,
        "",
        "---",
        "",
        packetText,
        "",
        "## PR Diff (`HEAD~1..HEAD`)",
        "```diff",
        diffText,
        "```",
        "",
        "You have read-only access to the full repository at `HEAD` via Read, Glob, and Grep.",
        "Open any cited or related files needed to verify each claim, then return ONLY the JSON object.",
      ].join("\n");

      const childEnv: Record<string, string | undefined> = {
        ...process.env,
        CLAUDE_CONFIG_DIR:
          process.env.BENCH_CLAUDE_CONFIG_DIR ?? process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude-personal"),
      };
      if (!opts.allowApiKey) delete childEnv.ANTHROPIC_API_KEY;

      const t0 = Date.now();
      const proc = Bun.spawnSync(
        [
          "claude",
          "-p",
          "--model",
          model,
          "--effort",
          effort,
          "--tools",
          "Read,Glob,Grep",
          "--strict-mcp-config",
          "--mcp-config",
          emptyMcpPath,
          "--no-session-persistence",
          "--max-budget-usd",
          String(perCaseBudget),
          "--output-format",
          "json",
          "--json-schema",
          JSON.stringify(JUDGE_OUTPUT_SCHEMA),
        ],
        {
          cwd: fixtureDir,
          env: childEnv,
          stdin: new TextEncoder().encode(fullPrompt),
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const durationMs = Date.now() - t0;

      if (proc.exitCode !== 0) {
        console.error(`[fail-judge] ${row.id} exit=${proc.exitCode}: ${proc.stderr.toString("utf8").slice(0, 400)}`);
        continue;
      }

      const cliEnvelope = JSON.parse(proc.stdout.toString("utf8")) as {
        result?: string;
        structured_output?: unknown;
        total_cost_usd?: number;
      };
      const costUsd = Number(cliEnvelope.total_cost_usd ?? 0);
      let findings: JudgedFinding[];
      try {
        const rawPayload =
          cliEnvelope.structured_output !== undefined
            ? JSON.stringify(cliEnvelope.structured_output)
            : (cliEnvelope.result ?? "");
        findings = parseJudgeJsonResponse(rawPayload, row.id);
      } catch (err) {
        console.error(`[fail-judge-parse] ${row.id}: ${err instanceof Error ? err.message : String(err)}`);
        continue;
      }

      const result: JudgePacketResult = {
        case_id: row.id,
        judge_model: `${model}(${effort})`,
        cost_usd: Number(costUsd.toFixed(4)),
        duration_ms: durationMs,
        findings,
      };
      writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", "utf8");
      totalCostUsd += costUsd;
      judged++;
      console.log(`[ok-judge] ${row.id} $${costUsd.toFixed(3)} (${Math.round(durationMs / 1000)}s, ${findings.length} judged)`);
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
    }
  }

  return { judged, totalCostUsd, stoppedByCap };
}

/**
 * Decides whether a case warrants a cross-family second judge pass (`gpt-6.2-sol`):
 * - Any High-severity (`real-critical` or `real-important`) finding in the primary judge output
 * - Any Mode 2 (`target`) case with >=1 finding
 * - Any finding disagreement across arms (e.g. a real finding only caught by a subset of arms, or a false-positive)
 */
export function shouldRunCrossJudge(primary: JudgePacketResult, mode: string, armCount: number): boolean {
  if (primary.findings.length === 0) return false;
  if (primary.findings.some((f) => f.verdict === "real-critical" || f.verdict === "real-important")) return true;
  if (mode === "target") return true;
  if (primary.findings.some((f) => f.verdict === "false-positive")) return true;
  // Arm disagreement: a real finding cluster not shared by all arms
  const clusterArms = new Map<string, Set<string>>();
  for (const f of primary.findings) {
    if (!f.cluster_id) continue;
    const s = clusterArms.get(f.cluster_id) ?? new Set<string>();
    s.add(f.arm_label);
    clusterArms.set(f.cluster_id, s);
  }
  for (const arms of clusterArms.values()) {
    if (arms.size < armCount) return true;
  }
  return false;
}

/**
 * Cross-family blind second judge using OpenAI Codex (`gpt-6.1-sol`, medium by default)
 * or Antigravity (`gemini-4-neon`, medium, capped to a stratified 20-PR sample by default).
 * Reads the exact same anonymized blind packet (`packets/<id>.md`) and zero-leak fixture at `head`
 * with zero access to the primary judge's verdicts (no anchoring bias).
 */
export async function runCrossFamilyJudge(opts: {
  manifestPath: string;
  outDir: string;
  judgePromptPath?: string;
  provider?: CrossJudgeProvider;
  model?: string;
  effort?: string;
  maxCases?: number;
  caseFilter?: "high-and-disagreements" | "all";
  cacheRoot?: string;
  dryRun?: boolean;
  keepExisting?: boolean;
}): Promise<{ judged: number; skipped: number }> {
  const allRows = parseManifestTsv(opts.manifestPath);
  const packetsDir = join(opts.outDir, "packets");
  const primaryDir = join(opts.outDir, "judged");
  const crossDir = join(opts.outDir, "judged-cross");
  const keyPath = join(opts.outDir, "key", "key.json");
  mkdirSync(crossDir, { recursive: true });

  const keyMap = existsSync(keyPath)
    ? (JSON.parse(readFileSync(keyPath, "utf8")) as Record<string, { arms: Record<string, unknown> }>)
    : {};

  const promptPath = opts.judgePromptPath ?? join(dirname(import.meta.dir), "prompts", "judge.md");
  const rubricText = readFileSync(promptPath, "utf8");
  const resolved = resolveCrossJudgeConfig({
    provider: opts.provider,
    model: opts.model,
    effort: opts.effort,
    maxCases: opts.maxCases,
  });
  const { provider, model, effort, maxCases } = resolved;
  const filter = opts.caseFilter ?? "high-and-disagreements";
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");

  let judged = 0;
  let skipped = 0;

  const eligibleRows: ManifestRow[] = [];
  for (const row of allRows) {
    const packetPath = join(packetsDir, `${row.id}.md`);
    if (!existsSync(packetPath)) continue;

    const primaryPath = join(primaryDir, `${row.id}.json`);
    if (filter === "high-and-disagreements" && existsSync(primaryPath)) {
      const primary = JSON.parse(readFileSync(primaryPath, "utf8")) as JudgePacketResult;
      const armCount = Object.keys(keyMap[row.id]?.arms ?? {}).length || 2;
      if (!shouldRunCrossJudge(primary, row.mode, armCount)) {
        skipped++;
        continue;
      }
    }
    eligibleRows.push(row);
  }

  const rows = selectCrossJudgeSample(eligibleRows, maxCases);
  skipped += eligibleRows.length - rows.length;

  for (const row of rows) {
    const packetPath = join(packetsDir, `${row.id}.md`);
    const outPath = join(crossDir, `${row.id}.json`);
    if (opts.keepExisting !== false && existsSync(outPath)) {
      judged++;
      console.log(`[kept-cross-judge] ${row.id}`);
      continue;
    }

    if (opts.dryRun) {
      console.log(`[dry-run-cross-judge] ${row.id} provider=${provider} model=${model} effort=${effort}`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const fixtureDir = join(tmpdir(), `wachiman-oss-xjudge-${row.id}-${Date.now()}`);
    const outMsgFile = join(tmpdir(), `wachiman-oss-xjudge-msg-${row.id}-${Date.now()}.txt`);
    const schemaFile = join(tmpdir(), `wachiman-oss-xjudge-schema-${row.id}-${Date.now()}.json`);
    try {
      buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir);
      const diffProc = Bun.spawnSync(["git", "-C", fixtureDir, "diff", "HEAD~1", "HEAD"], {
        stdout: "pipe",
        stderr: "pipe",
      });
      const diffText = diffProc.stdout.toString("utf8").slice(0, 80_000);
      const packetText = readFileSync(packetPath, "utf8");

      const fullPrompt = [
        rubricText,
        "",
        "---",
        "",
        packetText,
        "",
        "## PR Diff (`HEAD~1..HEAD`)",
        "```diff",
        diffText,
        "```",
        "",
        "You have read-only access to the repository at `HEAD` in the current working directory.",
        "Inspect any cited or related files needed to verify each claim, then return ONLY the JSON object.",
      ].join("\n");

      const t0 = Date.now();
      let rawOut = "";
      if (provider === "antigravity") {
        writeFileSync(schemaFile, JSON.stringify(JUDGE_OUTPUT_SCHEMA), "utf8");
        const proc = Bun.spawnSync(
          [
            "agy",
            "--print",
            "--model",
            model,
            "--effort",
            effort,
            "--sandbox",
            "--disable-slash-commands",
            "--output-format",
            "json",
            "--json-schema",
            schemaFile,
          ],
          {
            cwd: fixtureDir,
            env: process.env,
            stdin: new TextEncoder().encode(fullPrompt),
            stdout: "pipe",
            stderr: "pipe",
          },
        );
        if (proc.exitCode !== 0) {
          console.error(
            `[fail-cross-judge] ${row.id} exit=${proc.exitCode}: ${proc.stderr.toString("utf8").slice(0, 400)}`,
          );
          continue;
        }
        const stdout = proc.stdout.toString("utf8").trim();
        try {
          const envelope = JSON.parse(stdout) as { result?: unknown; structured_output?: unknown };
          const payload = envelope.structured_output ?? envelope.result ?? envelope;
          rawOut = typeof payload === "string" ? payload : JSON.stringify(payload);
        } catch {
          rawOut = stdout;
        }
      } else {
        const proc = Bun.spawnSync(
          [
            "codex",
            "exec",
            "-m",
            model,
            "-c",
            `model_reasoning_effort="${effort}"`,
            "--sandbox",
            "read-only",
            "--ephemeral",
            "--skip-git-repo-check",
            "-C",
            fixtureDir,
            "-o",
            outMsgFile,
            "-",
          ],
          {
            env: process.env,
            stdin: new TextEncoder().encode(fullPrompt),
            stdout: "pipe",
            stderr: "pipe",
          },
        );
        if (proc.exitCode !== 0 || !existsSync(outMsgFile)) {
          console.error(
            `[fail-cross-judge] ${row.id} exit=${proc.exitCode}: ${proc.stderr.toString("utf8").slice(0, 400)}`,
          );
          continue;
        }
        rawOut = readFileSync(outMsgFile, "utf8");
      }
      const durationMs = Date.now() - t0;

      const findings = parseJudgeJsonResponse(rawOut, row.id);
      const result: JudgePacketResult = {
        case_id: row.id,
        judge_model: `${model}(${effort})`,
        cost_usd: 0,
        duration_ms: durationMs,
        findings,
      };
      writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", "utf8");
      judged++;
      console.log(
        `[ok-cross-judge] ${row.id} ${provider}:${model}(${effort}) (${Math.round(durationMs / 1000)}s, ${findings.length} judged)`,
      );
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
      rmSync(outMsgFile, { force: true });
      rmSync(schemaFile, { force: true });
    }
  }

  return { judged, skipped };
}
