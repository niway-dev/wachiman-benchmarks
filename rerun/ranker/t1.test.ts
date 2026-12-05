import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../run";
import { locateEngine, resolveEngine } from "../lib/engine";
import type { Deps, Engine, ScoreStepLike } from "../lib/types";

const REPO = join(import.meta.dir, "../..");
const CACHE = join(process.env.HOME ?? "", ".cache/wachiman-rerun");
const TAG = "v1.25.0";

/** The environment `main` gets: the same `WACHIMAN_REPO` that decided whether the acceptance tests run. */
const BASE_ENV: Record<string, string | undefined> = { HOME: process.env.HOME, ...(process.env.WACHIMAN_REPO ? { WACHIMAN_REPO: process.env.WACHIMAN_REPO } : {}) };

let available = true;
try {
  locateEngine({ tag: TAG, env: process.env, cacheRoot: CACHE, benchmarksRoot: REPO });
} catch (e) {
  available = false;
  console.warn(`SKIPPED: the engine ${TAG} is not available (${(e as Error).message}); set WACHIMAN_REPO or --wachiman`);
}
// Without the engine tag the acceptance tests are skipped, with the reason printed above. CI sets
// RERUN_REQUIRE_ENGINE=1 so a missing engine fails the run instead of passing it by skipping.
const REQUIRED = process.env.RERUN_REQUIRE_ENGINE === "1";
const real = test.skipIf(!available);
if (!available && REQUIRED)
  test("the engine tag is available (RERUN_REQUIRE_ENGINE=1)", () => {
    throw new Error(`the engine ${TAG} is not available and RERUN_REQUIRE_ENGINE=1 forbids skipping the acceptance tests`);
  });

let tmp: string;
let engine: Engine;
beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "rerun-t1-"));
  if (available) engine = await resolveEngine({ tag: TAG, env: process.env, cacheRoot: CACHE, benchmarksRoot: REPO });
}, 120_000);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

interface Result {
  code: number;
  out: string[];
  err: string[];
  dir: string;
}

const NOW = () => new Date("2026-12-05T10:00:00Z");
async function run(args: string[], deps: Deps = {}, name = `out-${Math.random().toString(36).slice(2)}`, tag = TAG): Promise<Result> {
  const out: string[] = [];
  const err: string[] = [];
  const dir = join(tmp, name);
  const code = await main(["ranker", "--tier", "1", "--version", tag, "--out", dir, ...args], {
    env: { ...BASE_ENV },
    now: NOW,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    ...deps,
  });
  return { code, out, err, dir };
}

const results = (r: Result, tag = TAG) => JSON.parse(readFileSync(join(r.dir, "runs", `2026-12-05-${tag}-t1`, "results.json"), "utf8"));
const cell = (res: any, set: string, rule: string) => {
  const f = res.figures.sets.find((s: any) => s.name === set).rules[rule];
  return [f.moved, f.goldensHidden, f.hcHidden];
};

describe("tier 1 on the real engine tag", () => {
  real("exits 0, prints at most 20 lines, and writes the run files (AC1)", async () => {
    const r = await run([]);
    expect(r.code).toBe(0);
    expect(r.out.length).toBeGreaterThan(0);
    expect(r.out.length).toBeLessThanOrEqual(20);
    const runDir = join(r.dir, "runs", `2026-12-05-${TAG}-t1`);
    expect(existsSync(join(runDir, "report.md"))).toBe(true);
    const res = results(r);
    expect(res).toMatchObject({ suite: "ranker", tier: 1, tag: TAG, commit: engine.commit, date: "2026-12-05" });
    expect(res.inputs.map((i: any) => i.file).sort()).toEqual([
      "data/agent-orchestrator-second-set.jsonl",
      "data/martian-first.jsonl",
      "data/martian-heldout.jsonl",
      "data/sets.json",
      "data/wachiman-real.jsonl",
    ]);
    expect(res.inputs.every((i: any) => /^[0-9a-f]{64}$/.test(i.sha256))).toBe(true);
    const rows = readFileSync(join(r.dir, "history.md"), "utf8").split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(TAG);
  });

  real("reproduces the published figures (AC2)", async () => {
    const res = results(await run([]));
    expect(cell(res, "martian-heldout", "s<4.1")).toEqual([541, 68, 12]);
    expect(cell(res, "martian-heldout", "shipped")).toEqual([732, 110, 16]);
    // The shipped threshold is 5.1, so it is not repeated as a candidate row.
    expect(res.figures.rules.filter((r: string) => r.startsWith("s<") || r === "shipped")).toEqual(["shipped", "s<4.1"]);
    expect(cell(res, "martian-heldout", "imp<0.5")).toEqual([126, 20, 2]);
    expect(cell(res, "martian-heldout", "imp<1.0")).toEqual([169, 32, 6]);
    expect(cell(res, "martian-heldout", "imp<1.5")).toEqual([510, 72, 12]);
    expect(cell(res, "martian-heldout", "imp<2.0")).toEqual([611, 101, 16]);
    expect(cell(res, "martian-heldout", "imp<2.5")).toEqual([780, 135, 21]);
    const realRules = res.figures.sets.find((s: any) => s.name === "wachiman-real").rules.shipped;
    expect(realRules.eligible).toBe(170);
    expect(realRules.moved).toBe(152);
    expect(realRules.byLabel["real-bug"].moved).toBe(0);
    expect(Object.keys(realRules.byLabel)).toEqual(["real-bug", "real-minor", "style", "false", "unsure"]);
  });

  real("the summary is the same on a second run and holds no date (AC1)", async () => {
    const a = await run([], {}, "same");
    const b = await run([], {}, "same");
    expect(b.out).toEqual(a.out);
    expect(a.out.join("\n")).not.toMatch(/2026-/);
    expect(readdirSync(join(a.dir, "runs"))).toEqual([`2026-12-05-${TAG}-t1`]);
    expect(readFileSync(join(a.dir, "history.md"), "utf8").split("\n").filter((l) => l.startsWith("| 2026"))).toHaveLength(1);
  });

  real("makes no network call and needs no key (AC1)", async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error("network call attempted");
    }) as unknown as typeof fetch;
    try {
      const r = await run([], { env: { ...BASE_ENV } });
      expect(r.code).toBe(0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  real("the real set reports how many real-bug findings were eligible, and a set with no HC goldens prints n/a (finding 14)", async () => {
    const r = await run([]);
    const res = results(r);
    const bug = res.figures.sets.find((s: any) => s.name === "wachiman-real").rules.shipped.byLabel["real-bug"];
    expect(bug.total).toBeGreaterThan(0);
    expect(r.out.join("\n")).toContain(`real-bug ${bug.moved} (${bug.eligible} of ${bug.total} eligible)`);
    const second = res.figures.sets.find((s: any) => s.name === "agent-orchestrator-second-set");
    expect(second.hcGoldens).toBe(0);
    const row = r.out.find((l) => /^shipped/.test(l))!;
    expect(row).toMatch(/\/n\/a/);
    const report = readFileSync(join(r.dir, "runs", `2026-12-05-${TAG}-t1`, "report.md"), "utf8");
    expect(report).toContain("no High or Critical goldens (HC n/a)");
    expect(readFileSync(join(r.dir, "history.md"), "utf8")).toContain(`${bug.moved} real-bug (${bug.eligible} of ${bug.total} eligible)`);
  });

  real("--dry-run prints 0 planned calls and the estimated cost, and writes nothing (AC9)", async () => {
    const r = await run(["--dry-run"], {}, "dry");
    expect(r.code).toBe(0);
    expect(r.out.join("\n")).toMatch(/0 planned calls, estimated cost \$0\.0000/);
    expect(existsSync(r.dir)).toBe(false);
  });
});

/** A fixture engine: re-exports the real one but changes one constant, to show that tier 1 reads the tag's code. */
function fixtureEngine(name: string, over: { threshold?: number; prompt?: string }): string {
  const dir = join(tmp, name);
  for (const d of ["src/ranker", "scripts"]) mkdirSync(join(dir, d), { recursive: true });
  const from = (file: string) => `export * from "${join(engine.dir, file)}";\n`;
  writeFileSync(join(dir, "src/ranker/rule.ts"), from("src/ranker/rule.ts") + (over.threshold ? `export const MINOR_THRESHOLD = ${over.threshold};\n` : ""));
  writeFileSync(join(dir, "src/ranker/prompt.ts"), from("src/ranker/prompt.ts") + (over.prompt ? `export const PROMPT_VERSION = "${over.prompt}";\n` : ""));
  for (const f of ["src/ranker/eligible.ts", "src/ranker/state.ts", "scripts/ranker-replay.ts", "scripts/ranker-agreement.ts"])
    writeFileSync(join(dir, f), from(f));
  return dir;
}

describe("tier 1 takes the rule from the engine (AC3)", () => {
  real("a fixture engine with another MINOR_THRESHOLD changes the shipped rule and nothing else", async () => {
    const dir = fixtureEngine("fx-threshold", { threshold: 4.1 });
    const r = await run([], { engineDir: dir }, "fx-t", "v1.99.0");
    expect(r.code).toBe(0);
    const res = results(r, "v1.99.0");
    expect(res.figures.shippedThreshold).toBe(4.1);
    expect(cell(res, "martian-heldout", "shipped")).toEqual([541, 68, 12]);
    expect(cell(res, "martian-heldout", "s<5.1")).toEqual([732, 110, 16]);
    expect(res.figures.rules).not.toContain("s<4.1");
    expect(r.out.join("\n")).toContain("shipped s<4.1");
    expect(res.commit).toBe("fixture");
  });
});

describe("stale scores and re-scoring (AC4)", () => {
  const states = (n: number) =>
    readFileSync(join(import.meta.dir, "data/wachiman-real.jsonl"), "utf8")
      .split("\n")
      .filter(Boolean)
      .slice(0, n)
      .map((l) => JSON.parse(l))
      .map((r) => ({ run: r.run, pr: r.pr, id: r.id, severity: r.severity, path: r.path, line: r.line, title: `title ${r.id}`, body: `body ${r.id}`, code: null }));

  const fake = () => {
    const seen = { calls: 0 };
    const score = async (batch: string[]): Promise<ScoreStepLike> => {
      seen.calls += batch.length;
      return {
        calls: batch.length,
        errors: [],
        inputTokens: batch.length * 1_000,
        usd: 0,
        unscored: 0,
        costEstimated: false,
        scores: batch.map(() => ({ behaves: 1, importance: 1 })),
      };
    };
    return { seen, score };
  };

  real("a tag with another prompt version stops with exit 1 and says the scores are stale", async () => {
    const dir = fixtureEngine("fx-stale", { prompt: "nf2" });
    const r = await run([], { engineDir: dir }, "stale", "v1.99.0");
    expect(r.code).toBe(1);
    expect(r.err.join("\n")).toContain("scores are stale: frozen nf1/jev-1.14.0, tag nf2/jev-1.14.0; rerun with --rescore");
    expect(existsSync(r.dir)).toBe(false);
  });

  real("--rescore replays with the fresh scores, and a second run makes 0 calls", async () => {
    const dir = fixtureEngine("fx-rescore", { prompt: "nf2" });
    const file = join(tmp, "states.json");
    writeFileSync(file, JSON.stringify(states(40)));
    const { seen, score } = fake();
    const env = { ...BASE_ENV, TYPESAFE_API_KEY: "test-key", WACHIMAN_RERUN_CACHE: join(tmp, "cache-rescore") };
    const args = ["--rescore", "--states", file, "--cap-usd", "1"];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error("network call attempted");
    }) as unknown as typeof fetch;
    try {
      const first = await run(args, { engineDir: dir, env, score }, "rescore", "v1.99.0");
      expect(first.code).toBe(0);
      expect(seen.calls).toBe(40);
      const res = results(first, "v1.99.0");
      expect(first.out[0]).toContain("40 of 40 findings re-scored");
      expect(readFileSync(join(first.dir, "history.md"), "utf8")).toContain("re-scored (40 of 40 findings re-scored)");
      expect(res.figures.scores).toMatchObject({ source: "rescored", promptVersion: "nf2", rescore: { exported: 40, scored: 40, calls: 40 } });
      const shipped = res.figures.sets.find((s: any) => s.name === "wachiman-real").rules.shipped;
      expect(shipped.moved).toBe(shipped.eligible);
      const heldout = res.figures.sets.find((s: any) => s.name === "martian-heldout");
      expect(heldout).toMatchObject({ findings: 0, rescored: false });
      expect(res.figures.sets.find((s: any) => s.name === "wachiman-real").rescored).toBe(true);
      // A set the re-score did not touch is "n/a", never a row of zeros that reads as a result.
      const text = first.out.join("\n");
      expect(text).toContain("n/a (not rescored)");
      expect(text).not.toMatch(/martian-heldout.*\b0\/0\/0/);
      expect(readFileSync(join(first.dir, "runs/2026-12-05-v1.99.0-t1/report.md"), "utf8")).toContain("Not rescored");
      expect(readFileSync(join(first.dir, "history.md"), "utf8")).toContain("martian-heldout not rescored");
      expect(res.inputs.some((i: any) => i.file === "states/states.json")).toBe(true);
      expect(JSON.stringify(res)).not.toContain("test-key");
      expect(first.out.concat(first.err).join("\n")).not.toContain("test-key");
      expect(existsSync(join(tmp, "cache-rescore/jev/jev-1.14.0-nf2.json"))).toBe(true);

      const second = await run(args, { engineDir: dir, env, score }, "rescore2", "v1.99.0");
      expect(second.code).toBe(0);
      expect(seen.calls).toBe(40);
      expect(results(second, "v1.99.0").figures.scores.rescore.calls).toBe(0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  real("a save re-reads the shared Jev cache and keeps the scores another re-score wrote meanwhile (finding 6)", async () => {
    const dir = fixtureEngine("fx-merge", { prompt: "nf2" });
    const file = join(tmp, "states-merge.json");
    writeFileSync(file, JSON.stringify(states(5)));
    const cacheRoot = join(tmp, "cache-merge");
    const env = { ...BASE_ENV, TYPESAFE_API_KEY: "k", WACHIMAN_RERUN_CACHE: cacheRoot };
    const path = join(cacheRoot, "jev/jev-1.14.0-nf2.json");
    const { score } = fake();
    // While this run waits on Jev, "another process" writes its own paid score into the same file.
    const concurrent = async (batch: string[]) => {
      const onDisk = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { inputTokens: 0, calls: 0, failedCalls: 0, scores: {} };
      onDisk.scores["from-the-other-run"] = { behaves: 2, importance: 2 };
      onDisk.calls += 7;
      onDisk.inputTokens += 700;
      writeFileSync(path, JSON.stringify(onDisk));
      return score(batch);
    };
    const r = await run(["--rescore", "--states", file, "--cap-usd", "1"], { engineDir: dir, env, score: concurrent }, "merge", "v1.99.0");
    expect(r.code).toBe(0);
    const saved = JSON.parse(readFileSync(path, "utf8"));
    expect(saved.scores["from-the-other-run"]).toEqual({ behaves: 2, importance: 2 });
    expect(Object.keys(saved.scores).length).toBe(6);
    // The other writer's counters are kept and this run's own are added once: 7 + 5 calls, 700 + 5000 tokens.
    expect(saved.calls).toBe(12);
    expect(saved.inputTokens).toBe(5_700);
    expect(results(r, "v1.99.0").figures.scores.rescore).toMatchObject({ calls: 5, inputTokens: 5_000 });
  });

  real("--rescore refuses without a key, a cap or a states file, with exit 2", async () => {
    const dir = fixtureEngine("fx-refuse", { prompt: "nf2" });
    const file = join(tmp, "states-refuse.json");
    writeFileSync(file, JSON.stringify(states(3)));
    const env = { ...BASE_ENV, WACHIMAN_RERUN_CACHE: join(tmp, "cache-refuse") };
    const key = { ...env, TYPESAFE_API_KEY: "k" };
    expect((await run(["--rescore", "--states", file, "--cap-usd", "1"], { engineDir: dir, env }, "r1", "v1.99.0")).code).toBe(2);
    const noCap = await run(["--rescore", "--states", file], { engineDir: dir, env: key }, "r2", "v1.99.0");
    expect(noCap.code).toBe(2);
    expect(noCap.err.join("\n")).toContain("--cap-usd");
    const noStates = await run(["--rescore", "--cap-usd", "1"], { engineDir: dir, env: key }, "r3", "v1.99.0");
    expect(noStates.code).toBe(2);
    expect(noStates.err.join("\n")).toContain("--states");
    for (const n of ["r1", "r2", "r3"]) expect(existsSync(join(tmp, n))).toBe(false);
  });

  real("--rescore checks its arguments before the engine is extracted or installed", async () => {
    const file = join(tmp, "states-early.json");
    writeFileSync(file, JSON.stringify(states(2)));
    const cache = join(tmp, "cache-early");
    const env = { ...BASE_ENV, WACHIMAN_RERUN_CACHE: cache };
    for (const args of [["--rescore", "--states", file], ["--rescore", "--cap-usd", "1"], ["--rescore", "--states", file, "--cap-usd", "1"]]) {
      const r = await run(args, { env }, "early", TAG);
      expect(r.code).toBe(2);
    }
    expect(existsSync(join(cache, "engine"))).toBe(false);
  });

  real("--states must be an array of findings; the first bad entry is named, with exit 2", async () => {
    const dir = fixtureEngine("fx-badstates", { prompt: "nf2" });
    const env = { ...BASE_ENV, TYPESAFE_API_KEY: "k", WACHIMAN_RERUN_CACHE: join(tmp, "cache-badstates") };
    const bad = join(tmp, "states-bad.json");
    const good = states(2);
    const cases: [unknown, RegExp][] = [
      [{ not: "an array" }, /expected a JSON array/],
      [[good[0], { ...good[1], title: undefined }], /entry 1 .*missing: title/],
      [[good[0], "text"], /entry 1 /],
    ];
    for (const [value, message] of cases) {
      writeFileSync(bad, JSON.stringify(value));
      const r = await run(["--rescore", "--states", bad, "--cap-usd", "1"], { engineDir: dir, env }, "bad", "v1.99.0");
      expect(r.code).toBe(2);
      expect(r.err.join("\n")).toMatch(message);
    }
    writeFileSync(bad, "not json");
    expect((await run(["--rescore", "--states", bad, "--cap-usd", "1"], { engineDir: dir, env }, "bad", "v1.99.0")).code).toBe(2);
  });

  real("--dry-run with --rescore plans one call per uncached state and makes none", async () => {
    const dir = fixtureEngine("fx-dry", { prompt: "nf2" });
    const file = join(tmp, "states-dry.json");
    writeFileSync(file, JSON.stringify(states(10)));
    const { seen, score } = fake();
    const env = { ...BASE_ENV, WACHIMAN_RERUN_CACHE: join(tmp, "cache-dry") };
    const r = await run(["--dry-run", "--rescore", "--states", file], { engineDir: dir, env, score }, "dry2", "v1.99.0");
    expect(r.code).toBe(0);
    // The fixture's prompt.ts re-exports the real one, so the price is not readable by regex here: the cost is unknown.
    expect(r.out.join("\n")).toMatch(/10 planned calls, cost unknown \(price not found in src\/ranker\/prompt\.ts\) \(estimate before the engine is read/);
    expect(seen.calls).toBe(0);
    expect(existsSync(r.dir)).toBe(false);
    expect(existsSync(join(tmp, "cache-dry"))).toBe(false);
  });
});
