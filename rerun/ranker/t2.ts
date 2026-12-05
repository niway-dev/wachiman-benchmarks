/**
 * Ranker, tier 2: our own production reviews. Reads the Wachiman reviews on the latest pull requests of
 * `niway-dev/wachiman`, places every finding in the main list or "Probably minor", has Haiku label the findings not in
 * the cache, and has Sonnet re-label a seeded 10% sample so the report can say how far the two readers agree.
 *
 * Labels live in `labels.jsonl` (one row per finding key and model), so a second run on the same pull requests makes
 * no model call. Nothing here ranks or decides eligibility; the engine tag is checked and recorded, nothing more.
 */
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { hashFiles } from "../lib/output";
import { type Engine, ExitError, type Plan, type TierContext, type TierResult } from "../lib/types";
import { type Label, LABELS } from "./t2-prompt";
import { BATCH_SIZE, buildPrompt, CODE_RADIUS, PROMPT_VERSION, type PromptItem } from "./t2-prompt";
import { cacheId, claudeCaller, type LabelRow, type Model, parseAnswer, readLabels, REPO, saveLabels } from "./t2-labels";
import { collectFindings, type Section, type T2Finding, type T2Review } from "./t2-parse";
import { readCode, readWindow, type Window } from "./t2-read";

/** Share of the distinct findings the second reader re-labels. */
export const SAMPLE_SHARE = 0.1;
export const DEFAULT_SEED = 1;
/**
 * USD per `claude -p` call of one batch of 10 findings, used to plan and to decide whether the next batch can start.
 * Measured on 2026-12-05 on the real run (`total_cost_usd` of each call): 24 Haiku calls and 3 Sonnet calls cost
 * $0.2545, and 1 Haiku call and 2 Sonnet calls cost $0.1337, so Sonnet is about $0.06 a call and Haiku under $0.01.
 * The constants are those figures rounded up. Once a run has made a call of a model it uses that run's average instead.
 */
export const ESTIMATE_USD: Record<Model, number> = { haiku: 0.01, sonnet: 0.07 };

interface Collected {
  window: Window;
  reviews: T2Review[];
  /** Every finding of every review, as read. */
  findings: T2Finding[];
  /** One finding per key, the lowest pull request first, in (pr, key) order. */
  distinct: T2Finding[];
}

const byPrKey = (a: T2Finding, b: T2Finding) => a.pr - b.pr || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
const reads = new WeakMap<TierContext, Promise<Collected>>();

/** Reads the window once per run: the plan and the run share it. */
function collect(ctx: TierContext): Promise<Collected> {
  let c = reads.get(ctx);
  if (!c) {
    c = (async () => {
      const window = await readWindow(
        { ...(ctx.flags.prs ? { prs: ctx.flags.prs } : {}), ...(ctx.flags.prList ? { prList: ctx.flags.prList } : {}), ...(ctx.flags.fixtures ? { fixtures: ctx.flags.fixtures } : {}) },
        (l) => (ctx.deps.err ?? console.error)(l),
      );
      const per = window.raws.map(collectFindings);
      const findings = per.flatMap((p) => p.findings);
      const first = new Map<string, T2Finding>();
      for (const f of [...findings].sort(byPrKey)) if (!first.has(f.key)) first.set(f.key, f);
      return { window, reviews: per.flatMap((p) => p.reviews).sort((a, b) => a.pr - b.pr || a.reviewId - b.reviewId), findings, distinct: [...first.values()] };
    })();
    reads.set(ctx, c);
  }
  return c;
}

const labelsPath = (ctx: TierContext) => join(ctx.flags.out ?? join(import.meta.dir), "labels.jsonl");

interface Todo {
  haiku: T2Finding[];
  sonnet: T2Finding[];
  /** The seeded sample the second reader covers, cached or not. */
  sample: T2Finding[];
}

/**
 * The seeded sample the second reader covers: the findings whose `sha256(seed|key)` ranks lowest, `SAMPLE_SHARE` of them
 * (rounded up). Each finding's rank depends only on the seed and its key, so a pull request that joins the window
 * displaces at most as many sampled findings as it adds, and the rest keep the Sonnet label they already have. The
 * engine's `seededSample` shuffles the whole list, so one new finding would change most of the sample and every new
 * pull request would pay for a fresh Sonnet pass.
 */
export function sampleOf(distinct: T2Finding[], seed: number): T2Finding[] {
  const rank = (f: T2Finding) => createHash("sha256").update(`${seed}|${f.key}`).digest("hex");
  const ranked = distinct.map((f) => ({ f, r: rank(f) })).sort((a, b) => (a.r < b.r ? -1 : a.r > b.r ? 1 : 0));
  return ranked.slice(0, Math.ceil(distinct.length * SAMPLE_SHARE)).map((x) => x.f).sort(byPrKey);
}

function todoOf(ctx: TierContext, c: Collected): Todo {
  const have = new Set(readLabels(labelsPath(ctx)).map((r) => cacheId(r.key, r.model)));
  const sample = sampleOf(c.distinct, ctx.flags.seed ?? DEFAULT_SEED);
  return {
    haiku: c.distinct.filter((f) => !have.has(cacheId(f.key, "haiku"))),
    sonnet: sample.filter((f) => !have.has(cacheId(f.key, "sonnet"))),
    sample,
  };
}

const batchesOf = <T>(items: T[]): T[][] => Array.from({ length: Math.ceil(items.length / BATCH_SIZE) }, (_, i) => items.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE));

export async function plan(ctx: TierContext, engine: () => Promise<Engine>): Promise<Plan> {
  const c = await collect(ctx);
  const todo = todoOf(ctx, c);
  const haiku = batchesOf(todo.haiku).length;
  const sonnet = batchesOf(todo.sonnet).length;
  const usd = haiku * ESTIMATE_USD.haiku + sonnet * ESTIMATE_USD.sonnet;
  return {
    calls: haiku + sonnet,
    usd,
    paid: haiku + sonnet > 0,
    note:
      `read ${c.window.raws.length} pull requests from ${c.window.source} with read-only gh GETs (no model call; a dry run does not write); ` +
      `${c.distinct.length} distinct findings, ${todo.haiku.length} not labelled: ${haiku} Haiku calls at $${ESTIMATE_USD.haiku}; ` +
      `Sonnet re-reads ${todo.sample.length}, ${todo.sonnet.length} not labelled: ${sonnet} calls at $${ESTIMATE_USD.sonnet}`,
  };
}

interface Spend {
  usd: number;
  calls: Record<Model, number>;
  usdBy: Record<Model, number>;
}

/** Labels `todo` with `model`, batch by batch, saving after each. Stops before a batch that could pass the cap. */
async function labelBatches(ctx: TierContext, model: Model, todo: T2Finding[], spend: Spend): Promise<void> {
  const call = ctx.deps.claude ?? claudeCaller;
  const path = labelsPath(ctx);
  const batches = batchesOf(todo);
  for (const [b, batch] of batches.entries()) {
    const estimate = spend.calls[model] > 0 ? spend.usdBy[model] / spend.calls[model] : ESTIMATE_USD[model];
    const cap = ctx.flags.capUsd;
    if (cap !== undefined && spend.usd + estimate > cap) {
      const left = batches.slice(b).reduce((n, x) => n + x.length, 0);
      throw new ExitError(
        1,
        `stopped at the cap: spent $${spend.usd.toFixed(4)} of $${cap} in ${spend.calls.haiku + spend.calls.sonnet} calls; the next ${model} batch is estimated at $${estimate.toFixed(4)}; ` +
          `${left} findings are not labelled by ${model}; labels so far are kept in labels.jsonl`,
      );
    }
    const items: PromptItem[] = await Promise.all(
      batch.map(async (f, i) => ({
        n: i + 1,
        path: f.path,
        line: f.line,
        title: f.title,
        body: f.body,
        code: await readCode(f.commit, f.path, f.line, CODE_RADIUS, ctx.flags.fixtures),
      })),
    );
    const answer = await call(model, buildPrompt(items));
    spend.usd += answer.usd;
    spend.usdBy[model] += answer.usd;
    spend.calls[model]++;
    const labels = parseAnswer(answer.text);
    const rows: LabelRow[] = [];
    batch.forEach((f, i) => {
      const l = labels.get(i + 1);
      if (!l) return; // not cached: the next run asks again; the report counts it as unlabelled
      rows.push({ repo: REPO, pr: f.pr, path: f.path, line: f.line, key: f.key, model, label: l.label, reason: l.reason, section: f.section });
    });
    if (rows.length === 0) throw new ExitError(1, `the ${model} answer for batch ${b + 1} had no valid label; stopped (nothing cached for it)`);
    saveLabels(path, rows);
  }
}

// ---- report ----

type Counts = Record<Label | "unlabelled", number>;
const emptyCounts = (): Counts => ({ "real-bug": 0, "real-minor": 0, style: 0, false: 0, unsure: 0, unlabelled: 0 });
const COLUMNS = [...LABELS, "unlabelled"] as const;

interface Figures {
  promptVersion: string;
  seed: number;
  source: string;
  prs: number[];
  reviews: { total: number; withSection: number; withoutSection: number };
  engines: Record<string, number>;
  findings: { read: number; distinct: number };
  sections: Record<Section, { total: number; labels: Counts }>;
  hiddenRealBugs: { pr: number; path: string; line: number }[];
  sonnet: { sampled: number; compared: number; disagreements: number; rate: number | null; cases: { pr: number; path: string; line: number; haiku: Label; sonnet: Label }[] };
  perReview: { pr: number; reviewId: number; commit: string; engine: string; hasSection: boolean; main: number; minor: number }[];
}

function figuresOf(ctx: TierContext, c: Collected, todo: Todo, rows: LabelRow[]): Figures {
  const label = new Map(rows.map((r) => [cacheId(r.key, r.model), r.label]));
  const sections: Figures["sections"] = { main: { total: 0, labels: emptyCounts() }, minor: { total: 0, labels: emptyCounts() } };
  const seen = new Set<string>();
  const hidden: Figures["hiddenRealBugs"] = [];
  for (const f of [...c.findings].sort(byPrKey)) {
    const id = `${f.pr}|${f.key}|${f.section}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const l = label.get(cacheId(f.key, "haiku"));
    sections[f.section].total++;
    sections[f.section].labels[l ?? "unlabelled"]++;
    if (f.section === "minor" && l === "real-bug") hidden.push({ pr: f.pr, path: f.path, line: f.line });
  }
  const cases: Figures["sonnet"]["cases"] = [];
  let compared = 0;
  for (const f of todo.sample) {
    const h = label.get(cacheId(f.key, "haiku"));
    const s = label.get(cacheId(f.key, "sonnet"));
    if (!h || !s) continue;
    compared++;
    if (h !== s) cases.push({ pr: f.pr, path: f.path, line: f.line, haiku: h, sonnet: s });
  }
  const engines: Record<string, number> = {};
  for (const r of c.reviews) engines[r.engine] = (engines[r.engine] ?? 0) + 1;
  const withSection = c.reviews.filter((r) => r.hasSection).length;
  return {
    promptVersion: PROMPT_VERSION,
    seed: ctx.flags.seed ?? DEFAULT_SEED,
    source: c.window.source,
    prs: c.window.raws.map((r) => r.pr.number).sort((a, b) => a - b),
    reviews: { total: c.reviews.length, withSection, withoutSection: c.reviews.length - withSection },
    engines: Object.fromEntries(Object.entries(engines).sort(([a], [b]) => (a < b ? -1 : 1))),
    findings: { read: c.findings.length, distinct: c.distinct.length },
    sections,
    hiddenRealBugs: hidden,
    sonnet: { sampled: todo.sample.length, compared, disagreements: cases.length, rate: compared ? cases.length / compared : null, cases },
    perReview: c.reviews.map((r) => ({ pr: r.pr, reviewId: r.reviewId, commit: r.commit, engine: r.engine, hasSection: r.hasSection, main: r.main, minor: r.minor })),
  };
}

const pct = (r: number | null) => (r === null ? "n/a" : `${(r * 100).toFixed(1)}%`);
const where = (h: { pr: number; path: string; line: number }) => `#${h.pr} ${h.path}:${h.line}`;
const MAX_LISTED = 5;

function summarize(engine: Engine, f: Figures): string[] {
  const row = (name: string, s: Figures["sections"][Section]) => [name.padEnd(7), String(s.total).padStart(5), ...COLUMNS.map((l) => String(s.labels[l]).padStart(l.length + 2))].join("");
  const lines = [
    `ranker tier 2 on ${engine.tag} (${engine.commit.slice(0, 7)}): ${f.prs.length} pull requests of ${REPO} from ${f.source}`,
    `reviews: ${f.reviews.total}, ${f.reviews.withSection} with a Probably minor section, ${f.reviews.withoutSection} without; findings: ${f.findings.read} read, ${f.findings.distinct} distinct`,
    `engine versions: ${Object.entries(f.engines).map(([v, n]) => `${v} (${n})`).join(", ") || "none"}`,
    `Haiku labels (prompt ${f.promptVersion}), findings per section:`,
    `${"".padEnd(7)}${"total".padStart(5)}${COLUMNS.map((l) => l.padStart(l.length + 2)).join("")}`,
    row("main", f.sections.main),
    row("minor", f.sections.minor),
  ];
  if (f.hiddenRealBugs.length === 0) lines.push("real bugs hidden under Probably minor: 0");
  else {
    lines.push(`real bugs hidden under Probably minor: ${f.hiddenRealBugs.length}`);
    for (const h of f.hiddenRealBugs.slice(0, MAX_LISTED)) lines.push(`  ${where(h)}`);
    if (f.hiddenRealBugs.length > MAX_LISTED) lines.push(`  ... and ${f.hiddenRealBugs.length - MAX_LISTED} more in the report`);
  }
  lines.push(`Sonnet re-read (seed ${f.seed}): ${f.sonnet.sampled} sampled, ${f.sonnet.compared} compared, ${f.sonnet.disagreements} disagree (${pct(f.sonnet.rate)})`);
  return lines;
}

function report(engine: Engine, f: Figures): string {
  const table = (head: string[], rows: string[][]) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)];
  return [
    `# Ranker tier 2: ${engine.tag}`,
    "",
    `- Engine: ${engine.tag}, commit ${engine.commit}`,
    `- Source: ${f.source}; pull requests ${f.prs.map((n) => `#${n}`).join(", ") || "none"}`,
    `- Labels: Haiku reads every distinct finding once (prompt ${f.promptVersion}); Sonnet re-reads a seeded ${SAMPLE_SHARE * 100}% sample (seed ${f.seed}). Both are cached in \`labels.jsonl\`.`,
    `- A finding is counted once per pull request and section. A finding that appears in two reviews of one pull request with the same text is one finding.`,
    "",
    "## Reviews",
    "",
    `${f.reviews.total} reviews: ${f.reviews.withSection} with a Probably minor section, ${f.reviews.withoutSection} without. Engine versions: ${Object.entries(f.engines).map(([v, n]) => `${v} (${n})`).join(", ") || "none"}.`,
    "",
    ...table(["PR", "Review", "Commit", "Engine", "Section", "Main", "Minor"], f.perReview.map((r) => [`#${r.pr}`, String(r.reviewId), r.commit.slice(0, 7), r.engine, r.hasSection ? "yes" : "no", String(r.main), String(r.minor)])),
    "",
    "## Labels per section (Haiku)",
    "",
    ...table(["Section", "Findings", ...COLUMNS], (["main", "minor"] as const).map((s) => [s, String(f.sections[s].total), ...COLUMNS.map((l) => String(f.sections[s].labels[l]))])),
    "",
    "## Real bugs hidden under Probably minor",
    "",
    ...(f.hiddenRealBugs.length ? f.hiddenRealBugs.map((h) => `- ${where(h)}`) : ["None."]),
    "",
    "## Sonnet re-read",
    "",
    `${f.sonnet.sampled} findings sampled, ${f.sonnet.compared} labelled by both readers, ${f.sonnet.disagreements} disagreements (${pct(f.sonnet.rate)}).`,
    "",
    ...(f.sonnet.cases.length ? table(["Finding", "Haiku", "Sonnet"], f.sonnet.cases.map((x) => [where(x), x.haiku, x.sonnet])) : []),
    "",
  ].join("\n");
}

export async function run(ctx: TierContext, engine: Engine): Promise<TierResult> {
  const c = await collect(ctx);
  const spend: Spend = { usd: 0, calls: { haiku: 0, sonnet: 0 }, usdBy: { haiku: 0, sonnet: 0 } };
  const first = todoOf(ctx, c);
  const say = ctx.deps.err ?? ((l: string) => console.error(l));
  if (first.haiku.length === 0 && first.sonnet.length === 0) say("all labels are in the cache: 0 model calls");
  await labelBatches(ctx, "haiku", first.haiku, spend);
  // The sample is fixed by the window and the seed, not by what was just labelled, so it is the same after the Haiku pass.
  await labelBatches(ctx, "sonnet", first.sonnet, spend);
  say(`model calls this run: Haiku ${spend.calls.haiku}, Sonnet ${spend.calls.sonnet}, $${spend.usd.toFixed(4)}`);

  const path = labelsPath(ctx);
  const figures = figuresOf(ctx, c, first, readLabels(path));
  const f = figures;
  const headline =
    `${f.prs.length} PRs, ${f.reviews.withSection} of ${f.reviews.total} reviews with the section; ` +
    `main ${f.sections.main.total}, minor ${f.sections.minor.total}, real-bug hidden ${f.hiddenRealBugs.length}; Sonnet disagrees ${pct(f.sonnet.rate)} of ${f.sonnet.compared}`;
  // A window with no findings never writes the labels file; it is then absent from the inputs rather than an error.
  const inputs = hashFiles(join(path, ".."), existsSync(path) ? ["labels.jsonl"] : []).map((i) => ({ ...i, file: "labels.jsonl" }));
  return { inputs, figures, summary: summarize(engine, f), report: report(engine, f), headline };
}
