/** The one place suites register. A tier is a module `rerun/<suite>/t<N>.ts` that exports the `TierModule` interface. */
import type { Tier, TierModule } from "./lib/types";

export interface Suite {
  /** Tiers that are built. A tier missing here answers "not built yet". */
  tiers: Partial<Record<Tier, () => Promise<TierModule>>>;
}

export const SUITES: Record<string, Suite> = {
  ranker: { tiers: { 1: () => import("./ranker/t1"), 2: () => import("./ranker/t2"), 3: () => import("./ranker/t3") } },
};
