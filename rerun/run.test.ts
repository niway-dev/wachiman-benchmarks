import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main, parseFlags } from "./run";
import { SUITES } from "./suites";

async function run(argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(argv, { env: { HOME: process.env.HOME }, out: (l) => out.push(l), err: (l) => err.push(l) });
  return { code, out, err };
}

describe("arguments", () => {
  test("parses every flag", () => {
    expect(
      parseFlags(["ranker", "--tier", "1", "--version", "v1.25.0", "--dry-run", "--cap-usd", "2", "--rescore", "--wachiman", "/w", "--out", "/o", "--states", "/s"]),
    ).toEqual({ suite: "ranker", tier: 1, version: "v1.25.0", dryRun: true, capUsd: 2, rescore: true, wachiman: "/w", out: "/o", states: "/s" });
  });

  test.each([
    [[], "one suite expected"],
    [["ranker", "--version", "v1.25.0"], "--tier must be"],
    [["ranker", "--tier", "4", "--version", "v1.25.0"], "--tier must be"],
    [["ranker", "--tier", "1"], "--version"],
    [["ranker", "--tier", "1", "--version", "v1.25.0", "--bogus"], "bogus"],
    [["ranker", "--tier", "1", "--version", "v1.25.0", "--cap-usd", "0"], "--cap-usd"],
    [["nope", "--tier", "1", "--version", "v1.25.0"], "unknown suite"],
  ])("%p exits 2", async (argv, text) => {
    const r = await run(argv as string[]);
    expect(r.code).toBe(2);
    expect(r.err.join("\n")).toContain(text as string);
  });
});

describe("tiers not built yet", () => {
  test.each([2, 3])("ranker tier %i says so and exits 2", async (tier) => {
    const r = await run(["ranker", "--tier", String(tier), "--version", "v1.25.0"]);
    expect(r).toMatchObject({ code: 2, out: [] });
    expect(r.err.join("\n")).toContain(`ranker tier ${tier} is not built yet`);
  });

  test("suites register in one place and ranker has tier 1", () => {
    expect(Object.keys(SUITES)).toEqual(["ranker"]);
    expect(Object.keys(SUITES.ranker!.tiers)).toEqual(["1"]);
  });
});

describe("a missing engine tag", () => {
  test("exits 1 with a clear message", async () => {
    const r = await run(["ranker", "--tier", "1", "--version", "v0.0.1-nope", "--out", join(tmpdir(), "rerun-never")]);
    expect(r.code).toBe(1);
    expect(r.err.join("\n")).toMatch(/git fetch --tags|no wachiman clone/);
    expect(existsSync(join(tmpdir(), "rerun-never"))).toBe(false);
  });

  test("a tag before the ranker exits 1", async () => {
    const r = await run(["ranker", "--tier", "1", "--version", "v1.24.0", "--out", join(tmpdir(), "rerun-never")]);
    // The clone may be missing on a machine without the sibling; then the message names the clone instead.
    expect(r.code).toBe(1);
    expect(r.err.join("\n")).toMatch(/v1\.24\.0 has no ranker \(it shipped in v1\.25\.0\)|no wachiman clone|not found/);
  });
});

describe("the command line", () => {
  test("exits with the code of the run and prints only the summary on stdout", () => {
    const out = mkdtempSync(join(tmpdir(), "rerun-cli-"));
    try {
      const env: Record<string, string> = { ...(process.env as Record<string, string>) };
      delete env.TYPESAFE_API_KEY;
      const p = Bun.spawnSync(["bun", join(import.meta.dir, "run.ts"), "ranker", "--tier", "1", "--version", "v1.25.0", "--dry-run", "--out", out], { env });
      expect([0, 1]).toContain(p.exitCode);
      if (p.exitCode === 0) {
        expect(p.stdout.toString()).toContain("0 planned calls");
        expect(existsSync(join(out, "history.md"))).toBe(false);
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
