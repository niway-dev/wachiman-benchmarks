/** Hunk helpers shared by the bug-hunk resolver, the asker and the scorer. */
import { parseDiff } from "../lib.ts";

export interface Hunk {
  index: number;
  header: string;
  /** Body lines after the header line. */
  lines: string[];
  added: number;
  deleted: number;
  /** New-side line numbers of added lines. */
  addedAt: number[];
  /** New-side position where deleted lines were removed (the next new line number). */
  deletedAt: number[];
  /** Trimmed text of added lines. */
  addedText: string[];
  /** File header lines (---/+++ and similar) that precede the hunks. */
  fileHeader: string;
}

export function splitHunks(fileText: string): Hunk[] {
  const lines = fileText.split("\n");
  const first = lines.findIndex((l) => l.startsWith("@@"));
  if (first < 0) return [];
  const fileHeader = lines.slice(0, first).join("\n");
  const hunks: Hunk[] = [];
  let cur: Hunk | null = null;
  let newLine = 0;
  for (const l of lines.slice(first)) {
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (m) {
      cur = { index: hunks.length, header: l, lines: [], added: 0, deleted: 0, addedAt: [], deletedAt: [], addedText: [], fileHeader };
      hunks.push(cur);
      newLine = Number(m[1]);
      continue;
    }
    if (!cur) continue;
    cur.lines.push(l);
    if (l.startsWith("+")) {
      cur.added++;
      cur.addedAt.push(newLine++);
      cur.addedText.push(l.slice(1).trim());
    } else if (l.startsWith("-")) {
      cur.deleted++;
      cur.deletedAt.push(newLine);
    } else if (l.startsWith("\\")) {
      // no newline marker
    } else newLine++;
  }
  return hunks;
}

export const hunksOfFile = (diff: string, path: string): Hunk[] => {
  const f = parseDiff(diff).find((x) => x.path === path && !x.dropped);
  return f ? splitHunks(f.text) : [];
};
