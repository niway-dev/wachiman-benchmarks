# ranker

Measures the finding ranker (the rule that moves likely minor Consider findings to "Probably minor") on an engine
tag. Command: `bun rerun/run.ts ranker --tier N --version vX.Y.Z`. Contract, flags and exit codes: [../README.md](../README.md).

| Tier | What it measures | Cost |
| --- | --- | --- |
| 1 | Replays frozen, labelled and already scored findings through the tag's rule | $0, a few seconds. No network once the engine is installed; the first run of a tag extracts it and runs `bun install`, which may download dependencies |
| 2 | Our own production reviews of `niway-dev/wachiman`, labelled by Haiku and re-read by Sonnet on a sample | well under $1 for 20 pull requests, needs `--cap-usd` |
| 3 | Full reviews through the demo shop's and Martian's own runners, ranker on | $10 or more, capped |

## Tier 1

The data in `data/` is frozen: four sets listed in `data/sets.json`. Three come from the Martian benchmark work:
`martian-heldout`, `martian-first` and `agent-orchestrator-second-set`. The fourth, `wachiman-real`, holds 201
findings of `niway-dev/wachiman` reviews that were labelled by hand. Each row has Jev's scores (`behaves`, `importance`), computed with the prompt
and model written in `data/sets.json`.

For each set it replays these rules and prints, per set, the findings moved to "Probably minor", the goldens
hidden, and the High or Critical goldens hidden:

- the shipped rule, `s < MINOR_THRESHOLD` of the tag, where `s = behaves + importance`;
- candidates `s < 4.1` and `s < 5.1`, except the one equal to the shipped threshold, which is not repeated;
- importance only, `imp < T` for T in 0.5, 1.0, 1.5, 2.0, 2.5.

For the real-review set it also gives the eligible Consider count and how many moved per hand label (real-bug,
real-minor, style, false, unsure).

The rule, the threshold, the eligibility test and the replay come from the tag (`src/ranker/rule.ts`,
`src/ranker/eligible.ts`, `scripts/ranker-replay.ts`). Nothing is copied here.

### Stale scores

If the tag's `PROMPT_VERSION` or `RANKER_MODEL` differs from `data/sets.json`, tier 1 exits 1 ("scores are
stale"). To measure that tag anyway, re-score:

```
TYPESAFE_API_KEY=... bun rerun/run.ts ranker --tier 1 --version vX.Y.Z --rescore --cap-usd 1 --states <file>
```

`<file>` is a local JSON array in the `Exported` shape of the engine's `scripts/ranker-agreement.ts`; it holds finding
text and code, so it stays outside this repository. Scores go through the engine's `scoreWithCache` and are cached in
`~/.cache/wachiman-rerun/jev/<model>-<prompt>.json`, so a second run makes no call. Only the exported findings are
replayed in a re-scored run; the rest are left out, and the report says how many. A set none of whose findings
was exported prints `n/a (not rescored)` instead of figures. `--dry-run` shows the planned calls and cost first,
without installing the engine; with `--rescore` the figure is an upper bound (it counts every exported finding).
The Jev cache is shared between runs; each save merges what is on disk, but run one re-score at a time.

### Reading the figures

- A set with no High or Critical golden prints `n/a` in the HC column, not 0 (the agent-orchestrator second set has
  `hc: false` on every row by construction).
- The wachiman-real line says how many findings of each label were eligible. All real-bug findings in that set are
  Fix severity, so none is eligible and "0 real-bug moved" says nothing about the rule on real bugs.

### Data notes

- `wachiman-real` carries no `topic`, so eligibility treats every Consider finding as topic `bug`, as the engine's
  replay does.
- `wachiman-real` repeats some findings across review rounds, and one pull request supplies a large share of the rows.
- The `source` paths in `data/sets.json` for the three Martian and agent-orchestrator sets are relative to the root of
  this repository.

## Tier 2

```
bun rerun/run.ts ranker --tier 2 --version vX.Y.Z [--prs N | --pr-list a,b] [--seed N] [--fixtures <dir>] --cap-usd N
```

Reads the Wachiman reviews on the latest N pull requests (default 20) of `niway-dev/wachiman` through `gh api`
(`scripts/pair.ts` and `scripts/gh.ts`), and records per review its commit, its engine version (the workflow run's
tag; the review's own state marker, shown as `1.24.0 (state)`, when the run was not a tag; else `unknown`) and whether
it has a "Probably minor" section. Only that repository is read; there is no flag for another one. Every finding is
placed in `main` (inline comments and body-only findings) or `minor` (the rows of the `<details>` block). Reviews that
only say "No new changes to review" carry no findings and are skipped.

Labelling, by `claude -p` with no tools and none of the user's settings (`--setting-sources ""`; without it each call
carried about 105k tokens of unrelated context):

- Haiku labels every finding not in `labels.jsonl`, 10 per call, with the finding and the 61 lines of code around it at
  the review's commit (the prompt says so when the file cannot be read). Labels: real-bug, real-minor, style, false,
  unsure, each with a one-line reason. The reader is not told which section the reviewer chose.
- Sonnet re-labels a seeded 10% sample: the findings whose `sha256(seed|key)` ranks lowest. The rank depends only on
  the seed and the finding, so a new pull request in the window does not reshuffle the sample and cost a new Sonnet
  pass (the engine's `seededSample` shuffles the whole list and would).
- The prompt is in `t2-prompt.ts`. Change a word there and you change what a label means: bump `PROMPT_VERSION`.

`labels.jsonl` holds one row per finding key and model (`repo`, `pr`, `path`, `line`, `key`, `model`, `label`,
`reason`, `section`), sorted by pr, key, model. The key is the sha256 of `[path, line, title, body]`. Rows are never
rewritten, so a second run on the same pull requests makes 0 model calls. Haiku labels of the same finding can differ
between runs; the cache keeps the first one, and the Sonnet disagreement rate shows how far to trust them.

Cost: `--dry-run` reads the pull requests with read-only `gh` GETs (it needs the findings to know what is uncached), then
prints the planned Haiku and Sonnet calls and the estimated cost (`ESTIMATE_USD` in `t2.ts`: measured on the real run,
about $0.06 per Sonnet call and under $0.01 per Haiku call), and calls no model and writes nothing. A run with planned
calls refuses without `--cap-usd` (exit 2). It stops before a batch that could pass the cap, keeps every batch it
labelled, and exits 1 with "stopped at the cap".

The report gives, per section, the count of each label (Haiku), the real bugs hidden under "Probably minor" by pull
request and `path:line`, the Sonnet disagreement rate on the sample, the engine versions seen, and the reviews with and
without the section.

`--fixtures <dir>` reads `<dir>/pr-<n>/` instead of GitHub (the files `scripts/pair.ts --fixtures` reads), and code
from `<dir>/code/<sha>/<path>` when present. `fixtures/` holds PR 388 (two reviews with the section: 3 and 2 items) and
PR 380 (no section), saved from the GitHub API; the workflow runs are cut to `id`, `name`, `conclusion`, `created_at`
and `referenced_workflows`. The tests run on them with a fake model and never call `claude` or the network.

## Tier 3

```
TYPESAFE_API_KEY=... bun rerun/run.ts ranker --tier 3 --version vX.Y.Z --cap-usd N [--only demo-shop|martian] [--demo-shop <path>] [--dry-run]
```

Use it only when tiers 1 and 2 both favour a change. It spends money (API-equivalent dollars; both runners use the
owner's signed-in Claude), so it refuses to start without `--cap-usd` (exit 2) and needs `TYPESAFE_API_KEY`.
`--dry-run` needs neither: it lists the runs and the estimated cost, and starts nothing.

Each runner is the project's own, unchanged, and keeps its outputs where its project expects them. The engine tag,
the ranker and the budgets reach the runners from here:

| | Demo shop | Martian |
| --- | --- | --- |
| Runner | `scripts/report.ts run --label L <id>` in the demo shop, one scenario per call | `martian/scripts/run-weekly.sh <label> claude-sonnet-5-5 high`, the 50-PR worklist once |
| Engine tag | `--wachiman <cache>/shims/<tag>/wachiman-ranker`, a shell wrapper around the tag's `bin/wachiman` | the same tag's `bin/wachiman` linked as `wachiman` first on `PATH`, and `WACHIMAN_DIR` |
| Ranker | the wrapper appends `--ranker jev --result-version 2` (the default `/1` JSON has no ranker section) | `WACHIMAN_ARGS="--result-version 2 --ranker jev"` |
| Budget | `WACHIMAN_BUDGET_USD` = the smaller of 3 and what is left under the cap | `EXTRA_ENV` sets `WACHIMAN_MODEL`, `WACHIMAN_EFFORT` and `WACHIMAN_BUDGET_USD=10`; `run-weekly.sh` still sets `AGENT_REVIEW_*`, which the engine no longer reads |
| Output | `$WACHIMAN_DATA_DIR/demo-shop/<label>/` | `martian/runs/<label>/` |
| Real cost | `execution.costUsdEstimate` of each `<id>.json` (the ranker call is inside it) | `metrics.json`: `product_cost.total_usd` + `judge_cost.usd` |

**Cap.** Before each run, it stops if what was spent plus the estimate for that run would pass the cap. After each
run, it adds the real cost from the field above. Stopped at the cap: the report says what ran, and the exit code is 1.
Estimates are constants in `t3.ts`, with their sources: $0.35 per demo-shop scenario (the largest scenario cost in four
Haiku runs; a bigger model costs more) and $47.80 per Martian run (reviews $16.54 plus judging $31.26, from past
`metrics.json`). Martian is one call, so the cap can only keep it from starting.

**Report.** Per source: planted bugs (demo shop) and goldens (Martian) that landed in "Probably minor", from the
section the engine recorded in each finding. For the demo shop, the demo shop's own `matchFindings` decides what covers
a planted bug, with the expected findings read from its local `summary.json` (never copied here). For Martian, the
findings are labelled golden, false positive or neither from the judge's evaluations as `data.py` does, then go
through tier 1's replay (`replaySet`, which imports `movedRows` and `prStats` from the tag), which gives the same table
as tier 1 for the shipped rule and the candidates. `results.json` and `report.md` hold ids, labels, scores, counts and
costs, plus the label and where the raw output is; never finding text, code, paths or expected findings.

**Blocked runners.** A runner that cannot start is reported with its reason and the other still runs; the exit code is
1. Martian's runner needs macOS (RAM disk), the Martian cache (`martian/README.md`, "Bootstrap the cache") and
`zsh`. The demo shop needs its `scenarios` branch (`git fetch origin scenarios`) and `bun`.

## Files

- `history.md`: one row per run, newest first.
- `runs/<date>-<tag>-t<N>/`: `report.md` and `results.json` of each run.
- `data/`: the frozen sets and `sets.json` (their score provenance).
- `labels.jsonl`: the tier 2 label cache. `fixtures/`: raw API JSON of two pull requests of `niway-dev/wachiman`.
