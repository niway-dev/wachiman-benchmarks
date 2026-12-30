# Wachiman benchmarks

The evidence behind [Wachiman](https://github.com/niway-dev/wachiman), the AI code reviewer: every
benchmark run against Pullfrog and CodeRabbit, the owner's verdict on each finding, and one
structured dataset of every review the three tools posted on GitHub.

This repository holds data and reports only. The reviewer's code, specs and decision records live in
[niway-dev/wachiman](https://github.com/niway-dev/wachiman).

## Which benchmark to use

Decided by the owner on 2026-12-23 (short names and judge policy updated 2026-12-28). Follow this before starting any run.

| Name | What it is | Use it to |
| --- | --- | --- |
| **`greptile-168`** *(Validation Bench)* | [Greptile's public benchmark](https://github.com/greptileai/validation-bench): 168 pull requests, 1,046 labelled bugs, 227 of them P0 or P1 | Publish the official figure (always on all 168) and confirm engine changes on `confirm` |
| **`greptile-40`** *(Validation Bench `work`)* | The 40-PR `work` sample of those 168 (order in [the sample draft](https://github.com/niway-dev/wachiman-benchmarks/pull/106)) | Iterate fast on engine ideas before confirming on the rest of `greptile-168` |
| **`greptile-lite-50`** | 50 fresh multi-language public pull requests reviewed live by Greptile v5/v6 (TS, Python, Go, Rust, C++) | Direct head-to-head against Greptile v5 (and future v6) across languages |
| **[`wachiman-41`](2026-12-oss-benchmark/wachiman-41.md)** | Our own 41 public pull requests, already reviewed by CodeRabbit, Greptile, Cubic and Pullfrog | Compare across rivals and measure Claude 5.6 without training overlap |
| **[`wachiman-eval`](wachiman-eval/README.md)** | Our own growing set of known bugs, mostly ones we missed, in three sizes: 9, 46 and 102 pull requests | Check a change before it reaches the benchmarks above. Never a published figure: the cases are picked by hand |
| **`martian-50`** *(Martian)* | An older public set of 50 pull requests | **Ad-hoc spot checks only when explicitly requested by the owner** (not a general gate; past runs stay as history) |

- **The goal is more High and Critical bugs than the other tools**, not more bugs in total. High and Critical (P0 and P1 on
  `greptile-168`) decide; the total and the false positives are reported next to them.
- **Claude 5.6 is measured on `wachiman-41`.** 80% of the `greptile-168` pull requests merged before October 2026, so 5.6 may
  have seen them in training. That benchmark reports 5.6 separately for the same reason.
- **Do not discard a reasoning-heavy idea solely on a negative Sonnet 5.5 result** (decided by the owner on 2026-12-26).
  Ideas that require deeper multi-step reasoning (such as a second look or dependency source reading) can fail on Sonnet 5.5
  while winning on stronger models. Verify them on Opus 5.5 on `greptile-168` / `greptile-40`, or evaluate them on Claude 5.6
  (Sonnet 5.6 / Opus 5.6) on `wachiman-41`. Sonnet 5.5 screening still applies to noise-reduction changes such as `code-first`.
- **Blind dual-family judging uses Claude (`claude-sonnet-5-5` high) + Gemini 4 Neon (`gemini-4-neon` high)** (updated
  2026-12-28). Do not use `gpt-6.3-astra` / Codex as a cross-family judge.
- **A sample score (`greptile-40`) is never published as a `greptile-168` (Validation Bench) score.**
- **Validation Bench data carries a marker string** that lets others detect it in training data. Keep it in any copy.
- **A run that spends money needs the owner's yes.**

## Start here

- **[Find a benchmark by its question](#find-a-benchmark-by-its-question)**: from a question or a published number to the
  report, its data and how it was run.
- **[2026-12-23-validation-bench/INDEX.md](2026-12-23-validation-bench/INDEX.md)**: has this idea been tried? One row for each
  change to the reviewer, with what happened and the proof. **Read it before you propose a trial.**
- **[martian/models.md](martian/models.md)**: which model and effort to use as reviewer (Opus, Sonnet,
  Haiku side by side on Martian's 50 PRs), and what the benchmark's false positives really are.
  History: Martian is retired.
- **[results.md](results.md)**: every result so far in one page, newest first, each line linked to
  its full report. Read this first.
- **[replay/reproduce-the-evidence.md](replay/reproduce-the-evidence.md)**: how to reproduce, from
  zero, why Wachiman 1.20.x found fewer known bugs than 1.4 and why the baseline runs Sonnet 5.5 on
  the subscription token, with one table of every measured set.
- **[dataset/](dataset/README.md)**: one row per posted finding (Wachiman, Pullfrog, CodeRabbit),
  with contracts, run logs, the run map and the verdict labels. Query it with `duckdb`, `jq` or a
  spreadsheet instead of re-reading the reports.

## Find a benchmark by its question

**Coming from a published number?** Open the report it links to. The data file next to that report is where the number was
computed, and the *Run with* line of its group says how it was produced. If the page gives no link, find the question below.

The last column says where the finding text and the judge's verdicts are, because a table of counts cannot be re-checked without them:
**in git** (in the report's folder), **part** (some of it; the note says what is missing) or **off git** (only totals here; the
full output is kept outside this repository, ask the maintainer).

### Is Wachiman better than the other review bots?

Run with [`replay/bench.sh`](replay/README.md) (kaipu-record), [`agent-orchestrator/scripts/run-set.sh`](agent-orchestrator/README.md),
or [`2026-12-oss-benchmark/scripts/cli.ts`](2026-12-oss-benchmark/BENCHMARK-PLAYBOOK.md) (public repositories).

| Report | What it compares | Data | Text |
| --- | --- | --- | --- |
| [2026-12 OSS benchmark](2026-12-oss-benchmark/README.md) | CodeRabbit, Greptile, Cubic and Pullfrog on public pull requests: [baseline](2026-12-oss-benchmark/baseline-2026-12-12.md), [known escaped bugs](2026-12-oss-benchmark/report-mode2-2026-12-12.md), [beta 4](2026-12-oss-benchmark/report-beta4-2026-12-12.md), [Pullfrog with our key, 3 arms](2026-12-oss-benchmark/report-byok-3way-2026-12-15.md) and [4 arms](2026-12-oss-benchmark/report-byok-4way-v2-beta4-2026-12-16.md), [51 held-out](2026-12-oss-benchmark/report-heldout51-v2-beta4-2026-12-16.md), [`main` on wachiman-41](2026-12-oss-benchmark/report-wachiman41-main-2026-12-28.md) | `results-*.json` beside each report | off git |
| [agent-orchestrator](agent-orchestrator/README.md) | CodeRabbit, on the same commits it reviewed (Go and TypeScript) | `cases.tsv`, `replays/` | in git |
| [t3code replays](t3code/replays/README.md) | CodeRabbit and Macroscope findings on 5 replayed pull requests | `replays/`, [`t3code/cases.tsv`](t3code/cases.tsv) | in git |
| [2026-11-06 kaipu day](2026-11-06-kaipu-day/README.md) | CodeRabbit, live in CI for one day | `pairs/`, `verdicts.csv` | part: titles and links, no comment bodies |
| [2026-11-02 held-out](2026-11-02-heldout/README.md) | CodeRabbit, on five pull requests nobody tuned for | `raw/`, `judge/` | in git |
| [2026-11-02 field](2026-11-02-field/README.md) | Field run on the real kaipu-record workspaces pull requests | `raw/`, `prs/` | in git |
| [2026-11-01](2026-11-01/README.md) | v1.3.0, Pullfrog and CodeRabbit on the same five pull requests | `raw/`, `prs/` | in git |
| [2026-10-31](2026-10-31/README.md) | v1.2.0 and Pullfrog on the same heads of kaipu-record #463–#467 (plus #475) | `raw/`, `pr-*.md` | in git |

### Is the new version better than the last one?

Run with [`replay/bench.sh`](replay/README.md) and the `manifest-*.tsv` and `wachi-workflow-*.yml` files next to it. The free-tier
re-run uses the runner of the first free-tier run.

| Report | What it compares | Data | Text |
| --- | --- | --- | --- |
| [2026-12-25 free-tier re-run](2026-12-25-opencode-free-recheck/README.md) | The engine of 2026-12-25 against the first free-tier run, six pull requests | `results.json` | in git for the re-run; the first run is off git |
| [2026-11-26 v1.22.0 Sonnet](2026-11-26-v1.22.0-sonnet/README.md) | v1.22.0 against v1.21.0 on Sonnet | `raw/`, `batch-calls.jsonl` | in git |
| [2026-11-26 v1.21.0 Sonnet baseline](2026-11-26-v1.21.0-sonnet-baseline/README.md) | The release baseline on the default model | `raw/`, `batch-calls.jsonl` | in git |
| [2026-11-26 release bisect](2026-11-26-release-bisect/README.md) | v1.5.0, v1.9.0 and v1.15.0: turns per batch follow the credential, not the release | `raw/`, `prs/` | in git |
| [2026-11-25 v1.21.0, $10 budget](2026-11-25-v1.21.0-budget-replay/README.md) | A bigger budget reads every file and closes most of the gap to v1.4.0 | `raw/`, `prs/` | in git |
| [2026-11-25 v1.21.0, focus file](2026-11-25-v1.21.0-focus-replay/README.md) | The same replay with the focus file restored | `raw/`, `prs/` | in git |
| [2026-11-25 v1.20.1](2026-11-25-v1.20.1-replay/README.md) | v1.20.1 on the v1.4.0 replay, without the focus file | `raw/`, `prs/` | in git |
| [2026-11-25 v1.4.0 re-run](2026-11-25-v1.4.0-rerun/README.md) | v1.4.0 three weeks later still catches what it caught | `raw/`, `prs/` | in git |
| [2026-11-02](2026-11-02/README.md) | v1.4.0 on Opus, three runs, checked against the code | `raw/`, `prs/` | in git |
| [2026-11-07 #546 snapshot](2026-11-07-kaipu-record-546-snapshot/README.md) | One live pull request, frozen before any Pullfrog run | `*.json`, `commits.tsv` | part: the later Pullfrog text is missing |

### Which model, effort or provider?

Run with [`2026-12-oss-benchmark/scripts/cli.ts`](2026-12-oss-benchmark/BENCHMARK-PLAYBOOK.md), except the free tier, which has
[its own runner](2026-12-22-opencode-free-tier/run-free-tier.ts).

| Report | What it compares | Data | Text |
| --- | --- | --- | --- |
| [2026-12-28 DeepSeek and the question map](2026-12-23-validation-bench/lab/question-map-deepseek.md) | DeepSeek V4.1 Flash with and without the map, and against Sonnet 5.6 and Opus 5.5, with the noise counted. Plain agents in the lab, not the engine. Every count of both labs: [lab-data.md](2026-12-23-validation-bench/lab/lab-data.md) | `question-map-deepseek.json`, `question-loop.json`, `recall-lab.json` | off git |
| [2026-12-22 free tier](2026-12-22-opencode-free-tier/README.md) | OpenCode's `$0` DeepSeek V4.1 Flash: 11 pull requests, two blind judges, the quota and its recovery | `results.json` | off git |
| [2026-12-22 MiniMax M4](2026-12-22-opencode-minimax-m4-validation/README.md) | `low`, `medium` and `high` against DeepSeek and Claude | `results.json`, `analytics/`, `reports/` | off git |
| [2026-12-21 Claude 5.6](2026-12-21-models-5-6/README.md) | Claude 5.6 against 5.5 as the reviewer | `verdicts-*.json`, `costs.json` | off git, except the Martian sample in `packets/` |
| [2026-12-20 DeepSeek](2026-12-20-opencode-deepseek-validation/README.md) | DeepSeek V4.1 Flash against Sonnet 5.5 | `results.json` | off git |
| [2026-11-06 Haiku and Opus](2026-11-06-local-haiku-vs-opus/README.md) | Haiku 5.5 high against Opus 5.5 high on ten pull requests | `raw/`, `run.sh` | part: some logs are missing |
| [2026-11-02 Sonnet](2026-11-02-e1-sonnet/README.md) | v1.4.0 on Sonnet | `raw/`, `prs/` | in git |
| [martian/models.md](martian/models.md) | Opus, Sonnet and Haiku side by side (history: Martian is retired) | `martian/runs/` | in git |

### How should the reviewer work?

Each experiment carries its own runner. Before you propose a change, read the
[index of every idea tried](2026-12-23-validation-bench/INDEX.md).

| Report | What it tests | Data | Text |
| --- | --- | --- | --- |
| [Validation Bench lab](2026-12-23-validation-bench/INDEX.md) | One row per change tried on the reviewer | `results/`, `lab/`, `changes.json` | off git |
| [2026-12-21 detective, Sonnet 5.6](2026-12-21-detective-vs-patrol-sonnet-5-6/README.md) | The run below repeated on Sonnet 5.6 (not scored) | `runs/` | in git; logs lost |
| [2026-12-12 hybrid squad](2026-12-12-hybrid-squad-wave2/README.md) | A cheap fast tier plus a second sweep | `findings.json`, `*.tsv` | part: the audit defect by defect is lost |
| [2026-12-04 Jev router](2026-12-04-jev-router/README.md) | A small model that says where to look | `answers*.csv`, `metrics*.json` | part: the raw answers are missing |
| [2026-12-03 detective or patrol](2026-12-03-detective-vs-patrol/README.md) | `detective` against `patrol` on six escaped bugs | `runs/`, `scoring/` | in git; logs lost |
| [2026-12 custom prompts](2026-12-custom-prompts/README.md) | Your own review prompt against Wachiman, with cost | `results.tsv`, `runs/`, `judging/` | in git |
| [2026-12 per-site sweep](2026-12-per-site-sweep/README.md) | One small call per place a rule applies | `data/` | in git |
| [2026-11-03 data-path questions](2026-11-03-data-path-questions-ab/README.md) | Five extra questions on the batches that missed a bug | `raw/`, `harness/` | in git |
| [t3code experiments](t3code/README.md) | [contract order](t3code/contract-order-experiment/README.md), [judge](t3code/judge-experiment/README.md), [architect](t3code/architect-experiment/README.md), [leader](t3code/leader-experiment/README.md) | `runs/` and `*.tsv` in each | in git; contract-order logs lost |
| [agent-orchestrator leader](agent-orchestrator/leader-experiment/README.md) | The leader design on a second repository | `runs/`, `scores-*.tsv` | in git |
| [ranker](rerun/ranker/README.md) | Ordering what the reviewer reads, repeatable with [`rerun/run.ts`](rerun/README.md) | `labels.jsonl`, `runs/` | in git |

### How does it do on a public benchmark?

| Report | What it is | Run with | Text |
| --- | --- | --- | --- |
| [2026-12-23 Validation Bench](2026-12-23-validation-bench/README.md) | 168 pull requests, 1,046 bugs, Opus 5.5 high: the baseline and `main` with its six switches, one pass each; one row per bug | [`scripts/run.py`, `grade.py`, `export.py`](2026-12-23-validation-bench/PROTOCOL.md) | off git: the export leaves out the benchmark's own text on purpose |
| [2026-12-18 ReviewBench pilot](2026-12-18-reviewbench-pilot/README.md) | 25 pull requests, judged by us | `scripts/review.sh`, `judge.sh` | in git |
| [Martian](martian/README.md) | 50 pull requests. **Retired**, kept as history | `martian/scripts/run-weekly.sh` | in git; the judge's prompts and answers are lost |

### What does a review cost, and how long does it take?

| Report | What it measures | Data |
| --- | --- | --- |
| [2026-12-23 OpenCode Go usage](2026-12-23-opencode-go-plan-usage/README.md) | What 66 reviews took from a $40 month | `results.json` |
| [2026-12-18 Bun 1.5](2026-12-18-bun-1-5/README.md) | Bun 1.4.5 against 1.5.0 on the engine, three machines | `*.tsv`, `scripts/` |
| [2026-11-26 credential probe](2026-11-26-credential-probe/README.md) | One plain call per credential: turns on an API key and on a subscription | `results/`, `reviews/` |
| [2026-11-26 prompt cache](2026-11-26-prompt-cache-5m/README.md) | A 5-minute cache on a subscription token | `raw/`, `prs/` |
| [2026-11-07 re-review](2026-11-07-rereview-cost-and-time/README.md) | Cost and time of a second review, against Pullfrog | the report only; the Actions logs were not saved |

### Measured, but not merged here yet

Look in these pull requests before saying something was never measured:
[re-review levers](https://github.com/niway-dev/wachiman-benchmarks/pull/8),
[Haiku proposes, Opus and Sonnet verify](https://github.com/niway-dev/wachiman-benchmarks/pull/11),
[live CI against CodeRabbit](https://github.com/niway-dev/wachiman-benchmarks/pull/12),
[the engine's own code on large pull requests](https://github.com/niway-dev/wachiman-benchmarks/pull/34),
[what CodeRabbit found on ao-9068](https://github.com/niway-dev/wachiman-benchmarks/pull/35),
[read and classification time on 57 pull requests](https://github.com/niway-dev/wachiman-benchmarks/pull/36),
[108 bugs missed or caught unreliably](https://github.com/niway-dev/wachiman-benchmarks/pull/55),
[the hazard hunter](https://github.com/niway-dev/wachiman-benchmarks/pull/56),
[consumer evidence](https://github.com/niway-dev/wachiman-benchmarks/pull/58),
[v1.22.0 on Haiku](https://github.com/niway-dev/wachiman-benchmarks/pull/60),
[the screening set](https://github.com/niway-dev/wachiman-benchmarks/pull/61),
[three Pullfrog replays](https://github.com/niway-dev/wachiman-benchmarks/pull/64),
[beta 5 experiments](https://github.com/niway-dev/wachiman-benchmarks/pull/91),
[severe bugs from the model side](https://github.com/niway-dev/wachiman-benchmarks/pull/107),
[finding the bugs we missed](https://github.com/niway-dev/wachiman-benchmarks/pull/110) and
[the question map](https://github.com/niway-dev/wachiman-benchmarks/pull/115).

## Keep the raw output

A result nobody can re-check is worth little, and several of the runs above lost theirs because it sat in a temporary folder.
From 2026-12-25, every new run follows this:

1. **Nothing worth keeping stays in `/tmp`, `$TMPDIR` or `~/.cache`.** Those folders are emptied. They hold clones and
   installed engines only.
2. **Public repositories:** commit the finding text, what the judge saw, its verdicts and the compressed logs in the report's folder.
   If they are too big for git, keep them in a permanent folder outside it.
3. **Private repositories:** the output stays outside git. Only totals are published.
4. **Every report has a "Raw data" section** that says what was kept, where, and what was not.

Validation Bench text stays off git, as its export already does. No check enforces this rule yet; the reviewer of the report does.

### Runners that do not follow it yet

| Runner | What to do when you use it |
| --- | --- |
| `2026-12-23-validation-bench/scripts/` (`run.py`, `grade.py`, `export.py`) | Writes to `~/.cache` unless `VB_WORK` is set. Point it at a permanent folder. |
| `martian/scripts/run-weekly.sh` | Error logs and the judge's prompts stay in `~/.cache`. Retired, so not worth fixing. |
| `2026-12-oss-benchmark/scripts/cli.ts`, `2026-12-22-opencode-free-tier/run-free-tier.ts` | Write everything to `--out`, but nothing copies it into the report's folder. Copy it by hand. |
| `2026-12-18-reviewbench-pilot/scripts/` (`review.sh`, `judge.sh`) | Error logs stay in the work folder and the judge's log is only printed. Save both. |
| `2026-12-03-detective-vs-patrol/scripts/drive.sh` | Logs go to `/tmp/dvp-driver`. |
| `2026-11-06-local-haiku-vs-opus/run.sh`, `mining/`, `t3code/scripts/szz.py`, `t3code/judge-experiment/` (`baseline.sh`, `judge.py`) | Work in fixed `/tmp` paths. Change them before a new run. |
| `2026-12-per-site-sweep/sweep.py`, `2026-12-18-bun-1-5/scripts/run.sh` | Only the summary table was committed. Keep the file per call and the logs. |
| `scripts/pair.ts` | Saves titles and links, not the comment text. |
| `t3code/scripts/run-set.sh`, `agent-orchestrator/scripts/run-set.sh` | Write where you tell them. Do not pass a `/tmp` folder, although the examples do. |

### What is already lost

Searched for on 2026-12-25 and not found:

| Run | What is missing |
| --- | --- |
| Most runs of October and November 2026 | What the judge or labeller saw. Kept for the 2026-11-02 held-out set and agent-orchestrator |
| Martian, every run | The judge's prompts and answers; only its token use and final matches remain |
| Detective or patrol (both runs), t3code contract order | The run logs |
| Haiku and Opus, 2026-11-06 | The logs of #184 |
| Hybrid squad, 2026-12-12 | The audit defect by defect |
| Jev router, 2026-12-04 | The raw answers |
| Bug mining, t3code judge experiment | The working files left in `/tmp` |

The text missing from the 2026-11-06 day and from the Pullfrog reviews of #546 was posted on public pull requests, so it may still be
downloaded. Nobody has checked.

## Layout

The dated folders are in the tables above. The rest:

| Path | What it is |
| --- | --- |
| [`results.md`](results.md) | Summary of every benchmark, with the runs behind each number. |
| [`kaipu-record-bug-catalogue.md`](kaipu-record-bug-catalogue.md) | The catalogued bugs of kaipu-record used as the answer key. |
| [`replay/`](replay/README.md) | How a pull request is replayed into the `kaipu-bench-*` repositories. |
| [`t3code/`](t3code/README.md) | A measurement unit next to `martian/`: 7 escaped bugs (5 valid) and 5 replayed PRs of pingdotgg/t3code with a machine-readable answer key (`cases.tsv`), one row per measured run set (`history.md`) and a runner (`scripts/run-set.sh`). Also the bug-history mining it comes from (791 merged PRs, CodeRabbit and Macroscope threads, a 183-row catalogue). |
| [`agent-orchestrator/`](agent-orchestrator/README.md) | A standing source on OrchestratorInc/agent-orchestrator (Go and TypeScript, reviewed by CodeRabbit): owner-accepted CodeRabbit findings replayed on local Wachiman at the same base and head, with an answer key (`cases.tsv`), run history and a runner. First batch: 10 PRs, 8 of 34 cases caught. |
| [`wachiman-eval/`](wachiman-eval/README.md) | The living eval: the case list (`cases.tsv`), one answer file for each repository (`suites/`) and a runner on top of `wachiman eval` (`run.ts`). |
| [`martian/`](martian/README.md) | Martian's 50 pull requests. Retired; its past runs stay as history. |
| [`rerun/`](rerun/README.md) | One command per experiment, pinned to an engine tag. |
| [`releases/`](releases) | Validation notes and predictions of single releases. |
| [`mining/`](mining) | Throwaway scripts that produced the bug catalogue (kept for provenance). |
| [`dataset/`](dataset/README.md) | The structured dataset and its raw GitHub API snapshots. |
| [`scripts/`](scripts) | `fetch`, `normalize`, `runs` and `labels`: rebuild the dataset from GitHub. `pair`: pair Wachiman with another reviewer commit by commit (below). |

Each dated folder has a `README.md` with the hypothesis, the runs and the conclusion, a `prs/` (or
`pr-*.md`) report per pull request with the verdict tables, and `raw/` with the posted comments.

## Compare Wachiman with another reviewer on live pull requests

`scripts/pair.ts` reads what Wachiman and another reviewer (CodeRabbit or Pullfrog) posted on a set
of pull requests and pairs them **commit by commit**. A pair is one commit both tools completed; only
pairs are comparable. A tool that refused (no credit), skipped (path filters), reviewed partially or
reviewed a different commit lands in `special-cases.csv` with the reason and what would make it
comparable, never in the comparable set. For every Wachiman review it records the engine version
(from the workflow run, since the review footer omits it), model, effort and posted cost; the other
tool's cost is recorded only when the tool publishes it (Pullfrog does, CodeRabbit does not).

```sh
bun scripts/pair.ts --repo niway-dev/kaipu-record --prs 534-540 --other coderabbit --out 2026-11-06-ci-vs-coderabbit/pairs
```

Writes `pairs.csv`, `special-cases.csv`, `reviews.csv`, `findings.csv` (one row per posted finding,
with `comparison: paired|special`) and a generated `pairs.md`. No model runs. The judgement of each
finding goes in a hand-written `verdicts.csv` next to them; the `wachiman-audit` skill in
[niway-dev/wachiman](https://github.com/niway-dev/wachiman/tree/main/skills) is the procedure.

## Rebuild the dataset

Requires [Bun](https://bun.sh) and an authenticated `gh`. See [dataset/README.md](dataset/README.md#re-run)
for the exact commands; `bun test` checks the parsers against real snapshots.

## Privacy

Everything here comes from public repositories. Quoted third-party text (Pullfrog and
CodeRabbit reviews, kaipu-record code excerpts) belongs to its authors and is reproduced for
research and comparison. Wachiman also runs on private repositories; their
reviews are not stored here, only aggregate counts in [dataset/README.md](dataset/README.md#privacy).

## History

These files lived in `docs/benchmark/` of niway-dev/wachiman until 2026-11-02 and were moved here
so the product repository stays small. Their earlier history is in that repository's git log.
