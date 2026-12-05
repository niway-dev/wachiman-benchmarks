import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const trackedAndNew = (): string[] => {
  const p = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard", "rerun"]);
  return p.stdout.toString().split("\n").filter(Boolean);
};

/** AC3: the rule is the engine's. Nothing under rerun/ may define ranking, threshold or eligibility code. */
describe("no rule code under rerun/ (AC3)", () => {
  const sources = trackedAndNew().filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  test("there are sources to scan", () => {
    expect(sources).toContain("rerun/ranker/t1.ts");
  });

  const DEFINITIONS = [
    /\b(function|const|let|var)\s+(averageRanks|rankFindings|sectionOfScore|isRankerEligible|confidenceValue)\b/,
    /\bMINOR_THRESHOLD\s*=/,
    /\b(averageRanks|rankFindings|isRankerEligible|movedRows|prStats)\s*[=:]\s*(\(|function|async|\w+\s*=>)/,
    // A method or object-property shorthand: `name(args) {` or `name(args): Type {`, which defines and does not call.
    /\b(averageRanks|rankFindings|isRankerEligible|movedRows|prStats|sectionOfScore)\s*\([^)]*\)\s*(:\s*[^={;]+)?\{/,
  ];

  test("the patterns catch definitions in every form and let calls through", () => {
    const hits = (line: string) => DEFINITIONS.some((d) => d.test(line));
    for (const line of [
      "  averageRanks(xs) {",
      "  rankFindings(rows: Row[]): Ranked[] {",
      "const o = { movedRows(rows, t) { return rows; } };",
      "  prStats: (rows, t) => ({}),",
      "  movedRows: function (rows) {",
      "  prStats: rows => rows,",
      "function rankFindings(rows) {",
    ])
      expect(hits(line)).toBe(true);
    for (const line of ["const s = m.replay.prStats(rows, t);", "if (rankFindings(rows)) {", "  movedRows(rows, t).forEach((r) => {", "  movedRows(rows: Row[], threshold: number): Set<Row>;"])
      expect(hits(line)).toBe(false);
  });

  test.each(DEFINITIONS.map((d) => d.source))("no file matches %s", (source) => {
    const re = new RegExp(source);
    const hits = sources.filter((f) => readFileSync(join(ROOT, f), "utf8").split("\n").some((l) => re.test(l)));
    expect(hits).toEqual([]);
  });
});
