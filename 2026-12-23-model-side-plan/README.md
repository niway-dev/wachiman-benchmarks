# Finding more High bugs from the model side: plan

Status, 2026-12-23: **draft, and nothing here is adopted.** The work resumes when the full
[Validation Bench](https://github.com/greptileai/validation-bench) run is graded.

**Goal:** find more High and Critical bugs than the other reviewers. Minor bugs do not count as progress.

**Scope:** what the model does: which model, how many passes, and what each pass is asked to look for. Changes to the
engine's code (context graph, preload, question detectors) are a separate piece of work. Both use the same sample.

## Which benchmark answers what

| Name | What it is | Use it to |
| --- | --- | --- |
| **Validation Bench** | Greptile's public set: 168 pull requests, 1,046 labelled bugs, 227 of them P0 or P1 | Publish the official figure, always on all 168. Its recall counts only P0 and P1 |
| **Validation Bench sample** | A fixed, seeded part of those 168, in two groups: Work to try ideas, Confirm to check them | Iterate. Every idea goes through it |
| **Blind-41** | Our 41 recent public pull requests, with the live reviews of the other tools (below) | Compare with CodeRabbit, Greptile and Cubic, and check models whose training may include Validation Bench |
| Martian | 50 pull requests, 173 known bugs | **Retired on 2026-12-23.** No new runs, and no decision rests on it. Its past runs stay as history |

The sample is drawn and documented in [its own pull request](https://github.com/niway-dev/wachiman-benchmarks/pull/106).
This plan uses that draw and does not make another.

## Blind-41: the 41 pull requests

They had no name until now. They were "Mode 1" or "representative" inside the held-out set of 51.

- **Where they come from:** we chose them ourselves from 10 public repositories: agent-orchestrator (12), n8n (6), Infisical (5),
  cline (4), browser-use (3), bunkerweb (3), fiber (3), oRPC (2), ast-grep (2) and biome (1).
- **How they were chosen:** consecutive merged pull requests that pass a filter on the diff (40 to 500 added lines, 15 files
  at most, no documentation, dependency or generated changes), before anyone read what a reviewer had said.
- **When they merged:** November and December 2026, after the October training cutoff of Claude 5.6.
- **What they are compared with:** the reviews each tool had already posted on GitHub. CodeRabbit covers 21 of the 41, Greptile 9,
  Cubic 9 and Pullfrog 5.
- **How they are scored:** no answer key. Two blind judges from different model families read the code and rate each finding.
- **List:** [`blind-41.tsv`](../2026-12-oss-benchmark/manifests/blind-41.tsv), the 41 `representative` rows of
  [the 51](../2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv), unchanged. The other 10 were picked because they hold a
  known bug and are never added to these.

## Where we stand on Blind-41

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

The counts come from stored verdicts: `python3 -I high_overlap.py <eval dir>` ([script](high_overlap.py)).

## Ideas, in order

| # | Idea | Why | Where it is tested | Adopt when |
| --- | --- | --- | --- | --- |
| 1 | Sonnet 5.6 as the reviewer | The largest gain measured so far, from one run | A second run on Blind-41 | It again finds more High than 5.5 for both judges, with no more false positives |
| 2 | Sonnet 5.6 reviews, Sonnet 5.5 verifies | The verifier went from $1.50 to $4.67 over the 51 when both moved to 5.6 | Blind-41, same reviews, only the verifier runs again | It keeps the High bugs of idea 1 for less |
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
5. Ideas 1 and 2 do not need that run. They wait only for the owner's go-ahead.

## Limits

- One run per model on Blind-41, and small numbers against Greptile and Cubic. The gains need repeating.
- The judges agree on direction and not on size: GPT-6.3 Astra rates far more findings High. It judged 35 of the 41.
- One judge is from the same family as the reviewer.
- The other tools reviewed live and may know the repository. Wachiman started cold.
- The models behind the other tools are mostly undisclosed, so this compares products and not models.
- Blind-41 has already scored several versions. Bugs read from it must not shape a prompt that is then scored on it.
- 12 of the 41 come from agent-orchestrator, a repository whose other pull requests were used to develop the engine.
- The stored runs carry two snapshot defects (a timestamp file and placeholder descriptions), described in the
  [report on the 51](../2026-12-oss-benchmark/report-heldout51-v2-beta4-2026-12-16.md). Their
  [fix](https://github.com/niway-dev/wachiman-benchmarks/pull/94) is still open. A run made with the fix needs a new baseline.
