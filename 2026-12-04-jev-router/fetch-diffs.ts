/**
 * Fetches, read-only through `gh`, the metadata of intro PRs outside the six daily lists and the
 * diff of every case, caches them outside the repository, and writes `cases.csv`.
 * Reruns cost nothing: a cached diff or a recorded error is never fetched again.
 *
 *   bun 2026-12-04-jev-router/fetch-diffs.ts [--concurrency 3]
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gh, ghJson, ghPaginate, pool } from "../scripts/gh.ts";
import {
  DIFF_DIR,
  META_DIR,
  OUT_DIR,
  REPO,
  buildCases,
  capFor,
  csvLine,
  ensureDir,
  prepareState,
  readDiff,
  readDiffError,
  type PrMeta,
} from "./lib.ts";

const args = process.argv.slice(2);
const concurrency = Number(args[args.indexOf("--concurrency") + 1]) || 3;

ensureDir(DIFF_DIR);
ensureDir(META_DIR);

interface PrFile {
  filename: string;
  status: string;
  patch?: string;
}

/** The diff endpoint refuses very large pull requests; rebuild a diff from the per-file patches. */
async function diffFromFiles(pr: number): Promise<{ ok: true; diff: string } | { ok: false; error: string }> {
  const r = await ghPaginate<PrFile>(`repos/${REPO}/pulls/${pr}/files?per_page=100`);
  if (!r.ok) return { ok: false, error: r.error };
  const parts = r.items.map((f) =>
    f.patch
      ? `diff --git a/${f.filename} b/${f.filename}\n--- a/${f.filename}\n+++ b/${f.filename}\n${f.patch}\n`
      : `diff --git a/${f.filename} b/${f.filename}\nBinary files differ (no patch from the API)\n`,
  );
  return { ok: true, diff: parts.join("") };
}

async function fetchDiff(pr: number): Promise<void> {
  const file = join(DIFF_DIR, `${pr}.diff`);
  const errFile = join(DIFF_DIR, `${pr}.err`);
  if (existsSync(file) || existsSync(errFile)) return;
  const r = await gh(["api", "--hostname", "github.com", "--allow-escape-sequences", "-H", "Accept: application/vnd.github.v3.diff", `repos/${REPO}/pulls/${pr}`]);
  if (r.ok && r.stdout.includes("diff --git ")) {
    writeFileSync(file, r.stdout);
    return;
  }
  if (r.ok) {
    writeFileSync(errFile, "empty diff\n");
    return;
  }
  // 406 or 422: too large for the diff endpoint. Fall back to the per-file patches.
  if (/HTTP (406|422)/.test(r.stderr)) {
    const f = await diffFromFiles(pr);
    if (f.ok && f.diff.includes("diff --git ")) {
      writeFileSync(file, f.diff);
      return;
    }
    writeFileSync(errFile, `diff endpoint refused; per-file fallback failed: ${f.ok ? "empty" : f.error}\n`);
    return;
  }
  // 404, 403 and the like are recorded as an answer; a transient failure was already retried by `gh`.
  writeFileSync(errFile, `${r.stderr.trim().split("\n")[0] ?? "fetch failed"}\n`);
}

async function fetchMeta(pr: number): Promise<void> {
  const file = join(META_DIR, `${pr}.json`);
  if (existsSync(file)) return;
  const r = await ghJson<PrMeta>(`repos/${REPO}/pulls/${pr}`);
  if (!r.ok) {
    console.error(`meta #${pr}: ${r.error.split("\n")[0]}`);
    return;
  }
  const v = r.value;
  const slim: PrMeta = {
    number: v.number,
    title: v.title,
    additions: v.additions,
    deletions: v.deletions,
    changed_files: v.changed_files,
    merged_at: v.merged_at,
  };
  writeFileSync(file, JSON.stringify(slim));
}

// 1. Metadata of the intro PRs that are not in the six daily lists.
const first = buildCases();
if (first.stats.missingMeta.length > 0) {
  console.error(`fetching metadata of ${first.stats.missingMeta.length} intro PRs outside the daily lists`);
  await pool(first.stats.missingMeta, concurrency, (pr) => fetchMeta(pr));
}
const { cases, stats } = buildCases();
if (stats.missingMeta.length > 0) console.error(`no metadata for: ${stats.missingMeta.join(", ")}`);

// 2. Diffs: positives first, then negatives.
const todo = [...cases].sort((a, b) => (a.label === b.label ? a.pr - b.pr : a.label === "positive" ? -1 : 1));
let done = 0;
const started = Date.now();
await pool(todo, concurrency, async (c) => {
  await fetchDiff(c.pr);
  done++;
  if (done % 50 === 0) console.error(`${done}/${todo.length} diffs, ${Math.round((Date.now() - started) / 1000)}s`);
});

// 3. cases.csv. `truncated` and `note` come from the cached diff, so the file is a pure function of the cache.
const header = [
  "pr", "label", "severity", "class", "escaped", "day", "split", "additions", "deletions", "changedFiles",
  "truncated", "in_window", "merged_at", "diff_status",
];
const lines = [csvLine(header)];
let truncatedCount = 0;
let failed = 0;
for (const c of [...cases].sort((a, b) => a.pr - b.pr)) {
  const diff = readDiff(c.pr);
  let truncated = "";
  let status = "ok";
  if (diff === null) {
    status = `failed: ${readDiffError(c.pr) ?? "not fetched"}`;
    failed++;
  } else {
    const p = prepareState(c.title, diff, capFor(c.pr));
    truncated = p.truncated ? "true" : "false";
    if (p.truncated) truncatedCount++;
    if (p.files === 0) status = "no files in diff";
  }
  lines.push(
    csvLine([
      c.pr, c.label, c.severity ?? "", c.cls, c.escaped === null ? "" : c.escaped, c.day, c.split,
      c.additions, c.deletions, c.changedFiles, truncated, c.inWindow, c.mergedAt, status,
    ]),
  );
}
writeFileSync(join(OUT_DIR, "cases.csv"), lines.join("\n") + "\n");
console.error(
  `cases.csv: ${cases.length} cases (${cases.filter((c) => c.label === "positive").length} positive, ` +
    `${stats.negatives} negative), ${truncatedCount} truncated, ${failed} without a diff`,
);
