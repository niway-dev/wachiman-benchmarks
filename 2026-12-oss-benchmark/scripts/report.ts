/**
 * Analytics & unblinding reporter for `2026-12-oss-benchmark`.
 *
 * Strictly enforces separation between `representative` and `target` modes (NEVER blends their scores).
 * Computes:
 * 1. Important+Critical bugs caught (shared + exclusive clusters per tool)
 * 2. Precision, FP rate, and clean-PR zero-alarm rate
 * 3. Mutual advantage matrix (Wachiman-only vs Rival-only important clusters)
 * 4. Diagnostic breakdown by `defect_class`, `evidence_location`, and `difficulty` (1–5)
 * 5. Cost/PR, Cost/important-bug, stage spend split, turns/PR, wall-clock seconds/PR, model disclosure
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  isWachimanTool,
  type ArmTool,
  type BenchmarkMode,
  type BlindKeyEntry,
  type CrossJudgeFindingComparison,
  type CrossJudgeSummary,
  type DefectClass,
  type EvidenceLocation,
  type ExternalArmRunSummary,
  type JudgePacketResult,
  type JudgedFinding,
  type TargetKind,
  type WachimanRunSummary,
} from "./types.ts";

export interface UnblindedFinding extends JudgedFinding {
  case_id: string;
  mode: BenchmarkMode;
  repo: string;
  pr: number;
  tool: ArmTool;
  model_disclosed: string;
}

export interface ToolStats {
  tool: ArmTool;
  models: string[];
  prs_reviewed: number;
  total_findings: number;
  critical: number;
  important: number;
  minor: number;
  style_nit: number;
  false_positive: number;
  unverifiable: number;
  /** Distinct (case_id, cluster_id) where verdict is real-critical or real-important. */
  important_clusters: number;
  /** Important clusters caught ONLY by this tool (no other arm in that PR caught them). */
  exclusive_important_clusters: number;
  /** Precision over real findings: (critical + important + minor) / (total - unverifiable), null when 0 judged findings. */
  precision_all_real: number | null;
  /** High-signal precision: (critical + important) / (total - unverifiable), null when 0 judged findings. */
  precision_important: number | null;
  fp_per_pr: number;
  /** Share of clean PRs (PRs with 0 real-critical/important clusters across all arms) with 0 FPs from this tool. */
  clean_pr_zero_fp_rate: number | null;
}

export interface WachimanEconomics {
  prs: number;
  mean_cost_usd: number;
  median_cost_usd: number;
  cost_per_important_bug_usd: number | null;
  mean_patrol_usd: number;
  mean_squad_usd: number;
  mean_verifier_usd: number;
  mean_turns: number;
  mean_wall_seconds: number;
  tiers: Record<string, number>;
  verifier_dropped_total: number;
  partial_runs: number;
}

export interface ArmCostRow {
  prs: number;
  /** PRs whose cost was parseable (cost_usd not null). */
  priced_prs: number;
  total_usd: number;
  mean_usd: number | null;
  median_usd: number | null;
  /** Distinct Important+Critical clusters this arm found on the shared PRs. */
  high_bugs: number;
  /** Distinct clusters with any real verdict (critical, important, minor) on the shared PRs. */
  real_bugs: number;
  usd_per_high_bug: number | null;
  usd_per_real_bug: number | null;
  mean_turns: number | null;
  mean_wall_seconds: number | null;
}

export interface ByokHeadToHead {
  wachiman_arm: ArmTool;
  byok_arm: ArmTool;
  shared_prs: number;
  overall: { wachiman: ArmCostRow; byok: ArmCostRow };
  by_bucket: Record<string, { prs: number; wachiman: ArmCostRow; byok: ArmCostRow }>;
}

export interface ModeAnalytics {
  mode: BenchmarkMode;
  target_kind?: TargetKind | "all";
  primary_wachiman_arm?: ArmTool;
  pr_count: number;
  clean_pr_count: number;
  total_important_clusters: number;
  tools: Record<string, ToolStats>;
  /** Wachiman (each Wachiman arm) vs each rival on shared PRs, split by High vs Mid-Low vs Noise. */
  head_to_head: Array<{
    wachiman_arm?: ArmTool;
    rival: ArmTool;
    rival_models: string[];
    shared_prs: number;
    shared_important_clusters: number;
    wachiman_only_important: number;
    rival_only_important: number;
    shared_minor_clusters: number;
    wachiman_only_minor: number;
    rival_only_minor: number;
    wachiman_total_findings: number;
    rival_total_findings: number;
    wachiman_noise: number;
    rival_noise: number;
    wachiman_fp: number;
    rival_fp: number;
  }>;
  /** Per-PR side-by-side breakdown so every finding is transparent and auditable. */
  per_pr_ledger: Array<{
    case_id: string;
    repo: string;
    pr: number;
    target_kind?: TargetKind | "";
    by_tool: Record<
      string,
      {
        total: number;
        high: number;
        minor: number;
        noise: number;
        fp: number;
        highlights: string[];
      }
    >;
  }>;
  /** Diagnostic breakdown of all important clusters: caught by primary Wachiman arm vs missed. */
  by_defect_class: Record<string, { total: number; wachiman_caught: number; wachiman_missed: number }>;
  by_evidence_location: Record<string, { total: number; wachiman_caught: number; wachiman_missed: number }>;
  by_difficulty: Record<string, { total: number; wachiman_caught: number; wachiman_missed: number }>;
  /** Top missed important/critical clusters sorted by difficulty desc. */
  missed_important: Array<{
    case_id: string;
    repo: string;
    pr: number;
    cluster_id: string;
    verdict: string;
    defect_class: DefectClass;
    evidence_location: EvidenceLocation;
    difficulty: number;
    caught_by: ArmTool[];
    rationale: string;
  }>;
  wachiman_economics: WachimanEconomics | null;
  wachiman_economics_by_arm?: Record<string, WachimanEconomics>;
  /** Present only when Pullfrog BYOK run summaries were supplied and share PRs with the primary Wachiman arm. */
  byok_head_to_head?: ByokHeadToHead;
  judge_cost_usd: number;
}

const isImportant = (v: JudgedFinding["verdict"]) => v === "real-critical" || v === "real-important";
const isReal = (v: JudgedFinding["verdict"]) =>
  v === "real-critical" || v === "real-important" || v === "real-minor";

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function computeEconomicsForRuns(
  wRuns: WachimanRunSummary[],
  importantClustersCount: number,
): WachimanEconomics | null {
  if (wRuns.length === 0) return null;
  const n = wRuns.length;
  const sumCost = wRuns.reduce((a, r) => a + r.cost_usd, 0);
  const tiers: Record<string, number> = {};
  for (const r of wRuns) tiers[r.tier] = (tiers[r.tier] ?? 0) + 1;

  return {
    prs: n,
    mean_cost_usd: Number((sumCost / n).toFixed(3)),
    median_cost_usd: Number(median(wRuns.map((r) => r.cost_usd)).toFixed(3)),
    cost_per_important_bug_usd:
      importantClustersCount > 0 ? Number((sumCost / importantClustersCount).toFixed(3)) : null,
    mean_patrol_usd: Number((wRuns.reduce((a, r) => a + r.stage_costs.patrol_usd, 0) / n).toFixed(3)),
    mean_squad_usd: Number(
      (wRuns.reduce((a, r) => a + r.stage_costs.lead_usd + r.stage_costs.specialists_usd, 0) / n).toFixed(3),
    ),
    mean_verifier_usd: Number((wRuns.reduce((a, r) => a + r.stage_costs.verifier_usd, 0) / n).toFixed(3)),
    mean_turns: Number((wRuns.reduce((a, r) => a + r.turns, 0) / n).toFixed(1)),
    mean_wall_seconds: Math.round(wRuns.reduce((a, r) => a + r.wall_seconds, 0) / n),
    tiers,
    verifier_dropped_total: wRuns.reduce((a, r) => a + r.verifier_dropped, 0),
    partial_runs: wRuns.filter((r) => r.partial).length,
  };
}

const BYOK_ARM = "pullfrog-byok";

const meanOrNull = (xs: number[]): number | null =>
  xs.length === 0 ? null : Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(3));

interface CostPoint {
  cost: number | null;
  turns: number | null;
  wall: number | null;
}

function buildArmCostRow(points: CostPoint[], highBugs: number, realBugs: number): ArmCostRow {
  const costs = points.map((p) => p.cost).filter((c): c is number => c !== null);
  const total = costs.reduce((a, b) => a + b, 0);
  return {
    prs: points.length,
    priced_prs: costs.length,
    total_usd: Number(total.toFixed(3)),
    mean_usd: meanOrNull(costs),
    median_usd: costs.length > 0 ? Number(median(costs).toFixed(3)) : null,
    high_bugs: highBugs,
    real_bugs: realBugs,
    usd_per_high_bug: highBugs > 0 && costs.length > 0 ? Number((total / highBugs).toFixed(3)) : null,
    usd_per_real_bug: realBugs > 0 && costs.length > 0 ? Number((total / realBugs).toFixed(3)) : null,
    mean_turns: meanOrNull(points.map((p) => p.turns).filter((t): t is number => t !== null)),
    mean_wall_seconds: meanOrNull(points.map((p) => p.wall).filter((w): w is number => w !== null)),
  };
}

/**
 * Wachiman vs Pullfrog BYOK economics on the PRs BOTH arms ran, overall and stratified by size bucket.
 * Bug counts are distinct judged clusters per arm (never raw finding counts), restricted to the same PRs as the cost.
 */
export function computeByokHeadToHead(
  byokRuns: ExternalArmRunSummary[],
  wachimanRuns: WachimanRunSummary[],
  unblinded: Array<Pick<UnblindedFinding, "case_id" | "tool" | "verdict" | "cluster_id">>,
  wachimanArm: ArmTool,
): ByokHeadToHead | undefined {
  const wById = new Map(wachimanRuns.map((r) => [r.id, r]));
  const shared = byokRuns.filter((r) => wById.has(r.id));
  if (shared.length === 0) return undefined;

  const clusters = (tool: ArmTool, ids: Set<string>, pred: (v: JudgedFinding["verdict"]) => boolean) =>
    new Set(
      unblinded
        .filter((f) => f.tool === tool && ids.has(f.case_id) && pred(f.verdict) && f.cluster_id)
        .map((f) => `${f.case_id}::${f.cluster_id}`),
    ).size;

  const rowsFor = (subset: ExternalArmRunSummary[]) => {
    const ids = new Set(subset.map((r) => r.id));
    return {
      wachiman: buildArmCostRow(
        subset.map((r) => {
          const w = wById.get(r.id)!;
          return { cost: w.cost_usd, turns: w.turns, wall: w.wall_seconds };
        }),
        clusters(wachimanArm, ids, isImportant),
        clusters(wachimanArm, ids, isReal),
      ),
      byok: buildArmCostRow(
        subset.map((r) => ({ cost: r.cost_usd, turns: r.turns, wall: r.wall_seconds })),
        clusters(BYOK_ARM, ids, isImportant),
        clusters(BYOK_ARM, ids, isReal),
      ),
    };
  };

  const by_bucket: ByokHeadToHead["by_bucket"] = {};
  for (const bucket of [...new Set(shared.map((r) => r.bucket))].sort()) {
    const subset = shared.filter((r) => r.bucket === bucket);
    by_bucket[bucket] = { prs: subset.length, ...rowsFor(subset) };
  }
  return { wachiman_arm: wachimanArm, byok_arm: BYOK_ARM, shared_prs: shared.length, overall: rowsFor(shared), by_bucket };
}

export function computeModeAnalytics(
  mode: BenchmarkMode,
  keys: BlindKeyEntry[],
  judgedByCase: Map<string, JudgePacketResult>,
  wachimanSummaries: WachimanRunSummary[],
  opts?: {
    targetKindFilter?: TargetKind;
    wachimanSummariesByArm?: Record<string, WachimanRunSummary[]>;
    primaryWachimanArm?: ArmTool;
    pullfrogByokSummaries?: ExternalArmRunSummary[];
  },
): ModeAnalytics {
  const modeKeys = keys.filter(
    (k) =>
      k.mode === mode &&
      judgedByCase.has(k.id) &&
      (!opts?.targetKindFilter || k.target_kind === opts.targetKindFilter),
  );
  const unblinded: UnblindedFinding[] = [];
  let judgeCostUsd = 0;

  // Map PR -> tools present
  const toolsPerCase = new Map<string, Map<ArmTool, string>>();

  for (const key of modeKeys) {
    const res = judgedByCase.get(key.id)!;
    judgeCostUsd += res.cost_usd;
    const armMap = new Map<ArmTool, string>();
    for (const info of Object.values(key.arms)) {
      armMap.set(info.tool, info.model_disclosed);
    }
    toolsPerCase.set(key.id, armMap);

    for (const f of res.findings) {
      const armInfo = key.arms[f.arm_label];
      if (!armInfo) continue;
      unblinded.push({
        ...f,
        case_id: key.id,
        mode: key.mode,
        repo: key.repo,
        pr: key.pr,
        tool: armInfo.tool,
        model_disclosed: armInfo.model_disclosed,
      });
    }
  }

  // Group important clusters across arms: key = `${case_id}::${cluster_id}`
  interface ClusterRecord {
    case_id: string;
    repo: string;
    pr: number;
    cluster_id: string;
    verdict: "real-critical" | "real-important";
    defect_class: DefectClass;
    evidence_location: EvidenceLocation;
    difficulty: number;
    tools: Set<ArmTool>;
    rationale: string;
  }

  const importantClusters = new Map<string, ClusterRecord>();
  for (const f of unblinded) {
    if (!isImportant(f.verdict) || !f.cluster_id) continue;
    const ck = `${f.case_id}::${f.cluster_id}`;
    const existing = importantClusters.get(ck);
    if (!existing) {
      importantClusters.set(ck, {
        case_id: f.case_id,
        repo: f.repo,
        pr: f.pr,
        cluster_id: f.cluster_id,
        verdict: f.verdict as "real-critical" | "real-important",
        defect_class: f.defect_class,
        evidence_location: f.evidence_location,
        difficulty: f.difficulty,
        tools: new Set([f.tool]),
        rationale: f.rationale,
      });
    } else {
      existing.tools.add(f.tool);
      if (f.verdict === "real-critical") existing.verdict = "real-critical";
      if (f.difficulty > existing.difficulty) existing.difficulty = f.difficulty;
    }
  }

  // Clean PRs: PRs in this mode with 0 important/critical clusters from any reviewer.
  const casesWithImportant = new Set([...importantClusters.values()].map((c) => c.case_id));
  const cleanCaseIds = new Set(modeKeys.map((k) => k.id).filter((id) => !casesWithImportant.has(id)));

  // Collect all distinct tools present in this mode
  const allTools = new Set<ArmTool>();
  for (const m of toolsPerCase.values()) for (const t of m.keys()) allTools.add(t);

  const wachimanArms = [...allTools].filter((t) => isWachimanTool(t));
  const rivalTools = [...allTools].filter((t) => !isWachimanTool(t));
  const primaryWachimanArm: ArmTool =
    opts?.primaryWachimanArm ??
    (allTools.has("wachiman") ? "wachiman" : wachimanArms[wachimanArms.length - 1] ?? "wachiman");

  const tools: Record<string, ToolStats> = {};
  for (const tool of allTools) {
    const tf = unblinded.filter((f) => f.tool === tool);
    const toolCases = [...toolsPerCase.entries()].filter(([, m]) => m.has(tool));
    const models = [...new Set(toolCases.map(([, m]) => m.get(tool)!).filter(Boolean))];
    const critical = tf.filter((f) => f.verdict === "real-critical").length;
    const important = tf.filter((f) => f.verdict === "real-important").length;
    const minor = tf.filter((f) => f.verdict === "real-minor").length;
    const style_nit = tf.filter((f) => f.verdict === "style-nit").length;
    const false_positive = tf.filter((f) => f.verdict === "false-positive").length;
    const unverifiable = tf.filter((f) => f.verdict === "unverifiable").length;

    const toolImportantClusters = [...importantClusters.values()].filter((c) => c.tools.has(tool));
    // Exclusive relative to non-Wachiman peers if this is a Wachiman arm (so two Wachiman arms don't erase each other's exclusivity vs rivals)
    const exclusive = toolImportantClusters.filter((c) => {
      if (isWachimanTool(tool)) {
        return [...c.tools].every((other) => isWachimanTool(other));
      }
      return c.tools.size === 1;
    }).length;

    const denom = Math.max(0, tf.length - unverifiable);
    const cleanToolCases = toolCases.map(([id]) => id).filter((id) => cleanCaseIds.has(id));
    let cleanZeroFp: number | null = null;
    if (cleanToolCases.length > 0) {
      const zeroCount = cleanToolCases.filter(
        (id) => !tf.some((f) => f.case_id === id && f.verdict === "false-positive"),
      ).length;
      cleanZeroFp = zeroCount / cleanToolCases.length;
    }

    tools[tool] = {
      tool,
      models,
      prs_reviewed: toolCases.length,
      total_findings: tf.length,
      critical,
      important,
      minor,
      style_nit,
      false_positive,
      unverifiable,
      important_clusters: toolImportantClusters.length,
      exclusive_important_clusters: exclusive,
      precision_all_real: denom > 0 ? (critical + important + minor) / denom : null,
      precision_important: denom > 0 ? (critical + important) / denom : null,
      fp_per_pr: toolCases.length > 0 ? false_positive / toolCases.length : 0,
      clean_pr_zero_fp_rate: cleanZeroFp,
    };
  }

  // Also track minor (mid-low) clusters separately so we can see High vs Mid-Low advantage clearly.
  const minorClusters = new Map<string, { case_id: string; tools: Set<ArmTool> }>();
  for (const f of unblinded) {
    if (f.verdict !== "real-minor" || !f.cluster_id) continue;
    const ck = `${f.case_id}::${f.cluster_id}`;
    if (importantClusters.has(ck)) continue;
    const existing = minorClusters.get(ck);
    if (!existing) minorClusters.set(ck, { case_id: f.case_id, tools: new Set([f.tool]) });
    else existing.tools.add(f.tool);
  }

  // Head-to-head: each Wachiman arm vs each rival (and if 2+ Wachiman arms, latest vs baseline too)
  const head_to_head: ModeAnalytics["head_to_head"] = [];
  const comparePair = (wArm: ArmTool, rival: ArmTool) => {
    const sharedCaseIds = new Set(
      [...toolsPerCase.entries()]
        .filter(([, m]) => m.has(wArm) && m.has(rival))
        .map(([id]) => id),
    );
    if (sharedCaseIds.size === 0) return;

    let sharedImp = 0;
    let wOnly = 0;
    let rOnly = 0;
    for (const c of importantClusters.values()) {
      if (!sharedCaseIds.has(c.case_id)) continue;
      const hasW = c.tools.has(wArm);
      const hasR = c.tools.has(rival);
      if (hasW && hasR) sharedImp++;
      else if (hasW) wOnly++;
      else if (hasR) rOnly++;
    }

    let sharedMin = 0;
    let wOnlyMin = 0;
    let rOnlyMin = 0;
    for (const c of minorClusters.values()) {
      if (!sharedCaseIds.has(c.case_id)) continue;
      const hasW = c.tools.has(wArm);
      const hasR = c.tools.has(rival);
      if (hasW && hasR) sharedMin++;
      else if (hasW) wOnlyMin++;
      else if (hasR) rOnlyMin++;
    }

    const wShared = unblinded.filter((f) => sharedCaseIds.has(f.case_id) && f.tool === wArm);
    const rShared = unblinded.filter((f) => sharedCaseIds.has(f.case_id) && f.tool === rival);
    const isNoise = (v: JudgedFinding["verdict"]) => v === "style-nit" || v === "false-positive";

    head_to_head.push({
      wachiman_arm: wArm,
      rival,
      rival_models: tools[rival]?.models ?? [],
      shared_prs: sharedCaseIds.size,
      shared_important_clusters: sharedImp,
      wachiman_only_important: wOnly,
      rival_only_important: rOnly,
      shared_minor_clusters: sharedMin,
      wachiman_only_minor: wOnlyMin,
      rival_only_minor: rOnlyMin,
      wachiman_total_findings: wShared.length,
      rival_total_findings: rShared.length,
      wachiman_noise: wShared.filter((f) => isNoise(f.verdict)).length,
      rival_noise: rShared.filter((f) => isNoise(f.verdict)).length,
      wachiman_fp: wShared.filter((f) => f.verdict === "false-positive").length,
      rival_fp: rShared.filter((f) => f.verdict === "false-positive").length,
    });
  };

  for (const wArm of wachimanArms) {
    for (const rival of rivalTools) {
      comparePair(wArm, rival);
    }
  }
  if (wachimanArms.length >= 2) {
    // Compare latest Wachiman arm against each earlier Wachiman arm directly
    const latestArm = primaryWachimanArm;
    for (const otherArm of wachimanArms) {
      if (otherArm !== latestArm) comparePair(latestArm, otherArm);
    }
  }

  // Per-PR transparent ledger
  const per_pr_ledger: ModeAnalytics["per_pr_ledger"] = modeKeys.map((k) => {
    const by_tool: ModeAnalytics["per_pr_ledger"][number]["by_tool"] = {};
    const armTools = [...(toolsPerCase.get(k.id)?.keys() ?? [])];
    for (const tool of armTools) {
      const fs = unblinded.filter((f) => f.case_id === k.id && f.tool === tool);
      const high = fs.filter((f) => isImportant(f.verdict)).length;
      const minor = fs.filter((f) => f.verdict === "real-minor").length;
      const fp = fs.filter((f) => f.verdict === "false-positive").length;
      const noise = fs.filter((f) => f.verdict === "style-nit" || f.verdict === "false-positive").length;
      const highlights = fs.map(
        (f) => `[${f.verdict}${f.cluster_id ? `:${f.cluster_id}` : ""}|d${f.difficulty}|${f.defect_class}] ${f.rationale.slice(0, 110)}`,
      );
      by_tool[tool] = { total: fs.length, high, minor, noise, fp, highlights };
    }
    return { case_id: k.id, repo: k.repo, pr: k.pr, target_kind: k.target_kind, by_tool };
  });

  // Diagnostic breakdowns across all important clusters (measured for primaryWachimanArm)
  const by_defect_class: ModeAnalytics["by_defect_class"] = {};
  const by_evidence_location: ModeAnalytics["by_evidence_location"] = {};
  const by_difficulty: ModeAnalytics["by_difficulty"] = {};

  const bump = (
    bucket: Record<string, { total: number; wachiman_caught: number; wachiman_missed: number }>,
    key: string,
    caught: boolean,
  ) => {
    bucket[key] ??= { total: 0, wachiman_caught: 0, wachiman_missed: 0 };
    bucket[key]!.total++;
    if (caught) bucket[key]!.wachiman_caught++;
    else bucket[key]!.wachiman_missed++;
  };

  const missed_important: ModeAnalytics["missed_important"] = [];
  for (const c of importantClusters.values()) {
    const caught = c.tools.has(primaryWachimanArm);
    bump(by_defect_class, c.defect_class, caught);
    bump(by_evidence_location, c.evidence_location, caught);
    bump(by_difficulty, `d${c.difficulty}`, caught);
    if (!caught) {
      missed_important.push({
        case_id: c.case_id,
        repo: c.repo,
        pr: c.pr,
        cluster_id: c.cluster_id,
        verdict: c.verdict,
        defect_class: c.defect_class,
        evidence_location: c.evidence_location,
        difficulty: c.difficulty,
        caught_by: [...c.tools],
        rationale: c.rationale,
      });
    }
  }
  missed_important.sort((a, b) => b.difficulty - a.difficulty || a.case_id.localeCompare(b.case_id));

  // Wachiman economics for this mode (and per Wachiman arm when multi-arm)
  const modeCaseSet = new Set(modeKeys.map((k) => k.id));
  let wachiman_economics_by_arm: Record<string, WachimanEconomics> | undefined;
  if (opts?.wachimanSummariesByArm && Object.keys(opts.wachimanSummariesByArm).length > 0) {
    wachiman_economics_by_arm = {};
    for (const [arm, armRuns] of Object.entries(opts.wachimanSummariesByArm)) {
      const filtered = armRuns.filter((s) => s.mode === mode && modeCaseSet.has(s.id));
      const econ = computeEconomicsForRuns(filtered, tools[arm]?.important_clusters ?? 0);
      if (econ) wachiman_economics_by_arm[arm] = econ;
    }
  }
  const primaryRuns =
    opts?.wachimanSummariesByArm?.[primaryWachimanArm]?.filter((s) => s.mode === mode && modeCaseSet.has(s.id)) ??
    wachimanSummaries.filter((s) => s.mode === mode && modeCaseSet.has(s.id));
  const wachiman_economics = computeEconomicsForRuns(primaryRuns, tools[primaryWachimanArm]?.important_clusters ?? 0);

  const byok_head_to_head = opts?.pullfrogByokSummaries
    ? computeByokHeadToHead(
        opts.pullfrogByokSummaries.filter((s) => s.mode === mode && modeCaseSet.has(s.id)),
        primaryRuns,
        unblinded,
        primaryWachimanArm,
      )
    : undefined;

  return {
    mode,
    target_kind: opts?.targetKindFilter ?? (mode === "target" ? "all" : undefined),
    primary_wachiman_arm: primaryWachimanArm,
    pr_count: modeKeys.length,
    clean_pr_count: cleanCaseIds.size,
    total_important_clusters: importantClusters.size,
    tools,
    head_to_head,
    per_pr_ledger,
    by_defect_class,
    by_evidence_location,
    by_difficulty,
    missed_important,
    wachiman_economics,
    wachiman_economics_by_arm,
    ...(byok_head_to_head ? { byok_head_to_head } : {}),
    judge_cost_usd: Number(judgeCostUsd.toFixed(3)),
  };
}

export function computeCrossJudgeAgreement(
  keys: BlindKeyEntry[],
  primaryByCase: Map<string, JudgePacketResult>,
  crossByCase: Map<string, JudgePacketResult>,
): CrossJudgeSummary | null {
  const comparedCases = keys.filter((k) => primaryByCase.has(k.id) && crossByCase.has(k.id));
  if (comparedCases.length === 0) return null;

  let primaryModel = "unknown";
  let crossModel = "unknown";
  let findingsCompared = 0;
  let exactMatches = 0;
  let highBinaryMatches = 0;
  let realVsNoiseMatches = 0;
  const rows: CrossJudgeFindingComparison[] = [];

  for (const k of comparedCases) {
    const pRes = primaryByCase.get(k.id)!;
    const cRes = crossByCase.get(k.id)!;
    primaryModel = pRes.judge_model;
    crossModel = cRes.judge_model;

    const crossByFid = new Map(cRes.findings.map((f) => [f.finding_id, f]));
    for (const pf of pRes.findings) {
      const cf = crossByFid.get(pf.finding_id);
      if (!cf) continue;
      findingsCompared++;

      const pHigh = isImportant(pf.verdict);
      const cHigh = isImportant(cf.verdict);
      const pReal = isReal(pf.verdict);
      const cReal = isReal(cf.verdict);

      if (pf.verdict === cf.verdict) exactMatches++;
      if (pHigh === cHigh) highBinaryMatches++;
      if (pReal === cReal) realVsNoiseMatches++;

      let agreement: CrossJudgeFindingComparison["agreement"];
      if (pf.verdict === cf.verdict) agreement = "exact";
      else if (pHigh && cHigh) agreement = "both-high";
      else if (pHigh !== cHigh) agreement = "disagree-high-vs-other";
      else if (pReal && cReal) agreement = "both-real-diff-tier";
      else if (!pReal && !cReal) agreement = "both-noise";
      else agreement = "disagree-real-vs-noise";

      if (pHigh || cHigh || pf.verdict !== cf.verdict) {
        const armInfo = k.arms[pf.arm_label];
        rows.push({
          case_id: k.id,
          mode: k.mode,
          target_kind: k.target_kind,
          repo: k.repo,
          pr: k.pr,
          finding_id: pf.finding_id,
          arm_label: pf.arm_label,
          tool: armInfo?.tool ?? pf.arm_label,
          primary_verdict: pf.verdict,
          cross_verdict: cf.verdict,
          agreement,
          primary_rationale: pf.rationale,
          cross_rationale: cf.rationale,
        });
      }
    }
  }

  return {
    primary_model: primaryModel,
    cross_model: crossModel,
    cases_compared: comparedCases.length,
    findings_compared: findingsCompared,
    exact_verdict_agreement: findingsCompared > 0 ? Number((exactMatches / findingsCompared).toFixed(4)) : 1,
    high_binary_agreement: findingsCompared > 0 ? Number((highBinaryMatches / findingsCompared).toFixed(4)) : 1,
    real_vs_noise_agreement: findingsCompared > 0 ? Number((realVsNoiseMatches / findingsCompared).toFixed(4)) : 1,
    high_or_disagreement_rows: rows,
  };
}

const pct = (v: number | null) => (v == null ? "n/a" : `${(v * 100).toFixed(0)}%`);

const usd = (v: number | null) => (v == null ? "n/a" : `$${v.toFixed(2)}`);
const fixed1 = (v: number | null) => (v == null ? "n/a" : v.toFixed(1));

function renderByokSection(h: ByokHeadToHead): string[] {
  const out: string[] = [
    "### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK",
    "",
    `Same Claude model, billed API keys, paired on the ${h.shared_prs} PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. \`n/a\` means nothing was parseable or found, never zero.`,
    "",
    "| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |",
  ];
  const row = (scope: string, arm: string, r: ArmCostRow) =>
    `| ${scope} | ${arm} | ${r.prs} | ${usd(r.mean_usd)} | ${usd(r.median_usd)} | $${r.total_usd.toFixed(2)} | ${usd(r.usd_per_high_bug)} | ${usd(r.usd_per_real_bug)} | ${r.high_bugs} / ${r.real_bugs} | ${fixed1(r.mean_turns)} | ${r.mean_wall_seconds == null ? "n/a" : `${Math.round(r.mean_wall_seconds)}s`} |`;
  out.push(row("**Overall**", h.wachiman_arm, h.overall.wachiman));
  out.push(row("**Overall**", h.byok_arm, h.overall.byok));
  for (const [bucket, b] of Object.entries(h.by_bucket)) {
    out.push(row(`\`${bucket}\``, h.wachiman_arm, b.wachiman));
    out.push(row(`\`${bucket}\``, h.byok_arm, b.byok));
  }
  out.push("");
  return out;
}

export function renderMarkdownReport(sections: ModeAnalytics[], crossJudge?: CrossJudgeSummary | null): string {
  const out: string[] = [
    "# OSS Benchmark Analytics Report",
    "",
    "> **Methodology rule:** `representative` (blind consecutive PRs) and `target` (escaped / rival-challenge stress-tests)",
    "> are reported in separate sections and NEVER blended into a single headline score.",
    "",
  ];

  for (const s of sections) {
    if (s.pr_count === 0) continue;
    const title =
      s.mode === "representative"
        ? `Mode 1: Representative Sample (${s.pr_count} PRs, ${s.clean_pr_count} clean)`
        : s.target_kind === "escaped"
          ? `Mode 2a: Target — Post-Merge Escaped Bugs (${s.pr_count} PRs, zero bot bias)`
          : s.target_kind === "rival-challenge"
            ? `Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests (${s.pr_count} PRs, diagnostic only)`
            : `Mode 2: Target Stress-Tests (${s.pr_count} PRs — diagnostic, not blended)`;
    out.push(`## ${title}`);
    out.push("");
    out.push(`- **Distinct Important+Critical bug clusters found by any reviewer:** ${s.total_important_clusters}`);
    out.push(`- **Blind judge spend:** $${s.judge_cost_usd.toFixed(2)}`);
    out.push("");

    out.push("### Signal vs Noise breakdown (never compare raw finding counts)");
    out.push("");
    out.push("| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |");
    out.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const t of Object.values(s.tools)) {
      const cleanStr = t.clean_pr_zero_fp_rate == null ? "n/a" : pct(t.clean_pr_zero_fp_rate);
      const highCount = t.critical + t.important;
      const noiseCount = t.style_nit + t.false_positive;
      out.push(
        `| ${t.tool} | ${t.models.join(", ") || "unknown"} | ${t.prs_reviewed} | ${t.total_findings} | **${highCount}** (${t.important_clusters} clusters) | ${t.minor} | ${noiseCount} (${t.false_positive} FP) | **${pct(t.precision_important)}** | ${t.fp_per_pr.toFixed(2)} | ${cleanStr} |`,
      );
    }
    out.push("");

    if (s.head_to_head.length > 0) {
      const multiW = new Set(s.head_to_head.map((h) => h.wachiman_arm)).size > 1;
      out.push("### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)");
      out.push("");
      if (multiW) {
        out.push("| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |");
        out.push("| --- | --- | --- | ---: | --- | --- | --- | --- |");
        for (const h of s.head_to_head) {
          out.push(
            `| ${h.wachiman_arm ?? "wachiman"} | ${h.rival} | ${h.rival_models.join(", ") || "unknown"} | ${h.shared_prs} | ${h.shared_important_clusters} / **+${h.wachiman_only_important}** / -${h.rival_only_important} | ${h.shared_minor_clusters} / +${h.wachiman_only_minor} / -${h.rival_only_minor} | ${h.wachiman_total_findings} vs ${h.rival_total_findings} | ${h.wachiman_noise} (${h.wachiman_fp} FP) vs ${h.rival_noise} (${h.rival_fp} FP) |`,
          );
        }
      } else {
        out.push("| Rival | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |");
        out.push("| --- | --- | ---: | --- | --- | --- | --- |");
        for (const h of s.head_to_head) {
          out.push(
            `| ${h.rival} | ${h.rival_models.join(", ") || "unknown"} | ${h.shared_prs} | ${h.shared_important_clusters} / **+${h.wachiman_only_important}** / -${h.rival_only_important} | ${h.shared_minor_clusters} / +${h.wachiman_only_minor} / -${h.rival_only_minor} | ${h.wachiman_total_findings} vs ${h.rival_total_findings} | ${h.wachiman_noise} (${h.wachiman_fp} FP) vs ${h.rival_noise} (${h.rival_fp} FP) |`,
          );
        }
      }
      out.push("");
    }

    if (s.per_pr_ledger.length > 0) {
      out.push("### Per-PR transparent ledger");
      out.push("");
      for (const pr of s.per_pr_ledger) {
        const tag = pr.target_kind ? ` [${pr.target_kind}]` : "";
        out.push(`#### \`${pr.case_id}\` (${pr.repo}#${pr.pr})${tag}`);
        for (const [tool, info] of Object.entries(pr.by_tool)) {
          out.push(
            `- **${tool}:** ${info.total} total (**${info.high} High**, ${info.minor} Minor, ${info.noise} Noise / ${info.fp} FP)`,
          );
          for (const h of info.highlights) out.push(`  - ${h}`);
        }
        out.push("");
      }
    }

    if (s.wachiman_economics_by_arm && Object.keys(s.wachiman_economics_by_arm).length > 1) {
      out.push("### Wachiman arm economics & latency comparison");
      out.push("");
      out.push("| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |");
      out.push("| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |");
      for (const [arm, e] of Object.entries(s.wachiman_economics_by_arm)) {
        const tiersStr = Object.entries(e.tiers).map(([k, v]) => `${k}=${v}`).join(", ") || "none";
        out.push(
          `| ${arm} | ${e.prs} | $${e.mean_cost_usd.toFixed(2)} | $${e.median_cost_usd.toFixed(2)} | ${e.cost_per_important_bug_usd == null ? "n/a" : `$${e.cost_per_important_bug_usd.toFixed(2)}`} | $${e.mean_patrol_usd.toFixed(2)} / $${e.mean_squad_usd.toFixed(2)} / $${e.mean_verifier_usd.toFixed(2)} | ${e.mean_turns} | ${e.mean_wall_seconds}s | ${tiersStr} | ${e.verifier_dropped_total} |`,
        );
      }
      out.push("");
    } else if (s.wachiman_economics) {
      const e = s.wachiman_economics;
      out.push("### Wachiman cost, turns, and latency");
      out.push("");
      out.push(
        `- **Mean / Median cost per PR:** $${e.mean_cost_usd.toFixed(2)} / $${e.median_cost_usd.toFixed(2)} (Patrol $${e.mean_patrol_usd.toFixed(2)} · Squad $${e.mean_squad_usd.toFixed(2)} · Verifier $${e.mean_verifier_usd.toFixed(2)})`,
      );
      out.push(
        `- **Cost per Important+Critical bug caught:** ${e.cost_per_important_bug_usd == null ? "n/a" : `$${e.cost_per_important_bug_usd.toFixed(2)}`}`,
      );
      out.push(
        `- **Mean turns / wall time:** ${e.mean_turns} turns/PR · ${e.mean_wall_seconds}s/PR (${(e.mean_wall_seconds / 60).toFixed(1)} min/PR)`,
      );
      out.push(
        `- **Tiers:** ${Object.entries(e.tiers).map(([k, v]) => `${k}=${v}`).join(", ") || "none"} · **Verifier drops:** ${e.verifier_dropped_total} · **Partial runs:** ${e.partial_runs}`,
      );
      out.push("");
    }

    if (s.byok_head_to_head) out.push(...renderByokSection(s.byok_head_to_head));

    if (Object.keys(s.by_defect_class).length > 0) {
      out.push(`### Where ${s.primary_wachiman_arm ?? "Wachiman"} catches vs misses (Important+Critical clusters)`);
      out.push("");
      out.push("| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |");
      out.push("| --- | --- | ---: | ---: | ---: | ---: |");
      for (const [dim, table] of [
        ["Defect class", s.by_defect_class],
        ["Evidence location", s.by_evidence_location],
        ["Difficulty", s.by_difficulty],
      ] as const) {
        for (const [k, v] of Object.entries(table).sort((a, b) => b[1].total - a[1].total)) {
          out.push(`| ${dim} | \`${k}\` | ${v.total} | ${v.wachiman_caught} | ${v.wachiman_missed} | ${pct(v.wachiman_caught / v.total)} |`);
        }
      }
      out.push("");
    }

    if (s.missed_important.length > 0) {
      out.push("### Top missed Important+Critical bugs (actionable backlog)");
      out.push("");
      out.push("| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |");
      out.push("| --- | --- | ---: | --- | --- | --- | --- |");
      for (const m of s.missed_important.slice(0, 15)) {
        out.push(
          `| \`${m.case_id}\` | ${m.verdict} | ${m.difficulty}/5 | \`${m.defect_class}\` | \`${m.evidence_location}\` | ${m.caught_by.join(", ")} | ${m.rationale.replace(/\|/g, "\\|")} |`,
        );
      }
      out.push("");
    }
  }

  if (crossJudge) {
    out.push("## Cross-Family Judge Verification");
    out.push("");
    out.push(`- **Primary judge:** \`${crossJudge.primary_model}\` · **Second judge:** \`${crossJudge.cross_model}\``);
    out.push(`- **Coverage:** ${crossJudge.cases_compared} cases, ${crossJudge.findings_compared} paired findings`);
    out.push(
      `- **Agreement:** High-vs-non-High **${pct(crossJudge.high_binary_agreement)}** · Real-vs-Noise **${pct(crossJudge.real_vs_noise_agreement)}** · Exact verdict **${pct(crossJudge.exact_verdict_agreement)}**`,
    );
    out.push("");
    if (crossJudge.high_or_disagreement_rows.length > 0) {
      out.push("| Case | Finding | Tool | Primary | Second Judge | Agreement | Primary vs Second Rationale |");
      out.push("| --- | --- | --- | --- | --- | --- | --- |");
      for (const r of crossJudge.high_or_disagreement_rows) {
        const rat = `${r.primary_rationale.slice(0, 80)} // ${r.cross_rationale.slice(0, 80)}`.replace(/\|/g, "\\|");
        out.push(
          `| \`${r.case_id}\` | \`${r.finding_id}\` | ${r.tool} | \`${r.primary_verdict}\` | \`${r.cross_verdict}\` | \`${r.agreement}\` | ${rat} |`,
        );
      }
      out.push("");
    }
  }

  return out.join("\n").trimEnd() + "\n";
}

export function generateReport(opts: {
  outDir: string;
  wachimanArms?: Array<{ tool: ArmTool; runsDir: string }>;
  primaryWachimanArm?: ArmTool;
  /** Pullfrog BYOK run summary; defaults to `<outDir>/pullfrog-byok-runs/summary.json` when that file exists. */
  pullfrogByokSummaryPath?: string;
}): { markdownPath: string; jsonPath: string } {
  const keyPath = join(opts.outDir, "key", "key.json");
  const judgedDir = join(opts.outDir, "judged");
  const crossJudgedDir = join(opts.outDir, "judged-cross");
  const summaryPath = join(opts.outDir, "wachiman-runs", "summary.json");

  const keyMap = JSON.parse(readFileSync(keyPath, "utf8")) as Record<string, BlindKeyEntry>;
  const keys = Object.values(keyMap);

  const judgedByCase = new Map<string, JudgePacketResult>();
  const crossJudgedByCase = new Map<string, JudgePacketResult>();
  for (const k of keys) {
    const p = join(judgedDir, `${k.id}.json`);
    if (existsSync(p)) {
      judgedByCase.set(k.id, JSON.parse(readFileSync(p, "utf8")) as JudgePacketResult);
    }
    const cp = join(crossJudgedDir, `${k.id}.json`);
    if (existsSync(cp)) {
      crossJudgedByCase.set(k.id, JSON.parse(readFileSync(cp, "utf8")) as JudgePacketResult);
    }
  }

  const summaries: WachimanRunSummary[] = existsSync(summaryPath)
    ? (JSON.parse(readFileSync(summaryPath, "utf8")) as WachimanRunSummary[])
    : [];

  let wachimanSummariesByArm: Record<string, WachimanRunSummary[]> | undefined;
  if (opts.wachimanArms && opts.wachimanArms.length > 0) {
    wachimanSummariesByArm = {};
    for (const arm of opts.wachimanArms) {
      const sp = join(arm.runsDir, "summary.json");
      if (existsSync(sp)) {
        wachimanSummariesByArm[arm.tool] = JSON.parse(readFileSync(sp, "utf8")) as WachimanRunSummary[];
      }
    }
  }

  const hasEscaped = keys.some((k) => k.mode === "target" && k.target_kind === "escaped");
  const hasRivalChallenge = keys.some((k) => k.mode === "target" && k.target_kind === "rival-challenge");
  const byokPath = opts.pullfrogByokSummaryPath ?? join(opts.outDir, "pullfrog-byok-runs", "summary.json");
  if (opts.pullfrogByokSummaryPath && !existsSync(byokPath)) {
    throw new Error(`Pullfrog BYOK summary not found: ${byokPath}`);
  }
  const pullfrogByokSummaries = existsSync(byokPath)
    ? (JSON.parse(readFileSync(byokPath, "utf8")) as ExternalArmRunSummary[])
    : undefined;
  const commonOpts = { wachimanSummariesByArm, primaryWachimanArm: opts.primaryWachimanArm, pullfrogByokSummaries };

  const sections: ModeAnalytics[] = [
    computeModeAnalytics("representative", keys, judgedByCase, summaries, commonOpts),
  ];
  if (hasEscaped && hasRivalChallenge) {
    sections.push(
      computeModeAnalytics("target", keys, judgedByCase, summaries, { ...commonOpts, targetKindFilter: "escaped" }),
    );
    sections.push(
      computeModeAnalytics("target", keys, judgedByCase, summaries, {
        ...commonOpts,
        targetKindFilter: "rival-challenge",
      }),
    );
  } else {
    sections.push(computeModeAnalytics("target", keys, judgedByCase, summaries, commonOpts));
  }

  const crossJudge = computeCrossJudgeAgreement(keys, judgedByCase, crossJudgedByCase);

  const markdown = renderMarkdownReport(sections, crossJudge);
  const markdownPath = join(opts.outDir, "report.md");
  const jsonPath = join(opts.outDir, "analytics.json");
  writeFileSync(markdownPath, markdown, "utf8");
  writeFileSync(
    jsonPath,
    JSON.stringify({ generated_at: new Date().toISOString(), sections, cross_judge: crossJudge }, null, 2) + "\n",
    "utf8",
  );
  return { markdownPath, jsonPath };
}
