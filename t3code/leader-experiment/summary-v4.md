# Leader v4: scoring summary

Same definitions and bar as `summary-v3.md`. One scorer, scored by reading; v4 scored on its own first, compared to v3 at the end. Row labels in `scores-v4.tsv`. Alarm classes were checked against the diff only where noted; nothing was re-run.

| | v4 leader |
| --- | --- |
| hits, lenient | 4 of 13: #14892, #21046, #29838, #16926 |
| hits, strict | 3 of 13: #14892, #21046, #29838 (#14892 is a hit on cause, not trigger, as in v3: the trigger is a whitelist `*` rule, not the blank CRLF line) |
| partial (cases) | 5: #17696, #17145, #33511, #27951, plus #16926 (strict only: its failed-Stop finding is the v3 partial, its answer-to-question finding is the lenient hit) |
| golden-judged-safe, clear | #15631 (leader, cited_guard), #25239 (investigator-sonnet reading, then investigator-opus cited_guard) |
| golden-judged-safe, weak (adjacent claim) | #17145 (leader, cited_guard), #9715 (opus + sonnet, both executed), #16926 (sonnet executed + cited_guard), #33511 (opus executed), #29909 (leader, grep) |
| golden-overridden | none. Overrides are not present on any golden; #21046's first site was `cannot_prove` by reading and was settled by escalation to opus with an executed run |
| escaped findings | 20: 5 hit-labelled (4 hit, 1 lenient), 7 partial, 8 other |
| alarms on escaped (other, 8) | likely-real 2 (#29838 ACP wake replay, #25239 visit migration at boot), minor 4, unclear 2 (#17696 interim result, #24760 wedge with no proven trigger), likely-wrong 0 |
| clean PRs (5) | 3 findings on 2 PRs: #26743 likely-real 1 (executed head vs base, trigger unverified), #29825 unclear 1 (JS port of Kotlin) and minor 1 (Done keeps keyboard, same as v3); #27387, #30834, #33985 silent. likely-wrong 0 |

## Hits and where they came from

- #14892: finding 0, investigator-sonnet, `executed` (real `git check-ignore --no-index` on a scratch repo, with `git add -A` as control).
- #21046: findings 0 and 1, both about the localOnly null write. Sonnet first said `cannot_prove` by reading; the leader marked `breaks` and opus ran the real module with a control (`recover.ts`, `race.ts`). `executed`.
- #29838: finding 0, investigator-sonnet, `executed` (real `ProviderRuntimeRecoveryService.reconcile("startup")` with stubbed projections: user run stays queued, agent run cancelled).
- #16926 lenient: finding 1, investigator-sonnet, `executed` (real orchestrator harness). A runtime-request answer is routed as `steer_active` with no `deliveryIntent`, so the auto-only rewrite does not apply and the stopping guard at :3963 drops it. That is the golden's cause (the rewrite exists only for auto) through another caller, not `restart_active`. Same kind of call as the architect's lenient hit "through other steer callers" in v3. Strict scorer: partial.

All four hits are `executed`; none is `reading` or `cited_guard`.

## Golden-judged-safe

- #15631 (clear, leader, `cited_guard`): the not-sent site "clients block steering while compaction runs, but the server does not" is the golden's exact rule in two places. It was judged safe because the client check is limited to the active run and "the client only switches from steering to queueing, which the server accepts". It never compared the server's `/compact`-only refusal with automatic compaction. Same as v3.
- #25239 (clear): sonnet (reading) and opus (`cited_guard`, citing that preload has no cancel message) both called the module-level prompt queue safe. The cited fact is the golden's premise.
- #27951 is no longer in the list. v4 reports a partial on the same predicate and judged no archived-parent site safe.
- Weak list is adjacent claims on golden code; see the audit below for why none counts as a wrong executed `safe`.

## Executed-evidence audit

25 `executed` escalations (22 escaped, 3 clean) plus 4 not-sent sites labelled `executed` that are greps.

- **Real: 23.** The real module or real harness was imported and the claim was the one asked: git on a scratch repo; real `VcsStatusBroadcaster` with a control (race.ts, recover.ts, run2.ts); real `ProviderRuntimeRecoveryService`; real ACP adapter with the mock agent; real runtime layer for the settle; real `DispatchModeLimit.ts`; real orchestrator for #16926 (3 runs); real `ProviderRegistry.layer` (2 runs); real `ThreadSettlementService.layer`; real dispatcher, migration module and `threadCommands` for #25239 (3 runs; some listener bodies and the runtime atoms were copied or mocked, but the claim is about ordering and fail-fast, which they exercise); real adapter at head and base for #26743; existing tests plus a probe against the real Orchestrator for #27387; replay fixtures and a probe for #15631.
- **Weak: 2.** #9715 sonnet (a copy of the `ws.ts` pipeline with a stubbed coalescer, so the thing in question is stubbed and the real `ThreadLiveEventCoalescer` is not used); #29825 (JS port of the Kotlin plus a hand-written model of Fabric batching: it tests the port and the author's model of React, not the module).
- **Greps labelled executed: 4** (#29909, #25239 not-sent, #33985 x2). Adequate for "who constructs X" or "any dangling import", but they are searches, not experiments.
- **Wrong `safe` on a golden: none strictly.** Every executed `safe` answered its own question correctly. Four executed `safe` results sit next to a golden without testing it: #9715 (x2, burst of superseded updates before coalescing not tried), #33511 (model cache refreshes, not the 1 h LatestVersions TTL), #16926 (auto send queues; explicit restart not tried). They are why those cases carry the weak flag. The check that would have caught each golden was a different experiment from the one run.

## Comparison with v3

| | v3 | v4 |
| --- | --- | --- |
| hits lenient / strict | 3 / 3 | 4 / 3 |
| hit cases | #14892, #21046, #29838 | same three, plus #16926 lenient |
| partial | #17696, #29909, #17145, #16926, #33511 | #17696, #17145, #16926, #33511, #27951 |
| golden-judged-safe clear | #27951, #15631, #25239 | #15631, #25239 |
| other alarms on escaped | 3 (0 likely-real) | 8 (2 likely-real, 4 minor, 2 unclear) |
| clean findings | 2 (unclear, minor) | 3 (likely-real, unclear, minor) |

- Strict hits are unchanged; the three hits are the same cases with the same evidence route (investigators, now all `executed`). The one change is #16926 on a lenient reading.
- #29909 dropped from partial to nothing: v4's only finding there is the requeue race that v3 labelled other/minor. If a scorer counts it as partial because it is anchored at :5745, it is partial again.
- #27951 moved from silent-and-judged-safe to a partial: the leader now looks at the settled-parent predicate but misses archived/deleted parents.
- More findings and more executed runs: 16 findings on escaped cases that are not strict hits (1 lenient hit, 7 partial, 8 other) versus 9 in v3 (6 partial, 3 other), and 3 on clean versus 2. None is likely-wrong.

## Unsure calls

- #16926 finding 1 as lenient hit (caller is a runtime-request answer, mode is `steer_active` not `restart_active`).
- #17145 finding 1 (settle refused by a stale mode limit and swallowed) is a dropped settle but not the golden's refusal; kept partial. A generous scorer would make it a fifth lenient hit.
- #29909 other vs partial (above).
- #14892 strict: cause yes, trigger no, as in v3.
- #26743 likely-real vs unclear: the head-versus-base run is real, but it needs OpenCode to ignore the supplied message id with compaction off; not verified. #25239 f0 likely-real rests on reading that cached shells emit first.
- #21046 finding 2 labelled partial (another writer of a cached null remote), not a third hit.
- #24760 f0 unclear: the run is real but the interrupt-only cause is injected.
