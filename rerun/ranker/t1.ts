/**
 * Ranker, tier 1: replay frozen, labelled and already scored findings through the rule of an engine tag.
 *
 * The rule, its threshold, the eligibility test and the replay all come from the engine at the tag, imported by
 * absolute path. Nothing here ranks, thresholds or decides eligibility; this file loads data, calls the engine and
 * counts what moved.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { hashFiles } from "../lib/output";
import { type Engine, ExitError, type InputFile, type Plan, type TierContext, type TierResult } from "../lib/types";

export const DATA_DIR = join(import.meta.dir, "data");

/** Rows per Jev request batch when re-scoring. */
const BATCH = 20;
/** The engine's own estimate of input tokens per call before it has measured any (`scoreWithCache`). */
const TOKENS_PER_CALL = 2_400;
const S_CANDIDATES = [4.1, 5.1];
const IMPORTANCE_THRESHOLDS = [0.5, 1.0, 1.5, 2.0, 2.5];
const REAL_LABELS = ["real-bug", "real-minor", "style", "false", "unsure"] as const;
const REAL_SET = "wachiman-real";

export interface Row {
  run: string;
  pr: string;
  id: string | number;
  severity: string;
  confidence: string | null;
  behaves: number;
  importance: number;
  label: "golden" | "fp" | "neither";
  hc: boolean;
  preExisting?: boolean;
  topic?: string;
  real?: string;
}

interface SetsFile {
  promptVersion: string;
  rankerModel: string;
  sets: { name: string; file: string }[];
}

/** The part of `scripts/ranker-agreement.ts` `Exported` that a re-score reads. */
interface Exported {
  run: string;
  pr: string;
  id: string | number;
  severity: string;
  path: string;
  line: number;
  title: string;
  body: string;
  code: string | null;
}

interface Stats {
  moved: number;
  eligible: number;
  goldens: number;
  movedGoldens: number;
  hcGoldens: number;
  movedHcGoldens: number;
}

/** The engine modules a replay needs, loaded by absolute path from the extract. */
export interface Modules {
  replay: {
    parseJsonl(text: string): Row[];
    movedRows(rows: Row[], threshold: number): Set<Row>;
    prStats(rows: Row[], threshold: number): Stats;
  };
  rule: { MINOR_THRESHOLD: number; sectionOfScore(score: number | undefined, threshold?: number): "main" | "minor" };
  eligible: { isRankerEligible(f: { severity: string; topic: string; origin?: string }): boolean };
  prompt: { PROMPT_VERSION: string; RANKER_MODEL: string; JEV_PRICES: Record<string, { input: number }> };
}

interface Agreement {
  scoreWithCache(
    states: string[],
    rep: string,
    cache: Cache,
    opts: { key: string; capUsd: number; save: () => void; batch: number; score?: TierContext["deps"]["score"] },
  ): Promise<({ behaves: number; importance: number } | undefined)[]>;
  cacheKey(state: string, rep: string): string;
  StopRun: new (...a: never[]) => Error;
}

interface Cache {
  inputTokens: number;
  calls: number;
  failedCalls: number;
  scores: Record<string, { behaves: number; importance: number }>;
}

const load = <T>(dir: string, file: string): Promise<T> => import(join(dir, file)) as Promise<T>;

export async function modules(dir: string): Promise<Modules> {
  const [replay, rule, eligible, prompt] = await Promise.all([
    load<Modules["replay"]>(dir, "scripts/ranker-replay.ts"),
    load<Modules["rule"]>(dir, "src/ranker/rule.ts"),
    load<Modules["eligible"]>(dir, "src/ranker/eligible.ts"),
    load<Modules["prompt"]>(dir, "src/ranker/prompt.ts"),
  ]);
  return { replay, rule, eligible, prompt };
}

const readSets = (): SetsFile => JSON.parse(readFileSync(join(DATA_DIR, "sets.json"), "utf8")) as SetsFile;

export const fmt = (t: number) => (Number.isInteger(t) ? t.toFixed(1) : String(t));
const rowKey = (run: string, pr: string, id: string | number) => JSON.stringify([run, pr, String(id)]);

// ---- re-scoring (--rescore) ----

function readStates(ctx: TierContext): Exported[] {
  const file = ctx.flags.states;
  if (!file) throw new ExitError(2, "--rescore needs --states <file>: a local JSON array of findings with their text and code");
  if (!existsSync(file)) throw new ExitError(2, `--states ${file}: no such file`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new ExitError(2, `--states ${file}: not valid JSON (${(e as Error).message})`);
  }
  if (!Array.isArray(parsed)) throw new ExitError(2, `--states ${file}: expected a JSON array of findings`);
  const required = ["run", "pr", "id", "severity", "path", "line", "title", "body"];
  parsed.forEach((f, i) => {
    const missing = f === null || typeof f !== "object" || Array.isArray(f) ? required : required.filter((k) => !Object.hasOwn(f, k));
    if (missing.length) throw new ExitError(2, `--states ${file}: entry ${i} is not a finding with ${required.join(", ")} (missing: ${missing.join(", ")})`);
  });
  return parsed as Exported[];
}

/** The arguments a paid re-score needs, checked before the engine is extracted and installed. */
function checkRescoreArgs(ctx: TierContext): void {
  if (!ctx.env.TYPESAFE_API_KEY) throw new ExitError(2, "--rescore needs TYPESAFE_API_KEY in the environment");
  if (ctx.flags.capUsd === undefined) throw new ExitError(2, "--rescore needs --cap-usd <dollars>");
  readStates(ctx);
}

/** One cache per model and prompt version, shared by every tag that uses them: the engine's keys already hold both. */
const cachePath = (ctx: TierContext, m: Modules) => join(ctx.cacheRoot, "jev", `${m.prompt.RANKER_MODEL}-${m.prompt.PROMPT_VERSION}.json`);

function readCache(path: string): Cache {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Cache) : { inputTokens: 0, calls: 0, failedCalls: 0, scores: {} };
}

/**
 * The state sent to Jev for one exported finding. The engine's `stateOf` in `scripts/ranker-agreement.ts` is not
 * exported, so this repeats its three lines on the engine's own `buildState`.
 */
async function statesOf(dir: string, exported: Exported[]): Promise<(string | undefined)[]> {
  const { buildState } = await load<{
    buildState(f: Pick<Exported, "severity" | "path" | "line" | "title" | "body">, read: (p: string) => string | undefined): string | undefined;
  }>(dir, "src/ranker/state.ts");
  return exported.map((f) =>
    buildState({ severity: f.severity, path: f.path, line: f.line, title: f.title, body: f.body }, (p) =>
      p === f.path && f.code !== null ? f.code : undefined,
    ),
  );
}

/**
 * `--dry-run --rescore`: plans from git only. The prompt version, model and price are read from the tag's
 * `src/ranker/prompt.ts` with a regex; the engine is neither extracted nor installed. Without the engine's `cacheKey`
 * and `buildState` the plan cannot tell which states are already in the Jev cache, so it counts every exported
 * finding and says the figure is an upper bound.
 */
function planRescoreFromGit(ctx: TierContext): Plan {
  const text = ctx.engineFile("src/ranker/prompt.ts");
  const version = text?.match(/PROMPT_VERSION\s*=\s*"([^"]+)"/)?.[1];
  const model = text?.match(/RANKER_MODEL\s*=\s*"([^"]+)"/)?.[1];
  const price = model && text ? Number(text.match(new RegExp(`"${model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}":\\s*\\{\\s*input:\\s*([0-9.]+)`))?.[1] ?? 0) : 0;
  const calls = readStates(ctx).length;
  const cache = model && version ? readCache(join(ctx.cacheRoot, "jev", `${model}-${version}.json`)) : undefined;
  const perCall = cache && cache.calls > 0 ? Math.ceil((cache.inputTokens / cache.calls) * 1.3) : TOKENS_PER_CALL;
  return {
    calls,
    usd: (calls * perCall * price) / 1e6,
    ...(price > 0 ? {} : { costUnknown: "price not found in src/ranker/prompt.ts" }),
    paid: true,
    note: `estimate before the engine is read: an upper bound of ${calls} exported findings, cache hits and findings without a state not subtracted; about ${perCall} input tokens each`,
  };
}

async function planRescore(ctx: TierContext, engine: Engine): Promise<Plan> {
  const m = await modules(engine.dir);
  const ag = await load<Agreement>(engine.dir, "scripts/ranker-agreement.ts");
  const cache = readCache(cachePath(ctx, m));
  const states = (await statesOf(engine.dir, readStates(ctx))).filter((s): s is string => s !== undefined);
  const todo = new Set(states.filter((s) => !cache.scores[ag.cacheKey(s, "main")]));
  const price = m.prompt.JEV_PRICES[m.prompt.RANKER_MODEL]?.input ?? 0;
  const perCall = cache.calls > 0 ? Math.ceil((cache.inputTokens / cache.calls) * 1.3) : TOKENS_PER_CALL;
  return {
    calls: todo.size,
    usd: (todo.size * perCall * price) / 1e6,
    paid: true,
    note: `${todo.size} of ${new Set(states).size} states are not in the Jev cache; about ${perCall} input tokens each`,
  };
}

interface Rescored {
  scores: Map<string, { behaves: number; importance: number }>;
  summary: { exported: number; scored: number; noState: number; unscored: number; calls: number; inputTokens: number; usd: number };
}

async function rescore(ctx: TierContext, engine: Engine, m: Modules): Promise<Rescored> {
  checkRescoreArgs(ctx);
  const key = ctx.env.TYPESAFE_API_KEY!;
  const exported = readStates(ctx);
  const ag = await load<Agreement>(engine.dir, "scripts/ranker-agreement.ts");
  const built = await statesOf(engine.dir, exported);
  const pairs = exported.flatMap((f, i) => (built[i] === undefined ? [] : [{ f, state: built[i]! }]));
  const path = cachePath(ctx, m);
  mkdirSync(dirname(path), { recursive: true });
  const cache = readCache(path);
  const before = { calls: cache.calls, tokens: cache.inputTokens };
  // What the file held at the last load or save of this run; the counters this run added are the cache minus this.
  const base = { calls: cache.calls, inputTokens: cache.inputTokens, failedCalls: cache.failedCalls };
  // What other writers added to the counters while this run was going; taken out of this run's own summary.
  const foreign = { calls: 0, inputTokens: 0 };
  // Another re-score may have saved since this one read the file. At each save the file is read again and merged:
  // scores by key, added in place (the engine holds `cache.scores`, so it is never swapped for a new object), and
  // counters as disk + this run's own delta since the last load or save, so nothing is counted twice. This protects
  // only against sequential or overlapping writers that re-read at save time; it is not a lock, and two saves
  // that interleave between the read and the rename can still lose one writer's delta.
  const save = () => {
    const onDisk = readCache(path);
    for (const [k, v] of Object.entries(onDisk.scores)) if (!Object.hasOwn(cache.scores, k)) cache.scores[k] = v;
    const own = { calls: cache.calls - base.calls, inputTokens: cache.inputTokens - base.inputTokens, failedCalls: cache.failedCalls - base.failedCalls };
    foreign.calls += onDisk.calls - base.calls;
    foreign.inputTokens += onDisk.inputTokens - base.inputTokens;
    cache.calls = onDisk.calls + own.calls;
    cache.inputTokens = onDisk.inputTokens + own.inputTokens;
    cache.failedCalls = onDisk.failedCalls + own.failedCalls;
    Object.assign(base, { calls: cache.calls, inputTokens: cache.inputTokens, failedCalls: cache.failedCalls });
    const tmp = `${path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(cache));
    renameSync(tmp, path);
  };
  let scored: ({ behaves: number; importance: number } | undefined)[];
  try {
    scored = await ag.scoreWithCache(
      pairs.map((p) => p.state),
      "main",
      cache,
      { key, capUsd: ctx.flags.capUsd, save, batch: BATCH, ...(ctx.deps.score ? { score: ctx.deps.score } : {}) },
    );
  } catch (e) {
    if (e instanceof ag.StopRun) throw new ExitError(1, `re-scoring stopped: ${e.message}; scores so far are kept in the Jev cache`);
    throw e;
  }
  const scores = new Map<string, { behaves: number; importance: number }>();
  pairs.forEach((p, i) => {
    if (scored[i]) scores.set(rowKey(p.f.run, p.f.pr, p.f.id), scored[i]!);
  });
  const inputTokens = cache.inputTokens - before.tokens - foreign.inputTokens;
  return {
    scores,
    summary: {
      exported: exported.length,
      scored: scores.size,
      noState: exported.length - pairs.length,
      unscored: pairs.length - scores.size,
      calls: cache.calls - before.calls - foreign.calls,
      inputTokens,
      usd: (inputTokens * (m.prompt.JEV_PRICES[m.prompt.RANKER_MODEL]?.input ?? 0)) / 1e6,
    },
  };
}

// ---- the replay ----

export interface RuleFigures extends Stats {
  goldensHidden: number;
  hcHidden: number;
  /** Only for a set with hand labels: eligible Consider findings and how many moved, per label. */
  byLabel?: Record<string, { total: number; eligible: number; moved: number }>;
}

export interface SetFigures {
  name: string;
  /** False when a re-score scored none of the set's rows: its figures are not results. */
  rescored: boolean;
  findings: number;
  goldens: number;
  hcGoldens: number;
  rules: Record<string, RuleFigures>;
}

export const RULES = (shipped: number) => [
  { id: "shipped", label: `shipped s<${fmt(shipped)}`, kind: "s" as const, t: shipped },
  // A candidate equal to the shipped threshold would repeat the shipped row, so it is dropped from the candidates.
  ...S_CANDIDATES.filter((t) => t !== shipped).map((t) => ({ id: `s<${fmt(t)}`, label: `s<${fmt(t)}`, kind: "s" as const, t })),
  ...IMPORTANCE_THRESHOLDS.map((t) => ({ id: `imp<${fmt(t)}`, label: `imp<${fmt(t)}`, kind: "imp" as const, t })),
];

function figuresOf(m: Modules, rows: Row[]): { eligible: (r: Row) => boolean; rule: (kind: "s" | "imp", t: number) => RuleFigures } {
  // Same input as the replay's private `isEligible`: the engine's test, fed severity, topic (default bug) and origin.
  const eligible = (r: Row) =>
    m.eligible.isRankerEligible({
      severity: r.severity,
      topic: r.topic ?? "bug",
      ...(r.preExisting ? { origin: "pre-existing" } : {}),
    });
  const hasLabels = rows.some((r) => r.real !== undefined);
  const count = (moved: Set<Row>) => {
    const golden = (rs: Iterable<Row>, hc: boolean) => [...rs].filter((r) => r.label === "golden" && (!hc || r.hc)).length;
    const base = {
      goldens: golden(rows, false),
      hcGoldens: golden(rows, true),
      movedGoldens: golden(moved, false),
      movedHcGoldens: golden(moved, true),
    };
    const byLabel = hasLabels
      ? Object.fromEntries(
          REAL_LABELS.map((l) => [l, { total: rows.filter((r) => r.real === l).length, eligible: rows.filter((r) => r.real === l && eligible(r)).length, moved: [...moved].filter((r) => r.real === l).length }]),
        )
      : undefined;
    return { base, byLabel };
  };
  return {
    eligible,
    rule(kind, t) {
      if (kind === "s") {
        const s = m.replay.prStats(rows, t);
        const { byLabel } = count(m.replay.movedRows(rows, t));
        return { ...s, goldensHidden: s.movedGoldens, hcHidden: s.movedHcGoldens, ...(byLabel ? { byLabel } : {}) };
      }
      // Importance only: the engine's cut, `sectionOfScore`, applied to `importance` over the eligible rows.
      const moved = new Set(rows.filter((r) => eligible(r) && m.rule.sectionOfScore(r.importance, t) === "minor"));
      const { base, byLabel } = count(moved);
      return {
        moved: moved.size,
        eligible: rows.filter(eligible).length,
        ...base,
        goldensHidden: base.movedGoldens,
        hcHidden: base.movedHcGoldens,
        ...(byLabel ? { byLabel } : {}),
      };
    },
  };
}

export function replaySet(m: Modules, name: string, rows: Row[], rescored = true): SetFigures {
  const f = figuresOf(m, rows);
  const rules = Object.fromEntries(RULES(m.rule.MINOR_THRESHOLD).map((r) => [r.id, f.rule(r.kind, r.t)]));
  const any = Object.values(rules)[0]!;
  return { name, rescored, findings: rows.length, goldens: any.goldens, hcGoldens: any.hcGoldens, rules };
}

// ---- output ----

/** A set with no High or Critical golden has no HC figure to report: 0 would read as a result. */
const hcCell = (s: SetFigures, r: RuleFigures) => (s.hcGoldens === 0 ? "n/a" : String(r.hcHidden));
export const triple = (s: SetFigures, r: RuleFigures) => (s.rescored ? `${r.moved}/${r.goldensHidden}/${hcCell(s, r)}` : "n/a (not rescored)");
const labelsOf = (r: RuleFigures) =>
  REAL_LABELS.map((l) => {
    const b = r.byLabel![l]!;
    return `${l} ${b.moved} (${b.eligible} of ${b.total} eligible)`;
  }).join(", ");

function summarize(engine: Engine, m: Modules, sets: SetFigures[], rescored: Rescored | undefined): string[] {
  const rules = RULES(m.rule.MINOR_THRESHOLD);
  const widths = sets.map((s) => Math.max(s.name.length, 12));
  const idWidth = Math.max(...rules.map((r) => r.label.length));
  const header = ["rule".padEnd(idWidth), ...sets.map((s, i) => s.name.padEnd(widths[i]!))].join("  ");
  const lines = [
    `ranker tier 1 on ${engine.tag} (${engine.commit.slice(0, 7)}), prompt ${m.prompt.PROMPT_VERSION}, model ${m.prompt.RANKER_MODEL}, ` +
      (rescored ? `scores re-scored (${rescored.summary.calls} calls; ${rescored.summary.scored} of ${rescored.summary.exported} findings re-scored)` : "frozen scores, 0 calls"),
    "findings moved to Probably minor / goldens hidden / High or Critical goldens hidden",
    header,
    ...rules.map((r) => [r.label.padEnd(idWidth), ...sets.map((s, i) => triple(s, s.rules[r.id]!).padEnd(widths[i]!))].join("  ").trimEnd()),
  ];
  const real = sets.find((s) => s.rescored && s.rules.shipped?.byLabel);
  if (real) {
    const r = real.rules.shipped!;
    lines.push(`${real.name}, shipped rule: ${r.moved} of ${r.eligible} eligible Consider findings moved; by label: ${labelsOf(r)}`);
  }
  return lines;
}

function report(engine: Engine, m: Modules, sets: SetFigures[], inputs: InputFile[], rescored: Rescored | undefined): string {
  const rules = RULES(m.rule.MINOR_THRESHOLD);
  const out = [
    `# Ranker tier 1: ${engine.tag}`,
    "",
    `- Engine: ${engine.tag}, commit ${engine.commit}`,
    `- Shipped rule: \`s < ${fmt(m.rule.MINOR_THRESHOLD)}\` (\`MINOR_THRESHOLD\` of this tag); \`s = behaves + importance\`; the rule runs per pull request over its eligible Consider findings`,
    `- Prompt ${m.prompt.PROMPT_VERSION}, model ${m.prompt.RANKER_MODEL}`,
    rescored
      ? `- Scores: re-scored through the Jev cache: ${rescored.summary.scored} of ${rescored.summary.exported} exported findings scored (${rescored.summary.noState} without a state, ${rescored.summary.unscored} unscored); ${rescored.summary.calls} calls, ${rescored.summary.inputTokens} input tokens, $${rescored.summary.usd.toFixed(4)}; findings not exported are left out`
      : "- Scores: frozen with the data, no call made",
    "",
    "Moved = findings the rule puts in \"Probably minor\". Hidden = labelled goldens among them (HC = High or Critical).",
    "",
  ];
  for (const s of sets) {
    if (!s.rescored) {
      out.push(`## ${s.name}`, "", "Not rescored: the re-score covered none of this set's findings, so there are no figures (n/a).", "");
      continue;
    }
    out.push(`## ${s.name}`, "", `${s.findings} findings, ${s.goldens} goldens, ${s.hcGoldens === 0 ? "no High or Critical goldens (HC n/a)" : `${s.hcGoldens} High or Critical goldens`}.`, "");
    out.push("| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |", "| --- | --- | --- | --- | --- |");
    for (const r of rules) {
      const f = s.rules[r.id]!;
      out.push(`| ${r.label} | ${f.eligible} | ${f.moved} | ${f.goldensHidden} | ${hcCell(s, f)} |`);
    }
    if (s.rules.shipped?.byLabel) {
      out.push("", "Eligible Consider findings moved, per hand label (moved of eligible):", "");
      out.push(`| Rule | ${REAL_LABELS.join(" | ")} |`, `| --- | ${REAL_LABELS.map(() => "---").join(" | ")} |`);
      for (const r of rules) out.push(`| ${r.label} | ${REAL_LABELS.map((l) => `${s.rules[r.id]!.byLabel![l]!.moved} of ${s.rules[r.id]!.byLabel![l]!.eligible}`).join(" | ")} |`);
      const shipped = s.rules.shipped!.byLabel!;
      out.push("", `Labelled findings in the set, and how many of them are eligible: ${REAL_LABELS.map((l) => `${l} ${shipped[l]!.eligible} of ${shipped[l]!.total}`).join(", ")}.`);
    }
    out.push("");
  }
  out.push("## Inputs", "", "| File | sha256 |", "| --- | --- |", ...inputs.map((i) => `| ${i.file} | ${i.sha256} |`), "");
  return out.join("\n");
}

// ---- the tier ----

export async function plan(ctx: TierContext, engine: () => Promise<Engine>): Promise<Plan> {
  if (!ctx.flags.rescore) return { calls: 0, usd: 0, paid: false, note: "tier 1 replays frozen scores" };
  if (ctx.flags.dryRun) return planRescoreFromGit(ctx);
  checkRescoreArgs(ctx);
  return planRescore(ctx, await engine());
}

export async function run(ctx: TierContext, engine: Engine): Promise<TierResult> {
  const m = await modules(engine.dir);
  const frozen = readSets();
  const { PROMPT_VERSION: prompt, RANKER_MODEL: model } = m.prompt;
  if (!ctx.flags.rescore && (prompt !== frozen.promptVersion || model !== frozen.rankerModel))
    throw new ExitError(
      1,
      `scores are stale: frozen ${frozen.promptVersion}/${frozen.rankerModel}, tag ${prompt}/${model}; rerun with --rescore`,
    );

  const rescored = ctx.flags.rescore ? await rescore(ctx, engine, m) : undefined;
  const loaded = frozen.sets.map((s) => {
    const rows = m.replay.parseJsonl(readFileSync(join(DATA_DIR, s.file), "utf8"));
    // A re-scored replay keeps only the rows that got a fresh score, so old and new scores never mix.
    const kept = rescored
      ? rows.flatMap((r) => {
          const fresh = rescored.scores.get(rowKey(r.run, r.pr, r.id));
          return fresh ? [{ ...r, ...fresh }] : [];
        })
      : rows;
    return { name: s.name, rows: kept, rescored: !rescored || kept.length > 0 };
  });
  const sets = loaded.map((s) => replaySet(m, s.name, s.rows, s.rescored));

  const inputs = hashFiles(DATA_DIR, ["sets.json", ...frozen.sets.map((s) => s.file)]).map((i) => ({ ...i, file: `data/${i.file}` }));
  // The exported findings hold finding text, so only the file name and its hash are recorded.
  if (ctx.flags.rescore) inputs.push(...hashFiles(dirname(ctx.flags.states!), [basename(ctx.flags.states!)]).map((i) => ({ ...i, file: `states/${i.file}` })));
  const realSet = sets.find((s) => s.name === REAL_SET);
  const real = realSet?.rescored ? realSet.rules : undefined;
  const heldoutSet = sets.find((s) => s.name === "martian-heldout");
  const heldout = heldoutSet?.rescored ? heldoutSet.rules.shipped : undefined;
  const bug = real?.shipped?.byLabel?.["real-bug"];
  const headline = [
    heldout ? `martian-heldout shipped rule moves ${heldout.moved}, hides ${heldout.goldensHidden} goldens (${hcCell(heldoutSet!, heldout)} HC)` : heldoutSet ? "martian-heldout not rescored" : "",
    real?.shipped?.byLabel ? `real: ${real.shipped.moved} of ${real.shipped.eligible} Consider moved, ${bug!.moved} real-bug (${bug!.eligible} of ${bug!.total} eligible)` : realSet ? "real not rescored" : "",
    rescored ? `re-scored (${rescored.summary.scored} of ${rescored.summary.exported} findings re-scored)` : "",
  ]
    .filter(Boolean)
    .join("; ");

  return {
    inputs,
    figures: {
      scores: {
        source: rescored ? "rescored" : "frozen",
        promptVersion: prompt,
        rankerModel: model,
        frozenPromptVersion: frozen.promptVersion,
        frozenRankerModel: frozen.rankerModel,
        ...(rescored ? { rescore: rescored.summary } : {}),
      },
      shippedThreshold: m.rule.MINOR_THRESHOLD,
      rules: RULES(m.rule.MINOR_THRESHOLD).map((r) => r.id),
      sets,
    },
    summary: summarize(engine, m, sets, rescored),
    report: report(engine, m, sets, inputs, rescored),
    headline,
  };
}
