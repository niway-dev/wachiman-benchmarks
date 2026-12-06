# Leader v3 (per-site sweep): scoring summary

Definitions as in the hunter and architect experiments. Scored by reading; one scorer. Per-row labels in `scores-v3.tsv`.

| | v3 leader |
| --- | --- |
| hits, lenient | 3: #14892, #21046, #29838 |
| hits, strict | 3 (same; #14892 is a hit on cause, not on trigger: if a strict scorer wants the blank-CRLF trigger it is 2) |
| partial (cases) | 5: #17696, #29909, #17145, #16926 (borderline lenient), #33511 |
| golden-judged-safe | clear: #27951 (leader), #15631 (leader), #25239 (investigator-sonnet). Weak, touches the area only: #16926 (sonnet + leader), #17145 (leader), #33511 (leader), #9715 (opus, sonnet) |
| golden-overridden | none. The three overrides (#33511, #24760 x2) concern other mechanisms |
| escaped-case findings | 12: 3 hit, 6 partial-labelled, 3 other |
| alarms on escaped cases (other) | 3: likely-real 0, minor 2 (#29909 requeue race, #25239 Escape order), unclear 1 (#17696 pending follow-up), likely-wrong 0 |
| clean PRs (5), findings | 2: unclear 1 (#26743), minor 1 (#29825); likely-real 0, likely-wrong 0 |

Source of the hits: #14892 by the leader itself (a `breaks` site it reasoned through, not sent to an investigator); #21046 via investigator-sonnet; #29838 via investigator-opus (the leader's shape pointed at `UsageLimitRecoveryWorker.ts:76`).

Comparison: first reviewer alone 1/13 (#21046). Patrol + architect v1: 3/13 lenient, 2 strict per rep (#29838, #25239, #16926 or #17145). Hunter: 2/13. Leader v3: 3/13 both ways, overlap with architect only on #29838; it adds #14892 (which the architect called cannot_tell) and #21046 (first reviewer's own catch), and loses #25239 and #16926/#17145. New over the first reviewer: 2 (#14892, #29838).

Uncertain calls:
- #14892: the finding blames an unanchored `*` ignore rule at the repo root, not the blank CRLF line. The mechanism (check-ignore on "." returns empty, so `-u` replaces `-A`) is the golden's. The finding says it did not run git.
- #16926: finding is about a Stop that failed, so a still-running run is blocked at :3963 and :4820. Same gate, different premise; kept partial, not the lenient hit the architect got through other steer callers.
- #17145: both findings are about settleAfterRun, but neither names the refused-and-dropped settle. No secondary-branch hit.
- #9715, #33511 weak flags: the questions touched overflow or cache invalidation but not the golden's exact ordering/TTL, so not counted as clear golden-judged-safe.
- Alarm classes for #17696 and #26743 were not verified by running anything; #29909's was read in code only.
