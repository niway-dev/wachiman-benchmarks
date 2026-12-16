/**
 * One-command version-to-version regression & ablation runner (`cli.ts compare`)
 * plus pure Release Gate scorecard evaluation (`scorecard.md` + `scorecard.json`).
 *
 * Design rules:
 * - Reuses frozen baseline runs (`$0`) and pre-captured rival reviews (`$0`); only the candidate binary runs.
 * - Strictly separates Mode 1 (`representative`) and Mode 2 (`target`) — never blends them.
 * - Evaluates both Primary (`claude-sonnet-5-5`, `high`) and Cross-Family (`gpt-6.1-sol`, default `medium`, or a 20-PR `gemini-4-neon` `medium` sample) judges.
 * - Flags every gained High bug AND every regressed/lost High bug PR by PR so nothing hides in averages.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  BENCHMARK_JUDGE_DEFAULTS,
  resolveCrossJudgeConfig,
  runBlindJudge,
  runCrossFamilyJudge,
  type CrossJudgeProvider,
} from "./judge.ts";
import { buildAllPackets, parseManifestTsv, type WachimanArmSpec } from "./packets.ts";
import { generateReport } from "./report.ts";
import { runWachimanBenchmark } from "./run.ts";
import type {
  ArmTool,
  BenchmarkMode,
  BlindKeyEntry,
  DefectClass,
  JudgePacketResult,
  JudgedFinding,
  JudgeVerdict,
  TargetKind,
  WachimanRunSummary,
} from "./types.ts";

export interface CostDistribution {
  prs: number;
  total_usd: number;
  mean_usd: number;
  median_usd: number;
  p95_usd: number;
  max_usd: number;
  mean_patrol_usd: number;
  mean_squad_usd: number;
  mean_verifier_usd: number;
  mean_turns: number;
  mean_wall_seconds: number;
  partial_runs: number;
  tiers: Record<string, number>;
}

export interface ArmJudgeCounts {
  prs_judged: number;
  high_clusters: number;
  minor_clusters: number;
  total_findings: number;
  critical: number;
  important: number;
  minor: number;
  style_nit: number;
  false_positive: number;
  unverifiable: number;
  clean_pr_zero_fp_rate: number | null;
}

export interface BugDeltaEntry {
  case_id: string;
  mode: BenchmarkMode;
  target_kind: TargetKind | "";
  repo: string;
  pr: number;
  cluster_id: string;
  verdict: JudgeVerdict;
  difficulty: 1 | 2 | 3 | 4 | 5;
  defect_class: DefectClass;
  rationale: string;
}

export interface ModeJudgeDelta {
  judge_label: string;
  prs: number;
  baseline: ArmJudgeCounts;
  candidate: ArmJudgeCounts;
  high_delta: number;
  minor_delta: number;
  fp_delta: number;
  gained_high: BugDeltaEntry[];
  lost_high: BugDeltaEntry[];
}

export interface ModeComparisonSection {
  mode: BenchmarkMode;
  prs: number;
  primary: ModeJudgeDelta;
  cross: ModeJudgeDelta | null;
}

export type GateStatus = "PASS" | "FAIL" | "SKIPPED";

export interface ReleaseGateCheck {
  id: string;
  name: string;
  status: GateStatus;
  detail: string;
}

export interface ReleaseGateThresholds {
  maxMeanCostUsd: number;
  maxFp: number;
  requiredCases: string[];
}

export interface ComparisonScorecard {
  generated_at: string;
  baseline_tool: ArmTool;
  candidate_tool: ArmTool;
  total_prs: number;
  overall_status: "PASS" | "FAIL";
  thresholds: ReleaseGateThresholds;
  gates: ReleaseGateCheck[];
  sections: ModeComparisonSection[];
  cost: {
    baseline: CostDistribution | null;
    candidate: CostDistribution | null;
    mean_delta_usd: number | null;
  };
}

function isHigh(v: JudgeVerdict): boolean {
  return v === "real-critical" || v === "real-important";
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function computeCostDistribution(summaries: WachimanRunSummary[]): CostDistribution | null {
  if (summaries.length === 0) return null;
  const costs = summaries.map((s) => s.cost_usd).sort((a, b) => a - b);
  const total = costs.reduce((a, b) => a + b, 0);
  const n = summaries.length;
  const tiers: Record<string, number> = {};
  let patrol = 0;
  let squad = 0;
  let verifier = 0;
  let turns = 0;
  let wall = 0;
  let partial = 0;
  for (const s of summaries) {
    tiers[s.tier] = (tiers[s.tier] ?? 0) + 1;
    patrol += s.stage_costs?.patrol_usd ?? 0;
    squad += (s.stage_costs?.lead_usd ?? 0) + (s.stage_costs?.specialists_usd ?? 0);
    verifier += s.stage_costs?.verifier_usd ?? 0;
    turns += s.turns ?? 0;
    wall += s.wall_seconds ?? 0;
    if (s.partial) partial++;
  }
  return {
    prs: n,
    total_usd: round4(total),
    mean_usd: round4(total / n),
    median_usd: round4(median(costs)),
    p95_usd: round4(percentile(costs, 95)),
    max_usd: round4(costs[costs.length - 1] ?? 0),
    mean_patrol_usd: round4(patrol / n),
    mean_squad_usd: round4(squad / n),
    mean_verifier_usd: round4(verifier / n),
    mean_turns: Math.round((turns / n) * 10) / 10,
    mean_wall_seconds: Math.round(wall / n),
    partial_runs: partial,
    tiers,
  };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function emptyCounts(): ArmJudgeCounts {
  return {
    prs_judged: 0,
    high_clusters: 0,
    minor_clusters: 0,
    total_findings: 0,
    critical: 0,
    important: 0,
    minor: 0,
    style_nit: 0,
    false_positive: 0,
    unverifiable: 0,
    clean_pr_zero_fp_rate: null,
  };
}

function evaluateJudgeForMode(
  mode: BenchmarkMode,
  judgeLabel: string,
  packets: JudgePacketResult[],
  keyMap: Record<string, BlindKeyEntry>,
  baselineTool: ArmTool,
  candidateTool: ArmTool,
): ModeJudgeDelta {
  const modePackets = packets.filter((p) => keyMap[p.case_id]?.mode === mode);
  const baseCounts = emptyCounts();
  const candCounts = emptyCounts();

  const baseHighClusters = new Map<string, BugDeltaEntry>();
  const candHighClusters = new Map<string, BugDeltaEntry>();
  const baseMinorClusters = new Set<string>();
  const candMinorClusters = new Set<string>();

  let cleanPrsBase = 0;
  let cleanZeroFpBase = 0;
  let cleanPrsCand = 0;
  let cleanZeroFpCand = 0;

  for (const pkt of modePackets) {
    const key = keyMap[pkt.case_id];
    if (!key) continue;

    // Identify if this PR is "clean" (0 high findings across ALL arms in this judge result).
    const prHasAnyHigh = pkt.findings.some((f) => isHigh(f.verdict));

    let basePresent = false;
    let candPresent = false;
    let baseFpOnPr = 0;
    let candFpOnPr = 0;

    for (const armInfo of Object.values(key.arms)) {
      if (armInfo.tool === baselineTool) basePresent = true;
      if (armInfo.tool === candidateTool) candPresent = true;
    }
    if (basePresent) baseCounts.prs_judged++;
    if (candPresent) candCounts.prs_judged++;

    for (const f of pkt.findings) {
      const arm = key.arms[f.arm_label];
      if (!arm) continue;
      const isBase = arm.tool === baselineTool;
      const isCand = arm.tool === candidateTool;
      if (!isBase && !isCand) continue;

      const target = isBase ? baseCounts : candCounts;
      target.total_findings++;
      if (f.verdict === "real-critical") target.critical++;
      else if (f.verdict === "real-important") target.important++;
      else if (f.verdict === "real-minor") target.minor++;
      else if (f.verdict === "style-nit") target.style_nit++;
      else if (f.verdict === "false-positive") {
        target.false_positive++;
        if (isBase) baseFpOnPr++;
        if (isCand) candFpOnPr++;
      } else if (f.verdict === "unverifiable") target.unverifiable++;

      const cid = f.cluster_id ?? `solo:${f.finding_id}`;
      const clusterKey = `${pkt.case_id}::${cid}`;

      if (isHigh(f.verdict)) {
        const entry: BugDeltaEntry = {
          case_id: pkt.case_id,
          mode: key.mode,
          target_kind: key.target_kind,
          repo: key.repo,
          pr: key.pr,
          cluster_id: cid,
          verdict: f.verdict,
          difficulty: f.difficulty,
          defect_class: f.defect_class,
          rationale: f.rationale,
        };
        if (isBase && !baseHighClusters.has(clusterKey)) baseHighClusters.set(clusterKey, entry);
        if (isCand && !candHighClusters.has(clusterKey)) candHighClusters.set(clusterKey, entry);
      } else if (f.verdict === "real-minor") {
        if (isBase) baseMinorClusters.add(clusterKey);
        if (isCand) candMinorClusters.add(clusterKey);
      }
    }

    if (!prHasAnyHigh) {
      if (basePresent) {
        cleanPrsBase++;
        if (baseFpOnPr === 0) cleanZeroFpBase++;
      }
      if (candPresent) {
        cleanPrsCand++;
        if (candFpOnPr === 0) cleanZeroFpCand++;
      }
    }
  }

  baseCounts.high_clusters = baseHighClusters.size;
  candCounts.high_clusters = candHighClusters.size;
  baseCounts.minor_clusters = baseMinorClusters.size;
  candCounts.minor_clusters = candMinorClusters.size;
  baseCounts.clean_pr_zero_fp_rate = cleanPrsBase > 0 ? cleanZeroFpBase / cleanPrsBase : null;
  candCounts.clean_pr_zero_fp_rate = cleanPrsCand > 0 ? cleanZeroFpCand / cleanPrsCand : null;

  const gained_high: BugDeltaEntry[] = [];
  const lost_high: BugDeltaEntry[] = [];
  for (const [k, entry] of candHighClusters) {
    if (!baseHighClusters.has(k)) gained_high.push(entry);
  }
  for (const [k, entry] of baseHighClusters) {
    if (!candHighClusters.has(k)) lost_high.push(entry);
  }

  return {
    judge_label: judgeLabel,
    prs: modePackets.length,
    baseline: baseCounts,
    candidate: candCounts,
    high_delta: candCounts.high_clusters - baseCounts.high_clusters,
    minor_delta: candCounts.minor_clusters - baseCounts.minor_clusters,
    fp_delta: candCounts.false_positive - baseCounts.false_positive,
    gained_high,
    lost_high,
  };
}

export function evaluateReleaseGates(input: {
  keyMap: Record<string, BlindKeyEntry>;
  primaryJudged: JudgePacketResult[];
  crossJudged?: JudgePacketResult[];
  baselineTool: ArmTool;
  candidateTool: ArmTool;
  baselineSummaries?: WachimanRunSummary[];
  candidateSummaries?: WachimanRunSummary[];
  thresholds?: Partial<ReleaseGateThresholds>;
}): ComparisonScorecard {
  const thresholds: ReleaseGateThresholds = {
    maxMeanCostUsd: input.thresholds?.maxMeanCostUsd ?? 0.45,
    maxFp: input.thresholds?.maxFp ?? 0,
    requiredCases: input.thresholds?.requiredCases ?? [],
  };
  const cross = input.crossJudged ?? [];
  const primaryModel = input.primaryJudged[0]?.judge_model ?? "primary";
  const crossModel = cross[0]?.judge_model ?? "cross";

  const modesPresent = (["representative", "target"] as BenchmarkMode[]).filter((m) =>
    input.primaryJudged.some((p) => input.keyMap[p.case_id]?.mode === m),
  );

  const sections: ModeComparisonSection[] = modesPresent.map((mode) => {
    const primary = evaluateJudgeForMode(
      mode,
      primaryModel,
      input.primaryJudged,
      input.keyMap,
      input.baselineTool,
      input.candidateTool,
    );
    const crossForMode = cross.filter((p) => input.keyMap[p.case_id]?.mode === mode);
    const crossDelta =
      crossForMode.length > 0
        ? evaluateJudgeForMode(
            mode,
            crossModel,
            cross,
            input.keyMap,
            input.baselineTool,
            input.candidateTool,
          )
        : null;
    return { mode, prs: primary.prs, primary, cross: crossDelta };
  });

  const baseCost = computeCostDistribution(input.baselineSummaries ?? []);
  const candCost = computeCostDistribution(input.candidateSummaries ?? []);
  const meanDelta = baseCost && candCost ? round4(candCost.mean_usd - baseCost.mean_usd) : null;

  // Aggregate candidate FPs across all modes
  const totalPrimaryFp = sections.reduce((acc, s) => acc + s.primary.candidate.false_positive, 0);
  const hasCross = sections.some((s) => s.cross !== null);
  const totalCrossFp = sections.reduce((acc, s) => acc + (s.cross?.candidate.false_positive ?? 0), 0);

  // Check required control case retention (any case where baseline had a High bug in Primary Judge)
  const lostRequired: string[] = [];
  for (const reqId of thresholds.requiredCases) {
    const allLost = sections.flatMap((s) => s.primary.lost_high);
    if (allLost.some((e) => e.case_id === reqId)) lostRequired.push(reqId);
  }

  const mode1 = sections.find((s) => s.mode === "representative");
  const mode1CleanZeroFp = mode1?.primary.candidate.clean_pr_zero_fp_rate ?? null;

  const gates: ReleaseGateCheck[] = [
    {
      id: "zero_fp_primary",
      name: "Zero FP (Primary Judge)",
      status: totalPrimaryFp <= thresholds.maxFp ? "PASS" : "FAIL",
      detail: `${totalPrimaryFp} FP (limit <= ${thresholds.maxFp})`,
    },
    {
      id: "zero_fp_cross",
      name: "Zero FP (Cross-Family Judge)",
      status: !hasCross ? "SKIPPED" : totalCrossFp <= thresholds.maxFp ? "PASS" : "FAIL",
      detail: !hasCross ? "cross-judge not run" : `${totalCrossFp} FP (limit <= ${thresholds.maxFp})`,
    },
    {
      id: "cost_ceiling",
      name: "Mean Cost Ceiling",
      status: !candCost ? "SKIPPED" : candCost.mean_usd <= thresholds.maxMeanCostUsd ? "PASS" : "FAIL",
      detail: !candCost
        ? "no candidate summary.json"
        : `$${candCost.mean_usd.toFixed(3)}/PR (limit <= $${thresholds.maxMeanCostUsd.toFixed(2)}/PR; p95 $${candCost.p95_usd.toFixed(2)}, max $${candCost.max_usd.toFixed(2)})`,
    },
    {
      id: "no_control_regression",
      name: "Required Controls Retained",
      status:
        thresholds.requiredCases.length === 0
          ? "SKIPPED"
          : lostRequired.length === 0
            ? "PASS"
            : "FAIL",
      detail:
        thresholds.requiredCases.length === 0
          ? "no --required-case configured"
          : lostRequired.length === 0
            ? `retained all ${thresholds.requiredCases.length} control(s): ${thresholds.requiredCases.join(", ")}`
            : `REGRESSED on: ${lostRequired.join(", ")}`,
    },
    {
      id: "no_mode1_high_regression",
      name: "Mode 1 High Recall (No Regression)",
      status: !mode1 ? "SKIPPED" : mode1.primary.high_delta >= 0 ? "PASS" : "FAIL",
      detail: !mode1
        ? "no Mode 1 PRs"
        : `${mode1.primary.baseline.high_clusters} -> ${mode1.primary.candidate.high_clusters} High (${formatSigned(mode1.primary.high_delta)}, +${mode1.primary.gained_high.length} gained / -${mode1.primary.lost_high.length} lost)`,
    },
    {
      id: "clean_pr_silence",
      name: "Mode 1 Clean-PR 0-FP Silence",
      status: mode1CleanZeroFp === null ? "SKIPPED" : mode1CleanZeroFp >= 1.0 ? "PASS" : "FAIL",
      detail: mode1CleanZeroFp === null ? "no clean PRs" : `${Math.round(mode1CleanZeroFp * 100)}%`,
    },
  ];

  const overall_status: "PASS" | "FAIL" = gates.some((g) => g.status === "FAIL") ? "FAIL" : "PASS";

  return {
    generated_at: new Date().toISOString(),
    baseline_tool: input.baselineTool,
    candidate_tool: input.candidateTool,
    total_prs: input.primaryJudged.length,
    overall_status,
    thresholds,
    gates,
    sections,
    cost: {
      baseline: baseCost,
      candidate: candCost,
      mean_delta_usd: meanDelta,
    },
  };
}

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function pct(r: number | null): string {
  return r === null ? "n/a" : `${Math.round(r * 100)}%`;
}

export function renderComparisonScorecard(sc: ComparisonScorecard): string {
  const lines: string[] = [];
  lines.push(`# Version Comparison Scorecard: \`${sc.candidate_tool}\` vs \`${sc.baseline_tool}\``);
  lines.push("");
  lines.push(`- **Release Gate Verdict:** **${sc.overall_status}**`);
  lines.push(`- **PRs Evaluated:** ${sc.total_prs} (Mode 1 and Mode 2 kept strictly separate)`);
  lines.push(`- **Generated:** ${sc.generated_at}`);
  if (sc.total_prs <= 20) {
    lines.push(
      `- **Sample-size note:** \`N = ${sc.total_prs}\` is a fast dev/ablation check. Confirm generalization on \`2026-12-pub-heldout-51.tsv\` before calling a release win.`,
    );
  }
  lines.push("");

  lines.push("## Release Gates");
  lines.push("");
  lines.push("| Gate | Status | Detail |");
  lines.push("| --- | :---: | --- |");
  for (const g of sc.gates) {
    lines.push(`| ${g.name} | **${g.status}** | ${g.detail} |`);
  }
  lines.push("");

  if (sc.cost.baseline || sc.cost.candidate) {
    lines.push("## Cost & Latency Distribution (All Evaluated PRs)");
    lines.push("");
    lines.push("| Arm | PRs | Total $ | Mean $/PR | Median $/PR | p95 $/PR | Max $/PR | Patrol / Squad / Verifier | Turns/PR | Wall Time | Partial |");
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |");
    for (const [label, c] of [
      [sc.baseline_tool, sc.cost.baseline],
      [sc.candidate_tool, sc.cost.candidate],
    ] as const) {
      if (!c) continue;
      lines.push(
        `| \`${label}\` | ${c.prs} | $${c.total_usd.toFixed(2)} | $${c.mean_usd.toFixed(3)} | $${c.median_usd.toFixed(3)} | $${c.p95_usd.toFixed(3)} | $${c.max_usd.toFixed(3)} | $${c.mean_patrol_usd.toFixed(2)} / $${c.mean_squad_usd.toFixed(2)} / $${c.mean_verifier_usd.toFixed(2)} | ${c.mean_turns} | ${c.mean_wall_seconds}s | ${c.partial_runs} |`,
      );
    }
    if (sc.cost.mean_delta_usd !== null) {
      const sign = sc.cost.mean_delta_usd >= 0 ? "+" : "";
      lines.push("");
      lines.push(`- **Mean cost delta:** \`${sign}$${sc.cost.mean_delta_usd.toFixed(3)}/PR\``);
    }
    lines.push("");
  }

  for (const sec of sc.sections) {
    const title =
      sec.mode === "representative"
        ? `Mode 1: Representative (${sec.prs} PRs)`
        : `Mode 2: Target Stress-Tests (${sec.prs} PRs — diagnostic, not blended)`;
    lines.push(`## ${title}`);
    lines.push("");
    lines.push("| Judge | Arm | High Clusters | Minor Clusters | Style Nits | False Positives | Unverifiable | Clean-PR 0-FP |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const jd of [sec.primary, sec.cross].filter((x): x is ModeJudgeDelta => x !== null)) {
      lines.push(
        `| ${jd.judge_label} | \`${sc.baseline_tool}\` | **${jd.baseline.high_clusters}** | ${jd.baseline.minor_clusters} | ${jd.baseline.style_nit} | ${jd.baseline.false_positive} | ${jd.baseline.unverifiable} | ${pct(jd.baseline.clean_pr_zero_fp_rate)} |`,
      );
      lines.push(
        `| ${jd.judge_label} | \`${sc.candidate_tool}\` | **${jd.candidate.high_clusters}** (${formatSigned(jd.high_delta)}) | ${jd.candidate.minor_clusters} (${formatSigned(jd.minor_delta)}) | ${jd.candidate.style_nit} | ${jd.candidate.false_positive} (${formatSigned(jd.fp_delta)}) | ${jd.candidate.unverifiable} | ${pct(jd.candidate.clean_pr_zero_fp_rate)} |`,
      );
    }
    lines.push("");

    const renderDeltaList = (heading: string, rows: BugDeltaEntry[]) => {
      lines.push(`### ${heading} (${rows.length})`);
      lines.push("");
      if (rows.length === 0) {
        lines.push("_None._");
        lines.push("");
        return;
      }
      lines.push("| Case | Verdict | Diff | Class | Cluster | Mechanism |");
      lines.push("| --- | --- | ---: | --- | --- | --- |");
      for (const r of rows) {
        lines.push(
          `| \`${r.case_id}\` | ${r.verdict} | ${r.difficulty}/5 | \`${r.defect_class}\` | \`${r.cluster_id}\` | ${r.rationale.replace(/\n/g, " ").slice(0, 180)} |`,
        );
      }
      lines.push("");
    };

    renderDeltaList(`Gained High Bugs (Primary Judge: ${sec.primary.judge_label})`, sec.primary.gained_high);
    renderDeltaList(`Regressed / Lost High Bugs (Primary Judge: ${sec.primary.judge_label})`, sec.primary.lost_high);
    if (sec.cross && (sec.cross.gained_high.length > 0 || sec.cross.lost_high.length > 0)) {
      renderDeltaList(`Gained High Bugs (Cross Judge: ${sec.cross.judge_label})`, sec.cross.gained_high);
      renderDeltaList(`Regressed / Lost High Bugs (Cross Judge: ${sec.cross.judge_label})`, sec.cross.lost_high);
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

function loadJudgedDir(dir: string): JudgePacketResult[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as JudgePacketResult);
}

function loadRunSummaries(runsDir?: string): WachimanRunSummary[] {
  if (!runsDir) return [];
  const p = join(runsDir, "summary.json");
  if (!existsSync(p)) return [];
  return JSON.parse(readFileSync(p, "utf8")) as WachimanRunSummary[];
}

export interface ScoreOutDirOptions {
  outDir: string;
  baselineTool: ArmTool;
  candidateTool: ArmTool;
  baselineRunsDir?: string;
  candidateRunsDir?: string;
  thresholds?: Partial<ReleaseGateThresholds>;
}

export function scoreComparisonFromOutDir(opts: ScoreOutDirOptions): {
  scorecard: ComparisonScorecard;
  markdownPath: string;
  jsonPath: string;
} {
  const keyPath = join(opts.outDir, "key", "key.json");
  if (!existsSync(keyPath)) throw new Error(`Missing unblind key at ${keyPath}`);
  const keyMap = JSON.parse(readFileSync(keyPath, "utf8")) as Record<string, BlindKeyEntry>;
  const primaryJudged = loadJudgedDir(join(opts.outDir, "judged"));
  const crossJudged = loadJudgedDir(join(opts.outDir, "judged-cross"));

  const scorecard = evaluateReleaseGates({
    keyMap,
    primaryJudged,
    crossJudged,
    baselineTool: opts.baselineTool,
    candidateTool: opts.candidateTool,
    baselineSummaries: loadRunSummaries(opts.baselineRunsDir),
    candidateSummaries: loadRunSummaries(opts.candidateRunsDir),
    thresholds: opts.thresholds,
  });

  const md = renderComparisonScorecard(scorecard);
  const markdownPath = join(opts.outDir, "scorecard.md");
  const jsonPath = join(opts.outDir, "scorecard.json");
  writeFileSync(markdownPath, md, "utf8");
  writeFileSync(jsonPath, JSON.stringify(scorecard, null, 2) + "\n", "utf8");
  return { scorecard, markdownPath, jsonPath };
}

export interface CompareVersionsOptions {
  manifestPath: string;
  outDir: string;
  baseline: WachimanArmSpec;
  candidateTool: ArmTool;
  candidateLabel?: string;
  /** Path to Wachiman binary to execute; omit if reusing an existing `--candidate-dir`. */
  wachimanBin?: string;
  /** Existing candidate runs dir (skips running Wachiman when supplied). */
  candidateRunsDir?: string;
  extraArms?: WachimanArmSpec[];
  botsDir?: string;
  noBots?: boolean;
  extraBotDirs?: string[];
  pullfrogByokSummaryPath?: string;
  profile?: string;
  verifierModel?: string;
  perPrBudgetUsd?: number;
  maxSpendUsd?: number;
  allowApiKey?: boolean;
  extraWachimanArgs?: string[];
  judgeModel?: string;
  judgeEffort?: string;
  judgeMaxSpendUsd?: number;
  crossJudgeProvider?: CrossJudgeProvider;
  crossJudgeModel?: string;
  crossJudgeEffort?: string;
  crossJudgeMaxCases?: number;
  crossJudgeFilter?: "high-and-disagreements" | "all";
  skipCrossJudge?: boolean;
  seed?: string;
  thresholds?: Partial<ReleaseGateThresholds>;
  dryRun?: boolean;
  keepExisting?: boolean;
}

export async function runVersionComparison(opts: CompareVersionsOptions): Promise<{
  scorecard?: ComparisonScorecard;
  markdownPath?: string;
  jsonPath?: string;
  reportPath?: string;
  plannedSteps: string[];
}> {
  if (!existsSync(opts.manifestPath)) throw new Error(`Manifest not found: ${opts.manifestPath}`);
  if (!existsSync(opts.baseline.runsDir)) {
    throw new Error(`Baseline runs dir not found: ${opts.baseline.runsDir}`);
  }
  if (!opts.candidateRunsDir && !opts.wachimanBin) {
    throw new Error("Provide either --wachiman-bin <path> (to run candidate) or --candidate-dir <dir> (to reuse runs)");
  }

  const rows = parseManifestTsv(opts.manifestPath);
  const candidateSubdir = `runs-${opts.candidateTool}`;
  const candidateDir = opts.candidateRunsDir ?? join(opts.outDir, candidateSubdir);
  const botsDir = opts.noBots ? "" : (opts.botsDir ?? join(dirname(opts.manifestPath), "bot-reviews"));
  const crossCfg = resolveCrossJudgeConfig({
    provider: opts.crossJudgeProvider,
    model: opts.crossJudgeModel,
    effort: opts.crossJudgeEffort,
    maxCases: opts.crossJudgeMaxCases,
  });
  const crossFilter = opts.crossJudgeFilter ?? (rows.length <= 20 ? "all" : "high-and-disagreements");
  const judgeModel = opts.judgeModel ?? BENCHMARK_JUDGE_DEFAULTS.primary.model;
  const judgeEffort = opts.judgeEffort ?? BENCHMARK_JUDGE_DEFAULTS.primary.effort;
  const seed = opts.seed ?? `compare-${opts.baseline.tool}-vs-${opts.candidateTool}`;

  const arms: WachimanArmSpec[] = [
    opts.baseline,
    { tool: opts.candidateTool, runsDir: candidateDir, ...(opts.candidateLabel ? { label: opts.candidateLabel } : {}) },
    ...(opts.extraArms ?? []),
  ];

  const plannedSteps = [
    opts.candidateRunsDir
      ? `1. Reuse existing candidate runs (${opts.candidateTool}) from ${candidateDir} ($0)`
      : `1. Run candidate (${opts.candidateTool}) via ${opts.wachimanBin} on ${rows.length} PR(s) -> ${candidateDir}`,
    `2. Reuse frozen baseline (${opts.baseline.tool}) from ${opts.baseline.runsDir} ($0)`,
    `3. Build blind packets (arms: ${arms.map((a) => a.tool).join(", ")}${botsDir && existsSync(botsDir) ? " + live OSS bots" : ""}${opts.extraBotDirs?.length ? ` + ${opts.extraBotDirs.length} extra bot dir(s)` : ""}) with seed="${seed}"`,
    `4. Primary blind judge: ${judgeModel} (${judgeEffort}), cap $${(opts.judgeMaxSpendUsd ?? 15).toFixed(2)}`,
    opts.skipCrossJudge
      ? `5. Cross-family judge: SKIPPED`
      : `5. Cross-family blind judge: ${crossCfg.provider}:${crossCfg.model} (${crossCfg.effort}), filter=${crossFilter}${crossCfg.maxCases ? `, sample<=${crossCfg.maxCases}` : ""}`,
    `6. Generate report.md + analytics.json + Release Gate scorecard.md / scorecard.json (gates: FP <= ${opts.thresholds?.maxFp ?? 0}, mean <= $${(opts.thresholds?.maxMeanCostUsd ?? 0.45).toFixed(2)}/PR${opts.thresholds?.requiredCases?.length ? `, controls: ${opts.thresholds.requiredCases.join(", ")}` : ""})`,
  ];

  if (opts.dryRun) {
    console.log(`[dry-run] Version comparison plan (${rows.length} PRs):`);
    for (const step of plannedSteps) console.log(`  ${step}`);
    return { plannedSteps };
  }

  mkdirSync(opts.outDir, { recursive: true });

  // 1. Run candidate (unless reusing existing candidate runs)
  if (!opts.candidateRunsDir && opts.wachimanBin) {
    await runWachimanBenchmark({
      manifestPath: opts.manifestPath,
      outDir: opts.outDir,
      wachimanBin: opts.wachimanBin,
      runsSubdir: candidateSubdir,
      profile: opts.profile ?? "isolated:personal",
      perPrBudgetUsd: opts.perPrBudgetUsd ?? 3.0,
      maxSpendUsd: opts.maxSpendUsd ?? 25.0,
      verifierModel: opts.verifierModel,
      extraArgs: opts.extraWachimanArgs,
      allowApiKey: opts.allowApiKey ?? false,
      keepExisting: opts.keepExisting ?? true,
    });
  }

  // 2. Build strictly blinded packets
  buildAllPackets({
    manifestPath: opts.manifestPath,
    wachimanRunsDir: candidateDir,
    wachimanArms: arms,
    botReviewsDir: botsDir && existsSync(botsDir) ? botsDir : "",
    extraBotDirs: opts.extraBotDirs,
    outDir: opts.outDir,
    seed,
  });

  // 3. Primary blind judge
  await runBlindJudge({
    manifestPath: opts.manifestPath,
    outDir: opts.outDir,
    model: judgeModel,
    effort: judgeEffort,
    maxSpendUsd: opts.judgeMaxSpendUsd ?? 15.0,
    allowApiKey: opts.allowApiKey ?? false,
    keepExisting: opts.keepExisting ?? true,
  });

  // 4. Cross-family second blind judge (defaults to codex gpt-6.1-sol medium; antigravity defaults to 20-PR neon medium sample)
  if (!opts.skipCrossJudge) {
    await runCrossFamilyJudge({
      manifestPath: opts.manifestPath,
      outDir: opts.outDir,
      provider: crossCfg.provider,
      model: crossCfg.model,
      effort: crossCfg.effort,
      maxCases: crossCfg.maxCases,
      caseFilter: crossFilter,
      keepExisting: opts.keepExisting ?? true,
    });
  }

  // 5. Standard report.md + analytics.json
  const report = generateReport({
    outDir: opts.outDir,
    wachimanArms: arms,
    primaryWachimanArm: opts.candidateTool,
    pullfrogByokSummaryPath: opts.pullfrogByokSummaryPath,
  });

  // 6. Release Gate scorecard.md + scorecard.json
  const scored = scoreComparisonFromOutDir({
    outDir: opts.outDir,
    baselineTool: opts.baseline.tool,
    candidateTool: opts.candidateTool,
    baselineRunsDir: opts.baseline.runsDir,
    candidateRunsDir: candidateDir,
    thresholds: opts.thresholds,
  });

  return {
    scorecard: scored.scorecard,
    markdownPath: scored.markdownPath,
    jsonPath: scored.jsonPath,
    reportPath: report.markdownPath,
    plannedSteps,
  };
}
