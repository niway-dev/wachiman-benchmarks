# Wachiman benchmarks

The evidence behind [Wachiman](https://github.com/niway-dev/wachiman), the AI code reviewer: every
benchmark run against Pullfrog and CodeRabbit, the owner's verdict on each finding, and one
structured dataset of every review the three tools posted on GitHub.

This repository holds data and reports only. The reviewer's code, specs and decision records live in
[niway-dev/wachiman](https://github.com/niway-dev/wachiman).

## Which benchmark to use

Decided by the owner on 2026-12-23. Follow this before starting any run.

| Name | What it is | Use it to |
| --- | --- | --- |
| **Validation Bench** | [Greptile's public benchmark](https://github.com/greptileai/validation-bench): 168 pull requests, 1,046 labelled bugs, 227 of them P0 or P1 | Publish the official figure, always on all 168 |
| **Validation Bench sample** | A fixed part of those 168, in two groups. Its order is in [a draft](https://github.com/niway-dev/wachiman-benchmarks/pull/106); its size is set when the full run is graded | Improve Wachiman: try ideas on one group, confirm them on the other |
| **[wachiman-41](2026-12-oss-benchmark/wachiman-41.md)** | Our own 41 public pull requests, already reviewed by other tools | Compare with CodeRabbit, Greptile, Cubic and Pullfrog, and measure Claude 5.6 |
| Martian | An older public set of 50 pull requests | **Nothing new.** Retired; its past runs stay as history |

- **The goal is more High and Critical bugs than the other tools**, not more bugs in total. High and Critical (P0 and P1 on
  Validation Bench) decide; the total and the false positives are reported next to them.
- **Claude 5.6 is measured on wachiman-41.** 80% of the Validation Bench pull requests merged before October 2026, so 5.6 may
  have seen them in training. That benchmark reports 5.6 separately for the same reason.
- **A sample score is never published as a Validation Bench score.**
- **Validation Bench data carries a marker string** that lets others detect it in training data. Keep it in any copy.
- **A run that spends money needs the owner's yes.**

## Start here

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

## Layout

| Path | What it is |
| --- | --- |
| [`results.md`](results.md) | Summary of every benchmark, with the runs behind each number. |
| [`kaipu-record-bug-catalogue.md`](kaipu-record-bug-catalogue.md) | The catalogued bugs of kaipu-record used as the answer key. |
| [`2026-10-31/`](2026-10-31/README.md) | Field benchmark: Wachi v1.2.0 and Pullfrog on the same heads of kaipu-record #463–#467 (plus #475). |
| [`2026-11-01/`](2026-11-01/README.md) | Controlled replay: Wachiman v1.3.0, Pullfrog and CodeRabbit on the same five PRs. |
| [`2026-11-02/`](2026-11-02/README.md) | Wachiman v1.4.0 on Opus, three runs, checked against the code. |
| [`2026-11-02-e1-sonnet/`](2026-11-02-e1-sonnet/README.md) | Wachiman v1.4.0 on Sonnet (experiment E1). |
| [`2026-11-02-field/`](2026-11-02-field/README.md) | Field run on the real kaipu-record workspaces PRs. |
| [`2026-11-25-v1.20.1-replay/`](2026-11-25-v1.20.1-replay/README.md) | Wachiman v1.20.1 on the v1.4.0 replay, three runs; reviewed without kaipu-record's review focus file. |
| [`2026-11-25-v1.21.0-focus-replay/`](2026-11-25-v1.21.0-focus-replay/README.md) | Wachiman v1.21.0 on the same replay with the focus file restored: why the newer engine finds fewer known bugs. |
| [`2026-11-25-v1.21.0-budget-replay/`](2026-11-25-v1.21.0-budget-replay/README.md) | v1.21.0 with a $10 budget per review: every file read, and most of the gap to v1.4.0 closed. |
| [`2026-11-25-v1.4.0-rerun/`](2026-11-25-v1.4.0-rerun/README.md) | v1.4.0 re-run three weeks later: it still catches what it caught, so the gap comes from the engine. |
| [`2026-11-26-release-bisect/`](2026-11-26-release-bisect/README.md) | v1.5.0, v1.9.0 and v1.15.0 (on both credentials) on #465 and #467: the turns per batch follow the credential, ~15 on an API key and ~9 on a subscription token; no release up to v1.15.0 cut them. |
| [`2026-11-26-credential-probe/`](2026-11-26-credential-probe/README.md) | One plain Claude Code call per credential on #465, no Wachiman: at the $0.75 batch cap, 15–17 turns on an API key against 10–12 on a subscription token. |
| [`2026-12-18-bun-1-5/`](2026-12-18-bun-1-5/README.md) | Efficiency benchmark: Bun 1.4.5 against 1.5.0 on the public Wachiman engine (install, test suite, runtime micro-benchmarks, idle server) on three machines, with raw data and scripts. |
| [`2026-12-20-opencode-deepseek-validation/`](2026-12-20-opencode-deepseek-validation/README.md) | OpenCode Go DeepSeek V4.1 Flash (`low`) validation against Claude Sonnet 5.5 Local on the 15-PR Track 3 set: blind verdicts, latency, cost, adapter reliability and a 3-PR `high`/`flash-fast` probe. |
| [`2026-12-21-models-5-6/`](2026-12-21-models-5-6/README.md) | Claude 5.6 against 5.5 as the reviewer model, same engine and pull requests: cost, time, blind verdicts and a review of the findings Martian counts as noise. |
| [`2026-12-21-detective-vs-patrol-sonnet-5-6/`](2026-12-21-detective-vs-patrol-sonnet-5-6/README.md) | The t3code escaped-bug runs repeated on Sonnet 5.6 (not scored). |
| [`2026-12-22-opencode-minimax-m4-validation/`](2026-12-22-opencode-minimax-m4-validation/README.md) | OpenCode Go MiniMax M4 (`low`, `medium`, `high`) against DeepSeek V4.1 Flash and Claude baselines on the 15-PR Track 3 set: blind verdicts, latency, cost, reliability, and 5-hour quota ceiling. |
| [`2026-12-22-opencode-free-tier/`](2026-12-22-opencode-free-tier/README.md) | Wachiman on OpenCode's `$0` DeepSeek V4.1 Flash free tier: 11 PRs over two daily quota windows, two blind judges, the quota ceiling and its 24-hour recovery. |
| [`2026-12-23-opencode-go-plan-usage/`](2026-12-23-opencode-go-plan-usage/README.md) | What 66 of those reviews took from one $40 OpenCode Go Plus month, per model and effort, checked against the plan's own limits. |
| [`2026-12-23-validation-bench/`](2026-12-23-validation-bench/README.md) | Wachiman's first run on Greptile's Validation Bench (168 PRs, 1,046 bugs), Opus 5.5 high, one pass: what it found, what it missed and where it was lost, one row per bug, the protocol for trying changes, and an [index of every idea tried](2026-12-23-validation-bench/INDEX.md). |
| [`2026-12-25-opencode-free-recheck/`](2026-12-25-opencode-free-recheck/README.md) | The free tier re-run on six of those PRs with the engine of 2026-12-25, blind-judged by Gemini 4 Neon: the same three High findings, one false positive in place of two. |
| [`replay/`](replay/README.md) | How a pull request is replayed into the `kaipu-bench-*` repositories. |
| [`t3code/`](t3code/README.md) | A measurement unit next to `martian/`: 7 escaped bugs (5 valid) and 5 replayed PRs of pingdotgg/t3code with a machine-readable answer key (`cases.tsv`), one row per measured run set (`history.md`) and a runner (`scripts/run-set.sh`). Also the bug-history mining it comes from (791 merged PRs, CodeRabbit and Macroscope threads, a 183-row catalogue). |
| [`agent-orchestrator/`](agent-orchestrator/README.md) | A standing source on OrchestratorInc/agent-orchestrator (Go and TypeScript, reviewed by CodeRabbit): owner-accepted CodeRabbit findings replayed on local Wachiman at the same base and head, with an answer key (`cases.tsv`), run history and a runner. First batch: 10 PRs, 8 of 34 cases caught. |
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
