import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../run";
import type { Deps } from "../lib/types";
import { type LabelRow, type Model, parseAnswer } from "./t2-labels";
import { ESTIMATE_USD, sampleOf } from "./t2";
import type { T2Finding } from "./t2-parse";

const FIXTURES = join(import.meta.dir, "fixtures");
const TAG = "v1.25.0";
const NOW = () => new Date("2026-12-05T10:00:00Z");

let tmp: string;
let engineDir: string;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "rerun-t2-"));
  // A fixture engine: tier 2 needs only the tag check, which looks for the ranker's rule file.
  engineDir = join(tmp, "engine");
  mkdirSync(join(engineDir, "src/ranker"), { recursive: true });
  mkdirSync(join(engineDir, "scripts"), { recursive: true });
  writeFileSync(join(engineDir, "src/ranker/rule.ts"), "export const MINOR_THRESHOLD = 5.1;\n");
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

interface Call {
  model: Model;
  prompt: string;
}

/** A model that labels from the prompt: a TEMPORARY-note finding is a real bug for Haiku and style for Sonnet; the rest are real-minor. */
function fakeModel(calls: Call[], usd = 0.03, fail = false): NonNullable<Deps["claude"]> {
  return async (model, prompt) => {
    calls.push({ model, prompt });
    if (fail) return { text: "I cannot do that.", usd };
    const items = [...prompt.matchAll(/### Finding (\d+)\nWhere: [^\n]*\nTitle: ([^\n]*)/g)];
    const answer = items.map((m) => ({
      n: Number(m[1]),
      label: /TEMPORARY note on the branch pin/.test(m[2]!) ? (model === "haiku" ? "real-bug" : "style") : "real-minor",
      reason: `${model} reason`,
    }));
    return { text: `Here you go:\n${JSON.stringify(answer)}`, usd };
  };
}

interface Result {
  code: number;
  out: string[];
  err: string[];
  dir: string;
}
async function run(args: string[], deps: Deps = {}, dir = join(tmp, `out-${Math.random().toString(36).slice(2)}`)): Promise<Result> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(["ranker", "--tier", "2", "--version", TAG, "--fixtures", FIXTURES, "--out", dir, ...args], {
    env: { HOME: process.env.HOME },
    now: NOW,
    engineDir,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    ...deps,
  });
  return { code, out, err, dir };
}
const rows = (r: Result): LabelRow[] =>
  existsSync(join(r.dir, "labels.jsonl")) ? readFileSync(join(r.dir, "labels.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const results = (r: Result) => JSON.parse(readFileSync(join(r.dir, "runs", `2026-12-05-${TAG}-t2`, "results.json"), "utf8"));

describe("tier 2 offline from fixtures with a fake model", () => {
  test("labels every finding once and a seeded sample twice, and caches them (AC5)", async () => {
    const calls: Call[] = [];
    const r = await run(["--cap-usd", "1"], { claude: fakeModel(calls) });
    expect(r.code).toBe(0);
    // 14 distinct findings (11 on PR 388, 3 on PR 380): 2 Haiku batches; the 10% sample is 2 findings: 1 Sonnet batch.
    expect(calls.map((c) => c.model)).toEqual(["haiku", "haiku", "sonnet"]);
    const saved = rows(r);
    expect(saved.filter((x) => x.model === "haiku")).toHaveLength(14);
    expect(saved.filter((x) => x.model === "sonnet")).toHaveLength(2);
    expect(saved[0]).toMatchObject({ repo: "niway-dev/wachiman" });
    expect(Object.keys(saved[0]!).sort()).toEqual(["key", "label", "line", "model", "path", "pr", "reason", "repo", "section"]);
    expect(saved.every((x) => /^[0-9a-f]{64}$/.test(x.key))).toBe(true);
    expect(saved.filter((x) => x.model === "haiku" && x.section === "minor")).toHaveLength(5);
    const order = saved.map((x) => [x.pr, x.key, x.model] as const);
    expect(order).toEqual([...order].sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || (a[2] < b[2] ? -1 : 1)));
  });

  test("the prompt carries the finding and says when the code could not be read", async () => {
    const calls: Call[] = [];
    await run(["--cap-usd", "1", "--pr-list", "380"], { claude: fakeModel(calls) });
    expect(calls[0]!.prompt).toContain("Where: src/inline-finding.test.ts:62");
    expect(calls[0]!.prompt).toContain("Title: Rewritten expectation for the Must gloss");
    expect(calls[0]!.prompt).toContain("not available");
    // The reader is not told which section the reviewer put the finding in.
    expect(calls[0]!.prompt).not.toContain("Probably minor");
  });

  test("a second run on the same pull requests makes 0 model calls and changes nothing (AC5)", async () => {
    const dir = join(tmp, "second");
    const first = await run(["--cap-usd", "1"], { claude: fakeModel([]) }, dir);
    const before = readFileSync(join(dir, "labels.jsonl"), "utf8");
    const calls: Call[] = [];
    const second = await run([], { claude: fakeModel(calls) }, dir);
    expect(second.code).toBe(0);
    expect(calls).toHaveLength(0);
    expect(readFileSync(join(dir, "labels.jsonl"), "utf8")).toBe(before);
    expect(second.out).toEqual(first.out);
    expect(second.err.join("\n")).toContain("0 model calls");
  });

  test("a paid run refuses without --cap-usd, with exit 2 and no call (AC9)", async () => {
    const calls: Call[] = [];
    const r = await run([], { claude: fakeModel(calls) });
    expect(r.code).toBe(2);
    expect(r.err.join("\n")).toContain("--cap-usd");
    expect(calls).toHaveLength(0);
    expect(existsSync(r.dir)).toBe(false);
  });

  test("it stops before a batch that could pass the cap, keeps what it labelled, and a rerun finishes the rest", async () => {
    const dir = join(tmp, "cap");
    const calls: Call[] = [];
    const r = await run(["--cap-usd", "0.05"], { claude: fakeModel(calls) }, dir);
    expect(r.code).toBe(1);
    expect(r.err.join("\n")).toContain("stopped at the cap");
    expect(calls).toHaveLength(1);
    expect(rows(r)).toHaveLength(10);
    expect(existsSync(join(dir, "runs"))).toBe(false);
    const rest: Call[] = [];
    const done = await run(["--cap-usd", "1"], { claude: fakeModel(rest) }, dir);
    expect(done.code).toBe(0);
    expect(rest.map((c) => c.model)).toEqual(["haiku", "sonnet"]);
  });

  test("--dry-run plans the calls and the cost, calls nothing and writes nothing (AC9)", async () => {
    const calls: Call[] = [];
    const r = await run(["--dry-run"], { claude: fakeModel(calls) });
    expect(r.code).toBe(0);
    const text = r.out.join("\n");
    expect(text).toMatch(/3 planned calls, estimated cost \$/);
    expect(text).toContain(`${(2 * ESTIMATE_USD.haiku + ESTIMATE_USD.sonnet).toFixed(4)}`);
    expect(text).toContain("14 distinct findings, 14 not labelled: 2 Haiku calls");
    expect(text).toContain("read-only gh GETs");
    expect(calls).toHaveLength(0);
    expect(existsSync(r.dir)).toBe(false);
  });

  test("--dry-run after a full run plans only what is uncached: 0 calls", async () => {
    const dir = join(tmp, "dry-cached");
    await run(["--cap-usd", "1"], { claude: fakeModel([]) }, dir);
    const r = await run(["--dry-run"], {}, dir);
    expect(r.out.join("\n")).toMatch(/0 planned calls, estimated cost \$0\.0000/);
  });

  test("the report: counts per section, hidden real bugs, Sonnet disagreement, engine versions, reviews with and without the section (AC6)", async () => {
    const r = await run(["--cap-usd", "1"], { claude: fakeModel([]) });
    expect(r.out.length).toBeLessThanOrEqual(20);
    const f = results(r).figures;
    expect(f.reviews).toEqual({ total: 5, withSection: 2, withoutSection: 3 });
    expect(f.sections.main).toMatchObject({ total: 9 });
    expect(f.sections.minor.total).toBe(5);
    // Haiku called the two "TEMPORARY note on the branch pin" findings real-bug; one is in Probably minor (review 6198667634).
    expect(f.sections.minor.labels).toEqual({ "real-bug": 1, "real-minor": 4, style: 0, false: 0, unsure: 0, unlabelled: 0 });
    expect(f.sections.main.labels["real-bug"]).toBe(0);
    expect(f.hiddenRealBugs).toEqual([{ pr: 388, path: ".github/workflows/wachiman-review.yml", line: 19 }]);
    expect(Object.keys(f.engines).sort()).toEqual(["1.24.0 (state)", "v1"]);
    expect(f.engines).toEqual({ "1.24.0 (state)": 3, v1: 2 });
    expect(f.sonnet.sampled).toBe(2);
    expect(f.sonnet.compared).toBe(2);
    expect(f.sonnet.disagreements + 0).toBe(f.sonnet.cases.length);
    const text = r.out.join("\n");
    expect(text).toContain("2 with a Probably minor section, 3 without");
    expect(text).toContain("real bugs hidden under Probably minor: 1");
    expect(text).toContain("#388 .github/workflows/wachiman-review.yml:19");
    expect(text).toMatch(/Sonnet re-read \(seed 1\): 2 sampled, 2 compared, \d disagree/);
    const history = readFileSync(join(r.dir, "history.md"), "utf8");
    expect(history).toContain("| 2026-12-05 | v1.25.0 |");
    expect(readFileSync(join(r.dir, "runs", `2026-12-05-${TAG}-t2`, "report.md"), "utf8")).toContain("## Real bugs hidden under Probably minor");
  });

  test("--prs takes the highest-numbered pull requests; --pr-list takes exactly those", async () => {
    const one = await run(["--cap-usd", "1", "--prs", "1"], { claude: fakeModel([]) });
    expect(results(one).figures.prs).toEqual([388]);
    const listed = await run(["--cap-usd", "1", "--pr-list", "380"], { claude: fakeModel([]) });
    expect(results(listed).figures.prs).toEqual([380]);
    expect(results(listed).figures.reviews.withSection).toBe(0);
  });

  test("a window with no findings and no labels file still writes a report with zero counts", async () => {
    // The pull request 380 fixture with every comment and review removed: nothing to label.
    const empty = join(tmp, "fixtures-empty");
    cpSync(join(FIXTURES, "pr-380"), join(empty, "pr-380"), { recursive: true });
    for (const f of ["issue-comments", "review-comments", "reviews"]) writeFileSync(join(empty, "pr-380", `${f}.json`), "[]\n");
    const calls: Call[] = [];
    const r = await run(["--cap-usd", "1", "--pr-list", "380", "--fixtures", empty], { claude: fakeModel(calls) });
    expect(r.err.join("\n")).not.toContain("ENOENT");
    expect(r.code).toBe(0);
    expect(calls).toHaveLength(0);
    expect(existsSync(join(r.dir, "labels.jsonl"))).toBe(false);
    const res = results(r);
    expect(res.figures.sections.main.total).toBe(0);
    expect(res.figures.sonnet.sampled).toBe(0);
    expect(res.inputs).toEqual([]);
    expect(existsSync(join(r.dir, "runs", `2026-12-05-${TAG}-t2`, "report.md"))).toBe(true);
  });

  test("a pull request without a fixture, and --prs with --pr-list, are refused with exit 2", async () => {
    expect((await run(["--cap-usd", "1", "--pr-list", "999"], { claude: fakeModel([]) })).code).toBe(2);
    expect((await run(["--prs", "2", "--pr-list", "380"])).code).toBe(2);
    expect((await run(["--prs", "0"])).code).toBe(2);
  });

  test("an answer with no valid label stops the run and caches nothing for that batch", async () => {
    const r = await run(["--cap-usd", "1"], { claude: fakeModel([], 0.03, true) });
    expect(r.code).toBe(1);
    expect(r.err.join("\n")).toContain("no valid label");
    expect(rows(r)).toHaveLength(0);
  });

  test("a different seed can change which findings the second reader re-labels", async () => {
    const a = await run(["--cap-usd", "1", "--seed", "1"], { claude: fakeModel([]) });
    const b = await run(["--cap-usd", "1", "--seed", "7"], { claude: fakeModel([]) });
    const keys = (r: Result) => rows(r).filter((x) => x.model === "sonnet").map((x) => x.key);
    expect(keys(a)).toHaveLength(2);
    expect(keys(b)).toHaveLength(2);
    expect(results(b).figures.seed).toBe(7);
  });
});

describe("parseAnswer", () => {
  test("reads the array out of surrounding text and drops invalid entries", () => {
    const m = parseAnswer('Sure.\n[{"n":1,"label":"style","reason":"a\\nb"},{"n":2,"label":"great","reason":"x"},{"label":"false"},{"n":4,"label":"unsure"}]\nDone');
    expect([...m.entries()]).toEqual([[1, { label: "style", reason: "a b" }], [4, { label: "unsure", reason: "" }]]);
    expect(parseAnswer("no json").size).toBe(0);
    expect(parseAnswer("[not json]").size).toBe(0);
  });
});

describe("the Sonnet sample", () => {
  const finding = (i: number): T2Finding => ({ pr: 1 + (i % 7), reviewId: 1, commit: "c", section: "main", path: "a.ts", line: i, title: `t${i}`, body: "", key: `key-${i}` });
  const pool = Array.from({ length: 100 }, (_, i) => finding(i));

  test("is 10% rounded up, the same for the same seed, and different for another seed", () => {
    const a = sampleOf(pool, 1);
    expect(a).toHaveLength(10);
    expect(sampleOf(pool, 1).map((f) => f.key)).toEqual(a.map((f) => f.key));
    expect(sampleOf(pool, 2).map((f) => f.key)).not.toEqual(a.map((f) => f.key));
    expect(sampleOf(pool.slice(0, 11), 1)).toHaveLength(2);
    expect(sampleOf([], 1)).toEqual([]);
  });

  test("a finding joining the window displaces at most one sampled finding, so cached Sonnet labels stay valid", () => {
    const before = new Set(sampleOf(pool, 1).map((f) => f.key));
    const after = new Set(sampleOf([...pool, finding(100)], 1).map((f) => f.key));
    expect([...before].filter((k) => !after.has(k)).length).toBeLessThanOrEqual(1);
  });
});
