/**
 * Ranker, tier 3: full reviews through the two projects' own runners, with the engine pinned to the tag and the
 * ranker on. The demo shop's `scripts/report.ts` runs one scenario at a time; Martian's `scripts/run-weekly.sh` runs
 * its 50-PR worklist once. Neither runner is changed: the engine, the ranker and the budgets reach them through a
 * shim on PATH, the `--wachiman` flag and environment variables. Each run keeps its outputs where its project expects
 * them; this tier reads them, counts, and writes only the summary and links.
 *
 * Counting reuses the sources of truth: the demo shop's own `matchFindings` decides what a planted bug is, and the
 * Martian rows go through tier 1's replay (`replaySet`, which imports `movedRows` and `prStats` from the tag).
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { siblingDir } from "../lib/engine";
import {
  type Engine,
  ExitError,
  type Env,
  type Plan,
  type SpawnFn,
  type SpawnResult,
  type TierContext,
  type TierResult,
} from "../lib/types";
import { RULES, type Row, fmt, modules, replaySet, triple } from "./t1";

const REPO_ROOT = join(import.meta.dir, "../..");

/**
 * Estimated cost of one demo-shop scenario run, in API-equivalent USD. Source: the largest `scenarios[].costUsd`
 * ($0.332, Haiku 5.5 high, v1.24.0) over the four labels `jev2-haiku-high-00` to `-03` in
 * `~/Documents/Workspace/Personal/wachiman-data/demo-shop/<label>/summary.json`, rounded up. A larger default model
 * costs more; the real cost, read after each run, is what counts against the cap.
 */
export const DEMO_SHOP_RUN_USD = 0.35;
/**
 * Estimated cost of one Martian run of the 50-PR worklist: reviews $16.54 (`product_cost.total_usd` of
 * `martian/runs/2026-11-26-v1.22.0-sonnet-5-5-high/metrics.json`) plus judging $31.26 (`judge_cost.usd` of
 * `martian/runs/2026-11-12-v1.9.0-sonnet-5-5-high-r3/metrics.json`; the 2026-11-26 judge figure, $107.96, carried
 * connector tool definitions that were removed since, see `martian/history.md`).
 */
export const MARTIAN_RUN_USD = 47.8;
const MARTIAN_MODEL = "claude-sonnet-5-5";
const MARTIAN_EFFORT = "high";
const MARTIAN_LABEL_SUFFIX = "sonnet-5-5-high-jev";
/** The project's own per-review budget (`AGENT_REVIEW_BUDGET_USD=10` in run-weekly.sh); that name is no longer read by the engine. */
const MARTIAN_REVIEW_BUDGET_USD = 10;
/** The engine's default review budget (`budget_usd`), the most one demo-shop scenario may spend. */
const DEMO_SHOP_BUDGET_USD = 3;
const RANKER_ARGS = "--result-version 2 --ranker jev";
const SOURCES = ["demo-shop", "martian"] as const;
type Source = (typeof SOURCES)[number];

// ---- helpers ----

const tilde = (path: string, env: Env) => {
  const home = env.HOME ?? homedir();
  return home && path.startsWith(home) ? `~${path.slice(home.length)}` : path;
};

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

export const spawnProcess: SpawnFn = async (cmd, opts) => {
  const p = Bun.spawn(cmd, { cwd: opts.cwd, env: opts.env as Record<string, string>, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { code, stdout, stderr } satisfies SpawnResult;
};

function selected(ctx: TierContext): Source[] {
  const only = ctx.flags.only;
  if (only === undefined) return [...SOURCES];
  if (!(SOURCES as readonly string[]).includes(only)) throw new ExitError(2, `--only must be demo-shop or martian, got "${only}"`);
  return [only as Source];
}

const demoShopDir = (ctx: TierContext) => ctx.flags.demoShop ?? siblingDir(REPO_ROOT, "wachiman-demo-shop");
const martianDir = (ctx: TierContext) => ctx.env.WACHIMAN_MARTIAN_DIR ?? join(REPO_ROOT, "martian");
const martianWork = (ctx: TierContext) => ctx.env.MARTIAN_WORK ?? join(ctx.env.HOME ?? homedir(), ".cache", "wachiman-martian");
/** Where `report.ts` keeps its runs: `$WACHIMAN_DATA_DIR/demo-shop/<label>/`, default `.runs/` at the demo shop's root. */
const demoShopLabelDir = (ctx: TierContext, label: string) => join(ctx.env.WACHIMAN_DATA_DIR ?? join(demoShopDir(ctx), ".runs"), "demo-shop", label);

/** Ids only, from the `scenarios` branch (the same refs `report.ts` tries). Never the keys. */
function gitScenarioIds(demoShop: string): string[] {
  const git = (...args: string[]) => Bun.spawnSync(["git", "-C", demoShop, ...args], { stdout: "pipe", stderr: "pipe" });
  for (const ref of ["refs/heads/scenarios", "refs/remotes/origin/scenarios"]) {
    if (git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`).exitCode !== 0) continue;
    return git("ls-tree", "--name-only", ref, "scenarios/")
      .stdout.toString()
      .split("\n")
      .map((l) => l.replace(/^scenarios\//, "").trim())
      .filter((n) => /^s-\d+$/.test(n))
      .sort();
  }
  throw new Error("no `scenarios` branch locally or on origin (git fetch origin scenarios)");
}

interface Preflight {
  blocker?: string;
  ids?: string[];
}

function preflight(source: Source, ctx: TierContext): Preflight {
  if (source === "demo-shop") {
    const dir = demoShopDir(ctx);
    if (!existsSync(join(dir, "scripts/report.ts"))) return { blocker: `no scripts/report.ts in ${tilde(dir, ctx.env)}; pass --demo-shop <path>` };
    let ids: string[];
    try {
      ids = (ctx.deps.scenarioIds ?? gitScenarioIds)(dir);
    } catch (e) {
      return { blocker: (e as Error).message };
    }
    if (ids.length === 0) return { blocker: "no scenarios on the `scenarios` branch" };
    return { ids };
  }
  const platform = ctx.deps.platform ?? process.platform;
  if (platform !== "darwin") return { blocker: `Martian's run-weekly.sh needs macOS (it mounts a RAM disk with hdiutil and diskutil); this machine is ${platform}` };
  const dir = martianDir(ctx);
  if (!existsSync(join(dir, "scripts/run-weekly.sh"))) return { blocker: `no scripts/run-weekly.sh in ${tilde(dir, ctx.env)}` };
  const work = martianWork(ctx);
  for (const need of ["repos", "martian-upstream", "venv/bin/python"])
    if (!existsSync(join(work, need))) return { blocker: `the Martian cache is not set up: ${tilde(join(work, need), ctx.env)} is missing (martian/README.md, "Bootstrap the cache")` };
  return {};
}

// ---- plan ----

export async function plan(ctx: TierContext): Promise<Plan> {
  const lines: string[] = [];
  let runs = 0;
  let usd = 0;
  for (const source of selected(ctx)) {
    const p = preflight(source, ctx);
    if (p.blocker) {
      lines.push(`${source}: blocked, would not run: ${p.blocker}`);
      continue;
    }
    if (source === "demo-shop") {
      lines.push(
        `demo-shop: ${p.ids!.length} scenarios, one \`report.ts run\` each (${p.ids!.join(", ")}), about $${DEMO_SHOP_RUN_USD.toFixed(2)} per scenario ` +
          `(largest scenarios[].costUsd in wachiman-data/demo-shop/jev2-haiku-high-00..03/summary.json; the real cost is read from each <id>.json execution.costUsdEstimate)`,
      );
      runs += p.ids!.length;
      usd += p.ids!.length * DEMO_SHOP_RUN_USD;
    } else {
      lines.push(
        `martian: 1 run of run-weekly.sh on the 50-PR worklist, about $${MARTIAN_RUN_USD.toFixed(2)} per run ` +
          `(reviews $16.54 from runs/2026-11-26-v1.22.0-sonnet-5-5-high/metrics.json product_cost.total_usd, judging $31.26 from runs/2026-11-12-v1.9.0-sonnet-5-5-high-r3/metrics.json judge_cost.usd; ` +
          `the real cost is read from the new run's metrics.json)`,
      );
      runs += 1;
      usd += MARTIAN_RUN_USD;
    }
  }
  return { calls: runs, usd, paid: true, note: `tier 3: ${runs} runs; the cap is checked before each one`, lines };
}

// ---- demo shop ----

interface DemoRun {
  id: string;
  status: "ran" | "failed" | "not-run-cap";
  error?: string;
  kind?: string;
  costUsd?: number;
  findings?: number;
  minorFindings?: number;
  unscored?: number;
  planted?: number;
  plantedFound?: number;
  plantedMinor?: number;
  plantedHidden?: number;
}

interface SourceReport {
  status: "ran" | "partial" | "capped" | "blocked" | "failed";
  blocker?: string;
  label?: string;
  where?: string;
  [k: string]: unknown;
}

interface DemoFinding {
  path: string;
  line: number;
  severity: string;
  ranker?: { section?: string; behaves?: number; importance?: number };
}
interface SummaryFile {
  scenarios: { id: string; kind: string; expected?: { file: string; lines: [number, number] }[] }[];
}
type Matcher = (key: { kind: string; expected: { file: string; lines: [number, number] }[] }, findings: DemoFinding[]) => { expected: { matched: boolean }[] };

const count = (xs: { matched: boolean }[]) => xs.filter((x) => x.matched).length;

/**
 * Planted bugs, from the demo shop's own matcher and the expectations it saved in `summary.json` (read in memory,
 * never written here). `plantedHidden`: found under the demo shop's rule, but not once the findings under
 * "Probably minor" are taken out. `plantedMinor`: the same test with any severity counted, since only Consider
 * findings are ever collapsed and the demo shop's rule for a defect ignores them.
 */
function plantedCounts(match: Matcher, kind: string, expected: { file: string; lines: [number, number] }[], findings: DemoFinding[]) {
  const visible = findings.filter((f) => f.ranker?.section !== "minor");
  const key = { kind, expected };
  const anyKey = { kind: "design", expected };
  const all = match(key, findings).expected;
  const shown = match(key, visible).expected;
  const anyAll = match(anyKey, findings).expected;
  const anyShown = match(anyKey, visible).expected;
  return {
    planted: expected.length,
    plantedFound: count(all),
    plantedHidden: all.filter((x, i) => x.matched && !shown[i]!.matched).length,
    plantedMinor: anyAll.filter((x, i) => x.matched && !anyShown[i]!.matched).length,
  };
}

async function runDemoShop(ctx: TierContext, engine: Engine, ids: string[], shimDir: string, env: Env, cap: number, spent: { usd: number }, label: string): Promise<SourceReport> {
  const spawn = ctx.deps.spawn ?? spawnProcess;
  const dir = demoShopDir(ctx);
  const shim = join(shimDir, "wachiman-ranker");
  const runs: DemoRun[] = [];
  let capped = false;
  for (const id of ids) {
    if (capped || spent.usd + DEMO_SHOP_RUN_USD > cap) {
      capped = true;
      runs.push({ id, status: "not-run-cap" });
      continue;
    }
    const budget = Math.min(DEMO_SHOP_BUDGET_USD, cap - spent.usd);
    const file = join(demoShopLabelDir(ctx, label), `${id}.json`);
    // This label dir belongs to this run: a result already in it is from an earlier attempt and proves nothing.
    rmSync(file, { force: true });
    const res = await spawn(["bun", "scripts/report.ts", "run", "--label", label, "--wachiman", shim, id], {
      cwd: dir,
      env: { ...env, WACHIMAN_BUDGET_USD: String(budget) },
    });
    if (!existsSync(file)) {
      ctx.deps.err?.(`demo-shop ${id}: report.ts exited ${res.code} and left no result`);
      runs.push({ id, status: "failed" });
      continue;
    }
    let json: { findings?: DemoFinding[]; execution?: { costUsdEstimate?: number } };
    try {
      json = readJson<{ findings?: DemoFinding[]; execution?: { costUsdEstimate?: number } }>(file);
    } catch (e) {
      // The run may have spent up to its budget, so the cap counts the budget; the other scenarios still run.
      spent.usd += budget;
      ctx.deps.err?.(`demo-shop ${id}: unreadable result: ${(e as Error).message}`);
      runs.push({ id, status: "failed", costUsd: budget, error: `unreadable result; cost unknown, counted at its budget $${budget.toFixed(2)}` });
      continue;
    }
    // The ranker step is one of the review's calls, so its Jev cost is already inside costUsdEstimate.
    const cost = json.execution?.costUsdEstimate ?? 0;
    // The file was removed before the spawn, so it is this run's: its spend counts toward the cap even when the run failed.
    spent.usd += cost;
    if (res.code !== 0) {
      ctx.deps.err?.(`demo-shop ${id}: report.ts exited ${res.code}`);
      runs.push({ id, status: "failed", costUsd: cost });
      continue;
    }
    const findings = json.findings ?? [];
    runs.push({
      id,
      status: "ran",
      costUsd: cost,
      findings: findings.length,
      minorFindings: findings.filter((f) => f.ranker?.section === "minor").length,
      unscored: findings.filter((f) => !f.ranker).length,
    });
  }
  const ran = runs.filter((r) => r.status === "ran");
  let analysisError: string | undefined;
  if (ran.length > 0) {
    // summarize is free: it rebuilds summary.json (with the expected findings, which stay local) from the saved JSON.
    await spawn(["bun", "scripts/report.ts", "summarize", label], { cwd: dir, env });
    try {
      const summary = readJson<SummaryFile>(join(demoShopLabelDir(ctx, label), "summary.json"));
      const { matchFindings } = (await import(join(dir, "scripts/scenario-lib.ts"))) as { matchFindings: Matcher };
      for (const r of ran) {
        const s = summary.scenarios.find((x) => x.id === r.id);
        if (!s) continue;
        const json = readJson<{ findings?: DemoFinding[] }>(join(demoShopLabelDir(ctx, label), `${r.id}.json`));
        r.kind = s.kind;
        Object.assign(r, plantedCounts(matchFindings, s.kind, (s.expected ?? []).map((e) => ({ file: e.file, lines: e.lines })), json.findings ?? []));
      }
    } catch (e) {
      analysisError = (e as Error).message;
    }
  }
  const sum = (k: keyof DemoRun) => runs.reduce((n, r) => n + ((r[k] as number | undefined) ?? 0), 0);
  return {
    status: capped ? "capped" : ran.length === ids.length ? "ran" : "partial",
    label,
    where: `${tilde(demoShopLabelDir(ctx, label), env)}/ (raw JSON per scenario and summary.json)`,
    runs,
    ...(analysisError ? { analysisError } : {}),
    totals: {
      scenarios: ids.length,
      ran: ran.length,
      costUsd: sum("costUsd"),
      findings: sum("findings"),
      minorFindings: sum("minorFindings"),
      planted: sum("planted"),
      plantedFound: sum("plantedFound"),
      plantedMinor: sum("plantedMinor"),
      plantedHidden: sum("plantedHidden"),
    },
  };
}

// ---- martian ----

interface MartianFinding {
  path?: string;
  line?: number | null;
  severity: string;
  confidence?: string | null;
  topic?: string;
  title: string;
  body: string;
  origin?: string;
  ranker?: { behaves: number; importance: number; section: "main" | "minor" };
}
interface Evaluation {
  true_positives?: { matched_candidate: string; severity: string }[];
  false_positives?: { candidate: string }[];
}

const HC = new Set(["high", "critical"]);

/** The same matching of judged candidates to findings as `martian/analysis/2026-11-11-scorer/scripts/data.py` `build`. */
function labelled(findings: MartianFinding[], evaluation: Evaluation) {
  const items = findings.map((f) => ({ f, text: `${f.title}\n\n${f.body}`, golds: [] as string[], fp: false }));
  for (const g of evaluation.true_positives ?? []) {
    const exact = items.filter((it) => it.text === g.matched_candidate);
    const m = exact.length ? exact : items.filter((it) => it.text.startsWith(g.matched_candidate) || g.matched_candidate.startsWith(it.text.slice(0, g.matched_candidate.length)));
    if (m[0]) m[0].golds.push(String(g.severity).toLowerCase());
  }
  const fps = (evaluation.false_positives ?? []).map((x) => x.candidate);
  for (const it of items) it.fp = it.golds.length === 0 && fps.some((x) => it.text === x || it.text.startsWith(x) || x.startsWith(it.text.slice(0, x.length)));
  return items;
}

async function runMartian(ctx: TierContext, engine: Engine, shimDir: string, env: Env, cap: number, spent: { usd: number }, label: string): Promise<{ report: SourceReport; rows: Row[] }> {
  const spawn = ctx.deps.spawn ?? spawnProcess;
  const dir = martianDir(ctx);
  if (spent.usd + MARTIAN_RUN_USD > cap) return { report: { status: "capped", estimateUsd: MARTIAN_RUN_USD }, rows: [] };
  const run = join(dir, "runs", label);
  const metricsFile = join(run, "metrics.json");
  // Same as the demo shop: a metrics.json already in this label's dir is from an earlier attempt.
  rmSync(metricsFile, { force: true });
  const res = await spawn(["zsh", join(dir, "scripts/run-weekly.sh"), label, MARTIAN_MODEL, MARTIAN_EFFORT], {
    cwd: dir,
    env: {
      ...env,
      PATH: `${shimDir}:${env.PATH ?? ""}`,
      WACHIMAN_DIR: engine.dir,
      WACHIMAN_ARGS: RANKER_ARGS,
      // run-weekly.sh still sets AGENT_REVIEW_* names that the engine stopped reading; these are read after them.
      EXTRA_ENV: `WACHIMAN_MODEL=${MARTIAN_MODEL} WACHIMAN_EFFORT=${MARTIAN_EFFORT} WACHIMAN_BUDGET_USD=${MARTIAN_REVIEW_BUDGET_USD}`,
    },
  });
  const where = `martian/runs/${label}/`;
  if (!existsSync(metricsFile)) {
    ctx.deps.err?.(`martian: run-weekly.sh exited ${res.code} and left no metrics.json`);
    return { report: { status: "failed", label, where, exitCode: res.code }, rows: [] };
  }
  let cost = 0;
  try {
    const metrics = readJson<{ product_cost: { total_usd: number }; judge_cost: { usd: number } }>(metricsFile);
    cost = metrics.product_cost.total_usd + metrics.judge_cost.usd;
    if (!Number.isFinite(cost)) throw new Error("metrics.json has no usable costs");
  } catch (e) {
    ctx.deps.err?.(`martian: unreadable metrics.json: ${(e as Error).message}`);
    return { report: { status: "failed", label, where, exitCode: res.code, error: `unreadable metrics.json: ${(e as Error).message}` }, rows: [] };
  }
  // metrics.json was removed before the spawn, so this spend is this run's and counts even when the run failed.
  spent.usd += cost;
  if (res.code !== 0) {
    ctx.deps.err?.(`martian: run-weekly.sh exited ${res.code}`);
    return { report: { status: "failed", label, where, exitCode: res.code, costUsd: cost }, rows: [] };
  }
  try {
    return martianResults(dir, run, label, where, cost);
  } catch (e) {
    ctx.deps.err?.(`martian: unreadable output: ${(e as Error).message}`);
    return { report: { status: "failed", label, where, exitCode: res.code, costUsd: cost, error: `unreadable output: ${(e as Error).message}` }, rows: [] };
  }
}

/** Reads what the paid run left. Throws on a missing or malformed file; the caller keeps the spend and fails the source. */
function martianResults(dir: string, run: string, label: string, where: string, cost: number): { report: SourceReport; rows: Row[] } {
  const worklist = readFileSync(join(dir, "worklist.tsv"), "utf8").split("\n").slice(1).filter(Boolean).map((l) => l.split("\t"));
  const evaluations = readJson<Record<string, { wachiman?: Evaluation }>>(join(run, "data/evaluations/wachiman.json"));
  const rows: Row[] = [];
  let findings = 0;
  let goldens = 0;
  let hcGoldens = 0;
  let goldensMinor = 0;
  let hcGoldensMinor = 0;
  for (const [repo, url, suffix] of worklist) {
    const file = join(run, "data/reviews", repo!, `${suffix}.json`);
    if (!existsSync(file)) continue;
    const review = readJson<{ findings?: MartianFinding[] }>(file);
    const items = labelled(review.findings ?? [], evaluations[url!]?.wachiman ?? {});
    items.forEach(({ f, golds, fp }, i) => {
      findings++;
      const hc = golds.some((s) => HC.has(s));
      if (golds.length) {
        goldens++;
        if (hc) hcGoldens++;
        if (f.ranker?.section === "minor") {
          goldensMinor++;
          if (hc) hcGoldensMinor++;
        }
      }
      if (!f.ranker) return;
      rows.push({
        run: label,
        pr: `${repo}-${suffix}`,
        id: i,
        severity: f.severity,
        confidence: f.confidence ?? null,
        behaves: f.ranker.behaves,
        importance: f.ranker.importance,
        label: golds.length ? "golden" : fp ? "fp" : "neither",
        hc,
        ...(f.origin === "pre-existing" ? { preExisting: true } : {}),
        ...(f.topic ? { topic: f.topic } : {}),
      });
    });
  }
  return {
    report: { status: "ran", label, where, costUsd: cost, findings, scored: rows.length, unscored: findings - rows.length, goldens, hcGoldens, goldensMinor, hcGoldensMinor },
    rows,
  };
}

// ---- the tier ----

export async function run(ctx: TierContext, engine: Engine): Promise<TierResult> {
  const sources = selected(ctx);
  if (!ctx.env.TYPESAFE_API_KEY) throw new ExitError(2, "tier 3 turns the ranker on and needs TYPESAFE_API_KEY in the environment");
  const cap = ctx.flags.capUsd;
  if (cap === undefined) throw new ExitError(2, "tier 3 needs --cap-usd <dollars>");
  const date = (ctx.deps.now?.() ?? new Date()).toISOString().slice(0, 10);
  // Both runners refuse an ANTHROPIC_API_KEY (the review must use the signed-in claude); report.ts removes it too.
  const env: Env = { ...ctx.env };
  delete env.ANTHROPIC_API_KEY;

  const shimDir = join(ctx.cacheRoot, "shims", engine.tag);
  mkdirSync(shimDir, { recursive: true });
  const bin = join(engine.dir, "bin/wachiman");
  rmSync(join(shimDir, "wachiman"), { force: true });
  symlinkSync(bin, join(shimDir, "wachiman"));
  // report.ts adds its own flags after `local`; this wrapper adds the ranker and the /2 result (the /1 JSON has no ranker section).
  writeFileSync(join(shimDir, "wachiman-ranker"), `#!/usr/bin/env bash\nexec "${bin}" "$@" ${RANKER_ARGS}\n`);
  chmodSync(join(shimDir, "wachiman-ranker"), 0o755);

  const spent = { usd: 0 };
  const figures: Record<string, unknown> = {};
  const reports: Record<string, SourceReport> = {};
  let martianRows: Row[] = [];
  for (const source of sources) {
    const pre = preflight(source, ctx);
    if (pre.blocker) {
      reports[source] = { status: "blocked", blocker: pre.blocker };
      continue;
    }
    if (source === "demo-shop") reports[source] = await runDemoShop(ctx, engine, pre.ids!, shimDir, env, cap, spent, `rerun-${engine.tag}-${date}-jev`);
    else {
      const m = await runMartian(ctx, engine, shimDir, env, cap, spent, `${date}-${engine.tag}-${MARTIAN_LABEL_SUFFIX}`);
      reports[source] = m.report;
      martianRows = m.rows;
    }
  }

  const stoppedAtCap = Object.values(reports).some((r) => r.status === "capped");
  const complete = sources.every((s) => reports[s]?.status === "ran");

  let table: { name: string; set: ReturnType<typeof replaySet>; threshold: number } | undefined;
  if (martianRows.length > 0) {
    const m = await modules(engine.dir);
    const rows = m.replay.parseJsonl(martianRows.map((r) => JSON.stringify(r)).join("\n"));
    table = { name: "martian-tier3", set: replaySet(m, "martian-tier3", rows), threshold: m.rule.MINOR_THRESHOLD };
  }

  figures.version = engine.tag;
  figures.capUsd = cap;
  figures.spentUsd = spent.usd;
  figures.stoppedAtCap = stoppedAtCap;
  figures.estimates = { demoShopPerScenarioUsd: DEMO_SHOP_RUN_USD, martianPerRunUsd: MARTIAN_RUN_USD };
  figures.ranker = { flags: RANKER_ARGS };
  figures.sources = reports;
  if (table) figures.martianReplay = { threshold: table.threshold, set: table.set };

  const demo = reports["demo-shop"];
  const mar = reports.martian;
  const lines: string[] = [`ranker tier 3 on ${engine.tag} (${engine.commit.slice(0, 7)}), cap $${cap.toFixed(2)}, spent $${spent.usd.toFixed(2)}${stoppedAtCap ? ", stopped at the cap" : ""}`];
  const demoTotals = demo?.totals as Record<string, number> | undefined;
  if (demo) {
    lines.push(
      demo.status === "blocked"
        ? `demo-shop: blocked: ${demo.blocker}`
        : `demo-shop: ${demo.status}, ${demoTotals!.ran} of ${demoTotals!.scenarios} scenarios, $${demoTotals!.costUsd!.toFixed(2)}; planted bugs ${demoTotals!.planted}, found ${demoTotals!.plantedFound}, ` +
            `in Probably minor ${demoTotals!.plantedMinor} (hidden under the demo shop's own rule: ${demoTotals!.plantedHidden})`,
    );
  }
  if (mar) {
    lines.push(
      mar.status === "blocked"
        ? `martian: blocked: ${mar.blocker}`
        : mar.status === "ran"
          ? `martian: ran, $${(mar.costUsd as number).toFixed(2)}; ${mar.findings} findings (${mar.scored} scored), goldens ${mar.goldens}, in Probably minor ${mar.goldensMinor} (High or Critical ${mar.hcGoldensMinor} of ${mar.hcGoldens})`
          : `martian: ${mar.status}${mar.status === "capped" ? `, estimate $${MARTIAN_RUN_USD.toFixed(2)} would pass the cap` : ""}`,
    );
  }
  if (table) {
    const rules = RULES(table.threshold);
    const w = Math.max(...rules.map((r) => r.label.length));
    lines.push("martian findings moved to Probably minor / goldens hidden / High or Critical goldens hidden", `${"rule".padEnd(w)}  ${table.name}`);
    for (const r of rules) lines.push(`${r.label.padEnd(w)}  ${triple(table.set, table.set.rules[r.id]!)}`);
  }

  const report = markdown(engine, cap, spent.usd, reports, table, ctx.env);
  const headline = [
    demo && demo.status !== "blocked" ? `demo-shop planted in minor ${demoTotals!.plantedMinor} of ${demoTotals!.planted}` : demo ? "demo-shop blocked" : "",
    mar ? (mar.status === "ran" ? `martian goldens in minor ${mar.goldensMinor} of ${mar.goldens}` : `martian ${mar.status}`) : "",
    `$${spent.usd.toFixed(2)} of $${cap.toFixed(2)}`,
  ]
    .filter(Boolean)
    .join("; ");
  return { inputs: [], figures, summary: lines, report, headline, exitCode: complete ? 0 : 1 };
}

function markdown(engine: Engine, cap: number, spent: number, reports: Record<string, SourceReport>, table: { name: string; set: ReturnType<typeof replaySet>; threshold: number } | undefined, env: Env): string {
  const out = [
    `# Ranker tier 3: ${engine.tag}`,
    "",
    `- Engine: ${engine.tag}, commit ${engine.commit}; the runners get the ranker (\`${RANKER_ARGS}\`) and the tag's own \`bin/wachiman\``,
    `- Cap $${cap.toFixed(2)}, spent $${spent.toFixed(4)} (API-equivalent, from each runner's own output)`,
    "- \"Probably minor\" is the section the engine recorded for each finding (`ranker.section`) in the run's JSON.",
    "- Only ids, labels, scores and counts are kept here. Each run's raw output stays where its project keeps it.",
    "",
  ];
  const demo = reports["demo-shop"];
  if (demo) {
    out.push("## demo-shop", "");
    if (demo.status === "blocked") out.push(`Blocked: ${demo.blocker}`, "");
    else {
      out.push(`Label \`${demo.label}\`, status ${demo.status}. Raw output: ${demo.where}`, "");
      out.push("| Scenario | Kind | Status | Cost | Findings | In Probably minor | Planted | Found | Planted in minor | Hidden under the demo shop's rule |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
      for (const r of demo.runs as DemoRun[])
        out.push(`| ${r.id} | ${r.kind ?? ""} | ${r.status} | ${r.costUsd === undefined ? "" : `$${r.costUsd.toFixed(4)}`} | ${r.findings ?? ""} | ${r.minorFindings ?? ""} | ${r.planted ?? ""} | ${r.plantedFound ?? ""} | ${r.plantedMinor ?? ""} | ${r.plantedHidden ?? ""} |`);
      out.push("", "A planted bug is in Probably minor when a finding covers it (the demo shop's matcher, any severity) and every such finding is collapsed.", "");
      if (demo.analysisError) out.push(`Planted-bug counts are missing: ${demo.analysisError}`, "");
    }
  }
  const mar = reports.martian;
  if (mar) {
    out.push("## martian", "");
    if (mar.status === "blocked") out.push(`Blocked: ${mar.blocker}`, "");
    else if (mar.status !== "ran") out.push(`Status ${mar.status}.`, "");
    else {
      out.push(`Label \`${mar.label}\`. Raw output: ${mar.where}`, "");
      out.push(`${mar.findings} findings, ${mar.scored} scored by the ranker, ${mar.unscored} unscored. Cost $${(mar.costUsd as number).toFixed(4)} (\`metrics.json\`: \`product_cost.total_usd\` + \`judge_cost.usd\`).`, "");
      out.push(`Goldens ${mar.goldens} (High or Critical ${mar.hcGoldens}); in Probably minor: ${mar.goldensMinor} (High or Critical ${mar.hcGoldensMinor}).`, "");
    }
  }
  if (table) {
    const rules = RULES(table.threshold);
    out.push("## Replay of the Martian findings (set `martian-tier3`: tier 1's analysis, the tag's rule)", "", `Shipped rule \`s < ${fmt(table.threshold)}\`. Findings without a score are left out.`, "");
    out.push("| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |", "| --- | --- | --- | --- | --- |");
    for (const r of rules) {
      const f = table.set.rules[r.id]!;
      out.push(`| ${r.label} | ${f.eligible} | ${f.moved} | ${f.goldensHidden} | ${f.hcHidden} |`);
    }
    out.push("");
  }
  void env;
  return out.join("\n");
}
