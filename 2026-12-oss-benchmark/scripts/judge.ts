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
} from "./types.ts";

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

/** Validates an already-parsed judge payload object and normalizes its findings. */
export function validateJudgePayload(parsed: unknown, expectedCaseId: string): JudgedFinding[] {
  const payload =
    typeof parsed === "object" && parsed !== null ? (parsed as { findings?: unknown }) : undefined;
  if (!payload || !Array.isArray(payload.findings)) {
    throw new Error(`Judge JSON for ${expectedCaseId} missing 'findings' array`);
  }

  return payload.findings.map((item, idx) => {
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

/**
 * Extracts and validates the judge JSON payload from raw model text.
 * Tries candidate JSON strings in order: the raw trimmed text, the outermost fenced block
 * (first opening fence to last closing fence), then the first `{` to last `}` slice.
 * Accepts the first candidate that parses to an object with a `findings` array.
 */
export function parseJudgeJsonResponse(rawText: string, expectedCaseId: string): JudgedFinding[] {
  const trimmed = rawText.trim();
  const candidates: string[] = [trimmed];

  const fenceOpen = /```(?:json)?\s*/i.exec(trimmed);
  if (fenceOpen) {
    const bodyStart = fenceOpen.index + fenceOpen[0].length;
    const fenceClose = trimmed.lastIndexOf("```");
    if (fenceClose >= bodyStart) candidates.push(trimmed.slice(bodyStart, fenceClose).trim());
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end >= start) candidates.push(trimmed.slice(start, end + 1));

  let sawValidJson = false;
  for (const candidate of candidates) {
    if (!candidate) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      continue;
    }
    sawValidJson = true;
    if (typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { findings?: unknown }).findings)) {
      return validateJudgePayload(parsed, expectedCaseId);
    }
  }

  if (sawValidJson) {
    throw new Error(`Judge JSON for ${expectedCaseId} missing 'findings' array`);
  }
  throw new Error(`Judge output for ${expectedCaseId} contained no JSON object`);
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
      totalCostUsd += costUsd;
      let findings: JudgedFinding[];
      try {
        const structured = cliEnvelope.structured_output;
        if (typeof structured === "object" && structured !== null) {
          findings = validateJudgePayload(structured, row.id);
        } else {
          const rawPayload = typeof structured === "string" ? structured : (cliEnvelope.result ?? "");
          findings = parseJudgeJsonResponse(rawPayload, row.id);
        }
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
 * Cross-family blind second judge using OpenAI Codex (`gpt-6.2-sol`) in read-only sandbox mode.
 * Reads the exact same anonymized blind packet (`packets/<id>.md`) and zero-leak fixture at `head`
 * with zero access to the primary judge's verdicts (no anchoring bias).
 */
export async function runCrossFamilyJudge(opts: {
  manifestPath: string;
  outDir: string;
  judgePromptPath?: string;
  model?: string;
  effort?: string;
  caseFilter?: "high-and-disagreements" | "all";
  cacheRoot?: string;
  dryRun?: boolean;
  keepExisting?: boolean;
}): Promise<{ judged: number; skipped: number }> {
  const rows = parseManifestTsv(opts.manifestPath);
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
  const model = opts.model ?? "gpt-6.2-sol";
  const effort = opts.effort ?? "high";
  const filter = opts.caseFilter ?? "high-and-disagreements";
  const cacheRoot = opts.cacheRoot ?? join(tmpdir(), "wachiman-oss-bench-cache");

  let judged = 0;
  let skipped = 0;

  for (const row of rows) {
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

    const outPath = join(crossDir, `${row.id}.json`);
    if (opts.keepExisting !== false && existsSync(outPath)) {
      judged++;
      console.log(`[kept-cross-judge] ${row.id}`);
      continue;
    }

    if (opts.dryRun) {
      console.log(`[dry-run-cross-judge] ${row.id} model=${model} effort=${effort}`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const fixtureDir = join(tmpdir(), `wachiman-oss-xjudge-${row.id}-${Date.now()}`);
    const outMsgFile = join(tmpdir(), `wachiman-oss-xjudge-msg-${row.id}-${Date.now()}.txt`);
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
      const durationMs = Date.now() - t0;

      if (proc.exitCode !== 0 || !existsSync(outMsgFile)) {
        console.error(
          `[fail-cross-judge] ${row.id} exit=${proc.exitCode}: ${proc.stderr.toString("utf8").slice(0, 400)}`,
        );
        continue;
      }

      const rawOut = readFileSync(outMsgFile, "utf8");
      let findings: JudgedFinding[];
      try {
        findings = parseJudgeJsonResponse(rawOut, row.id);
      } catch (err) {
        console.error(`[fail-cross-judge-parse] ${row.id}: ${err instanceof Error ? err.message : String(err)}`);
        continue;
      }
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
        `[ok-cross-judge] ${row.id} ${model}(${effort}) (${Math.round(durationMs / 1000)}s, ${findings.length} judged)`,
      );
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
      rmSync(outMsgFile, { force: true });
    }
  }

  return { judged, skipped };
}
