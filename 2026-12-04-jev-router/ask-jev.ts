/**
 * Sends one request per PR per arm to Jev and caches every answer on disk, keyed by arm, prompt
 * version and PR, so a rerun never pays twice. Stops cleanly before the spend cap.
 *
 *   TYPESAFE_API_KEY_FILE=<file holding the key> bun 2026-12-04-jev-router/ask-jev.ts \
 *     [--limit N] [--cap-usd 1.50] [--concurrency 4] [--arms a,b]
 *
 * The key is read at runtime and never printed. `--limit N` sends only the first N cases of the
 * seeded send order (the dry run uses 5). The cache holds the full answers; `score.ts` reads it.
 */
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pool } from "../scripts/gh.ts";
import {
  ANSWER_DIR,
  CACHE_DIR,
  CAP_DIR,
  CAP_LADDER,
  capFor,
  MODEL,
  OUT_DIR,
  PROMPT_VERSION,
  buildCases,
  ensureDir,
  prepareState,
  readDiff,
  sendOrder,
} from "./lib.ts";

export const USD_PER_MILLION_INPUT_TOKENS = 0.042;
const ENDPOINT = "https://api.typesafe.ai/v1/systemone";

export interface Prompts {
  version: string;
  model: string;
  tierValues: Record<string, number>;
  arms: Record<string, { questions: Record<string, unknown> }>;
}

export const loadPrompts = (): Prompts => JSON.parse(readFileSync(join(OUT_DIR, "prompts.v1.json"), "utf8"));

export const answerPath = (arm: string, pr: number) => join(ANSWER_DIR, `${arm}.${PROMPT_VERSION}`, `${pr}.json`);

export interface CachedAnswer {
  pr: number;
  arm: string;
  promptVersion: string;
  model: string;
  truncated: boolean;
  latencyMs?: number;
  usage?: { input_tokens: number; output_tokens: number };
  answers?: Record<string, Record<string, unknown>>;
  error?: { status: number; body: string };
}

const WASTED = join(CACHE_DIR, "wasted-tokens.json");

/** Tokens of answers that were paid for and then discarded because the PR was resent at a lower ceiling. */
export function wastedTokens(): number {
  return existsSync(WASTED) ? (JSON.parse(readFileSync(WASTED, "utf8")) as { tokens: number }).tokens : 0;
}

/** Input tokens already paid for: every cached answer, plus the discarded ones. */
export function spentTokens(): number {
  let total = wastedTokens();
  if (!existsSync(ANSWER_DIR)) return 0;
  for (const dir of readdirSync(ANSWER_DIR)) {
    for (const f of readdirSync(join(ANSWER_DIR, dir))) {
      if (!f.endsWith(".json")) continue;
      const a = JSON.parse(readFileSync(join(ANSWER_DIR, dir, f), "utf8")) as CachedAnswer;
      total += a.usage?.input_tokens ?? 0;
    }
  }
  return total;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function apiKey(): string {
  const file = process.env.TYPESAFE_API_KEY_FILE;
  if (!file) throw new Error("set TYPESAFE_API_KEY_FILE to a file that holds the API key");
  return readFileSync(file, "utf8").trim();
}

type Outcome =
  | { kind: "ok"; latencyMs: number; body: { answers: CachedAnswer["answers"]; usage: CachedAnswer["usage"] } }
  | { kind: "rejected"; status: number; body: string }
  | { kind: "gave-up"; status: number; body: string };

export async function callJev(key: string, state: string, questions: Record<string, unknown>): Promise<Outcome> {
  const payload = JSON.stringify({ model: MODEL, state, questions });
  let last = { status: 0, body: "no attempt" };
  for (let attempt = 0; attempt < 6; attempt++) {
    const t0 = performance.now();
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(180_000),
      });
      const latencyMs = Math.round(performance.now() - t0);
      const text = await res.text();
      if (res.ok) return { kind: "ok", latencyMs, body: JSON.parse(text) };
      last = { status: res.status, body: text.slice(0, 300) };
      if (res.status === 401 || res.status === 403) throw new Error(`auth refused (${res.status}); stopping`);
      if (res.status !== 429 && res.status !== 529 && res.status < 500 && res.status !== 408) {
        return { kind: "rejected", status: res.status, body: last.body };
      }
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2000 * 2 ** attempt + Math.random() * 500);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("auth refused")) throw e;
      last = { status: 0, body: String(e).slice(0, 200) };
      await sleep(2000 * 2 ** attempt + Math.random() * 500);
    }
  }
  return { kind: "gave-up", ...last };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const limit = flag("--limit") ? Number(flag("--limit")) : Infinity;
  const capUsd = Number(flag("--cap-usd") ?? 1.5);
  const concurrency = Number(flag("--concurrency") ?? 4);
  const prompts = loadPrompts();
  const armNames = flag("--arms")?.split(",") ?? Object.keys(prompts.arms);
  const key = apiKey();
  for (const arm of armNames) ensureDir(join(ANSWER_DIR, `${arm}.${PROMPT_VERSION}`));

  const capTokens = Math.floor((capUsd / USD_PER_MILLION_INPUT_TOKENS) * 1e6);
  // Stop at 99% of the cap: the estimate of a request in flight can be a little off.
  const stopAt = Math.floor(capTokens * 0.99);
  let spent = spentTokens();
  let reserved = 0;
  let stopped = false;
  let requests = 0;
  let cachedHits = 0;
  let failed = 0;
  let rejected = 0;
  let fatal: Error | null = null;

  const { cases } = buildCases();
  const order = sendOrder(cases)
    .filter((c) => readDiff(c.pr) !== null)
    .slice(0, limit);
  console.error(`model ${MODEL}, prompts ${PROMPT_VERSION}, ${order.length} cases, cap $${capUsd} (${capTokens} tokens), already spent ${spent} tokens`);

  const isTooLong = (f: string) => {
    if (!existsSync(f)) return false;
    const a = JSON.parse(readFileSync(f, "utf8")) as CachedAnswer;
    return !!a.error && /max_tokens_exceeded/.test(a.error.body);
  };
  /** Drops every arm answer of a PR; what was paid for them goes to the wasted ledger. */
  const discard = (pr: number) => {
    let tokens = 0;
    for (const arm of armNames) {
      const f = answerPath(arm, pr);
      if (!existsSync(f)) continue;
      tokens += (JSON.parse(readFileSync(f, "utf8")) as CachedAnswer).usage?.input_tokens ?? 0;
      rmSync(f);
    }
    if (tokens > 0) writeFileSync(WASTED, JSON.stringify({ tokens: wastedTokens() + tokens }));
  };
  ensureDir(CAP_DIR);

  await pool(order, concurrency, async (c) => {
    if (stopped || fatal) return;
    const diff = readDiff(c.pr)!;
    // An earlier run may have left "too long" refusals; resend the PR at the next ceiling.
    if (armNames.some((arm) => isTooLong(answerPath(arm, c.pr)))) {
      const next = CAP_LADDER[CAP_LADDER.indexOf(capFor(c.pr)) + 1] ?? CAP_LADDER.at(-1)!;
      discard(c.pr);
      writeFileSync(join(CAP_DIR, `${c.pr}.json`), JSON.stringify({ maxStateTokens: next }));
    }
    for (let round = 0; round < CAP_LADDER.length; round++) {
      const prep = prepareState(c.title, diff, capFor(c.pr));
      const todo = armNames.filter((arm) => !existsSync(answerPath(arm, c.pr)));
      if (round === 0) cachedHits += armNames.length - todo.length;
      if (todo.length === 0) return;
      // Reserve for every missing arm of this PR, so all arms of a PR are sent or none is.
      const reserve = todo.length * Math.ceil(prep.estTokens * 1.4 + 800);
      if (spent + reserved + reserve > stopAt) {
        stopped = true;
        return;
      }
      reserved += reserve;
      let tooLong = false;
      try {
        for (const arm of todo) {
          if (fatal) return;
          const questions = prompts.arms[arm]!.questions;
          const out = await callJev(key, prep.state, questions).catch((e: Error) => {
            fatal = e;
            return null;
          });
          if (!out) return;
          requests++;
          const base = { pr: c.pr, arm, promptVersion: PROMPT_VERSION, model: MODEL, truncated: prep.truncated };
          if (out.kind === "ok") {
            const rec: CachedAnswer = { ...base, latencyMs: out.latencyMs, usage: out.body.usage, answers: out.body.answers };
            writeFileSync(answerPath(arm, c.pr), JSON.stringify(rec));
            spent += out.body.usage?.input_tokens ?? 0;
          } else if (out.kind === "rejected" && /max_tokens_exceeded/.test(out.body) && capFor(c.pr) > CAP_LADDER.at(-1)!) {
            tooLong = true;
            break;
          } else if (out.kind === "rejected") {
            rejected++;
            const rec: CachedAnswer = { ...base, error: { status: out.status, body: out.body } };
            writeFileSync(answerPath(arm, c.pr), JSON.stringify(rec));
            console.error(`#${c.pr} ${arm}: rejected ${out.status} ${out.body.slice(0, 120)}`);
          } else {
            failed++;
            console.error(`#${c.pr} ${arm}: gave up after retries (${out.status}) ${out.body.slice(0, 120)}`);
          }
        }
      } finally {
        reserved -= reserve;
      }
      if (!tooLong) break;
      const next = CAP_LADDER[CAP_LADDER.indexOf(capFor(c.pr)) + 1]!;
      console.error(`#${c.pr}: refused as too long at ${capFor(c.pr)} estimated tokens; resending at ${next}`);
      discard(c.pr); // what was paid for the discarded answers stays in `spent` and goes to the wasted ledger
      writeFileSync(join(CAP_DIR, `${c.pr}.json`), JSON.stringify({ maxStateTokens: next }));
    }
    if (requests % 40 === 0) console.error(`${requests} requests, spent ${spent} tokens ($${((spent * USD_PER_MILLION_INPUT_TOKENS) / 1e6).toFixed(3)})`);
  });

  const usd = (spent * USD_PER_MILLION_INPUT_TOKENS) / 1e6;
  console.error(
    `done: ${requests} requests sent, ${cachedHits} arm answers already cached, ${rejected} rejected, ${failed} gave up, ` +
      `${stopped ? "STOPPED before the cap" : "no stop"}; total spent ${spent} input tokens = $${usd.toFixed(4)}`,
  );
  if (fatal) {
    console.error(String((fatal as Error).message));
    process.exit(1);
  }
}
