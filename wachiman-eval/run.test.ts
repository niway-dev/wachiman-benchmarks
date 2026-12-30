import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pick, readCases, readCompare, repoSlug, report, type SuiteCase } from "./run";

const here = import.meta.dir;
const rows = readCases(join(here, "cases.tsv"));
const suites = new Map<string, SuiteCase[]>(
  readdirSync(join(here, "suites")).map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(join(here, "suites", f), "utf8")).cases]),
);

test("the tiers keep their agreed sizes and are nested", () => {
  const size = (t: "lite" | "mid" | "full") => pick(rows, t).length;
  expect(size("lite")).toBeGreaterThanOrEqual(5);
  expect(size("lite")).toBeLessThanOrEqual(10);
  expect(size("mid")).toBeGreaterThanOrEqual(40);
  expect(size("mid")).toBeLessThanOrEqual(50);
  expect(size("full")).toBeGreaterThanOrEqual(100);
  const mid = new Set(pick(rows, "mid"));
  expect(pick(rows, "lite").every((r) => mid.has(r))).toBe(true);
  expect(new Set(rows.map((r) => r.case)).size).toBe(rows.length);
});

test("every public case has one suite entry with the same number of bugs, and no suite holds an extra case", () => {
  const open = rows.filter((r) => r.source !== "validation-bench");
  for (const r of open) {
    const c = suites.get(repoSlug(r.repo))?.find((x) => x.id === r.case);
    expect(c, r.case).toBeDefined();
    expect(c!.bugs?.length ?? 0, r.case).toBe(r.bugs);
    expect(c!.kind, r.case).toBe(r.group === "healthy" ? "healthy" : "bug");
    expect(c!.head).toMatch(/^[0-9a-f]{40}$/);
    expect(c!.base).toMatch(/^[0-9a-f]{40}$/);
  }
  expect([...suites.values()].flat().length).toBe(open.length);
});

test("no Validation Bench text is in this folder", () => {
  for (const r of rows.filter((x) => x.source === "validation-bench")) {
    expect(suites.get(repoSlug(r.repo))?.some((c) => c.id === r.case) ?? false, r.case).toBe(false);
  }
  const bug = readFileSync(join(here, "cases.tsv"), "utf8").trim().split("\n").filter((l) => l.split("\t")[2] === "validation-bench").map((l) => l.split("\t")[9]!);
  expect(bug.every((b) => /^vb-\d+( vb-\d+)*$/.test(b))).toBe(true);
  expect(existsSync(join(here, "vb-dirs.json"))).toBe(false);
});

const row = { tier: "lite", case: "x-1", source: "t3code", group: "natural", repo: "a/x", pr: "1", result_today: "bad", bugs: 2 } as const;
const compare = (arm: object) => ({
  splits: { dev: { arms: [{ cells: { complete: 1 }, unjudgedCells: 0, unjudgedBugs: 0, misses: [], noise: {}, cost: { meanCostUsd: 1, p50DurationMs: 60_000 }, ...arm }] } },
});

test("a bug counts as caught only when the case was reviewed and judged", () => {
  const miss = readCompare(row, ["b1", "b2"], compare({ misses: [{ caseId: "x-1", missedBugIds: ["b2"] }] }), 1);
  expect([miss.status, miss.caught, miss.missed]).toEqual(["measured", ["b1"], ["b2"]]);
  expect(readCompare(row, ["b1"], compare({ cells: { complete: 0 } }), 0).status).toBe("not_measured");
  expect(readCompare(row, ["b1"], compare({ unjudgedBugs: 1 }), 0).status).toBe("not_measured");
});

test("the report leaves cases that were not measured out of the counts and names them", () => {
  const ok = readCompare(row, ["b1", "b2"], compare({ misses: [{ caseId: "x-1", missedBugIds: ["b2"] }] }), 1);
  const gone = readCompare({ ...row, case: "x-2" }, ["b1"], compare({ cells: { complete: 0 } }), 0);
  const text = report("t", [ok, gone]);
  expect(text).toContain("| t3code | 1 of 2 | 1 of 2 (50%) | 0 |");
  expect(text).toContain("- `x-2`: the review did not finish");
});
