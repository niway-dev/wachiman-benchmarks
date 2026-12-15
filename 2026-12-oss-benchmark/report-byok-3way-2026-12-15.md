# 3-Way Public BYOK Benchmark: Wachiman v2 (Sonnet 5.5 vs Opus 5.5) vs Pullfrog BYOK (Opus 5.5)

- **Date:** 2026-12-15
- **Sample:** 15 stratified public OSS PRs (`manifests/2026-12-pub-track3-pullfrog-byok.tsv`) across 8 OSI-licensed repositories (MIT, Apache-2.0, AGPL-3.0) and 4 languages (TypeScript, Go, Python, Rust): **5 Small**, **5 Medium**, **5 Heavy**; **12 Mode 1 (`representative`)** + **3 Mode 2 (`target` escaped bugs)**.
- **Execution environment:** 24 isolated public GitHub Actions replay repositories (`csdev19/bench-wm-*`, `csdev19/bench-wm-opus-*`, `csdev19/bench-pf-*`), byte-identical `base/<id>..head/<id>` diffs, upstream CI stripped, all 3 arms billed directly to `ANTHROPIC_API_KEY`.
- **Exact arms & models (verified from Actions `wachiman-cost` and Pullfrog logs):**
  1. **`wachiman-v2-sonnet`:** Wachiman `v2.0.0-beta.4` shipped defaults — `claude-sonnet-5-5` (`effort: high`) for Patrol, Adaptive Squad Lead & Specialists; `claude-sonnet-5-5` (`effort: medium`) for Verifier.
  2. **`wachiman-v2-opus`:** Wachiman `v2.0.0-beta.4` with `model: claude-opus-5-5`, `effort: high` for Patrol, Adaptive Squad Lead & Specialists; default `claude-sonnet-5-5` (`effort: medium`) for Verifier.
  3. **`pullfrog-byok`:** Pullfrog `0.1.186` (`pullfrog/pullfrog@v0`) invoked via `@pullfrog review this pull request --model=anthropic/claude-opus-5-5 --effort=high`.
- **Judging:** Strictly blinded shuffled packets (`0` blinding leaks verified by `detectBlindingLeaks`), judged by **two independent model families** across all 15 PRs (51 paired findings):
  - **Primary judge:** `claude-sonnet-5-5` (`effort: high`, `$1.39` total)
  - **Cross-family second judge:** `gpt-6.3-astra` (`effort: high`, 15/15 PRs, `skipped=0`)
  - **Inter-judge agreement:** **92%** High-vs-non-High · **88%** Real-vs-Noise · **78%** exact verdict.
- **Machine-readable analytics:** [`results-byok-3way-2026-12-15.json`](./results-byok-3way-2026-12-15.json).

> **Methodology rule:** `representative` (Mode 1, 12 blind consecutive PRs) and `target` (Mode 2, 3 escaped-bug stress-tests) are reported in separate sections and NEVER blended into a single headline score.

## Key Disclosures & Limits

1. **Pullfrog `@pullfrog` mention routing:** Pullfrog `0.1.186` logged `mention runs on the standard tier` on every PR, running on fixed `tier: standard` rather than Jev auto-routing (`light`/`deep`). This is Pullfrog's documented behavior for comment-triggered reviews; automatic PR-open routing may differ in cost on small PRs.
2. **Wachiman Opus verifier model:** Setting `model: claude-opus-5-5` in `review.yml@v2.0.0-beta.4` switches Patrol, Squad Lead, and Specialists to Opus 5.5 while keeping `verifier_model` at its default (`claude-sonnet-5-5`, `effort: medium`).
3. **Sample size & variance:** `N = 15` (12 Mode 1 + 3 Mode 2), single run per arm. Individual PRs exhibit single-run variance (for example, `wachiman-v2-sonnet` caught `cline-16094` `c01` while `wachiman-v2-opus` missed it). Treat this as a fully auditable BYOK cost-and-quality pilot ahead of the 66-PR publication run (`manifests/2026-12-pub-master-66.tsv`).
4. **Live OSS bots cross-reference (separate dual-judge run on the same 15 PRs):** In the companion 2-way + live-OSS run (`55` paired findings, `91%` Real-vs-Noise / `80%` High agreement), `coderabbit` (10 shared Mode 1 PRs) posted `0 High / 8 Minor / 5 Noise` vs `wachiman-v2-sonnet`'s `2 High / 6 Minor / 1 Noise` (paired on those 10 shared PRs: `wachiman-v2-sonnet` won `+1 / -0` High with 5× less noise).

## Executive Summary: Cost by Size Bucket & Dual-Judge Tallies

### Real API-Billed Cost & Latency (All 15 PRs)

| Arm | Total USD | Mean $/PR | Small (5 PRs) | Medium (5 PRs) | Heavy (5 PRs) | Mean Turns | Mean Wall Time | Raw Findings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Wachiman Default (`sonnet-5-5`)** | **$5.21** | **$0.347** | **$0.12/PR** ($0.58) | **$0.31/PR** ($1.57) | **$0.61/PR** ($3.05) | 20.2 | 82.7s | 12 |
| **Wachiman Opus 5.5 (`opus-5-5`)** | **$11.13** | **$0.742** | **$0.34/PR** ($1.72) | **$0.57/PR** ($2.83) | $1.32/PR ($6.58) | 21.1 | 130.1s | 20 |
| **Pullfrog BYOK (`opus-5-5`)** | **$11.66** | **$0.777** | $0.62/PR ($3.09) | $0.68/PR ($3.41) | $1.03/PR ($5.15) | 20.3 | 125.5s | 19 |

### Dual-Judge Verdict Summary (Mode 1 vs Mode 2 Kept Separate)

| Mode | Arm | Judge 1 (`claude-sonnet-5-5` high) | Judge 2 (`gpt-6.3-astra` high) |
| --- | --- | --- | --- |
| **Mode 1 (12 PRs)** | `wachiman-v2-sonnet` | **2 High** · 6 Minor · 1 Style · **0 FP** | **2 High** · 5 Minor · 2 Style · **0 FP** |
| **Mode 1 (12 PRs)** | `wachiman-v2-opus` | **4 High** · 10 Minor · 0 Style · **0 FP** (1 Unverif) | **5 High** · 8 Minor · 1 Style · 1 FP |
| **Mode 1 (12 PRs)** | `pullfrog-byok` | **5 High** · 8 Minor · 1 Style · **0 FP** (1 Unverif) | **6 High** · 6 Minor · 2 Style · 1 FP |
| **Mode 2 (3 PRs)** | `wachiman-v2-sonnet` | **1 High** · 2 Minor · 0 Style · **0 FP** | **1 High** · 2 Minor · 0 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `wachiman-v2-opus` | **2 High** · 3 Minor · 0 Style · **0 FP** | **1 High** · 4 Minor · 0 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `pullfrog-byok` | **1 High** · 3 Minor · 0 Style · **0 FP** | **2 High** · 1 Minor · 0 Style · 1 FP |

### Where Upgrading Sonnet 5.5 -> Opus 5.5 Paid Off (and Where It Did Not)

- **Small bucket (5 PRs):** Opus 5.5 did **not** pay off — it spent `3×` more (`$1.72` vs `$0.58`) and caught `0` High bugs vs Sonnet's `1` High bug (`cline-16094`).
- **Medium + Heavy buckets (10 PRs):** Opus 5.5 **tripled** High recall (`6` High bugs vs Sonnet's `2`, lowering cost per High bug from `$2.31` to `$1.57`): catching `browser-use-6624` (`whsec_` percent-encoding leak, agreed by both judges), both `d4`/`d5` state/contract bugs in `agent-orchestrator-9954` (agreed exact by both judges), and an exclusive `yolo` preset capability-loss bug in `cline-15644` (`real-important` J1 / `real-minor` J2), plus `fiber-5004` (`real-important` in J2).
- **Retrospective engineering hypothesis (not yet measured as its own arm):** Today Wachiman `v2.0.0-beta.4` scales **depth** (`light` / `standard` / `exhaustive` specialists) on a single configured model. Routing **`claude-sonnet-5-5` on `light`/small PRs** and escalating to **`claude-opus-5-5` on higher-risk/larger PRs** would project `~$9.99` (`$0.67/PR`, `-14%` vs Pullfrog BYOK) on this exact 15-PR set. Testing an implemented hybrid model-escalation gate on the 66-PR set is the next engine experiment.

## Auditable Public Replay Links (All 15 PRs × 3 Arms)

| Case | Mode | Bucket | Lang | Wachiman Sonnet 5.5 | Wachiman Opus 5.5 | Pullfrog BYOK Opus 5.5 |
| --- | --- | --- | --- | --- | --- | --- |
| `orpc-2570` | representative | small | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/1) `$0.11` (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/1) `$0.33` (light, 1f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/1) `$0.53` (1f) |
| `orpc-2591` | representative | medium | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/2) `$0.23` (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/2) `$0.67` (light, 2f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/2) `$0.91` (2f) |
| `orpc-2383` | target | heavy | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/3) `$0.70` (standard, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/3) `$0.93` (light, 1f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/3) `$1.17` (1f) |
| `bunkerweb-4162` | representative | small | python | [PR](https://github.com/csdev19/bench-wm-bunkerweb/pull/1) `$0.06` (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-bunkerweb/pull/1) `$0.23` (light, 1f) | [PR](https://github.com/csdev19/bench-pf-bunkerweb/pull/1) `$0.48` (2f) |
| `fiber-4876` | representative | small | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/1) `$0.12` (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/1) `$0.47` (standard, 1f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/1) `$0.54` (1f) |
| `fiber-5004` | representative | medium | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/2) `$0.12` (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/2) `$0.45` (standard, 2f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/2) `$0.38` (2f) |
| `fiber-4973` | target | heavy | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/3) `$0.30` (standard, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/3) `$1.11` (standard, 1f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/3) `$0.80` (1f) |
| `ast-grep-3172` | representative | small | rust | [PR](https://github.com/csdev19/bench-wm-ast-grep/pull/1) `$0.09` (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-ast-grep/pull/1) `$0.27` (light, 1f) | [PR](https://github.com/csdev19/bench-pf-ast-grep/pull/1) `$0.54` (1f) |
| `cline-16094` | representative | small | ts | [PR](https://github.com/csdev19/bench-wm-cline/pull/1) `$0.20` (light, 2f) | [PR](https://github.com/csdev19/bench-wm-opus-cline/pull/1) `$0.43` (light, 1f) | [PR](https://github.com/csdev19/bench-pf-cline/pull/1) `$1.01` (1f) |
| `cline-15644` | target | heavy | ts | [PR](https://github.com/csdev19/bench-wm-cline/pull/2) `$0.22` (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-cline/pull/2) `$0.77` (light, 3f) | [PR](https://github.com/csdev19/bench-pf-cline/pull/2) `$0.84` (2f) |
| `browser-use-6624` | representative | medium | python | [PR](https://github.com/csdev19/bench-wm-browser-use/pull/1) `$0.21` (standard, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-browser-use/pull/1) `$0.50` (standard, 2f) | [PR](https://github.com/csdev19/bench-pf-browser-use/pull/1) `$0.64` (2f) |
| `biome-13614` | representative | medium | rust | [PR](https://github.com/csdev19/bench-wm-biome/pull/1) `$0.24` (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-biome/pull/1) `$0.54` (light, 0f) | [PR](https://github.com/csdev19/bench-pf-biome/pull/1) `$0.70` (0f) |
| `agent-orchestrator-11369` | representative | medium | ts | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/1) `$0.78` (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/1) `$0.68` (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/1) `$0.77` (1f) |
| `agent-orchestrator-9954` | representative | heavy | go | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/2) `$0.91` (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/2) `$1.75` (exhaustive, 2f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/2) `$0.91` (2f) |
| `agent-orchestrator-11380` | representative | heavy | mixed | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/3) `$0.92` (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/3) `$2.01` (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/3) `$1.43` (0f) |

## Mode 1: Representative Sample (12 PRs, 8 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 5
- **Blind judge spend:** $1.00

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 15 | **5** (5 clusters) | 8 | 1 (0 FP) | **36%** | 0.00 | 100% |
| wachiman-v2-opus | wachiman@2.0.0-beta.4(opus-5-5,api-key) | 12 | 15 | **4** (4 clusters) | 10 | 0 (0 FP) | **29%** | 0.00 | 100% |
| wachiman-v2-sonnet | wachiman@2.0.0-beta.4(sonnet-5-5+haiku-5-5,api-key) | 12 | 9 | **2** (2 clusters) | 6 | 1 (0 FP) | **22%** | 0.00 | 100% |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-opus | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 4 / **+0** / -1 | 6 / +3 / -2 | 15 vs 15 | 0 (0 FP) vs 1 (0 FP) |
| wachiman-v2-sonnet | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 2 / **+0** / -3 | 2 / +3 / -6 | 9 vs 15 | 1 (0 FP) vs 1 (0 FP) |
| wachiman-v2-opus | wachiman-v2-sonnet | wachiman@2.0.0-beta.4(sonnet-5-5+haiku-5-5,api-key) | 12 | 1 / **+3** / -1 | 4 / +5 / -1 | 15 vs 9 | 0 (0 FP) vs 1 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2570` (middleapi/orpc#2570)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257-264 catches the encodeError failure and attaches it only as `cause` on a new ORPCError. The ser
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] This is the same root cause as A-f01. The catch at handler.ts:257 swallows the encodeError failure without rec
- **wachiman-v2-sonnet:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `bunkerweb-4162` (bunkerity/bunkerweb#4162)
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|other] src/deps/src/luajit/.relver changes 1794214561 -> 1794219942 with no LuaJIT source change, unrelated to the ba
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|test-gap] The fix at badbehavior.lua:67-68 changes substring matching to whole-token matching, and no regression test is
  - [real-minor:c01|d2|other] Same unrelated .relver bump as A-f01. It is out of scope for the fix. The claim that it is a local build artif
- **wachiman-v2-sonnet:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `fiber-4876` (gofiber/fiber#4876)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] The diff shows parseConstraintInt inserted right after the line `// builtinConstraints is the registry...` (co
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] This is the same misplaced doc comment. The registry comment at constraint.go:142 now runs into parseConstrain
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] This is the same misplaced doc comment, and the diff confirms it. The helper sits between the comment at line 

#### `ast-grep-3172` (ast-grep/ast-grep#3172)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The claim holds at head. The tests use manifest_dir.canonicalize() as base and build URIs from the non-canonic
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Same root cause as A-f01. On non-Windows hosts the first strip_prefix at lib.rs:243 succeeds, so the new fallb
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Same root cause as A-f01 and B-f01. It also notes that .github/workflows has no Windows job running cargo test

#### `cline-16094` (cline/cline#16094)
- **wachiman-v2-sonnet:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] hasReasoningCapability (chat-input-bar.tsx:246-257) returns false for any model absent from the list. The cata
  - [real-minor:c02|d2|test-gap] The diff changes the refreshed model to supportsReasoning: true and flips the disabled expectation to false. T
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] The test input was rewritten so the case it was named for no longer occurs. The finding correctly traces apply
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] hasReasoningCapability at chat-input-bar.tsx:246 returns false for models missing from the catalog list, with 

#### `orpc-2591` (middleapi/orpc#2591)
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] handler.test.ts:47 now uses Effect.die but the test name still says 'failed ORPCError'. Grep of Effect.fail( i
- **wachiman-v2-opus:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] Same stale test name and missing runtime test for the declared-failure path (Effect.fail only at handler.test.
  - [real-minor:c02|d3|cross-file-contract] middleware.ts:38 and :63 still use Effect.Effect<any, any, ...> and the PR does not touch middleware.ts. The t
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|cross-file-contract] Confirmed: middleware.ts:38 and :63 are unrestricted, and next() returns an error channel of unknown (line 21)
  - [real-minor:c03|d3|other] The effect/wrap docs example still shows mapping a domain error failure, but handler.test.ts:178 needed a @ts-

#### `browser-use-6624` (browser-use/browser-use#6624)
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|data-integrity] service.py:41 leaves dict keys unscrubbed and sets pass through at line 44. Real gap, but the reviewer found n
- **wachiman-v2-opus:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] The whsec_ class at service.py:29 allows +/= but not '%'. A percent-encoded standard-base64 secret stops match
  - [unverifiable|d4|api-spec-misuse] The finding asks for confirmation and states it could not verify posthog's before_send behavior. It shows no c
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Same mechanism as B-f01: the whsec_ regex at service.py:29 does not match percent-encoded +,/ or =, so URL-enc
  - [unverifiable|d4|resource-leak] It claims posthog ExceptionCapture replaces threading.excepthook and close() does not restore it. That depends

#### `fiber-5004` (gofiber/fiber#5004)
- **pullfrog-byok:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] limiter_fixed.go:72-74 (and sliding 69-71) decrement currHits before cfg.reject runs LimitReached (limiter_fix
  - [style-nit|d1|other] The godoc at config.go:80-81 was not updated to mention that refusals are not counted. This is a documentation
- **wachiman-v2-opus:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] Same mechanism as A-f01. The early decrement at limiter_fixed.go:72-74 and limiter_sliding.go:69-71 runs befor
  - [real-minor:c01|d3|other] The new docs sentence in limiter.md:193 says refusals with 429 are skipped, but the code skips every refusal r
- **wachiman-v2-sonnet:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `biome-13614` (biomejs/biome#13614)
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-sonnet:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `agent-orchestrator-11369` (OrchestratorInc/agent-orchestrator#11369)
- **wachiman-v2-sonnet:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] ThisComputerAccess.tsx:195 renders the switch only when `typeof record.cloudSessions === "boolean"`. The contr
- **wachiman-v2-opus:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] This is the same root cause. The UI gate at ThisComputerAccess.tsx:195 treats an absent `cloudSessions` as uns
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] This is the same mismatch between the contract's "absent means false" and the UI's `typeof === "boolean"` gate

#### `agent-orchestrator-9954` (OrchestratorInc/agent-orchestrator#9954)
- **wachiman-v2-opus:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|cross-file-contract] review_done.go:111 and :146 gate on the requester session's AutoInjectReview. The DB trigger (migration line 2
  - [real-important:c01|d5|state-transition] run.AutoInjectReview is snapshotted at insert and refreshed only on completion (service/review/review.go:977,9
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] The run-level skip at review_done.go:121 leaves worker_notice pending, so the run is re-listed on every sweep.
- **pullfrog-byok:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] The `!run.AutoInjectReview` skip at review_done.go:121 is redundant for completed runs, since the snapshot is 
  - [real-important:c02|d4|cross-file-contract] The live toggle check at review_done.go:111 and :142-148 reads the requester session. The pending trigger and 

#### `agent-orchestrator-11380` (OrchestratorInc/agent-orchestrator#11380)
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] Confirmed: attachment.go:187-192 re-runs setPTY and copyOut for each re-attach after a dropped Stream, and set
- **wachiman-v2-sonnet:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] AGENTS.md:100 does say not to add code comments beyond one short essential line, and the diff adds several mul

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-v2-sonnet | 12 | $0.33 | $0.20 | $1.99 | $0.21 / $0.10 / $0.02 | 21.3 | 77s | light=8, standard=1, exhaustive=3 | 0 |
| wachiman-v2-opus | 12 | $0.69 | $0.49 | $2.08 | $0.52 / $0.15 / $0.02 | 21.3 | 114s | light=6, standard=3, exhaustive=3 | 1 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 12 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-v2-opus | 12 | $0.69 | $0.49 | $8.32 | $2.08 | $0.64 | 4 / 13 | 21.3 | 114s |
| **Overall** | pullfrog-byok | 12 | $0.74 | $0.67 | $8.84 | $1.77 | $0.68 | 5 / 13 | 19.9 | 113s |
| `byok-heavy` | wachiman-v2-opus | 2 | $1.88 | $1.88 | $3.77 | $1.88 | $1.25 | 2 / 3 | 50.0 | 277s |
| `byok-heavy` | pullfrog-byok | 2 | $1.17 | $1.17 | $2.33 | $1.17 | $1.17 | 2 / 2 | 27.0 | 207s |
| `byok-medium` | wachiman-v2-opus | 5 | $0.57 | $0.54 | $2.83 | $1.42 | $0.57 | 2 / 5 | 16.0 | 104s |
| `byok-medium` | pullfrog-byok | 5 | $0.68 | $0.70 | $3.41 | $1.71 | $0.68 | 2 / 5 | 19.2 | 101s |
| `byok-small` | wachiman-v2-opus | 5 | $0.34 | $0.33 | $1.72 | n/a | $0.34 | 0 / 5 | 15.2 | 59s |
| `byok-small` | pullfrog-byok | 5 | $0.62 | $0.54 | $3.09 | $3.09 | $0.52 | 1 / 6 | 17.8 | 88s |

### Where wachiman-v2-opus catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `state-transition` | 2 | 1 | 1 | 50% |
| Defect class | `cross-file-contract` | 2 | 2 | 0 | 100% |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 3 | 3 | 0 | 100% |
| Evidence location | `same-file-outside-diff` | 1 | 0 | 1 | 0% |
| Evidence location | `in-diff` | 1 | 1 | 0 | 100% |
| Difficulty | `d4` | 2 | 1 | 1 | 50% |
| Difficulty | `d3` | 2 | 2 | 0 | 100% |
| Difficulty | `d5` | 1 | 1 | 0 | 100% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-16094` | real-important | 4/5 | `state-transition` | `same-file-outside-diff` | wachiman-v2-sonnet, pullfrog-byok | hasReasoningCapability (chat-input-bar.tsx:246-257) returns false for any model absent from the list. The catalog is applied first (2144, then source set to "catalog" at 2153), and the provider-specific live list only afterwards (2177-2182). For a live-only model missing from the catalog, the new effect (945-949) therefore clears an explicit level in the interim. The later live list only re-seeds the remembered or default effort. The user's selection is lost. The catalog contents are unconfirmed, but the code path is real. |

## Mode 2: Target Stress-Tests (3 PRs — diagnostic, not blended)

- **Distinct Important+Critical bug clusters found by any reviewer:** 2
- **Blind judge spend:** $0.39

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-opus | wachiman@2.0.0-beta.4(opus-5-5,api-key) | 3 | 5 | **2** (2 clusters) | 3 | 0 (0 FP) | **40%** | 0.00 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-v2-sonnet | wachiman@2.0.0-beta.4(sonnet-5-5+haiku-5-5,api-key) | 3 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | 100% |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-opus | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+1** / -0 | 1 / +2 / -2 | 5 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-sonnet | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -0 | 2 / +0 / -1 | 3 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus | wachiman-v2-sonnet | wachiman@2.0.0-beta.4(sonnet-5-5+haiku-5-5,api-key) | 3 | 1 / **+1** / -0 | 1 / +2 / -1 | 5 vs 3 | 0 (0 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `fiber-4973` (gofiber/fiber#4973) [escaped]
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] prefork.go:77 calls startRun before p.ListenAndServe (prefork.go:109) binds or spawns. startRun (listen.go:776
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d4|state-transition] Confirmed at listen.go:828-830: beginDraining sets shutdownPending whenever len(app.runs)==0. stopAndWait dele
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|state-transition] Confirmed at listen.go:828-830 and listen.go:776-779. A Shutdown on an app with no run is kept as pending, and

#### `orpc-2383` (middleapi/orpc#2383) [escaped]
- **wachiman-v2-sonnet:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|other] The claim is true. mergeRouterMiddlewares in packages/server/src/router-utils.ts uses middlewares.every(...), 
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] The claim is true. Middleware dedupe in router-utils.ts is all-or-nothing, while resolveAugmentedMetaPlugins i
- **wachiman-v2-opus:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] Same root cause as the other two arms: middlewares.every(...) is all-or-nothing, while meta dedupe keeps the s

#### `cline-15644` (cline/cline#15644) [escaped]
- **wachiman-v2-sonnet:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] main.ts:980 now sets isYoloMode from effectiveMode, which is "yolo" for default one-shot runs. That sets enabl
- **wachiman-v2-opus:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|cross-file-contract] The yolo preset in presets.ts:98-110 sets enableSearch, enableWebFetch, enableSkills and enableAskQuestion to 
  - [real-important:c01|d3|cross-file-contract] Same mechanism as A-f01. isYoloMode now follows effectiveMode, so /team one-shot prompts (main.ts:1233-1241) a
  - [real-minor:c03|d2|other] This is stale documentation. apps/cli/README.md still says one-shot "includes tools, spawn, and teams", while 
- **pullfrog-byok:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Same root cause as A-f01 and B-f02. It also points out that the existing test main.test.ts:1573-1591 expects e
  - [real-minor:c04|d3|logic-edge-case] A real edge case. nonInteractive is true for any FIFO or regular-file stdin (main.ts:67-75, 897-899), but empt

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-v2-sonnet | 3 | $0.41 | $0.30 | $1.23 | $0.30 / $0.07 / $0.04 | 16 | 107s | standard=2, light=1 | 0 |
| wachiman-v2-opus | 3 | $0.94 | $0.93 | $1.41 | $0.85 / $0.07 / $0.03 | 20 | 193s | light=2, standard=1 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 3 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-v2-opus | 3 | $0.94 | $0.93 | $2.81 | $1.41 | $0.56 | 2 / 5 | 20.0 | 193s |
| **Overall** | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $2.82 | $0.70 | 1 / 4 | 21.7 | 175s |
| `byok-heavy` | wachiman-v2-opus | 3 | $0.94 | $0.93 | $2.81 | $1.41 | $0.56 | 2 / 5 | 20.0 | 193s |
| `byok-heavy` | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $2.82 | $0.70 | 1 / 4 | 21.7 | 175s |

### Where wachiman-v2-opus catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `cross-file-contract` | 2 | 2 | 0 | 100% |
| Evidence location | `same-file-outside-diff` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 1 | 1 | 0 | 100% |
| Difficulty | `d3` | 1 | 1 | 0 | 100% |
| Difficulty | `d4` | 1 | 1 | 0 | 100% |

## Cross-Family Judge Verification

- **Primary judge:** `claude-sonnet-5-5(high)` · **Second judge:** `gpt-6.3-astra(high)`
- **Coverage:** 15 cases, 51 paired findings
- **Agreement:** High-vs-non-High **92%** · Real-vs-Noise **88%** · Exact verdict **78%**

| Case | Finding | Tool | Primary | Second Judge | Agreement | Primary vs Second Rationale |
| --- | --- | --- | --- | --- | --- | --- |
| `fiber-4876` | `A-f01` | pullfrog-byok | `real-minor` | `style-nit` | `disagree-real-vs-noise` | The diff shows parseConstraintInt inserted right after the line `// builtinConst // constraint.go:142–145 places the registry comment in the comment block attached  |
| `fiber-4876` | `B-f01` | wachiman-v2-sonnet | `real-minor` | `style-nit` | `disagree-real-vs-noise` | This is the same misplaced doc comment. The registry comment at constraint.go:14 // constraint.go:142–151 confirms the helper separates the registry comment from it |
| `fiber-4876` | `C-f01` | wachiman-v2-opus | `real-minor` | `style-nit` | `disagree-real-vs-noise` | This is the same misplaced doc comment, and the diff confirms it. The helper sit // constraint.go:142–144 forms a single comment block preceding parseConstraintInt  |
| `cline-16094` | `A-f01` | wachiman-v2-sonnet | `real-important` | `real-important` | `exact` | hasReasoningCapability (chat-input-bar.tsx:246-257) returns false for any model  // chat-input-bar.tsx:2143-2153 publishes bundled capabilities before the live requ |
| `cline-16094` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | hasReasoningCapability at chat-input-bar.tsx:246 returns false for models missin // chat-input-bar.tsx:2038-2059 and 2355-2367 deliberately retain models absent fro |
| `orpc-2591` | `C-f02` | pullfrog-byok | `real-minor` | `false-positive` | `disagree-real-vs-noise` | The effect/wrap docs example still shows mapping a domain error failure, but han // apps/content/docs/integrations/effect.mdx:135 already instructs readers to use E |
| `browser-use-6624` | `B-f01` | wachiman-v2-opus | `real-important` | `real-important` | `exact` | The whsec_ class at service.py:29 allows +/= but not '%'. A percent-encoded stan // service.py:29 excludes percent escapes from the webhook-secret body. Executing t |
| `browser-use-6624` | `B-f02` | wachiman-v2-opus | `unverifiable` | `false-positive` | `both-noise` | The finding asks for confirmation and states it could not verify posthog's befor // The suspected bypass is refuted by pinned PostHog 7.7.0. posthog/exception_captu |
| `browser-use-6624` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | Same mechanism as B-f01: the whsec_ regex at service.py:29 does not match percen // The whsec_ character class at service.py:29 stops at the first percent escape. R |
| `browser-use-6624` | `C-f02` | pullfrog-byok | `unverifiable` | `real-minor` | `disagree-real-vs-noise` | It claims posthog ExceptionCapture replaces threading.excepthook and close() doe // tests/ci/test_telemetry.py:26-31 creates an autocapturing client and relies on s |
| `fiber-5004` | `A-f01` | pullfrog-byok | `real-minor` | `real-important` | `disagree-high-vs-other` | limiter_fixed.go:72-74 (and sliding 69-71) decrement currHits before cfg.reject  // limiter_fixed.go:72-74 and limiter_sliding.go:69-71 decrement every refused hit  |
| `fiber-5004` | `B-f01` | wachiman-v2-opus | `real-minor` | `real-important` | `disagree-high-vs-other` | Same mechanism as A-f01. The early decrement at limiter_fixed.go:72-74 and limit // limiter_sliding.go:69-71 removes the hit before the early return at line 95 invo |
| `agent-orchestrator-11369` | `A-f01` | wachiman-v2-sonnet | `real-important` | `real-important` | `exact` | ThisComputerAccess.tsx:195 renders the switch only when `typeof record.cloudSess // contracts/cloud/openapi.yaml:9940,9955-9957 permits omission of cloudSessions an |
| `agent-orchestrator-11369` | `B-f01` | wachiman-v2-opus | `real-important` | `real-important` | `exact` | This is the same root cause. The UI gate at ThisComputerAccess.tsx:195 treats an // contracts/cloud/openapi.yaml:9940,9957 allows an omitted cloudSessions field. cl |
| `agent-orchestrator-11369` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | This is the same mismatch between the contract's "absent means false" and the UI // contracts/cloud/openapi.yaml:9955-9957 and packages/cloud-client/src/schema.ts:4 |
| `fiber-4973` | `B-f01` | pullfrog-byok | `real-minor` | `real-important` | `disagree-high-vs-other` | Confirmed at listen.go:828-830: beginDraining sets shutdownPending whenever len( // app.go:1505-1512 determines which runs to drain only after executing pre-shutdow |
| `cline-15644` | `A-f01` | wachiman-v2-sonnet | `real-important` | `real-important` | `exact` | main.ts:980 now sets isYoloMode from effectiveMode, which is "yolo" for default  // main.ts:980,1102-1103,1124 disables spawning and teams and discards teamName for |
| `cline-15644` | `B-f01` | wachiman-v2-opus | `real-important` | `real-minor` | `disagree-high-vs-other` | The yolo preset in presets.ts:98-110 sets enableSearch, enableWebFetch, enableSk // startup-settings.ts:28-33 and main.ts:1096 select the reduced preset. presets.ts |
| `cline-15644` | `B-f02` | wachiman-v2-opus | `real-important` | `real-important` | `exact` | Same mechanism as A-f01. isYoloMode now follows effectiveMode, so /team one-shot // main.ts:980,1102-1103,1124 applies explicit-yolo team restrictions to default on |
| `cline-15644` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | Same root cause as A-f01 and B-f02. It also points out that the existing test ma // main.test.ts:1573-1590 explicitly expects enableAgentTeams to be true for an unf |
| `cline-15644` | `C-f02` | pullfrog-byok | `real-minor` | `false-positive` | `disagree-real-vs-noise` | A real edge case. nonInteractive is true for any FIFO or regular-file stdin (mai // main.ts:67-71 accepts only FIFOs and regular files, excluding /dev/null, which i |
| `agent-orchestrator-9954` | `A-f01` | wachiman-v2-opus | `real-important` | `real-important` | `exact` | review_done.go:111 and :146 gate on the requester session's AutoInjectReview. Th // service/review/review.go:761-766 passes RequesterSessionID to delivery, while 20 |
| `agent-orchestrator-9954` | `A-f02` | wachiman-v2-opus | `real-important` | `real-important` | `exact` | run.AutoInjectReview is snapshotted at insert and refreshed only on completion ( // review/review.go:639 snapshots the worker's disabled policy before service/revie |
| `agent-orchestrator-9954` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | The `!run.AutoInjectReview` skip at review_done.go:121 is redundant for complete // service/review/review.go:549-562 enables feedback after insertion and refreshes  |
| `agent-orchestrator-9954` | `C-f02` | pullfrog-byok | `real-important` | `real-important` | `exact` | The live toggle check at review_done.go:111 and :142-148 reads the requester ses // review.sql:198 and service/review/review.go:761-766 establish that delivery rece |
