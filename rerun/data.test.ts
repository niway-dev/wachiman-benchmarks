import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const PUBLIC_REPO = "niway-dev/wachiman";

/** What a committed row may carry for any repository other than the public one: ids, labels and scores. */
const ALLOWED = new Set(["run", "pr", "id", "severity", "confidence", "behaves", "importance", "label", "hc", "preExisting", "topic", "real"]);
/** Rows of the public repository may also locate the finding. */
const ALLOWED_PUBLIC = new Set([...ALLOWED, "path", "line"]);

const committed = (): string[] => {
  const p = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard", "rerun"]);
  return p.stdout.toString().split("\n").filter(Boolean);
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
      const allowed = row.run === PUBLIC_REPO ? ALLOWED_PUBLIC : ALLOWED;
      for (const k of Object.keys(row)) if (!allowed.has(k)) bad.push(`row ${i + 1}: ${k}`);
    });
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test("the scan rejects a row with finding text", () => {
    const row = { run: "other/repo", pr: "1", id: 1, title: "x" };
    expect(Object.keys(row).filter((k) => !ALLOWED.has(k))).toEqual(["title"]);
    expect(Object.keys({ run: PUBLIC_REPO, path: "a.ts", line: 3 }).filter((k) => !ALLOWED_PUBLIC.has(k))).toEqual([]);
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
