/**
 * Step 3: rank the bug hunk. Reads bug-hunks.csv, answers.hunks.csv (via the answer cache), the v2
 * per-file answers and shapes.v2.csv; writes results.json.
 *
 *   bun 2026-12-04-jev-router/hunks/score-hunks.ts
 *
 * Ties get the average of the positions they cover. Several bug hunks in one place: the best
 * (lowest) rank counts. "Random" is the mean over 200 seeded shuffles.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT_DIR, parseCsv, rng } from "../lib.ts";
import { readHunkAnswers } from "./ask-jev-hunks.ts";

const HERE = import.meta.dir;
const Q = { between: "k9_between", outside: "k9_outside", twice: "k9_twice" } as const;
type Unit = keyof typeof Q;

interface H { pr: number; file: string; idx: number; size: number; scores: Record<string, number>; bug: boolean; conf: string }

// bug hunks
const bugRows = parseCsv(readFileSync(join(HERE, "bug-hunks.csv"), "utf8"));
const bugKey = new Map<string, string>(); // pr|file|idx -> confidence
for (const r of bugRows) bugKey.set(`${r.pr}|${r.file}|${r.hunk_index}`, r.confidence);
const bugPrs = new Set(bugRows.map((r) => Number(r.pr)));

// shapes
const shapes = new Map<number, Unit[]>();
for (const r of parseCsv(readFileSync(join(OUT_DIR, "shapes.v2.csv"), "utf8"))) {
  const u = (Object.keys(Q) as Unit[]).filter((k) => r[k] === "1");
  shapes.set(Number(r.pr), u);
}
const unitsOf = (pr: number): string[] => {
  const u = shapes.get(pr) ?? [];
  return u.length ? u.map((x) => Q[x]) : Object.values(Q); // no unit: best of the three questions
};

// file scores and file changed lines
const fileScore = new Map<string, Record<string, number>>();
const fileLines = new Map<string, number>();
for (const r of parseCsv(readFileSync(join(OUT_DIR, "answers.v2.csv"), "utf8"))) {
  const k = `${r.pr}|${r.file}`;
  if (!r.question.startsWith("k9_")) continue;
  (fileScore.get(k) ?? fileScore.set(k, {}).get(k)!)[r.question] = Number(r.value);
  fileLines.set(k, Number(r.added) + Number(r.deleted));
}

// hunks
const answers = readHunkAnswers().filter((a) => !a.error && a.answers);
const hunks: H[] = answers
  .filter((a) => bugPrs.has(a.pr))
  .map((a) => ({
    pr: a.pr,
    file: a.file,
    idx: a.hunk,
    size: a.added + a.deleted,
    scores: Object.fromEntries(Object.entries(a.answers!).map(([q, v]) => [q, Number(v.score)])),
    bug: bugKey.has(`${a.pr}|${a.file}|${a.hunk}`),
    conf: bugKey.get(`${a.pr}|${a.file}|${a.hunk}`) ?? "",
  }));
const errors = readHunkAnswers().filter((a) => a.error).length;

const best = (rec: Record<string, number> | undefined, qs: string[]) => (rec ? Math.max(...qs.map((q) => rec[q] ?? -Infinity)) : -Infinity);

type Key = (h: H, units: string[]) => number[]; // sort descending lexicographically
const methods: Record<string, Key> = {
  "jev-hunk": (h, u) => [best(h.scores, u)],
  "jev-file-then-hunk": (h, u) => [best(fileScore.get(`${h.pr}|${h.file}`), u), best(h.scores, u)],
  "jev-file+0.3log-then-hunk": (h, u) => [best(fileScore.get(`${h.pr}|${h.file}`), u) + 0.3 * Math.log(1 + (fileLines.get(`${h.pr}|${h.file}`) ?? 0)), best(h.scores, u)],
  size: (h) => [h.size],
};

/** Best rank among bug hunks, ties averaged. Returns null if the group has no bug hunk. */
function rankOf(group: H[], key: Key | null, units: string[], rand: (() => number) | null): number | null {
  const bugs = group.map((h, i) => (h.bug ? i : -1)).filter((i) => i >= 0);
  if (!bugs.length) return null;
  if (!key) {
    // random: expected best rank by shuffling
    let total = 0;
    const R = 200;
    let f1 = 0, f2 = 0;
    for (let t = 0; t < R; t++) {
      const order = group.map((_, i) => ({ i, r: rand!() })).sort((a, b) => a.r - b.r).map((x) => x.i);
      const r = Math.min(...bugs.map((b) => order.indexOf(b) + 1));
      total += r;
      if (r <= 1) f1++;
      if (r <= 2) f2++;
    }
    randomProb.push([f1 / R, f2 / R]);
    return total / R;
  }
  const keys = group.map((h) => key(h, units));
  const cmp = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i]! - a[i]!;
    return 0;
  };
  let bestRank = Infinity;
  for (const b of bugs) {
    const ahead = keys.filter((k) => cmp(k, keys[b]!) < 0).length;
    const tied = keys.filter((k, i) => i !== b && cmp(k, keys[b]!) === 0).length;
    bestRank = Math.min(bestRank, ahead + 1 + tied / 2);
  }
  return bestRank;
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : NaN;
};
const summarize = (ranks: number[]) => ({
  n: ranks.length,
  medianRank: median(ranks),
  first: +(ranks.filter((r) => r <= 1).length / ranks.length).toFixed(3),
  // a tied first counts as the average-rank, so "first" counts only a clean or fully-won rank; top2 uses <= 2
  top2: +(ranks.filter((r) => r <= 2).length / ranks.length).toFixed(3),
});

const rand = rng(20261204);
let randomProb: number[][] = [];
const byPr = new Map<number, H[]>();
for (const h of hunks) (byPr.get(h.pr) ?? byPr.set(h.pr, []).get(h.pr)!).push(h);

function table(groups: { pr: number; hunks: H[] }[], restrict?: (g: { hunks: H[] }) => boolean) {
  const gs = groups.filter((g) => g.hunks.some((h) => h.bug) && (!restrict || restrict(g)));
  const out: Record<string, ReturnType<typeof summarize>> = {};
  for (const [name, key] of Object.entries(methods)) out[name] = summarize(gs.map((g) => rankOf(g.hunks, key, unitsOf(g.pr), null)!));
  randomProb = [];
  const rr = gs.map((g) => rankOf(g.hunks, null, unitsOf(g.pr), rand)!);
  out.random = { ...summarize(rr), first: +(randomProb.reduce((x, p) => x + p[0]!, 0) / rr.length).toFixed(3), top2: +(randomProb.reduce((x, p) => x + p[1]!, 0) / rr.length).toFixed(3) };
  out.meanHunks = { n: gs.length, medianRank: median(gs.map((g) => g.hunks.length)) } as never;
  return out;
}

// (a) within the bug file: one group per (pr, bug file)
const fileGroups: { pr: number; hunks: H[] }[] = [];
for (const r of new Set(bugRows.map((r) => `${r.pr}|${r.file}`))) {
  const [pr, file] = r.split("|");
  const g = (byPr.get(Number(pr)) ?? []).filter((h) => h.file === file);
  if (g.length) fileGroups.push({ pr: Number(pr), hunks: g });
}
const conf = (c: string[]) => (g: { hunks: H[] }) => g.hunks.some((h) => h.bug && c.includes(h.conf));
const hunkGroups = [...byPr].map(([pr, hs]) => ({ pr, hunks: hs }));

const a = {
  allResolved: table(fileGroups),
  atLeast2Hunks: table(fileGroups, (g) => g.hunks.length >= 2),
  highOrMediumOnly: table(fileGroups, conf(["high", "medium"])),
};
const b = {
  allResolved: table(hunkGroups),
  atLeast4HunksInPr: table(hunkGroups, (g) => g.hunks.length >= 4),
  highOrMediumOnly: table(hunkGroups, conf(["high", "medium"])),
};

// (c) top 3 hunks by each of the Jev methods
function topK(name: string, k: number) {
  let readShare: number[] = [], hit = 0, n = 0, hitBig = 0, nBig = 0, shareBig: number[] = [];
  for (const g of hunkGroups) {
    if (!g.hunks.some((h) => h.bug)) continue;
    const u = unitsOf(g.pr);
    const key = methods[name]!;
    const order = g.hunks.map((h, i) => ({ h, k: key(h, u), i })).sort((x, y) => {
      for (let i = 0; i < x.k.length; i++) if (x.k[i] !== y.k[i]) return y.k[i]! - x.k[i]!;
      return x.i - y.i;
    });
    const top = order.slice(0, k);
    const total = g.hunks.reduce((s, h) => s + h.size, 0);
    const read = top.reduce((s, x) => s + x.h.size, 0);
    const share = total ? read / total : 1;
    const found = top.some((x) => x.h.bug);
    n++; hit += found ? 1 : 0; readShare.push(share);
    if (g.hunks.length > k) { nBig++; hitBig += found ? 1 : 0; shareBig.push(share); }
  }
  return { n, bugHunkInTop: +(hit / n).toFixed(3), medianShareOfChangedLines: +median(readShare).toFixed(3), meanShare: +(readShare.reduce((x, y) => x + y, 0) / n).toFixed(3), prsWithMoreHunksThanK: nBig, bugHunkInTopThoseOnly: +(hitBig / nBig).toFixed(3), medianShareThoseOnly: +median(shareBig).toFixed(3) };
}
const c = Object.fromEntries(Object.keys(methods).map((m) => [m, topK(m, 3)]));

// (d) cost and latency
const ok = answers;
const tokens = ok.reduce((s, x) => s + (x.usage?.input_tokens ?? 0), 0);
const lat = ok.map((x) => x.latencyMs ?? 0).filter(Boolean).sort((x, y) => x - y);
const d = {
  requestsOk: ok.length,
  rejected: errors,
  inputTokens: tokens,
  usd: +((tokens * 0.042) / 1e6).toFixed(4),
  latencyMs: { median: median(lat), p95: lat[Math.floor(lat.length * 0.95)], mean: Math.round(lat.reduce((x, y) => x + y, 0) / lat.length) },
  meanTokensPerRequest: Math.round(tokens / ok.length),
  truncatedHunks: ok.filter((x) => x.truncated).length,
};

const counts = {
  resolvedPrs: bugPrs.size,
  prsScored: hunkGroups.filter((g) => g.hunks.some((h) => h.bug)).length,
  bugHunkRows: bugRows.length,
  bugHunkRowsByConfidence: Object.fromEntries(["high", "medium", "low"].map((x) => [x, bugRows.filter((r) => r.confidence === x).length])),
  hunksAsked: hunks.length,
  fileGroups: fileGroups.length,
  noUnitPrs: [...bugPrs].filter((p) => !(shapes.get(p) ?? []).length).length,
};
writeFileSync(join(HERE, "results.json"), JSON.stringify({ counts, a_withinBugFile: a, b_acrossPr: b, c_top3: c, d_cost: d }, null, 1) + "\n");
console.log(JSON.stringify({ counts, d }, null, 1));
for (const [n, t] of Object.entries({ "a all": a.allResolved, "a >=2": a.atLeast2Hunks, "b all": b.allResolved, "b >=4": b.atLeast4HunksInPr })) {
  console.log(n);
  for (const [m, s] of Object.entries(t)) console.log("  ", m.padEnd(28), JSON.stringify(s));
}
console.log("c", JSON.stringify(c, null, 1));
