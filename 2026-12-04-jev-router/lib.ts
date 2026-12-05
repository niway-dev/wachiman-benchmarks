/**
 * Shared pieces of the Jev router eval: where things live, the answer key (catalogue plus the six
 * daily PR lists), diff cleaning and truncation, and the cache layout. Nothing here calls a model.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const OUT_DIR = import.meta.dir;
export const REPO_ROOT = join(OUT_DIR, "..");
export const T3 = join(REPO_ROOT, "t3code");
export const REPO = "pingdotgg/t3code";

export const MODEL = "jev-1.14.0";
export const PROMPT_VERSION = "v1";
export const SEED = 20261204;

/** Where diffs, PR metadata and Jev answers are cached. Never inside the repository. */
export const CACHE_DIR = process.env.JEV_CACHE_DIR ?? join(homedir(), ".cache", "jev-router-eval");
export const DIFF_DIR = join(CACHE_DIR, "diffs");
export const META_DIR = join(CACHE_DIR, "meta");
export const ANSWER_DIR = join(CACHE_DIR, "answers");
export const CAP_DIR = join(CACHE_DIR, "caps");

export function ensureDir(dir: string): string {
  mkdirSync(dir, { recursive: true });
  return dir;
}

// ---------------------------------------------------------------------------------------------
// Seeded randomness

/** mulberry32: a small seeded generator, so every shuffle and bootstrap reruns identically. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const r = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Answer key

export type Split = "dev" | "heldout";
export const DEV_DAYS = ["2026-11-06", "2026-11-07", "2026-11-08", "2026-11-09"];
export const HELDOUT_DAYS = ["2026-11-10", "2026-11-11"];
export const splitOf = (day: string): Split => (HELDOUT_DAYS.includes(day) ? "heldout" : "dev");

export interface CatalogueRow {
  id: string;
  day: string;
  intro: number;
  severity: number | null;
  caughtBy: string;
  escaped: boolean;
  lowConfidence: boolean;
}

export interface RawPr {
  number: number;
  title: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  mergedAt: string;
  day: string;
}

/** The six daily lists of merged PRs: 791 rows. */
export function loadRawPrs(): RawPr[] {
  const dir = join(T3, "batches");
  const out: RawPr[] = [];
  for (const day of readdirSync(dir).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()) {
    const file = join(dir, day, "raw.jsonl");
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      out.push({
        number: r.number,
        title: r.title,
        additions: r.additions,
        deletions: r.deletions,
        changedFiles: r.changedFiles,
        mergedAt: r.mergedAt,
        day,
      });
    }
  }
  return out;
}

const prNumbers = (cell: string): number[] => [...cell.matchAll(/#(\d+)/g)].map((m) => Number(m[1]));

/**
 * One cell may hold several PRs. A row that splits its answer as "(a) ... ; (b) ..." in the intro
 * and caught-by cells is read letter by letter; otherwise every PR in the intro cell shares the
 * row's caught-by text.
 */
function introsOf(introCell: string, caughtCell: string): { pr: number; caught: string }[] {
  const lettered = [...introCell.matchAll(/\(([a-z])\)\s*([^;]*)/g)];
  if (lettered.length > 0) {
    const caughtBy = new Map([...caughtCell.matchAll(/\(([a-z])\)\s*([^;]*)/g)].map((m) => [m[1], m[2]!.trim()]));
    return lettered.flatMap((m) => prNumbers(m[2]!).map((pr) => ({ pr, caught: caughtBy.get(m[1]!) ?? caughtCell })));
  }
  return prNumbers(introCell).map((pr) => ({ pr, caught: caughtCell }));
}

/** The catalogue: one entry per (row, intro PR). Rows with no intro PR yield nothing; see `catalogueRowCount`. */
export function loadCatalogue(): { rows: CatalogueRow[]; rowCount: number; rowsWithoutIntro: number } {
  const lines = readFileSync(join(T3, "catalogue.md"), "utf8").split("\n");
  let day = "";
  const rows: CatalogueRow[] = [];
  let rowCount = 0;
  let rowsWithoutIntro = 0;
  for (const line of lines) {
    const h = /^## (\d{4}-\d{2}-\d{2})\s*$/.exec(line);
    if (h) {
      day = h[1]!;
      continue;
    }
    if (!day || !line.startsWith("| ")) continue;
    const cells = line.replace(/^\| /, "").replace(/ \|\s*$/, "").split(" | ");
    if (cells.length < 11 || cells[0] === "id" || /^-+$/.test(cells[0]!)) continue;
    rowCount++;
    const [id, , introCell, sevCell, , , caughtCell] = cells as [string, string, string, string, string, string, string];
    const intros = introsOf(introCell, caughtCell);
    if (intros.length === 0) rowsWithoutIntro++;
    const sev = /^\d$/.test(sevCell.trim()) ? Number(sevCell.trim()) : null;
    for (const { pr, caught } of intros) {
      rows.push({
        id,
        day,
        intro: pr,
        severity: sev,
        caughtBy: caught,
        escaped: /^\s*none/i.test(caught),
        lowConfidence: /low|unconfirmed/i.test(introCell),
      });
    }
  }
  return { rows, rowCount, rowsWithoutIntro };
}

/** `class` from `cases.tsv` for the escaped cases that have one; the catalogue's own column is empty. */
export function loadClasses(): Map<number, string> {
  const out = new Map<number, string>();
  const lines = readFileSync(join(T3, "cases.tsv"), "utf8").split("\n");
  const head = lines[0]!.split("\t");
  const iClass = head.indexOf("class");
  const iIntro = head.indexOf("intro_pr_url");
  const iSet = head.indexOf("set");
  for (const line of lines.slice(1)) {
    const c = line.split("\t");
    if (c[iSet] !== "escaped") continue;
    const m = /\/pull\/(\d+)/.exec(c[iIntro] ?? "");
    if (m && c[iClass]) out.set(Number(m[1]), c[iClass]!);
  }
  return out;
}

/** A loose family for a free-text class: the first word group before a comma or parenthesis. */
export function classFamily(cls: string): string {
  if (!cls) return "unclassified";
  const head = cls.split(/[,(]/)[0]!.trim().toLowerCase();
  if (head.includes("contract")) return "contract";
  return head || "unclassified";
}

export interface Case {
  pr: number;
  label: "positive" | "negative";
  severity: number | null;
  cls: string;
  escaped: boolean | null;
  day: string;
  split: Split;
  additions: number;
  deletions: number;
  changedFiles: number;
  title: string;
  mergedAt: string;
  inWindow: boolean;
  catalogueDay: string;
}

export interface PrMeta {
  number: number;
  title: string;
  additions: number;
  deletions: number;
  changed_files: number;
  merged_at: string | null;
}

export function readMeta(pr: number): PrMeta | null {
  const f = join(META_DIR, `${pr}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as PrMeta) : null;
}

export interface KeyStats {
  catalogueRows: number;
  catalogueRowsWithoutIntro: number;
  introPrs: number;
  introPrsInWindow: number;
  introPrsOutsideWindow: number;
  windowPrs: number;
  negatives: number;
  missingMeta: number[];
}

/**
 * Positives are the distinct intro PRs of the catalogue; negatives are the PRs of the six daily
 * lists that are not one of them. A positive outside the lists needs its metadata fetched first
 * (`fetch-diffs.ts` does that); until it is cached the PR is returned in `missingMeta`.
 */
export function buildCases(): { cases: Case[]; stats: KeyStats } {
  const raw = loadRawPrs();
  const rawBy = new Map(raw.map((r) => [r.number, r]));
  const { rows, rowCount, rowsWithoutIntro } = loadCatalogue();
  const classes = loadClasses();

  const byPr = new Map<number, CatalogueRow[]>();
  for (const r of rows) byPr.set(r.intro, [...(byPr.get(r.intro) ?? []), r]);

  const cases: Case[] = [];
  const missingMeta: number[] = [];
  let inWindow = 0;
  for (const [pr, prRows] of [...byPr].sort((a, b) => a[0] - b[0])) {
    const rawPr = rawBy.get(pr);
    const meta = rawPr ? null : readMeta(pr);
    if (!rawPr && !meta) {
      missingMeta.push(pr);
      continue;
    }
    // Newest catalogue day first in the file, so the first row is the newest.
    const catalogueDay = prRows.map((r) => r.day).sort().at(-1)!;
    const day = rawPr ? rawPr.day : catalogueDay;
    if (rawPr) inWindow++;
    const sevs = prRows.map((r) => r.severity).filter((s): s is number => s !== null);
    const cls = classes.get(pr) ?? "";
    cases.push({
      pr,
      label: "positive",
      severity: sevs.length ? Math.max(...sevs) : null,
      cls,
      escaped: prRows.every((r) => r.escaped),
      day,
      split: splitOf(day),
      additions: rawPr ? rawPr.additions : meta!.additions,
      deletions: rawPr ? rawPr.deletions : meta!.deletions,
      changedFiles: rawPr ? rawPr.changedFiles : meta!.changed_files,
      title: rawPr ? rawPr.title : meta!.title,
      mergedAt: rawPr ? rawPr.mergedAt : (meta!.merged_at ?? ""),
      inWindow: !!rawPr,
      catalogueDay,
    });
  }
  const positives = new Set(byPr.keys());
  for (const r of raw) {
    if (positives.has(r.number)) continue;
    cases.push({
      pr: r.number,
      label: "negative",
      severity: null,
      cls: "",
      escaped: null,
      day: r.day,
      split: splitOf(r.day),
      additions: r.additions,
      deletions: r.deletions,
      changedFiles: r.changedFiles,
      title: r.title,
      mergedAt: r.mergedAt,
      inWindow: true,
      catalogueDay: "",
    });
  }
  return {
    cases,
    stats: {
      catalogueRows: rowCount,
      catalogueRowsWithoutIntro: rowsWithoutIntro,
      introPrs: byPr.size,
      introPrsInWindow: [...byPr.keys()].filter((p) => rawBy.has(p)).length,
      introPrsOutsideWindow: [...byPr.keys()].filter((p) => !rawBy.has(p)).length,
      windowPrs: raw.length,
      negatives: cases.filter((c) => c.label === "negative").length,
      missingMeta,
    },
  };
}

/** The order in which cases are sent: one seeded shuffle of everything, so a stop leaves a random subset. */
export function sendOrder(cases: Case[]): Case[] {
  return shuffled([...cases].sort((a, b) => a.pr - b.pr), SEED);
}

// ---------------------------------------------------------------------------------------------
// Diff cleaning

const DROP_PATH: RegExp[] = [
  /(^|\/)(bun\.lockb?|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|npm-shrinkwrap\.json|Cargo\.lock|poetry\.lock|Gemfile\.lock|go\.sum|composer\.lock|flake\.lock)$/,
  /\.lock$/,
  /(^|\/)__snapshots__\//,
  /\.snap$/,
  /\.(png|jpe?g|gif|webp|ico|icns|bmp|tiff?|svg|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|mp[34]|mov|wasm|node|dll|exe|dylib|so)$/i,
  /\.(min\.js|min\.css|map)$/,
  /(^|\/)(dist|build|\.next|\.output|coverage|node_modules)\//,
  /\.generated\.|\.gen\.|(^|\/)generated\/|(^|\/)routeTree\.gen\./,
];

export function dropReason(path: string, body: string): string | null {
  if (/^(GIT binary patch|Binary files )/m.test(body)) return "binary";
  if (DROP_PATH.some((re) => re.test(path))) return "lockfile, snapshot, generated or asset";
  if (/@generated|DO NOT EDIT|Code generated by/i.test(body.slice(0, 2000))) return "generated";
  return null;
}

export interface FileDiff {
  path: string;
  added: number;
  deleted: number;
  /** The hunks, without the `diff --git` and `index` header lines. */
  text: string;
  dropped: string | null;
}

export function parseDiff(diff: string): FileDiff[] {
  const out: FileDiff[] = [];
  const parts = diff.split(/^(?=diff --git )/m).filter((p) => p.startsWith("diff --git "));
  for (const part of parts) {
    const head = /^diff --git a\/(.+?) b\/(.+)$/m.exec(part);
    const path = head ? head[2]!.trim() : "(unknown)";
    const lines = part.split("\n");
    const body = lines.filter((l) => !l.startsWith("diff --git ") && !l.startsWith("index ")).join("\n");
    let added = 0;
    let deleted = 0;
    let inHunk = false;
    for (const l of lines) {
      if (l.startsWith("@@")) inHunk = true;
      else if (inHunk && l.startsWith("+")) added++;
      else if (inHunk && l.startsWith("-")) deleted++;
    }
    out.push({ path, added, deleted, text: body.trimEnd(), dropped: dropReason(path, body) });
  }
  return out;
}

export const MAX_STATE_TOKENS = 55_000;
/**
 * The estimate (3.5 characters per token) can undershoot on dense code, and Jev then refuses the
 * request as too long. A PR so refused is cut again to the next ceiling and all its arms are resent.
 */
export const CAP_LADDER = [55_000, 35_000, 22_000, 14_000, 9_000, 5_000];

export const CHARS_PER_TOKEN = 3.5;
export const estimateTokens = (s: string) => Math.ceil(s.length / CHARS_PER_TOKEN);

export interface Prepared {
  state: string;
  truncated: boolean;
  files: number;
  droppedFiles: number;
  estTokens: number;
}

const MAX_LISTED_FILES = 300;
const MIN_ALLOTMENT_CHARS = 300;
// Escape sequences and other control characters mean nothing to a reader of the diff.
const stripControl = (s: string) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");

/**
 * The text every arm sends: the PR title, the changed files with +/- counts, then the cleaned diff.
 * Over the token ceiling, every kept file is cut at a line boundary to the same fraction of itself;
 * a file whose share would be under a few hundred characters is left out and counted instead, and
 * the file list stops after 300 names. All of that marks the row `truncated`.
 */
export function prepareState(title: string, diff: string, maxStateTokens: number = MAX_STATE_TOKENS): Prepared {
  const files = parseDiff(stripControl(diff));
  const kept = files.filter((f) => !f.dropped);
  const listed = files.slice(0, MAX_LISTED_FILES);
  const listing =
    listed.map((f) => `${f.path} (+${f.added}/-${f.deleted})${f.dropped ? ` [omitted: ${f.dropped}]` : ""}`).join("\n") +
    (files.length > listed.length ? `\n[... ${files.length - listed.length} more files not listed]` : "");
  const head = `Pull request title: ${title}\n\nChanged files (+added/-deleted):\n${listing}\n\nDiff:\n`;
  const budgetChars = Math.floor(maxStateTokens * CHARS_PER_TOKEN) - head.length - 200;

  const sizeOf = (f: FileDiff) => f.text.length;
  let shownFiles = kept;
  let ratio = 1;
  let truncated = files.length > listed.length;
  for (let pass = 0; pass < 12; pass++) {
    const overhead = shownFiles.reduce((n, f) => n + f.path.length + 80, 0);
    const total = shownFiles.reduce((n, f) => n + sizeOf(f), 0);
    ratio = total === 0 ? 1 : Math.min(1, Math.max(0, budgetChars - overhead) / total);
    if (ratio >= 1) break;
    truncated = true;
    const next = shownFiles.filter((f) => sizeOf(f) * ratio >= MIN_ALLOTMENT_CHARS);
    if (next.length === shownFiles.length) break;
    shownFiles = next;
  }
  const omittedFiles = kept.length - shownFiles.length;
  const parts = shownFiles.map((f) => {
    const allowed = Math.floor(sizeOf(f) * ratio);
    if (sizeOf(f) <= allowed) return `--- ${f.path}\n${f.text}`;
    const cut = f.text.slice(0, allowed);
    const nl = cut.lastIndexOf("\n");
    const shown = nl > 0 ? cut.slice(0, nl) : cut;
    const hidden = f.text.slice(shown.length).split("\n").length - 1;
    return `--- ${f.path}\n${shown}\n[... ${hidden} more lines of this file omitted ...]`;
  });
  if (omittedFiles > 0) parts.push(`[... ${omittedFiles} more changed files omitted for length ...]`);
  const state = head + parts.join("\n");
  return {
    state,
    truncated,
    files: files.length,
    droppedFiles: files.length - kept.length,
    estTokens: estimateTokens(state),
  };
}

/** The state ceiling in force for a PR: the first rung unless a request was refused as too long. */
export function capFor(pr: number): number {
  const f = join(CAP_DIR, `${pr}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { maxStateTokens: number }).maxStateTokens : CAP_LADDER[0]!;
}

export function readDiff(pr: number): string | null {
  const f = join(DIFF_DIR, `${pr}.diff`);
  return existsSync(f) ? readFileSync(f, "utf8") : null;
}

export function readDiffError(pr: number): string | null {
  const f = join(DIFF_DIR, `${pr}.err`);
  return existsSync(f) ? readFileSync(f, "utf8").trim() : null;
}

// ---------------------------------------------------------------------------------------------
// CSV

export function csvCell(v: string | number | boolean | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvLine(cells: (string | number | boolean | null | undefined)[]): string {
  return cells.map(csvCell).join(",");
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const head = rows[0] ?? [];
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
