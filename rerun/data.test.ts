import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const PUBLIC_REPO = "niway-dev/wachiman";

/** What a committed row may carry for any repository other than the public one: ids, labels and scores. */
const ALLOWED = new Set(["run", "pr", "id", "severity", "confidence", "behaves", "importance", "label", "hc", "preExisting", "topic", "real"]);
/** Rows of the public repository may also locate the finding. */
const ALLOWED_PUBLIC = new Set([...ALLOWED, "path", "line"]);

/** The keys of a row that the data rules do not allow. The check on every committed file and its own test both call it. */
const disallowedKeys = (row: Record<string, unknown>): string[] => {
  const allowed = row.run === PUBLIC_REPO ? ALLOWED_PUBLIC : ALLOWED;
  return Object.keys(row).filter((k) => !allowed.has(k));
};

/** The longest string a row of another repository may carry: ids and labels, never a sentence of finding text. */
const MAX_VALUE_LENGTH = 120;

/** The keys of a row from another repository whose string value is longer than a label or an id can be. */
const longValues = (row: Record<string, unknown>): string[] =>
  row.run === PUBLIC_REPO ? [] : Object.entries(row).filter(([, v]) => typeof v === "string" && v.length > MAX_VALUE_LENGTH).map(([k]) => k);

const committed = (): string[] => {
  const p = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard", "rerun"]);
  // A failed `git ls-files` must fail the scan, not pass it with nothing to scan.
  if (p.exitCode !== 0) throw new Error(`git ls-files failed (${p.exitCode}): ${p.stderr.toString().trim()}`);
  const files = p.stdout.toString().split("\n").filter(Boolean);
  if (files.length === 0) throw new Error("git ls-files returned no files under rerun/");
  return files;
};

const rowsOf = (file: string): Record<string, unknown>[] => {
  const text = readFileSync(join(ROOT, file), "utf8");
  if (file.endsWith(".jsonl")) return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const json = JSON.parse(text) as unknown;
  return Array.isArray(json) ? (json as Record<string, unknown>[]) : [];
};

describe("committed data holds no finding text (AC8)", () => {
  const files = committed().filter((f) => /\.jsonl?$/.test(f) && !f.includes("/runs/"));

  test("the frozen sets are among the files scanned", () => {
    expect(files.filter((f) => f.endsWith(".jsonl")).length).toBeGreaterThanOrEqual(4);
  });

  test.each(files)("%s has only allowed keys", (file) => {
    const bad: string[] = [];
    rowsOf(file).forEach((row, i) => {
      for (const k of disallowedKeys(row)) bad.push(`row ${i + 1}: ${k}`);
      for (const k of longValues(row)) bad.push(`row ${i + 1}: ${k} is longer than ${MAX_VALUE_LENGTH} characters`);
    });
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test("the scan rejects a long string value in a row of another repository", () => {
    expect(longValues({ run: "other/repo", pr: "1", id: "x".repeat(121) })).toEqual(["id"]);
    expect(longValues({ run: "other/repo", pr: "1", id: "x".repeat(120) })).toEqual([]);
    expect(longValues({ run: PUBLIC_REPO, id: "x".repeat(500) })).toEqual([]);
  });

  test("git lists the files of rerun/", () => {
    expect(committed()).toContain("rerun/data.test.ts");
  });

  test("the scan rejects a row with finding text", () => {
    expect(disallowedKeys({ run: "other/repo", pr: "1", id: 1, title: "x" })).toEqual(["title"]);
    expect(disallowedKeys({ run: "other/repo", pr: "1", id: 1, path: "a.ts", line: 3 })).toEqual(["path", "line"]);
    expect(disallowedKeys({ run: PUBLIC_REPO, path: "a.ts", line: 3 })).toEqual([]);
    expect(disallowedKeys({ run: PUBLIC_REPO, body: "text" })).toEqual(["body"]);
  });

  test("no committed file under rerun/ names a private sibling repository", () => {
    // Built from pieces so this file does not trip its own scan.
    const forbidden = [["wachiman", "private"].join("-"), ["kai", "pu"].join("")];
    const hits = committed()
      .filter((f) => !/\.(png|jpg|gz|zip)$/.test(f))
      .flatMap((f) => {
        const text = readFileSync(join(ROOT, f), "utf8").toLowerCase();
        return forbidden.filter((w) => text.includes(w)).map((w) => `${f}: ${w}`);
      });
    expect(hits).toEqual([]);
  });
});
