# Architect with narrow specialists: a lead call reads the first review and asks up to three falsifiable questions

Result in one line: **on the same 13 escaped t3code bugs, an architect call (Sonnet 5.5 high) that reads the first reviewer's output and sends up to 3 narrow specialist calls hit 3 of 13 in each of two repetitions, lenient (2 of 13 strict). The first reviewer caught only #21046 and the architect never hit it, so all 3 hits are new: first reviewer plus architect is 4 of 13 per repetition lenient, 3 strict. The cost was $0.79 per review.**

13 cases, two repetitions, one scorer. This is a signal, not a measurement.

## Decision context

The owner's decision of 2026-11-13 ([judge experiment](../judge-experiment/README.md#decision-owner-2026-11-13)) left the product unchanged. It reopens when a second pass, repeated at least twice, reaches 1 in 3 held-out cases with at most 1 wrong alarm per review. The hunter experiment (PR #56, `docs/hunter-experiment`) tested the bar with a different second pass and missed it.

| half of the bar | required | measured | met |
| --- | --- | --- | --- |
| hits on 13 held-out cases | 1 in 3 (about 4 of 13) | architect alone 3 of 13 per rep lenient (2 strict); with the first reviewer's catch, 4 lenient (3 strict) | borderline, see Limits |
| wrong alarms per review | at most 1 | 0 likely-wrong in 13 alarm rows | yes |

## Question

Does a lead call that reads the first reviewer's output, rates the danger from 0 to 3 and sends up to 3 narrow specialist calls (one falsifiable question each, only when danger is 2 or more, the cap enforced in code) catch escaped bugs the first reviewer missed?

## Setup

- **Same as the judge experiment:** the 13 cases, goldens and first-reviewer runs ([cases table](../judge-experiment/README.md#cases)). Repetition 1 reads `../judge-experiment/runs/baseline`, repetition 2 reads `../judge-experiment/runs/baseline-run2`.
- **Calls:** `claude-sonnet-5-5` at `high`, tools `Read,Grep,Glob`, no `Bash`. `--max-budget-usd 0.80` per call, total stop at $36. Settings in [`claude-code.settings.json`](claude-code.settings.json).
- **Prompts frozen before any output:** [`architect-prompt-v1.md`](architect-prompt-v1.md) (sha256 `df29a680a5f328881005ecd8e668683adcd7dd90ae1fb7a37f5582cdd463e558`) and [`worker-prompt-v1.md`](worker-prompt-v1.md) (sha256 `bea214fc09cd98b04340f9576ade25feedac96d4657e45c25cb5ce2e25d2ea7f`). The driver is [`architect.py`](architect.py).
- **Flow:** the architect call reads the stored first review and the diff, rates danger 0 to 3, and when danger is 2 or more writes up to 3 questions. Each question goes to one worker call. The cap of 3 is enforced in code, not in the prompt.
- **Outputs:** `runs/rep1/` and `runs/rep2/`, 13 files each.
- **Scoring:** [`scores.tsv`](scores.tsv) labels each verdict. [`summary.md`](summary.md) is the scorer's own summary. Definitions as in the [hunter experiment](../hunter-experiment/README.md): hit = a `breaks` verdict naming the golden's cause; partial = same area, different cause; golden-judged-safe = `safe` or `cannot_tell` on the golden's mechanism.

## Results

### Hits

| | rep 1 | rep 2 |
| --- | --- | --- |
| verdicts | 34 | 30 |
| hits, lenient | 3 (#29838, #25239, #16926) | 3 (#29838, #17145, #16926) |
| hits, strict | 2 | 2 |
| partial | 2 cases (#27951, #17145) | 1 (#27951) |
| golden judged safe | #14892 (`cannot_tell`) | #14892 (`cannot_tell`), #16926 (`safe`) |
| first reviewer plus architect, lenient / strict | 4 / 3 of 13 | 4 / 3 of 13 |

- **All hits are new.** The first reviewer caught only #21046 in both runs. The architect never hit it; it found only unrelated races in that function.
- **#16926 is lenient.** The golden is an explicit restart to an ended run. The architect found other steer callers without a delivery intent that hit the same gate and the same throw after Stop. Same cause and code, different caller. Strict scoring drops it in both repetitions.
- **#17145 in rep 2 is lenient.** The hit is the second branch of a race finding ("if queue promotion wins, the settle is refused and only logged"). Its main thrust is the opposite outcome. Strict scoring: partial.
- **#14892** stays golden-judged-safe: the architect's worker could not run git.

### Alarms

Alarms are `breaks` verdicts that are not a hit, a partial or a repeat of a first-reviewer finding.

| | alarms | minor | likely-real | unclear | likely-wrong |
| --- | --- | --- | --- | --- | --- |
| rep 1 | 5 | 4 | 1 (#29909) | 0 | 0 |
| rep 2 | 8 | 7 | 0 | 1 | 0 |

The #29909 alarm: the reactor's cancel finds only runs with status queued, a steered notice has none, and a later retry queues a stale run (code confirmed by the scorer). The unclear rep 2 alarm (a baseline skip on #14892) was not verified.

### The architect always escalated

The architect rated danger 2 or more on all 26 reviews, so it always sent specialists (2.46 workers per review, 64 in total). On 13 buggy cases that is correct. This run says nothing about whether it stays quiet on a clean change.

### Cost and time

Costs are the CLI's API-price estimates on a subscription, not bills. From [`costs.txt`](costs.txt).

| | value |
| --- | --- |
| total, 26 reviews | $20.48 |
| per review | mean $0.79, median $0.73, range $0.54 to $1.31 |
| architect call | mean $0.19 ($4.91 in total) |
| worker call | mean $0.24, 64 workers ($15.57 in total) |
| workers per review | mean 2.46 |
| wall time per review | mean 116 s (architect 52 s, then workers in parallel, slowest about 50 s on average) |
| first reviewer, same cases | mean $0.45 and 138 s |

Run after the first reviewer, the pair costs about $1.24 and about 254 s per review, roughly 2.8 times the first reviewer alone. Per extra golden found: about $3.40 lenient, about $5.10 strict.

For context only, from the wachiman research note on detective mode (other bugs, not these 13): detective cost $0.98 against $0.38 for patrol on six other escaped bugs, with no added time because its units run in parallel with patrol.

### Comparison

"Extra" means not caught by the first reviewer, which caught #21046 only.

| second pass | extra goldens (of 13, per rep) | wrong alarms | cost per review |
| --- | --- | --- | --- |
| hunter | 1 (#29838); 2 of 13 hits per rep | 0 of 16 rows | $0.66 |
| best judge | 2 (#25239, #29838); 3 of 13 with the reviewer's catch | 0 of 6 | $0.42 |
| architect (this) | 3 lenient (2 strict); 4 of 13 with the reviewer's catch | 0 likely-wrong | $0.79 |
| bar | about 1 in 3 held-out (4 of 13) | at most 1 per review | |

## Limits

- 13 cases, 2 repetitions, one scorer, lenient calls. The scorer was not blind to the repetition.
- The architect was a separate call reading the stored first review, not the first reviewer itself deciding what to escalate.
- No clean-change control, so the false-escalation rate is unknown.
- Hits and alarms were decided by reading code, not by running it. The calls have no `Bash`.
- Strict scoring gives 3 of 13 with the first reviewer, below the bar's 4; lenient gives 4.
- One config: Sonnet 5.5 high.

## What this means

1. A lead that picks narrow, falsifiable questions found 3 escaped bugs per repetition that the first reviewer missed, more than the judge (2) or the hunter (1).
2. The price is about 2.8 times the first reviewer's cost, and the architect's danger rating has not been tested on a clean change.
3. No product decision is made here. The 2026-11-13 decision stands until its reopen condition is met or changed.

## Files

[`architect.py`](architect.py), [`architect-prompt-v1.md`](architect-prompt-v1.md), [`worker-prompt-v1.md`](worker-prompt-v1.md), [`claude-code.settings.json`](claude-code.settings.json), [`scores.tsv`](scores.tsv), [`summary.md`](summary.md), [`costs.txt`](costs.txt), [`full-run.log`](full-run.log), `runs/rep1/`, `runs/rep2/`.
