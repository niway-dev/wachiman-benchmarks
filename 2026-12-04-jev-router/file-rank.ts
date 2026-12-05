/** Reproduce file localization metrics with Bun. Uses only the saved evaluation inputs. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT_DIR, parseCsv } from "./lib.ts";

const read = (name: string) => parseCsv(readFileSync(join(OUT_DIR, name), "utf8"));
const units = ["between", "outside", "twice"] as const;
type Unit = (typeof units)[number];
const methods = ["matching_unit", "max_questions", "changed_lines", "random"] as const;
const positives = read("cases.csv").filter((row) => row.label === "positive");
const shapes = new Map(read("shapes.v2.csv").map((row) => [row.pr, row]));
const locations = Map.groupBy(read("bug-files.csv"), (row) => row.pr);

interface AskedFile {
  lines: number;
  scores: Map<string, number>;
}

const positivesByPr = new Set(positives.map((row) => row.pr));
const answers = new Map<string, Map<string, AskedFile>>();
for (const row of read("answers.v2.csv")) {
  if (!positivesByPr.has(row.pr)) continue;
  const files = answers.get(row.pr) ?? new Map<string, AskedFile>();
  answers.set(row.pr, files);
  const lines = Number(row.added) + Number(row.deleted);
  const file = files.get(row.file) ?? { lines, scores: new Map<string, number>() };
  files.set(row.file, file);
  if (row.question === "_error") continue;
  const score = Number(row.value);
  if (!row.value || !Number.isFinite(score) || score < 0 || score > 4 ||
      file.lines !== lines || file.scores.has(row.question)) {
    throw new Error(`Invalid or duplicate answer for PR ${row.pr}, ${row.file}, ${row.question}`);
  }
  file.scores.set(row.question, score);
}

interface Rank {
  expected_rank: number;
  first: number;
  top2: number;
}

/** Uniform ordering inside a tied score block, or across all files for random. */
function rank(better: number, tied: number, targets: number): Rank {
  const hit = (k: number) => {
    const slots = Math.min(tied, Math.max(0, k - better));
    let miss = 1;
    for (let i = 0; i < slots && miss > 0; i++) {
      miss *= (tied - targets - i) / (tied - i);
    }
    return 1 - miss;
  };
  return { expected_rank: better + (tied + 1) / (targets + 1), first: hit(1), top2: hit(2) };
}

function bestRank(scores: number[], targets: number[]): Rank {
  const best = Math.max(...targets.map((index) => scores[index]!));
  return rank(
    scores.filter((score) => score > best).length,
    scores.filter((score) => score === best).length,
    targets.filter((index) => scores[index] === best).length,
  );
}

const cases = positives.map(({ pr }) => {
  const shape = shapes.get(pr);
  if (!shape) throw new Error(`Missing shape for PR ${pr}`);
  const bugRows = locations.get(pr);
  if (!bugRows) throw new Error(`Missing localization row for PR ${pr}`);
  const bugFiles = new Set(bugRows.map((row) => row.bug_file).filter(Boolean));
  const matching = units.filter((unit) => shape[unit] === "1");
  const asked = [...(answers.get(pr) ?? new Map<string, AskedFile>())];
  const scored = asked.filter(([, file]) => units.every((unit) => file.scores.has(`k9_${unit}`)));
  const targets = scored.flatMap(([path], index) => bugFiles.has(path) ? [index] : []);
  const maxScores = (selected: readonly Unit[]) =>
    scored.map(([, file]) => Math.max(...selected.map((unit) => file.scores.get(`k9_${unit}`)!)));
  const scoreLists = {
    matching_unit: maxScores(matching.length ? matching : units),
    max_questions: maxScores(units),
    changed_lines: scored.map(([, file]) => file.lines),
    random: scored.map(() => 0),
  };
  const rankFor = (indices: number[]) =>
    Object.fromEntries(methods.map((method) => [method, bestRank(scoreLists[method], indices)])) as
      Record<(typeof methods)[number], Rank>;
  return {
    pr: Number(pr),
    units: matching,
    bug_files: [...bugFiles],
    outside_intro: bugRows.some((row) => row.note.includes("not in intro diff")),
    asked_files: asked.length,
    scored_files: scored.length,
    ranks: targets.length ? rankFor(targets) : null,
    by_bug_file: Object.fromEntries(targets.map((index) => [scored[index]![0], rankFor([index])])),
  };
});

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2;
}

function summarize(group: typeof cases) {
  const eligible = group.flatMap((row) => row.ranks ? [{ ...row, ranks: row.ranks }] : []);
  const mean = (values: number[]) =>
    values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
  const counts = eligible.map((row) => row.scored_files);
  return {
    positives: group.length,
    ranked: eligible.length,
    files_per_pr: {
      median: median(counts),
      mean: mean(counts),
      min: counts.length ? Math.min(...counts) : null,
      max: counts.length ? Math.max(...counts) : null,
    },
    methods: Object.fromEntries(methods.map((method) => [
      method,
      {
        median_rank: median(eligible.map((row) => row.ranks[method].expected_rank)),
        share_first: mean(eligible.map((row) => row.ranks[method].first)),
        share_top2: mean(eligible.map((row) => row.ranks[method].top2)),
      },
    ])),
  };
}

function byUnit(group: typeof cases) {
  return {
    overall: summarize(group),
    ...Object.fromEntries(units.map((unit) => [unit, summarize(group.filter((row) => row.units.includes(unit)))])),
    no_unit: summarize(group.filter((row) => !row.units.length)),
  };
}

const results = {
  method: {
    eligibility: "At least one located bug file with all three question scores. Each ordering uses the same fully scored files.",
    multiple_bug_files: "PR metrics use the first bug file in the ranking. Individual file ranks are also reported.",
    ties: "Uniform order within ties. Medians use expected ranks and top-k shares average the hit probabilities.",
    units: "Groups overlap when a bug has several labels. Matching-unit scores use the PR's selected questions, or all three without labels.",
    harder_subset: "At least four fully scored files.",
  },
  coverage: {
    positives: cases.length,
    located: cases.filter((row) => row.bug_files.length > 0).length,
    not_located: cases.filter((row) => row.bug_files.length === 0).length,
    not_in_intro_diff: cases.filter((row) => row.outside_intro).length,
    ranked: cases.filter((row) => row.ranks).length,
    positives_with_incomplete_answers: cases.filter((row) => row.scored_files !== row.asked_files).length,
  },
  all: byUnit(cases),
  at_least_four_files: byUnit(cases.filter((row) => row.scored_files >= 4)),
  cases,
};

writeFileSync(join(OUT_DIR, "file-rank.v2.json"), JSON.stringify(results, null, 2) + "\n");
