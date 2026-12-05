/**
 * The engine at a tag. A replay must measure the code that shipped, so the tag is read with `git archive` from a
 * local clone of the engine repository, installed once, and imported from the extract by absolute path.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Engine, type Env, ExitError } from "./types";

export const FIRST_RANKER_TAG = "v1.25.0";
const MARKER = ".rerun-engine-ok";
/** A file every engine with a ranker has. */
const RANKER_FILE = "src/ranker/rule.ts";
/** Starts with a letter or digit so it can never be read as a git option; no slash, so it is one folder name. */
const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._+-]*$/;

export interface EngineOptions {
  tag: string;
  /** `--wachiman`. */
  wachiman?: string;
  env: Env;
  /** Root of the machine-local caches; the extracts live in `<cacheRoot>/engine/<tag>/`. */
  cacheRoot: string;
  /** Root of this repository (or worktree), used to find the sibling clone. */
  benchmarksRoot: string;
  /** A ready extract, for tests. Skips git and install. */
  dir?: string;
}

const git = (cwd: string, args: string[]) => {
  const p = Bun.spawnSync(["git", "-C", cwd, ...args], { stdout: "pipe", stderr: "pipe" });
  return { ok: p.exitCode === 0, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};

/** A sibling repository of this one (`wachiman`, `wachiman-demo-shop`), seen from the main checkout or any worktree. */
export function siblingDir(benchmarksRoot: string, name: string): string {
  // The common git dir is `<main checkout>/.git` from the main checkout and from any of its worktrees, so its
  // grandparent is the folder that holds the sibling. A worktree's own parent is not.
  const common = git(benchmarksRoot, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  const base = common.ok ? dirname(dirname(common.out)) : dirname(benchmarksRoot);
  return join(base, name);
}

/** Flag, then `WACHIMAN_REPO`, then the `wachiman` sibling of the repository that holds the benchmarks. */
export function cloneDir(o: Pick<EngineOptions, "wachiman" | "env" | "benchmarksRoot">): string {
  if (o.wachiman) return o.wachiman;
  if (o.env.WACHIMAN_REPO) return o.env.WACHIMAN_REPO;
  return siblingDir(o.benchmarksRoot, "wachiman");
}

export interface Located {
  tag: string;
  commit: string;
  /** The clone to extract from; absent when `dir` was given. */
  clone?: string;
  dir?: string;
}

const noRanker = (tag: string) => new ExitError(1, `${tag} has no ranker (it shipped in ${FIRST_RANKER_TAG})`);

/** Checks the tag and its ranker without extracting anything. */
export function locateEngine(o: EngineOptions): Located {
  if (!TAG_PATTERN.test(o.tag)) throw new ExitError(2, `"${o.tag}" is not a valid tag name (for example v1.25.0)`);
  if (o.dir) {
    if (!existsSync(join(o.dir, RANKER_FILE))) throw noRanker(o.tag);
    return { tag: o.tag, commit: "fixture", dir: o.dir };
  }
  const clone = cloneDir(o);
  if (!git(clone, ["rev-parse", "--git-dir"]).ok)
    throw new ExitError(1, `no wachiman clone at ${clone}; pass --wachiman <path> or set WACHIMAN_REPO`);
  // Only a tag: a branch name or an abbreviated SHA with the same text must not resolve.
  const rev = git(clone, ["rev-parse", "--verify", `refs/tags/${o.tag}^{commit}`]);
  if (!rev.ok) throw new ExitError(1, `tag ${o.tag} not found in ${clone}; run \`git fetch --tags\` there`);
  if (!git(clone, ["cat-file", "-e", `${rev.out}:${RANKER_FILE}`]).ok) throw noRanker(o.tag);
  return { tag: o.tag, commit: rev.out, clone };
}

/** One file of the engine at the tag, read without extracting or installing anything; undefined when it is not there. */
export function readEngineFile(o: EngineOptions, path: string): string | undefined {
  const found = locateEngine(o);
  if (found.dir) {
    const file = join(found.dir, path);
    return existsSync(file) ? readFileSync(file, "utf8") : undefined;
  }
  const p = Bun.spawnSync(["git", "-C", found.clone!, "show", `${found.commit}:${path}`], { stdout: "pipe", stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString() : undefined;
}

/** Extracts the tag into the cache and installs it, once; a marker holding the commit says it is done. */
export async function resolveEngine(o: EngineOptions): Promise<Engine> {
  const found = locateEngine(o);
  if (found.dir) return { tag: found.tag, commit: found.commit, dir: found.dir };
  const dir = join(o.cacheRoot, "engine", o.tag);
  const marker = join(dir, MARKER);
  const ready = () => existsSync(marker) && readFileSync(marker, "utf8").trim() === found.commit;
  const result = { tag: o.tag, commit: found.commit, dir };
  if (ready()) return result;

  // A tag with a lockfile installs frozen to it, so a replay never runs on dependencies resolved today. A tag without
  // one (v1.25.0 ships none; its package.json pins exact versions) installs from package.json, and says so.
  const clone = found.clone!;
  const locked = ["bun.lock", "bun.lockb"].some((f) => git(clone, ["cat-file", "-e", `${found.commit}:${f}`]).ok);
  if (!locked) process.stderr.write(`${o.tag} has no bun.lock; installing its dependencies from package.json\n`);

  // Extracted and installed in a directory of its own, then renamed into place, so two runs for the same tag never
  // write into the same folder. If the other run finished first, its extract is used and this one is discarded.
  const temp = `${dir}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 10)}`;
  const tarball = `${temp}.tar`;
  rmSync(temp, { recursive: true, force: true });
  mkdirSync(temp, { recursive: true });
  try {
    const archive = Bun.spawnSync(["git", "-C", clone, "archive", "--format=tar", "-o", tarball, found.commit], { stderr: "pipe" });
    if (archive.exitCode !== 0) throw new ExitError(1, `git archive ${found.commit} failed: ${archive.stderr.toString().trim()}`);
    const untar = Bun.spawnSync(["tar", "-xf", tarball, "-C", temp], { stderr: "pipe" });
    if (untar.exitCode !== 0) throw new ExitError(1, `tar failed: ${untar.stderr.toString().trim()}`);
    const install = Bun.spawnSync(["bun", "install", ...(locked ? ["--frozen-lockfile"] : [])], { cwd: temp, stdout: "pipe", stderr: "pipe" });
    if (install.exitCode !== 0) throw new ExitError(1, `bun install in ${temp} failed: ${install.stderr.toString().trim().slice(-400)}`);
    writeFileSync(join(temp, MARKER), `${found.commit}\n`);
    if (ready()) return result;
    // A directory without a valid marker is a leftover of a failed run.
    rmSync(dir, { recursive: true, force: true });
    try {
      renameSync(temp, dir);
    } catch (e) {
      if (ready()) return result;
      throw e;
    }
    return result;
  } finally {
    rmSync(tarball, { force: true });
    rmSync(temp, { recursive: true, force: true });
  }
}
