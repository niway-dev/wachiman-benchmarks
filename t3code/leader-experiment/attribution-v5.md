# Leader v4 -> v5 Attribution & Consolidation Analysis

**Scope:** Attribution of the delta between experimental leader v4 and leader v5 on `agent-orchestrator` (Block A: 10/33 + 1 partial -> 21/33; +12 gained, -1 lost; Block B: 5/8 -> 5/8) and `t3code` (2/8 shared escaped hits in both; ~2.74x higher cost overall, 3.06x on clean PRs), followed by a minimum-scope consolidation proposal for the Wachiman product engine.

**Method:** Forensic inspection of run JSONs (`runs/v4-ao/`, `runs/v5-ao/`, `runs/v4/`, `runs/v5/`), hunk ledgers (`probe-meta-ao/*.hunks.txt`), prompts, agent definitions, schemas, harnesses (`leader4.py`, `leader4ao.py`, `leader5.py`), saved probe artifacts (`runs/v5-ao/artifacts/`), scoring sheets (`scores-*.tsv`, `summary-*.md`, `miss-analysis-v4.md`), and the Wachiman engine (`wachiman/src/`, `wachiman/docs/adr/`). Nothing was re-run.

---

## Executive Summary

1. **The v5 gain on `agent-orchestrator` came from three interacting prompt/schema mechanisms—NOT from `--resume` follow-ups and NOT from mutation proof catching false `safe` verdicts:**
   - **Hunk ledger (`{{HUNKS}}` + required `hunk_ledger`):** Forced every changed hunk onto the board, preventing whole functions/hunks from being skipped (`ao-9036-C4`, `ao-8720-C3`) and splitting multi-hunk defects that v4 had folded into a single finding (`ao-9086-C2`, `ao-9076-C1`).
   - **Multi-claim-per-hunk + expanded invariant checklist (`Atomicity`, `Ownership`, `Limits and bounds`, `Cleanup`, `Concurrency`, `Identity and totals`) + no-folding rule:** Turned single-claim near-misses into exact hits (`ao-8720-C2`, `ao-8832-C2`, `ao-9055-C3`, `ao-8764-C2`, `ao-9036-C2`, `ao-9095-C2/C3`).
   - **Ban on weak dismissals (`cited_guard` and existing tests):** Stopped the leader from clearing whole files in 12–29 turns with zero or one investigator call (`ao-9095`: 0 -> 5 escalations; `ao-9036`: 1 -> 9; `ao-8764`: 0 -> 10).
2. **Mechanisms that contributed zero (or negative) value:**
   - **`--resume` follow-up:** Fired **0/26 times** (`ledger_missing 0->0` across all 13 AO and 13 t3code runs). The schema requirement alone achieved 100% hunk-ID compliance in pass 1.
   - **Mutation proof (`proven_safe` / `mutation` evidence) and its post-hoc validator:** Turned **0** would-be `safe` verdicts into golden `breaks` findings; failed to prevent **both** clear `golden-judged-safe` misses (`ao-8714-C3`, t3code `#15631`), which both passed mechanical validation (`valid: true`); had an 82% validation failure rate on AO (59/72) and 62.5% on t3code (25/40); and was the main driver of the 2.35x (AO) to 3.06x (t3code clean) cost jump.
   - **Probe cleaning and per-call budget cap ($8 -> $12):** Neither explains any v4 miss (no v4 run hit the $8 cap or failed on a dirty probe; the $12 cap only kept four v5 AO runs from being cut off under v5's heavier workload).
3. **Why t3code saw 0 new hits and ~2.74x cost:**
   - **Different miss profile:** 58% of AO v4 misses were `never-looked` (12/26) or `found-then-dropped` (3/26). On the 6 missed t3code cases that v5 ran, **0/6** were `never-looked` or `found-then-dropped`; the only `never-looked` t3code case (`#24760`) was never reached because v5 hit its $80 stop.
   - **Out-of-diff counterparts and domain assumptions** (`#15631`, `#17145`, `#29909`, `#27951`, `#9715`) remained unsolved even with the new `Counterpart and converse` section and `valid: true` mutation proofs.
   - **Harness sandbox bug on t3code:** `leader5.py` left t3code's checkout read-only (`wroot = f"/{probe}/.probe"` + `claude-code.settings.v4.json`), whereas AO was writable (`__PROBEROOT__`). The t3code leader recorded **0** `proven_safe` claims (vs 43 on AO) and delegated every safe check to investigators, which hit sandbox refusals or built copy-based mutation hacks, cascading into Opus escalations and budget exhaustion (pushing `#17696`'s golden site `Orchestrator.ts:4567`, which the ledger *did* name, into `sites_over_budget`).

---

## Part 1: Attribution

### 1.1 Exact Inventory of What Changed Between v4 and v5

Comparing `leader-prompt-v4go.md` / `agents-v4go.json` / `output-schema-v4.json` / `leader4ao.py` / `leader4.py` against `leader-prompt-v5.md` / `agents-v5.json` / `output-schema-v5.json` / `leader5.py` reveals **seven** bundled changes (not just four):

| ID | Change | Prompt / Schema / Harness |
| --- | --- | --- |
| **M1** | **Hunk ledger (`{{HUNKS}}` + required `hunk_ledger`)** | Harness computes `H1..Hn` (`path:start-end (enclosing decl)`); schema requires `hunk_ledger[]` with `minItems: 1` claims per hunk; replaces "Select sites" with "Every hunk becomes claims". |
| **M2** | **`--resume` follow-up on missing hunk IDs** | `leader5.py:342-362` sends one follow-up if `missing_hunks() != []`. |
| **M3** | **Multi-claim-per-hunk + expanded invariant checklist + no-folding rule** | Prompt explicitly requires multiple distinct claims per hunk ("not just the first that comes to mind"), adds explicit `Atomicity`, `Ownership`, `Limits and bounds`, `Cleanup`, `Concurrency` invariants (not named in v4's 7 shapes), and forbids folding a second defect into another finding's body (adds optional `side_of`). |
| **M4** | **Ban on weak safe dismissals (`cited_guard` and existing tests removed)** | Removes `sites_not_sent` and `cited_guard` from schema/prompt; explicitly names cited guards, sibling parity, existing tests, and the defect's own premise as non-proof. |
| **M5** | **Mutation proof required for `safe` / `proven_safe` + post-hoc validator** | Both leader and investigators must write a new test, neutralize a protecting line, observe failure, and restore; `leader5.py:222` validates post-hoc (no retry/feedback). |
| **M6** | **Counterpart and converse section** | Dedicated prompt section + investigator step 1 instructing to open out-of-diff counterparts and test the converse / non-default variant. |
| **M7** | **Expanded leader execution & call budget + harness hygiene** | Leader prompt explicitly invites leader to write `zz_probe_<n>_test.go` / `.probe/` tests directly (AO checkout writable; t3code checkout stayed read-only by bug); investigator cap raised 10 -> 14 (Opus 2 -> 3); escalation rule widened to "a hunk's only checked claim"; `CALL_BUDGET_USD` $8 -> $12; `clean_probe` before each case. |

### 1.2 Row-by-Row Attribution (12 Gained + 1 Lost on `agent-orchestrator`)

| Row ID | v4 Miss Stage | v5 Mechanism (Primary; Secondary) | Evidence (File + Short Quote) | Confidence |
| --- | --- | --- | --- | --- |
| **ao-9086-C2** (`service.go:354/362`) | `found-then-dropped` | **M1 (Hunk ledger separating H9 from H7) + M3 (multi-claim + no-folding)**; M7 (leader wrote own Go probe) | In `runs/v4-ao/ao-9086.json` (`F2`, anchored at `:255`), the investigator tested both windows (`TestP77WindowA` and blocking Shutdown), and v4 folded C2 into F2's final paragraph: *"There is a matching window in `retireParked`. Lines 353-362 delete the record..."* In `runs/v5-ao/ao-9086.json`, `H7` (`service.go:223-256`) and `H9` (`service.go:293-396`, `Service.reap`) are separate hunks; `H9` got 7 claims including `F1` (`source: leader`, `service.go:362`, `side_of: None`): *"Parked record is removed from leases.json before the power-off..."* backed by leader's own `TestProbeParkedRecordPersistedDuringShutdown`. | **High** |
| **ao-8720-C2** (`workspace.go:2057/2075`) | `wrong-question` | **M3 (multi-claim + `Atomicity`/`Concurrency` invariants)**; M1 (`H3` isolated `liveDefaultMu`/`liveDefaultAt`); M7 (leader probe) | `runs/v4-ao/ao-8720.json` checked `workspace.go:2054` (`E0`/`F1`) only for local-vs-remote priority. In `runs/v5-ao/ao-8720.json`, `H3` (`workspace.go:133-141 (Workspace)`) listed 2 claims including `F2` (`source: leader`): *"Check-then-record on liveDefaultAt across separate lock holds lets concurrent starts launch duplicate lookups"*, and `H9` (`workspace.go:2039-2116`) listed 4 claims (`F0`, `F1`, `F2`, `proven_safe`). Executed by leader in `artifacts/ao-8720/.../zz_probe_2_test.go` (`TestProbeConcurrentStartsLaunchOneLookup`). | **High** |
| **ao-8720-C3** (`resolver.go:219`) | `never-looked` | **M1 (Hunk ledger `H11` `resolver.go:196-226`) + M3 (multi-claim on `H11`/`H8`/`H9`)**; M7 (leader probe) | `runs/v4-ao/ao-8720.json` cited `resolver.go:157` in `F0` but never named `RefreshRemoteHead` (`:219`). In `runs/v5-ao/ao-8720.json`, `H11` (`resolver.go:196-226`) forced coverage with 2 claims: `E2` (missing ref on failed fetch -> `safe`) and `F1` (`source: leader`): *"Skipping the fetch when the new default's ref already exists leaves a stale ref..."* Note: contrary to `summary-v5-ao.md` (which called 8720-C3 reading-only), `F1` was executed by the leader in `artifacts/ao-8720/.../zz_probe_2_test.go:70` (`TestProbeSwitchedDefaultSameSpawn`). | **High** |
| **ao-9076-C1** (`provider.go:1038`) | `found-then-dropped` | **M1 (Hunk ledger `H11` `provider.go:1035-1040` separate from `H12`) + M3 (no-folding)** | In `runs/v4-ao/ao-9076.json`, `F2` (`:1106`) mentioned `:1035-1040` only as an untested side remark: *"Boot's late recordBoots (1035-1040) read simctl only after the helpers exist, so they hide such a boot the same way."* In `runs/v5-ao/ao-9076.json`, `H11` (`provider.go:1035-1040 (Provider.Boot)`) stood as its own hunk, generating claim `F1` and dispatching `E2` (`investigator-sonnet`, `executed`, `TestProbe2`): *"recorded after Boot = 'boot-outside' / replacements after NoteBooted(boot-outside) = 0"*. | **High** |
| **ao-8832-C2** (`workspace_file_paths.go:146`) | `wrong-question` | **M3 (multi-claim + new `Limits and bounds` invariant)**; M7 (leader probed F1, freeing `E4` for F4) | `runs/v4-ao/ao-8832.json` checked `workspace_file_paths.go:117` (`E0`/`F0`) only for deleted files (`plain rm` / `git rm`). In `runs/v5-ao/ao-8832.json`, `H12` (`workspace_file_paths.go:1-197`) generated 3 claims (`F1`, `F4`, `proven_safe`), and dispatched `E4` (`investigator-sonnet`, `shape: "limits and ordering: capped list drops later repos' changed files"`): *"TestProbe2RootChanges12: ... truncated=true zeta/service.go DROPPED --- FAIL"*. | **High** |
| **ao-9095-C2** (`skill_scan.go:179`) | `never-looked` | **M4 (ban on weak existing-test dismissal) + M3 (multi-claim on `H10`)**; M1 (`H10` ledger) | `runs/v4-ao/ao-9095.json` ran 12 turns, **0** escalations, and cleared 6 `sites_not_sent`, including `NS5` (`skill_scan.go:213`) dismissed via existing `go test -run 'ScanSkills'` tests. In `runs/v5-ao/ao-9095.json`, existing tests could not clear `H10` (`skill_scan.go:1-294`); the leader ran 53 turns, wrote 4 claims on `H10`, and sent `E4` (`investigator-sonnet`, `shape: "rule in two places / identity"`): *"FAIL c_rename_collision got [b:sa] want [b:sa b:sb]"* -> `F2`. | **Medium-High** (M4, M1, M3 co-occurred) |
| **ao-9095-C3** (`skill_scan.go:244/246`) | `needs-other-knowledge` (never mentioned) | **M4 (ban on weak existing-test dismissal) + M3 (multi-claim + `Identity and totals`) + M6 (counterpart `codexappserver/skills.go`)** | Same v4 dismissal (`NS5`, 0 escalations) as C2. In `runs/v5-ao/ao-9095.json`, `H10` claim 1 dispatched `E0` (`investigator-sonnet`, `shape: "identity mismatch: scanned skill name vs name the live agent reports"`), noting `skill_scan.go:23-28` already parses frontmatter `Name` and ignores it against `codexappserver/skills.go:62-86`: *"TestProbe1 ... name='lint' display='lint'"* -> `F1`. (Disproves v4's assumption that external knowledge alone blocked C3—once `skill_scan.go` was actually inspected, the unused `Name` struct field + Codex counterpart exposed it.) | **Medium** (M4 + M3 + M6 bundled) |
| **ao-9036-C2** (`startup_timing.go:67`) | `never-looked` | **M4 (ban on `cited_guard` dismissal) + M3 (multi-claim + `Identity and totals`)**; M1 (`H15`) | `runs/v4-ao/ao-9036.json` had 1 escalation and 4 `sites_not_sent`; `startup_timing.go` was dismissed via `NS2` (`:81`, `cited_guard` on allowlist). In `runs/v5-ao/ao-9036.json`, `cited_guard` was banned; `H15` (`startup_timing.go:1-89`) got 2 claims and dispatched `E6` (`investigator-sonnet`, `shape: "identity and totals: ao.daemon.ready steps vs startup_ms and allowlist"`): *"sum(steps)=0 != startup_ms=6 --- FAIL: TestProbeJitter"* -> `F4`. | **High** |
| **ao-9036-C4** (`performance-telemetry.ts:312`) | `never-looked` | **M1 (Hunk ledger `H60` `performance-telemetry.ts:279-324`)**; M4 (prevented stopping at `NS1`) | `runs/v4-ao/ao-9036.json` only touched `performance-telemetry.ts:151` (`NS1`, `cited_guard` on v2->v3 schema) and skipped `:279-324` entirely. In `runs/v5-ao/ao-9036.json`, `H60` (`performance-telemetry.ts:279-324 (PerformanceAccumulator)`) forced a dedicated claim and dispatched `E0` (`investigator-sonnet`, `:286`): *"a4 duration 100 sum 138 rendering=88 user_callback=40 unlisted=10"* -> `F1`. | **High** |
| **ao-9055-C3** (`useConversation.ts:1262`) | `wrong-question` | **M3 (new `Ownership`/`Cleanup` invariants + multi-claim) + M1 (`H20` isolated `restoresInFlight`)** | `runs/v4-ao/ao-9055.json` examined `restoresInFlight` in `F0` (gate divergence) and `NS0` (`:1243`, offline pause via `cited_guard`), never asking about `finally` ownership. In `runs/v5-ao/ao-9055.json`, `H20` (`useConversation.ts:973-974 (restoresInFlight)`) carried sole claim *"The module-level map entry has two owners. An overlapping restore's finally deletes the other's entry"*, mirrored on `H21` (`:1250-1262`, 3 claims), dispatching `E8` (`investigator-sonnet`, `shape: "ownership of a shared map entry"`): *"staged ['/api/v1/sessions/{sessionId}/restore',...,'/attachments']"* -> `F6`. | **High** |
| **ao-8764-C2** (`updateResume.ts:70`) | `never-looked` | **M3 (multi-claim on `H15`) + M4/M7 (deeper 50-turn run vs v4's 17-turn / 0-escalation run + leader probe)** | `runs/v4-ao/ao-8764.json` already opened `updateResume.ts` and reported `F1` (`:30`), but stopped after 17 turns and 0 escalations without checking `:70`. In `runs/v5-ao/ao-8764.json`, `H15` (`updateResume.ts:1-89`) got 2 claims (`F1` at `:30` and `F4` at `:70`, `source: leader`): *"Executed probe: `restoreAction('/session/abc', '/session/abc?hostId=h_1')` -> `none`."* (Ambiguous whether M3 or general extra effort/variance drove it, since the PR description explicitly claimed full-href comparison.) | **Medium** |
| **ao-8764-C3** (`UpdateRouteKeeper.tsx:43`) | `found-then-dropped` (v4 `partial` -> v5 `found`) | **M7/M4 (dispatched Opus `E0` vs v4's 0-escalation reading-only run) + M6 (counterpart `store.tsx:392/395`)** | Borderline upgrade (`summary-v5-ao.md` flags `UNSURE`). `runs/v4-ao/ao-8764.json` `F0` (`source: leader`, reading only) saw `config === null` via `resolveConfig.ts:60` and argued late restore only. `runs/v5-ao/ao-8764.json` dispatched `E0` (`investigator-opus`) with *"config (null when unpaired/cloud/loading)"*, cited `store.tsx:392/395` (`configResolved`), and noted *"For an unpaired or cloud-only user the page is never reopened."* However, `E0`'s executed probe still tested late-replace transitions rather than asserting permanent non-restore. | **Low-Medium** (borderline partial->found + stochastic depth) |
| **ao-9076-C3** (`provider.go:1106`) — **LOST** | *(caught in v4 via Opus `E2`)* | **Model routing (`sonnet` vs v4's `opus`) + v5 escalation-rule gap on multi-claim hunks** | In `runs/v4-ao/ao-9076.json`, `E2` sent `:1106` directly to `investigator-opus`, which ran `TestZZProbeBootDuringReplacementDropped` (`starts=1, want 2`) and returned `breaks` (`F2`), even while noting *"hub ... could not be checked from this repo."* In `runs/v5-ao/ao-9076.json`, `E3` sent the exact same question to `investigator-sonnet`, which ran the probe (`starts=1 (PR promises 2)`) but returned `cannot_prove` (`reading`) over the same external-hub caveat. The leader did **not** escalate `E3` to Opus—despite using only **1 of 3** Opus slots and 7 of 14 calls—because `leader-prompt-v5.md:66` only mandates escalation on a top-3 claim or *"a hunk's only checked claim"*, and `H12` already had 3 other checked claims (`F0`, `F2`, `proven_safe`). | **High** |

### 1.3 Tally per Mechanism

Because several rows required two changes acting together (e.g., banning a cheap file-level dismissal *and* generating multiple claims on that hunk), the table below separates **primary attribution** (counting each of the 12 gained rows once by its decisive bottleneck) from **co-acting participation** (every row where the mechanism visibly contributed):

| Mechanism | Primary (of 12 gained) | Co-acting (of 12 gained) | Lost (of 1) | Notes |
| --- | :---: | :---: | :---: | --- |
| **M1: Hunk ledger (`{{HUNKS}}` + required `hunk_ledger`)** | **4** (`9086-C2`, `8720-C3`, `9076-C1`, `9036-C4`) | **8** (+`8720-C2`, `9095-C2`, `9036-C2`, `9055-C3`) | 0 | Cleanest single-factor wins: directly eliminated `never-looked` hunks and `found-then-dropped` folding across hunks. |
| **M3: Multi-claim-per-hunk + expanded invariants + no-folding** | **4** (`8720-C2`, `8832-C2`, `9055-C3`, `8764-C2`) | **10** (all except `9036-C4`, `8764-C3`) | 0 | Directly solved `wrong-question` near-misses where v4 already visited the file/function (`Atomicity`, `Limits and bounds`, `Ownership`/`Cleanup`, `Identity and totals`). |
| **M4: Ban on weak dismissals (`cited_guard`, existing tests)** | **3** (`9095-C2`, `9095-C3`, `9036-C2`) | **6** (+`9036-C4`, `8764-C2`, `8764-C3`) | 0 | Prevented v4's short 12–29 turn runs from dismissing whole files with 0–1 escalations. |
| **M7: Deeper dispatch / leader own probes / budget caps** | **1** (`8764-C3`, low-med conf.) | **5** (+`9086-C2`, `8720-C2`, `8720-C3`, `8764-C2`) | **1** (`9076-C3` via sonnet routing + escalation-rule gap) | Notice **4 of 12** gained rows (`9086-C2`, `8720-C2`, `8720-C3`, `8764-C2`) had `source: leader` with **no escalation row**—the leader ran its own probes. |
| **M6: Counterpart & converse prompt section** | **0** | **2** (`9095-C3`, `8764-C3`) | 0 | Helpful framing, but failed to rescue any of the 3 out-of-diff counterpart misses on t3code (`#15631`, `#17145`, `#29909`). |
| **M2: `--resume` follow-up on missing hunks** | **0** | **0** | 0 | **Never triggered** (`ledger_missing 0->0` on 26/26 runs). |
| **M5: Mutation proof + post-hoc validator** | **0** | **0** | 0 | **0** `safe` verdicts ever flipped to golden `breaks`. Both clear `golden-judged-safe` bugs (`ao-8714-C3`, `#15631`) were still called `safe` with `valid: true` mutation proofs. |
| **Harness hygiene (`clean_probe`, $8->$12 cap)** | **0** | **0** | 0 | No v4 run hit $8 (max $5.49 on AO) or failed on dirty probes; $12 only kept 4 heavier v5 AO runs from truncating. |

*(Also note `side_of` in the schema was used only twice across all 26 runs—`ao-9076` F3 minor and `ao-9036` F0 failing test—and on **0** of the 12 gained rows.)*

### 1.4 Why the Same Changes Did NOT Help on `t3code` (and Cost ~2.74x–3.06x More)

On the 13 shared `t3code` cases (8 escaped + 5 clean; the other 5 escaped cases were absent because `#14892` crashed on write and v5 hit its `$80` label stop at `$82.90`), v4 and v5 both scored **2/8** hits (`#21046`, `#29838`), while total cost rose from **$30.28** (v4) to **$82.90** (v5, **2.74x**). On the 5 clean PRs alone, cost rose from **$7.66** to **$23.47** (**3.06x**, up to **8.4x** on `clean-30834`).

*(Note on `#14892`: `run-v5.log` shows v5 actually produced a hit on `GitVcsDriver.ts:969` for `#14892` at $5.73, before failing to write the JSON due to a lone UTF-16 surrogate causing `UnicodeEncodeError`—so on 9 escaped cases both v4 and v5 hit the same 3: `#14892`, `#21046`, `#29838`.)*

Four concrete reasons explain the null recall lift and cost explosion on `t3code`:

1. **The v5 winners addressed AO's miss distribution, not t3code's:**
   - On AO (`miss-analysis-v4.md:56-64`), **15 of 26** misses (58%) were `never-looked` (12) or `found-then-dropped` (3). Hunk coverage + multi-claim + no-folding directly targets those two stages.
   - On the 6 missed `t3code` cases that v5 completed (`#27951`, `#15631`, `#17696`, `#29909`, `#9715`, `#17145`), **0 of 6** were `never-looked` or `found-then-dropped`. Every golden site had already been visited in v4. The sole `never-looked` t3code case (`#24760`) was never reached because v5 hit the `$80` stop.
2. **Mutation proof did not cure wrong-premise `safe` verdicts or out-of-diff counterparts:**
   - **3 of 6** missed t3code cases (`#15631`, `#17145`, `#29909`) were `looked-not-sent` in v4 with out-of-diff counterparts or converse behaviors. In v5, investigators produced **`valid: true` mutation proofs** on all three and **still** called them `safe`:
     - `#15631` (`E7`, sonnet, `use-thread-composer-state.ts:337`): mutated `item.status === "running"` to `false` (`valid: true`), proving auto-compaction sets `isCompacting = true`, without ever comparing the server's `/compact`-only refusal (`Orchestrator.ts:3941`, outside the diff).
     - `#17145` (`E3`, sonnet, `ThreadManagementService.ts:776`): mutated receipt replay / fiber survival (`valid: true`), never testing active-run refusal (`Orchestrator.ts:2568`, outside the diff).
     - `#29909` (`E4`, sonnet, `Orchestrator.ts:5739-5746`): mutated line 5745 (`valid: true`) to prove other notification kinds still queue—testing the exact converse of the golden (command notices starving).
   - A mutation test only proves that the mutated line is exercised by *the test the agent chose to write*. When the test encodes the wrong premise or omits the out-of-diff counterpart, mutation certifies the false `safe` verdict at 3x the price.
3. **Budget starvation on large PRs under hunk-ledger + mutation load:**
   - `#17696` had 48 hunks. v5's hunk ledger **actually surfaced the exact golden site** in `sites_over_budget[0]` (`Orchestrator.ts:4567`, *"lifecycle: restart continuation of a follow-up run inherits delegatedTaskId"*), which v4 had never asked about! But v5 spent **$10.02** on 8 earlier escalations and ran out of call budget (`sites_over_budget[3]`: *"the sonnet escalation was not sent because the USD budget ran out"*), leaving `:4567` uninvestigated.
   - `#9715` was the one partial step forward: v5 moved from silent to a `partial` (`F0` at the golden line `ThreadLiveEventCoalescer.ts:170`, raw size charged before projection—same family as the golden's burst before coalescing), while `#27951` (only 3 hunks) missed `archived`/`deleted` parent states that neither diff hunks nor invariant checklists name.
4. **Read-only checkout sandbox bug in `leader5.py` for `t3code`:**
   - `leader5.py:265-270` set `wroot = f"/{probe}"` for `ao` (with `claude-code.settings.v4go.json` `allowWrite: ["__PROBEROOT__", "__CALLTMP__"]`), but kept `wroot = f"/{probe}/.probe"` for `t3code` (with `claude-code.settings.v4.json` `allowWrite: ["__PROBE__", "__CALLTMP__"]`).
   - Consequently, on `t3code`, **in-place mutation was blocked by the sandbox**. The leader recorded **0** ledger `proven_safe` claims on t3code (vs **43** on AO) and delegated every safe claim to investigators. Investigators hit sandbox refusals (`#27951` `E0`: *"could not execute or mutate: commands required approval"*; `#9715` `E1`: *"sandbox denied running vitest"*; `#15631` `E3`: *"sandbox blocked reading..."*) or built expensive copy/preload workarounds (`.probe/mkcopy.ts`, `.probe/plug.ts`), triggering Sonnet->Opus escalation cascades (62.6% Opus spend on t3code v5 = `$51.89`, plus `$30.58` Sonnet). On clean PRs—where almost every hunk is safe—mandatory mutation proof inflated cost **3.06x** while adding 0 recall value (and raising clean-PR minor alarms from 3 to 5).

### 1.5 Ambiguities and Minimal Clean Ablation

**Where evidence is genuinely ambiguous:**
1. **Single-run stochastic variance:** Both v4 and v5 are 1 run per case. ADR 0068 notes that identical runs on one PR vary by +/-1 catch; `ao-8764-C2` and especially `ao-8764-C3` (borderline `partial -> found`) sit within single-run noise.
2. **Bundling of M1 (ledger), M3 (multi-claim/invariants), and M4 (ban on weak dismissals):** On `ao-9095` (C2, C3) and `ao-9036` (C2), v4 dismissed whole files via `NS5`/`NS2` and v5 both required hunk claims *and* banned `cited_guard`/existing-test dismissals. We cannot cleanly separate M4 from M1+M3 on those three rows without an ablation.
3. **Leader execution / subagents vs read-only hunk ledger:** On AO, 4 of the 12 gained rows were proven by the leader's own Go/TS probes (`9086-C2`, `8720-C2`, `8720-C3`, `8764-C2`) and 8 by executed subagent probes. We do not know how many of the 12 would be caught by **read-only** hunk-ledger + multi-claim prompts inside Wachiman (with zero `Bash` and zero subagents).

**Minimal clean ablation (do NOT run yet; cost estimated from run JSONs):**

Run on **AO Block A (9 cases)**—where all 12 gains and 1 loss occurred (v4 Block A total: **$18.12**, avg `$2.01`/case; v5 Block A total: **$53.46**, avg `$5.94`/case)—plus **t3code 5 clean PRs** (v4: **$7.66**, avg `$1.53`; v5: **$23.47**, avg `$4.69`) to track clean-PR cost and false-alarm inflation:

| Arm | Configuration | Question Settled | Est. Cost (1 run, 9 AO-A + 5 t3-clean) | Est. Cost (3 runs per ADR 0068) |
| --- | --- | --- | --- | --- |
| **A1** | `v4` prompt + **M1 (`{{HUNKS}}` + `hunk_ledger`) + M3 (multi-claim + invariant list + no-folding)**; keep v4 `cited_guard`, NO mutation proof, NO `--resume` | How many of the 12 gains come from ledger + multi-claim alone, at what cost? | ~$26–$34 (`~$2.50` AO-A + `~$1.80` clean) | ~$78–$102 |
| **A2** | **A1 + M4 (ban `cited_guard`/existing-test safe dismissals)**, NO mutation proof (unproven claims still sent; `safe` allowed only via executed check or honest `cannot_prove`—or in read-only mode, specific guard citation) | Does banning weak dismissals capture `9095-C2/C3` and `9036-C2` without mutation's 3x cost? | ~$34–$44 (`~$3.20` AO-A + `~$2.20` clean) | ~$102–$132 |
| **A3 (Product)** | **Wachiman read-only engine** (`patrol` or `detective`, no `Bash`, no subagents) + **M1 + M3 + M4-lite** (behind opt-in flag) | Does the read-only product engine capture the AO Block A lift directly, bypassing subagent/sandbox complexity? | ~$6–$16 (`~$0.40–$1.50`/PR from ADR 0067/0068 figures) | ~$18–$48 |

**Recommended order:** Run **A3 first** (cheapest, directly tests the product engine, ~`$18–$48` for 3 runs), and only run **A1/A2** (~`$60–$78` single-run) if A3 leaves a large gap against v5's 21/33 that would justify investigating a future sandboxed `squad` mode.

---

## Part 2: Consolidation into the Wachiman Product Engine

### 2.1 Architectural Constraints from Wachiman Code & ADRs

Reading `wachiman/src/` and `wachiman/docs/adr/` establishes four load-bearing constraints:
- **Strictly read-only model calls:** `src/providers/claude-code.settings.json` denies `Bash`; `src/providers/claude-code.ts:193` passes `--restricted`; `src/providers/types.ts:36` defines `NeutralTool = "read" | "glob" | "grep"`. Execution-based proofs cannot enter `patrol` or `detective` without breaking ADR 0001 / ADR 0009 / ADR 0034.
- **Stateless provider calls, dual-provider strict schema:** `src/providers/types.ts` has no session resume, and `src/providers/codex.ts:166-179` (`strictSchema`) requires every JSON Schema property to be `required` (no optional keys, no `anyOf`/`const`).
- **Opt-in rollout (ADR 0064) & mode budget/evidence bar (ADR 0067, ADR 0068):** New review behavior that changes findings or costs ships off by default behind `.wachiman.yml` (read from base commit, ADR 0049) or inside `detective` subject to ADR 0068's repeated held-out bar ($1.20/review ceiling, <=$10/extra catch).
- **Existing hooks already in place:** `src/engine.ts` already parses diff hunks (`annotateDiff` `:1011`, `commentableLines` `:993`, `patchSignature` `:2401`), enforces file-level batch coverage with a stateless retry (`batchGaps` `:886`, `:4015-4049`), validates structured citations against the checked-out head (`src/contracts.ts:199-223`, `src/verify.ts:48-50`), and gathers cross-file call-site evidence (`src/evidence.ts`).

### 2.2 Mechanisms to Consolidate (Smallest Scope First)

#### 1. Per-Batch Hunk Ledger (M1) — Highest Leverage, Smallest Scope
- **What it is:** Compute a deterministic hunk list `H1..Hn` (`path:start-end (hunk header context)`) for each batch's diff directly from `ReviewFile.patch` (zero language-server dependency—git's `@@ ... @@ <context>` header already covers Go/TS/Python/Rust; enclosing-AST names are an optional later enhancement). Embed `Hunks in this part:` in `buildBatchPrompt`, require `hunk_ledger` in the batch output schema (each hunk gets >=1 claim with `disposition: "finding" | "checked_safe" | "trivial"` and a `ref` or cited head guard), and audit coverage mechanically per batch.
- **Where it lives:**
  - New small pure module `wachiman/src/hunk-ledger.ts` (parallel to `wachiman/src/contracts.ts`): `parseBatchHunks(files: ReviewFile[])`, `HUNK_LEDGER_SCHEMA` (flat closed object with all keys required for Codex compatibility, no `anyOf`), `parseHunkLedger`, `checkHunkLedger(ledger, expectedHunks, lineCounter, warn)`, and `missingHunkFiles(files, ledger, expected)`.
  - `wachiman/src/engine.ts`: inject rendered hunks in `buildBatchPrompt` (`:5925`), extend `SCHEMA` (`:1618`) conditionally when the setting is enabled (the exact pattern `ctx.claims` already uses at `:6205`), run `checkHunkLedger` inside `checkOutput` (`:6230`), and feed files with uncovered non-trivial hunks into the existing stateless retry path (`batchGaps` at `:4015`, capping at the existing 1 retry—no `--resume` needed).
  - `wachiman/src/repo-settings.ts`: opt-in boolean under `review:` (e.g., `hunk_ledger: true`, off by default per ADR 0064) read from base commit.
- **Mechanical enforcement vs prompt:**
  - *Harness enforces mechanically:* (a) `H1..Hn` generation and injection; (b) schema validity (`HUNK_LEDGER_SCHEMA`, `minItems: 1`); (c) set-equality check that every `H<n>` appears in `hunk_ledger`—any file with missing hunk IDs triggers the existing stateless `batchGaps` retry (or logs a coverage warning if retry budget is exhausted); (d) for `checked_safe` dispositions, verify every cited `path:line` exists in head via `contracts.ts:citationProblem` (same deterministic check as `contracts[]` and `verify.ts`).
  - *Prompt asks:* Work hunk by hunk; classify comments/formatting/tests/runtime-neutral types as `trivial` (with non-trivial string-key caveat); never mark a hunk `checked_safe` without opening the protecting lines.
- **Risks:**
  - *Cost / output tokens:* Larger structured output on wide PRs (e.g. 60+ hunks). Mitigate by keeping `hunk_ledger` scoped to each existing batch (batches already cap diff size) and allowing 1-line `trivial` entries for pure test/doc/formatting hunks.
  - *Turn-limit pressure (`DEFAULT_MAX_TURNS = 40`):* Large batches with many non-trivial hunks may spend more turns; monitor `stopped === "turns"` rates in benchmarks.
  - *Minor-finding inflation:* v5 AO rose from 6 to 13 minor "other" findings alongside the +12 golden gains. Enforce existing `RULES` severity tests (`engine.ts:1699`) and consider keeping `verify: true` (ADR 0027) available for repositories that want stricter noise filtering.

#### 2. Multi-Claim Invariant Checklist + No-Folding Rule (M3)
- **What it is:** Pair the hunk ledger with two compact prompt additions:
  1. Walk a compact defect-invariant checklist per non-trivial hunk (`Ordering & lifecycle`, `Atomicity`, `Ownership`, `Limits & bounds`, `Cleanup`, `Error path & missing dependency`, `Concurrency`, `Shared state`, `Identity & totals`, `Rule in two places / sibling`, `Counterpart contract`) and record **each distinct plausible claim** on that hunk—explicitly stating that checking a hunk for one invariant settles nothing about another.
  2. Explicit **no-folding rule**: *"Report each distinct defect as its own finding anchored to its own hunk; never fold a second defect into another finding's body."* (Zero schema change; no `side_of` field.)
- **Where it lives:**
  - `wachiman/src/engine.ts`: alongside `FLOW_QUESTIONS` (`:1758`) when `hunk_ledger` is enabled, OR as an update to the `K9_UNITS` prompts in `wachiman/src/lenses.ts:20-82` (note `between`, `outside`, `twice` already cover many of these shapes, but currently lack explicit `Limits and bounds` across sources, `Ownership` of map/barrier cleanup in `finally`, and `Identity & totals` arithmetic/rounding consistency).
- **Mechanical enforcement vs prompt:**
  - *Harness enforces mechanically:* Existing finding deduplication (`dedupe` in `engine.ts:905`, keyed on `path + line + topic` so two distinct defects at different hunks/lines never collapse) and line-in-diff anchoring.
  - *Prompt asks:* Multi-claim enumeration per hunk and one-finding-per-defect separation.
- **Risks:**
  - *False alarms / minor-finding creep:* Recall-boosting checklists increased AO minor "other" findings from 6 -> 13 (though 0 were `likely-wrong`). Measure noise count alongside catches per ADR 0068 rule 6.
  - *Prompt length:* ~250 words (~330 tokens)—negligible against Wachiman's typical cached context (`docs/research/2026-12-02-priority-order-in-patrol.md` measured 1,900 prompt words as <1% of spend).

#### 3. Weak-Dismissal Guardrails in Both Reviewer & Verifier (M4-lite, Read-Only)
- **What it is:** Adopt the **non-proof discipline** from v5 without mutation testing:
  - In the hunk-ledger prompt: explicitly prohibit marking a hunk `checked_safe` based on (a) a sibling path doing the same thing, (b) existing tests that do not exercise the claimed trigger, or (c) restating the defect's own premise ("it refuses" / "it returns early" when refusing is the failure). Require `checked_safe` to cite the exact head `path:line` guard that blocks the specific claim; if the model cannot cite one, it must either trace to a finding or record an `open` contract (ADR 0009).
  - In `wachiman/src/verify.ts` (ADR 0027 verifier prompt): add the same three explicit non-disproof rules so the verifier cannot refute a real finding by citing a buggy sibling (like `ao-8714-C3`), an unrelated existing test (like `ao-9095`), or the defect's own premise (like `#25239`).
- **Where it lives:**
  - `wachiman/src/hunk-ledger.ts` (prompt block + citation check on `checked_safe` entries).
  - `wachiman/src/verify.ts` (verifier system/task instructions for `refuted` verdicts).
- **Mechanical enforcement vs prompt:**
  - *Harness enforces mechanically:* Every `checked_safe` entry's `cited_lines` (and every `refuted` disproof in `verify.ts`) must resolve to an existing file and line in head via `citationProblem` (`contracts.ts:199`). In `verify.ts`, an unchecked disproof already downgrades `refuted` to `inconclusive` (`ADR 0027` decision 3).
  - *Prompt asks:* Rejecting sibling-parity, unreached-test, and premise-as-guard arguments.
- **Risks:**
  - Without execution, a read-only model can still cite a real line that fails semantically (just as mutation still failed on `ao-8714-C3` and `#15631`). That is acceptable because the cost of this guardrail is near zero and it only removes obviously invalid shortcuts.

### 2.3 Mechanisms That Should NOT Be Consolidated (and Why)

| Mechanism | Why NOT to Consolidate |
| --- | --- |
| **Mutation proof (`proven_safe` / `mutation` evidence + validator)** | **0/12** gained rows came from mutation flipping a `safe` to `breaks`; failed on **both** clear `golden-judged-safe` bugs (`ao-8714-C3`, `#15631`) even with `valid: true` proofs; caused **2.35x–3.06x** cost explosion (especially on clean PRs); broke on read-only checkouts (`t3code` 0/0 ledger `proven_safe`); 82% validation failure rate on AO (59/72); requires writable checkout + `Bash` execution, violating Wachiman's read-only trust model (ADR 0001, `claude-code.settings.json`). |
| **`--resume` session follow-up for missing hunks** | Fired **0/26 times** across all AO and t3code runs. Breaks `ProviderAdapter` statelessness (`src/providers/types.ts`) and Codex compatibility. Wachiman's existing stateless `batchGaps` retry (`src/engine.ts:4015`) already handles incomplete batch outputs cleanly if a hunk is ever omitted. |
| **Nested leader + `claude -p` investigator subagents + `Bash` execution (in `patrol`/`detective`)** | Violates read-only hardening (`ADR 0001`, `ADR 0009`, `ADR 0034`); requires OS-portable bubblewrap/container sandboxing + per-language dependency prep (`go mod download`, `bun install`); Claude-Code-only (`--agents` has no Codex equivalent). Keep strictly deferred to a future opt-in `squad` mode (reserved in ADR 0067) **only if** the read-only A3 ablation proves execution is necessary for a large remaining recall gap. |
| **`side_of` finding schema field** | Used only twice across 26 runs (0/12 gained rows). Adds schema complexity (and Codex strict-schema boilerplate) for bookkeeping that a 1-sentence no-folding prompt rule handles cleanly. |
| **v5's `cannot_prove` escalation filter (only escalating top-3 or sole hunk claim)** | Directly caused the **1 lost row** (`ao-9076-C3`) while 2 Opus slots sat unused. In a future `squad` mode, any `cannot_prove` where the investigator already reproduced the symptom (e.g. `starts=1`, PR promises 2) should either escalate while slots remain or surface as a `low`-confidence `question` (Wachiman's existing confidence rule, `src/engine.ts:921`), rather than being silently dropped. |
| **Relying on prompt-only `Counterpart and converse` to solve out-of-diff bugs** | Keep the ~40-word reminder for free, but do not expect it to solve t3code's out-of-diff misses (`#15631`, `#17145`, `#29909`). Those require structural/static cross-file evidence (expanding `src/evidence.ts` beyond text-match called symbols to also surface symmetric counterparts / server handlers for client gates), which is separate work. |

### 2.4 Measuring That Consolidation Stays Working (Regression Benchmark)

Follow ADR 0068's rigor (repeated runs, noise tracking, explicit contamination ledger):

1. **Regression suite (development / non-regression check, explicitly marked *contaminated* for design):**
   - **AO Block A (9 PRs, 33 rows; focus on the 12 v5-gained rows + `9076-C3`):** Guardrail against regressions in hunk coverage (`9036-C4`, `8720-C3`), multi-claim coverage (`8720-C2`, `8832-C2`, `9055-C3`, `8764-C2`), no-folding (`9086-C2`, `9076-C1`), and non-dismissal (`9095-C2/C3`, `9036-C2`).
   - **t3code Clean PRs (5 PRs: `#26743`, `#27387`, `#29825`, `#30834`, `#33985`):** Precision and cost guardrail—must stay at **0 `likely-wrong` alarms**, track minor alarm count, and verify cost stays well below v5's 3.06x clean-PR blowup.
   - **t3code Escaped core subset (`#14892`, `#21046`, `#29838`, `#9715`, `#17696`):** Verify no regression on existing hits and test whether removing mutation-cost bloat lets `#17696` reach `Orchestrator.ts:4567`.
2. **Held-out admission suite (per ADR 0068 rule 2):**
   - Because AO Block A and the current 13 t3code cases were inspected during this attribution analysis, they are **contaminated** for admission decisions.
   - Before promoting `hunk_ledger` from opt-in to `detective` (or default), evaluate **3 runs per arm** against **fresh held-out cases** from the unused t3code escaped-bug catalogue (ADR 0068 notes 73 catalogued severity 3–5 bugs, only 18 converted to cases so far) and fresh merged `agent-orchestrator` PRs (like Block B was originally constructed).
3. **Metrics recorded per run:**
   - Golden catches (found / partial / missed) and unique catches vs `patrol` and `detective` (plus equal-cost repeated `patrol` control per ADR 0068 rule 3).
   - Mechanical hunk coverage (`missing_hunks` before and after retry; `%` of `checked_safe` citations passing `citationProblem`).
   - Noise (`likely-real` / `minor` / `unclear` / `likely-wrong` non-golden findings) and clean-PR alarm rate.
   - Cost per PR, cost per extra catch (ADR 0068 threshold: `<= $10`), and turn-cap / retry rates.
