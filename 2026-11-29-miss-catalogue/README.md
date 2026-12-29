# Miss catalogue: the real bugs Wachiman missed or caught unreliably

Date: 2026-11-29. Machine-readable rows: [`misses.tsv`](misses.tsv).

## One-minute block

- The catalogue holds **108 bugs**: kaipu-replay 11, kaipu-heldout 3, kaipu-field 18, kaipu-live-catalogue 15, t3code-escaped 17, t3code-replay 16, agent-orchestrator 28.
- By `miss_kind`: never 75, unreliable 16, model-dependent 2, noted-not-reported 7, mislabelled 7, unknown 1.
- By `defect_class`: fact-outside-hunks 14, interleaving-or-race 17, ordering-or-lifecycle 14, failure-path 10, crash-window 3, destructive-step-unverified 3, sibling-inconsistency 4, stale-or-cached-state 6, ui-state-vs-handler 3, external-api-rule 10, part-whole-invariant 9, missing-code 5, other 10.
- Medium or higher misses: 42 rows. The three classes that hold most of them are **failure-path (9)**, then **ordering-or-lifecycle (5)** and **fact-outside-hunks (5)**, tied. `other` also has 5, which means no specific class fits. Next is interleaving-or-race (4).
- "Medium or higher" means a severity cell that starts with Medium, High, or `serious` (t3code replay label, mapped by us). Rows with severity "not stated" are not counted, so the live-catalogue, held-out and t3code escaped rows add nothing here.
- Limits: most rows come from one to three runs, so a "never" means "not caught in the runs recorded", not "cannot catch". Each set was measured on a different engine version (v1.3.0 to v1.22.0) and a different model. The severities come from different judges and different scales. Do not add the sets up as one rate.

## Counts

By set and `miss_kind`:

| miss_kind | kaipu-replay | kaipu-heldout | kaipu-field | kaipu-live-catalogue | t3code-escaped | t3code-replay | agent-orchestrator | total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| never | 2 | 2 | 12 | 15 | 9 | 9 | 26 | 75 |
| unreliable | 7 | 1 | 2 | 0 | 1 | 4 | 1 | 16 |
| model-dependent | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| not-reached | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| noted-not-reported | 0 | 0 | 1 | 0 | 5 | 1 | 0 | 7 |
| mislabelled | 0 | 0 | 2 | 0 | 2 | 2 | 1 | 7 |
| unknown | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| total | 11 | 3 | 18 | 15 | 17 | 16 | 28 | 108 |

By `defect_class` and `miss_kind`:

| defect_class | never | unreliable | model-dependent | not-reached | noted-not-reported | mislabelled | unknown | total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| fact-outside-hunks | 11 | 1 | 0 | 0 | 1 | 1 | 0 | 14 |
| interleaving-or-race | 14 | 2 | 0 | 0 | 0 | 1 | 0 | 17 |
| ordering-or-lifecycle | 11 | 1 | 0 | 0 | 1 | 1 | 0 | 14 |
| failure-path | 5 | 2 | 1 | 0 | 1 | 1 | 0 | 10 |
| crash-window | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| destructive-step-unverified | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 3 |
| sibling-inconsistency | 3 | 0 | 1 | 0 | 0 | 0 | 0 | 4 |
| stale-or-cached-state | 4 | 2 | 0 | 0 | 0 | 0 | 0 | 6 |
| ui-state-vs-handler | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| external-api-rule | 8 | 0 | 0 | 0 | 1 | 1 | 0 | 10 |
| part-whole-invariant | 6 | 2 | 0 | 0 | 1 | 0 | 0 | 9 |
| missing-code | 3 | 1 | 0 | 0 | 1 | 0 | 0 | 5 |
| other | 2 | 5 | 0 | 0 | 0 | 2 | 1 | 10 |
| total | 75 | 16 | 2 | 0 | 7 | 7 | 1 | 108 |

`never` here means every recorded run missed it, with the run count in the `caught` column. It does not mean every version was tried.

## The ten that matter most

Ranked by the source's severity. High comes first. Ties among Medium are broken by `never` before other kinds, then by table order. t3code `serious` rows are not ranked here because the label is not the same scale.

1. **#463, camera cannot reopen mid-take, so the face is recorded in no file** (`463-E1`, High). The user loses the face track. Caught 1 of 3 on v1.22.0 Sonnet and 0 of 3 on v1.21.0; one v1.22.0 run only asked a hedged question. The source does not name the check that would expose it. Source: `results.md`, `dataset/labelled-runs.csv`.
2. **#463, a queued camera-on reopens the camera after a newer off** (`463-E6`, High). The camera records while the toggle shows off. v1.22.0 Sonnet caught it 2 of 3; the misses concluded "guarded by the request counter". No run described the missing `webcamOn` check. Source: `2026-11-26-v1.22.0-sonnet/prs/pr-463.md`.
3. **#463, the take's first relay feed is ignored** (`463-new-first-feed`, High). The face can end up in no file. 0 of 3 on v1.4.0 Sonnet, v1.4.0 Opus and v1.3.0 Opus. No v1.21 or v1.22 run exists for it. Source: `results.md`.
4. **#479, roll-forward deletes an unverified source** (`479-rollforward-delete`, High). Data loss in a recovery path. The live batch flagged the `rm(.kaipu/drag)` line above and moved on, so it wrote the hazard and posted nothing. A check that the source is verified before the delete would have exposed it. PR #88 found it 2 of 2; main found it 0 of 2. Source: `2026-11-02-field/README.md`, `2026-11-03-data-path-questions-ab/README.md`.
5. **#479, same-volume hard-link move in a cloud-synced folder** (`479-hardlink-synced`, High for synced users). No bot found it. The source does not name the check. Source: `2026-11-02-field/README.md#Real bugs no bot found`.
6. **#9148, New task page re-renders forever** (`9148-C2`, High). v1.4.0 and v1.17.0 caught it, v1.9.0 missed it in that run. The source gives no run counts beyond one run each. Source: `agent-orchestrator/README.md`.
7. **#482, `copyToAll` from an unreadable source** (`482-copyToAll`, Medium). The main process trusted a UI gate to protect a destructive step. Missed 0 of 2 on main and 0 of 2 on PR #88. Source: `2026-11-02-field/README.md`.
8. **#482, pending id adopted without rebinding the gate** (`482-pending-id-rebind`, Medium). Confirmed by trace only; the PR merged open. Missed 0 of 2 on main and on PR #88. Source: `2026-11-02-field/README.md`.
9. **#467, Export never re-lists the Library** (`467-E1`, Medium). The Library stays stale after an export. No run of any version found it (0 of 3 on v1.22.0, v1.21.0 and v1.3.0, 0 of 6 on v1.4.0 Opus). The source says it needs cross-file reasoning. Source: `2026-11-01/README.md`.
10. **#479, a title or tag edit made while a committed move waits is deleted** (`479-edit-during-move`, Medium). No bot found it. The source does not name the check. Source: `2026-11-02-field/README.md#Real bugs no bot found`.

## What it already catches

Only reliable catches are listed here. They are not in the tsv.

| Where | Bug | Result (from the source) |
| --- | --- | --- |
| #464 | Show in Finder and drag skip `markCopySeen` (Medium) | 3 of 3 on v1.22.0 Sonnet and v1.21.0 Sonnet. Earlier: 2 of 3 plus 1 partial on v1.4.0 Sonnet, 0 of 3 on v1.3.0 Opus |
| #466 | Back re-floats the ready card (Medium) | 3 of 3 on v1.22.0 Sonnet, 2 of 3 on v1.21.0 Sonnet, 3 of 3 on v1.4.0 Sonnet, 0 of 3 on v1.3.0 Opus |
| #467 | A video dropped on the Library navigates to file:// (Medium) | 3 of 3 on v1.4.0 Opus and Sonnet, 0 of 3 on v1.3.0 Opus. No v1.21 or v1.22 data |
| #255 | Policy cache turns Dock restore into a no-op | 3 of 3 on v1.4.0 Opus (held-out) |
| #402 | Shade window never recovers from a renderer crash (a second real bug on that PR) | 4 of 4 (held-out) |
| t3code #21046 | Local refresh writes a null remote | 2 of 2 on v1.14.0 Sonnet 5.5 |
| t3code #30579 | T2: two repositories with the same PR number | Caught reliably in `t3code/replays/RESULTS.md` |
| t3code #32830, #24079, #30556 | T1 of each (serious) | Caught in the replay runs; the sources give no per-run counts here |
| agent-orchestrator | 8 of 34 cases, plus 1 partial | v1.17.0 Sonnet, one run per PR; the other 25 and the partial are in the tsv. $5.06 for the batch |
| Martian | 54 of 66 High and Critical goldens (v1.22.0 Sonnet 5.5 high) | Earlier v1.9.0 Sonnet runs: 52, 52, 54 of 66. The report does not name the 12 not found, so none are in the tsv |

## How this was built

Sources read:

- Kaipu replays and field: `2026-11-01/README.md`, `results.md`, `dataset/known-bugs.csv`, `dataset/labelled-runs.csv`, `2026-11-26-v1.22.0-sonnet/` (README and `prs/`), `2026-11-26-v1.21.0-sonnet-baseline/README.md`, `2026-11-02-field/README.md`, `2026-11-03-data-path-questions-ab/README.md`, `2026-11-02-heldout/README.md`, `kaipu-record-bug-catalogue.md`.
- t3code: `t3code/README.md`, `t3code/cases.tsv`, `t3code/history.md`, `t3code/contract-order-experiment/README.md`, `t3code/judge-experiment/README.md`, `t3code/replays/RESULTS.md`, `t3code/replays/sonnet-vs-opus.md`, `t3code/replays/30579/experiments/README.md`.
- agent-orchestrator: `agent-orchestrator/README.md` (Gaps), `agent-orchestrator/cases.tsv`, `agent-orchestrator/replays/judging-2026-11-26/coderabbit-only-why.tsv`.
- Martian: `martian/history.md`, `martian/models.md`, `martian/runs/2026-11-26-v1.22.0-sonnet-5-5-high/README.md`.

What was not re-judged: nothing. Every verdict, severity, count and "needed" fact is the source's. The author of this catalogue did not read the reviewed code and did not decide whether any bug is real. Where a column is not in a source, the cell says "not stated" or carries an "(inferred: ...)" mark.

Choices that were not the source's own (marked `(inferred: ...)` in the `needed` cell, because the `miss_kind` and `defect_class` cells hold only the allowed values):

- `defect_class` was assigned by us for most kaipu replay and field rows. The agent-orchestrator class is the source's own six-way grouping. The t3code and catalogue classes are mapped from the source's text ("state machine" became ordering-or-lifecycle, "cross-file contract" became fact-outside-hunks or external-api-rule).
- `never` is used whenever every recorded run missed. For the field bugs it is judged on main and live runs. Results from the unreleased PR #88 are shown in `caught` but did not count as "caught". `478-deferred-upgrade`, `482-two-edits-interleave`, `482-capture-start-probe` and `479-journal-unlink` rest on that rule.
- t3code "partial" is mapped to `mislabelled` (right cause with a wrong or too narrow trigger). The same for the agent-orchestrator partial `ao-9076-C2`.
- `unknown` is used once: `476-focus-within-reflow`, where no review exists on that commit, so there is nothing to judge.
- Not in the tsv: t3code #7599 and #21315 (`valid=no`, the reviewed diff does not add the defect); the two extra #466 findings from v1.4.0 (press on the floating card, Windows black box), which are outside the 14; Martian misses (not named); `9055-r5-i01`, possibly the same defect as `ao-9055-C1` with a different severity (medium against low), so it is recorded here and not as a row.
- t3code #16926, #33511 and #29909 are weaker cases, closer to feature gaps, per the source.

Where sources disagree or counts differ:

1. t3code contract-order experiment README says one hit in 10 valid case runs. `t3code/README.md` says one hit in 8 (5 Sonnet, 3 Opus) and notes the experiment README's tables do not support 10.
2. t3code #30579: `t3code/replays/RESULTS.md` groups "T2/T6" as one defect. `t3code/cases.tsv` lists T2 on #30579 and T6 on #24079. Here T6 is counted with #24079 (a miss).
3. 463-E1 on v1.4.0 Opus: 1 of 3 in `results.md`, 1 of 6 in `dataset/labelled-runs.csv` (it includes the W16-18 rerun). The same split holds for 463-E6, 465-E3, 466-E1 and 467-E10.
4. The v1.22.0 borderline calls (463 E1 run R3, 466 E1 run R2) change the totals: 13/14/12 against a strict 13/13/11.
5. `2026-11-01/README.md` says #465 markCopySeen, #466 Back and #467 Export were missed by every replay of that set, while later Opus runs caught 465-E3 in 4 of 6 and 466-E3 in 6 of 6. These are different configurations, not a real conflict.
6. agent-orchestrator: our severity differs from CodeRabbit's label on four rows (`ao-9086-C3`, `ao-8714-C1`, `ao-8714-C3`, `ao-9076-C1` are Major there, low or medium here). `ao-9076-C3` is low in the Gaps table and medium in the equal-conditions judging.
7. agent-orchestrator: the equal-conditions pass counts 55 real CodeRabbit defects against 56 and 54 distinct in the three-version pass. The first batch counts 26 for v1.17.0 against 23 here (different judge, more duplicates merged).
8. The field README counts 4 Wachiman finds among the 14 real Medium+ bugs, and its one-minute block says "2 of 11" on the three shared PRs. Different denominators.
9. The two field bugs #449 window close and #483 queue are listed as live "Consider" catches, and the A/B run found #483 in 3 of 4 runs. They are `mislabelled` here because the live label was low.
