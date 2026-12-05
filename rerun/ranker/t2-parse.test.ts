import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFixture } from "../../scripts/pair";
import { collectFindings, findingKey, parseMinorSection } from "./t2-parse";

const FIXTURES = join(import.meta.dir, "fixtures");
const review = (pr: number, id: number) =>
  (JSON.parse(readFileSync(join(FIXTURES, `pr-${pr}`, "reviews.json"), "utf8")) as { id: number; body: string }[]).find((r) => r.id === id)!.body;

describe("the Probably minor section", () => {
  test("PR 388 review at 7141440 has 3 minor items with path, line and the paragraph", () => {
    const items = parseMinorSection(review(388, 6198234359));
    expect(items.map((i) => [i.path, i.line])).toEqual([
      [".github/workflows/wachiman-review.yml", 2],
      [".github/workflows/wachiman-review.yml", 22],
      [".github/workflows/wachiman-review.yml", 30],
    ]);
    expect(items[0]!.title).toBe("Header comments still say the caller follows the floating `@v1` tag");
    expect(items[0]!.body).toStartWith("Lines 2-3 and 7-10 state");
    expect(items[0]!.body).not.toContain("Track record");
    expect(items[0]!.commit).toBe("7141440a1bf70c0f3a6d040dccc023951f822f89");
  });

  test("PR 388 review at 07ddb0e has 2 minor items", () => {
    expect(parseMinorSection(review(388, 6198667634)).map((i) => i.line)).toEqual([19, 23]);
  });

  test("a body without the section has none", () => {
    expect(parseMinorSection("### To consider (1)\n\n| a | b |\n")).toEqual([]);
  });

  test("the unnumbered full form, the one-line form and the count-only form", () => {
    const link = "[`a.ts:5`](https://github.com/niway-dev/wachiman/blob/abc123/src/a.ts#L5)";
    const full = `<details><summary>Probably minor (1)</summary>\n\n**${link} · A title · with a dot**\n**Could** · worth a look · Track record: no record yet · seed\n\nFirst.\n\n</details>`;
    expect(parseMinorSection(full)).toMatchObject([{ path: "src/a.ts", line: 5, title: "A title · with a dot", body: "First." }]);
    const oneLine = `<details><summary>Probably minor (2)</summary>\n\n- 3. ${link} · One · Should\n- ${link.replaceAll("5", "6")} · Two · Nit\n\n</details>`;
    expect(parseMinorSection(oneLine).map((i) => [i.line, i.title, i.body])).toEqual([[5, "One", ""], [6, "Two", ""]]);
    expect(parseMinorSection("<details><summary>Probably minor (4)</summary>\n\n4 more probably minor, not shown because of GitHub's size limit. They are in the result JSON.\n\n</details>")).toEqual([]);
  });
});

describe("findings of one pull request", () => {
  test("PR 388: the main finding and the minor ones, per review, with the section marked", () => {
    const { reviews, findings } = collectFindings(readFixture(join(FIXTURES, "pr-388")));
    const withSection = reviews.filter((r) => r.hasSection);
    expect(withSection.map((r) => [r.reviewId, r.minor])).toEqual([[6198234359, 3], [6198667634, 2]]);
    expect(findings.filter((f) => f.section === "minor")).toHaveLength(5);
    const main = findings.filter((f) => f.section === "main");
    expect(main.length).toBeGreaterThan(0);
    expect(main.every((f) => f.body.length > 0 && f.path !== "")).toBe(true);
    expect(new Set(findings.map((f) => f.key)).size).toBe(findings.length);
    expect(reviews.every((r) => r.pr === 388 && r.commit.length === 40)).toBe(true);
  });

  test("PR 380 has no section", () => {
    const { reviews, findings } = collectFindings(readFixture(join(FIXTURES, "pr-380")));
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.some((r) => r.hasSection)).toBe(false);
    expect(findings.every((f) => f.section === "main")).toBe(true);
  });

  test("the engine version comes from the workflow run, else the review's state marker, else unknown", () => {
    const { reviews } = collectFindings(readFixture(join(FIXTURES, "pr-388")));
    expect(reviews.every((r) => r.engine !== "")).toBe(true);
    expect(new Set(reviews.map((r) => r.engine)).size).toBeGreaterThanOrEqual(1);
  });

  test("the key is a sha256 of path, line, title and body", () => {
    const k = findingKey("a.ts", 1, "t", "b");
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(findingKey("a.ts", 1, "t", "b")).toBe(k);
    for (const other of [findingKey("b.ts", 1, "t", "b"), findingKey("a.ts", 2, "t", "b"), findingKey("a.ts", 1, "u", "b"), findingKey("a.ts", 1, "t", "c")]) expect(other).not.toBe(k);
  });
});
