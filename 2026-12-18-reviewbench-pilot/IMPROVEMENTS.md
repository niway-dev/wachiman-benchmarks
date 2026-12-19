# ReviewBench pilot improvement plan

## One minute

**Fix the score breakdown and the lockfile check first.** ReviewBench credited **18 of 35 highs** (51.4%). The [pilot summary](README.md) reports 15 because its breakdown uses positions from a different list. Of the 17 uncredited highs, several describe defects Wachiman already explained. Apilix alone produced 12 of the 29 judged false positives from one deterministic dependency check. A blanket increase in context or a hard comment cap would address neither problem.

The 25 reviews produced 256 candidates (10.24 per PR). Grounded precision was 108/117 (92.3%), strict precision 108/256 (42.2%) and grounded recall 126/342 (36.8%). The judge accepted another 119 candidates as novel. These are one-run observations. Effort (S/M/L) and gains below are estimates ranked by expected benefit per effort. Counts in the gain column bound the opportunity, not a prediction.

| # | Weak point | Evidence | Root cause | Proposed fix | Effort | Expected gain | How to measure |
|---|---|---|---|---|---|---|---|
| 1 | Misidentified misses | 15 vs 18 credited highs | Index spaces mixed in analysis | Join the scored golden set and assert totals | S | Correct attribution for every PR | Replay to 18/35 and 126/342 |
| 2 | Lockfile noise | 14 of 54 Apilix comments, 12 FPs | One alert per unreachable package | Explain missing roots and group descendants | S–M | Up to 12 fewer FPs here | Two roots retained, zero descendant alerts |
| 3 | Rejected hunk labels | 162 drops, 55 final gaps on affected PRs | Prompt displays a label, parser accepts only ID | Accept an exact rendered label too | S | Recover valid claims, avoid some retries | First-pass coverage, retries and cost |
| 4 | Questions and weak refutations | 4 of 5 templated questions judged FP | Unresolved premises reach publication | Resolve named evidence before asking | M | Fewer avoidable questions | FPs and useful questions retained |
| 5 | Missed contracts and repeated symptoms | 15/17 misses need context by label, several already described | Local anchors and no required producer/consumer check | Trace selected contracts and cite related sites | M | Better evidence, fewer repeated explanations | Distinct defects and credited highs per PR |
| 6 | Security and performance blind spots | Macro recall 24.0% and 12.5% | Risk checks lack specific boundary and cost prompts | Test narrow questions in existing pass | M | More actionable category findings | Paired macro and micro recall, FPs |
| 7 | Large-review cost and rename coverage | EmDash $8.22, 405/406 reviewed | Many batches and ambiguous no-patch prompt | Distinguish renames and measure stage cost | M | Fewer skips, identifiable savings | Rename fixtures, partial rate, cost per high |

**Evidence convention.** Observations below come from [scoring totals](data/scoring/results.json), [per-candidate judgments](data/scoring/results.details.json), [raw reviews](data/reviews/) and static reads of the frozen PR heads. Engine references use [Wachiman c9edc4a3](https://github.com/niway-dev/wachiman/tree/c9edc4a3), the `main` commit the pilot ran. It still reports version 2.0.0-beta.4 but is 11 commits past that tag; every review carries the stage `attribution` added after it. ReviewBench references use [5aab619](https://github.com/review-bench/ReviewBench/tree/5aab619). G, T and C are zero-based indices in `golden/<pr_key>.json` findings, `corpus/test/findings.json` and the PR's candidate array respectively. A judge label is evidence about scoring. The model's reasons for overlooking a fact are hypotheses unless recorded. No PR code, reviewer or judge was run for this audit.

## 1. Reconstruct recall from the same records the judge read

**Verified.** [judge.sh](scripts/judge.sh) supplies `--golden ./golden`. ReviewBench `scripts/eval/eval.ts:522–544` distinguishes one scored match from every covered index. `scripts/eval/scorer.ts:291–318` filters the golden records by severity and truth for recall. The test list omits records present in the judge's list. For example Apilix T13 (missing Electron bridge) is G19, while T19 (wrong S3 keys) is G25. C24 covers G19. Looking up 19 in T gives credit for the wrong bug. The same mistake marks three real hits as misses elsewhere. The engine emits review findings, not golden IDs (`src/engine.ts:4970`). This error belongs to downstream analysis.

| Breakdown | Original reconstruction | Scored set |
|---|---|---|
| Highs covered | 15/35 | 18/35 |
| Highs missed needing context | 18/20 | 15/17 (12 related files, 3 broader) |
| Apilix highs | Six listed misses, ten highs total even in T | 4/10 covered, 6 missed |
| Apilix credited | Wrong S3 keys appear covered | G1, G2, G6, G19 |

**Recommend** reconstructing by PR key, taking the union of all `covered_golden_indices`, then intersecting with `tp_fp == "tp"` and the requested stratum. Assert each PR against `per_pr`. This requires preserving the exact judge inputs, including exclusions. **Alternative** use aggregate scores alone. They avoid index errors but cannot tell a missing defect from a duplicate. Keep an independent semantic audit alongside the frozen score. Never silently regrade it.

## 2. Report the missing dependency roots once

**Verified.** [Apilix](data/reviews/cmik_apilix-12.json) C40–53 are 14 engine-authored `fix/security` alerts. C40 at `server/package-lock.json:122` (bcryptjs) matched G18. C43 at 711 (jsonwebtoken) was a novel TP. Both names appear at 13 and 18 in the root lock entry and neither in `server/package.json`. G0 describes essentially the same mismatch as G18. No server import of either package was evident in the head. The dependency drift is real, but a startup crash or a particular npm exit code needs separate proof.

`src/lockfile-check.ts:270–298,355–367` uses the actual manifests as roots, walks reachable names, then emits once per new unreachable entry. Its text at 28–31 also claims no other package depends on the entry. That stronger claim is false for the 12 descendants below. `src/engine.ts:4909–4912` appends these findings after verification by design. A better model cannot remove them.

| Novel FP candidates | Lock lines and packages | Why the claim fails |
|---|---|---|
| C41, C42 | 155 buffer-equal-constant-time, 359 ecdsa-sig-formatter | Both required by jwa at 744–746 |
| C44, C45 | 739 jwa, 750 jws | jws requires jwa at 756, jsonwebtoken requires jws at 717 |
| C46–52 respectively | 760 lodash.includes, 766 lodash.isboolean, 772 lodash.isinteger, 778 lodash.isnumber, 784 lodash.isplainobject, 790 lodash.isstring, 796 lodash.once | Direct dependencies of jsonwebtoken at 718–724 |
| C53 | 1085 semver | Required by jsonwebtoken at 726 |

**Recommend** diffing each lock workspace's declared roots against its manifest, naming both missing packages and the affected subtrees. Collapse only descendants with a proven parent path. Keep independent orphans, cycles without a root, and install-script changes visible. Name-only resolution can conflate versions and aliases, so ambiguous edges need conservative wording and fixtures. **Alternative** change the wording alone to “unreachable from declared roots.” It fixes the false assertion cheaply but still asks a maintainer to triage 14 symptoms. Preserve the engine-only verifier bypass in `docs/features/verify.md`.

The other 40 Apilix comments include repeated documentation and implementation symptoms, e.g. C24/C31 on S3 and C3/C33 on conflicts. `src/engine.ts:1080–1096` deduplicates by path, line and topic. Test grouping related evidence for display while retaining separate fixes. A global top-N cutoff could lose C24, a credited high. Across the pilot 121 of 134 `consider` comments were judged TP, including 52 matched TPs. Every candidate had a positive line, so the line-1 fallback in [the converter](scripts/to_reviewbench.py) explains none of this run.

## 3. Preserve valid ledger entries without trusting arbitrary suffixes

**Verified.** Count only `execution.notices` containing `Dropped hunk ledger entry for unknown hunk`. All 162 have an `H<number>: ` prefix. The original counts include four unrelated citation downgrades. Repeated attempts can mention the same hunk twice.

| Review | All notices | Unknown IDs | Final covered hunks | Reviewed / expected files |
|---|---:|---:|---:|---:|
| nebula 224 | 99 | 98 | 131/176 | 69/69 |
| emdash 2 | 40 | 37 | 831/831 | 405/406 |
| apilix 12 | 20 | 20 | 22/32 | 21/21 |
| Mcp-Docker 29 | 7 | 7 | 7/7 | 8/8 |

`src/hunk-ledger.ts:85,130–139` permits a string and shows `H1: client/src/utils/sync/httpAdapter.ts:+1-62` in the prompt. Lines 198–202 trim and compare the entire value against bare IDs. Lines 314–338 combine attempts by path and ranges. `src/engine.ts:4696–4711,7389–7400` allows one retry for missing files or hunks. A ledger gap alone does not mark a file unread. The notices do not preserve discarded claims, so neither their validity nor a recall loss can be inferred.

**Recommend** mapping the exact label rendered for that call, minus the bullet, back to its ID before existing claim and citation validation. Reject wrong paths, ranges, headers, unknown IDs and ambiguous matches. This deliberately misses near-matches. Test deletions, colons in paths, duplicates and retry-local numbering. **Alternative** constrain the schema to an enum per call. Stronger prevention, but large dynamic schemas need provider compatibility and cache measurements. A prefix-only split risks attributing evidence to the wrong file. Replay synthetic entries and log normalized counts separately from outright drops.

## 4. Check the consequence, not just the cited statement

**Verified.** The verifier recorded 217 supported, 21 inconclusive and five refuted candidates. Among the 29 judged FPs, ten were supported, six inconclusive and 13 unverified (12 lock alerts plus the renderer test). Dropping every inconclusive finding would also remove 15 judged TPs. `src/verify.ts:328–347,529–546` requires a checked head disproof to drop a defect and degrades inconclusive reports. `src/hunk-ledger.ts:287–302` promotes specific severe unresolved claims to questions before verification (`src/engine.ts:7761–7763`). Four of five candidates with that template were judged FP, all in EmDash. Of all 14 question-topic candidates, ten were judged TP.

### Remaining 17 judged false positives

Together with the 12 lock entries in `2 this accounts for all 29. **Matched** means the selected golden was labeled FP. Its `tp_fp_justification` can address a different claim. **Novel** cases have no classifier rationale in the details file. Those assessments are inferences from the submitted text and code, with disputed cases marked explicitly.

| PR and candidate | Label | Assessment and evidence |
|---|---|---|
| Codebase-Conversion 1 C2 | Matched G22 | Disputed. Copilot is an intentional default, but `devcontainer.json:56` plus `convert.py:42` can override a user's file choice. The golden defends the alias, not precedence. |
| Same C11 | Matched G8 | Disputed. The rejection addresses parent-directory traversal. `fetcher.py:81–84` checks member names before extraction. The candidate concerns archive links, a different mechanism. Check the runtime extraction policy. |
| Same C12 | Matched G45 | Conditional supply-chain risk. HTTP inputs at `fetcher.py:41–44` are real. Show which fallback reaches compilation and execution, including trust assumptions, before claiming impact. |
| figlet-comment-generator 32 C3 | Matched G1 | Missing alias at `publish-figprint.yml:254` does not demonstrate a broken command. The label cites executable-name fallback and case-insensitive lookup. |
| gimmes 468 C0 | Matched G3 | Intent mismatch. `staleness.py:72–79` tests volume level. The label says the strategy deliberately changed its definition. A different desired signal needs a requirement. |
| PROTRIDER 10 C13 | Matched G12 | Missing trust boundary. `pipeline.py:62,448–452` reloads a local checkpoint. An outside writer to that output directory is assumed. |
| disaster-ninja-fe 1230 C3 | Matched G10 | Disputed. Synchronous mocks can be fine, but `GenericRenderer.test.ts:45–53` checks disable without enable. Removing enable could pass. The label rebuts timing only. |
| chronicle 14 C2 | Matched G5 | Incomplete recovery analysis. `retention.rs:98–116` removes rows after deletion errors. The label identifies a later orphan sweep. Demonstrate failure after recovery or narrow the claim to delayed cleanup. |
| ForgeMap 106 C4 | Matched G5 | Generic policy concern. `main.css:9` loads remote fonts, but there is a fallback and no established project prohibition or measured failure. |
| agents-config 1 C1 | Novel | `install.sh:496` copies shared files. The candidate expressly leaves parser compatibility unverified. Copying alone shows no malfunction. |
| emdash 2 C5 | Novel | Question about login mode. `auth/mode.ts:45–46` returns passkey for non-external mode. No demonstrated redirect for that case. |
| Same C9 | Novel | Client regex accepts double slashes, but `api/schemas/menus.ts:11–16,38,50` checks `isSafeHref` and `utils/url.ts:19` rejects them. Menu links also differ from redirects. |
| Same C25 | Novel | Sitemap question. `api/handlers/seo.ts:134` returns the expected collections envelope. No failing collection shown. |
| Same C27 | Novel | `menus/index.ts:239` sanitizes bare relatives. Write validation uses the same predicate (`utils/url.ts:38–47`). A legacy-data regression would need evidence. |
| Same C28 | Novel | Token envelope question at `cli/commands/login.ts:92`. `api/error.ts:37–42,94ff` wraps success in data. A flat error does not contradict that. |
| Same C29 | Novel | Device-code question at line 279 repeats the same unresolved success-wrapper premise. Check both callers together. |
| wirechat 183 C3 | Novel | Disputed. `WirechatServiceProvider.php:205,241` gates this dispatch and `Chats.php:244–257` clears IDs. The universal claim about other refresh paths needs proof. Pagination reset is independently plausible. |

**Recommend** passing the named missing definition and its caller to the existing verifier when available, asking for both a trigger and a consequence after guards or recovery. Bound snippets per review. Extra context can crowd out other evidence, so track checked cross-file citations and supported FPs. **Alternative** hide unresolved questions. This conflicts with the checked promotion decision in `docs/features/patrol.md` and the fail-open, checked-disproof decisions in `docs/features/verify.md`. Preserve questions in the primary score and show a separate diagnostic slice. Do not tune away the disputed cases solely to match the judge.

## 5. Trace missing contracts and distinguish them from matching failures

**Verified.** Related-file highs scored 16/28, broader-context highs 1/4 and diff-only highs 1/3. Thus 32/35 highs already need context by label. The 15/17 concentration among misses alone does not establish worse cross-file performance. CrabTrap C2, Apilix C3 and C32 describe the uncredited defect from another file. Apilix C13 explicitly covers both switch and create, and translator-ingests C0 names the Neutral trigger. These are not evidence that the reviewer lacked access.

`src/prompt-v2.ts:70–80` (`reviewTaskV2`) tells Patrol to read other parts' files to confirm a finding but report only on its own part's files. `src/questions/index.ts:21–38` selects seven added-line checks. Neither guarantees that every new action has an implementation or that a mock matches the real API. **Hypothesis** a short obligation to trace the changed value would expose more omissions. The results lack a complete read trace. We cannot attribute any individual omission to truncation or to a particular rejected candidate.

**Recommend** a bounded question in the existing call for a new state mutation, adapter, parser or API invocation. Follow one representative input from producer through guard to effect. Check the real type behind a mock, a matching delete for a new write, or a field's writer and reader. Cite both endpoints and consolidate callers under one defect when the fix is shared. This adds reading and may invite speculative symmetry complaints. Require a reachable consequence. Track unique failures alongside official coverage and count lost genuine hits.

**Alternative** sweep all consumers or add another reviewer. This reopens the used-definitions-first decision in `docs/features/context-graph.md` and the single primary call decision in `docs/features/patrol.md`. Neither the small sample nor the anchor mismatches justify that cost. Keep shared local/CI behavior (`docs/features/review-core.md`), read-only head handling and opt-in experiments (`docs/architecture.md`).

## 6. Target security boundaries and repeated work

**Verified.** These are the two lowest defined macro recalls. The macro figure averages eligible PRs. It is not a percentage of the pooled golden count.

| Category | Macro precision / recall | Micro precision / recall | Covered / goldens |
|---|---|---|---|
| Security | 50.0% / 24.0% | 63.6% / 40.7% | 11/27 |
| Performance | 100% / 12.5% | 100% / 18.2% | 2/11 |

Six of 16 uncredited security records are in Mcp-Docker. C0 already reports optional PKCE (`internal/auth/session.go:111`) despite G0 being uncredited. Apilix C20 describes residual credentials despite missed G36. Count these separately from missing checks. For performance, both node-postgres `diagnostics.js` helpers (pool line 32 and client line 28) treat an undefined subscriber flag as enabled. Their comments document a compatibility choice. Extra work is plausible, its magnitude unmeasured. Two labels can represent one trade-off.

**Hypothesis and recommendation.** Extend the added-line selectors (`src/questions/index.ts:10–38`, engine injection at `src/engine.ts:7070,7171,7267`, with `selectQuestions` at `7132,7212,7543`) separately. For authentication and storage, trace who controls the input, where it is checked and which operation consumes it. For queries, loops and instrumentation, compare work per request or item against base and identify a supported workload. The existing redaction and wait checks cover narrower risks. More questions may generate generic alarms. Require evidence of a reachable boundary or repeated operation, and report both raw and manually consolidated outcomes. **Alternative** add always-on specialists. They spend on irrelevant PRs and would require the held-out repeated evidence specified in `docs/features/patrol.md`. Two performance matches are too few to infer stable precision.

## 7. Separate spend from incomplete review

**Verified.** EmDash cost $8.217 of $24.908 estimated review spend (33%). Its 15 batches sum to $7.089 (retries included), escalation to $0.768 and verification to $0.361, which accounts for the full $8.217. What stage accounting lacks is the split between first attempts and retries, and between the lead and specialists. `execution.stop` was `complete`. The one skipped path, `packages/core/src/astro/routes/api/media/file/[...key].ts`, was a Git R100 rename from `[key].ts`. The separate binary entry was `.agents/skills`. Both [review.sh](scripts/review.sh) and `src/config.ts:299` default to **$10**. A $3 cap is an unrun alternative.

`src/connectors/local-git.ts:274–278,309–327` retains rename metadata but produces no patch without a hunk. `src/engine.ts:1229–1235,6976` describes missing patches as binary or too large and allows an unreadable skip. **Hypothesis** the generic message contributed. The artifact cannot establish an actual failed file read. A filename can change routing even for identical bytes.

**Recommend** rendering old and new names plus an explicit rename-only reason and asking for a routing/import check. Test a literal bracket path, an inaccessible file and a real binary. More reads may add cost. Preserve a skip when evidence is unavailable. Instrument retry and stage spend before reducing effort. **Alternative** reduce effort on selected batches or lower the cap. This risks cutting coverage, so measure separately against the same heads. [Martian models](../martian/models.md) recorded 44 vs 52 High+Critical hits for Sonnet medium vs high on v1.9.0. [Martian history](../martian/history.md) shows 50–54 across three high runs. Different corpus, versions and scoring prevent transferring those effect sizes.

## High-severity audit

Rows 1–20 reproduce the original suspect list. Row 21 restores the omitted miss. Matching the full messages within each PR gave one unique G record for each T row. **Four credited** rows and **17 uncredited** rows follow. “Reported” means the submitted comment already explains the mechanism, even if the scorer did not credit that exact record. “Should” is an engineering judgment. File names below refer to the named PR's head, with directories shortened where unambiguous.

| # | PR · T → G | Head evidence and necessary context | Should Wachiman catch it? Which change helps? |
|---|---|---|---|
| 1 | AY2526S2-CS2103T-W14-3/tp 152 · T0 → G0 | `AddressBookParser.java:86` reaches `DeleteNoteCommand.java:35–37`, which only returns success. The command did not change between base and head, despite the diff-only label. | Useful, secondary. A pre-existing stub becomes relevant when notes persist. `5 trace the delete path once with row 2. |
| 2 | Same · T1 → G1 | `Model.java:178` and `ModelManager.java:285–289` expose set, while `AddressBook.java:95` has remove with no corresponding model operation. | Yes, one missing end-to-end capability. `5 compare parser, interface and implementation. Do not count two independent fixes by default. |
| 3 | DisciplinedSoftware/Codebase-Conversion 1 · T3 → G3 | `hybrid.py:165–172` strips lines starting with a C comment. At 215–225 only the routine marker starts translation. The supplied comment-prefixed f2c signature loses that marker. | Yes for that input shape. C24 flags invalid copied C, a different failure. `5 walk a representative input through both stages. Actual f2c output frequency untested. |
| 4 | Same · T14 → G33 | The pasted log shows an apt signature failure and a generated step without cleanup. Head `.devcontainer/Dockerfile:7–11` already removes the Yarn source. | No confident head defect. A historical failure is credible, but its link to this revision is unresolved. `1 flag for reproduction with matching generated Dockerfile and CLI version. |
| 5 | NCATSTranslator/translator-ingests 336 · T8 → G9 | `gtopdb.py:331–332,411–413` breaks on Neutral or null. Grouping by Action at 97–100 normally drops nulls before this loop. | Reported. C0 explicitly names Neutral and matches G0. C1 flags null loss. `1 group duplicate triggers, `5 check reachability before asserting null reaches the break. |
| 6 | PierreJanineh/TechDebtMCP 135 · T0 → G0 | `handlers.ts:437–454` accepts a path. Base already reads it. The PR adds stat and a size check on that same path. Relative paths do not skip the size check. | Conditional policy concern, not a demonstrated new bypass. `6 establish the permitted root and caller trust before escalating. Normalization alone cannot enforce containment. |
| 7 | ardevd/jadx-collaboration 3 · T1 → G1 | `Plugin.kt:582–584,640–646` assigns in a loop, asserts non-null before scheduling and shows no later reassignment. The callee at 392 requires non-null. | Unproven. Capture of a mutable local alone does not establish a runtime null. `4 require compiler evidence with the project's Kotlin version before calling it a build failure. |
| 8 | brexhq/CrabTrap 15 · T11 → G20 | `AuditTrail.tsx:113` fetches details, `internal/admin/api.go:1046–1048` rejects a nil store before 1083, `cmd/gateway/main.go:223–224` wires it conditionally. | Yes, reported precisely by C2 as novel TP. `1 audit cross-file matches. No extra discovery pass needed. |
| 9 | brianc/node-postgres 3650 · T8 → G23 | `packages/pg-pool/index.js:3` requires diagnostics, while `package.json:46–48` lists only index and esm. | **Credited C0.** Yes. `1 retain as a packaging regression case. |
| 10 | cmik/apilix 12 · T0 → G0 | `server/package-lock.json:13,18` names two absent manifest roots. G18 covers the same drift. | Yes for drift. C40/C43 flag both entries but omit a clear root explanation. `2 group and name them. Do not promise an install failure without testing. |
| 11 | Same · T3 → G3 | `syncEngine.ts:49,68` reads lastSynced. `WorkspaceManagerModal.tsx:290,303,325` builds configs without a writer. | Yes, reported by C3 at the producer and C33 in docs. `1 audit the alternate anchor, `5 preserve both endpoints. |
| 12 | Same · T13 → G19 | `s3Adapter.ts:27–31` requires the bridge. Neither `electron/preload.js` nor `electron/main.js` supplies the binding or handler. | **Credited C24.** Yes. `1 preserve as a cross-file positive control. |
| 13 | Same · T21 → G27 | `WorkspaceSwitcher.tsx:46–47` reads then switches. `store.tsx:646–670` cancels the old 300 ms save. | Yes, reported at the shared effect by C13, credited G6. `5 list this caller with the common fix. |
| 14 | Same · T22 → G28 | `WorkspaceManagerModal.tsx:67–68` dispatches the same switch without flushing the old workspace. | Yes, same C13 mechanism. `5 include the modal as a second regression path, not a new alert. |
| 15 | Same · T27 → G33 | `WorkspaceSwitcher.tsx:60–62` persists the new empty workspace, then creates it. That write does not flush the old one. | Yes, C13 explicitly includes create. `5 test creation inside the debounce window alongside switches. |
| 16 | k1LoW/gh-copilot-review 9 · T6 → G11 | `cmd/root.go:47,73–79` minimizes before returning fresh. `internal/github/github.go:158–174` minimizes Copilot reviews without a freshness exclusion. | **Credited C0.** Yes. `1 retain as a side-effect ordering control. |
| 17 | konturio/disaster-ninja-fe 1230 · T0 → G0 | `GenericRenderer.ts:231–240` calls a layer with strings. `logicalLayerFabric.ts:299` stores the atom. `logicalLayer.ts:40` and [core-v2 3.1.4 declarations](https://unpkg.com/@reatom/core-v2@3.1.4/build/types.d.ts) require a transaction for the reducer. The test substitutes a function cast to any at line 19. | Yes. `5 compare the mock to the real declaration and action dispatch. The local dependency patch changes v3 atom typing. Exact runtime failure untested. |
| 18 | scotthamilton77/agents-config 1 · T1 → G1 | `src/user/.gemini/GEMINI.md.template:6–10` uses inline imports. [Gemini CLI documents imports](https://geminicli.com/docs/cli/gemini-md/) including relative paths. | No categorical rejection. The premise that Gemini lacks imports is too broad. `4 verify this exact syntax and installed layout for the target version. |
| 19 | Same · T2 → G2 | `src/user/.claude/AGENTS.md.template:7–11` embeds references in prose. [Claude Code documents inline references](https://code.claude.com/docs/en/memory) in CLAUDE.md. | No demonstrated failure from prose. The entry file and installation chain are a separate question. `4 require a failing resolution example. |
| 20 | simnaut/emdash 2 · T3 → G4 | `packages/auth-atproto/src/routes/setup-admin.ts:56–60` passes the request origin into the OAuth client. C12 names the public-origin helper and proxy consequence. | **Credited C12.** Yes. Login and callback also scored G0/G1. `1 retain all three as sibling controls. |
| 21 | cmik/apilix 12 · T19 → G25 | `WorkspaceManagerModal.tsx:227–228` writes accessKeyId and secretAccessKey. `s3Adapter.ts:35–36` reads keyId and secret. The missing bridge masks this second defect. | Yes, reported by C32 at `WORKSPACES.md:285` with both code locations. `1 audit the match, `5 prefer a code anchor when the batch owns one. |

## Next run

1. **Replay scoring analysis before spending.** Pin both revisions, full base/head pairs, reviewer and judge settings, converter version, golden hash and prompt hashes from `eval_config`. Preserve the ordered filtered golden records or their IDs with each run. Assert candidate order, message, path and line. Fail on missing PRs, out-of-range indices or a mismatch with each PR's overall and high coverage. This audit reproduced the per-PR totals for all 25.
2. **Keep official and diagnostic results separate.** Report strict, grounded and augmented scores, per-category macro and micro denominators, high coverage, comments per PR and FPs by source. Retain every candidate for the official conversion. Separately record unique defect, alternate anchor, duplicate trigger, disputed label and evidence needed. Review those adjudications blind to the arm. Never feed test labels to the reviewer.
3. **Add offline regression checks first.** Use hand-built lock graphs, malformed and exact hunk labels, pure renames and positive/negative wrapper examples. Preserve true orphan alerts, invalid-ID rejection, head citation validation and genuine unresolved questions. Capture final and first-attempt hunk coverage, drop reasons, retries, stage dollars, verifier outcomes, file skips and stop reasons independently. Attribute cost to retries only with attempt-level measurements. Track file-level anchors before conversion.
4. **Compare isolated arms on identical inputs.** Keep Sonnet 5.5 high, verifier, $10 cap, queues and Sonnet 5 judge fixed. Pair baseline with one change at a time. Start with deterministic fixes, then evidence questions, then targeted category prompts. Record all attempts and judge token use including matcher calls. Keep the adaptive-thinking compatibility setting. A $3 stress arm answers a separate budget question.
5. **Decide on repeated evidence.** Run three paired repetitions when funded and show ranges, wins/losses by PR, median and p90 spend, cost per high, and partial reviews. Report sensitivity without Apilix and EmDash. Require no lost positive controls or new invalid ledger accepts, fewer descendant FPs, and no systematic loss of high coverage for noise reductions. For recall changes require new independently validated defects on held-out PRs before changing defaults. Keep uncertainty explicit when one repository drives the result.

