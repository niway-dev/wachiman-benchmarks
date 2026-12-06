# Leader v4 on agent-orchestrator: scoring summary

Scored by one scorer, by reading outputs against `ao-key.json` and the code at each head. Definitions as in the agent-orchestrator README: found = same cause; partial = right cause, wrong trigger or site; a same-file finding on another cause is missed (near misses noted in `scores-v4-ao.tsv`). Row labels are in that file. Nothing was re-run.

## Totals

| | v4 leader | baseline |
| --- | --- | --- |
| Block A (33 CodeRabbit rows Wachiman missed before) | **10 found, 1 partial, 22 missed** | patrol 0 of 33 (these are its misses) |
| Block A mediums (4) | 2 found (ao-9086-C3, ao-8714-C1), 1 partial (ao-8764-C3), 1 missed (ao-8714-C3, judged safe) | 0 of 4 |
| Block B (8 important) | **5 of 8** found | patrol 2 / 3 / 2 across runs (7 of 24 over 3 runs), priority patrol 2 / 3 / 3, detective 5 (one run), Pullfrog 2 (no per-row data found) |

Block A found rows: 9086-C1, C3, C4; 9076-C2, C3; 8832-C1; 8714-C1; 9055-C2; 8764-C1, C4. Per PR: 9086 3/4, 9076 2/3, 8764 2/5 (+1 partial), 8832 1/2, 8714 1/5, 9055 1/4, and 0 for 8720 (0/3), 9095 (0/3, no findings at all), 9036 (0/4).

Block B found: 9265-i01, 9265-i02, 9298-i02, 9309-i01, 9309-i02. Missed: both 9194 rows (journal deleted/kept around a starting chat; findings F0 and F2 are same-family near misses) and 9309-i03 (double-backtick). Row by row against the patrol table in `wachiman/docs/research/2026-12-02-priority-order-in-patrol.md`: the two rows every patrol run caught (9298-i02, 9309-i01) were found; the leader also found 9265-i01 (patrol never, one "partly"), 9265-i02 (patrol once in three) and 9309-i02 (patrol "partly" in 3 of 6, "yes" in 2). Detective's 5 are not broken down per row. Same 8-row, single-run caveat applies: patrol itself varied 2 to 3.

## Did executed evidence produce the found rows?

Mostly. 12 of the 15 found rows (7 of 10 in block A, 5 of 5 in block B) have an `executed` escalation on the finding (real module or test run by an investigator). The other three have none recorded: 9086-C3 (the body says a temporary test reproduced it, but there is no escalation row), 8764-C1 and 8764-C4 (leader reading). Sonnet investigators did nearly all the executed runs; opus for 9086-C4, 9076-C3, 9265-i01.

## Golden-judged-safe

- **ao-8714-C3 (medium): yes, clear.** Not-sent site `ArtifactActionsMenu.tsx:253` was judged `safe` with `cited_guard`, by comparing it with the sibling hook at `useSessionWorkspaceFiles.ts:361-363`. The golden's claim is that for a remote (non-cloud) session `artifactContentUrl` rewrites through the local daemon base, which the sibling shares, so the cited guard does not answer it.
- ao-9095-C1..C3: weak. Site "scan ordering, precedence and Codex .system root" judged safe by running the existing `ScanSkills` tests (`executed`), which do not probe the golden cases. The leader reported no findings on 9095.
- No other golden site was in a not-sent list.

## Other findings (19, outside the golden rows)

34 findings in total, 15 matched a row. Of the other 19: **likely-real 10**, minor 6, unclear 3, likely-wrong 0. Likely-real: 8720 F0 (5 s cap fails first spawn), 8764 F2, 9055 F0 and F1, 9076 F0, 9194 F0 and F1, 9265 F2 and F3, 9309 F1 (the PR rolls back bug-triage skill content; confirmed in the diff). Unclear: 8832 F1 and F3, 9298 F0 (reading only). Most likely-real calls lean on the investigator's executed run; I read the code only for 8764 F2 and 9309 F1.

## Unsure calls

- ao-8764-C3 partial: F0 sees the `config === null` wait but argues the restore fires late; the golden says it never fires. Could be missed.
- ao-8764-C4 and ao-9086-C3 found with no recorded executed evidence.
- ao-9055-C2 evidence: the Remove button has no escalation of its own; it shares E1 with the Enter finding.
- 9194 rows scored missed although F0 and F2 sit on the same journal logic.
- Block B per-row baselines for detective and Pullfrog were not found; only patrol and priority patrol are per row.
