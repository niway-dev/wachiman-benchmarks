import { describe, expect, test } from "bun:test";
import { formatPlan, parseCap, requireCap } from "./cost";
import { ExitError, type Plan } from "./types";

const plan = (over: Partial<Plan> = {}): Plan => ({ calls: 0, usd: 0, paid: false, note: "", ...over });
const codeOf = (fn: () => unknown): number | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as ExitError).code;
  }
  return undefined;
};

describe("parseCap", () => {
  test("reads a positive number", () => {
    expect(parseCap("2.5")).toBe(2.5);
    expect(parseCap(undefined)).toBeUndefined();
  });
  test.each(["abc", "0", "-1", "Infinity", ""])("refuses %p with exit 2", (v) => {
    expect(codeOf(() => parseCap(v))).toBe(2);
  });
});

describe("requireCap", () => {
  test("free work needs no cap", () => {
    expect(() => requireCap(plan(), undefined)).not.toThrow();
  });
  test("paid work without a cap exits 2 and names the flag", () => {
    const p = plan({ paid: true, calls: 3 });
    expect(codeOf(() => requireCap(p, undefined))).toBe(2);
    expect(() => requireCap(p, undefined)).toThrow("--cap-usd");
  });
  test("paid work with a cap passes, even when no call is planned", () => {
    expect(() => requireCap(plan({ paid: true }), 1)).not.toThrow();
  });
});

describe("formatPlan", () => {
  test("says the cost is unknown instead of printing $0.0000 when the price was not found", () => {
    expect(formatPlan(plan({ calls: 3, costUnknown: "price not found in src/ranker/prompt.ts" }))).toBe(
      "dry run: 3 planned calls, cost unknown (price not found in src/ranker/prompt.ts). Nothing was called or written.",
    );
  });
  test("states the planned calls and the estimated cost", () => {
    expect(formatPlan(plan())).toBe("dry run: 0 planned calls, estimated cost $0.0000. Nothing was called or written.");
    expect(formatPlan(plan({ calls: 12, usd: 0.1234, note: "uncached batches" }))).toBe(
      "dry run: 12 planned calls, estimated cost $0.1234 (uncached batches). Nothing was called or written.",
    );
  });
});

describe("formatPlan details", () => {
  test("appends the detail lines of a plan after the summary line", () => {
    const text = formatPlan({ calls: 2, usd: 1, paid: true, note: "n", lines: ["a", "b"] });
    expect(text.split("\n")).toHaveLength(3);
    expect(text.split("\n").slice(1)).toEqual(["a", "b"]);
  });
});
