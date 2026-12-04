/**
 * Step 1: which hunk(s) of the introducing PR's diff hold the bug. Uses the fix PR's patch for the
 * same file. A hunk is marked when (a) a line the fix deletes or rewrites has the same text as a line
 * the hunk added (content match), or (b) the fix's old-side change lies within 5 lines of the lines
 * the hunk added or changed (position match). Content match is reliable across drift; position
 * alone is low confidence and only used when the fix removes nothing it could be matched on.
 *
 *   bun 2026-12-04-jev-router/hunks/resolve-bug-hunks.ts
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { csvLine, parseCsv, readDiff, REPO, OUT_DIR } from "../lib.ts";
import { hunksOfFile, splitHunks } from "./hunk-lib.ts";

const HERE = import.meta.dir;
const CACHE = join(process.env.JEV_CACHE_DIR ?? join(process.env.HOME!, ".cache", "jev-router-eval"), "fixprs");
mkdirSync(CACHE, { recursive: true });

interface FixFile { filename: string; previous_filename?: string; status: string; patch?: string }
function fixFiles(n: number): FixFile[] | null {
  const f = join(CACHE, `${n}.json`);
  if (existsSync(f)) return JSON.parse(readFileSync(f, "utf8"));
  try {
    const out = execFileSync("gh", ["api", "--paginate", `repos/${REPO}/pulls/${n}/files`, "--jq", ".[]"], { maxBuffer: 1 << 28 }).toString();
    const files = out.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as FixFile);
    writeFileSync(f, JSON.stringify(files));
    return files;
  } catch (e) {
    return null;
  }
}

const catalogue = readFileSync(join(OUT_DIR, "..", "t3code", "catalogue.md"), "utf8").split("\n");
function fixPrs(note: string): number[] {
  const m = [...note.matchAll(/Fix PR #(\d+)/g)].map((x) => Number(x[1]));
  if (m.length) return m;
  const id = note.split(". ")[0]!;
  const row = catalogue.find((l) => l.startsWith(`| ${id} |`));
  return row ? [...(row.split(" | ")[1] ?? "").matchAll(/#(\d+)/g)].map((x) => Number(x[1])) : [];
}

const trivial = (s: string) => s.length < 12 || /^[\W\w]{0,1}[})\];,{(]*$/.test(s) || /^(import|export \{|\/\/|\*|\/\*)/.test(s);

const rows = parseCsv(readFileSync(join(OUT_DIR, "bug-files.csv"), "utf8")).filter((r) => r.source !== "none");
const out = [csvLine(["pr", "file", "hunk_index", "hunk_header", "source", "confidence"])];
const unresolved: string[] = [];
const resolvedPrs = new Set<number>();
const allPrs = new Set<number>();
for (const r of rows) {
  const pr = Number(r.pr);
  allPrs.add(pr);
  const diff = readDiff(pr);
  const hunks = diff ? hunksOfFile(diff, r.bug_file) : [];
  const why = (m: string) => unresolved.push(`${pr},${r.bug_file},${m}`);
  if (!hunks.length) { why("bug file has no hunks in the cached intro diff"); continue; }
  const fixes = fixPrs(r.note);
  if (!fixes.length) { why("no fix PR found"); continue; }
  const hit = new Map<number, { src: string; conf: string }>();
  let sawFile = false, fetchFail = false;
  for (const fx of fixes) {
    const files = fixFiles(fx);
    if (!files) { fetchFail = true; continue; }
    const ff = files.find((f) => f.filename === r.bug_file) ?? files.find((f) => f.previous_filename === r.bug_file);
    if (!ff?.patch) continue;
    sawFile = true;
    const renamed = ff.filename !== r.bug_file;
    const fh = splitHunks(ff.patch.startsWith("@@") ? ff.patch : "@@ -0,0 +0,0 @@\n" + ff.patch);
    // old-side deleted text and old-side change positions
    const delText: string[] = [];
    const delPos: number[] = [];
    for (const h of fh) {
      const m = /^@@ -(\d+)/.exec(h.header);
      let old = Number(m?.[1] ?? 0);
      for (const l of h.lines) {
        if (l.startsWith("-")) { delText.push(l.slice(1).trim()); delPos.push(old++); }
        else if (l.startsWith("+")) delPos.push(old);
        else if (!l.startsWith("\\")) old++;
      }
    }
    const addTextFix = new Set(fh.flatMap((h) => h.addedText));
    const nonTrivialDel = delText.filter((t) => !trivial(t));
    for (const h of hunks) {
      const content = nonTrivialDel.some((t) => h.addedText.includes(t));
      // a line the fix deletes that the fix does not re-add verbatim
      const lo = Math.min(...h.addedAt, ...h.deletedAt) - 5, hi = Math.max(...h.addedAt, ...h.deletedAt) + 5;
      const pos = h.added + h.deleted > 0 && delPos.some((p) => p >= lo && p <= hi);
      if (content && pos) hit.set(h.index, { src: renamed ? "content+position-renamed" : "content+position", conf: renamed ? "medium" : "high" });
      else if (content) hit.set(h.index, hit.get(h.index) ?? { src: "content", conf: "medium" });
      else if (pos && nonTrivialDel.length === 0 && !renamed && fixes.length === 1) hit.set(h.index, hit.get(h.index) ?? { src: "position-only", conf: "low" });
    }
  }
  if (!hit.size) { why(!sawFile ? (fetchFail ? "fix PR not fetchable" : "fix PR does not patch the file (rename or other path)") : "no content match and no reliable position match (drift or rewrite)"); continue; }
  resolvedPrs.add(pr);
  for (const [i, v] of hit) out.push(csvLine([pr, r.bug_file, i, hunks[i]!.header, v.src, v.conf]));
}
writeFileSync(join(HERE, "bug-hunks.csv"), out.join("\n") + "\n");
writeFileSync(join(HERE, "bug-hunks-unresolved.csv"), "pr,file,reason\n" + unresolved.join("\n") + "\n");
console.error(`rows ${rows.length}, PRs ${allPrs.size}, resolved PRs ${resolvedPrs.size}, bug-hunk rows ${out.length - 1}, unresolved rows ${unresolved.length}`);
