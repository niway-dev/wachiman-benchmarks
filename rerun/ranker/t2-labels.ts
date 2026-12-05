/**
 * Tier 2 labels: the on-disk cache, the answer parser, and the `claude -p` caller.
 *
 * The cache is `labels.jsonl`: one row per (finding key, model). Rows are never edited; a write is the sorted union
 * of what is on disk and the new rows, so a run that adds nothing leaves the file byte for byte as it was.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ExitError } from "../lib/types";
import { LABELS, type Label, SYSTEM_PROMPT } from "./t2-prompt";

export const REPO = "niway-dev/wachiman";
export type Model = "haiku" | "sonnet";

export interface LabelRow {
  repo: string;
  pr: number;
  path: string;
  line: number;
  key: string;
  model: Model;
  label: Label;
  reason: string;
  section: "main" | "minor";
}

export interface ModelAnswer {
  text: string;
  usd: number;
}
/** One model call. Tests replace it; production spawns `claude -p`. */
export type ModelCaller = (model: Model, prompt: string) => Promise<ModelAnswer>;

export const cacheId = (key: string, model: Model) => `${key}\u0000${model}`;

export function readLabels(path: string): LabelRow[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as LabelRow);
}

const order = (a: LabelRow, b: LabelRow) => a.pr - b.pr || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) || (a.model < b.model ? -1 : a.model > b.model ? 1 : 0);

/** Writes the union of the rows on disk and `add`, sorted by pr, key, model. A row already cached is kept as it was. */
export function saveLabels(path: string, add: LabelRow[]): LabelRow[] {
  const rows = new Map(readLabels(path).map((r) => [cacheId(r.key, r.model), r]));
  for (const r of add) if (!rows.has(cacheId(r.key, r.model))) rows.set(cacheId(r.key, r.model), r);
  const sorted = [...rows.values()].sort(order);
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, sorted.map((r) => JSON.stringify(r)).join("\n") + (sorted.length ? "\n" : ""));
  renameSync(tmp, path);
  return sorted;
}

/** The labels in a model's answer, by item number. Entries that are not valid are left out, not guessed. */
export function parseAnswer(text: string): Map<number, { label: Label; reason: string }> {
  const out = new Map<number, { label: Label; reason: string }>();
  const from = text.indexOf("[");
  const to = text.lastIndexOf("]");
  if (from < 0 || to < from) return out;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(from, to + 1));
  } catch {
    return out;
  }
  if (!Array.isArray(parsed)) return out;
  for (const e of parsed as { n?: unknown; label?: unknown; reason?: unknown }[]) {
    if (typeof e?.n !== "number" || typeof e.label !== "string" || !(LABELS as readonly string[]).includes(e.label)) continue;
    out.set(e.n, { label: e.label as Label, reason: String(e.reason ?? "").replace(/\s+/g, " ").trim() });
  }
  return out;
}

/**
 * `claude -p` with no tools, one prompt on stdin, the answer and its cost from `--output-format json`.
 *
 * `--setting-sources ""` and `--strict-mcp-config` keep the user's CLAUDE.md files, plugins, skills and MCP servers out
 * of the call: measured on 2026-12-05 they added about 105k cache-write tokens (about $0.10 on Haiku) to every call,
 * against under 1k tokens without them. `--system-prompt` replaces Claude Code's own.
 */
export const claudeCaller: ModelCaller = async (model, prompt) => {
  const proc = Bun.spawn(
    [
      "claude", "-p", "--model", model, "--output-format", "json", "--tools", "", "--no-session-persistence", "--disable-slash-commands",
      "--setting-sources", "", "--strict-mcp-config", "--system-prompt", SYSTEM_PROMPT,
    ],
    { stdin: new Blob([prompt]), stdout: "pipe", stderr: "pipe" },
  );
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  const code = await proc.exited;
  let json: { result?: unknown; total_cost_usd?: unknown; is_error?: unknown } | undefined;
  try {
    json = JSON.parse(stdout);
  } catch {
    // reported below
  }
  if (code !== 0 || !json || json.is_error || typeof json.result !== "string")
    throw new ExitError(1, `claude -p (${model}) failed: ${(stderr || stdout).trim().slice(0, 300) || `exit ${code}`}`);
  return { text: json.result, usd: typeof json.total_cost_usd === "number" ? json.total_cost_usd : 0 };
};
