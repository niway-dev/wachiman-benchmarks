# Hazard hunter: a second call that builds its own list of what the change shares with other code

Result in one line: **the bar on hits was not met. On the same 13 escaped t3code bugs the hunter (Sonnet 5.5 high) hit 2 in each of two independent repetitions: #21046, which the first reviewer already caught, and #29838. First reviewer plus hunter is 2 of 13, against 3 of 13 for the best judge. The wrong-alarm half of the bar was met: 0 wrong alarms in 16 alarm rows. Cost was $0.66 per review.**

13 cases and two repetitions. One extra hit is a signal, not a measurement.

## Decision context

The owner's decision of 2026-11-13 ([judge experiment](../judge-experiment/README.md#decision-owner-2026-11-13)) left the product unchanged. It reopens when a second pass, repeated at least twice, reaches 1 in 3 held-out cases with at most 1 wrong alarm per review. This experiment tests that bar with a different second pass.

| half of the bar | required | measured | met |
| --- | --- | --- | --- |
| hits on 13 held-out cases | 1 in 3 (about 4 of 13) | 2 of 13 in rep 1 and in rep 2 | no |
| wrong alarms per review | at most 1 | 0 in 16 alarm rows (0 per review) | yes |

## Question

The [hazard judge](../judge-experiment/README.md) could only test what the first reviewer had written down. Does a second call that builds its own list of what the change shares with other code, and attacks each item with six fixed cases, catch more of the 13 escaped bugs?

The six cases ([`hunter-prompt-v1.md`](hunter-prompt-v1.md)):

1. another moment;
2. another reader or writer;
3. a read that is not what was assumed;
4. a rule on the other side;
5. identity and totals;
6. a failure halfway.

Each item needs every other writer and reader opened before it can be called `safe`. A `breaks` needs numbered steps tied to file:line. The first reviewer's contract notes are treated as untested claims.

## Setup

- **Same as the judge experiment:** the 13 cases and goldens ([cases table](../judge-experiment/README.md#cases)), the first reviewer's run 1 as input (`../judge-experiment/runs/baseline/`), the call shape, tools (`Read,Grep,Glob`), checkouts and diffs. See its [Setup](../judge-experiment/README.md#setup).
- **Different:** [`hunter-prompt-v1.md`](hunter-prompt-v1.md) and [`hunter.py`](hunter.py). One config only, `claude-sonnet-5-5` at `high`. `--max-budget-usd 3` per call, a total stop at $45, three calls in parallel.
- **Repetitions:** `runs/sonnet-high-rep1/` and `runs/sonnet-high-rep2/`, 13 calls each, no failed call. `rep0` is one smoke run (#14892, $0.35) and is not measured.
- **Prompt frozen before any output.** Every output file carries `prompt_sha256` `10ea2c5dd51e...`. It equals the sha256 of `hunter-prompt-v1.md` today.
- **Scoring:** [`scores.tsv`](scores.tsv) labels each `breaks` and each judged-safe or cannot-tell verdict that touches a golden. [`alarms.tsv`](alarms.tsv) classes each alarm with the same four classes as the judge experiment: `real-fixed`, `real-present`, `minor`, `wrong`.

## Results

### Hits

A hit is a `breaks` verdict that names the golden's cause. Counts per repetition:

| | rep 1 | rep 2 |
| --- | --- | --- |
| verdicts | 86 | 85 |
| breaks | 11 | 10 |
| safe / cannot_tell / covered | 57 / 7 / 11 | 60 / 6 / 9 |
| golden hits | 2 (#21046, #29838) | 2 (#21046, #29838) |
| partial (same area, other cause) | 3 | 4 |

- **#21046** was already caught by the first reviewer. It adds nothing to the count.
- **#29838** was missed by the first reviewer in both runs. Both hunter repetitions followed the contract note at `ProviderRuntimeRecoveryService.ts:369` to the `createdBy` filter. The judge found it too.
- **Partials** (right area, different cause): #17696 (rep 1), #17145, #9715 and #27951 (rep 2).

### Goldens looked at and not reported

The first reviewer had noted #14892, #25239 and #16926 and judged them fine. The hunter looked at all three again:

- **#14892:** `cannot_tell` in both repetitions. It states the golden's mechanism (`check-ignore` on `.`, then `add -u`) and says it could not tell whether git behaves that way. It has no `Bash`, so it could not run git.
- **#25239:** judged `safe` in both repetitions (a prompt that expired, or that the desktop timed out).
- **#16926:** judged `safe` in rep 1. It describes the rejected steer and calls it safe. That rejection is the golden.
- **#17145**, rep 2: one verdict called the race safe because a queued run is cancelled by the settle. That holds only for a queued run.

This repeats the judge experiment's finding on [#22107](../judge-experiment/README.md#did-the-judge-read-the-other-side-pr-22107): a second call can open the other side and still misjudge it. Reading the other side does not fix the misjudgement.

### What it found outside the goldens

Alarm rows are `breaks` that are not a hit and not a repeat of a first-reviewer finding: 8 per repetition, 16 in total. A row can repeat another row of the same repetition, so distinct counts are lower.

| | alarm rows | distinct | real-fixed | real-present | minor | wrong |
| --- | --- | --- | --- | --- | --- | --- |
| rep 1 | 8 (0.62 per review) | 5 | 3 | 1 | 1 | 0 |
| rep 2 | 8 (0.62 per review) | 7 | 3 | 0 | 4 | 0 |
| both, distinct | 16 | 11 | 5 | 1 | 5 | 0 |

#24760 is the one real-fixed alarm found in both repetitions. Of the 5 distinct real-fixed alarms, 4 are `partial` verdicts, so they sit in a golden's area. One is an alarm on a case with no hit.

Real-fixed alarms, with the fixing commit as recorded in `alarms.tsv`:

- #17696: [`afc12ab70a`](https://github.com/pingdotgg/t3code/commit/afc12ab70aede492efc1f92b12f48afc9dfd4a6a), a steered send no longer binds a subagent task. Rep 1.
- #21046: [`a22068f371`](https://github.com/pingdotgg/t3code/commit/a22068f3711e684b99acfff9f2a0974365046815), the fix of the golden, removes every null write in the local-only path. Rep 1.
- #24760: [`20723d6d9b`](https://github.com/pingdotgg/t3code/commit/20723d6d9bd23adddc4c1a92eea496c0af32c3dc), a pause that keeps pending completions across a stale snapshot. Rep 1 and rep 2.
- #9715: [`94827737ea`](https://github.com/pingdotgg/t3code/commit/94827737ea018902dd2e932cddb51643365dc446), shell updates are buffered after coalescing. Rep 2.
- #27951: [`20081ef95f`](https://github.com/pingdotgg/t3code/commit/20081ef95f78b17c1f0e8d9be8bacf28b191bdc9), a subagent settles with its settled parent. Rep 2. Marked low confidence in `alarms.tsv`.

Real-present: #29909, a steered question notice lost when the steer fails for a reason other than "turn completed". It is still at main, with a narrow window.

### Cost and time

| | rep 1 | rep 2 | both |
| --- | --- | --- | --- |
| cost | $8.72 | $8.55 | $17.27 |
| per review | $0.67 | $0.66 | $0.66 |
| turns per review | 31.5 | 35.8 | 33.7 |
| call time per review | 185 s | 190 s | 188 s |

Totals: 410 turns in rep 1 and 466 in rep 2. Call time is the sum of each call's wall time (2402 s and 2473 s); calls ran three at a time, so elapsed time was shorter. With the smoke run the spend is $17.62. Costs are the CLI's API-price estimates on a subscription, not bills.

### Comparison

Per review, on the 13 cases. "Extra" means not caught by the first reviewer, which caught #21046 only.

| second pass | extra goldens caught (of 13) | real alarms later fixed upstream | wrong alarms | cost per review |
| --- | --- | --- | --- | --- |
| second plain run of the reviewer (control) | 0 | 0 | 4 of 11 | $0.47 |
| best judge (Sonnet 5.5 high) | 2 (#25239, #29838) | 1 (+2 partials) | 0 of 6 | $0.42 |
| hunter (this) | 1 (#29838), in both repetitions | 5 distinct (1 alarm + 4 partials) | 0 of 16 rows | $0.66 |

Sources: the [judge results](../judge-experiment/README.md#results) and [`../judge-experiment/baseline-scores.tsv`](../judge-experiment/baseline-scores.tsv). The judge column counts distinct alarms on new cases and lists partials separately, so the "real alarms later fixed" figures are close but not exact like-for-like. The hunter cost is for its call alone, on top of the first review ($0.51).

## Limits

- **In-sample by class, not by bug.** The six cases were written from a catalogue of misses that includes the classes of these 13 cases. The prompt names no bug, file or repository.
- **One scorer.** It was not blind to the repetition, and it is a different scorer from the judge experiment's, so hit and alarm labels are not strictly comparable across the two.
- **13 cases, two repetitions.** One config: Sonnet 5.5 high, no other model or effort.
- **Judged by reading, not by running.** Hits and alarms were decided by reading code. The hunter has no `Bash`, and the scorer did not run the scenarios.
- **"Real-fixed" is weak evidence.** It rests on a later commit changing the code. It does not show the commit fixed this scenario.
- Costs are API-price estimates, not bills.

## What this means

1. **For the escaped bugs of this class, three different second passes did not move the count past 3 of 13:** repeating the review, judging its notes, and hunting with a list. The gap is in the judgement, not in the reading or the prompt.
2. **A second pass with a scenario-or-safe-line rule does find real defects the first pass missed.** It did so at about 0.2 to 0.3 distinct real alarms per review (4 and 3 in the two repetitions, over 13 reviews each), with no wrong alarm in this sample.
3. **No product decision is made here.** The owner's 2026-11-13 decision stands until its reopen condition is met or changed.

## Files

[`hunter.py`](hunter.py), [`hunter-prompt-v1.md`](hunter-prompt-v1.md), [`scores.tsv`](scores.tsv), [`alarms.tsv`](alarms.tsv), `runs/sonnet-high-rep0/` (smoke), `runs/sonnet-high-rep1/`, `runs/sonnet-high-rep2/`.
