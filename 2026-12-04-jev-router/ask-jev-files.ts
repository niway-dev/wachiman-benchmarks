/**
 * Version 2 of the Jev router eval: one request per changed code file, three `k9-danger` questions
 * each. The state is the pull request title, the file path and that file's cleaned diff. Answers are
 * cached on disk, one JSON per pull request and file, so a rerun never pays twice.
 *
 *   TYPESAFE_API_KEY_FILE=<file holding the key> bun 2026-12-04-jev-router/ask-jev-files.ts \
 *     [--dry] [--limit N] [--cap-tokens 30000000] [--concurrency 4]
 *
 * `--dry` sends nothing: it counts files and estimates tokens. `--limit N` takes the first N pull
 * requests of the seeded send order. `answers.v2.csv` is rewritten at the end of every run.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pool } from "../scripts/gh.ts";
import { USD_PER_MILLION_INPUT_TOKENS, apiKey, callJev, type CachedAnswer } from "./ask-jev.ts";
import {
  ANSWER_DIR,
  CAP_LADDER,
  MODEL,
  OUT_DIR,
  buildCases,
  csvLine,
  ensureDir,
  estimateTokens,
  parseDiff,
  prepareState,
  readDiff,
  sendOrder,
} from "./lib.ts";

export const ARM = "k9-danger";
export const V2_DIR = join(ANSWER_DIR, `${ARM}-files.v2`);
export const MIN_CHANGED_LINES = 3;

interface PromptsV2 {
  version: string;
  model: string;
  arms: Record<string, { questions: Record<string, unknown> }>;
}
export const loadPromptsV2 = (): PromptsV2 => JSON.parse(readFileSync(join(OUT_DIR, "prompts.v2.json"), "utf8"));

export interface PlannedFile {
  path: string;
  added: number;
  deleted: number;
  rawDiff: string;
}
export interface Plan {
  asked: PlannedFile[];
  skipped: { path: string; reason: string }[];
}

const MARKDOWN = /\.(md|mdx|markdown)$/i;

/** Splits a cleaned PR diff into the files worth a request, and says why each other file is skipped. */
export function planFiles(diff: string): Plan {
  const asked: PlannedFile[] = [];
  const skipped: Plan["skipped"] = [];
  for (const f of parseDiff(diff)) {
    if (f.dropped) skipped.push({ path: f.path, reason: f.dropped });
    else if (MARKDOWN.test(f.path)) skipped.push({ path: f.path, reason: "markdown" });
    else if (f.added + f.deleted < MIN_CHANGED_LINES) skipped.push({ path: f.path, reason: `under ${MIN_CHANGED_LINES} changed lines` });
    else asked.push({ path: f.path, added: f.added, deleted: f.deleted, rawDiff: `diff --git a/${f.path} b/${f.path}\n${f.text}\n` });
  }
  return { asked, skipped };
}

/** Same truncation as v1 (`prepareState`), applied to the single file. */
export function stateFor(title: string, f: PlannedFile, ceiling: number) {
  return prepareState(title, f.rawDiff, ceiling);
}

const fileKey = (path: string) => createHash("sha1").update(path).digest("hex").slice(0, 12);
export const answerFile = (pr: number, path: string) => join(V2_DIR, String(pr), `${fileKey(path)}.json`);

export interface FileAnswer extends Omit<CachedAnswer, "arm"> {
  file: string;
  added: number;
  deleted: number;
  ceilingTokens: number;
}

export function spentTokensV2(): number {
  let total = 0;
  if (!existsSync(V2_DIR)) return 0;
  for (const d of readdirSync(V2_DIR)) {
    for (const f of readdirSync(join(V2_DIR, d))) {
      total += (JSON.parse(readFileSync(join(V2_DIR, d, f), "utf8")) as FileAnswer).usage?.input_tokens ?? 0;
    }
  }
  return total;
}

const CSV_HEADER = ["pr", "file", "added", "deleted", "question", "value", "confidence", "input_tokens", "latency_ms", "truncated"];

export function exportCsv(): number {
  const lines = [csvLine(CSV_HEADER)];
  let n = 0;
  if (existsSync(V2_DIR)) {
    for (const d of readdirSync(V2_DIR).sort((a, b) => Number(a) - Number(b))) {
      const recs = readdirSync(join(V2_DIR, d)).map((f) => JSON.parse(readFileSync(join(V2_DIR, d, f), "utf8")) as FileAnswer);
      for (const a of recs.sort((x, y) => x.file.localeCompare(y.file))) {
        const base = [a.pr, a.file, a.added, a.deleted];
        if (a.error) {
          lines.push(csvLine([...base, "_error", `rejected ${a.error.status}: ${a.error.body.replace(/\s+/g, " ")}`, "", "", "", a.truncated]));
          continue;
        }
        let first = true;
        for (const [q, ans] of Object.entries(a.answers ?? {})) {
          lines.push(csvLine([...base, q, ans.score as number, ans.confidence as number, first ? (a.usage?.input_tokens ?? "") : "", first ? (a.latencyMs ?? "") : "", a.truncated]));
          first = false;
          n++;
        }
      }
    }
  }
  writeFileSync(join(OUT_DIR, "answers.v2.csv"), lines.join("\n") + "\n");
  return n;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dry = args.includes("--dry");
  const limit = flag("--limit") ? Number(flag("--limit")) : Infinity;
  const capTokens = Number(flag("--cap-tokens") ?? 30_000_000);
  const concurrency = Number(flag("--concurrency") ?? 4);
  const questions = loadPromptsV2().arms[ARM]!.questions;
  const overhead = estimateTokens(JSON.stringify(questions)) + 60;

  const { cases } = buildCases();
  const order = sendOrder(cases)
    .filter((c) => readDiff(c.pr) !== null)
    .slice(0, limit);

  type Job = { pr: number; title: string; f: PlannedFile };
  const jobs: Job[] = [];
  let skippedFiles = 0;
  const skipReasons = new Map<string, number>();
  let truncatedFiles = 0;
  let estTotal = 0;
  for (const c of order) {
    const plan = planFiles(readDiff(c.pr)!);
    skippedFiles += plan.skipped.length;
    for (const s of plan.skipped) skipReasons.set(s.reason, (skipReasons.get(s.reason) ?? 0) + 1);
    for (const f of plan.asked) {
      jobs.push({ pr: c.pr, title: c.title, f });
      const prep = stateFor(c.title, f, CAP_LADDER[0]!);
      if (prep.truncated) truncatedFiles++;
      estTotal += prep.estTokens + overhead;
    }
  }
  console.error(
    `${order.length} PRs, ${jobs.length} files to ask, ${skippedFiles} skipped (${[...skipReasons].map(([k, v]) => `${k}: ${v}`).join("; ")}), ` +
      `${truncatedFiles} over the ceiling at the first rung; estimated ${estTotal} input tokens (question overhead ${overhead} each) = $${((estTotal * USD_PER_MILLION_INPUT_TOKENS) / 1e6).toFixed(3)}`,
  );
  if (dry) process.exit(0);

  const key = apiKey();
  ensureDir(V2_DIR);
  const stopAt = Math.floor(capTokens * 0.99);
  let spent = spentTokensV2();
  let reserved = 0;
  let stopped = false;
  let requests = 0;
  let cachedHits = 0;
  let failed = 0;
  let rejected = 0;
  let fatal: Error | null = null;
  console.error(`model ${MODEL}, ${jobs.length} files, cap ${capTokens} tokens, already spent ${spent}`);

  await pool(jobs, concurrency, async (j) => {
    if (stopped || fatal) return;
    const out = answerFile(j.pr, j.f.path);
    if (existsSync(out)) {
      cachedHits++;
      return;
    }
    ensureDir(join(V2_DIR, String(j.pr)));
    for (let rung = 0; rung < CAP_LADDER.length; rung++) {
      const ceiling = CAP_LADDER[rung]!;
      const prep = stateFor(j.title, j.f, ceiling);
      const reserve = Math.ceil((prep.estTokens + overhead) * 1.4 + 800);
      if (spent + reserved + reserve > stopAt) {
        stopped = true;
        return;
      }
      reserved += reserve;
      let result: Awaited<ReturnType<typeof callJev>> | null;
      try {
        result = await callJev(key, prep.state, questions).catch((e: Error) => {
          fatal = e;
          return null;
        });
      } finally {
        reserved -= reserve;
      }
      if (!result) return;
      requests++;
      const base = { pr: j.pr, file: j.f.path, added: j.f.added, deleted: j.f.deleted, promptVersion: "v2", model: MODEL, truncated: prep.truncated, ceilingTokens: ceiling };
      if (result.kind === "ok") {
        const rec: FileAnswer = { ...base, latencyMs: result.latencyMs, usage: result.body.usage, answers: result.body.answers };
        writeFileSync(out, JSON.stringify(rec));
        spent += result.body.usage?.input_tokens ?? 0;
        if (requests % 100 === 0) console.error(`${requests} requests, spent ${spent} tokens`);
        return;
      }
      if (result.kind === "rejected" && /max_tokens_exceeded/.test(result.body) && rung < CAP_LADDER.length - 1) continue;
      if (result.kind === "rejected") {
        rejected++;
        writeFileSync(out, JSON.stringify({ ...base, error: { status: result.status, body: result.body } } satisfies FileAnswer));
        console.error(`#${j.pr} ${j.f.path}: rejected ${result.status} ${result.body.slice(0, 120)}`);
      } else {
        failed++;
        console.error(`#${j.pr} ${j.f.path}: gave up after retries (${result.status}) ${result.body.slice(0, 120)}`);
      }
      return;
    }
  });

  const rows = exportCsv();
  console.error(
    `done: ${requests} requests, ${cachedHits} cached, ${rejected} rejected, ${failed} gave up, ${stopped ? "STOPPED before the cap" : "no stop"}; ` +
      `spent ${spent} input tokens = $${((spent * USD_PER_MILLION_INPUT_TOKENS) / 1e6).toFixed(4)}; answers.v2.csv ${rows} rows`,
  );
  if (fatal) {
    console.error(String((fatal as Error).message));
    process.exit(1);
  }
}
