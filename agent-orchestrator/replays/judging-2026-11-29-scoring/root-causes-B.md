# Root-cause analysis B: 19 low-severity CodeRabbit-only cases (Wachiman v1.17.0, agent-orchestrator)

Scope: the 19 items of set B. Read-only. No model or `wachiman` review was run. One local script (`/tmp/aoB/q/q.ts`)
ran the engine's own `selectQuestions` regexes over each event's diff, to check which data-path questions the model
was shown. Its output matches the `Data-path questions` line in every run log.

Legend for "Status": VERIFIED = checked in code, run json or log. HYPOTHESIS = plausible, not provable without a model run.

## What was ruled out for all 19 (VERIFIED)

- (b) filter, cap, dedupe: the engine has no cap on findings and no severity floor. `dedupeFindings` (src/engine.ts:842)
  merges only equal `path:line:topic`. `verify` was off in every run (log line `verify: off`). The run json keeps only
  post-dedupe findings, so a merge on a shared line cannot be excluded for the 3 events where a near finding sits on the
  CodeRabbit line, but no case shows it.
- (c) turns/budget: `DEFAULT_MAX_TURNS` is 40 (src/providers/types.ts:31, same in v1.17.0). The 12 events used 10 to 30
  turns, all `stop: complete`, cost $0.21 to $0.72. Nothing ran out.
- Context pack: `truncated` in 12 of 12 events (batch 1). Not the cause here: every defect's decisive fact is inside the
  hunk (task premise, confirmed by reading the code).
- So every miss is in what the model concluded from what it read, and in which questions the engine put in front of it.

## Cause letters

- (a) no prompt text or no question trigger for this class
- (d) found, but stated differently or not merged by the judge
- (f) NEW: the model saw the fact, wrote it into a `contracts` entry, called it benign or closed, and filed no finding
- (g) NEW: the model reasoned about it and wrote a wrong "no problem" conclusion (also in contracts or summary)
- (e) attention spent on tests/docs/rules findings: contributing factor only (see end)

## One row per case

| item | defect (file:line at event head) | cause | evidence | proposed change |
| --- | --- | --- | --- | --- |
| 8832-r1-i03 | `backend/internal/service/session/workspace_file_paths.go:146`: `appendWorkspaceFilesWithCap` is applied per source inside the loop at 118-146, so source 1 can fill the global limit with unchanged paths before source 2's changed paths are added | (a) | Event had `Data-path questions: none`. 30 turns, 3 findings (deleted-but-indexed file, a test, a doc-comment move). The model read this function (finding at :143) and did not touch the cap. Whether the PR body states "changed files first" is unverified (pr.json is not kept). | F: verify invariants that code comments or PR text assert; add "what does a cap drop, and is it what the feature promises to keep" (HYPOTHESIS) |
| 9086-r1-i01 | `backend/internal/devices/service.go:353-368`: `retireParked` deletes `parked`/`owned` and saves (353-363), then calls `Provider.Shutdown` (367). A process exit in between loses ownership | (f)+(g) | Contract "Reaper powers off a parked device" is `closed` and says "The state is persisted in leases.json, so a restart re[covers]". For a sibling site it wrote "A crash between endLeaseLocked's save and finishRelease's save leaves the device owned but unparked, and it is never powered off. This is a narrow window." and filed no finding. Only finding in the event is the 2-minute prune delay. | C: a closed contract that names a loss must become a visible finding; K: "record changed before the external effect: what does a restart see" (VERIFIED the contract text; HYPOTHESIS that C would surface this exact site) |
| 9086-r1-i06 | `service.go:669-676`: `Provider.List` at 669 runs before `s.mu.Lock`; `forgetStoppedLocked(devices)` at 676 deletes ownership using that stale `Booted == false` | (g)+(a, Go) | Contract "Open drops AO's claim on idle owned devices" is `closed`: "The device list is taken before s.mu is locked, so it can be stale... a stale 'off' entry cannot clear a device that is now held or reserved." It checked held/reserved only, not a device that was booted, committed and warm-released since the listing. Questions selected: `bounded-wait` only. | A1: interleaving question for Go and other languages (VERIFIED the gating; HYPOTHESIS that the question text would change the model's conclusion) |
| 9036-r1-i02 | `backend/internal/daemon/daemon.go:205`: `startedAt := time.Now()` comes after `config.Load`, `stabilizeWorkingDirectory`, `lifecyclelog.Open` (177-204) | (d) | Wachiman 9036-r1-i04 (`telemetry.md:191`, medium, topic docs) states the same facts and cites daemon.go:205, but proposes rewording the doc. CodeRabbit proposes moving the timer. Same facts, two valid fixes. | No engine change. Judge/merge strictness. Optional: when code and doc disagree, say which side looks intended (low value) |
| 9036-r1-i05 | `frontend/src/renderer/lib/performance-telemetry.test.ts:148,167` (`not.toHaveProperty`) against `performance-telemetry.ts:391-392`, which sets `long_frame_top_invoker`/`_bundle` explicitly (possibly `undefined`) | (a) | The contract for this area says "I checked the worked examples in the tests against the phase arithmetic and they agree"; the summary says "The code is sound". The only `tests` finding is about `main.ts` being untested. The prompt does tell the model to flag tests that assert the wrong thing (src/engine.ts:5600), but gives no step for tracing a negative assertion to its producer. No question matches test files at all (all five questions skip test paths). | B: negative-assertion question, triggered by added test lines (HYPOTHESIS; the Vitest `undefined` semantic is external) |
| 9055-r1-i01 | `frontend/src/renderer/hooks/useConversation.ts:2437-2438`: `await toWireAttachments(...)` runs before `restoresInFlight.get(...)`; the entry is deleted in `finally` at 1262 | (a) | `overlapping-calls` was selected (the log says so) and the model answered it, but about two restores, not about a barrier read after another await. Contract: "the stager awaits `restoresInFlight.get(key)` after `toWireAttachments` and before the POST". It wrote the order down and did not ask what happens if the entry is gone by then. | A2: extend the `overlapping-calls` text with "registry entry removed on settle: does every reader look it up before any other await?" (VERIFIED the contract and the order; HYPOTHESIS on effect) |
| 9055-r1-i06 | `useConversation.ts:1258/1262`: `finally { restoresInFlight.delete(key) }` deletes an entry it may not own | (f) | Contract "Two calls in flight: restoresInFlight map written by concurrent resume mutations" says "the first to finish deletes the entry the second set, so a stager arriving after that no longer waits on the second... the window is brief." and `failure_mode` "No data is lost". It found the exact bug and dismissed it as brief. The event's only finding is a `tests` one. | C (VERIFIED: the contract text is the CodeRabbit finding); A2 adds an explicit "does cleanup delete only its own entry" |
| 9055-r5-i06 | `useConversation.ts:2428-2432` (r5 head): the new `restore.continue()` wait sits before `toWireAttachments(attachments, hostId, signal)`; nothing re-checks `signal` after the wait | (d)+(a) | Wachiman 9055-r5-i02 (`useConversation.ts:2433`) flags that `signal` no longer reaches the POST, with "Restore `signal` on the POST". That fix also cancels a staging whose signal fired during the wait. CodeRabbit's fault is the same, seen from the wait side. The finding text does not mention the wait. Question selected was `destructive-step`, unrelated. | Mostly judge/merge. Engine option: "after each new await in a function that takes a cancellation signal, is the signal checked or passed on" (cases: 1, overlaps r5-i02) |
| 8714-r1-i05 | `frontend/src/renderer/lib/bridge.ts:37`: web fallback `findArtifactIssues: async () => []` next to `publishIssueArtifact` (38) which throws "Open the desktop app" | (a) | No contract or finding mentions the web stub. 22 files (10 are i18n json). Contracts cover the IPC handlers in `main.ts`, not the browser fallback. | E: sibling symmetry for guards, errors and stubs (HYPOTHESIS) |
| 8714-r1-i07 | `GitHubIssueArtifactDialog.tsx:69` (`<Dialog open ...>`, no `onCloseAutoFocus`); `ArtifactActionsMenu.tsx:365-368` skips focus restore when `sharing.current` is set | (f) | Contract "Menu item 'Add to GitHub issue' opens the dialog": `failure_mode`: "`sharing.current = true` is reset by the menu's `onCloseAutoFocus`, so focus is not returned to the trigger after the dialog closes (same as the share items)." The defect is named and dismissed as "same as" an existing pattern. | C (VERIFIED the text); a focus question for overlays is a second route (HYPOTHESIS) |
| 8714-r1-i08 | `frontend/src/main/github-issue-artifact.ts:30-31`: the numeric branch returns the row with no `repository_url` check; the search branch has one at 36-37 | (a) | Wachiman's summary: "the `repository_url` filter ... all hold". Its test finding names the filter as untested. The contract says "It filters search results to the chosen repository via repository_url". It checked the guard on one branch and never asked whether the other branch has it. | E: sibling-branch symmetry (VERIFIED that the two branches differ; HYPOTHESIS on effect; the 301 behaviour is external) |
| 8764-r1-i03 | `packages/mobile/lib/UpdateScreen.tsx:88-91`: only `importantForAccessibility` on the actions container | none: found | Wachiman 8764-r1-i08 (`UpdateScreen.tsx:90`, "iOS screen readers can still reach the visually hidden Restart / Not now buttons") says it and prescribes `accessibilityElementsHidden={restarting}`, the same fix as CodeRabbit. This is a pairing artifact, not a miss. | None. Re-judge: count as found (VERIFIED by reading both texts) |
| 8764-r2-i02 | `packages/mobile/lib/UpdateRouteKeeper.tsx:45`: `if (saved === undefined) return;` precedes `restored.current = true`; leaving the landing page and coming back before storage resolves is never recorded | (d)+(a) | Finding at :44 (tests, low): "storage resolving after the user has already navigated (should drop)" is untested. The model named the scenario, assumed the code handles it, and filed a test gap. Tracing it shows the effect returns before recording the departure. | D: before writing "scenario X is untested", trace X through the code and report the result (HYPOTHESIS) |
| 8720-r1-i05 | `backend/internal/adapters/workspace/gitworktree/workspace.go:2053-2058`: `liveDefaultCurrent` (2053) and `recordLiveDefault` (inside `refreshRemoteHeadInBackground`, 2074) are separate lock sections | (g)+(a, Go) | Contract: "The attempt is recorded before the goroutine starts, so concurrent spawns launch one lookup." That repeats the code comment at 2073 as fact. The same model found the same shape at `manager.go:2274` (two background fetches) and filed it. Questions selected: `bounded-wait` only. | A1 + F (VERIFIED the contract text and the Go gating) |
| 8720-r1-i07 | `backend/internal/gitdefault/resolver.go:219`: `if !r.refExists(...) { fetch }` treats a stale `origin/develop` as fresh after a default-branch rename | (a) | No finding or contract about the skip. The doc comment at 196-200 claims "the caller refreshes an existing branch's commits itself", a claim that fails exactly when the default changes. The model never checked that claim. | F: verify claims in comments (HYPOTHESIS; the git stale-ref behaviour is external) |
| 9076-r1-i01 | `backend/internal/adapters/device/local/provider.go:1038`: `recordBoots(recordCtx, device.ID)` after the helper was started accepts whatever boot the simulator is on now | (a, Go) | Questions selected: `bounded-wait` only. Contract 2 covers the bounds of the new waits. Related finding at :253 (async `recordBoots` overwrite, confidence low) shows the model had the lens for one of these races. The 9076-r3 contract describes this very defect as "Before... an outside reboot between the helper's start and the end of Boot was recorded as the helper's boot and missed", so once the PR text names the fix the model sees it. | A1 (VERIFIED gating and the r3 contract text; HYPOTHESIS on effect) |
| 9076-r1-i03 | `provider.go:1102` in `NoteBooted`: `p.bootIDs[device.ID] = device.BootID` is unconditional, so an older observation from a concurrent `LiveLease` overwrites a newer id | (a, Go) | Same event, same questions. Contract 1 says "LiveLease, which viewers poll" and never considers two concurrent pollers. | A1 |
| 9076-r3-i02 | `provider.go:970-972` (deferred `delete(p.ownBoots, ...)` under its own lock) vs `1040-1044` (store of `helperBoot` under a separate lock) | (g)+(a, Go) | Contract: "The ownBoots mark is cleared by the deferred function after the store, so there is no window without it." It checked "mark absent while unprotected" and not "mark still set while a new boot lands". Event had `Data-path questions: none`. | A1 + F ("no window" assertions must be backed by a written interleaving) |
| 9095-r1-i06 | `backend/internal/service/chat/skill_scan.go:224`: `if entry.IsDir() ... continue` skips command subfolders that the agent lists as `folder:name` | (a) | Findings are about analytics 404, docs and missing context bound. The code says "in the order the agent resolves them", "the way the agent lists them", so the PR claims parity with an external system. `bounded-wait` was the selected question. | F + G: when code claims to mirror an external system, list that system's cases and check each (HYPOTHESIS; needs the model to know the layout) |

## Grouped ranking (cases recovered, primary assignment, 19 total)

| rank | change | cases | list | status |
| --- | --- | --- | --- | --- |
| 1 | A: interleaving question that fires for Go and other languages, with text covering stale reads taken before a lock, two critical sections, and registry entries (A1 = 5, A2 = 1) | 6 | 8720-r1-i05, 9086-r1-i06, 9076-r1-i01, 9076-r1-i03, 9076-r3-i02, 9055-r1-i01 | gating VERIFIED; effect HYPOTHESIS |
| 2 | C: promote contract caveats to findings | 3 | 9055-r1-i06, 8714-r1-i07, 9086-r1-i01 | the model's own text states the defect in 2 of 3 (VERIFIED); effect HYPOTHESIS |
| 2 | F: verify invariants asserted by comments, doc comments and PR text; written counter-scenario | 3 | 8720-r1-i07, 8832-r1-i03, 9095-r1-i06 (also helps 8720-r1-i05, 9076-r3-i02) | HYPOTHESIS |
| 2 | Judge/merge: 8764-r1-i03 is a found case; 9036-r1-i02 and 9055-r5-i06 are near-merges | 3 | 8764-r1-i03, 9036-r1-i02, 9055-r5-i06 | VERIFIED by text comparison; no engine change |
| 5 | E: sibling symmetry (other branch, other stub, other adapter must pass the same guard) | 2 | 8714-r1-i08, 8714-r1-i05 | HYPOTHESIS |
| 6 | B: trace negative test assertions to their producer | 1 | 9036-r1-i05 | HYPOTHESIS |
| 6 | D: trace a scenario before calling it untested | 1 | 8764-r2-i02 | HYPOTHESIS |

External-knowledge cases (G): 8714-r1-i07, 8714-r1-i08, 8720-r1-i07, 9095-r1-i06, 9036-r1-i05. Five of 19 need an outside fact
(Radix focus, gh 301, git stale refs, Claude command folders, Vitest). The model knew a similar one unprompted (React Native
`importantForAccessibility` on iOS, found in 8764-r1), so these are attention misses more than knowledge misses. A generic
"name one edge case of each library, platform or CLI call you rely on" line could reach them but is the noisiest of these
changes and should be tried last.

### Concrete shape of each change (all repo-agnostic)

- A1, src/questions/overlapping-calls.ts:22-23. `CODE_FILE` is `/\.(?:[cm]?[jt]s|[jt]sx|py)$/i`, so `.go` never matches, and
  `AWAIT = /\bawait\b/` does not exist in Go. Add go, rs, java, kt, swift and use a per-language suspension signal: Go
  `go func`, `<-`, `.Unlock()` followed later by `.Lock()` in one function, `wg.Wait`, or a call to a provider or I/O
  method between two lock sections. Add to the text: "a read taken before the lock and used inside it", "check and record in
  two separate critical sections", "an assignment that stores an observation without comparing it to what is stored now".
- A2, same file, text only: "an entry registered while an operation runs and removed when it settles: does the cleanup delete
  only its own entry, and does every reader look it up before any other await?".
- C: in `CONTRACT_SCHEMA` (src/contracts.ts:48-71) add a required `residual_risk` string ("none" or one sentence). Any
  `closed` entry with a risk other than "none" and no finding on its `location` becomes a `consider`/`question` finding in
  `checkOutput` (src/engine.ts:5686). Today `failure_mode` is only rendered (src/engine.ts:1270).
- F: add to `FLOW_QUESTIONS` (src/engine.ts:1688) item 7: "Each added comment or doc comment that says once, always, never, atomic,
  'so X cannot happen', 'as the other system does', and each statement of the PR body, is a claim. Write the interleaving or
  input that would break it and check it against the lines."
- E: add to `FLOW_QUESTIONS` item 8: "For each guard, validation, error or fake added in one branch, adapter or stub, list the
  sibling branches, adapters and stubs and say whether each passes through the same guard."
- B: new data-path question (src/questions/) that runs on test files, triggered by added `not.toHaveProperty`, `toBeUndefined`,
  `not.toHaveBeenCalled`, `NotContains`; text asks to find the producer and check omit versus set-to-undefined, and whether
  the mock is wired to the unit under test.
- D: one sentence in `RULES` topic "tests": "Before writing that a scenario is untested, trace it through the code; if the
  code mishandles it, report the bug."

## Surprises in how the engine filters and prompts

1. **The interleaving question never fires for Go (VERIFIED).** `src/questions/overlapping-calls.ts:22` lists ts, js and py only,
   and its trigger needs `await`. In the 4 Go events of this set (8832, 8720, 9076-r1 and r3, 9086), the log and my re-run both
   show `bounded-wait` or `none`, never `overlapping-calls`. Of the 19 cases, 10 are in Go (8832, 9086, 8720, 9076, 9036-i02, 9095-i06); the
   5 Go interleaving misses (8720-r1-i05, 9086-r1-i06, 9076-r1-i01, 9076-r1-i03, 9076-r3-i02) sit exactly where the engine has no question. The earlier note that "the engine has no Go-specific code path"
   is true, and it shows up as a hole in the trigger, not in the model.
2. **`bounded-wait` fired in 6 of 12 events** (9086, 9036, 8714, 8720, 9076-r1, 9095), where the real defects were interleavings.
   Its regex counts any `timeout`, `probe`, `retry` as a signal (src/questions/bounded-wait.ts:46-55). In 8714-r1 it produced a
   contract about `ensureShellEnv` that stayed `open`.
3. **The model records defects inside `contracts` and does not file them (VERIFIED).** `contracts.ts:1-12` says the engine never judges
   the answer, and `failure_mode` is only rendered (src/engine.ts:1270). Three closed contracts here state a defect in plain words
   ("the first to finish deletes the entry the second set", "focus is not returned to the trigger", "a crash between... never powered
   off") and no finding exists at that place. The render instruction "when an answer shows a defect, report it as a finding as well"
   (src/questions/index.ts:41-45) leaves the decision to the model, and the model used "brief", "narrow window" and "same as the
   share items" as reasons to skip.
4. **The summary asserts checks that were wrong (VERIFIED).** 9086-r1 summary: "I checked the main lock-ordering and race
   scenarios... found nothing that fails". 8714-r1: "the `repository_url` filter ... all hold". 9076-r3: "I found no defect in the
   logic". Nothing in the engine distinguishes a traced "no defect" from an untraced one.
5. **No engine filter dropped anything; the model returns 1 to 5 findings per event.** 37 findings over 12 events, 6 at `fix`, the
   rest `consider`. 18 of 37 are tests, docs, rules or cleanup. The prompt says "Review every file... including tests... a doc that
   says something false is a finding" (src/engine.ts:5600-5603) and "Skip ... speculation you cannot tie to the diff. Do not pad"
   (src/engine.ts:1679). A race with a small window reads as speculation under that sentence. This is cause (e) as a contributing
   factor in 8832-r1, 9036-r1, 9055-r1 (its only finding is a tests finding that describes a real behaviour bug), 8764-r2 and
   9076-r3. It is not proven to be a cause for any single case.
6. **One call, one pass, no recall step.** 9086-r1 and 9076-r3 finished in 10 turns on 577 and 106 changed lines, `stop: complete`.
   The verifier (`verifyFindings`, src/engine.ts:3987) only removes or moves findings that exist. Nothing asks the model to
   re-check its own "closed" answers, which is where 6 of the 19 misses sit (cause f or g).
7. **The set contains 1 found case and 2 near-merges (VERIFIED)**: 8764-r1-i03, 9036-r1-i02, 9055-r5-i06. Corrected, the true miss
   count of this set is 16 to 18 of 19, not 19.

## Limits of this analysis

- I did not run a model, so every "would recover" is a hypothesis. The recovery claims for A1 and C rest on the model's own
  contract text and on the engine's selection logic, both read directly.
- The run json holds only post-dedupe findings, so a finding the model wrote and the engine merged or dropped cannot be seen.
  The engine code shows no such drop except equal `path:line:topic`.
- PR bodies were not kept (`pr.json` is deleted after each call, src/engine.ts:5750 area), so claims about "the PR objective"
  (8832-r1-i03) rest on CodeRabbit's wording.
- Held-out cases were not opened.
