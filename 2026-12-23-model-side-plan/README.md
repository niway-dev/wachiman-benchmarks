# Finding more High bugs from the model side: plan

Status, 2026-12-23: **draft, and nothing here is adopted.** The work resumes when the full
[Validation Bench](https://github.com/greptileai/validation-bench) run is graded.

**Goal:** find more High and Critical bugs than the other reviewers. Minor bugs do not count as progress.

**Scope: models only.** Which model reviews and verifies, how many passes run, and what each pass is asked to look for. Changes
to the engine's own logic (context graph, preload, question detectors) are the other draft,
[the engine sample](https://github.com/niway-dev/wachiman-benchmarks/pull/106). Both use the same Validation Bench sample.

The benchmarks and their rules are in [which benchmark to use](../README.md#which-benchmark-to-use), and the 41 pull requests in
[wachiman-41](../2026-12-oss-benchmark/wachiman-41.md).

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

| # | Idea | Why | Where it is tested | Adopt when |
| --- | --- | --- | --- | --- |
| 1 | Sonnet 5.6 as the reviewer | The largest gain measured so far, from one run | A second run on wachiman-41 | It again finds more High than 5.5 for both judges, with no more false positives |
| 2 | Sonnet 5.6 reviews, Sonnet 5.5 verifies | The verifier went from $1.50 to $4.67 over the 51 when both moved to 5.6 | wachiman-41, same reviews, only the verifier runs again | It keeps the High bugs of idea 1 for less |
| 3 | A second pass for severe bugs only | 7 of the 10 High bugs above need another file | Sample: Work, then Confirm, on Sonnet 5.5 | It finds more P0/P1 than spending the same money on repeating the normal review |

**Idea 3 in detail.** The pass starts from each contract, shared state or `await` the diff changed, follows it into the
files that use it, and looks for an input or an order of events that breaks it. It reports only High and Critical. The prompt
is written after reading what the graded run missed in Work, never from Confirm.

**Rules for all three**

- The deciding figure is High/Critical, or P0/P1 on Validation Bench. Total bugs and precision are reported next to it.
- A new pass is compared with repeating the current review for the same money. Any extra pass finds something.
- Claude 5.6 is not judged on Validation Bench: 80% of its pull requests merged before October, so 5.6 may have seen them. The
  benchmark also reports 5.6 separately.
- The spend of each run is agreed with the owner first. Idea 1 is estimated at about $28 in reviews (41 at $0.67 each), plus
  the two judges.
- Idea 1 repeats the first run with the same engine and snapshots. If either changes, Sonnet 5.5 runs again too.

## When the Validation Bench run is graded

1. Read the P0/P1 bugs missed in Work and group them by cause: never looked at, looked at and called safe, found and then dropped,
   or needs another file.
2. Keep, change or drop idea 3 depending on how many of those it could reach.
3. Run a Sonnet 5.5 baseline on the sample. The graded run uses Opus 5.5, so it cannot be the baseline for Sonnet.
4. Test idea 3 on Work. If it wins, test it on Confirm.
5. Ideas 1 and 2 do not need that run. They are on hold: the owner decided on 2026-12-23 not to run them for now.

## Limits

- One run per model on wachiman-41, and small numbers against Greptile and Cubic. The gains need repeating.
- The judges agree on direction and not on size: GPT-6.3 Astra rates far more findings High. It judged 35 of the 41.
- One judge is from the same family as the reviewer.
- The limits of the set itself are in [wachiman-41](../2026-12-oss-benchmark/wachiman-41.md#limits).
