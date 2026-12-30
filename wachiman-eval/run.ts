#!/usr/bin/env bun
/**
 * Runs one tier of wachiman-eval with `wachiman eval run` and writes a report by source.
 *
 *   bun wachiman-eval/run.ts --tier lite --arm claude-code:claude-opus-5-6@high --budget 20
 *
 * Each case is its own `wachiman eval run`, so a case that fails or is not measured never hides in a total.
 * `wachiman eval` caches finished reviews: running a larger tier afterwards does not pay for the smaller one again.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const TIERS = ["lite", "mid", "full"] as const;
export type Tier = (typeof TIERS)[number];

export interface Row {
  tier: Tier;
  case: string;
  source: string;
  group: string;
  repo: string;
  pr: string;
  result_today: string;
  bugs: number;
}

export interface SuiteCase {
  id: string;
  kind: "bug" | "healthy";
  head: string;
  base: string;
  bugs?: { id: string; description: string; files?: string[] }[];
}

export interface CaseResult {
  case: string;
  source: string;
  group: string;
  resultToday: string;
  status: "measured" | "not_measured" | "unavailable";
  why?: string;
  bugs: number;
  caught: string[];
  missed: string[];
  /** Healthy cases only: findings the reviewer would post, and those marked blocker or fix. */
  comments?: number;
  severe?: number;
  spentUsd: number;
  reviewUsd?: number;
  minutes?: number;
}

export function readCases(path: string): Row[] {
  const [head, ...lines] = readFileSync(path, "utf8").trimEnd().split("\n");
  const names = head!.split("\t");
  return lines.map((line) => {
    const cells = line.split("\t");
    const row = Object.fromEntries(names.map((name, i) => [name, cells[i] ?? ""]));
    return { ...row, bugs: Number(row.bugs) } as unknown as Row;
  });
}

/** Tiers are nested: mid holds lite, full holds both. */
export const pick = (rows: Row[], tier: Tier): Row[] => rows.filter((r) => TIERS.indexOf(r.tier) <= TIERS.indexOf(tier));

export const repoSlug = (repo: string): string => repo.toLowerCase().replace("/", "__");

/** What the reviewer did on one case, from `wachiman eval compare --format json` of a run that held only that case. */
export function readCompare(row: Row, bugIds: string[], compare: any, spentUsd: number): CaseResult {
  const arm = compare.splits.dev.arms[0];
  const base = { case: row.case, source: row.source, group: row.group, resultToday: row.result_today, bugs: bugIds.length, spentUsd };
  const none = { ...base, caught: [], missed: [] };
  if (arm === undefined || arm.cells.complete === 0) return { ...none, status: "not_measured", why: "the review did not finish or did not cover every file" };
  const cost = { reviewUsd: arm.cost.meanCostUsd ?? undefined, minutes: arm.cost.p50DurationMs === null ? undefined : arm.cost.p50DurationMs / 60_000 };
  if (row.group === "healthy")
    return { ...none, ...cost, status: "measured", comments: arm.noise.perRunTotal?.mean ?? 0, severe: arm.noise.perRunSevere?.mean ?? 0 };
  if (arm.unjudgedCells > 0 || arm.unjudgedBugs > 0) return { ...none, ...cost, status: "not_measured", why: "the judge did not answer for every bug" };
  const missed: string[] = arm.misses.flatMap((m: { missedBugIds: string[] }) => m.missedBugIds);
  return { ...base, ...cost, status: "measured", caught: bugIds.filter((id) => !missed.includes(id)), missed };
}

const pct = (a: number, b: number) => (b === 0 ? "-" : `${Math.round((100 * a) / b)}%`);

function group(results: CaseResult[], key: (r: CaseResult) => string): string[] {
  const names = [...new Set(results.map(key))].sort();
  return names.map((name) => {
    const all = results.filter((r) => key(r) === name);
    const done = all.filter((r) => r.status === "measured");
    const caught = done.reduce((n, r) => n + r.caught.length, 0);
    const bugs = done.reduce((n, r) => n + r.bugs, 0);
    const whole = done.filter((r) => r.missed.length === 0).length;
    return `| ${name} | ${done.length} of ${all.length} | ${caught} of ${bugs} (${pct(caught, bugs)}) | ${whole} |`;
  });
}

export function report(title: string, results: CaseResult[], judge = "the default of wachiman eval"): string {
  const bug = results.filter((r) => r.group !== "healthy");
  const healthy = results.filter((r) => r.group === "healthy");
  const head = ["| Pull requests measured | Bugs caught | Pull requests with every bug caught |", "| --- | --- | ---: |"];
  const table = (name: string, key: (r: CaseResult) => string) => [`| ${name} ${head[0]}`, `| --- ${head[1]}`, ...group(bug, key)];
  const measured = results.filter((r) => r.status === "measured");
  const cost = measured.flatMap((r) => (r.reviewUsd === undefined ? [] : [r.reviewUsd]));
  const missed = bug.filter((r) => r.missed.length > 0);
  const gone = results.filter((r) => r.status !== "measured");
  return [
    `# ${title}`,
    "",
    "The cases were picked by hand and most are bugs we used to miss, so there is no headline score here. Compare two runs row by row.",
    "",
    `Judge: ${judge}. A bug counts as caught only when the matching comment is marked as a blocker or a fix.`,
    "",
    ...table("Source", (r) => (r.group === "injected" ? `${r.source} (injected)` : r.source)),
    "",
    ...table("Result before this run", (r) => r.resultToday),
    "",
    `Healthy pull requests: ${healthy.filter((r) => r.status === "measured").length} of ${healthy.length} measured, ` +
      `${healthy.reduce((n, r) => n + (r.comments ?? 0), 0)} comments, ${healthy.reduce((n, r) => n + (r.severe ?? 0), 0)} of them marked as a blocker or a fix.`,
    "",
    `Cost at list price: $${cost.reduce((a, b) => a + b, 0).toFixed(2)} for ${cost.length} reviews` +
      (cost.length ? `, $${(cost.reduce((a, b) => a + b, 0) / cost.length).toFixed(2)} each.` : "."),
    "",
    "## Missed",
    "",
    ...(missed.length ? missed.map((r) => `- \`${r.case}\`: ${r.missed.join(", ")} (${r.caught.length} of ${r.bugs} caught)`) : ["None."]),
    "",
    "## Not measured",
    "",
    ...(gone.length ? gone.map((r) => `- \`${r.case}\`: ${r.why}`) : ["None."]),
    "",
  ].join("\n");
}

const HELP = `bun wachiman-eval/run.ts --tier lite|mid|full --arm <provider:model@effort> --budget <usd>
  --budget <usd>       cap for the whole tier at list price, judges included (required unless --dry-run or --fetch)
  --case-budget <usd>  cap for one case (default 8)
  --judge <spec>       passed to wachiman eval run, for example claude-code:claude-sonnet-5-5 (default: its own)
  --jobs <n>           cases at the same time (default 3)
  --only <id,id>       only these cases of the tier
  --label <name>       folder name for the results (default: tier and arm)
  --data <dir>         clones, private suites and results (default $WACHIMAN_EVAL_DATA or ~/.cache/wachiman-eval)
  --wachiman <command> the engine to run (default "wachiman"), for example "bun /path/to/wachiman/src/cli.ts"
  --fetch              only download the commits
  --dry-run            check every case without a model call`;

async function sh(cmd: string[], opts: { cwd?: string; env?: Record<string, string | undefined> } = {}) {
  const p = Bun.spawn(cmd, { cwd: opts.cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...opts.env }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { out, err, code };
}

const reason = (err: string) => {
  const lines = err.trim().split("\n");
  return lines.find((l) => l.startsWith("wachiman:")) ?? lines.at(-1) ?? "";
};

/** Puts base..head of a case in a bare clone, with full blobs. A fork that is gone falls back to ReviewBench's own copy. */
async function fetchCase(dir: string, row: Row, c: SuiteCase): Promise<string | undefined> {
  const ready = async () => (await sh(["git", "-C", dir, "merge-base", "--is-ancestor", c.base, c.head])).code === 0;
  if (!existsSync(dir)) {
    await sh(["git", "init", "-q", "--bare", dir]);
    await sh(["git", "-C", dir, "remote", "add", "origin", `https://github.com/${row.repo}`]);
  }
  if (await ready()) return undefined;
  const from = [row.repo, ...(row.source === "reviewbench" ? [`review-bench/${row.repo.replace("/", "_")}`] : [])];
  let error = "";
  for (const repo of from) {
    for (const depth of [50, 400, 3200]) {
      const got = await sh(["git", "-C", dir, "fetch", "-q", "--no-tags", `--depth=${depth}`, `https://github.com/${repo}`, `${c.head}:refs/eval/${c.id}`]);
      if (got.code !== 0) {
        error = got.err.trim().slice(-200);
        break;
      }
      if (await ready()) return undefined;
      error = "the base commit is not in the history of the head commit";
    }
  }
  return error;
}

async function main(argv: string[]): Promise<number> {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i]!;
    if (name === "--dry-run" || name === "--fetch") flags.set(name, "1");
    else if (["--tier", "--arm", "--budget", "--case-budget", "--judge", "--jobs", "--only", "--label", "--data", "--wachiman"].includes(name) && argv[i + 1] !== undefined)
      flags.set(name, argv[++i]!);
    else return console.error(HELP), 2;
  }
  const tier = flags.get("--tier") as Tier;
  const arm = flags.get("--arm") ?? "";
  const live = !flags.has("--dry-run") && !flags.has("--fetch");
  const budget = Number(flags.get("--budget") ?? (live ? NaN : 1));
  const caseBudget = Number(flags.get("--case-budget") ?? 8);
  const jobs = Number(flags.get("--jobs") ?? 3);
  if (!TIERS.includes(tier) || !(budget > 0) || !(caseBudget > 0) || !(jobs >= 1) || (arm === "" && !flags.has("--fetch"))) return console.error(HELP), 2;

  const here = import.meta.dir;
  const data = resolve(flags.get("--data") ?? process.env.WACHIMAN_EVAL_DATA ?? join(homedir(), ".cache", "wachiman-eval"));
  const engine = (flags.get("--wachiman") ?? "wachiman").split(" ");
  const only = flags.get("--only")?.split(",");
  const rows = pick(readCases(join(here, "cases.tsv")), tier).filter((r) => only === undefined || only.includes(r.case));
  const label = flags.get("--label") ?? `${tier}-${arm.replace(/[^\w.-]+/g, "-")}`;
  const outDir = join(data, "runs", label);
  for (const dir of ["clones", "tmp", "one-case"]) mkdirSync(join(data, dir), { recursive: true });
  mkdirSync(outDir, { recursive: true });
  // Validation Bench asks that its text is not republished, so those suites and snapshots live only in the data folder.
  const localDirs: Record<string, string> = existsSync(join(data, "vb-dirs.json")) ? JSON.parse(readFileSync(join(data, "vb-dirs.json"), "utf8")) : {};
  const env = { TMPDIR: join(data, "tmp") };

  let spent = 0;
  let reserved = 0;
  const results: CaseResult[] = [];
  const locks = new Map<string, Promise<unknown>>();

  async function one(row: Row): Promise<CaseResult> {
    const empty = { case: row.case, source: row.source, group: row.group, resultToday: row.result_today, bugs: row.bugs, caught: [], missed: [], spentUsd: 0 };
    const slug = repoSlug(row.repo);
    const hidden = row.source === "validation-bench";
    const file = join(hidden ? data : here, "suites", `${slug}.json`);
    if (!existsSync(file)) return { ...empty, status: "unavailable", why: "its suite is not on this machine" };
    const c = (JSON.parse(readFileSync(file, "utf8")).cases as SuiteCase[]).find((x) => x.id === row.case);
    if (c === undefined) return { ...empty, status: "unavailable", why: "not in its suite file" };
    const dir = localDirs[`${slug}/${row.case}`] ?? join(data, "clones", slug);
    const before = locks.get(dir) ?? Promise.resolve();
    const fetching = before.then(() => fetchCase(dir, row, c));
    locks.set(dir, fetching);
    const problem = await fetching;
    if (problem !== undefined) return { ...empty, status: "unavailable", why: `could not get its commits: ${problem}` };
    if (flags.has("--fetch")) return { ...empty, status: "not_measured", why: "fetched only" };

    // Near the end of the budget, wait for running cases to give back what they did not use.
    while (live && reserved > 0 && budget - spent - reserved < caseBudget) await Bun.sleep(500);
    const cap = live ? Math.min(caseBudget, budget - spent - reserved) : caseBudget;
    if (live && cap < Math.min(1, caseBudget)) return { ...empty, status: "not_measured", why: "the budget for this run was used" };
    const suite = join(data, "one-case", `${row.case}.json`);
    writeFileSync(suite, JSON.stringify({ format: "wachiman.eval-cases/1", cases: [c] }));
    const judge = flags.has("--judge") ? ["--judge", flags.get("--judge")!] : [];
    reserved += cap;
    const run = await sh(
      [...engine, "eval", "run", "--suite", suite, "--arm", arm, "--split", "all", "--runs", "1", "--budget", cap.toFixed(2), "--format", "json", "--repo-dir", dir, ...judge, ...(live ? [] : ["--dry-run"])],
      { env },
    );
    reserved -= cap;
    writeFileSync(join(outDir, `${row.case}.log`), run.err);
    let summary: any;
    try {
      summary = JSON.parse(run.out);
    } catch {
      return { ...empty, status: "not_measured", why: `wachiman eval run failed (exit ${run.code}): ${reason(run.err)}` };
    }
    spent += summary.spentUsd ?? 0;
    if (!live) return { ...empty, status: "not_measured", why: summary.cached > 0 ? "dry run: already reviewed" : "dry run: ready" };
    const compare = await sh([...engine, "eval", "compare", "--run", summary.runId, "--suite", suite, "--format", "json", "--repo-dir", dir], { env });
    if (compare.code !== 0) return { ...empty, status: "not_measured", why: `wachiman eval compare failed: ${reason(compare.err)}`, spentUsd: summary.spentUsd };
    return readCompare(row, (c.bugs ?? []).map((b) => b.id), JSON.parse(compare.out), summary.spentUsd);
  }

  const queue = [...rows];
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let row = queue.shift(); row !== undefined; row = queue.shift()) {
        const r = await one(row);
        results.push(r);
        const what = r.status !== "measured" ? `${r.status}: ${r.why}` : r.group === "healthy" ? `healthy, ${r.comments} comments` : `${r.caught.length} of ${r.bugs} caught`;
        console.log(`[${results.length}/${rows.length}] ${r.case}: ${what} ($${spent.toFixed(2)} so far)`);
        if (live) writeFileSync(join(outDir, "results.json"), `${JSON.stringify({ tier, arm, judge: flags.get("--judge"), spentUsd: spent, results }, null, 1)}\n`);
      }
    }),
  );
  results.sort((a, b) => rows.findIndex((r) => r.case === a.case) - rows.findIndex((r) => r.case === b.case));
  if (live) {
    writeFileSync(join(outDir, "results.json"), `${JSON.stringify({ tier, arm, judge: flags.get("--judge"), spentUsd: spent, results }, null, 1)}\n`);
    writeFileSync(join(outDir, "report.md"), report(`wachiman-eval-${tier}, ${arm}`, results, flags.get("--judge")));
    console.log(`\nReport: ${join(outDir, "report.md")}`);
  }
  return results.some((r) => r.status === "unavailable") ? 1 : 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
