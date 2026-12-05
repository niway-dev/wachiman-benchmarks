// Phase 3: Wachiman's own verifier on a set of candidates. It calls `verifyFindings` of the engine (not exported in
// 1.24.0), from a scratch copy of the engine source with `export { verifyFindings };` appended; nothing else differs.
// The adapter, model (`config.verifierModel`) and effort (high) are those `openLocalSession` builds for `wachiman local --verify`;
// the head snapshot, the changed files with their patches and the base snapshot are those `wachiman local` builds.
// usage: ENGINE_COPY=<dir> bun verify.ts <case> <rN> <3P|V-all>
// 3P verifies the kept candidates of phase2.json, V-all every candidate. Writes three-phase/verifier/<case>.<rN>.<arm>.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ENGINE = process.env.ENGINE_COPY!;
const WORK = process.env.HARD_WORK!;
const [caseId, rep, arm] = process.argv.slice(2);

const { verifyFindings } = await import(`${ENGINE}/src/engine.ts`);
const { openLocalSession, localScopeInput } = await import(`${ENGINE}/src/local.ts`);
const { snapshotHead, removeSnapshot } = await import(`${ENGINE}/src/connectors/local-git.ts`);

const outFile = join(HERE, "three-phase", "verifier", `${caseId}.${rep}.${arm}.json`);
if (existsSync(outFile)) {
  console.log("exists", outFile);
  process.exit(0);
}
const run = `${caseId}.${rep}`;
const cands = JSON.parse(readFileSync(join(HERE, "three-phase", "candidates.json"), "utf8"))[run].candidates;
const phase2 = JSON.parse(readFileSync(join(HERE, "three-phase", "phase2.json"), "utf8"))[run].items;
const keep = new Set(phase2.filter((i: any) => arm === "V-all" || i.kept).map((i: any) => i.item_id));
const picked = cands.filter((c: any) => keep.has(c.item_id));

const SEVERITY: Record<string, string> = { high: "blocker", medium: "fix", low: "consider" };
const findings = picked.map((c: any) => {
  const first = c.text.match(/^(.{1,140}?[.!?])\s/);
  return {
    path: c.path,
    line: c.line_n,
    severity: SEVERITY[c.severity],
    topic: "bug",
    confidence: "medium",
    title: first ? first[1] : c.text.slice(0, 140),
    body: c.text,
  };
});

const repoDir = `${WORK}/${caseId}/A`;
const base = readFileSync(`${WORK}/${caseId}/base-A.sha`, "utf8").trim();
const log: string[] = [];
const warns: string[] = [];
const env = { ...process.env } as Record<string, string | undefined>;
delete env.ANTHROPIC_API_KEY;
const session = openLocalSession({ profile: "personal", verify: true, repoDir, env, stderr: (l: string) => log.push(l), deps: {} });
const scope = localScopeInput({ repoDir, base, paths: [], log: (l: string) => log.push(l), warn: (l: string) => warns.push(l) });
const input = scope.input;
const costs: any[] = [];
try {
  const options = {
    totalBudgetUsd: session.config.budgetUsd, batchBudgetUsd: session.config.batchBudgetUsd, batchLines: session.config.batchLines,
    batchChars: session.config.batchChars, exclude: session.config.exclude, maxTurns: session.config.maxTurns,
    callTimeoutS: session.config.callTimeoutS, model: session.config.model, effort: session.config.effort, profile: "default",
    verify: { model: session.config.verifierModel, budgetUsd: session.config.verifyBudgetUsd },
  };
  const ctx = {
    describe: `the change in ${caseId}`, headSha: input.change.head.sha, headDir: input.headDir, since: null, paths: [], dropped: 0,
    everyFile: "", meta: {}, instructions: "",
  };
  const deps = {
    provider: session.provider, verifier: session.verifier, log: (l: string) => log.push(l), warn: (l: string) => warns.push(l), costs,
    baseSnapshot: () => {
      const b = snapshotHead(repoDir, base);
      return { dir: b.dir, release: () => removeSnapshot(b.dir) };
    },
  };
  const v = await verifyFindings(deps, options, ctx, findings, input.files, options.verify.budgetUsd);
  const entries = v.record.entries;
  const out = {
    case: caseId, repeat: rep, arm, verifier_model: v.record.model, effort: v.record.effort, status: v.record.status,
    cost_verifier: v.record.costUsd, stop: v.record.stop ?? null, budget_usd: options.verify.budgetUsd,
    calls: costs.map((c) => ({ label: c.label, model: c.model, turns: c.turns, durationMs: c.durationMs, costUsd: c.costUsd, terminalReason: c.terminalReason })),
    verdicts: picked.map((c: any, i: number) => ({
      item_id: c.item_id, verdict: entries[i].status, outcome: entries[i].outcome, severity_after: entries[i].severityAfter ?? null,
      origin: entries[i].origin, unreached: entries[i].unreached ?? false, reason: entries[i].reason,
    })),
    log, warnings: warns,
  };
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(run, arm, "n", picked.length, "status", out.status, "cost", out.cost_verifier, out.verdicts.map((x: any) => x.verdict[0]).join(""));
} finally {
  scope.release();
}
