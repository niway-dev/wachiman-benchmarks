# Focused Pullfrog replay

Pullfrog reported five confirmed product bugs across three public PRs. Wachiman independently found three of the five in blind local replays and made additional test and maintenance observations. The five known bugs were deliberately selected from Pullfrog findings. This sample measures recovery of known bugs and does not estimate either reviewer's overall recall.

| PR | Reviewed diff | Confirmed product bug | Pullfrog | Wachiman patrol |
| --- | --- | --- | --- | --- |
| [oRPC retry cancellation](https://github.com/middleapi/orpc/pull/2549) | 2 files, +50 −2 | Aborting during the retry delay reported the previous failure instead of the abort reason | Found | Missed |
| [Varlock concurrent resolution](https://github.com/dmno-dev/varlock/pull/1288) | 3 files, +68 −0 | Resolving metadata could make loading wait on its own in-flight promise | Found | Found, low confidence |
| [Reylo composite decoding](https://github.com/reylosql/reylo/pull/715) | 5 files, +158 −17 | Concurrent reads duplicate cached layouts, repeated aliases shift row fields, and a changed search path selects the wrong composite layout | Found all three | Found the first two |

- **oRPC.** The reviewed head throws the previous failure after the retry delay is interrupted. The fix returns the abort reason and adds an assertion for it. The other Pullfrog thread was a withdrawn refactoring suggestion. [Review](https://github.com/middleapi/orpc/pull/2549#discussion_r4685396977) · [Fix](https://github.com/middleapi/orpc/commit/5367e561d4665d9eb26c8ba09394ef874cfd375b) · [Wachiman JSON](2549.wachiman.json).
- **Varlock.** Both reviewers traced the cycle through `forEnv()`. The merged fix includes regression tests for both a direct and indirect self-wait. Wachiman separately caught that the duplicate-warning test checks uniqueness without requiring any warnings, so an empty list passes. This is a test weakness and is counted separately from product bugs. [Review](https://github.com/dmno-dev/varlock/pull/1288#discussion_r4523894446) · [Fix](https://github.com/dmno-dev/varlock/commit/8f93283571e7415115bc4319ff13c2c6b4c6ddbb) · [Wachiman JSON](1288.wachiman.json).

- **Reylo.** At `9f530ac`, both tools identified the shared-cache race and the collapse of repeated aliases. Wachiman missed that a named composite was resolved by its label instead of the result OID, which can swap values under a changed PostgreSQL search path. The follow-up published layouts atomically, preserved anonymous record field positions, and used the result OID. Wachiman's four remaining observations concern tests, comments, naming, or bundle contents and are outside the product-bug count. [Cache race](https://github.com/reylosql/reylo/pull/715#discussion_r4766005702) · [Repeated aliases](https://github.com/reylosql/reylo/pull/715#discussion_r4766005710) · [Wrong composite layout](https://github.com/reylosql/reylo/pull/715#discussion_r4766005692) · [Fix](https://github.com/reylosql/reylo/commit/dcc5fa1fad23855443732c41d138c704edc4e350) · [Wachiman JSON](715.wachiman.json).

## Reproduction and limits

The generated live inventories show zero live pairs. The separate JSONs are local reruns on the original reviewed commits, before the fixes. Each run completed with full changed-file coverage. The benchmark checked the findings against source and follow-up test changes. It did not execute the upstream test suites.

Use the `change.head.sha` and `change.base.sha` from each JSON to check out the corresponding historical branch and pass its base to `wachiman local`. These runs used Wachiman 1.24.0, Sonnet 5.5 high through the personal Claude subscription, patrol mode, and verification, memory and distributed repository context disabled. The local reviewer received no Pullfrog findings.

Estimated Wachiman API equivalent was $0.0579886 for oRPC and $0.199126 for Varlock and $0.5366527 for Reylo, $0.7937673 total. The actual runs used the existing subscription. Pullfrog per-review costs were not published in the captured reviews. The review footers identify DeepSeek Flash for oRPC (funded by Pullfrog for OSS), GPT-6.1 Sol for Varlock, and GPT-6.2 Sol for Reylo. [oRPC footer](https://github.com/middleapi/orpc/pull/2549#pullrequestreview-6045940607) · [Varlock footer](https://github.com/dmno-dev/varlock/pull/1288#pullrequestreview-5840533180) · [Reylo footer](https://github.com/reylosql/reylo/pull/715#pullrequestreview-6146275987).

[Live oRPC inventory](orpc-live/pairs.md) · [Live Varlock inventory](varlock-live/pairs.md) · [Live Reylo inventory](reylo-live/pairs.md).

## Detective replay

Detective recovered the same three known bugs as Patrol and raised confidence on the Varlock deadlock from low to medium. No additional product bug introduced by these PRs was confirmed.

| Reviewed PR | Known bugs: Patrol → Detective | API-equivalent: Patrol → Detective | Elapsed: Patrol → Detective |
| --- | --- | --- | --- |
| oRPC #2549 | 0/1 → 0/1 | $0.058 → $0.194 | 18.3 s → 17.1 s |
| Varlock #1288 | 1/1 → 1/1 | $0.199 → $0.708 | 57.1 s → 70.0 s |
| Reylo #715 | 2/3 → 2/3 | $0.537 → $1.189 | 170.7 s → 144.1 s |
| Total | 3/5 → 3/5 | $0.794 → $2.090 | 246.0 s → 231.2 s |

Detective flagged that Slonik and Bun's fallback still decode with the declared field order. Code inspection confirmed these paths bypass live layout lookup. This behavior predates the Reylo PR and represents a gap in the fix's driver coverage. Two other leads remain unconfirmed: stale Reylo layouts while a pool sees schema changes, and missed Varlock cache-hit reporting when a caller joins an earlier resolution. No upstream suites were executed.

The replays matched bases, heads, engine, model, effort, and local flags apart from mode. Claude Code changed from 2.1.333 to 2.1.336 between runs. All three completed with full changed-file coverage. Model calls rose from 3 to 12, and the API-equivalent estimate rose 2.63×. Usage went through the existing subscription. Elapsed time is one observation per mode.

[Detective oRPC JSON](detective/2549.json) · [Detective Varlock JSON](detective/1288.json) · [Detective Reylo JSON](detective/715.json).

## Opus 5.5 replay

On Opus 5.5, Detective recovered four of the five known bugs and Patrol two. Detective on Opus is the only arm that caught the oRPC cancellation bug. No arm caught the Reylo search-path bug.

| Reviewed PR | Sonnet Patrol | Sonnet Detective | Opus Patrol | Opus Detective |
| --- | --- | --- | --- | --- |
| oRPC #2549 | 0/1 | 0/1 | 0/1 | 1/1 |
| Varlock #1288 | 1/1 | 1/1 | 1/1 | 1/1 |
| Reylo #715 | 2/3 | 2/3 | 1/3 | 2/3 |
| Known bugs | 3/5 | 3/5 | 2/5 | 4/5 |
| API-equivalent | $0.794 | $2.090 | $1.261 | $4.263 |
| Elapsed, summed | 246.0 s | 231.2 s | 218.2 s | 276.9 s |

- **oRPC.** The `twice` K9 unit reported that an abort during the retry delay rejects with the previous server error and proposed throwing the signal's reason, which is the merged fix. Opus Patrol reported only a missing test.
- **Varlock.** Both Opus modes reported the self-wait as a blocker with medium confidence. Sonnet Patrol had reported it with low confidence.
- **Reylo.** Opus Patrol reported the cache race and missed the repeated aliases, which Sonnet Patrol had found. Opus Detective reported both. Both Opus modes also reported that Slonik and Bun's fallback still decode in the declared field order, the gap Sonnet Detective had flagged.

Each arm is one run, so a difference of one bug between arms is within the run-to-run variation measured on other benchmarks. The Opus runs used the same bases, heads, engine (1.24.0), effort (high) and local flags as the Sonnet runs, on Claude Code 2.1.336. All six completed with full changed-file coverage, 3 model calls in Patrol and 12 in Detective. Usage went through the existing subscription. No upstream suites were executed.

[oRPC Patrol](opus/2549.patrol.json) · [oRPC Detective](opus/2549.detective.json) · [Varlock Patrol](opus/1288.patrol.json) · [Varlock Detective](opus/1288.detective.json) · [Reylo Patrol](opus/715.patrol.json) · [Reylo Detective](opus/715.detective.json).

## Missed bugs and K9 candidates

Two of the five known bugs escaped most or all arms. Each is written here as a defect shape a new K9 unit could ask about. Neither candidate is designed, frozen or measured. Under the [rule for admitting a K9 unit](https://github.com/niway-dev/wachiman/blob/main/docs/adr/0068-a-k9-unit-joins-or-stays-in-detective-only-on-repeated-held-out-evidence-within-a-budget.md), a unit enters only on repeated runs over cases not used to design it, so these two cases can no longer test the candidates they inspired.

| Missed bug | Caught by | Shape | Question a unit would ask |
| --- | --- | --- | --- |
| oRPC: an abort during the retry delay throws the previous server error instead of the abort reason | 1 of 4 arms (Opus Detective, through `twice`) | A new cause reuses an existing exit. The change adds a way to stop (abort, timeout, cancel) and routes it into a branch written for another cause, so the caller receives that other cause's error or value | For every new way an operation can end, what exactly does the caller receive, and does it identify this cause? Compare it with what the same cause produces on the other paths (here: an abort during a request rejects with the abort error) |
| Reylo: a named composite is resolved by its type name, so a changed `search_path` selects another schema's layout | 0 of 4 arms | A name resolved through ambient state while an exact identifier is in hand. The code looks an entity up by a label whose meaning depends on session or environment (search path, working directory, current branch, locale, default namespace) and drops the id the source already supplied (here: the result OID) | For every lookup by name, what decides which entity the name means at run time, can that differ from build time or between callers, and was a stable identifier available and discarded? |

Notes for whoever designs them:

- The oRPC miss may not need a unit. `twice` already caught it once on Opus because the new test asserted the wrong error, and its first question (one rule in two places) fits the case. Repeated runs of the current units on both models would show whether this is a missing question or run-to-run variation.
- The Reylo miss is the stronger candidate: no arm on either model came close, and `outside` asks about valid but unexpected answers from outside without asking what resolves a name. Extending `outside` with that question is an alternative to a new unit and costs no extra call.
- Before either is designed, count how many escaped bugs in the existing catalogues have each shape. One case per shape does not justify a unit.

## Pullfrog rerun on Opus 5.5

Pullfrog reviewed the Reylo PR again, on Opus 5.5 with effort high and our own Anthropic key, in a private copy of the repository: the base commit as a single snapshot commit and the two original PR commits on top, with a byte-identical diff. It found one of the three bugs it had found originally on GPT-6.2 Sol.

| Arm | Cache race | Repeated aliases | Search path | Cost | Time |
| --- | --- | --- | --- | --- | --- |
| Pullfrog, original review (GPT-6.2 Sol) | Found | Found | Found | not published | not published |
| Pullfrog, rerun (Opus 5.5, high) | Found | Missed | Missed | $1.40 | 4.4 min |
| Wachiman Detective (Opus 5.5, high) | Found | Found | Missed | $2.20 | 1.9 min |

- The rerun posted one inline P1 finding, the cache race, with the same mechanism as the original thread.
- On the search path it reached the opposite conclusion from the original review: its summary calls reading the live layout by name "the one way" to order nested fields.
- The run used one agent in Review mode for 27 turns and dispatched no lens subagents. Its log reports 2.07M cache-read, 118k cache-write and 20k output tokens.
- One run per arm. The difference between the original review and the rerun mixes the model change with run-to-run variation.

## Pullfrog second run on GPT-6.2 Sol

On the same private copy and the same commit, we asked Pullfrog for a second review with GPT-6.2 Sol at effort high, on our own OpenAI key. The first rerun's review was already on the pull request and the agent read it, so this run is not independent of it.

| Arm | Cache race | Repeated aliases | Search path | Cost | Time |
| --- | --- | --- | --- | --- | --- |
| Pullfrog, second run (GPT-6.2 Sol, high) | Not reported: already flagged by the earlier review | Found | Found | $1.00 | 8.2 min |

- The agent's status says it found the earlier review's cache-race finding and looked at other failure cases instead, so the missing race is not a miss.
- It posted four P1 findings: the repeated aliases, the search path (naming the dropped result OID), and two that are not among the known bugs and that we have not checked. One: `to_regtype` needs `USAGE` on the schema, so a role that reads a composite through a view can get an error after its write committed. Two: the Slonik driver still decodes row values in build order, without the live layout. It also listed two non-blocking items about domains over domains and arrays of domains.
- It ran the repository's tests and started a disposable PostgreSQL 18 server to confirm findings: 76 shell calls in 7.0 minutes of agent time, against 14 calls in 3.5 minutes on Opus 5.5. No subagents in either run.
- Its log reports 138k input, 4.02M cache-read and 16k output tokens for the review, and no dollar figure; the $1.00 is the drop in the provider's credit balance after the run.
- The agent differs with the model (Codex here, Claude Code on Opus), so the two reruns do not isolate the model. A clean comparison needs a pull request with no earlier review on it.
