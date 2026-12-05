import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../run";
import type { Deps, SpawnFn, SpawnResult } from "../lib/types";
import { DEMO_SHOP_RUN_USD, MARTIAN_RUN_USD } from "./t3";

// Everything here runs on fakes: a fixture engine, a fixture demo shop and a fake spawn. No paid call is made.
const TAG = "v1.25.0";
const NOW = () => new Date("2026-12-05T10:00:00Z");

let root: string;
let engineDir: string;
let demoShop: string;
let martianDir: string;
let dataDir: string;

const write = (path: string, text: string) => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
};

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "rerun-t3-"));
  engineDir = join(root, "engine");
  demoShop = join(root, "demo-shop");
  martianDir = join(root, "martian");
  dataDir = join(root, "data");
  write(join(engineDir, "bin/wachiman"), "#!/usr/bin/env bash\n");
  write(join(engineDir, "src/ranker/rule.ts"), "export const MINOR_THRESHOLD = 5.1;\nexport const sectionOfScore = (s, t = MINOR_THRESHOLD) => (s < t ? 'minor' : 'main');\n");
  write(join(engineDir, "src/ranker/eligible.ts"), "export const isRankerEligible = (f) => f.severity === 'consider';\n");
  write(join(engineDir, "src/ranker/prompt.ts"), "export const PROMPT_VERSION = 'nf1'; export const RANKER_MODEL = 'jev-1.14.0'; export const JEV_PRICES = {};\n");
  write(
    join(engineDir, "scripts/ranker-replay.ts"),
    `export const parseJsonl = (t) => t.split('\\n').filter(Boolean).map((l) => JSON.parse(l));
const el = (r) => r.severity === 'consider';
export const movedRows = (rows, t) => new Set(rows.filter((r) => el(r) && r.behaves + r.importance < t));
export const prStats = (rows, t) => {
  const moved = movedRows(rows, t);
  const g = (rs, hc = false) => [...rs].filter((r) => r.label === 'golden' && (!hc || r.hc)).length;
  return { moved: moved.size, eligible: rows.filter(el).length, goldens: g(rows), movedGoldens: g(moved), hcGoldens: g(rows, true), movedHcGoldens: g(moved, true) };
};
`,
  );
  // The demo shop's own matcher, as a fixture: same file, line within 3, medium or higher unless the scenario is a design one.
  write(join(demoShop, "scripts/report.ts"), "// fixture\n");
  write(
    join(demoShop, "scripts/scenario-lib.ts"),
    `export function matchFindings(key, findings) {
  const high = findings.filter((f) => f.severity === 'blocker' || f.severity === 'fix');
  const pool = key.kind === 'design' ? findings : high;
  const expected = key.expected.map((w) => ({ file: w.file, lines: w.lines, matched: pool.some((f) => f.path === w.file && f.line >= w.lines[0] - 3 && f.line <= w.lines[1] + 3) }));
  return { expected };
}
`,
  );
  write(join(martianDir, "scripts/run-weekly.sh"), "# fixture\n");
  for (const d of ["repos", "martian-upstream", "venv/bin"]) mkdirSync(join(root, ".cache/wachiman-martian", d), { recursive: true });
  write(join(root, ".cache/wachiman-martian/venv/bin/python"), "");
  write(join(martianDir, "worklist.tsv"), "repo\tgolden_url\tbranch_suffix\tbase\thead\tfork\ngrafana\thttps://x/pr/1\t1\tb\th\tf\nkeycloak\thttps://x/pr/2\t2\tb\th\tf\n");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
beforeEach(() => rmSync(dataDir, { recursive: true, force: true }));

// Secrets of the fixtures: none of these strings may reach a committed file.
const SECRET = { file: "packages/secret/pricing.ts", title: "Planted rounding bug title", body: "Secret finding body" };

const ranker = (b: number, i: number, section: "main" | "minor") => ({ name: "jev", behaves: b, importance: i, section });
const finding = (path: string, line: number, severity: string, r?: ReturnType<typeof ranker>) => ({ path, line, severity, topic: "bug", confidence: "high", title: SECRET.title, body: SECRET.body, ...(r ? { ranker: r } : {}) });

/** Per scenario: planted window, review findings and the cost the fake runner reports. */
const SCENARIOS: Record<string, { kind: string; cost: number; findings: ReturnType<typeof finding>[] }> = {
  "s-001": { kind: "defect", cost: 0.2, findings: [finding(SECRET.file, 11, "fix", ranker(3, 3, "main")), finding("other.ts", 5, "consider", ranker(1, 1, "minor"))] },
  "s-002": { kind: "design", cost: 0.5, findings: [finding(SECRET.file, 12, "consider", ranker(1, 1, "minor"))] },
  "s-003": { kind: "defect", cost: 0.1, findings: [] },
};

interface Harness {
  calls: string[][];
  spawn: SpawnFn;
  deps: Deps;
  out: string[];
  err: string[];
}

function harness(over: { martianCost?: number; platform?: string; failScenario?: string } = {}): Harness {
  const calls: string[][] = [];
  const out: string[] = [];
  const err: string[] = [];
  const spawn: SpawnFn = async (cmd, opts): Promise<SpawnResult> => {
    calls.push(cmd);
    const at = cmd.findIndex((c) => c.endsWith("report.ts"));
    if (at >= 0) {
      const mode = cmd[at + 1];
      const label = cmd.includes("--label") ? cmd[cmd.indexOf("--label") + 1]! : cmd[at + 2]!;
      const dir = join(opts.env.WACHIMAN_DATA_DIR!, "demo-shop", label!);
      if (mode === "run") {
        const id = cmd[cmd.length - 1]!;
        if (id === over.failScenario) return { code: 1, stdout: "", stderr: "wachiman local exited 1" };
        const s = SCENARIOS[id]!;
        write(join(dir, `${id}.json`), JSON.stringify({ format: "wachiman.review-result/2", engine: { version: "1.25.0" }, findings: s.findings, execution: { costUsdEstimate: s.cost } }));
      } else {
        const scenarios = Object.entries(SCENARIOS).map(([id, s]) => ({ id, kind: s.kind, expected: [{ file: SECRET.file, lines: [10, 12] }] }));
        write(join(dir, "summary.json"), JSON.stringify({ scenarios }));
      }
      return { code: 0, stdout: "", stderr: "" };
    }
    // Martian: run-weekly.sh <label> <model> <effort>
    const label = cmd[2]!;
    const run = join(martianDir, "runs", label);
    write(join(run, "metrics.json"), JSON.stringify({ product_cost: { total_usd: (over.martianCost ?? 40) * 0.4 }, judge_cost: { usd: (over.martianCost ?? 40) * 0.6 } }));
    const review = (n: string, repo: string, fs: ReturnType<typeof finding>[]) => write(join(run, "data/reviews", repo, `${n}.json`), JSON.stringify({ findings: fs, execution: { costUsdEstimate: 1 } }));
    review("1", "grafana", [
      { ...finding("a.ts", 1, "consider", ranker(1, 1, "minor")), title: "G1", body: "golden one" },
      { ...finding("a.ts", 2, "consider", ranker(3, 3, "main")), title: "F1", body: "false one" },
    ]);
    review("2", "keycloak", [{ ...finding("b.ts", 1, "blocker", undefined), title: "U1", body: "unscored one" }]);
    write(
      join(run, "data/evaluations/wachiman.json"),
      JSON.stringify({
        "https://x/pr/1": { wachiman: { true_positives: [{ matched_candidate: "G1\n\ngolden one", severity: "High", category: "bug" }], false_positives: [{ candidate: "F1\n\nfalse one" }], false_negatives: [] } },
        "https://x/pr/2": { wachiman: { true_positives: [], false_positives: [], false_negatives: [] } },
      }),
    );
    return { code: 0, stdout: "", stderr: "" };
  };
  const deps: Deps = {
    env: { HOME: root, TYPESAFE_API_KEY: "tk", WACHIMAN_DATA_DIR: dataDir, WACHIMAN_MARTIAN_DIR: martianDir, WACHIMAN_RERUN_CACHE: join(root, "cache"), ANTHROPIC_API_KEY: "must-not-pass" },
    engineDir,
    now: NOW,
    spawn,
    scenarioIds: () => Object.keys(SCENARIOS),
    platform: over.platform ?? "darwin",
    out: (l) => out.push(l),
    err: (l) => err.push(l),
  };
  return { calls, spawn, deps, out, err };
}

async function run(h: Harness, args: string[], name = "out") {
  const dir = join(root, name);
  const code = await main(["ranker", "--tier", "3", "--version", TAG, "--demo-shop", demoShop, "--out", dir, ...args], h.deps);
  const runDir = join(dir, "runs", `2026-12-05-${TAG}-t3`);
  const results = existsSync(join(runDir, "results.json")) ? JSON.parse(readFileSync(join(runDir, "results.json"), "utf8")) : undefined;
  const report = existsSync(join(runDir, "report.md")) ? readFileSync(join(runDir, "report.md"), "utf8") : "";
  return { code, dir, runDir, results, report };
}

const runsOf = (h: Harness) => h.calls.filter((c) => c[1]?.endsWith("report.ts") && c[2] === "run");

describe("the cap (AC7)", () => {
  test("refuses to start without --cap-usd: exit 2, nothing spawned, nothing written", async () => {
    const h = harness();
    const r = await run(h, [], "nocap");
    expect(r.code).toBe(2);
    expect(h.err.join("\n")).toContain("--cap-usd");
    expect(h.calls).toEqual([]);
    expect(existsSync(r.dir)).toBe(false);
  });

  test("refuses without TYPESAFE_API_KEY: the ranker is the point of the tier", async () => {
    const h = harness();
    delete h.deps.env!.TYPESAFE_API_KEY;
    const r = await run(h, ["--cap-usd", "5"], "nokey");
    expect(r.code).toBe(2);
    expect(h.err.join("\n")).toContain("TYPESAFE_API_KEY");
    expect(h.calls).toEqual([]);
  });

  test("stops after the run that reaches the cap, reports what ran, exits 1", async () => {
    const h = harness();
    // s-001 costs 0.2 (spent 0.2); 0.2 + estimate would pass 0.5; so s-002 never starts.
    const r = await run(h, ["--only", "demo-shop", "--cap-usd", "0.5"], "cap");
    expect(r.code).toBe(1);
    expect(runsOf(h)).toHaveLength(1);
    const demo = r.results.figures.sources["demo-shop"];
    expect(demo.status).toBe("capped");
    expect(demo.runs.map((x: any) => [x.id, x.status])).toEqual([
      ["s-001", "ran"],
      ["s-002", "not-run-cap"],
      ["s-003", "not-run-cap"],
    ]);
    expect(r.results.figures.spentUsd).toBeCloseTo(0.2, 6);
    expect(r.results.figures.stoppedAtCap).toBe(true);
    expect(DEMO_SHOP_RUN_USD).toBeGreaterThan(0.3);
  });

  test("a run that reaches the cap exactly stops the next one", async () => {
    const h = harness();
    SCENARIOS["s-001"]!.cost = 0.6;
    try {
      const r = await run(h, ["--only", "demo-shop", "--cap-usd", "0.6"], "capexact");
      expect(runsOf(h)).toHaveLength(1);
      expect(r.code).toBe(1);
    } finally {
      SCENARIOS["s-001"]!.cost = 0.2;
    }
  });
});

describe("the dry run (AC9)", () => {
  test("works without a cap, prints the plan with the estimate constants and their sources, spawns and writes nothing", async () => {
    const h = harness();
    const r = await run(h, ["--dry-run"], "dry");
    expect(r.code).toBe(0);
    const text = h.out.join("\n");
    expect(text).toContain("3 scenarios");
    expect(text).toContain(`$${DEMO_SHOP_RUN_USD.toFixed(2)} per scenario`);
    expect(text).toContain(`$${MARTIAN_RUN_USD.toFixed(2)} per run`);
    expect(text).toContain("summary.json");
    expect(text).toContain("metrics.json");
    expect(h.calls).toEqual([]);
    expect(existsSync(r.dir)).toBe(false);
    expect(existsSync(join(dataDir))).toBe(false);
  });

  test("--only narrows the plan and names a blocked runner instead of failing", async () => {
    const h = harness({ platform: "linux" });
    const r = await run(h, ["--dry-run"], "dryblock");
    expect(r.code).toBe(0);
    const text = h.out.join("\n");
    expect(text).toContain("martian: blocked");
    expect(text).toContain("macOS");
    const only = harness();
    await run(only, ["--dry-run", "--only", "martian"], "dryonly");
    expect(only.out.join("\n")).not.toContain("scenarios");
  });
});

describe("running the two runners", () => {
  test("pins the engine and turns the ranker on, without changing either project", async () => {
    const h = harness();
    await run(h, ["--cap-usd", "100"], "pins");
    const demoRun = runsOf(h)[0]!;
    const shim = demoRun[demoRun.indexOf("--wachiman") + 1]!;
    expect(shim).toContain(TAG);
    expect(shim).not.toMatch(/\s/);
    const shimText = readFileSync(shim, "utf8");
    expect(shimText).toContain(join(engineDir, "bin/wachiman"));
    expect(shimText).toContain("--ranker jev");
    expect(shimText).toContain("--result-version 2");
    const martian = h.calls.find((c) => c[1]?.endsWith("run-weekly.sh"))!;
    expect(martian[0]).toBe("zsh");
    expect(martian.slice(2)).toEqual([`2026-12-05-${TAG}-sonnet-5-5-high-jev`, "claude-sonnet-5-5", "high"]);
  });

  test("hands the martian runner the pinned engine, the ranker flags and a per-review budget, and strips ANTHROPIC_API_KEY", async () => {
    const seen: Record<string, string | undefined>[] = [];
    const h = harness();
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      seen.push({ cmd: cmd.join(" "), ...opts.env });
      return inner(cmd, opts);
    };
    await run(h, ["--only", "martian", "--cap-usd", "100"], "menv");
    const env = seen.find((e) => e.cmd!.includes("run-weekly.sh"))!;
    expect(env.WACHIMAN_DIR).toBe(engineDir);
    expect(env.WACHIMAN_ARGS).toBe("--result-version 2 --ranker jev");
    expect(env.EXTRA_ENV).toContain("WACHIMAN_BUDGET_USD=");
    expect(env.EXTRA_ENV).toContain("WACHIMAN_MODEL=");
    expect(env.PATH!.split(":")[0]).toContain(TAG);
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.TYPESAFE_API_KEY).toBe("tk");
  });

  test("reports planted bugs and goldens that landed in Probably minor, per source (AC7)", async () => {
    const h = harness();
    const r = await run(h, ["--cap-usd", "100"], "report");
    expect(r.code).toBe(0);
    const demo = r.results.figures.sources["demo-shop"];
    // s-001: the planted bug is found by a fix finding in main; s-002 (design): its only finding is minor.
    const byId = Object.fromEntries(demo.runs.map((x: any) => [x.id, x]));
    expect(byId["s-001"]).toMatchObject({ planted: 1, plantedFound: 1, plantedMinor: 0, status: "ran", findings: 2, minorFindings: 1 });
    expect(byId["s-002"]).toMatchObject({ planted: 1, plantedFound: 1, plantedMinor: 1, plantedHidden: 1 });
    expect(demo.totals).toMatchObject({ planted: 3, plantedMinor: 1, plantedHidden: 1 });
    const mar = r.results.figures.sources.martian;
    expect(mar).toMatchObject({ status: "ran", findings: 3, scored: 2, unscored: 1, goldens: 1, goldensMinor: 1, hcGoldens: 1, hcGoldensMinor: 1 });
    expect(mar.costUsd).toBeCloseTo(40, 6);
    const text = r.report;
    expect(text).toContain("Probably minor");
    expect(text).toContain("martian-tier3");
    expect(h.out.length).toBeLessThanOrEqual(20);
    expect(r.results.figures.spentUsd).toBeCloseTo(0.8 + 40, 6);
  });

  test("a runner that cannot run is reported with its reason and the other still runs", async () => {
    const h = harness({ platform: "linux" });
    const r = await run(h, ["--cap-usd", "100"], "blocked");
    expect(r.code).toBe(1);
    expect(r.results.figures.sources.martian.status).toBe("blocked");
    expect(r.results.figures.sources.martian.blocker).toContain("macOS");
    expect(r.results.figures.sources["demo-shop"].status).toBe("ran");
    expect(h.calls.some((c) => c[1]?.endsWith("run-weekly.sh"))).toBe(false);
    expect(runsOf(h)).toHaveLength(3);
  });

  test("a failed scenario run is recorded as failed and the next one still runs", async () => {
    const h = harness({ failScenario: "s-001" });
    const r = await run(h, ["--only", "demo-shop", "--cap-usd", "100"], "failed");
    expect(r.code).toBe(1);
    const runs = r.results.figures.sources["demo-shop"].runs;
    expect(runs.map((x: any) => x.status)).toEqual(["failed", "ran", "ran"]);
  });

  test("a non-zero exit is failed even when a stale result from an earlier run is on disk", async () => {
    const h = harness({ failScenario: "s-001" });
    write(join(dataDir, "demo-shop", `rerun-${TAG}-2026-12-05-jev`, "s-001.json"), JSON.stringify({ findings: [], execution: { costUsdEstimate: 7 } }));
    const r = await run(h, ["--only", "demo-shop", "--cap-usd", "100"], "stale");
    const runs = r.results.figures.sources["demo-shop"].runs;
    expect(runs.map((x: any) => x.status)).toEqual(["failed", "ran", "ran"]);
    expect(r.results.figures.spentUsd).toBeCloseTo(0.6, 6);
  });

  test("a stale martian metrics.json does not count when the run exits non-zero", async () => {
    const h = harness();
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      if (!cmd[1]?.endsWith("run-weekly.sh")) return inner(cmd, opts);
      return { code: 1, stdout: "", stderr: "boom" };
    };
    write(join(martianDir, "runs", `2026-12-05-${TAG}-sonnet-5-5-high-jev`, "metrics.json"), JSON.stringify({ product_cost: { total_usd: 9 }, judge_cost: { usd: 9 } }));
    const r = await run(h, ["--only", "martian", "--cap-usd", "100"], "stalemartian");
    expect(r.code).toBe(1);
    expect(r.results.figures.sources.martian.status).toBe("failed");
    expect(r.results.figures.spentUsd).toBe(0);
  });

  test("a run that writes its result and then exits non-zero is failed, and its spend still counts", async () => {
    const h = harness();
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      const res = await inner(cmd, opts);
      return cmd[1]?.endsWith("run-weekly.sh") || cmd.includes("s-001") ? { ...res, code: 1 } : res;
    };
    const r = await run(h, ["--cap-usd", "100"], "latefail");
    expect(r.code).toBe(1);
    const runs = r.results.figures.sources["demo-shop"].runs;
    expect(runs.map((x: any) => x.status)).toEqual(["failed", "ran", "ran"]);
    expect(runs[0].costUsd).toBeGreaterThan(0);
    expect(r.results.figures.sources.martian.status).toBe("failed");
    expect(r.results.figures.sources.martian.costUsd).toBe(40);
    expect(r.results.figures.spentUsd).toBeCloseTo(0.8 + 40, 6);
  });

  test("a malformed demo-shop result fails that scenario, counts its budget and the tier still writes its report", async () => {
    const h = harness();
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      const res = await inner(cmd, opts);
      if (cmd.includes("s-001")) write(join(dataDir, "demo-shop", `rerun-${TAG}-2026-12-05-jev`, "s-001.json"), "{not json");
      return res;
    };
    const r = await run(h, ["--only", "demo-shop", "--cap-usd", "100"], "badjson");
    const runs = r.results.figures.sources["demo-shop"].runs;
    expect(runs.map((x: any) => x.status)).toEqual(["failed", "ran", "ran"]);
    expect(runs[0].error).toContain("unreadable result");
    expect(runs[0].costUsd).toBeGreaterThan(0);
    expect(r.report).toContain("Probably minor");
  });

  test("malformed martian metrics fail the source, and the tier still writes its report", async () => {
    const h = harness();
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      const res = await inner(cmd, opts);
      if (cmd[1]?.endsWith("run-weekly.sh")) write(join(martianDir, "runs", cmd[2]!, "metrics.json"), "{ not json");
      return res;
    };
    const r = await run(h, ["--only", "martian", "--cap-usd", "100"], "badmetrics");
    expect(r.code).toBe(1);
    expect(r.results.figures.sources.martian.status).toBe("failed");
    expect(r.results.figures.sources.martian.error).toBeString();
    expect(r.report).toContain("failed");
  });

  test("malformed martian evaluations fail the source but keep the known spend", async () => {
    const h = harness({ martianCost: 40 });
    const inner = h.deps.spawn!;
    h.deps.spawn = async (cmd, opts) => {
      const res = await inner(cmd, opts);
      if (cmd[1]?.endsWith("run-weekly.sh")) write(join(martianDir, "runs", cmd[2]!, "data/evaluations/wachiman.json"), "[[");
      return res;
    };
    const r = await run(h, ["--only", "martian", "--cap-usd", "100"], "badeval");
    expect(r.code).toBe(1);
    expect(r.results.figures.sources.martian.status).toBe("failed");
    expect(r.results.figures.sources.martian.error).toBeString();
    expect(r.results.figures.sources.martian.costUsd).toBeCloseTo(40, 6);
    expect(r.results.figures.spentUsd).toBeCloseTo(40, 6);
  });

  test("the martian run is skipped when its estimate would pass the cap", async () => {
    const h = harness();
    const r = await run(h, ["--only", "martian", "--cap-usd", "10"], "martiancap");
    expect(r.code).toBe(1);
    expect(h.calls).toEqual([]);
    expect(r.results.figures.sources.martian.status).toBe("capped");
  });

  test("committed output holds ids, labels, scores and counts only (AC8)", async () => {
    const h = harness();
    const r = await run(h, ["--cap-usd", "100"], "ac8");
    const all = `${readFileSync(join(r.runDir, "results.json"), "utf8")}\n${r.report}\n${readFileSync(join(r.dir, "history.md"), "utf8")}`;
    for (const s of [SECRET.file, SECRET.title, SECRET.body, "golden one", "false one", "unscored one"]) expect(all).not.toContain(s);
    expect(all).not.toContain(root);
  });
});
