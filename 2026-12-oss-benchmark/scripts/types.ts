/**
 * Shared types for the two-mode OSS benchmark harness (`2026-12-oss-benchmark`).
 *
 * The harness strictly separates:
 * - `representative`: consecutive eligible merged PRs chosen by objective diff rules BEFORE reading
 *   any rival bot comments (unbiased mutual recall, precision/FP rate, clean-PR silence, cost, latency).
 * - `target`: stress-test cases (escaped post-merge fix PRs or known rival-caught hard cases),
 *   never blended into representative head-to-head scores.
 */

export type BenchmarkMode = "representative" | "target";

export type TargetKind = "escaped" | "rival-challenge";

export type RivalBot = "coderabbit" | "pullfrog" | "greptile" | "cubic";

/** Pullfrog run with the benchmark owner's own Anthropic key (BYOK), distinct from the live OSS `pullfrog` arm. */
export type ExternalArm = RivalBot | "pullfrog-byok";

export type ArmTool = "wachiman" | ExternalArm | (string & {});

export function isWachimanTool(tool: ArmTool): boolean {
  return tool === "wachiman" || tool.startsWith("wachiman-") || tool.startsWith("wachiman@");
}

export interface RepoEntry {
  repo: string;
  language: string;
  rivals: RivalBot[];
  pullfrog_model_note: string;
  status: "verified" | "candidate";
  why: string;
}

export interface PrMetadata {
  repo: string;
  pr: number;
  /** Sanitized upstream PR title (never post-review/merge comments). */
  title: string;
  /** Sanitized upstream PR author description (bot auto-summary blocks stripped). */
  body: string;
}

export interface ManifestRow {
  /** Stable case identifier, e.g. `orpc-2595`. */
  id: string;
  mode: BenchmarkMode;
  target_kind: TargetKind | "";
  repo: string;
  pr: number;
  language: string;
  /** Merge base SHA (or PR base SHA) reviewed by the bot. */
  base_sha: string;
  /** Exact commit SHA the rival bot reviewed (never a post-fix commit). */
  head_sha: string;
  additions: number;
  deletions: number;
  changed_files: number;
  /** Comma-separated rival bots that left a completed review at `head_sha`. */
  rivals_present: string;
  /** Exact model/plan disclosed per rival, e.g. `pullfrog:deepseek-v4.1-flash-1017;coderabbit:oss`. */
  rival_models: string;
  /** Optional post-merge fix SHA (for `target_kind=escaped`; NEVER passed to Wachiman). */
  fix_sha: string;
  pr_url: string;
  notes: string;
  /** Optional inline PR title (absent in older 16-column manifests; `pr-meta/<id>.json` is preferred for multiline bodies). */
  pr_title?: string;
  /** Optional inline PR author description (absent in older 16-column manifests). */
  pr_body?: string;
}

export interface NormalizedFinding {
  /** Local finding ID inside an arm, e.g. `f01`. */
  local_id: string;
  path: string;
  line: number;
  /** Raw finding text AFTER strict blinding (no tool names, badges, severity labels, or footers). */
  text: string;
  /** Original tool severity/label kept ONLY in unblinded artifacts, never inside judge packets. */
  raw_severity?: string;
  /** For Wachiman findings: source call(s) e.g. `patrol-v2`, `squad:specialist`. */
  sources?: string[];
  /** Optional URL to the original PR comment (kept out of blind packets). */
  url?: string;
}

export interface CapturedBotReview {
  repo: string;
  pr: number;
  bot: ExternalArm;
  bot_login: string;
  commit_id: string;
  review_id: number;
  submitted_at: string;
  model_disclosed: string;
  url: string;
  findings: NormalizedFinding[];
  /** Raw review body kept for provenance; never shown raw to the blind judge. */
  raw_body_excerpt: string;
}

export interface WachimanStageCosts {
  patrol_usd: number;
  lead_usd: number;
  specialists_usd: number;
  verifier_usd: number;
  other_usd: number;
}

export interface WachimanRunSummary {
  id: string;
  mode: BenchmarkMode;
  repo: string;
  pr: number;
  engine_version: string;
  model: string;
  verifier_model: string;
  tier: string;
  cost_usd: number;
  stage_costs: WachimanStageCosts;
  calls: number;
  turns: number;
  wall_seconds: number;
  findings_count: number;
  verifier_dropped: number;
  partial: boolean;
  output_json: string;
  log_file: string;
}

/**
 * Per-PR cost/latency of an externally run arm (Pullfrog BYOK) parsed from its GitHub Actions log.
 * Numeric fields are `null` when the log did not expose them, never guessed.
 */
export interface ExternalArmRunSummary {
  id: string;
  mode: BenchmarkMode;
  repo: string;
  pr: number;
  tool: ArmTool;
  /** Size bucket from the manifest notes, e.g. `byok-small`, `byok-medium`, `byok-heavy`. */
  bucket: string;
  model: string;
  effort: string;
  tier: string;
  cost_usd: number | null;
  input_tokens: number | null;
  cache_read_tokens: number | null;
  cache_write_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
  turns: number | null;
  wall_seconds: number | null;
  findings_count: number;
  run_id: string | null;
  replay_repo: string;
  replay_pr_url: string;
}

export interface BlindArm {
  /** Anonymized label shown to the judge (`Arm A`, `Arm B`, ...). */
  label: string;
  findings: Array<{
    finding_id: string;
    path: string;
    line: number;
    text: string;
  }>;
}

export interface BlindKeyEntry {
  id: string;
  mode: BenchmarkMode;
  target_kind: TargetKind | "";
  repo: string;
  pr: number;
  seed: string;
  /** Maps `Arm A` -> `{ tool, model_disclosed }`. */
  arms: Record<string, { tool: ArmTool; model_disclosed: string }>;
}

export type JudgeVerdict =
  | "real-critical"
  | "real-important"
  | "real-minor"
  | "style-nit"
  | "false-positive"
  | "unverifiable";

export type DefectClass =
  | "cross-file-contract"
  | "async-concurrency"
  | "state-transition"
  | "error-handling"
  | "security-auth"
  | "data-integrity"
  | "api-spec-misuse"
  | "logic-edge-case"
  | "resource-leak"
  | "test-gap"
  | "other";

export type EvidenceLocation =
  | "in-diff"
  | "same-file-outside-diff"
  | "cross-file"
  | "external-api-or-runtime";

export type Actionability =
  | "must-fix-before-merge"
  | "should-fix"
  | "nice-to-have"
  | "noise";

export interface JudgedFinding {
  finding_id: string;
  arm_label: string;
  verdict: JudgeVerdict;
  defect_class: DefectClass;
  evidence_location: EvidenceLocation;
  /** 1 (obvious local diff bug) to 5 (subtle cross-file/interleaving bug). */
  difficulty: 1 | 2 | 3 | 4 | 5;
  actionability: Actionability;
  /**
   * Cluster identifier shared by findings across arms that point to the SAME underlying root cause
   * (e.g. `c01`). Unique findings get their own cluster ID. Null for `false-positive` / `style-nit`.
   */
  cluster_id: string | null;
  /** Short, code-grounded proof citing exact file:line and mechanism. */
  rationale: string;
}

export interface JudgePacketResult {
  case_id: string;
  judge_model: string;
  cost_usd: number;
  duration_ms: number;
  findings: JudgedFinding[];
}

export interface CrossJudgeFindingComparison {
  case_id: string;
  mode: BenchmarkMode;
  target_kind: TargetKind | "";
  repo: string;
  pr: number;
  finding_id: string;
  arm_label: string;
  tool: ArmTool;
  primary_verdict: JudgeVerdict;
  cross_verdict: JudgeVerdict;
  agreement: "exact" | "both-high" | "both-real-diff-tier" | "both-noise" | "disagree-high-vs-other" | "disagree-real-vs-noise";
  primary_rationale: string;
  cross_rationale: string;
}

export interface CrossJudgeSummary {
  primary_model: string;
  cross_model: string;
  cases_compared: number;
  findings_compared: number;
  exact_verdict_agreement: number;
  high_binary_agreement: number;
  real_vs_noise_agreement: number;
  high_or_disagreement_rows: CrossJudgeFindingComparison[];
}
