/**
 * Step 2: one request per hunk of the code files of resolved positive PRs, the three v2 questions
 * unchanged. State = PR title, file path, the file header lines and that one hunk. Cached on disk
 * per (pr, file, hunk); answers.hunks.csv is rewritten at the end.
 *
 *   TYPESAFE_API_KEY_FILE=<file holding the key> bun 2026-12-04-jev-router/hunks/ask-jev-hunks.ts \
 *     [--dry] [--limit N] [--cap-tokens 16000000] [--concurrency 4] [--min-code-files 0]
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pool } from "../../scripts/gh.ts";
import { USD_PER_MILLION_INPUT_TOKENS, apiKey, callJev, type CachedAnswer } from "../ask-jev.ts";
import { loadPromptsV2, planFiles } from "../ask-jev-files.ts";
import { ANSWER_DIR, CACHE_DIR, CAP_LADDER, MODEL, OUT_DIR, csvLine, ensureDir, estimateTokens, parseCsv, prepareState, readDiff } from "../lib.ts";
import { splitHunks, type Hunk } from "./hunk-lib.ts";

const HERE = import.meta.dir;
export const HUNK_DIR = join(ANSWER_DIR, "k9-danger-hunks.v2");
const key1 = (path: string, i: number) => createHash("sha1").update(`${path}#${i}`).digest("hex").slice(0, 12);
export const hunkAnswerFile = (pr: number, path: string, i: number) => join(HUNK_DIR, String(pr), `${key1(path, i)}.json`);

export interface HunkAnswer extends Omit<CachedAnswer, "arm"> {
  file: string;
  hunk: number;
  header: string;
  added: number;
  deleted: number;
  ceilingTokens: number;
}

export const hunkDiff = (path: string, h: Hunk) => `diff --git a/${path} b/${path}\n${h.fileHeader}\n${h.header}\n${h.lines.join("\n")}\n`;

export function readHunkAnswers(): HunkAnswer[] {
  const all: HunkAnswer[] = [];
  if (!existsSync(HUNK_DIR)) return all;
  for (const d of readdirSync(HUNK_DIR)) for (const f of readdirSync(join(HUNK_DIR, d))) all.push(JSON.parse(readFileSync(join(HUNK_DIR, d, f), "utf8")));
  return all;
}

const loadTitle = (pr: number): string => {
  const f = join(CACHE_DIR, "meta", `${pr}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")).title ?? "") : "";
};

/** Resolved positive PRs and their already-asked code files, as one job per hunk. */
export function targets(minCodeFiles: number) {
  const resolved = new Set(parseCsv(readFileSync(join(HERE, "bug-hunks.csv"), "utf8")).map((r) => Number(r.pr)));
  const askedFiles = new Map<number, Set<string>>();
  for (const r of parseCsv(readFileSync(join(OUT_DIR, "answers.v2.csv"), "utf8"))) {
    const pr = Number(r.pr);
    if (!resolved.has(pr)) continue;
    if (!askedFiles.has(pr)) askedFiles.set(pr, new Set());
    askedFiles.get(pr)!.add(r.file);
  }
  const jobs: { pr: number; title: string; path: string; h: Hunk }[] = [];
  for (const [pr, files] of [...askedFiles].sort((a, b) => a[0] - b[0])) {
    if (files.size < minCodeFiles) continue;
    const diff = readDiff(pr);
    if (!diff) continue;
    const title = loadTitle(pr);
    for (const f of planFiles(diff).asked) {
      if (!files.has(f.path)) continue;
      const text = f.rawDiff.split("\n").filter((l) => !l.startsWith("diff --git ")).join("\n").trimEnd();
      for (const h of splitHunks(text)) jobs.push({ pr, title, path: f.path, h });
    }
  }
  return jobs;
}

const CSV_HEADER = ["pr", "file", "hunk", "added", "deleted", "question", "value", "confidence", "input_tokens", "latency_ms", "truncated"];
export function exportCsv() {
  const lines = [csvLine(CSV_HEADER)];
  const recs = readHunkAnswers().sort((a, b) => a.pr - b.pr || a.file.localeCompare(b.file) || a.hunk - b.hunk);
  for (const a of recs) {
    if (a.error) continue;
    let first = true;
    for (const [q, ans] of Object.entries(a.answers ?? {})) {
      lines.push(csvLine([a.pr, a.file, a.hunk, a.added, a.deleted, q, ans.score as number, ans.confidence as number, first ? (a.usage?.input_tokens ?? "") : "", first ? (a.latencyMs ?? "") : "", a.truncated]));
      first = false;
    }
  }
  writeFileSync(join(HERE, "answers.hunks.csv"), lines.join("\n") + "\n");
  return lines.length - 1;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (n: string) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dry = args.includes("--dry");
  const limit = flag("--limit") ? Number(flag("--limit")) : Infinity;
  const capTokens = Number(flag("--cap-tokens") ?? 16_000_000);
  const concurrency = Number(flag("--concurrency") ?? 4);
  const minFiles = Number(flag("--min-code-files") ?? 0);
  const questions = loadPromptsV2().arms["k9-danger"]!.questions;
  const overhead = estimateTokens(JSON.stringify(questions)) + 60;
  const all = targets(minFiles);
  const prs = [...new Set(all.map((j) => j.pr))].slice(0, limit);
  const jobs = all.filter((j) => prs.includes(j.pr));
  let est = 0;
  for (const j of jobs) est += prepareState(j.title, hunkDiff(j.path, j.h), CAP_LADDER[0]!).estTokens + overhead;
  console.error(`${prs.length} PRs, ${jobs.length} hunks; estimated ${est} input tokens = $${((est * USD_PER_MILLION_INPUT_TOKENS) / 1e6).toFixed(3)}`);
  if (dry) process.exit(0);

  const k = apiKey();
  ensureDir(HUNK_DIR);
  const stopAt = Math.floor(capTokens * 0.99);
  let spent = readHunkAnswers().reduce((n, a) => n + (a.usage?.input_tokens ?? 0), 0);
  let reserved = 0, stopped = false, requests = 0, cached = 0, failed = 0, rejected = 0;
  let fatal: Error | null = null;
  console.error(`model ${MODEL}, cap ${capTokens}, already spent ${spent}`);
  await pool(jobs, concurrency, async (j) => {
    if (stopped || fatal) return;
    const out = hunkAnswerFile(j.pr, j.path, j.h.index);
    if (existsSync(out)) { cached++; return; }
    ensureDir(join(HUNK_DIR, String(j.pr)));
    for (let rung = 0; rung < CAP_LADDER.length; rung++) {
      const ceiling = CAP_LADDER[rung]!;
      const prep = prepareState(j.title, hunkDiff(j.path, j.h), ceiling);
      const reserve = Math.ceil((prep.estTokens + overhead) * 1.4 + 800);
      if (spent + reserved + reserve > stopAt) { stopped = true; return; }
      reserved += reserve;
      let result: Awaited<ReturnType<typeof callJev>> | null;
      try {
        result = await callJev(k, prep.state, questions).catch((e: Error) => { fatal = e; return null; });
      } finally { reserved -= reserve; }
      if (!result) return;
      requests++;
      const base = { pr: j.pr, file: j.path, hunk: j.h.index, header: j.h.header, added: j.h.added, deleted: j.h.deleted, promptVersion: "v2-hunk", model: MODEL, truncated: prep.truncated, ceilingTokens: ceiling };
      if (result.kind === "ok") {
        writeFileSync(out, JSON.stringify({ ...base, latencyMs: result.latencyMs, usage: result.body.usage, answers: result.body.answers } satisfies HunkAnswer));
        spent += result.body.usage?.input_tokens ?? 0;
        return;
      }
      if (result.kind === "rejected" && /max_tokens_exceeded/.test(result.body) && rung < CAP_LADDER.length - 1) continue;
      if (result.kind === "rejected") {
        rejected++;
        writeFileSync(out, JSON.stringify({ ...base, error: { status: result.status, body: result.body } } satisfies HunkAnswer));
      } else failed++;
      return;
    }
  });
  const rows = exportCsv();
  console.error(`done: ${requests} requests, ${cached} cached, ${rejected} rejected, ${failed} gave up, ${stopped ? "STOPPED at cap" : "no stop"}; spent ${spent} input tokens = $${((spent * USD_PER_MILLION_INPUT_TOKENS) / 1e6).toFixed(4)}; ${rows} rows`);
  if (fatal) { console.error(String((fatal as Error).message)); process.exit(1); }
}
