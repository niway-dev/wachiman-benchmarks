import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ExitError } from "./types";
import { cloneDir, locateEngine, resolveEngine } from "./engine";

const git = (cwd: string, ...args: string[]) => {
  const p = Bun.spawnSync(["git", "-C", cwd, "-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...args]);
  if (p.exitCode !== 0) throw new Error(p.stderr.toString());
  return p.stdout.toString().trim();
};

let root: string;
let clone: string;
let cache: string;
const sha = {} as Record<string, string>;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "rerun-engine-"));
  clone = join(root, "wachiman");
  cache = join(root, "cache");
  mkdirSync(clone);
  git(clone, "init", "-q");
  writeFileSync(join(clone, "package.json"), '{"name":"fixture-engine","private":true}\n');
  writeFileSync(join(clone, "README.md"), "old\n");
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "old");
  git(clone, "tag", "v0.1.0");
  mkdirSync(join(clone, "src/ranker"), { recursive: true });
  writeFileSync(join(clone, "src/ranker/rule.ts"), "export const MINOR_THRESHOLD = 5.1;\n");
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "ranker, no lockfile");
  git(clone, "tag", "v8.0.0");
  // A lockfile needs one dependency; a local `file:` one resolves without a network.
  mkdirSync(join(clone, "dep"));
  writeFileSync(join(clone, "dep/package.json"), '{"name":"dep","version":"1.0.0"}\n');
  writeFileSync(join(clone, "package.json"), '{"name":"fixture-engine","private":true,"dependencies":{"dep":"file:./dep"}}\n');
  writeFileSync(join(clone, ".gitignore"), "node_modules\n");
  const install = Bun.spawnSync(["bun", "install"], { cwd: clone });
  if (install.exitCode !== 0) throw new Error(install.stderr.toString());
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "lockfile");
  git(clone, "tag", "v9.0.0");
  sha.v9 = git(clone, "rev-parse", "v9.0.0^{commit}");
});

// Each test gets its own cache, so none depends on what an earlier one left behind.
beforeEach(() => {
  cache = mkdtempSync(join(tmpdir(), "rerun-engine-cache-"));
});

afterEach(() => rmSync(cache, { recursive: true, force: true }));

afterAll(() => rmSync(root, { recursive: true, force: true }));

const opts = (tag: string, extra: object = {}) => ({ tag, env: {}, cacheRoot: cache, benchmarksRoot: root, wachiman: clone, ...extra });

describe("clone location", () => {
  test("the flag wins over the environment, which wins over the sibling", () => {
    expect(cloneDir({ wachiman: "/a", env: { WACHIMAN_REPO: "/b" }, benchmarksRoot: root })).toBe("/a");
    expect(cloneDir({ env: { WACHIMAN_REPO: "/b" }, benchmarksRoot: root })).toBe("/b");
  });

  test("the default is the wachiman sibling of the repository, seen from a worktree too", () => {
    const repo = join(root, "bench");
    mkdirSync(repo);
    git(repo, "init", "-q");
    git(repo, "commit", "-q", "--allow-empty", "-m", "x");
    const wt = join(repo, ".claude/worktrees/w");
    git(repo, "worktree", "add", "-q", wt, "-b", "w");
    expect(cloneDir({ env: {}, benchmarksRoot: repo })).toBe(join(root, "wachiman"));
    expect(cloneDir({ env: {}, benchmarksRoot: wt })).toBe(join(root, "wachiman"));
  });
});

describe("locateEngine", () => {
  test("resolves the commit of an existing tag", () => {
    expect(locateEngine(opts("v9.0.0")).commit).toBe(sha.v9);
  });

  test("a branch name or an abbreviated SHA is not a tag", () => {
    git(clone, "branch", "feature-x", "v9.0.0");
    expect(() => locateEngine(opts("feature-x"))).toThrow(/tag feature-x not found/);
    expect(() => locateEngine(opts(sha.v9!.slice(0, 10)))).toThrow(/not found/);
    expect(() => locateEngine(opts("main"))).toThrow(/not found/);
  });

  test("a missing tag exits 1 and suggests fetching tags", () => {
    expect(() => locateEngine(opts("v8.8.8"))).toThrow(/git fetch --tags/);
    try {
      locateEngine(opts("v8.8.8"));
    } catch (e) {
      expect((e as ExitError).code).toBe(1);
    }
  });

  test("a missing clone exits 1 and names the flag", () => {
    expect(() => locateEngine(opts("v9.0.0", { wachiman: join(root, "nope") }))).toThrow(/--wachiman/);
  });

  test("a tag before the ranker exits 1 with the version it shipped in", () => {
    expect(() => locateEngine(opts("v0.1.0"))).toThrow("v0.1.0 has no ranker (it shipped in v1.25.0)");
  });

  test("a tag that is not a plain version is refused before it reaches git", () => {
    expect(() => locateEngine(opts("--output=/x"))).toThrow(/not a valid tag/);
    expect(() => locateEngine(opts("../x"))).toThrow(/not a valid tag/);
  });

  test("a pre-extracted directory is used as it is", () => {
    const dir = join(root, "fixture-engine");
    mkdirSync(join(dir, "src/ranker"), { recursive: true });
    writeFileSync(join(dir, "src/ranker/rule.ts"), "");
    expect(locateEngine(opts("v1.0.0", { dir }))).toMatchObject({ dir, commit: "fixture" });
    expect(() => locateEngine(opts("v1.0.0", { dir: join(root, "empty") }))).toThrow(/has no ranker/);
  });
});

describe("resolveEngine", () => {
  test("extracts the tag, installs, and writes a marker with the commit", async () => {
    const e = await resolveEngine(opts("v9.0.0"));
    expect(e).toEqual({ tag: "v9.0.0", commit: sha.v9, dir: join(cache, "engine/v9.0.0") });
    expect(readFileSync(join(e.dir, "src/ranker/rule.ts"), "utf8")).toContain("5.1");
    expect(readFileSync(join(e.dir, ".rerun-engine-ok"), "utf8").trim()).toBe(sha.v9);
  }, 30_000);

  test("installs frozen: the tag's lockfile is what is installed", async () => {
    await resolveEngine(opts("v9.0.0"));
    expect(existsSync(join(cache, "engine/v9.0.0/bun.lock"))).toBe(true);
    expect(existsSync(join(cache, "engine/v9.0.0/node_modules/dep"))).toBe(true);
  }, 30_000);

  test("a tag without a lockfile installs from package.json", async () => {
    const e = await resolveEngine(opts("v8.0.0"));
    expect(existsSync(join(e.dir, "src/ranker/rule.ts"))).toBe(true);
    expect(existsSync(join(e.dir, "bun.lock"))).toBe(false);
  }, 30_000);

  test("a marker with the same commit skips the extraction", async () => {
    const dir = join(cache, "engine/v9.0.0");
    await resolveEngine(opts("v9.0.0"));
    writeFileSync(join(dir, "kept.txt"), "x");
    await resolveEngine(opts("v9.0.0"));
    expect(existsSync(join(dir, "kept.txt"))).toBe(true);
  }, 30_000);

  test("without a marker the directory is extracted again", async () => {
    const dir = join(cache, "engine/v9.0.0");
    await resolveEngine(opts("v9.0.0"));
    writeFileSync(join(dir, "kept.txt"), "x");
    rmSync(join(dir, ".rerun-engine-ok"));
    await resolveEngine(opts("v9.0.0"));
    expect(existsSync(join(dir, "kept.txt"))).toBe(false);
    expect(existsSync(join(dir, ".rerun-engine-ok"))).toBe(true);
  }, 30_000);

  test("two runs for the same tag at once both get a valid extract and leave no temporary directory", async () => {
    const [a, b] = await Promise.all([resolveEngine(opts("v8.0.0")), resolveEngine(opts("v8.0.0"))]);
    expect(a).toEqual(b);
    expect(readFileSync(join(a.dir, ".rerun-engine-ok"), "utf8").trim()).toBe(a.commit);
    expect(readdirSync(join(cache, "engine"))).toEqual(["v8.0.0"]);
  }, 30_000);

  test("a pre-extracted directory skips git and install", async () => {
    const dir = join(root, "fixture-engine");
    expect(await resolveEngine(opts("v1.0.0", { dir }))).toEqual({ tag: "v1.0.0", commit: "fixture", dir });
    expect(existsSync(join(dir, ".rerun-engine-ok"))).toBe(false);
  }, 30_000);
});
