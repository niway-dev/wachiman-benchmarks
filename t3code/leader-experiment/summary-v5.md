# Leader v5: scoring summary

Same definitions and bar as `summary-v4.md` (one scorer, scored by reading; alarm classes judged from the finding text and its evidence, nothing re-run). Row labels in `scores-v5.tsv`. The run was cut: #14892 (empty output file, UnicodeEncodeError in `failures.log`), #24760, #25239, #16926, #33511 are absent. Comparison with v4 is on the 8 escaped cases present plus the 5 clean PRs.

| | v4 on the same 8 | v5 |
| --- | --- | --- |
| hits, lenient | 2 of 8: #21046, #29838 | 2 of 8: #21046, #29838 |
| hits, strict | 2 | 2 |
| partial (cases) | 3: #17696, #17145, #27951 | 4: #17696, #17145, #27951, #9715 |
| golden-judged-safe, clear | #15631 | #15631 |
| golden-judged-safe, weak | #17145, #9715, #29909 | #27951, #17145, #9715, #29909, #17696 |
| escaped findings | 11 | 16: 3 hit-labelled, 4 partial, 9 other |
| alarms on escaped (other) | 5: likely-real 1 (#29838 ACP), minor 3, unclear 1 (#17696 interim) | 9: likely-real 4, minor 5, unclear 0, likely-wrong 0 |
| clean PRs (5) | 3 findings on 2 PRs: likely-real 1, unclear 1, minor 1 | 5 findings on 4 PRs: likely-real 1, minor 4, unclear 0, likely-wrong 0; #33985 silent |

## Hits

- #21046: findings 0 and 1 (localOnly null remote write, and the same write through a pre-lock snapshot). Executed on the real module with a control by investigator-opus; sonnet had said `breaks` by reading only. Same as v4.
- #29838: finding 0 (createdBy agent vs the recovery `user` filter, never re-sent). Evidence kind is `reading` (opus, cited lines), not executed as in v4. The cause and consequence match the golden exactly.

## Partials

- #27951 f0: same settled-parent predicate; gap is ancestor chain (grandchild of a settled root), not archived or deleted parents. Executed.
- #17696 f0: follow-up run gets no `delegatedTaskId` or `taskId` because the original result is not yet published; golden is the self-queued run with no restart id. Same symptom and function, other premise.
- #17145 f1: deferred settle overrides a user pin or unsettle; golden is the settle refused by a new run. Same as v3 and v4.
- #9715 f0 (new): `budget.retain(input.event)` at the golden line charges raw size before projection, so one 9 MiB event overflows. Golden is the burst of superseded updates charged before coalescing. Same line, same "charge before reduction" family, other reduction.

## Golden-judged-safe

- #15631, clear: sonnet, `mutation`, validation valid, at `use-thread-composer-state.ts:337` (golden site `:340`). It judged auto-compaction making `isCompacting` true as designed, never comparing the server's `/compact`-only refusal. `ChatView.tsx:2526` was `cannot_prove` by reading.
- Weak (adjacent claim, the golden itself untested): #27951 (opus `mutation`, validation invalid, tested settled-only exactness), #9715 (opus normal-operation match, validation invalid; sonnet and opus overflow and ack paths, all invalid), #29909 (sonnet, valid, other kinds still queue: the converse of the golden), #17145 (sonnet, valid, duplicate settles), #17696 (sonnet, valid, finalize loop; golden site `:4567` is in `sites_over_budget`, unexamined).
- Golden-overridden: none. #21046 and #29838 have no safe call on a golden site.

## Harness validation

`safe_unproven` / `safe_total`: #27951 1/1, #26743 3/3, #27387 1/3, #29825 0/2, #30834 1/3, #33985 1/1, #15631 1/2, #17696 3/4, #29909 2/6, #9715 5/5, #21046 5/6, #17145 0/2, #29838 2/2. Most `safe` verdicts that carry a `.probe` mutation fail validation because the pass excerpt does not show a pass or the probe dir was gone at the end of the call; only #29825 and #17145 had all safe verdicts valid. This is a harness-contract weakness, not a wrong verdict.

## Alarms

Escaped (other, 9): likely-real 4 (#17696 held follow-up task pending forever, #29909 steered question lost on steer failure, #17145 union outputSchema breaking `tools/list` with a revert control, #29838 ACP wake replay), minor 5 (#27951 narrow race, #15631 stuck compaction row, #17696 edge status display, #29909 answered-question turn, #21046 corrupted HEAD). None likely-wrong.

Clean (5): #26743 f0 likely-real (real adapter, head vs old behaviour, needs injected abort failure), #26743 f1 minor, #27387 minor (narrow window the PR narrows but does not close, executed), #29825 minor (reading of RN source), #30834 minor (span status Success on tool failure, executed, trace only). v4's unclear #29825 echo-deque finding did not recur.

## Versus v4

Hits are unchanged on the shared cases. One new partial (#9715), more golden-adjacent safe calls, more findings (16 vs 11 on the same 8), and no unclear alarms. v5 is cheaper per hit only if the five absent cases are ignored; nothing here shows a new hit.

## Unsure calls

- #9715 f0 partial vs lenient hit (same line and family, different reduction).
- #29838 hit rests on `reading` evidence only.
- #17696 f0 partial vs other (same symptom, other premise).
- #26743 f0 likely-real vs unclear (injected abort failure); #27387 minor vs likely-real (executed gap, but narrow and pre-existing in part).
- #29909 f0 likely-real: executed, but the case golden (command notices) is not touched.
- #15631 clear vs weak: the validated question was the client premise only.
