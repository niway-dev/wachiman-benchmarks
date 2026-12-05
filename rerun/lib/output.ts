/**
 * The output contract every suite shares: `runs/<date>-<tag>-t<N>/{report.md,results.json}`, one row in
 * `history.md` (newest first), and a summary of at most 20 lines for the caller to print.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { InputFile, Tier } from "./types";

export const MAX_SUMMARY_LINES = 20;
export const HISTORY_HEADER = "| Date | Version | Commit | Tier | Headline | Run |\n| --- | --- | --- | --- | --- | --- |";

export interface RunRecord {
  suite: string;
  tier: Tier;
  tag: string;
  commit: string;
  /** YYYY-MM-DD. The only clock reading in a run: in the directory name, `results.json` and the history row. */
  date: string;
  inputs: InputFile[];
  figures: unknown;
  report: string;
  summary: string[];
  headline: string;
}

export const runDirName = (r: Pick<RunRecord, "date" | "tag" | "tier">): string => `${r.date}-${r.tag}-t${r.tier}`;

export function hashFiles(base: string, files: string[]): InputFile[] {
  return files.map((file) => ({ file, sha256: createHash("sha256").update(readFileSync(join(base, file))).digest("hex") }));
}

/** Writes the run under `suiteRoot` and returns the summary to print. */
export function writeRun(suiteRoot: string, r: RunRecord): string[] {
  if (r.summary.length > MAX_SUMMARY_LINES) throw new Error(`the summary has ${r.summary.length} lines; the limit is ${MAX_SUMMARY_LINES} lines`);
  const name = runDirName(r);
  const dir = join(suiteRoot, "runs", name);
  // Written beside the final directory and swapped in at the end, so a failure while writing leaves the previous run
  // of the same day, tag and tier untouched.
  const staging = `${dir}.tmp-${process.pid}`;
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  try {
    writeFileSync(join(staging, "report.md"), r.report);
    const { suite, tier, tag, commit, date, inputs, figures } = r;
    writeFileSync(join(staging, "results.json"), `${JSON.stringify({ suite, tier, tag, commit, date, inputs, figures }, null, 2)}\n`);
    rmSync(dir, { recursive: true, force: true });
    renameSync(staging, dir);
  } catch (e) {
    rmSync(staging, { recursive: true, force: true });
    throw e;
  }
  prependHistory(suiteRoot, r, name);
  return r.summary;
}

function prependHistory(suiteRoot: string, r: RunRecord, name: string): void {
  const path = join(suiteRoot, "history.md");
  const link = `runs/${name}/report.md`;
  const cell = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  const row = `| ${r.date} | ${r.tag} | ${r.commit.slice(0, 7)} | ${r.tier} | ${cell(r.headline)} | [report](${link}) |`;
  const existing = existsSync(path) ? readFileSync(path, "utf8").split("\n") : [];
  const at = existing.indexOf(HISTORY_HEADER.split("\n")[1]!);
  const head = at >= 0 ? existing.slice(0, at - 1) : [`# ${r.suite} runs`, "", "Newest first. One row per run; a rerun on the same day, version and tier replaces its row.", ""];
  const rows = (at >= 0 ? existing.slice(at + 1) : []).filter((l) => l.startsWith("| ") && !l.includes(`(${link})`));
  writeFileSync(path, `${[...head, HISTORY_HEADER, row, ...rows].join("\n")}\n`);
}
