/**
 * Tier 2 input: the raw pull requests of `niway-dev/wachiman`, from GitHub through `scripts/gh.ts` or from a fixtures
 * directory. The repository is a constant on purpose: findings of any other repository never enter this public repo.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fetchPr, readFixture, type RawPr } from "../../scripts/pair";
import { ghJson, ghPaginate, pool } from "../../scripts/gh";
import { hasWachimanSignature } from "../../scripts/parse";
import { ExitError } from "../lib/types";
import { isReviewBody, WACHIMAN_LOGIN } from "./t2-parse";
import { REPO } from "./t2-labels";

export const DEFAULT_PRS = 20;
/** Pages of 100 pull requests scanned, newest first, before giving up on finding N with a review. */
const MAX_PAGES = 5;

/** Pull requests of the fixtures directory, `pr-<n>/`, newest (highest number) first. */
export function fixturePrs(dir: string): number[] {
  if (!existsSync(dir)) throw new ExitError(2, `--fixtures ${dir}: no such directory`);
  return readdirSync(dir)
    .flatMap((d) => (/^pr-(\d+)$/.test(d) ? [Number(d.slice(3))] : []))
    .sort((a, b) => b - a);
}

/** The latest `n` pull requests that carry a Wachiman review, newest first. Reads the list and each PR's reviews. */
async function latestWithReview(n: number): Promise<number[]> {
  const found: number[] = [];
  for (let page = 1; page <= MAX_PAGES && found.length < n; page++) {
    const list = await ghJson<{ number: number }[]>(`repos/${REPO}/pulls?state=all&per_page=100&page=${page}`);
    if (!list.ok) throw new ExitError(1, `reading the pull request list of ${REPO} failed: ${list.error}`);
    if (list.value.length === 0) break;
    for (const { number } of list.value) {
      if (found.length >= n) break;
      const reviews = await ghPaginate<{ user: { login: string }; body: string }>(`repos/${REPO}/pulls/${number}/reviews`);
      if (!reviews.ok) throw new ExitError(1, `reading reviews of #${number} failed: ${reviews.error}`);
      if (reviews.items.some((r) => r.user.login === WACHIMAN_LOGIN && hasWachimanSignature(r.body) && isReviewBody(r.body))) found.push(number);
    }
  }
  return found;
}

export interface Window {
  raws: RawPr[];
  /** Where they came from: stated in the plan and the report. */
  source: string;
}

/** The pull requests this run covers, read once. */
export async function readWindow(opts: { prs?: number; prList?: number[]; fixtures?: string }, log: (line: string) => void): Promise<Window> {
  if (opts.fixtures) {
    const all = fixturePrs(opts.fixtures);
    const numbers = opts.prList ?? all.slice(0, opts.prs ?? DEFAULT_PRS);
    const missing = numbers.filter((n) => !all.includes(n));
    if (missing.length) throw new ExitError(2, `--fixtures ${opts.fixtures}: no pr-${missing[0]} directory`);
    return { raws: numbers.map((n) => readFixture(join(opts.fixtures!, `pr-${n}`))), source: `fixtures ${opts.fixtures}` };
  }
  const numbers = opts.prList ?? (await latestWithReview(opts.prs ?? DEFAULT_PRS));
  const raws: RawPr[] = new Array(numbers.length);
  await pool(numbers, 4, async (n, i) => {
    log(`reading #${n}`);
    try {
      raws[i] = await fetchPr(REPO, n);
    } catch (e) {
      throw new ExitError(1, `reading ${REPO}#${n} failed: ${(e as Error).message}`);
    }
  });
  return { raws, source: `GitHub ${REPO}` };
}

const files = new Map<string, Promise<string | null>>();

/** The lines of `path` at `sha` around `line`, or null when the file cannot be read (deleted, binary, too large). */
export async function readCode(sha: string, path: string, line: number, radius: number, fixtures?: string): Promise<{ from: number; text: string } | null> {
  const id = `${fixtures ?? ""}|${sha}|${path}`;
  if (!files.has(id))
    files.set(
      id,
      (async () => {
        if (fixtures) {
          const file = join(fixtures, "code", sha, path);
          return existsSync(file) ? Bun.file(file).text() : null;
        }
        const r = await ghJson<{ content?: string; encoding?: string }>(`repos/${REPO}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${sha}`);
        return r.ok && r.value.encoding === "base64" && typeof r.value.content === "string" ? Buffer.from(r.value.content, "base64").toString("utf8") : null;
      })(),
    );
  const content = await files.get(id)!;
  if (content === null || line < 1) return null;
  const from = Math.max(1, line - radius);
  return { from, text: content.split("\n").slice(from - 1, line + radius).join("\n") };
}
