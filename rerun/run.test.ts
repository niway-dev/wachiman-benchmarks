import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main, parseFlags } from "./run";
import { SUITES } from "./suites";

async function run(argv: string[], env: Record<string, string | undefined> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(argv, { env: { HOME: process.env.HOME, ...env }, out: (l) => out.push(l), err: (l) => err.push(l) });
  return { code, out, err };
}

const git = (cwd: string, ...args: string[]) => {
  const p = Bun.spawnSync(["git", "-C", cwd, "-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...args]);
  if (p.exitCode !== 0) throw new Error(p.stderr.toString());
};

/** A clone with v0.1.0 (no ranker) and v9.0.0 (a ranker rule and its prompt file), so no test depends on the real engine. */
let root: string;
let clone: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "rerun-run-"));
  clone = join(root, "wachiman");
  mkdirSync(clone);
  git(clone, "init", "-q");
  writeFileSync(join(clone, "README.md"), "old\n");
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "old");
  git(clone, "tag", "v0.1.0");
  mkdirSync(join(clone, "src/ranker"), { recursive: true });
  writeFileSync(join(clone, "src/ranker/rule.ts"), "export const MINOR_THRESHOLD = 5.1;\n");
  writeFileSync(
    join(clone, "src/ranker/prompt.ts"),
    'export const PROMPT_VERSION = "nf2" as const;\nexport const RANKER_MODEL = "jev-1.14.0";\nexport const JEV_PRICES = {\n  "jev-1.14.0": { input: 0.042, output: 0 },\n};\n',
  );
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "ranker");
  git(clone, "tag", "v9.0.0");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("arguments", () => {
  test("parses every flag", () => {
    expect(
      parseFlags(["ranker", "--tier", "1", "--version", "v1.25.0", "--dry-run", "--cap-usd", "2", "--rescore", "--wachiman", "/w", "--out", "/o", "--states", "/s"]),
    ).toEqual({ suite: "ranker", tier: 1, version: "v1.25.0", dryRun: true, capUsd: 2, rescore: true, wachiman: "/w", out: "/o", states: "/s" });
  });

  test("parses the tier 3 flags", () => {
    expect(parseFlags(["ranker", "--tier", "3", "--version", "v1.25.0", "--only", "martian", "--demo-shop", "/d"])).toMatchObject({ tier: 3, only: "martian", demoShop: "/d" });
  });

  test.each([
    [[], "one suite expected"],
    [["ranker", "--version", "v1.25.0"], "--tier must be"],
    [["ranker", "--tier", "4", "--version", "v1.25.0"], "--tier must be"],
    [["ranker", "--tier", "1"], "--version"],
    [["ranker", "--tier", "1", "--version", "v1.25.0", "--bogus"], "bogus"],
    [["ranker", "--tier", "1", "--version", "v1.25.0", "--cap-usd", "0"], "--cap-usd"],
    [["nope", "--tier", "1", "--version", "v1.25.0"], "unknown suite"],
    [["constructor", "--tier", "1", "--version", "v1.25.0"], 'unknown suite "constructor"'],
    [["toString", "--tier", "1", "--version", "v1.25.0"], 'unknown suite "toString"'],
  ])("%p exits 2", async (argv, text) => {
    const r = await run(argv as string[]);
    expect(r.code).toBe(2);
    expect(r.err.join("\n")).toContain(text as string);
  });
});

describe("tiers not built yet", () => {
  test.each([3])("ranker tier %i says so and exits 2", async (tier) => {
    const r = await run(["ranker", "--tier", String(tier), "--version", "v1.25.0"]);
    expect(r).toMatchObject({ code: 2, out: [] });
    expect(r.err.join("\n")).toContain(`ranker tier ${tier} is not built yet`);
  });

  test("suites register in one place and ranker has tiers 1 and 2", () => {
    expect(Object.keys(SUITES)).toEqual(["ranker"]);
    expect(Object.keys(SUITES.ranker!.tiers)).toEqual(["1", "2"]);
  });
});

describe("a missing engine tag", () => {
  const never = () => join(tmpdir(), `rerun-never-${Math.random().toString(36).slice(2)}`);

  test("a tag the clone does not have exits 1 and says to fetch tags", async () => {
    const out = never();
    const r = await run(["ranker", "--tier", "1", "--version", "v8.8.8", "--wachiman", clone, "--out", out]);
    expect(r).toMatchObject({ code: 1, out: [] });
    expect(r.err).toEqual([`error: tag v8.8.8 not found in ${clone}; run \`git fetch --tags\` there`]);
    expect(existsSync(out)).toBe(false);
  });

  test("a clone that does not exist exits 1 and names the flag", async () => {
    const r = await run(["ranker", "--tier", "1", "--version", "v9.0.0", "--wachiman", join(root, "nope"), "--out", never()]);
    expect(r.code).toBe(1);
    expect(r.err).toEqual([`error: no wachiman clone at ${join(root, "nope")}; pass --wachiman <path> or set WACHIMAN_REPO`]);
  });

  test("a tag that exists but has no ranker exits 1 with the version it shipped in", async () => {
    const out = never();
    const r = await run(["ranker", "--tier", "1", "--version", "v0.1.0", "--wachiman", clone, "--out", out]);
    expect(r).toMatchObject({ code: 1, out: [] });
    expect(r.err).toEqual(["error: v0.1.0 has no ranker (it shipped in v1.25.0)"]);
    expect(existsSync(out)).toBe(false);
  });
});

describe("--dry-run never extracts or installs the engine", () => {
  test("plain dry run prints the plan and creates no engine directory", async () => {
    const cache = join(root, "cache-plain");
    const r = await run(["ranker", "--tier", "1", "--version", "v9.0.0", "--wachiman", clone, "--dry-run"], { WACHIMAN_RERUN_CACHE: cache });
    expect(r.code).toBe(0);
    expect(r.out.join("\n")).toContain("0 planned calls");
    expect(existsSync(cache)).toBe(false);
  });

  test("--dry-run --rescore plans from git, labels the figure as an estimate, and creates no engine directory", async () => {
    const cache = join(root, "cache-rescore");
    const states = join(root, "states.json");
    writeFileSync(states, JSON.stringify([1, 2, 3].map((id) => ({ run: "r", pr: "1", id, severity: "Consider", path: "a.ts", line: 1, title: "t", body: "b", code: null }))));
    const r = await run(["ranker", "--tier", "1", "--version", "v9.0.0", "--wachiman", clone, "--dry-run", "--rescore", "--states", states], {
      WACHIMAN_RERUN_CACHE: cache,
    });
    expect(r.code).toBe(0);
    expect(r.out.join("\n")).toMatch(/3 planned calls, estimated cost \$0\.0003 \(estimate before the engine is read/);
    expect(existsSync(join(cache, "engine"))).toBe(false);
    expect(existsSync(cache)).toBe(false);
  });
});

describe("the command line", () => {
  const cli = (args: string[]) => {
    const env: Record<string, string> = { ...(process.env as Record<string, string>) };
    delete env.TYPESAFE_API_KEY;
    const p = Bun.spawnSync(["bun", join(import.meta.dir, "run.ts"), ...args], { env });
    return { code: p.exitCode, stdout: p.stdout.toString(), stderr: p.stderr.toString() };
  };

  test("a dry run exits 0 and prints only the plan on stdout, and writes nothing", () => {
    const out = join(root, "cli-out");
    const p = cli(["ranker", "--tier", "1", "--version", "v9.0.0", "--wachiman", clone, "--dry-run", "--out", out]);
    expect(p.code).toBe(0);
    expect(p.stdout).toContain("0 planned calls");
    expect(existsSync(out)).toBe(false);
  });

  test("a tag before the ranker exits 1 with the message on stderr and nothing on stdout", () => {
    const p = cli(["ranker", "--tier", "1", "--version", "v0.1.0", "--wachiman", clone, "--out", join(root, "cli-out2")]);
    expect(p.code).toBe(1);
    expect(p.stdout).toBe("");
    expect(p.stderr.trim()).toBe("error: v0.1.0 has no ranker (it shipped in v1.25.0)");
  });
});
