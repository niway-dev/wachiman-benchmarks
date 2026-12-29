# Validation Bench v0.1 with Wachiman, local, Opus 5.5 high

Status: **two engines have one graded pass each over the 168: `27d3179c` (2026-12-23, the baseline) and `main` `6f534aaf` with its six
improvement switches on (2026-12-29). One pass, no judged precision, not an official score.**

[Validation Bench](https://github.com/greptileai/validation-bench) is 168 merged pull requests from 36 public
repositories with 1,046 labelled bugs, 227 of them P0 or P1. Greptile built it and is one of the reviewers scored on it.

**In short: Wachiman `main` with its six switches found 123 of the 227 serious bugs (54.2%); the baseline found 97 (42.7%). Claude Code's own
`/code-review` command with the same model and effort finds 57.6% at half the price per review.** Wachiman's comments match a labelled bug more
often (58.1% against 37.3%).

Sections up to "The missed bugs by question" describe the baseline, unless they say otherwise.

**What came after, and what to try next: [NEXT.md](NEXT.md).** One change has been adopted since, with Opus 5.5: the five questions. What was already tried, one row for each idea:
[INDEX.md](INDEX.md). What the lab learned bug by bug: [LESSONS.md](LESSONS.md).

## `main` with its six switches, on all 168 (2026-12-29)

Opus 5.5 high, one pass for each engine, the same 168 pull requests, matcher and prompts of the benchmark.

| Engine | P0+P1 of 227 | All of 1,046 | Comments | Strict precision | $ per review | Minutes, summed |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline, `27d3179c` | 97 (42.7%) | 301 (28.8%) | 627 | 45.9% | 1.83 | 667 |
| Five questions, `00432913` | 130 (57.3%) | 419 (40.1%) | 857 | 46.7% | 1.40 | 632 |
| **`main` with six switches, `6f534aaf`** | **123 (54.2%)** | **382 (36.5%)** | **628** | **58.1%** | **1.96** | **862** |

- **Better than the baseline.** P0+P1 +11.5 points (95% interval +6.0 to +16.9), strict precision +12.2 (+7.4 to +16.8), with the same number of
  comments. On the 128 pull requests nobody has read it is +10.2 and +12.7, which is [ADOPT](results/main-6flags-confirm.md) by the rule written before the run.
- **Not shown to be better than the five questions alone.** P0+P1 -3.1 (-9.0 to +2.7), all bugs -3.5 (-6.3 to -0.7), 40% more expensive. What it gains
  is precision: +11.4 (+7.6 to +15.3).
- **By P0+P1 recall it would sit 18th of 34**, level with Devin Review (54.5%). The baseline would sit 23rd.

**Most of the extra money finds little.** Credit goes to the one comment the matcher chose, so this only approximates what removing a part would do:

| Part | List price | Comments | P0+P1 credited | All bugs credited |
| --- | --- | --- | --- | --- |
| The reader | $198.6 | 541 | 117 | 346 |
| Second look, on 85 pull requests | $48.8 | 55 | 2 | 21 |
| Lead and specialists | $70.5 | 32 | 4 | 15 |
| Verifier | $11.7 | | | |

**What this does not show.** There is no run of `main` without switches on this set, so the gain cannot be split between the engine and its switches. The
libraries step of the second look could not work: these pull requests come without installed packages. Claude Code was 2.1.358 here and 2.1.336 for the
five questions, and four reviews ran at a time.

One row for each bug, comment and pull request: [results/main-6flags/](results/main-6flags/). What it still misses: [LESSONS.md](LESSONS.md#what-main-still-misses).

## Found and missed

| Bugs | Found | Missed | Total | Recall |
| --- | --- | --- | --- | --- |
| P0 | 1 | 2 | 3 | |
| P1 | 96 | 128 | 224 | 42.9% |
| **P0+P1** | **97** | **130** | **227** | **42.7%** |
| P2 | 204 | 615 | 819 | 24.9% |
| All | 301 | 745 | 1,046 | 28.8% |

- Every pull request has at least one P0 or P1 bug. In 82 of the 168, Wachiman found none of them.
- 18 pull requests got no comment at all. They hold 44 bugs, 18 of them P0 or P1.

| Comments | Match a labelled bug | Do not | Total | Strict precision |
| --- | --- | --- | --- | --- |
| `blocker` | 36 | 3 | 39 | 92.3% |
| `fix` | 177 | 112 | 289 | 61.2% |
| `consider` and `info` | 75 | 224 | 299 | 25.1% |
| All | 288 | 339 | 627 | 45.9% |

All 168 reviews ended `complete`: $308 at list price, $1.83 mean and $1.06 median per review, 3.5 minutes median.

## Against the published results

By P0+P1 recall `main` with six switches would sit 18th of 34 and the baseline 23rd. A selection, from the published `results.mjs` on 2026-12-23. The others are the
mean of three passes and Wachiman is one, so a gap of a few points says nothing.

| Reviewer | P0+P1 recall | Strict precision | $ per review | Median minutes |
| --- | --- | --- | --- | --- |
| Greptile v6 Apex | 83.3% | 47.5% | 10.00 | 7.0 |
| Codex, Astra 6.2 high | 73.9% | 52.9% | 2.24 | 2.9 |
| Greptile v6 Base | 69.8% | 56.2% | 1.00 | 5.2 |
| **Control: Claude Code `/code-review`, Opus 5.5 high** | **57.6%** | **37.3%** | **0.98** | **2.5** |
| Devin Review | 54.5% | 77.3% | 0.56 | 3.6 |
| Greptile v5 Plus | 43.3% | 72.8% | 3.00 | 8.0 |
| **Wachiman `main` with six switches, Opus 5.5 high (1 pass)** | **54.2%** | **58.1%** | **1.96** | **4.3** |
| Wachiman baseline, Opus 5.5 high (1 pass) | 42.7% | 45.9% | 1.83 | 3.5 |
| Wachiman baseline, only `blocker` and `fix` | 39.2% to 39.6% | 64.9% | same run | same run |
| Qodo CLI | 27.0% | 72.7% | 1.52 | 3.1 |
| Copilot CLI, Sonnet 5.5 | 12.3% | 59.5% | 0.16 | 0.8 |
| CodeRabbit CLI, deep | 11.9% | 61.2% | 1.00 | 4.5 |

Strict precision counts only comments that match a labelled bug, and needs no judge. The `blocker` and `fix` row is derived
from the saved grades: in one pull request a bug was credited to a dropped comment while a kept one could also match it, hence
the range.

## What is missing

| To reach | P0+P1 bugs needed | More than the baseline |
| --- | --- | --- |
| The control, 57.6% | 131 | +34 (`main` with six switches: +8) |
| Greptile v6 Base, 69.8% | 158 | +61 (+35) |
| Greptile v6 Apex, 83.3% | 189 | +92 (+66) |

Where the 130 missed P0+P1 bugs were lost, by one Sonnet 5.5 call per bug over the review's own record. The author's agent
read ten at random against the review record and agreed with all ten; the rest are unchecked:

| | Bugs |
| --- | --- |
| Discussed the code at fault, never this risk | 78 |
| Named the risk and called it safe | 28 |
| Recorded the risk as unproven and did not report it | 10 |
| Did not discuss the code | 10 |
| Reported it; the matcher did not accept the comment | 4 |

1. **The right question is not asked: 78.** The reviewer was on the code and looked for something else.
2. **The risk was named and then dropped: 38** (28 called safe, 10 left unproven). That is more than the 34 bugs that separate
   Wachiman from the control.
3. **Large pull requests cost the most and find the least.** The 34 split into two or more batches took $170 of the $308 and
   found 15 of 65 P0+P1 bugs (23%). The 134 reviewed in one batch took $138 and found 82 of 162 (51%). The control's recall by
   size is not published, so this does not show that splitting is the cause.

## The missed bugs by question

Each bug was labelled with the question a reviewer had to ask
to find it, by Sonnet 5.5 without knowing what Wachiman found (`scripts/label_questions.py`, `labels.json`). A second
labelling of 200 bugs gave the same question for 81%.

| Question | Label | Missed, all bugs | Missed, P0+P1 |
| --- | --- | --- | --- |
| Who else uses or mirrors this code? | `other_place` | 141 of 193 | 31 of 46 |
| Which legal but unusual input or option is not handled? | `unusual_case` | 109 of 144 | 17 of 30 |
| What if a step fails, is cancelled or retries? | `failure_path` | 101 of 156 | 9 of 21 |
| What if two things run at once or out of order? | `concurrency` | 76 of 106 | 13 of 29 |
| When does this stored value stop being true? | `stale_state` | 67 of 92 | 10 of 16 |
| What does the dependency really do? | `external_contract` | 66 of 98 | 17 of 33 |
| What did the removed code do that is now lost? | `lost_behaviour` | 51 of 75 | 14 of 20 |
| Do the changed lines compute what they say? | `local_logic` | 38 of 49 | 4 of 8 |
| Who can reach this that should not? | `access` | 29 of 35 | 6 of 8 |
| Does it hold on every platform and version? | `platform_version` | 26 of 36 | 8 of 14 |
| How much work does this take at scale? | `cost` | 23 of 31 | 1 of 2 |
| Does the test or document still say the right thing? | `test_or_docs` | 18 of 31 | 0 of 0 |

By what a reviewer has to read to see the bug:

| | Found, all bugs | Found, P0+P1 |
| --- | --- | --- |
| Only the changed code | 62 of 241 | 10 of 16 |
| Unchanged code elsewhere in the repository | 191 of 657 | 62 of 156 |
| Something outside the repository | 48 of 148 | 25 of 55 |

Bugs the benchmark rates as harder are not missed more often: recall stays near 25% to 30% at almost every level.

## Not measured yet

- **Passes 2 and 3**, which an official figure needs, and how much the result moves between two equal runs.
- **Judged precision.** The published method needs Opus 5.5 and GPT-6.2 Sol, both at high effort, to agree on each comment. As
  a side check, Gemini 4 Neon at medium effort judged 60 of the 339 comments that match no labelled bug, on 29 pull requests
  drawn at random, with the benchmark's own prompt and without knowing who wrote them: 26 real bugs, 17 true but without
  effect, 17 not real. One judge on a sample is not judged precision, so no figure is claimed from it. The verdicts are kept.
- **Why the same model finds more in Claude Code.** The control is not a bare prompt: the harness runs `/code-review high
  --max-findings all`, a review command of its own, and it may use a shell and the web, which Wachiman's run could not. The
  control's reviews of each pull request were not compared.

## The data

One row per bug, comment and pull request, written by `scripts/export.py`. No benchmark or comment text; the benchmark's own
marker is the first line of each file.

| File | Holds |
| --- | --- |
| [bugs.tsv](results/opus-5-5-high/bugs.tsv) | 1,046 bugs: severity, question, what it needs, found or not, where a missed P0 or P1 was lost |
| [comments.tsv](results/opus-5-5-high/comments.tsv) | 627 comments: severity, matched or not, and Neon's verdict on the 60 it judged |
| [pull-requests.tsv](results/opus-5-5-high/pull-requests.tsv) | 168 reviews: size, batches, bugs, comments, cost, minutes |

## The first change adopted: one reader with five questions

`finder-lean` is one reader over the whole change, asked five open questions, with the verifier and without lead or
specialists. It is the first change that reached ADOPT on the 128 pull requests nobody read
([Work](results/finder-lean-work.md), [Confirm](results/finder-lean-confirm.md)). The switch is not on by default in any release.

| Confirm, 128 pull requests, Opus 5.5 high, one pass each side | Before | After |
| --- | --- | --- |
| P0+P1 bugs found | 74 of 177 (41.8%) | 98 of 177 (55.4%) |
| All bugs found | 223 of 777 | 316 of 777 |
| Strict precision | 45.0% | 46.1% |
| Cost per review | $1.82 | $1.38 |
| Comments | 478 | 661 |

It gains most where the bug is in another place (`other_place`, +19.7 points) and where old behaviour is lost (`lost_behaviour`,
+19.6). No gain is shown for `external_contract`, `stale_state` or `concurrency`: their intervals include zero.

**Second reading, declared before the run:** the same comments without the topics `tests`, `docs` and `cleanup`. That removes 133
of 661 comments, no P0+P1 bug and at most 20 minor ones, and strict precision goes from 46.1% to 54.0%.

### Half of the diff is tests and documents, and no serious bug was found there

By the kind of file each comment sits on (`scripts/by_file_kind.py finder-lean`):

| Group | Files | Share of the diff | Comments | Match a bug | P0+P1 found | Other bugs found |
| --- | --- | --- | --- | --- | --- | --- |
| Work | Code | 54% | 166 | 93 | 32 | 69 |
| Work | Tests | 42% | 24 | 1 | 0 | 1 |
| Work | Documents | 4% | 6 | 1 | 0 | 1 |
| Confirm | Code | 47% | 559 | 289 | 98 | 202 |
| Confirm | Tests | 38% | 83 | 13 | 0 | 13 |
| Confirm | Documents | 16% | 19 | 3 | 0 | 3 |

All 130 serious bugs found were reported on a code file. The five questions are asked over every file today, so the next idea is to ask
them over the code only (`code-first`). What this does not show: how much of the cost goes to tests and documents (their share of
the diff is not their share of the cost), and whether reading a test helps the reader find a bug in the code. That is why
`code-first` still lets the reader open them, and why it needs its own trial.

On another set, 24 reviews of agent-orchestrator, the same engine is compared with CodeRabbit:
[agent-orchestrator](../agent-orchestrator/README.md#the-five-questions-on-the-same-events-2026-12-24).

### On Sonnet 5.5 it does not pass

The same change against the same engine on the 40 pull requests of `work`, both on Sonnet 5.5 ([result](results/sonnet-5-5-finder-work.md)): P0+P1 16 to 21 of 50
(+10.0 points, -3.9 to +24.5), all bugs 51 to 70 of 269 (+7.1, +1.9 to +15.2), cost $33.6 to $23.5. Strict precision fell from 46.7%
to 39.0%, more than the 3 points allowed, so the verdict is STOPS.

## Trying a change

[PROTOCOL.md](PROTOCOL.md) says how a change to the engine is tried on part of this set, and [CHANGES.md](CHANGES.md) lists the
changes and their results.

## What runs

The baseline. The run of `main` differs only in the engine, its switches, the Claude Code version and one pass instead of three planned.

| | |
| --- | --- |
| Engine | Wachiman `27d3179c` (after `v2.0.0-beta.5`), default settings: patrol, adaptive squad, verifier on Sonnet 5.5 |
| Model | `claude-opus-5-5`, effort `high`, $10 budget per review |
| Where | `wachiman local` on one Linux desktop, on a Claude subscription |
| Runs | 168 pull requests x 3 passes, in one fixed shuffled order |
| Tools | Read, Glob and Grep only: no shell and no network, so a reviewer cannot look up the later fix |
| Input | The diff from the benchmark's own `snapshot.sh`, plus the pull request's title and description, which every other reviewer was given |

Opus 5.5 and not 5.6: Anthropic lists October 2026 as the training cutoff of 5.6, and the pull requests were merged
between July and October 2026. The benchmark reports 5.6 apart for the same reason.

## Fixed before any score was seen

1. The headline is every finding Wachiman reports, with its title first in the comment body.
2. A second figure counts only `blocker` and `fix` findings. It is reported next to the headline, never instead of it.
3. A review that ends on Wachiman's own budget, turn or time limit counts as it is. Only a usage limit, a sign-in or
   network failure, or a crash is run again.
4. The control is the published row for Claude Code's `/code-review` on Opus 5.5 high: 57.6% recall, 52.7% judged precision, F1 55.0.
5. The engine and the prompts do not change between passes.

## Changed after the run began

On 2026-12-23 at 21:35, with 81 reviews done and 44 graded (P0+P1 recall 21/61, 34.4%, against 57.6% for the control):

- The run ends after pass 1. Passes 2 and 3 wait until the missed bugs of pass 1 are explained. This decision was made
  with a partial score in view, so a one-pass result is reported as one pass, never as the official three.
- Reviews in parallel went from 3 to 7. The machine was about 6% busy. Engine, prompts and model did not change.

## Differences from the published runs

- The matcher (`claude-sonnet-5-5`, low effort, the grader's own prompt and schema) is reached through Claude Code on the
  subscription (`scripts/matcher_shim.py`), not through the API. The grader file is unmodified.
- No Harbor and no containers: the benchmark's README allows running from its data file and grading with `graders/`.
- The published reruns allowed web search. This run has none.
- The cost of a review is an estimate at API list prices; the subscription was not billed per call.

## Run it

```bash
python3 -I scripts/fetch.py                                  # about 120 GB, restartable
python3 -I scripts/run.py opus-5-5-high --after-others       # waits for a quiet machine; the same command resumes
python3 -I scripts/matcher_shim.py --log calls.jsonl &        # then, with ANTHROPIC_BASE_URL pointing at it:
python3 -I scripts/grade.py opus-5-5-high --only-pass 1      # grades what is finished; the same command continues
python3 -I scripts/export.py opus-5-5-high                   # writes results/opus-5-5-high/
touch ~/.cache/wachiman-validation-bench/runs/opus-5-5-high/STOP
```
