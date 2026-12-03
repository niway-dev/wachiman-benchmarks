# Benchmark 2026-12-03: Wachiman v1.23.0 `detective` against `patrol` on six escaped t3code bugs

- **Question:** does v1.23.0's new `detective` review mode (patrol plus three "K9 units":
  `between`, `outside`, `twice`, defined in
  [`src/lenses.ts` at v1.23.0](https://github.com/niway-dev/wachiman/blob/v1.23.0/src/lenses.ts))
  catch more real escaped defects than `patrol`, the default, on cases the K9 units were not
  designed on?
- **Answer:** in the blind scoring, detective caught **2 of 6** cases and patrol **0 of 6**. Under the
  pre-registered rule below that is **"worth measuring further"**. The margin is thin: it rests on one
  case where the patrol finding came close (see [the ssh case](#the-margin-rests-on-one-judgment)). If
  that finding counted, the difference would be 1, which is "inconclusive".
- **Cost and time:** detective cost 2.6 times as much as patrol ($5.87 against $2.30 for the six
  cases, about $0.98 against $0.38 a review, API-price estimate). It adds no time: the three K9 units
  run in parallel with the patrol call (see [time](#time-per-run)).
- **What it means for a user:** nothing changes for a normal user. Patrol stays the default and is
  unchanged; detective is opt-in. Detective is an initial improvement, not yet everything we want
  from the reviewer: a promising step, measured on six cases with one run each.
- **Design approved before the runs:** set, arms, one run per arm, blind scoring and the decision
  rule were fixed by the owner before any run; nothing below changed them.

## Hypothesis and decision rule

Detective's K9 units each ask one question patrol does not ask by name: what happens between two
steps, what if an outside answer is valid but unexpected, what if the same thing happens twice. The
hypothesis: on escaped bugs of those three shapes, detective states the cause more often than patrol.

Decision rule, as pre-registered: *with 6 cases and one run, only a large effect is visible.
Detective catching at least 2 more cases than patrol means "worth measuring further"; a difference of
0 or 1 is "inconclusive", not "no effect".*

## Setup

- **Set:** 6 cases of the `escaped` set in [`t3code/cases.tsv`](../t3code/cases.tsv), all
  `valid=yes`, two per K9 unit (the unit whose shape the bug has):

  | K9 unit | Case | Introducing PR |
  | --- | --- | --- |
  | between | `git-timeout-no-force-kill-permit-leak` | [#22107](https://github.com/pingdotgg/t3code/pull/22107) |
  | between | `live-buffer-charged-before-coalescing-9715` | [#9715](https://github.com/pingdotgg/t3code/pull/9715) |
  | outside | `checkpoint-ignore-probe-drops-untracked-14892` | [#14892](https://github.com/pingdotgg/t3code/pull/14892) |
  | outside | `ssh-stale-pid-wrong-process` (control: before this, only experimental prompt arms had caught it) | [#19432](https://github.com/pingdotgg/t3code/pull/19432) |
  | twice | `detach-session-strands-pending-approval` | [#19355](https://github.com/pingdotgg/t3code/pull/19355) |
  | twice | `usage-resume-agent-cancelled-on-restart-29838` | [#29838](https://github.com/pingdotgg/t3code/pull/29838) |

- **Engine:** wachiman tag `v1.23.0`
  ([`888c479`](https://github.com/niway-dev/wachiman/commit/888c479e23e87ac44a05650f047640ad7cf7e348)),
  a clean temporary worktree, no local change. Every run reports `engine.version: 1.23.0`.
- **Reviewer:** product defaults, recorded in every run file: `claude-sonnet-5-5`, effort `high`,
  through Claude Code 2.1.335. Verifier off (default).
- **Credential:** the owner's Claude subscription (`--profile isolated:personal`).
  `ANTHROPIC_API_KEY` was not exported and is also removed by `env -u` in each command. Costs are
  API-price estimates (`execution.costUsdEstimate`), not a bill.
- **Commands:** [`t3code/scripts/run-set.sh`](../t3code/scripts/run-set.sh) once per case and arm,
  through [`scripts/drive.sh`](scripts/drive.sh), which runs the two arms back to back per case,
  one run at a time, and stops on a case failing twice or an estimate above $20. Per run:

  ```sh
  CASE_IDS=<case> WACHIMAN_DIR=<v1.23.0 worktree> t3code/scripts/run-set.sh /tmp/t3code-fork escaped \
    2026-12-03-detective-vs-patrol/runs/<mode> -- --mode <mode>
  # which runs:
  env -u ANTHROPIC_API_KEY WACHIMAN_DIR=... wachiman local --repo-dir /tmp/t3code-fork --commit <sha> \
    --profile isolated:personal --format json --output <out>/<case>.json --mode <mode>
  ```

  `CASE_IDS` is a filter added to `run-set.sh` in this change; without it the script runs the whole set as before.
- **Proof the mode took effect:** the JSON is result format v1, which does not record the mode.
  Every patrol run made 1 model call and every detective run made 4 (patrol plus three K9 units),
  per `execution.calls`.
- **Failures:** none. All 12 runs ended `stop: complete` on the first attempt, with full coverage.

## Scoring

Blind, per [`scoring/BRIEF.md`](scoring/BRIEF.md). [`scripts/blind.py`](scripts/blind.py) put every
finding of both arms for a case into one list, removed the arm, shuffled it with a fixed seed and
renamed the cases C1 to C6 ([`scoring/packages/`](scoring/packages/)). A separate worker (Claude
Sonnet 5.5, effort high, no access to the run files or the key) judged each of the 30 findings
against `golden_cause` and `golden_location`: caught (same cause), partial (right place, different or
narrower cause) or no. Its verdicts are in [`scoring/verdicts.tsv`](scoring/verdicts.tsv) unchanged;
the arm of each finding was looked up in [`scoring/key.json`](scoring/key.json) only after.

A case counts as caught for an arm when at least one of that arm's findings is caught. "Noted, not
reported" (the cause in the run's `contracts` but not in a finding) was not scored in this run.

## Results

| Case | K9 unit | Patrol | Detective |
| --- | --- | --- | --- |
| `git-timeout-no-force-kill-permit-leak` | between | missed | missed |
| `live-buffer-charged-before-coalescing-9715` | between | missed | **partial** (raw event charged before it is shrunk, framed as one oversized event, not a burst of superseded updates) |
| `checkpoint-ignore-probe-drops-untracked-14892` | outside | missed | **partial** (an ignored workspace makes capture drop untracked files, but not the probe's false "ignored") |
| `ssh-stale-pid-wrong-process` | outside | **partial** | **caught** (a recycled PID in the leftover pid file makes every reconnect wait and fail; suggests checking the PID's command line) |
| `detach-session-strands-pending-approval` | twice | missed | missed |
| `usage-resume-agent-cancelled-on-restart-29838` | twice | missed | **caught** (the `createdBy: "agent"` resume is cancelled by startup recovery, and the deterministic command id means it is not re-sent) |
| **Caught** | | **0 of 6** | **2 of 6** |
| Partial | | 1 | 2 |

| Per arm, 6 runs | Patrol | Detective |
| --- | --- | --- |
| Estimated cost | $2.30 ($0.30 to $0.51 a run) | $5.87 ($0.80 to $1.29 a run) |
| Time per run, script wall-clock, mean (min to max) | 149 s (120 s to 220 s) | 130 s (101 s to 154 s) |
| Time per run, engine `durationMs`, mean (min to max) | 137 s (106 s to 211 s) | 118 s (87 s to 140 s) |
| Model calls / turns | 6 / 118 | 24 / 313 |
| Output tokens | 90,840 | 195,587 |
| Findings | 14 | 16 |
| Findings that match no golden (noise, not judged further) | 13 | 11 |

The "noise" row counts findings judged `no` against the case's one known defect. Some of them may be
real other bugs; they were not judged as such.

### Time per run

Two measures, both per run: script wall-clock ([`runs/wallclock.tsv`](runs/wallclock.tsv), the
driver's clock around the whole `wachiman local` command) and engine time (`execution.durationMs`
in each run file, the review alone).

| Case | Patrol script | Detective script | Patrol engine | Detective engine |
| --- | --- | --- | --- | --- |
| `checkpoint-ignore-probe-drops-untracked-14892` | 125 s | 111 s | 112 s | 99 s |
| `detach-session-strands-pending-approval` | 172 s | 132 s | 160 s | 119 s |
| `git-timeout-no-force-kill-permit-leak` | 120 s | 135 s | 106 s | 123 s |
| `live-buffer-charged-before-coalescing-9715` | 220 s | 148 s | 211 s | 140 s |
| `ssh-stale-pid-wrong-process` | 123 s | 101 s | 111 s | 87 s |
| `usage-resume-agent-cancelled-on-restart-29838` | 136 s | 154 s | 121 s | 139 s |
| **Mean** | **149 s** | **130 s** | **137 s** | **118 s** |

Running the K9 units in parallel explains why detective adds no time. It does not make detective
faster: the lower mean is run-to-run variance. Detective was faster on 4 of 6 cases and slower on 2.
Without patrol's 211 s outlier on live-buffer, the engine means are 122 s against 113 s.

### Every finding

All 30 findings, with arm, verdict, severity, location, title and the scorer's reason, are in
[`findings.md`](findings.md). **`no` there means "not this case's known defect", not "false"**: each
case was scored against one golden only, so a `no` finding may be a real bug, a minor point or
wrong, and this run did not judge which. The six findings that were not `no`:

| Finding | Case | Arm | Verdict | Location | Title |
| --- | --- | --- | --- | --- | --- |
| C1-F05 | checkpoint-ignore-probe | detective | partial | `apps/server/src/vcs/GitVcsDriver.ts:1038` | Workspace ignored after an earlier checkpoint: does the turn diff report untracked files as deleted? |
| C4-F02 | live-buffer | detective | partial | `apps/server/src/orchestration/LiveStreamBudget.ts:87` | A single event larger than the byte budget kills the subscription even for a fast client |
| C5-F01 | ssh-stale-pid | patrol | partial | `packages/ssh/src/tunnel.ts:720` | A running but permanently unready managed server now blocks every reconnect |
| C5-F02 | ssh-stale-pid | detective | caught | `packages/ssh/src/tunnel.ts:720` | A recycled PID in the leftover pid file now makes the launch fail on every retry |
| C5-F03 | ssh-stale-pid | detective | partial | `packages/ssh/src/tunnel.ts:780` | Stop script still counts a zombie server as running, so it disagrees with the new launch check |
| C6-F03 | usage-resume | detective | caught | `apps/server/src/orchestration-v2/UsageLimitRecoveryWorker.ts:76` | Auto-resume run that the server restarts before its first provider turn is now cancelled instead of held |

The other 24 findings were judged `no`; they are listed in [`findings.md`](findings.md).

### The margin rests on one judgment

After unblinding, the two caught findings were read against the golden by the report author. Both
hold: each names the golden's mechanism, not just its file.

The patrol finding on the ssh case (C5-F01) is the borderline one. Its main subject is a server that
is alive but never ready, so every reconnect waits 60 s and fails. Within that text it also says the
PID "was recycled by an unrelated process", and that the stop script "`kill`s whatever process holds
the PID". Those are the golden's two consequences. The blind scorer called it partial because the
recycled PID is a side remark, not the cause the finding argues. The detective finding (C5-F02) makes
the recycled PID its whole argument. The pre-registered score stands (patrol partial). A reader who
counts C5-F01 as caught gets patrol 1, detective 2, a difference of 1: inconclusive.

## Conclusion

**Worth measuring further, by the pre-registered rule, with a margin of exactly the threshold.**
For a normal user nothing changes: patrol stays the default and is unchanged. Detective is an
initial improvement, not yet everything we want, and a promising step.

Detective stated the cause of two escaped bugs that patrol did not, one of them the `twice`-shaped
usage-resume bug, which both earlier product-default runs missed (v1.14.0, the
[judge experiment](../t3code/judge-experiment/README.md) baselines); only that experiment's second
"hazard judge" pass had caught it. It also came closer on two more
(partial on one `between` and one `outside` case, where patrol missed). Neither arm found the
git force-kill bug or the detach-session bug.

This does not show that detective is better. It shows the effect is large enough on this sample to
justify a bigger measurement: more cases the K9 units were not designed on, and repeated runs per
arm, since one run per case has no variance estimate (on t3code #30579, three identical runs found
2, 3 and 3 of 6 defects).

## Limits

- **Six cases, one run each.** A single case flipping changes the verdict; the ssh case is close to
  flipping (above).
- **Cases were assigned to K9 units by their shape.** The set was chosen to give each unit a fair
  chance, so it overstates how often production bugs have these shapes.
- **One blind judge.** No second scorer and no agreement figure.
- **The K9 units were not designed on these cases, but they were designed by people who had seen
  this unit's earlier misses.** Whether that leaks into these cases was not checked.
- **Cost is an estimate** at API prices on a subscription login, not money spent. Wall-clock time
  was on a shared Mac, one run at a time.
- **Noise is counted, not judged.** Findings that match no golden may be real bugs or false
  positives; this run does not say which.
- **"Noted, not reported" was not scored.**
- **No equal-cost control.** Detective spends about $0.60 more per review than patrol. This run
  does not show whether the K9 questions beat spending the same money on more patrol attempts
  (patrol two or three times, findings merged), which, given the run-to-run variance above, might
  catch some of the same cases.

## Files

| Path | What |
| --- | --- |
| [`runs/patrol/`](runs/patrol/), [`runs/detective/`](runs/detective/) | One `wachiman local` JSON per case and arm |
| [`runs/wallclock.tsv`](runs/wallclock.tsv) | Wall-clock seconds per run, as measured by the driver |
| [`scoring/BRIEF.md`](scoring/BRIEF.md), [`scoring/packages/`](scoring/packages/) | What the blind scorer saw |
| [`findings.md`](findings.md) | Every finding with its verdict, after unblinding |
| [`scoring/verdicts.tsv`](scoring/verdicts.tsv) | The scorer's verdicts, unchanged |
| [`scoring/key.json`](scoring/key.json) | Finding id to case and arm, read only after scoring |
| [`scripts/drive.sh`](scripts/drive.sh), [`scripts/blind.py`](scripts/blind.py), [`scripts/findings_table.py`](scripts/findings_table.py) | The run driver, the blinding script and the generator of `findings.md` |
