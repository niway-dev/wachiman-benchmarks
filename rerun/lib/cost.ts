/** Cost control shared by every tier: the dry-run line and the rule that paid work needs a cap. */
import { ExitError, type Plan } from "./types";

export function parseCap(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (v.trim() === "" || !Number.isFinite(n) || n <= 0) throw new ExitError(2, `--cap-usd needs a positive number of dollars, got "${v}"`);
  return n;
}

/** Work that may spend money does not start without `--cap-usd`. */
export function requireCap(plan: Plan, capUsd: number | undefined): void {
  if (plan.paid && capUsd === undefined)
    throw new ExitError(2, `this run may spend money (${plan.calls} planned calls, ${plan.costUnknown ? "cost unknown" : `about $${plan.usd.toFixed(4)}`}); pass --cap-usd <dollars>`);
}

export const formatPlan = (p: Plan): string =>
  [
    `dry run: ${p.calls} planned calls, ${p.costUnknown ? `cost unknown (${p.costUnknown})` : `estimated cost $${p.usd.toFixed(4)}`}${p.note ? ` (${p.note})` : ""}. Nothing was called or written.`,
    ...(p.lines ?? []),
  ].join("\n");
