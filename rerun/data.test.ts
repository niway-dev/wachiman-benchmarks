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
  // Tier 2's label cache and the raw fixtures of the public repository have their own rules below.
  const files = committed().filter((f) => /\.jsonl?$/.test(f) && !f.includes("/runs/") && !f.includes("/fixtures/") && !f.endsWith("/labels.jsonl"));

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

  // Tier 3 commits a results.json per run. It may hold ids, labels, scores, counts, costs and links, never a path,
  // a line, a title, a body or code, whichever repository the findings came from.
  const FORBIDDEN_KEYS = new Set(["path", "file", "files", "line", "lines", "title", "body", "text", "code", "candidate", "matched_candidate", "must_mention", "stderr", "stdout"]);
  const forbiddenKeys = (value: unknown, at = ""): string[] =>
    Array.isArray(value)
      ? value.flatMap((v, i) => forbiddenKeys(v, `${at}[${i}]`))
      : value && typeof value === "object"
        ? Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => (FORBIDDEN_KEYS.has(k) ? [`${at}.${k}`] : forbiddenKeys(v, `${at}.${k}`)))
        : [];

  test("the tier 3 scan rejects a results file with finding text and accepts counts", () => {
    expect(forbiddenKeys({ sources: { martian: { goldens: 3 }, "demo-shop": { runs: [{ id: "s-001", planted: 1 }] } } })).toEqual([]);
    expect(forbiddenKeys({ sources: { "demo-shop": { runs: [{ id: "s-001", expected: [{ file: "a.ts", lines: [1, 2] }] }] } } })).toHaveLength(2);
  });

  test.each(committed().filter((f) => /\/runs\/[^/]+-t3\/results\.json$/.test(f)))("%s holds no finding text or location", (file) => {
    expect(forbiddenKeys(JSON.parse(readFileSync(join(ROOT, file), "utf8")))).toEqual([]);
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

/** AC8, tier 2: the only repository whose findings may be committed with their text is the public one. */
describe("tier 2 data comes only from the public repository (AC8)", () => {
  const LABELS_FILE = "rerun/ranker/labels.jsonl";
  const LABEL_KEYS = ["repo", "pr", "path", "line", "key", "model", "label", "reason", "section"];

  /** Every row of a label cache that is not from the public repository, or that carries a field the cache does not define. */
  const badRows = (rows: Record<string, unknown>[]): string[] =>
    rows.flatMap((r, i) => [
      ...(r.repo !== PUBLIC_REPO ? [`row ${i + 1}: repo ${String(r.repo)}`] : []),
      ...Object.keys(r).filter((k) => !LABEL_KEYS.includes(k)).map((k) => `row ${i + 1}: key ${k}`),
    ]);

  test("every row of labels.jsonl is from niway-dev/wachiman and has only the cache's fields", () => {
    const rows = committed().includes(LABELS_FILE) ? rowsOf(LABELS_FILE) : [];
    expect(badRows(rows)).toEqual([]);
  });

  test("the check rejects a row of another repository and an extra field", () => {
    const ok = { repo: PUBLIC_REPO, pr: 1, path: "a", line: 1, key: "k", model: "haiku", label: "style", reason: "r", section: "main" };
    expect(badRows([ok])).toEqual([]);
    expect(badRows([{ ...ok, repo: "other/repo" }])).toEqual(["row 1: repo other/repo"]);
    expect(badRows([{ ...ok, body: "text" }])).toEqual(["row 1: key body"]);
  });

  /** The repository a URL points at, for github.com and api.github.com/repos URLs; user and app URLs name none. */
  const repoOf = (url: string): string | null => {
    const m = /^https:\/\/(?:api\.)?github\.com\/(?:repos\/)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/.exec(url);
    if (!m || /^https:\/\/api\.github\.com\/(users|orgs)\//.test(url) || m[1] === "apps") return null;
    return `${m[1]}/${(m[2] as string).replace(/\.git$/, "")}`;
  };
  const urlsIn = (text: string): string[] => text.match(/https:\/\/(?:api\.)?github\.com\/[^\s"'<>)\]`]*/g) ?? [];

  test("repoOf names the repository of a URL", () => {
    expect(repoOf("https://github.com/niway-dev/wachiman/blob/abc/a.ts#L1")).toBe("niway-dev/wachiman");
    expect(repoOf("https://api.github.com/repos/other/repo/pulls/1")).toBe("other/repo");
    expect(repoOf("https://api.github.com/users/csdev19")).toBeNull();
    expect(repoOf("https://github.com/apps/github-actions")).toBeNull();
  });

  const fixtureFiles = committed().filter((f) => f.startsWith("rerun/ranker/fixtures/") && f.endsWith(".json"));
  test("there are fixtures to scan", () => {
    expect(fixtureFiles.length).toBeGreaterThan(0);
  });
  test.each(fixtureFiles)("%s links only to niway-dev/wachiman", (file) => {
    // A URL with one path segment (a profile or organisation) names no repository.
    const other = urlsIn(readFileSync(join(ROOT, file), "utf8")).filter((u) => {
      const repo = repoOf(u);
      return repo !== null && repo !== PUBLIC_REPO;
    });
    expect(other.slice(0, 3)).toEqual([]);
  });
});
