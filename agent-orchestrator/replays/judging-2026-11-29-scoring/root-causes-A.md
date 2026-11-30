# Why Wachiman v1.17.0 missed 18 CodeRabbit defects on agent-orchestrator (set A)

Scope: 18 cases (the 7 medium-severity ones plus every case whose decisive fact is outside the changed hunk).
The 10 held-out cases were not opened. Nothing was run (no model, no `wachiman` review), no repository was edited.

## How to read the evidence labels

- VERIFIED: checked in code at a file:line, or reproduced offline. I rebuilt the evidence step (`planEvidence` plus `collectEvidence`) for the events in this set. The output matched the real run logs (9055-r1: 12 symbols, 22 sites, 14637 bytes exactly; 9086-r1: 14303 vs 14292 bytes).
- HYPOTHESIS: inferred. The main limit: the model transcript is not in the artifacts, so for same-file cases I cannot prove whether the model never opened the decisive lines (cause a) or opened them and did not reason about them (cause b). Only `contracts[].evidence` line ranges show what it read, which is a lower bound. Every proposed new question or pre-pass is untested.
- Engine references are to v1.22.2 (`wachiman/.claude/worktrees/engine-v1.22.2/src`). The runs used v1.17.0. The v1.17.0 to v1.22.2 diff in `evidence.ts` is formatting plus the ripgrep backend (`evidence-search.ts`). The RULES, FLOW_QUESTIONS and EVIDENCE_PARAGRAPH texts are identical, so the findings below apply to the runs. (VERIFIED by diff.)

## Cause letters

- a: decisive file or symbol not in the evidence pack, and the model did not open it.
- b: reachable (in the diff, in the pack, or one read away) but the model did not reason about it.
- c: budget or turns ran out. RULED OUT for all 18: observed turns were 4 to 24 against a default `maxTurns` of 40 (`providers/types.ts:31`), every `terminal_reason` was "success".
- d: found but stated weaker, or the judge did not merge it.
- e: needs outside knowledge.

## Case table

Paths are at the event head. "Question fired" lists the data-path questions that were active for that event (VERIFIED from run logs).

| Item | Sev | Decisive fact (file:line) | Cause | Evidence for the cause | Proposed engine change |
| --- | --- | --- | --- | --- | --- |
| 8832-r2-i03 | low | `frontend/src/renderer/components/SessionView.tsx` `fetchWorkspaceFiles` retry, about 2446-2452. After the retry await resolves, callers `resolvePaneFile` (2286) and `revealResolvedWorkspaceFile` (2556-2562) call `openCenterFile` (1390), which yanks the active terminal and target even if the user moved on | b (d possible) | Retry loop is added in the diff. No question fired. FLOW_QUESTIONS cover async failure, not "stale continuation after await" | New flow question: after every new `await` or retry, what does the continuation do to shared UI state if the user already moved on? |
| 8832-r4-i02 | low | Same file, `for(;;)` retry at 2446-2455, same callers | b | Same as above; the loop is unbounded and re-enters the same stale path | Same question |
| 9086-r1-i02 | low | `backend/internal/devices/service.go` `confirmReopen` 856-884 does not set `s.owned[key]=true`; `Open` does at 757-759 | b | Both writers are in the same file; the reopen path was added in the diff. Evidence pack had no slot for sibling writers | Writer census: for each state field written by new code, list the other writers and what invariants they keep |
| 9086-r1-i03 | medium | `service.go` `retireParked` 306-385 calls `Provider.List` at 331; sibling `releaseIfGone` 894-925 uses the `DevicePlatformLister` pattern (899-903) and `ports/device.go:109-115` defines the contract | a + b | Pack for this event is Go noise (Lock, Unlock, Fatalf, TempDir, ...). Repo-specific names did not make the 12-symbol cut; batch-defined names consumed slots and returned `no_other_matches`. Own-batch files are excluded, so the sibling in the same file is not shown | Evidence builder fix (change 1) plus showing the sibling function body when a new function mirrors an existing one |
| 9086-r1-i04 | low | `service.go` `endLeaseLocked` save at 210-211 versus `finishRelease` save at 251-255: two saves with a crash window between them | b | Both are in the changed file; no question about crash consistency between persistence calls | New question: when new code saves state more than once, what does a restart see between the saves? |
| 9055-r1-i03 | low | `frontend/src/renderer/components/chat/ChatComposer.tsx`: remove-button `onClick` guard at 2680 versus `disabled` at 2692; `acceptsFiles`/`attachBlocked` at head | b | Visible in the diff. Question fired: overlapping-calls (irrelevant). Nothing asks whether enabled-state and handler guard agree | New question: for each new "disabled/blocked" condition, does the handler enforce the same condition and does the UI element reflect it? |
| 9055-r1-i04 | low | `useFileAttachments.ts` quota checks at 473 and 514 (`MAX_ATTACHMENTS=8` at line 10) | b | Quota is enforced in the hook; the new composer path adds files without the same check | Same question as 9055-r1-i03 (guard symmetry) |
| 9055-r1-i07 | low | `use-session-link-navigation.ts:102-107` (`restoreSession` at 107); `hooks/useConversation.ts:1251-1262` registers `restoresInFlight`, waiter at 2438 | a | The pack showed a Go CLI `restoreSession` instead of the frontend caller: sites are picked in path order across the whole monorepo (`evidence.ts:596-601`). Only 2 sites are inlined (`evidence.ts:722`) | Locality-aware site picking (same directory or same language first) and inlining every kept site (change 1) |
| 9055-r5-i01 | medium | `ChatComposer.tsx` diff, about 930-935 and 1764-1771: `nextDraftHasFiles` removed, replaced by `fileAttachments.hasPendingReads()` | b | The removed predicate is in the diff's minus lines. Log shows the model spent turns reading `node_modules` for TanStack `continue()`. Question fired: destructive-step (not relevant) | Replaced-predicate pre-pass: when a diff removes a boolean condition and adds another, list both and ask for the inputs where they disagree (change 2) |
| 9148-r1-i04 | medium | `packages/mobile/lib/chat/useConversation.ts` 187 (`skills` state), 229-234 (harness-change branch clears only models and configOptions), 631 (`setSkills([])`) | b (pack was noise) | Reset-by-value in one place, reset-by-key in another; the diff touches only the harness branch. No question fired | New question: when state is reset on a key change, list every state field keyed by that value and check each one is reset |
| 8714-r1-i03 | medium | `frontend/src/renderer/lib/artifact-content-url.ts:4-18`: no host argument, rewrites through `getApiBaseUrl()`; call at `ArtifactActionsMenu.tsx` about 253-257 | a (VERIFIED) | `artifactContentUrl` was dropped from the pack: `planEvidence` ranks qualified member calls first (`evidence.ts:313-320`), so test-library member calls outranked this bare repo helper | Rank bare repo-defined calls and rare names above library member calls (change 1) |
| 8764-r1-i05 | medium | `packages/mobile/lib/UpdateRouteKeeper.tsx:43` `if (config === null) return;`; `store.tsx` 149 and 395 (`configResolved`) | b / d partial | Wait guard never rechecks when config never resolves; question fired was read-error-as-empty (batch 1), which is a different shape | New question: for each new "wait until X" guard, what happens if X never arrives (liveness)? |
| 8764-r1-i06 | medium | Same file, line 43: the age limit is not rechecked after the wait | d | Wachiman did report a finding on `UpdateRouteKeeper.tsx:43` (the age limit not rechecked). Only the merge with CodeRabbit's wording failed | None for the engine. Judge-side merge rule only (HYPOTHESIS on the merge decision; the finding's existence is VERIFIED in the run JSON) |
| 8764-r1-i09 | low | `updateResume.ts:30` (TRANSIENT list) versus `packages/mobile/app/_layout.tsx` 233-236 (`conversation-actions` formSheet) | b | Closed list that omits a route added elsewhere | New question: when code checks membership in a closed list, are all current members of the real set present? |
| 8720-r1-i01 | low | `backend/internal/session_manager/manager.go` about 1873-1879: `baseRef` to `baseSHA`, symbolic `seedRef` passed to `addWorktree`; new background `fetchDefaultBranchInBackground` moves the ref | b | A new concurrent writer plus readers that read the ref twice. `overlapping-calls` only covers ts/js/tsx/py and needs `await` (`overlapping-calls.ts:22`), so Go is excluded | Extend overlapping-calls to Go (goroutines, `go func`) and add a check-then-use rule for symbolic refs |
| 9076-r1-i02 | medium | `backend/internal/adapters/device/local/provider.go` 1093-1115 (`NoteBooted`; line 1106 `replace := changed && !p.ownBoots[device.ID] && p.hub != nil && !p.closed && !p.replacingHub`), 1148-1180 (`restartHub`), 254-258 (`recordBoots` goroutine) | b | In-progress flag `replacingHub` makes `NoteBooted` drop a boot event instead of queuing it. bounded-wait fired, which is unrelated | New question: when an in-progress flag makes a handler return early, is the triggering event lost or deferred? |
| 9095-r1-i05 | low | `backend/internal/service/chat/skill_scan.go` 62-63 versus `skill_metadata.go` 32-48 (`skillRoots`, `.agents` first) | b with a contributing | Two sources of one fact. `withSkillMetadata` and `readSkillFrontmatter` were not in the pack (Go noise) | Evidence builder fix (change 1); partially the "two sources of one fact" prompt |
| 9095-r2-i05 | low | `skill_scan.go` 249-261 (comment: "Claude names a skill by its folder, not its frontmatter `name`"), `readSkillFrontmatter` about 325 | e | Needs knowledge of how the Codex loader names skills; only a weak in-repo hint | None realistic. Out of reach for the engine |

Severity count: medium cases are 9086-r1-i03, 9055-r5-i01, 9148-r1-i04, 8714-r1-i03, 8764-r1-i05, 8764-r1-i06, 9076-r1-i02 (7).

## Grouping by cause

| Cause | Cases | Count |
| --- | --- | --- |
| a (decisive fact not in the pack) | 8714-r1-i03, 9055-r1-i07, 9086-r1-i03 (with b) | 3 |
| b (reachable, not reasoned about) | 8832-r2-i03, 8832-r4-i02, 9086-r1-i02, 9086-r1-i04, 9055-r1-i03, 9055-r1-i04, 9055-r5-i01, 9148-r1-i04, 8764-r1-i05, 8764-r1-i09, 8720-r1-i01, 9076-r1-i02, 9095-r1-i05 | 13 |
| c (budget) | none | 0 |
| d (found, not merged) | 8764-r1-i06 | 1 |
| e (outside knowledge) | 9095-r2-i05 | 1 |

Most misses are cause b. The model had access to the lines but nothing in the prompt pointed it at the failure shape. The a cases are the only ones where the engine demonstrably withheld the fact.

## Ranking of engine changes (by cases recovered, weighted by severity)

Medium counts 3, low counts 1. "Plausibly" means a hypothesis: none of this was run.

1. Fix the evidence builder (`evidence.ts`). Recovers 8714-r1-i03 (medium, VERIFIED mechanism), 9086-r1-i03 (medium), 9055-r1-i07, 9095-r1-i05, partially 9148-r1-i04 (medium). About 5 cases, 3 medium. Weight about 11. Pieces:
   - Rank by rarity (IDF): run one ripgrep over all candidate names for match counts (a 475-name search took about 1 s in v1.22, so this is cheap) and drop names above a frequency cut-off.
   - Per-language stop lists: Go stdlib and test names (Lock, Unlock, Fatalf, Fatal, Background, TempDir, Close, Join, TrimSpace, WithTimeout, Setenv, Helper, MkdirAll).
   - Recognise Go receiver methods in `definedSymbols` (`evidence.ts:149-187`), so batch-defined names do not use slots.
   - Do not rank bare repo-helper calls below library member calls (`evidence.ts:313-320`).
   - Locality-aware site picking (`evidence.ts:596-601`) and inline every kept site, not 2 (`evidence.ts:722`).
   - Show the definition body, or the sibling function, not one signature line (`evidence.ts:588`, `743-746`).
2. Writer census plus replaced-predicate pre-pass (diff analysis before the model runs). Recovers 9055-r5-i01 (medium), 9086-r1-i02, 9086-r1-i04, partially 9055-r1-i07 and 8720-r1-i01. About 4-5 cases, 1 medium. Weight about 7. HYPOTHESIS: a pre-pass that lists "removed condition vs added condition" and "other writers of this field" would hand the model the contradiction directly.
3. New flow questions (each 1 to 3 cases, each untested):
   - Wait-guard liveness (8764-r1-i05, medium).
   - Guard flag swallows an event (9076-r1-i02, medium).
   - Value-versus-key reset (9148-r1-i04, medium; overlaps with change 1).
   - Enabled-state versus handler guard (9055-r1-i03, 9055-r1-i04).
   - Stale continuation after await or retry (8832-r2-i03, 8832-r4-i02).
   - Closed-list completeness (8764-r1-i09).
   - Crash consistency between saves (9086-r1-i04; overlaps with change 2).
   - Extend overlapping-calls to Go (8720-r1-i01).
   Together about 10 case-slots, 3 of them medium. Weight about 15 if all were added, but each question costs prompt tokens on every review and risks false positives on other repos. Recommend adding them as data-path questions that fire only when the diff matches the shape (as the existing ones do), not as always-on FLOW_QUESTIONS text.
4. Judge merge rule for 8764-r1-i06 (1 medium). Not an engine change.
5. Not fixable by the engine: 9095-r2-i05 (e).

Recommendation: do change 1 first. It is the only one with verified cause, it helps every Go review, and it is general (nothing repo-specific). Change 2 second. Add the questions one at a time, each with its own benchmark delta.

## Surprises and bug-like behaviour in how the engine builds context

All VERIFIED in code or by offline reproduction unless marked.

1. Member calls outrank bare repo helpers (`evidence.ts:313-320`). The ranking is: qualified member calls, number of batch files using the name, prod files, occurrences, name. A test-library call like `t.Fatalf` or `expect.foo` beats a project function. In 8714-r1 this dropped `artifactContentUrl`, the one symbol that mattered.
2. Stop lists are JS-centric (`evidence.ts:72-113`). Go packs are filled with Lock, Unlock, Fatalf (about 34,000 matches), Background, TempDir, Close, Join, TrimSpace. Go reviews in this set (9086, 9076, 9095 r1 and r2, 8720) got almost no useful evidence. Names such as `withSkillMetadata`, `readSkillFrontmatter` and `restartHub` were omitted.
3. `definedSymbols` misses Go receiver methods (`evidence.ts:149-187`): it does not match `func (s *T) name(`. Names defined in the batch itself (retireParked, finishRelease, RefreshRemoteHead, waitForHeadRefreshes) are therefore not recognised as batch-defined, take slots among the 12, and come back as `no_other_matches`.
4. Call-site selection has no locality (`evidence.ts:596-601`). Sites are ordered prod before test, calls before references, then path order across the whole repo. In a monorepo with a Go backend and a TS frontend, the first 2 sites for `restoreSession` were a Go CLI, not the frontend caller (9055-r1).
5. Own-batch files are excluded from call sites (`evidence.ts:589`), so same-file siblings are invisible to the pack. This is correct for avoiding duplicates but hides the sibling pattern that decided 9086-r1-i03.
6. The definition guess is one signature line (`evidence.ts:588`, `743-746`), so even when the symbol is found, its body is not shown.
7. The prompt slice inlines 2 sites per symbol (`SLICE_SITES`, `evidence.ts:722`) within 6 KB, and the file is capped at 16 KB (`fitEvidence`, `evidence.ts:680-717`). Every pack in this set ended "truncated" at 12 to 16 KB.
8. Data-path question triggers exclude the languages where the misses happened: `overlapping-calls` covers ts/js/tsx/py only and needs `await` plus a shared-state write (`questions/overlapping-calls.ts:22`); `read-error-as-empty` is JS/TS only (`questions/read-error-as-empty.ts:26`); `bounded-wait` excludes tsx and jsx (`questions/bounded-wait.ts:26`). Questions fired for the 9055-r1 event was overlapping-calls, which had nothing to do with its two defects. None fired for 8832-r2, 8832-r4, 9148-r1 and 9095-r2.
9. FLOW_QUESTIONS (`engine.ts:1688-1717`) cover new actions and calls, async failure and background-finish. They say nothing about enabled-state versus handler guards, writer symmetry, closed-list completeness, replaced predicates, value-versus-key reset, in-progress flags that swallow events, crash consistency, or check-then-use on symbolic refs. Every cause-b case in this set falls in that gap.
10. Observation (HYPOTHESIS on intent): on 9055-r5 the model spent turns reading `node_modules` for TanStack `continue()` while the regression sat in the diff's removed lines. The model's effort goes to external library detail before the diff's own deletions.
11. The model is told to "read that file in full" before reporting on it (`engine.ts` `buildBatchPrompt`, about 5600-5604), but nothing makes it read the same-directory siblings or the other writers of a field. Same-file reasoning relies on the model volunteering to look.

## Limits

- The (a) versus (b) split for same-file cases is a hypothesis; the transcript is absent.
- All proposed questions, the pre-pass and the rank change are untested. The pack reproduction proves what the model was shown, not what it would do with a better pack.
- Case counts are plausible recoveries, not measured ones. Cases overlap between changes, so the totals should not be added.
- Two CodeRabbit comments (8832-r2-i03 and 9086-r1-i02) have no URL in the data, so their text came from the TSV only.
