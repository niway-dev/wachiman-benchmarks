/**
 * Scores version 2 (one request per changed file, three `k9-danger` questions) from `cases.csv`,
 * `answers.v2.csv`, `shapes.v2.csv` and the v1 `answers.csv`, and writes `metrics.v2.json`.
 *
 *   bun 2026-12-04-jev-router/score-v2.ts [--bootstrap 2000]
 *
 * A pull request's value for a question is the maximum over its asked files; a pull request with no
 * asked file (every file skipped) gets 0 for the three v2 questions. Direction is fixed: higher
 * means "more likely to have introduced a bug"; nothing is flipped. The statistics helpers are
 * copied from `score.ts`, which runs on import and cannot be imported.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { USD_PER_MILLION_INPUT_TOKENS } from "./ask-jev.ts";
import { planFiles } from "./ask-jev-files.ts";
import { MODEL, OUT_DIR, SEED, parseCsv, readDiff, rng } from "./lib.ts";

const args = process.argv.slice(2);
const BOOT = Number(args[args.indexOf("--bootstrap") + 1]) || 2000;

interface CaseRow {
  pr: number;
  label: "positive" | "negative";
  split: "dev" | "heldout";
  lines: number;
  diffStatus: string;
}
const cases: CaseRow[] = parseCsv(readFileSync(join(OUT_DIR, "cases.csv"), "utf8")).map((r) => ({
  pr: Number(r.pr),
  label: r.label as CaseRow["label"],
  split: r.split as CaseRow["split"],
  lines: Number(r.additions) + Number(r.deletions),
  diffStatus: r.diff_status ?? "",
}));

const UNITS = ["between", "outside", "twice"] as const;
type Unit = (typeof UNITS)[number];
const Q = (u: Unit) => `k9_${u}`;

// ---------------------------------------------------------------------------------------------
// Inputs

interface FileAns {
  pr: number;
  file: string;
  added: number;
  deleted: number;
  truncated: boolean;
  scores: Partial<Record<string, number>>;
  error: boolean;
}
const fileMap = new Map<string, FileAns>();
interface Req {
  tokens: number | null;
  latency: number | null;
}
const reqs: Req[] = [];
for (const r of parseCsv(readFileSync(join(OUT_DIR, "answers.v2.csv"), "utf8"))) {
  const key = `${r.pr}|${r.file}`;
  let f = fileMap.get(key);
  if (!f) {
    f = { pr: Number(r.pr), file: r.file!, added: Number(r.added), deleted: Number(r.deleted), truncated: r.truncated === "true", scores: {}, error: false };
    fileMap.set(key, f);
  }
  if (r.question === "_error") f.error = true;
  else f.scores[r.question!] = Number(r.value);
  if (r.input_tokens !== "") reqs.push({ tokens: Number(r.input_tokens), latency: r.latency_ms === "" ? null : Number(r.latency_ms) });
}
const filesByPr = new Map<number, FileAns[]>();
for (const f of fileMap.values()) if (!f.error) filesByPr.set(f.pr, [...(filesByPr.get(f.pr) ?? []), f]);

const v1 = new Map<string, number>();
for (const r of parseCsv(readFileSync(join(OUT_DIR, "answers.csv"), "utf8"))) {
  if (r.arm === "k9-shapes") v1.set(`${r.pr}|${r.question}`, Number(r.value));
}

interface Shape {
  pr: number;
  b: Record<Unit, number>;
  file: string;
  conf: string;
}
const shapes = new Map<number, Shape>();
for (const r of parseCsv(readFileSync(join(OUT_DIR, "shapes.v2.csv"), "utf8"))) {
  shapes.set(Number(r.pr), { pr: Number(r.pr), b: { between: Number(r.between), outside: Number(r.outside), twice: Number(r.twice) }, file: r.bug_file!, conf: r.confidence! });
}
const usable = (s: Shape | undefined): s is Shape => !!s && (s.conf === "high" || s.conf === "medium");

// ---------------------------------------------------------------------------------------------
// Signals per case

const SIGNALS = ["v2_between", "v2_outside", "v2_twice", "v2_max", "size_lines", "v1_k9_between", "v1_k9_outside", "v1_k9_twice"] as const;
type Signal = (typeof SIGNALS)[number];
const scored: { c: CaseRow; v: Record<Signal, number> }[] = [];
let noFileScored = 0;
for (const c of cases) {
  if (c.diffStatus !== "ok") continue;
  const files = filesByPr.get(c.pr) ?? [];
  if (files.length === 0) noFileScored++;
  const m = (u: Unit) => files.reduce((a, f) => Math.max(a, f.scores[Q(u)] ?? 0), 0);
  const v = {
    v2_between: m("between"),
    v2_outside: m("outside"),
    v2_twice: m("twice"),
    v2_max: 0,
    size_lines: c.lines,
    v1_k9_between: v1.get(`${c.pr}|k9_between`) ?? NaN,
    v1_k9_outside: v1.get(`${c.pr}|k9_outside`) ?? NaN,
    v1_k9_twice: v1.get(`${c.pr}|k9_twice`) ?? NaN,
  };
  v.v2_max = Math.max(v.v2_between, v.v2_outside, v.v2_twice);
  scored.push({ c, v });
}

// ---------------------------------------------------------------------------------------------
// Statistics

function mannWhitney(pos: number[], neg: number[]): { u: number; pairs: number } {
  pos = pos.filter(Number.isFinite);
  neg = neg.filter(Number.isFinite);
  const n1 = pos.length;
  const n0 = neg.length;
  if (n1 === 0 || n0 === 0) return { u: 0, pairs: 0 };
  const all = [...pos.map((x) => ({ x, p: 1 })), ...neg.map((x) => ({ x, p: 0 }))].sort((a, b) => a.x - b.x);
  let rankSumPos = 0;
  for (let i = 0; i < all.length; ) {
    let j = i;
    while (j < all.length && all[j]!.x === all[i]!.x) j++;
    const avg = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) if (all[k]!.p) rankSumPos += avg;
    i = j;
  }
  return { u: rankSumPos - (n1 * (n1 + 1)) / 2, pairs: n1 * n0 };
}
const auroc = (pos: number[], neg: number[]) => {
  const m = mannWhitney(pos, neg);
  return m.pairs ? m.u / m.pairs : NaN;
};
const round = (n: number, d = 4) => (Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null);
function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

const sizes = scored.map((s) => s.v.size_lines).sort((a, b) => a - b);
const cut1 = percentile(sizes, 1 / 3);
const cut2 = percentile(sizes, 2 / 3);
const tercile = (size: number) => (size <= cut1 ? 0 : size <= cut2 ? 1 : 2);

const SPLITS = ["all", "dev", "heldout"] as const;
const inSplit = (s: { c: CaseRow }, split: (typeof SPLITS)[number]) => split === "all" || s.c.split === split;

const boot = rng(SEED + 11);
function bootAuroc(pos: number[], neg: number[]): [number | null, number | null] {
  if (!pos.length || !neg.length) return [null, null];
  const vals: number[] = [];
  for (let b = 0; b < BOOT; b++) {
    const p = Array.from({ length: pos.length }, () => pos[Math.floor(boot() * pos.length)]!);
    const n = Array.from({ length: neg.length }, () => neg[Math.floor(boot() * neg.length)]!);
    const v = auroc(p, n);
    if (Number.isFinite(v)) vals.push(v);
  }
  vals.sort((a, b) => a - b);
  return [round(percentile(vals, 0.025)), round(percentile(vals, 0.975))];
}

// a and b: AUROC and size-tercile AUROC, per signal and split
const partA: Record<string, Record<string, unknown>> = {};
for (const sig of SIGNALS) {
  partA[sig] = {};
  for (const split of SPLITS) {
    const sel = scored.filter((s) => inSplit(s, split));
    const pos = sel.filter((s) => s.c.label === "positive");
    const neg = sel.filter((s) => s.c.label === "negative");
    const px = pos.map((s) => s.v[sig]);
    const nx = neg.map((s) => s.v[sig]);
    const terc = [0, 1, 2].map((t) => {
      const p = pos.filter((s) => tercile(s.v.size_lines) === t);
      const n = neg.filter((s) => tercile(s.v.size_lines) === t);
      const m = mannWhitney(p.map((s) => s.v[sig]), n.map((s) => s.v[sig]));
      return { auroc: round(m.pairs ? m.u / m.pairs : NaN), n_pos: p.length, n_neg: n.length, u: m.u, pairs: m.pairs };
    });
    const strat = terc.reduce((a, t) => a + t.u, 0) / (terc.reduce((a, t) => a + t.pairs, 0) || NaN);
    partA[sig]![split] = {
      n_pos: px.filter(Number.isFinite).length,
      n_neg: nx.filter(Number.isFinite).length,
      auroc: round(auroc(px, nx)),
      ci95: bootAuroc(px.filter(Number.isFinite), nx.filter(Number.isFinite)),
      size_controlled_auroc: round(strat),
      by_size_tercile: terc.map(({ auroc: a, n_pos, n_neg }) => ({ auroc: a, n_pos, n_neg })),
    };
  }
}

// c. shape test
const partC: Record<string, Record<string, unknown>> = {};
const labelCounts: Record<string, unknown> = {};
for (const u of UNITS) {
  partC[u] = {};
  for (const split of SPLITS) {
    const posAll = scored.filter((s) => s.c.label === "positive" && inSplit(s, split));
    const lab = posAll.filter((s) => usable(shapes.get(s.c.pr)));
    const one = lab.filter((s) => shapes.get(s.c.pr)!.b[u] === 1);
    const zero = lab.filter((s) => shapes.get(s.c.pr)!.b[u] === 0);
    const neg = scored.filter((s) => s.c.label === "negative" && inSplit(s, split));
    const x = (rows: typeof scored, sig: Signal) => rows.map((s) => s.v[sig]);
    const sigs: Signal[] = [`v2_${u}` as Signal, "size_lines"];
    partC[u]![split] = {
      n_unit1: one.length,
      n_unit0: zero.length,
      n_negatives: neg.length,
      ...Object.fromEntries(
        sigs.flatMap((sig) => [
          [`${sig}__unit1_vs_unit0`, round(auroc(x(one, sig), x(zero, sig)))],
          [`${sig}__unit1_vs_negatives`, round(auroc(x(one, sig), x(neg, sig)))],
        ]),
      ),
      [`v2_${u}__unit1_vs_unit0_ci95`]: bootAuroc(x(one, `v2_${u}` as Signal), x(zero, `v2_${u}` as Signal)),
    };
  }
}
{
  const pos = scored.filter((s) => s.c.label === "positive");
  labelCounts.positives = pos.length;
  labelCounts.usable_label = pos.filter((s) => usable(shapes.get(s.c.pr))).length;
  labelCounts.low_confidence = pos.filter((s) => !usable(shapes.get(s.c.pr))).length;
  for (const u of UNITS) {
    labelCounts[`${u}_1`] = pos.filter((s) => usable(shapes.get(s.c.pr)) && shapes.get(s.c.pr)!.b[u] === 1).length;
  }
  labelCounts.no_unit = pos.filter((s) => usable(shapes.get(s.c.pr)) && UNITS.every((u) => shapes.get(s.c.pr)!.b[u] === 0)).length;
}

// d. logistic regression, dev fit, heldout evaluation
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r]![i]!) > Math.abs(M[p]![i]!)) p = r;
    [M[i], M[p]] = [M[p]!, M[i]!];
    const d = M[i]![i]!;
    for (let c = i; c <= n; c++) M[i]![c]! /= d;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r]![i]!;
      for (let c = i; c <= n; c++) M[r]![c]! -= f * M[i]![c]!;
    }
  }
  return M.map((r) => r[n]!);
}
type Feat = (s: (typeof scored)[number]) => number[];
function fitLogistic(rows: typeof scored, feat: Feat): { predict: (s: (typeof scored)[number]) => number; coef: number[] } {
  const X = rows.map(feat);
  const k = X[0]!.length;
  const mu = Array.from({ length: k }, (_, j) => mean(X.map((r) => r[j]!)));
  const sd = Array.from({ length: k }, (_, j) => Math.sqrt(mean(X.map((r) => (r[j]! - mu[j]!) ** 2))) || 1);
  const Z = X.map((r) => [1, ...r.map((v, j) => (v - mu[j]!) / sd[j]!)]);
  const y = rows.map((s) => (s.c.label === "positive" ? 1 : 0));
  let w = Array(k + 1).fill(0) as number[];
  const ridge = 1e-3;
  for (let it = 0; it < 50; it++) {
    const p = Z.map((z) => 1 / (1 + Math.exp(-z.reduce((a, v, j) => a + v * w[j]!, 0))));
    const g = Array(k + 1).fill(0) as number[];
    const H = Array.from({ length: k + 1 }, () => Array(k + 1).fill(0) as number[]);
    Z.forEach((z, i) => {
      const r = p[i]! * (1 - p[i]!);
      for (let a = 0; a <= k; a++) {
        g[a]! += (p[i]! - y[i]!) * z[a]!;
        for (let b = 0; b <= k; b++) H[a]![b]! += r * z[a]! * z[b]!;
      }
    });
    for (let a = 1; a <= k; a++) {
      g[a]! += ridge * w[a]!;
      H[a]![a]! += ridge;
    }
    const step = solve(H, g);
    w = w.map((v, j) => v - step[j]!);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  return {
    coef: w,
    predict: (s) => {
      const z = [1, ...feat(s).map((v, j) => (v - mu[j]!) / sd[j]!)];
      return z.reduce((a, v, j) => a + v * w[j]!, 0);
    },
  };
}
const fLines: Feat = (s) => [Math.log1p(s.v.size_lines)];
const fBoth: Feat = (s) => [Math.log1p(s.v.size_lines), s.v.v2_between, s.v.v2_outside, s.v.v2_twice];
const dev = scored.filter((s) => s.c.split === "dev");
const held = scored.filter((s) => s.c.split === "heldout");
const mLines = fitLogistic(dev, fLines);
const mBoth = fitLogistic(dev, fBoth);
const aucOn = (rows: typeof scored, m: { predict: (s: (typeof scored)[number]) => number }) =>
  auroc(rows.filter((s) => s.c.label === "positive").map(m.predict), rows.filter((s) => s.c.label === "negative").map(m.predict));
const diffs: number[] = [];
{
  const hp = held.filter((s) => s.c.label === "positive");
  const hn = held.filter((s) => s.c.label === "negative");
  const sc = (rows: typeof scored) => rows.map((s) => ({ a: mLines.predict(s), b: mBoth.predict(s) }));
  const P = sc(hp);
  const N = sc(hn);
  const r = rng(SEED + 12);
  for (let b = 0; b < BOOT; b++) {
    const p = Array.from({ length: P.length }, () => P[Math.floor(r() * P.length)]!);
    const n = Array.from({ length: N.length }, () => N[Math.floor(r() * N.length)]!);
    diffs.push(auroc(p.map((x) => x.b), n.map((x) => x.b)) - auroc(p.map((x) => x.a), n.map((x) => x.a)));
  }
  diffs.sort((a, b) => a - b);
}
const partD = {
  fit_on: `dev (${dev.filter((s) => s.c.label === "positive").length} positive, ${dev.filter((s) => s.c.label === "negative").length} negative)`,
  heldout: `${held.filter((s) => s.c.label === "positive").length} positive, ${held.filter((s) => s.c.label === "negative").length} negative`,
  features_lines_only: ["log1p(lines)"],
  features_with_jev: ["log1p(lines)", "v2_between", "v2_outside", "v2_twice"],
  standardized_coefficients_with_jev: mBoth.coef.map((c) => round(c)),
  heldout_auroc_lines_only: round(aucOn(held, mLines)),
  heldout_auroc_lines_plus_jev: round(aucOn(held, mBoth)),
  dev_auroc_lines_only: round(aucOn(dev, mLines)),
  dev_auroc_lines_plus_jev: round(aucOn(dev, mBoth)),
  difference: round(aucOn(held, mBoth) - aucOn(held, mLines)),
  paired_bootstrap_ci95: [round(percentile(diffs, 0.025)), round(percentile(diffs, 0.975))],
  resamples: BOOT,
};

// e. file level
const unitScore = (f: FileAns, units: Unit[]) => Math.max(...units.map((u) => f.scores[Q(u)] ?? 0));
const midRank = (target: number, all: number[]) => {
  const higher = all.filter((x) => x > target).length;
  const equal = all.filter((x) => x === target).length;
  return higher + (equal + 1) / 2;
};
const rankRows: { pr: number; n: number; byUnit: number; byLines: number }[] = [];
const fileLevelSkipped = { no_bug_file: 0, bug_file_not_asked: 0, no_unit_label: 0, low_confidence: 0 };
for (const s of scored.filter((s) => s.c.label === "positive")) {
  const sh = shapes.get(s.c.pr);
  if (!sh || !sh.file) {
    fileLevelSkipped.no_bug_file++;
    continue;
  }
  if (!usable(sh)) {
    fileLevelSkipped.low_confidence++;
    continue;
  }
  const units = UNITS.filter((u) => sh.b[u] === 1);
  if (units.length === 0) {
    fileLevelSkipped.no_unit_label++;
    continue;
  }
  const files = filesByPr.get(s.c.pr) ?? [];
  const target = files.find((f) => f.file === sh.file);
  if (!target) {
    fileLevelSkipped.bug_file_not_asked++;
    continue;
  }
  rankRows.push({
    pr: s.c.pr,
    n: files.length,
    byUnit: midRank(unitScore(target, units), files.map((f) => unitScore(f, units))),
    byLines: midRank(target.added + target.deleted, files.map((f) => f.added + f.deleted)),
  });
}
const summ = (rows: typeof rankRows) => {
  const u = rows.map((r) => r.byUnit).sort((a, b) => a - b);
  const l = rows.map((r) => r.byLines).sort((a, b) => a - b);
  return {
    n: rows.length,
    jev_median_rank: round(percentile(u, 0.5), 2),
    jev_share_first: round(rows.filter((r) => r.byUnit === 1).length / (rows.length || NaN)),
    lines_median_rank: round(percentile(l, 0.5), 2),
    lines_share_first: round(rows.filter((r) => r.byLines === 1).length / (rows.length || NaN)),
    mean_files_per_pr: round(mean(rows.map((r) => r.n)), 2),
  };
};
const partE = { skipped: fileLevelSkipped, all_matched: summ(rankRows), only_prs_with_2_or_more_files: summ(rankRows.filter((r) => r.n >= 2)), note: "rank 1 = top; ties get the mid rank, so share_first counts only a strict top" };

// f. distribution
const partF: Record<string, unknown> = {};
for (const sig of SIGNALS.filter((s) => s !== "size_lines")) {
  const neg = scored.filter((s) => s.c.label === "negative").map((s) => s.v[sig]).filter(Number.isFinite);
  const pos = scored.filter((s) => s.c.label === "positive").map((s) => s.v[sig]).filter(Number.isFinite);
  partF[sig] = {
    mean_negatives: round(mean(neg), 3),
    mean_positives: round(mean(pos), 3),
    share_negatives_ge_2: round(neg.filter((x) => x >= 2).length / neg.length, 3),
    share_positives_ge_2: round(pos.filter((x) => x >= 2).length / pos.length, 3),
  };
}

// g. cost
const tokens = reqs.reduce((a, r) => a + (r.tokens ?? 0), 0);
const lat = reqs.map((r) => r.latency).filter((x): x is number => x !== null).sort((a, b) => a - b);
const askedFiles = [...fileMap.values()];
let skippedFiles = 0;
for (const c of cases) {
  const d = c.diffStatus === "ok" ? readDiff(c.pr) : null;
  if (d) skippedFiles += planFiles(d).skipped.length;
}
const partG = {
  requests: reqs.length,
  billed_input_tokens: tokens,
  usd: round((tokens * USD_PER_MILLION_INPUT_TOKENS) / 1e6, 4),
  usd_per_million_input_tokens: USD_PER_MILLION_INPUT_TOKENS,
  median_latency_ms: round(percentile(lat, 0.5), 0),
  p95_latency_ms: round(percentile(lat, 0.95), 0),
};

const out = {
  model: MODEL,
  prompt_version: "v2",
  seed: SEED,
  direction: "higher value = more likely to have introduced a bug; no signal is flipped",
  counts: {
    pull_requests_scored: scored.length,
    positives: scored.filter((s) => s.c.label === "positive").length,
    negatives: scored.filter((s) => s.c.label === "negative").length,
    pull_requests_with_no_asked_file: noFileScored,
    files_asked: askedFiles.length,
    files_with_error: askedFiles.filter((f) => f.error).length,
    files_skipped: skippedFiles,
    files_truncated: askedFiles.filter((f) => f.truncated).length,
  },
  size_tercile_cutoffs_lines: [cut1, cut2],
  shape_labels: labelCounts,
  a_b_auroc: partA,
  c_shape_test: partC,
  d_combination: partD,
  e_file_level: partE,
  f_distribution: partF,
  g_cost: partG,
};
writeFileSync(join(OUT_DIR, "metrics.v2.json"), JSON.stringify(out, null, 2) + "\n");

// Console summary
const f3 = (n: unknown) => (typeof n === "number" ? n.toFixed(3) : "  -  ");
console.log(`scored ${scored.length} PRs (${out.counts.positives} pos, ${out.counts.negatives} neg); files asked ${out.counts.files_asked}, skipped ${skippedFiles}, truncated ${out.counts.files_truncated}, errors ${out.counts.files_with_error}; PRs with no asked file ${noFileScored}`);
console.log("\n(a) AUROC               all    dev    heldout | size-controlled all  dev   heldout");
for (const sig of SIGNALS) {
  const g = (sp: string, k: string) => f3((partA[sig]![sp] as Record<string, unknown>)[k]);
  console.log(`${sig.padEnd(20)} ${g("all", "auroc")}  ${g("dev", "auroc")}  ${g("heldout", "auroc")}  | ${g("all", "size_controlled_auroc")}  ${g("dev", "size_controlled_auroc")}  ${g("heldout", "size_controlled_auroc")}`);
}
console.log("\n(c) shape test: unit1 vs unit0 positives (counts), unit1 vs negatives, all split");
for (const u of UNITS) {
  const c = partC[u]!.all as Record<string, unknown>;
  console.log(`${u.padEnd(8)} n1=${c.n_unit1} n0=${c.n_unit0}  v2: ${f3(c[`v2_${u}__unit1_vs_unit0`])} vs-neg ${f3(c[`v2_${u}__unit1_vs_negatives`])} | lines: ${f3(c["size_lines__unit1_vs_unit0"])} vs-neg ${f3(c["size_lines__unit1_vs_negatives"])}`);
}
console.log(`\n(d) heldout AUROC lines ${f3(partD.heldout_auroc_lines_only)}, lines+Jev ${f3(partD.heldout_auroc_lines_plus_jev)}, diff ${f3(partD.difference)} [${f3(partD.paired_bootstrap_ci95[0])}, ${f3(partD.paired_bootstrap_ci95[1])}]`);
console.log(`(e) file level, matched ${partE.all_matched.n}: Jev median rank ${partE.all_matched.jev_median_rank} first ${f3(partE.all_matched.jev_share_first)}; lines median rank ${partE.all_matched.lines_median_rank} first ${f3(partE.all_matched.lines_share_first)}`);
console.log("(f) mean score neg/pos, share>=2 neg/pos");
for (const [k, v] of Object.entries(partF)) {
  const x = v as Record<string, number>;
  console.log(`  ${k.padEnd(14)} ${f3(x.mean_negatives)} / ${f3(x.mean_positives)}   ${f3(x.share_negatives_ge_2)} / ${f3(x.share_positives_ge_2)}`);
}
console.log(`(g) ${partG.requests} requests, ${partG.billed_input_tokens} tokens, $${partG.usd}, latency median ${partG.median_latency_ms} ms, p95 ${partG.p95_latency_ms} ms`);
