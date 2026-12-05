/**
 * Entry point of `rerun/`: one command per experiment, pinned to an engine tag, with one output contract.
 *
 *   bun rerun/run.ts <suite> --tier N --version vX.Y.Z [--dry-run] [--cap-usd N] [--rescore] [--wachiman <path>]
 *     [--states <file>] [--prs N | --pr-list a,b] [--fixtures <dir>] [--seed N] [--out <dir>]
 *     [--only demo-shop|martian] [--demo-shop <path>]
 *
 * Exit codes: 0 done, 1 the run could not be done (no tag, stale scores, a stopped re-score), 2 bad arguments or a
 * refusal (a tier not built yet, paid work without `--cap-usd`). See rerun/README.md.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { formatPlan, parseCap, requireCap } from "./lib/cost";
import { locateEngine, readEngineFile, resolveEngine } from "./lib/engine";
import { writeRun } from "./lib/output";
import { type Deps, type Engine, type Env, ExitError, type Flags, type Tier } from "./lib/types";
import { SUITES } from "./suites";

const REPO_ROOT = join(import.meta.dir, "..");
const USAGE =
  "usage: bun rerun/run.ts <suite> --tier N --version vX.Y.Z [--dry-run] [--cap-usd N] [--rescore] [--wachiman <path>] [--states <file>] [--prs N | --pr-list a,b] [--fixtures <dir>] [--seed N] [--out <dir>] [--only demo-shop|martian] [--demo-shop <path>]";

export function parseFlags(argv: string[]): Flags {
  let parsed: ReturnType<typeof parseArgs<{ options: Record<string, { type: "string" | "boolean" }>; allowPositionals: true }>>;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        tier: { type: "string" },
        version: { type: "string" },
        "dry-run": { type: "boolean" },
        "cap-usd": { type: "string" },
        rescore: { type: "boolean" },
        wachiman: { type: "string" },
        out: { type: "string" },
        states: { type: "string" },
        prs: { type: "string" },
        "pr-list": { type: "string" },
        fixtures: { type: "string" },
        seed: { type: "string" },
        only: { type: "string" },
        "demo-shop": { type: "string" },
      },
    });
  } catch (e) {
    throw new ExitError(2, `${(e as Error).message}\n${USAGE}`);
  }
  const { values, positionals } = parsed;
  const [suite, ...extra] = positionals;
  if (!suite || extra.length) throw new ExitError(2, `one suite expected (${Object.keys(SUITES).join(", ")})\n${USAGE}`);
  const tier = Number(values.tier);
  if (![1, 2, 3].includes(tier)) throw new ExitError(2, `--tier must be 1, 2 or 3\n${USAGE}`);
  if (!values.version) throw new ExitError(2, `--version vX.Y.Z is required\n${USAGE}`);
  const capUsd = parseCap(values["cap-usd"] as string | undefined);
  return {
    suite,
    tier: tier as Tier,
    version: values.version as string,
    dryRun: values["dry-run"] === true,
    rescore: values.rescore === true,
    ...(capUsd !== undefined ? { capUsd } : {}),
    ...(values.wachiman ? { wachiman: values.wachiman as string } : {}),
    ...(values.out ? { out: values.out as string } : {}),
    ...(values.states ? { states: values.states as string } : {}),
    ...tier2Flags(values as Record<string, string | boolean | undefined>),
    ...(values.only ? { only: values.only as string } : {}),
    ...(values["demo-shop"] ? { demoShop: values["demo-shop"] as string } : {}),
  };
}

/** `--prs`, `--pr-list`, `--fixtures` and `--seed`, read by ranker tier 2. */
function tier2Flags(values: Record<string, string | boolean | undefined>): Partial<Flags> {
  const whole = (name: string, v: unknown, min: number): number => {
    const n = Number(v);
    if (typeof v !== "string" || v.trim() === "" || !Number.isInteger(n) || n < min) throw new ExitError(2, `--${name} needs a whole number of at least ${min}, got "${String(v)}"`);
    return n;
  };
  const out: Partial<Flags> = {};
  if (values.prs !== undefined) out.prs = whole("prs", values.prs, 1);
  if (values["pr-list"] !== undefined) out.prList = String(values["pr-list"]).split(",").map((p) => whole("pr-list", p.trim(), 1));
  if (values.seed !== undefined) out.seed = whole("seed", values.seed, 0);
  if (typeof values.fixtures === "string") out.fixtures = values.fixtures;
  if (out.prs !== undefined && out.prList) throw new ExitError(2, `--prs and --pr-list cannot be used together\n${USAGE}`);
  return out;
}

export async function main(argv: string[], deps: Deps = {}): Promise<number> {
  const out = deps.out ?? ((l: string) => console.log(l));
  const err = deps.err ?? ((l: string) => console.error(l));
  try {
    return await execute(argv, deps, out, err);
  } catch (e) {
    if (e instanceof ExitError) {
      err(`error: ${e.message}`);
      return e.code;
    }
    throw e;
  }
}

async function execute(argv: string[], deps: Deps, out: (l: string) => void, err: (l: string) => void): Promise<number> {
  const flags = parseFlags(argv);
  const suite = Object.hasOwn(SUITES, flags.suite) ? SUITES[flags.suite] : undefined;
  if (!suite) throw new ExitError(2, `unknown suite "${flags.suite}"; known: ${Object.keys(SUITES).join(", ")}`);
  const load = suite.tiers[flags.tier];
  if (!load) throw new ExitError(2, `${flags.suite} tier ${flags.tier} is not built yet`);

  const env: Env = deps.env ?? process.env;
  const cacheRoot = env.WACHIMAN_RERUN_CACHE ?? join(env.HOME ?? homedir(), ".cache", "wachiman-rerun");
  const engineOptions = {
    tag: flags.version,
    env,
    cacheRoot,
    benchmarksRoot: REPO_ROOT,
    ...(flags.wachiman ? { wachiman: flags.wachiman } : {}),
    ...(deps.engineDir ? { dir: deps.engineDir } : {}),
  };
  const ctx = { flags, env, cacheRoot, deps, engineFile: (path: string) => readEngineFile(engineOptions, path) };
  let engine: Promise<Engine> | undefined;
  const getEngine = () => (engine ??= resolveEngine(engineOptions));

  const tier = await load();
  const plan = await tier.plan(ctx, getEngine);
  if (flags.dryRun) {
    const found = locateEngine(engineOptions);
    out(`engine ${found.tag} (${found.commit.slice(0, 7)})`);
    out(formatPlan(plan));
    return 0;
  }
  requireCap(plan, flags.capUsd);

  const result = await tier.run(ctx, await getEngine());
  const date = (deps.now?.() ?? new Date()).toISOString().slice(0, 10);
  const suiteRoot = flags.out ?? join(import.meta.dir, flags.suite);
  const engineNow = await getEngine();
  const summary = writeRun(suiteRoot, {
    suite: flags.suite,
    tier: flags.tier,
    tag: engineNow.tag,
    commit: engineNow.commit,
    date,
    inputs: result.inputs,
    figures: result.figures,
    report: result.report,
    summary: result.summary,
    headline: result.headline,
  });
  for (const line of summary) out(line);
  err(`wrote ${join(suiteRoot, "runs", `${date}-${engineNow.tag}-t${flags.tier}`)}`);
  return result.exitCode ?? 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
