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
import type {
  ArmTool,
  BenchmarkMode,
  BlindKeyEntry,
  DefectClass,
  EvidenceLocation,
  JudgePacketResult,
  JudgedFinding,
  WachimanRunSummary,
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

export interface ModeAnalytics {
  mode: BenchmarkMode;
  pr_count: number;
  clean_pr_count: number;
  total_important_clusters: number;
  tools: Record<string, ToolStats>;
    /** Wachiman vs each rival on shared PRs (only PRs where BOTH ran), split by High vs Mid-Low vs Noise. */
  head_to_head: Array<{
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
  /** Diagnostic breakdown of all important clusters: caught by Wachiman vs missed by Wachiman. */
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
  wachiman_economics: {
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
  } | null;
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

export function computeModeAnalytics(
  mode: BenchmarkMode,
  keys: BlindKeyEntry[],
  judgedByCase: Map<string, JudgePacketResult>,
  wachimanSummaries: WachimanRunSummary[],
): ModeAnalytics {
  const modeKeys = keys.filter((k) => k.mode === mode && judgedByCase.has(k.id));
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
    const exclusive = toolImportantClusters.filter((c) => c.tools.size === 1).length;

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

  // Head-to-head: Wachiman vs each rival on PRs where BOTH ran
  const head_to_head: ModeAnalytics["head_to_head"] = [];
  for (const rival of allTools) {
    if (rival === "wachiman") continue;
    const sharedCaseIds = new Set(
      [...toolsPerCase.entries()]
        .filter(([, m]) => m.has("wachiman") && m.has(rival))
        .map(([id]) => id),
    );
    if (sharedCaseIds.size === 0) continue;

    let sharedImp = 0;
    let wOnly = 0;
    let rOnly = 0;
    for (const c of importantClusters.values()) {
      if (!sharedCaseIds.has(c.case_id)) continue;
      const hasW = c.tools.has("wachiman");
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
      const hasW = c.tools.has("wachiman");
      const hasR = c.tools.has(rival);
      if (hasW && hasR) sharedMin++;
      else if (hasW) wOnlyMin++;
      else if (hasR) rOnlyMin++;
    }

    const wShared = unblinded.filter((f) => sharedCaseIds.has(f.case_id) && f.tool === "wachiman");
    const rShared = unblinded.filter((f) => sharedCaseIds.has(f.case_id) && f.tool === rival);
    const isNoise = (v: JudgedFinding["verdict"]) => v === "style-nit" || v === "false-positive";

    head_to_head.push({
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
    return { case_id: k.id, repo: k.repo, pr: k.pr, by_tool };
  });

  // Diagnostic breakdowns across all important clusters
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
    const caught = c.tools.has("wachiman");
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

  // Wachiman economics for this mode
  const modeCaseSet = new Set(modeKeys.map((k) => k.id));
  const wRuns = wachimanSummaries.filter((s) => s.mode === mode && modeCaseSet.has(s.id));
  let wachiman_economics: ModeAnalytics["wachiman_economics"] = null;
  if (wRuns.length > 0) {
    const n = wRuns.length;
    const sumCost = wRuns.reduce((a, r) => a + r.cost_usd, 0);
    const wImp = tools.wachiman?.important_clusters ?? 0;
    const tiers: Record<string, number> = {};
    for (const r of wRuns) tiers[r.tier] = (tiers[r.tier] ?? 0) + 1;

    wachiman_economics = {
      prs: n,
      mean_cost_usd: Number((sumCost / n).toFixed(3)),
      median_cost_usd: Number(median(wRuns.map((r) => r.cost_usd)).toFixed(3)),
      cost_per_important_bug_usd: wImp > 0 ? Number((sumCost / wImp).toFixed(3)) : null,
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

  return {
    mode,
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
    judge_cost_usd: Number(judgeCostUsd.toFixed(3)),
  };
}

const pct = (v: number | null) => (v == null ? "n/a" : `${(v * 100).toFixed(0)}%`);

export function renderMarkdownReport(sections: ModeAnalytics[]): string {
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
      out.push("### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)");
      out.push("");
      out.push("| Rival | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |");
      out.push("| --- | --- | ---: | --- | --- | --- | --- |");
      for (const h of s.head_to_head) {
        out.push(
          `| ${h.rival} | ${h.rival_models.join(", ") || "unknown"} | ${h.shared_prs} | ${h.shared_important_clusters} / **+${h.wachiman_only_important}** / -${h.rival_only_important} | ${h.shared_minor_clusters} / +${h.wachiman_only_minor} / -${h.rival_only_minor} | ${h.wachiman_total_findings} vs ${h.rival_total_findings} | ${h.wachiman_noise} (${h.wachiman_fp} FP) vs ${h.rival_noise} (${h.rival_fp} FP) |`,
        );
      }
      out.push("");
    }

    if (s.per_pr_ledger.length > 0) {
      out.push("### Per-PR transparent ledger");
      out.push("");
      for (const pr of s.per_pr_ledger) {
        out.push(`#### \`${pr.case_id}\` (${pr.repo}#${pr.pr})`);
        for (const [tool, info] of Object.entries(pr.by_tool)) {
          out.push(
            `- **${tool}:** ${info.total} total (**${info.high} High**, ${info.minor} Minor, ${info.noise} Noise / ${info.fp} FP)`,
          );
          for (const h of info.highlights) out.push(`  - ${h}`);
        }
        out.push("");
      }
    }

    if (s.wachiman_economics) {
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

    if (Object.keys(s.by_defect_class).length > 0) {
      out.push("### Where Wachiman catches vs misses (Important+Critical clusters)");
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

  return out.join("\n").trimEnd() + "\n";
}

export function generateReport(opts: { outDir: string }): { markdownPath: string; jsonPath: string } {
  const keyPath = join(opts.outDir, "key", "key.json");
  const judgedDir = join(opts.outDir, "judged");
  const summaryPath = join(opts.outDir, "wachiman-runs", "summary.json");

  const keyMap = JSON.parse(readFileSync(keyPath, "utf8")) as Record<string, BlindKeyEntry>;
  const keys = Object.values(keyMap);

  const judgedByCase = new Map<string, JudgePacketResult>();
  for (const k of keys) {
    const p = join(judgedDir, `${k.id}.json`);
    if (existsSync(p)) {
      judgedByCase.set(k.id, JSON.parse(readFileSync(p, "utf8")) as JudgePacketResult);
    }
  }

  const summaries: WachimanRunSummary[] = existsSync(summaryPath)
    ? (JSON.parse(readFileSync(summaryPath, "utf8")) as WachimanRunSummary[])
    : [];

  const sections: ModeAnalytics[] = [
    computeModeAnalytics("representative", keys, judgedByCase, summaries),
    computeModeAnalytics("target", keys, judgedByCase, summaries),
  ];

  const markdown = renderMarkdownReport(sections);
  const markdownPath = join(opts.outDir, "report.md");
  const jsonPath = join(opts.outDir, "analytics.json");
  writeFileSync(markdownPath, markdown, "utf8");
  writeFileSync(jsonPath, JSON.stringify({ generated_at: new Date().toISOString(), sections }, null, 2) + "\n", "utf8");
  return { markdownPath, jsonPath };
}
