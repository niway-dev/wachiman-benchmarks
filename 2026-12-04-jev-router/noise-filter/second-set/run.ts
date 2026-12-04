/**
 * Sends one Jev call per second-set finding (the frozen prompts of the first experiment) and caches each answer by state hash.
 *   TYPESAFE_API_KEY_FILE=<file> bun run.ts [--limit N] [--cap-tokens 15000000] [--concurrency 6]
 * Findings go in a fixed shuffled order, so --limit gives a mixed smoke test.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { apiKey, callJev } from "../../ask-jev.ts";

const HERE = import.meta.dir;
const ROOT = join(homedir(), ".cache", "jev-noise-filter");
const CACHE = join(ROOT, "second-set", "answers");
mkdirSync(CACHE, { recursive: true });
const args = process.argv.slice(2);
const flag = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const limit = Number(flag("--limit") ?? Infinity);
const capTokens = Number(flag("--cap-tokens") ?? 15_000_000);
const conc = Number(flag("--concurrency") ?? 6);

const prompts = JSON.parse(readFileSync(join(HERE, "..", "prompts.json"), "utf8"));
const states = JSON.parse(readFileSync(join(ROOT, "second-set", "states.json"), "utf8")) as any[];
let seed = 20261204;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const order = states.map((s) => ({ s, r: rnd() })).sort((a, b) => a.r - b.r).slice(0, limit);
const path = (s: any) => join(CACHE, `${s.h}.json`);

let spent = 0;
for (const { s } of order) if (existsSync(path(s))) spent += JSON.parse(readFileSync(path(s), "utf8")).usage?.input_tokens ?? 0;
const key = apiKey();
let next = 0, sent = 0, stop = false;
async function worker() {
  while (!stop) {
    const item = order[next++];
    if (!item) return;
    const s = item.s;
    if (existsSync(path(s))) continue;
    const est = Math.ceil(s.state.length / 3.5) + 1500;
    if (spent + conc * est > capTokens) { stop = true; console.error("stopping before the cap"); return; }
    const out = await callJev(key, s.state, prompts.questions);
    if (out.kind === "ok") {
      spent += out.body.usage?.input_tokens ?? 0;
      writeFileSync(path(s), JSON.stringify({ usage: out.body.usage, answers: out.body.answers }));
    } else {
      console.error(`${s.run} ${s.pr} ${s.id}: ${out.kind} ${out.status} ${out.body.slice(0, 100)}`);
      if (out.kind === "rejected") writeFileSync(path(s), JSON.stringify({ error: out.body }));
    }
    if (++sent % 100 === 0) console.error(`${sent} sent, ${spent} tokens`);
  }
}
await Promise.all(Array.from({ length: conc }, worker));
console.error(`done: ${sent} sent, ${spent} input tokens = $${((spent * 0.042) / 1e6).toFixed(4)}`);
