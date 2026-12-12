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
import { tmpdir } from "node:os";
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

      const childEnv: Record<string, string | undefined> = { ...process.env };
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
        total_cost_usd?: number;
      };
      const costUsd = Number(cliEnvelope.total_cost_usd ?? 0);
      const findings = parseJudgeJsonResponse(cliEnvelope.result ?? "", row.id);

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
