/**
 * Turns the cached Jev answers into `answers.csv` (when the cache is present), then computes every
 * metric from `cases.csv` and `answers.csv` alone and writes `metrics.json`.
 *
 *   bun 2026-12-04-jev-router/score.ts [--bootstrap 2000]
 *
 * Direction is fixed in advance: a higher value of every signal means "more likely to have
 * introduced a bug". A signal below 0.5 is reported as it is, not flipped.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { USD_PER_MILLION_INPUT_TOKENS, answerPath, loadPrompts, spentTokens, type CachedAnswer } from "./ask-jev.ts";
import { OUT_DIR, SEED, classFamily, csvLine, parseCsv, rng, ANSWER_DIR, MODEL, PROMPT_VERSION } from "./lib.ts";

const args = process.argv.slice(2);
const BOOT = Number(args[args.indexOf("--bootstrap") + 1]) || 2000;

interface CaseRow {
  pr: number;
  label: "positive" | "negative";
  severity: number | null;
  cls: string;
  escaped: boolean;
  day: string;
  split: "dev" | "heldout";
  additions: number;
  deletions: number;
  changedFiles: number;
  truncated: boolean;
  inWindow: boolean;
  diffStatus: string;
}

const readCases = (): CaseRow[] =>
  parseCsv(readFileSync(join(OUT_DIR, "cases.csv"), "utf8")).map((r) => ({
    pr: Number(r.pr),
    label: r.label as CaseRow["label"],
    severity: r.severity === "" ? null : Number(r.severity),
    cls: r.class ?? "",
    escaped: r.escaped === "true",
    day: r.day!,
    split: r.split as CaseRow["split"],
    additions: Number(r.additions),
    deletions: Number(r.deletions),
    changedFiles: Number(r.changedFiles),
    truncated: r.truncated === "true",
    inWindow: r.in_window === "true",
    diffStatus: r.diff_status ?? "",
  }));

const cases = readCases();
const prompts = loadPrompts();
const ARMS = Object.keys(prompts.arms);

// ---------------------------------------------------------------------------------------------
// answers.csv from the cache

const ANSWER_HEADER = ["pr", "arm", "question", "value", "confidence", "input_tokens", "latency_ms"];

function exportAnswers(): void {
  const lines = [csvLine(ANSWER_HEADER)];
  for (const c of [...cases].sort((a, b) => a.pr - b.pr)) {
    for (const arm of ARMS) {
      const f = answerPath(arm, c.pr);
      if (!existsSync(f)) continue;
      const a = JSON.parse(readFileSync(f, "utf8")) as CachedAnswer;
      if (a.error) {
        lines.push(csvLine([c.pr, arm, "_error", `rejected ${a.error.status}: ${a.error.body.replace(/\s+/g, " ")}`, "", "", ""]));
        continue;
      }
      let first = true;
      const tokens = () => {
        const cells = first ? [a.usage?.input_tokens ?? "", a.latencyMs ?? ""] : ["", ""];
        first = false;
        return cells;
      };
      for (const [name, ans] of Object.entries(a.answers ?? {})) {
        if (ans.type === "score") lines.push(csvLine([c.pr, arm, name, ans.score as number, ans.confidence as number, ...tokens()]));
        else if (ans.type === "noul") lines.push(csvLine([c.pr, arm, name, ans.noul as number, "", ...tokens()]));
        else if (ans.type === "choice") {
          lines.push(csvLine([c.pr, arm, name, ans.choice as string, ans.confidence as number, ...tokens()]));
          const probs = ans.probabilities as Record<string, number>;
          const total = Object.values(probs).reduce((x, y) => x + y, 0);
          const ev = Object.entries(probs).reduce((s, [k, p]) => s + p * (prompts.tierValues[k] ?? 0), 0) / (total || 1);
          lines.push(csvLine([c.pr, arm, `${name}_ev`, +ev.toFixed(6), "", "", ""]));
        }
      }
    }
  }
  writeFileSync(join(OUT_DIR, "answers.csv"), lines.join("\n") + "\n");
}

if (existsSync(ANSWER_DIR)) exportAnswers();
if (!existsSync(join(OUT_DIR, "answers.csv"))) throw new Error("no answers.csv and no cache to build it from");

interface AnswerRow {
  pr: number;
  arm: string;
  question: string;
  value: string;
  inputTokens: number | null;
  latencyMs: number | null;
}
const answers: AnswerRow[] = parseCsv(readFileSync(join(OUT_DIR, "answers.csv"), "utf8")).map((r) => ({
  pr: Number(r.pr),
  arm: r.arm!,
  question: r.question!,
  value: r.value!,
  inputTokens: r.input_tokens === "" ? null : Number(r.input_tokens),
  latencyMs: r.latency_ms === "" ? null : Number(r.latency_ms),
}));

// ---------------------------------------------------------------------------------------------
// Signals per case

const SIGNAL_SOURCES: { signal: string; arm: string; question: string }[] = [
  { signal: "stakes", arm: "stakes-workload", question: "stakes" },
  { signal: "workload", arm: "stakes-workload", question: "workload" },
  { signal: "fragility", arm: "fragility", question: "fragility" },
  { signal: "k9_between", arm: "k9-shapes", question: "k9_between" },
  { signal: "k9_outside", arm: "k9-shapes", question: "k9_outside" },
  { signal: "k9_twice", arm: "k9-shapes", question: "k9_twice" },
  { signal: "tier_ev", arm: "direct", question: "tier_ev" },
  { signal: "bug_likely", arm: "direct", question: "bug_likely" },
];
const JEV_SIGNALS = [...SIGNAL_SOURCES.map((s) => s.signal), "k9_max"];
const BASELINES = ["size_lines", "size_files", "random"];
const ALL_SIGNALS = [...JEV_SIGNALS, ...BASELINES];

const byPrArm = new Map<string, AnswerRow[]>();
for (const a of answers) byPrArm.set(`${a.pr}|${a.arm}`, [...(byPrArm.get(`${a.pr}|${a.arm}`) ?? []), a]);

const failures: { pr: number; label: string; reason: string }[] = [];
const scored: { c: CaseRow; v: Record<string, number> }[] = [];
for (const c of cases) {
  if (c.diffStatus !== "ok") {
    failures.push({ pr: c.pr, label: c.label, reason: c.diffStatus });
    continue;
  }
  const v: Record<string, number> = {};
  let missing: string | null = null;
  for (const arm of ARMS) {
    const rows = byPrArm.get(`${c.pr}|${arm}`);
    if (!rows) {
      missing = `no answer for arm ${arm}`;
      break;
    }
    const err = rows.find((r) => r.question === "_error");
    if (err) {
      missing = `arm ${arm}: ${err.value}`;
      break;
    }
  }
  if (missing) {
    failures.push({ pr: c.pr, label: c.label, reason: missing });
    continue;
  }
  for (const s of SIGNAL_SOURCES) {
    const row = byPrArm.get(`${c.pr}|${s.arm}`)!.find((r) => r.question === s.question);
    v[s.signal] = Number(row?.value);
  }
  v.k9_max = Math.max(v.k9_between!, v.k9_outside!, v.k9_twice!);
  v.size_lines = c.additions + c.deletions;
  v.size_files = c.changedFiles;
  v.random = rng(SEED + c.pr)();
  scored.push({ c, v });
}

// ---------------------------------------------------------------------------------------------
// Metrics

/** Mann-Whitney U (ties count half) of the positives over the negatives, and the number of pairs. */
function mannWhitney(pos: number[], neg: number[]): { u: number; pairs: number } {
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

function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

/** Share of negatives skipped (value below the threshold) when the threshold keeps `recall` of positives. */
function skipped(pos: number[], neg: number[], recall: number): number {
  if (!pos.length || !neg.length) return NaN;
  const desc = [...pos].sort((a, b) => b - a);
  const k = Math.ceil(recall * desc.length);
  const t = desc[k - 1]!;
  return neg.filter((x) => x < t).length / neg.length;
}

type Item = { x: number; s: number };
const round = (n: number, d = 4) => (Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null);

const sizes = scored.map((s) => s.v.size_lines!).sort((a, b) => a - b);
const cut1 = percentile(sizes, 1 / 3);
const cut2 = percentile(sizes, 2 / 3);
const tercile = (size: number) => (size <= cut1 ? 0 : size <= cut2 ? 1 : 2);

/** Stratified AUROC: concordant pairs within each size tercile over all within-tercile pairs. */
function stratified(pos: Item[], neg: Item[]): number {
  let u = 0;
  let pairs = 0;
  for (let t = 0; t < 3; t++) {
    const m = mannWhitney(pos.filter((i) => i.s === t).map((i) => i.x), neg.filter((i) => i.s === t).map((i) => i.x));
    u += m.u;
    pairs += m.pairs;
  }
  return pairs ? u / pairs : NaN;
}

const boot = rng(SEED + 1);
function bootstrapCi(pos: Item[], neg: Item[], stat: (p: Item[], n: Item[]) => number): [number, number] | null {
  if (!pos.length || !neg.length) return null;
  const vals: number[] = [];
  for (let b = 0; b < BOOT; b++) {
    const p = Array.from({ length: pos.length }, () => pos[Math.floor(boot() * pos.length)]!);
    const n = Array.from({ length: neg.length }, () => neg[Math.floor(boot() * neg.length)]!);
    const v = stat(p, n);
    if (Number.isFinite(v)) vals.push(v);
  }
  vals.sort((a, b) => a - b);
  return vals.length ? [percentile(vals, 0.025), percentile(vals, 0.975)] : null;
}

const SPLITS = ["all", "dev", "heldout"] as const;
const POS_GROUPS = {
  all: (c: CaseRow) => true,
  escaped: (c: CaseRow) => c.escaped,
  sev4: (c: CaseRow) => (c.severity ?? 0) >= 4,
  in_window: (c: CaseRow) => c.inWindow,
} as const;

interface Cell {
  n_pos: number;
  n_neg: number;
  auroc: number | null;
  ci95: [number | null, number | null] | null;
  skipped_at_95_recall: number | null;
  skipped_at_90_recall: number | null;
  size_controlled_auroc: number | null;
  size_controlled_ci95: [number | null, number | null] | null;
  by_size_tercile: { auroc: number | null; n_pos: number; n_neg: number }[];
}

const metrics: Record<string, Record<string, Record<string, Cell>>> = {};
for (const signal of ALL_SIGNALS) {
  metrics[signal] = {};
  for (const split of SPLITS) {
    metrics[signal][split] = {};
    for (const [gname, inGroup] of Object.entries(POS_GROUPS)) {
      const sel = scored.filter((s) => split === "all" || s.c.split === split);
      const pos: Item[] = sel.filter((s) => s.c.label === "positive" && inGroup(s.c)).map((s) => ({ x: s.v[signal]!, s: tercile(s.v.size_lines!) }));
      const neg: Item[] = sel.filter((s) => s.c.label === "negative").map((s) => ({ x: s.v[signal]!, s: tercile(s.v.size_lines!) }));
      const px = pos.map((i) => i.x);
      const nx = neg.map((i) => i.x);
      const plain = bootstrapCi(pos, neg, (p, n) => auroc(p.map((i) => i.x), n.map((i) => i.x)));
      const strat = bootstrapCi(pos, neg, stratified);
      metrics[signal][split]![gname] = {
        n_pos: pos.length,
        n_neg: neg.length,
        auroc: round(auroc(px, nx)),
        ci95: plain ? [round(plain[0]), round(plain[1])] : null,
        skipped_at_95_recall: round(skipped(px, nx, 0.95)),
        skipped_at_90_recall: round(skipped(px, nx, 0.9)),
        size_controlled_auroc: round(stratified(pos, neg)),
        size_controlled_ci95: strat ? [round(strat[0]), round(strat[1])] : null,
        by_size_tercile: [0, 1, 2].map((t) => {
          const p = pos.filter((i) => i.s === t);
          const n = neg.filter((i) => i.s === t);
          return { auroc: round(auroc(p.map((i) => i.x), n.map((i) => i.x))), n_pos: p.length, n_neg: n.length };
        }),
      };
    }
  }
}

// Each Jev signal against the size baseline on the same resamples: the difference in AUROC.
type Pair = { x: number; z: number; s: number };
const pairBoot = rng(SEED + 2);
const versusSize: Record<string, Record<string, Record<string, unknown>>> = {};
for (const signal of JEV_SIGNALS) {
  versusSize[signal] = {};
  for (const split of SPLITS) {
    versusSize[signal]![split] = {};
    for (const gname of ["all", "escaped"] as const) {
      const sel = scored.filter((r) => split === "all" || r.c.split === split);
      const mk = (r: (typeof scored)[number]): Pair => ({ x: r.v[signal]!, z: r.v.size_lines!, s: tercile(r.v.size_lines!) });
      const pos = sel.filter((r) => r.c.label === "positive" && POS_GROUPS[gname](r.c)).map(mk);
      const neg = sel.filter((r) => r.c.label === "negative").map(mk);
      const plainDiff = (p: Pair[], n: Pair[]) => auroc(p.map((i) => i.x), n.map((i) => i.x)) - auroc(p.map((i) => i.z), n.map((i) => i.z));
      const strat = (p: Pair[], n: Pair[], key: "x" | "z") => stratified(p.map((i) => ({ x: i[key], s: i.s })), n.map((i) => ({ x: i[key], s: i.s })));
      const stratDiff = (p: Pair[], n: Pair[]) => strat(p, n, "x") - strat(p, n, "z");
      const ci = (stat: (p: Pair[], n: Pair[]) => number): [number | null, number | null] => {
        const vals: number[] = [];
        for (let b = 0; b < BOOT; b++) {
          const p = Array.from({ length: pos.length }, () => pos[Math.floor(pairBoot() * pos.length)]!);
          const n = Array.from({ length: neg.length }, () => neg[Math.floor(pairBoot() * neg.length)]!);
          const v = stat(p, n);
          if (Number.isFinite(v)) vals.push(v);
        }
        vals.sort((a, b) => a - b);
        return [round(percentile(vals, 0.025)), round(percentile(vals, 0.975))];
      };
      versusSize[signal]![split]![gname] = {
        auroc_minus_size_lines: round(plainDiff(pos, neg)),
        ci95: ci(plainDiff),
        size_controlled_minus_size_lines: round(stratDiff(pos, neg)),
        size_controlled_ci95: ci(stratDiff),
      };
    }
  }
}

// Mean probability per K9 question by class (exploratory).
const K9 = ["k9_between", "k9_outside", "k9_twice"];
const classTable: Record<string, { n: number; [q: string]: number | null }> = {};
const groups = new Map<string, typeof scored>();
for (const s of scored) {
  const key = s.c.label === "negative" ? "(negatives)" : classFamily(s.c.cls);
  groups.set(key, [...(groups.get(key) ?? []), s]);
  if (s.c.label === "positive") groups.set("(all positives)", [...(groups.get("(all positives)") ?? []), s]);
}
for (const [key, rows] of [...groups].sort()) {
  classTable[key] = { n: rows.length };
  for (const q of K9) classTable[key]![q] = round(rows.reduce((a, r) => a + r.v[q]!, 0) / rows.length, 3);
}

// Latency and tokens.
const latency = (rows: AnswerRow[]) => {
  const l = rows.map((r) => r.latencyMs).filter((x): x is number => x !== null).sort((a, b) => a - b);
  return { requests: l.length, median_ms: round(percentile(l, 0.5), 0), p95_ms: round(percentile(l, 0.95), 0) };
};
const tokensOf = (rows: AnswerRow[]) => rows.reduce((a, r) => a + (r.inputTokens ?? 0), 0);
const totalTokens = tokensOf(answers);
if (existsSync(ANSWER_DIR) && spentTokens() !== totalTokens) console.error(`warning: cache holds ${spentTokens()} input tokens, answers.csv ${totalTokens}`);

const posAll = scored.filter((s) => s.c.label === "positive");
const out = {
  model: MODEL,
  prompt_version: PROMPT_VERSION,
  seed: SEED,
  bootstrap_resamples: BOOT,
  direction: "higher value = more likely to have introduced a bug; no signal is flipped",
  counts: {
    cases: cases.length,
    positives: cases.filter((c) => c.label === "positive").length,
    negatives: cases.filter((c) => c.label === "negative").length,
    scored: scored.length,
    scored_positives: posAll.length,
    scored_negatives: scored.length - posAll.length,
    scored_by_split: Object.fromEntries(
      (["dev", "heldout"] as const).map((sp) => [
        sp,
        {
          positives: posAll.filter((s) => s.c.split === sp).length,
          negatives: scored.filter((s) => s.c.split === sp && s.c.label === "negative").length,
        },
      ]),
    ),
    scored_positive_groups: {
      escaped: posAll.filter((s) => s.c.escaped).length,
      severity_4_or_5: posAll.filter((s) => (s.c.severity ?? 0) >= 4).length,
      in_window: posAll.filter((s) => s.c.inWindow).length,
      severity_rated: posAll.filter((s) => s.c.severity !== null).length,
    },
    truncated: scored.filter((s) => s.c.truncated).length,
    truncated_positives: posAll.filter((s) => s.c.truncated).length,
    not_scored: failures.length,
  },
  not_scored: failures,
  size_tercile_cutoffs_lines: [cut1, cut2],
  spend: {
    input_tokens: totalTokens,
    usd: round((totalTokens * USD_PER_MILLION_INPUT_TOKENS) / 1e6, 4),
    usd_per_million_input_tokens: USD_PER_MILLION_INPUT_TOKENS,
    by_arm: Object.fromEntries(ARMS.map((a) => [a, tokensOf(answers.filter((r) => r.arm === a))])),
  },
  latency: {
    all: latency(answers),
    by_arm: Object.fromEntries(ARMS.map((a) => [a, latency(answers.filter((r) => r.arm === a))])),
  },
  class_table_mean_probability: classTable,
  versus_size_lines: versusSize,
  metrics,
};
writeFileSync(join(OUT_DIR, "metrics.json"), JSON.stringify(out, null, 2) + "\n");

// Console summary
const f = (n: number | null | undefined) => (n === null || n === undefined ? "  -  " : n.toFixed(3));
console.log(`scored ${scored.length} (${posAll.length} positive, ${scored.length - posAll.length} negative), not scored ${failures.length}, truncated ${out.counts.truncated}`);
console.log(`spend ${totalTokens} input tokens = $${out.spend.usd}`);
console.log("signal         AUROC all [ci]        heldout   dev    skip@95 all  heldout  | size-ctrl all  heldout");
for (const s of ALL_SIGNALS) {
  const a = metrics[s]!.all!.all!;
  const h = metrics[s]!.heldout!.all!;
  const d = metrics[s]!.dev!.all!;
  console.log(
    `${s.padEnd(13)}  ${f(a.auroc)} [${f(a.ci95?.[0])},${f(a.ci95?.[1])}]  ${f(h.auroc)}  ${f(d.auroc)}   ${f(a.skipped_at_95_recall)}  ${f(h.skipped_at_95_recall)}   | ${f(a.size_controlled_auroc)}  ${f(h.size_controlled_auroc)}`,
  );
}
