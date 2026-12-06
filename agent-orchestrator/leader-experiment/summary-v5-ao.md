# Leader v5 on agent-orchestrator: scoring summary

Scored by one scorer, by reading outputs against `ao-key.json`, with the same bar as `summary-v4-ao.md` (found = same cause; partial = right cause, wrong trigger or site; a same-file finding on another cause is missed, near misses noted in `scores-v5-ao.tsv`). I did not re-run anything, and the probe checkouts have no backend tree, so code at head was not re-read; calls rest on the finding text, the escalation evidence and the PR text. v4 columns in the TSV are copied from `scores-v4-ao.tsv`.

## Totals

| | v5 leader | v4 leader |
| --- | --- | --- |
| Block A (33 rows) | **21 found, 0 partial, 12 missed** | 10 found, 1 partial, 22 missed |
| Block A mediums (4) | 3 found (9086-C3, 8714-C1, 8764-C3), 1 missed (8714-C3, judged safe) | 2 found, 1 partial, 1 missed |
| Block B (8) | **5 of 8** (same five rows) | 5 of 8 |
| Other findings | 30 (55 findings in all, 25 matched a row): **17 likely-real, 13 minor, 0 unclear, 0 likely-wrong** | 19: 10 likely-real, 6 minor, 3 unclear, 0 likely-wrong |

Per PR in block A: 9086 4/4, 8764 4/5, 8720 2/3, 9076 2/3, 8832 2/2, 9095 2/3, 9036 2/4, 9055 2/4, 8714 1/5. Block B: 9265 2/2, 9298 1/1, 9309 2/3, 9194 0/2.

## Row by row against v4

- **Gained (12):** 9086-C2, 8720-C2, 8720-C3, 9076-C1, 8832-C2, 9095-C2, 9095-C3, 9036-C2, 9036-C4, 9055-C3, 8764-C2, and 8764-C3 (partial to found).
- **Lost (1):** 9076-C3 (boot noticed while `replacingHub` is true). An escalation asked exactly that and returned `cannot_prove` on reading, so it was never reported.
- Block B: no change. Found: 9265-i01, 9265-i02, 9298-i02, 9309-i01, 9309-i02. Missed: both 9194 rows and 9309-i03. 9194 F0 and F1 are the same two other findings as v4, still near misses.
- Still missed in block A (12): 8720-C1, 9076-C3, 9095-C1, 9036-C1, 9036-C3, 8714-C2, C3, C4, C5, 9055-C1, 9055-C4, 8764-C5.

## Did executed evidence produce the found rows?

Often, but the bookkeeping is looser than v4's. On 9086 the only escalation backs the extra finding F4; the four golden findings there (and 8720-C2, 8764-C1 and C2) cite the leader's own probe in the body with no escalation row naming them. 8720-C3 has no executed evidence at all, and 9265-i01 has a `reading` escalation although the body cites a probe. Executed escalation rows (investigators sonnet, opus, haiku) back the rest; opus backed 9076-C2, 8764-C3 and C4, 9265-i02. I did not count rows precisely.

## Golden-judged-safe

- **ao-8714-C3 (medium): yes.** `ArtifactActionsMenu.tsx:253` was judged `safe` with `mutation` evidence (replace the cloud branch with `undefined`, 1 of 6 tests fails). The harness marked that escalation `valid: true`. The verdict is wrong for the golden's reason: the test compares Add-to-issue with Copy, and both read through the same `artifactContentUrl`, so a remote host fails both identically. The matching ledger claim (H11) names "remote-host" but was sent and resolved this way.
- Not golden: 8720-C3's site `resolver.go:219` carries a `safe` mutation verdict, but on a different claim (switch to a missing ref) and the row was found by another finding. 9055-C1's site `ChatComposer.tsx:2445` has a haiku `safe` mutation on visible controls versus the `acceptsFiles` gate, not the limit accounting claim.
- v4's weak 9095 `executed` safe (existing tests) is gone: v5 raised two of those rows and has no safe claim on the third.
- Harness validation of safe claims overall: the ledger `proven_safe` claims were mostly invalid (for example 9086: 0 of 15 valid, because the probe test files no longer existed or pass excerpts did not show a pass); escalation `safe` verdicts were mostly valid (8714: 4 of 5).

## Ledger claim versus golden claim (even if not found)

29 of 41 rows had a hunk claim that states the golden's defect: 23 of 33 in block A and 6 of 8 in block B. Of these, 4 were not found: 9076-C3 (claim `sent`, escalation `cannot_prove`), 9036-C3 (`sent`, no escalation of its own), 8714-C3 (`sent`, resolved `safe`), 9194-i02 (`sent`, no finding). The other 11 non-found rows (9 in block A, 2 in block B) had no matching claim: 8720-C1, 9095-C1, 9036-C1, 8714-C2, C4, C5, 9055-C1, C4, 8764-C5 and 9194-i01, 9309-i03. 8832-C1 is counted as no match (its claim covers plain rm, not the above-cap trigger) although the row is found. Reading: the ledger now names most golden claims; what is lost is resolution (sent, then not proven or judged safe with a weak test).

## Other findings (30 outside the golden rows)

Likely-real 17: 9086 F4; 8720 F0; 9076 F0; 8832 F0, F2, F3; 9036 F0 (two tests fail on the unmodified head); 9055 F1, F4; 8764 F2; 9194 F0, F1, F2; 9265 F1, F3; 9298 F0; 9309 F1. Minor 13: 9076 F3; 8832 F5, F6; 9095 F0; 9036 F2, F3; 9055 F0, F2, F5; 8764 F3; 9194 F3; 9298 F2; 9309 F2. The v4 unclear calls moved up because v5 now backs them with an executed probe (8832 F3) or an installed-bundle reading (9298 F0), not because I checked the code.

## Unsure calls

- 8832-C1 found: F1's main subject is plain `rm` files in `git ls-files -c`; the golden trigger (above the cap, deleted changed paths merged unfiltered) is step 4 of the body, and F1's probe covers plain rm. Could be partial (then A would be 20 found + 1 partial).
- 8764-C3 found (was partial): the title says the restore "never runs for unpaired/cloud users", but the argument then centres on a late replace.
- 9095-C3 found: the finding is at `skill_scan.go:244` and speaks of skills generally; I read it as covering the plugin path of the golden (line 246).
- 9194-i01 missed although F0 and F1 touch the same journal and `starting` stage.
- 8720-C3 found from a reading-only finding with no escalation.
- 9265-i01 found via F2 (Forget), with `reading` escalation evidence.
- Likely-real calls 8832 F0, 9194 F2, 9298 F0 rest on the finding text, not on my own read of the code.
