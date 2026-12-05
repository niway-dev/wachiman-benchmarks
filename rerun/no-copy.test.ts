import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const trackedAndNew = (): string[] => {
  const p = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard", "rerun"]);
  return p.stdout.toString().split("\n").filter(Boolean);
};

/** AC3: the rule is the engine's. Nothing under rerun/ may define ranking, threshold or eligibility code. */
describe("no rule code under rerun/ (AC3)", () => {
  const sources = trackedAndNew().filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  test("there are sources to scan", () => {
    expect(sources).toContain("rerun/ranker/t1.ts");
  });

  const DEFINITIONS = [
    /\b(function|const|let|var)\s+(averageRanks|rankFindings|sectionOfScore|isRankerEligible|confidenceValue)\b/,
    /\bMINOR_THRESHOLD\s*=/,
    /\b(averageRanks|rankFindings|isRankerEligible)\s*[=:]\s*(\(|function|async)/,
  ];

  test.each(DEFINITIONS.map((d) => d.source))("no file matches %s", (source) => {
    const re = new RegExp(source);
    const hits = sources.filter((f) => readFileSync(join(ROOT, f), "utf8").split("\n").some((l) => re.test(l)));
    expect(hits).toEqual([]);
  });
});
