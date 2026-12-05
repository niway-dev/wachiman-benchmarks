/**
 * Does adding changed lines to Jev's per-file score put the bug file higher?
 * File score = Jev score of the matching K9 question + w * log(1 + changed lines).
 * w is chosen on the dev split and reported on the heldout split, so the weight is not tuned on
 * the cases it is scored on. Run: bun 2026-12-04-jev-router/combo-rank.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "./lib.ts";

const DIR = import.meta.dir;
const read = (n: string) => parseCsv(readFileSync(join(DIR, n), "utf8"));
const units = ["between", "outside", "twice"] as const;
const cases = read("cases.csv").filter((r) => r.label === "positive");
const shapes = new Map(read("shapes.v2.csv").map((r) => [r.pr, r]));
const bugFiles = Map.groupBy(read("bug-files.csv"), (r) => r.pr);

type F = { file: string; lines: number; q: Record<string, number> };
const files = new Map<string, Map<string, F>>();
for (const r of read("answers.v2.csv")) {
  const m = files.get(r.pr) ?? new Map<string, F>();
  const f = m.get(r.file) ?? { file: r.file, lines: Number(r.added) + Number(r.deleted), q: {} };
  f.q[r.question.replace("k9_", "")] = Number(r.value);
  m.set(r.file, f);
  files.set(r.pr, m);
}

type Case = { pr: string; split: string; list: F[]; bugs: Set<string>; match: string[] };
const all: Case[] = [];
for (const c of cases) {
  const list = [...(files.get(c.pr)?.values() ?? [])];
  const bugs = new Set((bugFiles.get(c.pr) ?? []).map((r) => r.bug_file));
  if (!list.some((f) => bugs.has(f.file))) continue;
  const s = shapes.get(c.pr);
  const match = units.filter((u) => s?.[u] === "1");
  all.push({ pr: c.pr, split: c.split, list, bugs, match: match.length ? match : [...units] });
}

const jev = (c: Case, f: F) => Math.max(...c.match.map((u) => f.q[u] ?? 0));
/** Rank of the best-ranked bug file, ties averaged; 1 is first. */
function rankOf(c: Case, score: (f: F) => number): number {
  const best = Math.max(...c.list.filter((f) => c.bugs.has(f.file)).map(score));
  const above = c.list.filter((f) => score(f) > best).length;
  const tied = c.list.filter((f) => score(f) === best).length;
  return above + (tied + 1) / 2;
}
function summary(group: Case[], score: (c: Case, f: F) => number) {
  const ranks = group.map((c) => rankOf(c, (f) => score(c, f)));
  const share = (k: number) => Math.round((1000 * ranks.filter((r) => r <= k).length) / ranks.length) / 10;
  return { n: ranks.length, first: share(1), top2: share(2), top3: share(3) };
}
const combo = (w: number) => (c: Case, f: F) => jev(c, f) + w * Math.log1p(f.lines);
const grid = Array.from({ length: 21 }, (_, i) => i / 10);
const dev = all.filter((c) => c.split === "dev");
const held = all.filter((c) => c.split === "heldout");
const big = (g: Case[]) => g.filter((c) => c.list.length >= 4);
const devScore = (w: number) => {
  const s = summary(dev, combo(w));
  return s.first + s.top2;
};
const wBest = grid.reduce((a, b) => (devScore(b) > devScore(a) ? b : a), 0);
const methods = {
  jev: combo(0),
  lines: (_c: Case, f: F) => f.lines,
  [`jev+lines(w=${wBest})`]: combo(wBest),
};
const out: Record<string, unknown> = { chosenOnDev: wBest, devCurve: grid.map((w) => ({ w, ...summary(dev, combo(w)) })) };
for (const [name, g] of [["heldout", held], ["heldout_4plus_files", big(held)], ["all", all], ["all_4plus_files", big(all)]] as const) {
  out[name] = Object.fromEntries(Object.entries(methods).map(([k, fn]) => [k, summary(g, fn)]));
}
writeFileSync(join(DIR, "combo-rank.v2.json"), JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify({ chosenOnDev: wBest, heldout: out.heldout, heldout_4plus_files: out.heldout_4plus_files, all_4plus_files: out.all_4plus_files }, null, 1));
