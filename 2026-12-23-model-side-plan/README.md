# Finding more High bugs from the model side: plan

Status, 2026-12-24: **draft, and nothing here is adopted.** Updated with the
[first Validation Bench run](../2026-12-23-validation-bench/README.md): 97 of 227 P0/P1 bugs (42.7%, one pass).

**Goal:** find more High and Critical bugs than the other reviewers. Minor bugs do not count as progress.

**Scope: models only.** Which model reviews and verifies, how many passes run, and what each pass is asked to look for. Changes
to the engine's own logic (context graph, preload, question detectors) are the other draft,
[the engine sample](https://github.com/niway-dev/wachiman-benchmarks/pull/106). Both use the same Validation Bench sample.

The benchmarks and their rules are in [which benchmark to use](../README.md#which-benchmark-to-use), and the 41 pull requests in
[wachiman-41](../2026-12-oss-benchmark/wachiman-41.md).

## What the Validation Bench run says about the model

**The same model finds more in another reviewer, and a better model finds more again.** Published rows, all Claude Code's own
`/code-review`, next to our run:

| Reviewer | P0+P1 recall | $ per review |
| --- | ---: | ---: |
| Wachiman, Opus 5.5 high (one pass) | 42.7% | 1.83 |
| `/code-review`, Opus 5.5 medium | 48.3% | 0.67 |
| `/code-review`, Opus 5.5 high | 57.6% | 0.98 |
| `/code-review`, Opus 5.5 xhigh | 72.5% | 2.94 |
| `/code-review`, Sonnet 5.6 high | 73.9% | 0.68 |

- **Same model and effort, 15 points less.** That gap is ours: prompt, engine, or tools (the command could use a shell and the
  web, Wachiman could not). The review records confirm Opus 5.5 at high; only the verifier ran on Sonnet 5.5 at medium.
- **Sonnet 5.6 scores 16 points above Opus 5.5 for less money**, with the same command. It may have seen these pull requests in
  training, so the size of that gain is not reliable. wachiman-41, merged after its cutoff, points the same way.

Counted from the stored reviews and grades of our run:

| Question | Count |
| --- | --- |
| Is splitting large pull requests the whole problem? | No. The 121 under 600 lines and read in one piece found 77 of 146 (53%). They hold 69 of the 130 misses |
| Is splitting the cause on large ones? | Not shown. 600 to 1,000 lines in one piece: 5 of 16. 1,000 to 2,000 lines, split: 6 of 20 |
| Do the lead and specialists pay for themselves? | They cost $86 of $308 and were the only source of 12 of the 97 found. The first reader cost $211 and found the other 85 |
| Are bugs that need another file missed more? | No. 62 of 156 found (40%), against 43% overall |

## Where we stand on wachiman-41

Distinct High bugs on the pull requests both reviewed. Wachiman is v2.0.0-beta.4 at effort high; only the model changes.

| Against | Judge | PRs | Sonnet 5.5 | Sonnet 5.6 | The other tool |
| --- | --- | ---: | ---: | ---: | ---: |
| CodeRabbit | Claude Sonnet 5.5 | 21 | 8 | **12** | 7 |
| CodeRabbit | GPT-6.3 Astra | 19 | 14 | **27** | 19 |
| Greptile | Claude Sonnet 5.5 | 9 | 0 | 1 | **2** |
| Greptile | GPT-6.3 Astra | 8 | 1 | **8** | 4 |
| Cubic | Claude Sonnet 5.5 | 9 | 0 | 2 | 2 |
| Cubic | GPT-6.3 Astra | 6 | 5 | **11** | 6 |

- **On Sonnet 5.5, Wachiman does not lead on High bugs.** It is ahead of CodeRabbit for one judge and behind for the other,
  and behind Greptile and Cubic for both.
- **Sonnet 5.6 finds about twice as many:** 8 to 15 for one judge, 21 to 47 for the other, with no false positives. It cost
  60% more over the 51 ([report](../2026-12-21-models-5-6/README.md)).
- **Adding 5.5 on top of 5.6 gives 0 or 1 more.** Running both is not worth it.
- **What we still miss is mostly in another file.** GPT-6.3 Astra counts 10 High bugs that only another tool found, and 7 of
  them need a second file to be seen. Contracts between files (3), concurrency (2) and edge cases (2) are the most common.

The counts come from stored verdicts: [`high_overlap.py`](../2026-12-oss-benchmark/scripts/high_overlap.py).

## Ideas, in order

| # | Idea | Why | Where it is tested | It wins when |
| --- | --- | --- | --- | --- |
| 1 | Claude Code's `/code-review high` on Sonnet 5.6, against the Sonnet 5.6 reviews Wachiman already has | Tells whether our engine adds or removes High bugs on the best model we have measured. Needs one new run, not two | wachiman-41 | Not a change to adopt: it decides whether to fix our engine or start from that recipe |
| 2 | Sonnet 5.6 as the reviewer | The largest model gain measured so far, from one run | A second run on wachiman-41 | It again finds more High than 5.5 for both judges, with no more false positives |
| 3 | Sonnet 5.6 reviews, Sonnet 5.5 verifies | The verifier went from $1.50 to $4.67 over the 51 when both moved to 5.6 | wachiman-41, same reviews, only the verifier runs again | It keeps the High bugs of idea 2 for less |

**Dropped: a second pass for severe bugs in other files.** Its reason was that we miss bugs that need another file. On 227 bugs
we miss them about as often as the rest. The larger loss is 78 of 130 where the reviewer read the code and never raised the
risk, which is about what the first reader is asked. That belongs to
[the engine notes](https://github.com/niway-dev/wachiman-benchmarks/pull/110).

**Rules for all three**

- The deciding figure is High/Critical, or P0/P1 on Validation Bench. Total bugs and precision are reported next to it.
- A new pass is compared with repeating the current review for the same money. Any extra pass finds something.
- Claude 5.6 is not judged on Validation Bench: 80% of its pull requests merged before October, so 5.6 may have seen them. The
  benchmark also reports 5.6 separately.
- The spend of each run is agreed with the owner first. Ideas 1 and 2 are estimated at about $28 each in reviews at list price
  (41 at about $0.68), plus the two judges.
- Idea 1 uses the snapshots and judges of the stored Wachiman run, at the same effort.
- Idea 2 repeats the first run with the same engine and snapshots. If either changes, Sonnet 5.5 runs again too.

## Next

Nothing is running. The owner put the Sonnet 5.6 runs on hold on 2026-12-23. Idea 1 is the one to approve first.

## Limits

- Our Validation Bench figure is one pass; the published rows pool three. A gap of a few points says nothing; 15 is not a few.
- The counts by size are small and larger pull requests are harder, so they do not prove a cause.
- One run per model on wachiman-41, and small numbers against Greptile and Cubic. The gains need repeating.
- The judges agree on direction and not on size: GPT-6.3 Astra rates far more findings High. It judged 35 of the 41.
- One judge is from the same family as the reviewer.
- The limits of the set itself are in [wachiman-41](../2026-12-oss-benchmark/wachiman-41.md#limits).
