/**
 * Ranker, tier 2: the findings of one pull request's Wachiman reviews, each placed in `main` or `minor`.
 *
 * `scripts/pair.ts` already reads the engine version of a review's workflow run, and `scripts/parse.ts` the review's
 * signature, inline headers and body-only findings. Neither knows the "Probably
 * minor" section, which the engine renders from v1.25.0 as a `<details>` block inside "To consider"; the splitter here
 * is the only new parsing. Everything else comes from those two files.
 */
import { createHash } from "node:crypto";
import { type RawPr, versionFromRuns } from "../../scripts/pair";
import { hasWachimanSignature, parseWachimanHeader, parseWachimanReview, reviewState } from "../../scripts/parse";

export type Section = "main" | "minor";

export interface T2Finding {
  pr: number;
  reviewId: number;
  commit: string;
  section: Section;
  path: string;
  line: number;
  title: string;
  /** What a reader sees of the finding: the inline comment, the body text, or the first paragraph under "Probably minor". */
  body: string;
  key: string;
}

export interface T2Review {
  pr: number;
  reviewId: number;
  commit: string;
  /** Engine version of the workflow run, else the review's own state marker, else "unknown". */
  engine: string;
  hasSection: boolean;
  main: number;
  minor: number;
}

export interface MinorItem {
  path: string;
  line: number;
  title: string;
  body: string;
  /** The commit named by the item's link; "" when the link has none. */
  commit: string;
}

/** The cache key of a finding: sha256 of its path, line, title and body (as a JSON array, so no field can run into the next). */
export const findingKey = (path: string, line: number, title: string, body: string): string =>
  createHash("sha256").update(JSON.stringify([path, line, title, body])).digest("hex");

const SECTION_OPEN = /^<details><summary>Probably minor \(\d+\)<\/summary>\s*$/;
const LINK = "\\[`([^`]+)`\\]\\((https://github\\.com/[^/]+/[^/]+/blob/([0-9a-f]+)/([^#)\\s]+)(?:#L(\\d+))?[^)]*)\\)";
/** `**[n. ]<link> · <title>**`: the head of a row in the full form. */
const FULL_HEAD = new RegExp(`^\\*\\*(?:\\d+\\. )?${LINK} · (.+)\\*\\*$`, "u");
/** `- [n. ]<link> · <title> · <word>`: the head of a row in the one-line form. */
const ONE_LINE = new RegExp(`^- (?:\\d+\\. )?${LINK} · (.+)$`, "u");
/** `**Should** · a change is expected; … · Track record: …`: the priority line under a full head. */
const PRIORITY_LINE = /^\*\*[^*]+\*\*(?: · .*)?$/;
const PRIORITY_WORD = /^(.*) · ([A-Z][A-Za-z]*)$/u;

function item(m: RegExpExecArray, title: string, body: string): MinorItem {
  const [, text, , commit, path, line] = m;
  // A link without `#L` still names the line in its text (`file.ts:19`).
  const textLine = /:(\d+)$/.exec(text as string)?.[1];
  return { path: path as string, line: Number(line ?? textLine ?? 0), title: title.trim(), body: body.trim(), commit: commit as string };
}

/** The rows of the "Probably minor" section of a review body; none when the section is absent or shows only a count. */
export function parseMinorSection(body: string): MinorItem[] {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => SECTION_OPEN.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && l.trim() === "</details>");
  const block = lines.slice(start + 1, end < 0 ? undefined : end);
  const out: MinorItem[] = [];
  let current: { m: RegExpExecArray; title: string; text: string[]; afterHead: boolean } | null = null;
  const flush = () => {
    if (current) out.push(item(current.m, current.title, current.text.join("\n")));
    current = null;
  };
  for (const line of block) {
    const one = ONE_LINE.exec(line);
    if (one) {
      flush();
      const rest = one[6] as string;
      out.push(item(one, PRIORITY_WORD.exec(rest)?.[1] ?? rest, ""));
      continue;
    }
    const full = FULL_HEAD.exec(line);
    if (full) {
      flush();
      current = { m: full, title: full[6] as string, text: [], afterHead: true };
      continue;
    }
    if (!current) continue;
    if (current.afterHead && PRIORITY_LINE.test(line)) {
      current.afterHead = false;
      continue;
    }
    current.afterHead = false;
    current.text.push(line);
  }
  flush();
  return out;
}

const stateEngine = (body: string): string => {
  const engine = (reviewState(body) as { engine?: string } | null)?.engine;
  return engine ? `${engine} (state)` : "";
};

export const WACHIMAN_LOGIN = "github-actions[bot]";

/**
 * A review that carries findings: the "At a glance" table of v1.20 and later, or the older "### Summary". `pair.ts`
 * `wachimanReviews` keeps only the older kind, so it cannot be used here; notices ("No new changes to review") and
 * refusals have neither and are skipped.
 */
export const isReviewBody = (body: string): boolean => body.includes("| At a glance |") || body.includes("### Summary");

/** Every Wachiman review of a pull request and its findings, main and minor. */
export function collectFindings(raw: RawPr): { reviews: T2Review[]; findings: T2Finding[] } {
  const reviews: T2Review[] = [];
  const findings: T2Finding[] = [];
  const add = (f: Omit<T2Finding, "key">) => findings.push({ ...f, key: findingKey(f.path, f.line, f.title, f.body) });
  for (const r of raw.reviews) {
    if (r.user.login !== WACHIMAN_LOGIN || !hasWachimanSignature(r.body) || !isReviewBody(r.body)) continue;
    const base = { pr: raw.pr.number, reviewId: r.id, commit: r.commit_id };
    let main = 0;
    // Inline findings: the top-level comments of this review. Their text is the comment.
    for (const c of raw.reviewComments) {
      if (c.user.login !== WACHIMAN_LOGIN || c.in_reply_to_id || c.pull_request_review_id !== r.id) continue;
      const label = parseWachimanHeader(c.body);
      if (!label) continue;
      add({ ...base, section: "main", path: c.path, line: c.original_line ?? c.line ?? 0, title: label.title, body: c.body.trim() });
      main++;
    }
    // Body-only findings (outside the diff, for your information).
    for (const f of parseWachimanReview(r.body)?.body_findings ?? []) {
      add({ ...base, section: "main", path: f.path, line: f.line, title: f.title, body: f.text });
      main++;
    }
    const minor = parseMinorSection(r.body);
    for (const m of minor) add({ ...base, section: "minor", path: m.path, line: m.line, title: m.title, body: m.body });
    reviews.push({
      ...base,
      engine: versionFromRuns(raw.runs[r.commit_id], r.submitted_at) || stateEngine(r.body) || "unknown",
      hasSection: minor.length > 0 || /<details><summary>Probably minor \(\d+\)/.test(r.body),
      main,
      minor: minor.length,
    });
  }
  return { reviews, findings };
}
