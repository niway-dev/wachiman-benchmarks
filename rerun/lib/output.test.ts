import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HISTORY_HEADER, hashFiles, runDirName, writeRun, type RunRecord } from "./output";

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rerun-output-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const record = (over: Partial<RunRecord> = {}): RunRecord => ({
  suite: "ranker",
  tier: 1,
  tag: "v1.25.0",
  commit: "718e7d649a76690cca894bef553ff5d431699567",
  date: "2026-12-05",
  inputs: [{ file: "data/a.jsonl", sha256: "ab" }],
  figures: { moved: 1 },
  report: "# Report\n",
  summary: ["line 1", "line 2"],
  headline: "moved 1",
  ...over,
});

describe("writeRun", () => {
  test("writes report.md and results.json in runs/<date>-<tag>-t<N>/", () => {
    const summary = writeRun(root, record());
    const dir = join(root, "runs", "2026-12-05-v1.25.0-t1");
    expect(runDirName(record())).toBe("2026-12-05-v1.25.0-t1");
    expect(readFileSync(join(dir, "report.md"), "utf8")).toBe("# Report\n");
    expect(JSON.parse(readFileSync(join(dir, "results.json"), "utf8"))).toEqual({
      suite: "ranker",
      tier: 1,
      tag: "v1.25.0",
      commit: "718e7d649a76690cca894bef553ff5d431699567",
      date: "2026-12-05",
      inputs: [{ file: "data/a.jsonl", sha256: "ab" }],
      figures: { moved: 1 },
    });
    expect(summary).toEqual(["line 1", "line 2"]);
  });

  test("refuses a summary of more than 20 lines", () => {
    expect(() => writeRun(root, record({ summary: Array.from({ length: 21 }, (_, i) => `l${i}`) }))).toThrow(/20 lines/);
    expect(existsSync(join(root, "runs"))).toBe(false);
  });

  test("creates history.md with the fixed header and one row", () => {
    writeRun(root, record());
    const text = readFileSync(join(root, "history.md"), "utf8");
    expect(text).toContain(HISTORY_HEADER);
    const rows = text.split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows).toEqual(["| 2026-12-05 | v1.25.0 | 718e7d6 | 1 | moved 1 | [report](runs/2026-12-05-v1.25.0-t1/report.md) |"]);
  });

  test("puts the newest row first, above the older one", () => {
    writeRun(root, record({ date: "2026-12-05" }));
    writeRun(root, record({ date: "2026-12-06", tag: "v1.26.0", headline: "newer" }));
    const rows = readFileSync(join(root, "history.md"), "utf8").split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows.map((r) => r.split(" | ")[1]!.trim())).toEqual(["v1.26.0", "v1.25.0"]);
    expect(rows[0]).toContain("newer");
  });

  test("a rerun on the same day, tag and tier replaces the run directory and its row", () => {
    writeRun(root, record({ headline: "first" }));
    writeFileSync(join(root, "runs/2026-12-05-v1.25.0-t1/stale.txt"), "x");
    writeRun(root, record({ headline: "second" }));
    const rows = readFileSync(join(root, "history.md"), "utf8").split("\n").filter((l) => l.startsWith("| 2026"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain("second");
    expect(existsSync(join(root, "runs/2026-12-05-v1.25.0-t1/stale.txt"))).toBe(false);
  });

  test("a failed write leaves the previous run in place and no temporary directory behind", () => {
    writeRun(root, record({ report: "# Good\n" }));
    expect(() => writeRun(root, record({ report: undefined as unknown as string }))).toThrow();
    expect(readFileSync(join(root, "runs/2026-12-05-v1.25.0-t1/report.md"), "utf8")).toBe("# Good\n");
    expect(readdirSync(join(root, "runs"))).toEqual(["2026-12-05-v1.25.0-t1"]);
  });

  test("a hand-edited separator and notes below the table lose nothing", () => {
    writeFileSync(
      join(root, "history.md"),
      "# ranker runs\n\n| Date | Version | Commit | Tier | Headline | Run |\n|:--|---|---|---|---|---|\n| 2026-12-01 | v1.24.0 | abc1234 | 1 | old | [report](runs/old/report.md) |\n\nA note written by hand.\n",
    );
    writeRun(root, record());
    const text = readFileSync(join(root, "history.md"), "utf8");
    expect(text.split("\n").filter((l) => l.startsWith("| 2026")).map((l) => l.split(" | ")[1])).toEqual(["v1.25.0", "v1.24.0"]);
    expect(text).toContain("A note written by hand.");
    expect(text.match(/\| Date \|/g)).toHaveLength(1);
  });

  test("a history without a table keeps its text and gets a fresh header and row on top", () => {
    writeFileSync(join(root, "history.md"), "Some prose.\n| 2026-12-01 | v1.24.0 | stray row |\n");
    writeRun(root, record());
    const text = readFileSync(join(root, "history.md"), "utf8");
    expect(text.startsWith(HISTORY_HEADER)).toBe(true);
    expect(text).toContain("Some prose.");
    expect(text).toContain("| 2026-12-01 | v1.24.0 | stray row |");
    expect(text).toContain("[report](runs/2026-12-05-v1.25.0-t1/report.md)");
  });

  test("another tier on the same day and tag is a different row", () => {
    writeRun(root, record());
    writeRun(root, record({ tier: 2 }));
    expect(readFileSync(join(root, "history.md"), "utf8").split("\n").filter((l) => l.startsWith("| 2026"))).toHaveLength(2);
  });

  test("a pipe in the headline cannot break the table", () => {
    writeRun(root, record({ headline: "a | b" }));
    const row = readFileSync(join(root, "history.md"), "utf8").split("\n").find((l) => l.startsWith("| 2026"))!;
    expect(row.split(" | ")).toHaveLength(6);
  });
});

describe("hashFiles", () => {
  test("gives each file's path relative to a base and its sha256", () => {
    writeFileSync(join(root, "a.txt"), "abc");
    expect(hashFiles(root, ["a.txt"])).toEqual([
      { file: "a.txt", sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" },
    ]);
  });
});
