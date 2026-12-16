# Wachiman `v2.0.0-beta.4` Release Benchmark: 4-Arm BYOK & Local Comparison vs Pullfrog (15 Public PRs)

- **Date:** 2026-12-16
- **Release evaluated:** `niway-dev/wachiman` `v2.0.0-beta.4` (Apache-2.0 from v2.0.0)
- **Sample:** 15 stratified public OSS PRs ([`manifests/2026-12-pub-track3-pullfrog-byok.tsv`](./manifests/2026-12-pub-track3-pullfrog-byok.tsv)) across 8 OSI-licensed repositories (MIT, Apache-2.0, AGPL-3.0) and 4 languages (TypeScript, Go, Python, Rust): **5 Small**, **5 Medium**, **5 Heavy**; **12 Mode 1 (`representative`)** + **3 Mode 2 (`target` escaped bugs)**.
- **Four primary arms (plus pre-captured live OSS bots in the same blind packets):**
  1. **`wachiman-v2-ci` (CI API key, Sonnet 5.5):** `review.yml@v2.0.0-beta.4` in GitHub Actions, `claude-sonnet-5-5` (`effort: high`), `claude-sonnet-5-5` verifier (`medium`), `lsp off`, billed to `ANTHROPIC_API_KEY`.
  2. **`wachiman-v2-local` (Local Claude Max, Sonnet 5.5 + LSP):** `wachiman local` (`v2.0.0-beta.4`) on Claude Max subscription (`$0` API; list-price equivalent `$0.382/PR`), `claude-sonnet-5-5` (`effort: high`), `claude-sonnet-5-5` verifier (`medium`), managed `typescript-language-server` + `gopls` active on 12/15 PRs.
  3. **`wachiman-v2-opus-ci` (CI API key, Opus 5.5):** `review.yml@v2.0.0-beta.4` with `model: claude-opus-5-5`, `effort: high` for Patrol/Squad and default `claude-sonnet-5-5` (`medium`) verifier, `lsp off`, billed to `ANTHROPIC_API_KEY`.
  4. **`pullfrog-byok` (CI API key, Opus 5.5):** Pullfrog `0.1.186` (`pullfrog/pullfrog@v0`) via `@pullfrog review this pull request --model=anthropic/claude-opus-5-5 --effort=high`, billed to `ANTHROPIC_API_KEY`.
- **Blind Judging (all 15 PRs, 95 paired findings, 0 blinding leaks):**
  - **Primary judge:** `claude-sonnet-5-5` (`effort: high`)
  - **Cross-family second judge:** `gpt-6.3-astra` (`effort: medium`, `15/15`, `skipped=0`)
  - **Inter-judge agreement:** **92%** High-vs-non-High · **87%** Real-vs-Noise · **79%** exact verdict.
- **Machine-readable results:** [`results-byok-4way-v2-beta4-2026-12-16.json`](./results-byok-4way-v2-beta4-2026-12-16.json).

> **Methodology rule:** Mode 1 (`representative`, 12 consecutive blind PRs) and Mode 2 (`target`, 3 escaped-bug stress-tests) are reported in separate sections and NEVER blended into a single headline score.

## Key Disclosures & Limits

1. **Sample size & single-run variance:** `N = 15` (12 Mode 1 + 3 Mode 2), single run per arm. This is our initial `v2.0.0-beta.4` public presentation ahead of the 51-PR held-out expansion (`manifests/2026-12-pub-heldout-51.tsv`).
2. **Local LSP vs variance attribution:** `wachiman-v2-local` gained `+3` Mode 1 High bugs over `wachiman-v2-ci` (`2 -> 5`, retaining `cline-16094`): `+2` on `agent-orchestrator-9954` (Go, where `gopls` started in `232 ms` and resolved 3/4 ambiguous symbols into a `24 KB` graph) and `+1` on `browser-use-6624` (Python, where LSP was `off` in both arms — attributing that catch to single-run variance / Claude Code `2.1.336` vs `2.1.304` rather than LSP).
3. **Local false-positive trade-off:** `wachiman-v2-ci` and `wachiman-v2-opus-ci` both held **`0 FP`** on both judges; `wachiman-v2-local` logged **`2 FP` on Judge 1 (`1 FP` on Judge 2)** (`browser-use-6624` test closure helper misread; `agent-orchestrator-11380` PR-description nit rated FP by J1 / style-nit by J2) — triggering a `FAIL` on our strict `0 FP` automated release gate.
4. **Pullfrog `@pullfrog` mention routing:** Pullfrog `0.1.186` logged `mention runs on the standard tier` on every PR, bypassing automatic light/deep routing.
5. **Local cost basis:** `wachiman-v2-local` ran on a personal Claude Max subscription (`$0` API spend); `$5.73` (`$0.382/PR`) is the API list-price equivalent reported by Claude Code.

## Executive Summary: Cost by Size Bucket & Dual-Judge Verdicts

### Cost & Latency by PR Size (All 15 PRs)

| Arm | Billing | Total $ | Mean $/PR | Small (5 PRs) | Medium (5 PRs) | Heavy (5 PRs) | Mean Turns | Mean Wall |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Wachiman CI (`sonnet-5-5`, LSP off)** | API key | **$5.21** | **$0.347** | **$0.12/PR** ($0.58) | **$0.31/PR** ($1.57) | **$0.61/PR** ($3.05) | 20.2 | 83s |
| **Wachiman Local (`sonnet-5-5`, LSP on)** | **$0 API** (Max*) | **$5.73*** | **$0.382*** | **$0.18/PR** ($0.91) | **$0.26/PR** ($1.29) | **$0.71/PR** ($3.53) | 22.8 | 96s |
| **Wachiman CI (`opus-5-5`, LSP off)** | API key | **$11.13** | **$0.742** | $0.34/PR ($1.72) | $0.57/PR ($2.83) | $1.32/PR ($6.58) | 21.1 | 130s |
| **Pullfrog BYOK (`opus-5-5`, standard)** | API key | **$11.66** | **$0.777** | $0.62/PR ($3.09) | $0.68/PR ($3.41) | $1.03/PR ($5.15) | 20.3 | 126s |

### Dual-Judge Verdict Breakdown (Mode 1 vs Mode 2 Strictly Separate)

| Mode | Arm | Judge 1 (`claude-sonnet-5-5` high) | Judge 2 (`gpt-6.3-astra` medium) |
| --- | --- | --- | --- |
| **Mode 1 (12 PRs)** | `wachiman-v2-ci` (Sonnet) | **2 High** · 6 Minor · 1 Style · **0 FP** | **3 High** · 4 Minor · 2 Style · **0 FP** |
| **Mode 1 (12 PRs)** | `wachiman-v2-local` (Sonnet + LSP) | **5 High** · 6 Minor · 2 Style · 2 FP (1 Unv.) | **5 High** · 5 Minor · 4 Style · 1 FP (1 Unv.) |
| **Mode 1 (12 PRs)** | `wachiman-v2-opus-ci` (Opus) | **5 High** · 9 Minor · 0 Style · **0 FP** (1 Unv.) | **5 High** · 8 Minor · 1 Style · **0 FP** (1 Unv.) |
| **Mode 1 (12 PRs)** | `pullfrog-byok` (Opus) | **6 High** · 8 Minor · 0 Style · **0 FP** (1 Unv.) | **6 High** · 5 Minor · 2 Style · 1 FP (1 Unv.) |
| **Mode 1 (10 shared)** | `coderabbit` (OSS) | **1 High** · 5 Minor · 6 Style · **0 FP** (1 Unv.) | **5 High** · 3 Minor · 5 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `wachiman-v2-ci` (Sonnet) | **1 High** · 2 Minor · 0 Style · **0 FP** | **1 High** · 2 Minor · 0 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `wachiman-v2-local` (Sonnet + LSP) | **1 High** · 2 Minor · 1 Style · **0 FP** | **1 High** · 3 Minor · 0 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `wachiman-v2-opus-ci` (Opus) | **2 High** · 3 Minor · 0 Style · **0 FP** | **2 High** · 3 Minor · 0 Style · **0 FP** |
| **Mode 2 (3 PRs)** | `pullfrog-byok` (Opus) | **1 High** · 3 Minor · 0 Style · **0 FP** | **1 High** · 2 Minor · 0 Style · 1 FP |

## Auditable Per-PR Table (24 Public Replay Repos + Local Runs)

| Case | Mode | Bucket | Lang | WM CI Sonnet | WM Local Sonnet* | WM CI Opus | Pullfrog Opus |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `orpc-2570` | representative | small | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/1) `$0.11` (0f) | `$0.12`* (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/1) `$0.33` (1f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/1) `$0.53` (1f) |
| `orpc-2591` | representative | medium | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/2) `$0.23` (1f) | `$0.23`* (light, 2f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/2) `$0.67` (2f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/2) `$0.91` (2f) |
| `orpc-2383` | target | heavy | ts | [PR](https://github.com/csdev19/bench-wm-orpc/pull/3) `$0.70` (1f) | `$0.49`* (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-orpc/pull/3) `$0.93` (1f) | [PR](https://github.com/csdev19/bench-pf-orpc/pull/3) `$1.17` (1f) |
| `bunkerweb-4162` | representative | small | python | [PR](https://github.com/csdev19/bench-wm-bunkerweb/pull/1) `$0.06` (0f) | `$0.12`* (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-bunkerweb/pull/1) `$0.23` (1f) | [PR](https://github.com/csdev19/bench-pf-bunkerweb/pull/1) `$0.48` (2f) |
| `fiber-4876` | representative | small | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/1) `$0.12` (1f) | `$0.12`* (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/1) `$0.47` (1f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/1) `$0.54` (1f) |
| `fiber-5004` | representative | medium | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/2) `$0.12` (0f) | `$0.14`* (light, 0f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/2) `$0.45` (2f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/2) `$0.38` (2f) |
| `fiber-4973` | target | heavy | go | [PR](https://github.com/csdev19/bench-wm-fiber/pull/3) `$0.30` (1f) | `$0.35`* (standard, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-fiber/pull/3) `$1.11` (1f) | [PR](https://github.com/csdev19/bench-pf-fiber/pull/3) `$0.80` (1f) |
| `ast-grep-3172` | representative | small | rust | [PR](https://github.com/csdev19/bench-wm-ast-grep/pull/1) `$0.09` (1f) | `$0.11`* (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-ast-grep/pull/1) `$0.27` (1f) | [PR](https://github.com/csdev19/bench-pf-ast-grep/pull/1) `$0.54` (1f) |
| `cline-16094` | representative | small | ts | [PR](https://github.com/csdev19/bench-wm-cline/pull/1) `$0.20` (2f) | `$0.44`* (standard, 2f) | [PR](https://github.com/csdev19/bench-wm-opus-cline/pull/1) `$0.43` (1f) | [PR](https://github.com/csdev19/bench-pf-cline/pull/1) `$1.01` (1f) |
| `cline-15644` | target | heavy | ts | [PR](https://github.com/csdev19/bench-wm-cline/pull/2) `$0.22` (1f) | `$0.34`* (light, 3f) | [PR](https://github.com/csdev19/bench-wm-opus-cline/pull/2) `$0.77` (3f) | [PR](https://github.com/csdev19/bench-pf-cline/pull/2) `$0.84` (2f) |
| `browser-use-6624` | representative | medium | python | [PR](https://github.com/csdev19/bench-wm-browser-use/pull/1) `$0.21` (1f) | `$0.28`* (standard, 3f) | [PR](https://github.com/csdev19/bench-wm-opus-browser-use/pull/1) `$0.50` (2f) | [PR](https://github.com/csdev19/bench-pf-browser-use/pull/1) `$0.64` (2f) |
| `biome-13614` | representative | medium | rust | [PR](https://github.com/csdev19/bench-wm-biome/pull/1) `$0.24` (0f) | `$0.29`* (light, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-biome/pull/1) `$0.54` (0f) | [PR](https://github.com/csdev19/bench-pf-biome/pull/1) `$0.70` (0f) |
| `agent-orchestrator-11369` | representative | medium | ts | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/1) `$0.78` (1f) | `$0.35`* (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/1) `$0.68` (1f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/1) `$0.77` (1f) |
| `agent-orchestrator-9954` | representative | heavy | go | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/2) `$0.91` (1f) | `$1.46`* (exhaustive, 3f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/2) `$1.75` (2f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/2) `$0.91` (2f) |
| `agent-orchestrator-11380` | representative | heavy | mixed | [PR](https://github.com/csdev19/bench-wm-agent-orchestrator/pull/3) `$0.92` (1f) | `$0.89`* (exhaustive, 1f) | [PR](https://github.com/csdev19/bench-wm-opus-agent-orchestrator/pull/3) `$2.01` (1f) | [PR](https://github.com/csdev19/bench-pf-agent-orchestrator/pull/3) `$1.43` (0f) |

## Mode 1: Representative Sample (12 PRs, 7 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 7
- **Blind judge spend:** $1.63

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 12 | 16 | **5** (5 clusters) | 6 | 4 (2 FP) | **33%** | 0.17 | 86% |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci-api-key) | 12 | 15 | **5** (5 clusters) | 9 | 0 (0 FP) | **36%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 10 | 13 | **1** (1 clusters) | 5 | 6 (0 FP) | **8%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash-1017 | 3 | 2 | **0** (0 clusters) | 2 | 0 (0 FP) | **0%** | 0.00 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 15 | **6** (6 clusters) | 8 | 0 (0 FP) | **43%** | 0.00 | 100% |
| wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci-api-key) | 12 | 9 | **2** (2 clusters) | 6 | 1 (0 FP) | **22%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 1 | 1 | **1** (1 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |
| cubic | oss(undisclosed) | 1 | 2 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 10 | 0 / **+3** / -1 | 0 / +5 / -5 | 11 vs 13 | 3 (1 FP) vs 6 (0 FP) |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 0 / +1 / -2 | 3 vs 2 | 2 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 4 / **+1** / -2 | 3 / +3 / -5 | 16 vs 15 | 4 (2 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 3 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 10 | 1 / **+3** / -0 | 1 / +6 / -4 | 12 vs 13 | 0 (0 FP) vs 6 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +3 / -1 | 4 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 5 / **+0** / -1 | 5 / +3 / -3 | 15 vs 15 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | coderabbit | oss(undisclosed) | 10 | 0 / **+1** / -1 | 0 / +3 / -5 | 6 vs 13 | 1 (0 FP) vs 6 (0 FP) |
| wachiman-v2-ci | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 0 / +1 / -2 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 2 / **+0** / -4 | 2 / +3 / -6 | 9 vs 15 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | greptile | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | cubic | oss(undisclosed) | 1 | 0 / **+0** / -1 | 1 / +0 / -0 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci-api-key) | 12 | 3 / **+2** / -2 | 4 / +2 / -4 | 16 vs 15 | 4 (2 FP) vs 0 (0 FP) |
| wachiman-v2-local | wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci-api-key) | 12 | 2 / **+3** / -0 | 3 / +3 / -2 | 16 vs 9 | 4 (2 FP) vs 1 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2570` (middleapi/orpc#2570)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257 catch falls back to a 500 and attaches the encoding failure only as ORPCError cause. recordSpan
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] The catch at handler.ts:257 never calls recordSpanError(span, cause). The tracing plugin now gets a normal res
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handle() now returns normally, so the TracingHandlerPlugin catch cannot record the encode failure. The fallbac
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same root cause. The encode failure is swallowed at handler.ts:257 and recordSpanError is not called for it, s
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `bunkerweb-4162` (bunkerity/bunkerweb#4162)
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] badbehavior.lua:68 whole-token match has no test. Existing tests use STATUS default 403 (_t2_helpers.py:181) w
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] No regression test for status 0 or a substring status against the default list. Same gap as A-f01. The existin
  - [real-minor:c02|d1|other] The diff changes luajit/.relver, which is unrelated to the badbehavior fix. It is likely an artifact that shou
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|other] The unrelated .relver bump changes the LuaJIT version stamp. luajit/Makefile:22 reads relver, and luajit.pc su
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|other] The same unrelated .relver bump, phrased as a question about intent. It is a real scope-creep or artifact issu

#### `fiber-4876` (gofiber/fiber#4876)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] The diff keeps `// builtinConstraints is the registry...` as a context line at constraint.go:142 and adds `par
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] Same root cause. The registry comment at constraint.go:142 is now stuck to `parseConstraintInt`'s doc, and the
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] Same root cause. Go attaches the line-142 comment to the function that follows it. The finding gives the corre
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|other] Same root cause. The helper's doc block now starts with the wrong sentence, and the registry var has no doc co
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `ast-grep-3172` (ast-grep/ast-grep#3172)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] basic.rs:705 uses canonicalize() base and a non-canonical manifest_dir URI. On Linux with no symlink, strip_pr
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Same mechanism: the tests pass without the lib.rs fallback on Linux/macOS. I checked the workflows: coverage.y
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Same root cause: the first strip_prefix succeeds on Unix, so the fallback is untested there. It suggests a cfg
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Same root cause. The tests only fail without the fix on Windows. It suggests a symlink pair or a platform-inde
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-16094` (cline/cline#16094)
- **wachiman-v2-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] The new effect at chat-input-bar.tsx:945-949 treats modelSupportsReasoning===false as authoritative, but hasRe
  - [real-minor:c02|d2|test-gap] The diff changes the refresh payload to supportsReasoning:true and flips the expectation to disabled===false, 
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] hasReasoningCapability at line 246 returns false for models missing from the list, including live-only models.
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|test-gap] The test was rewritten so it no longer exercises a refresh without supportsReasoning. The old assertion that o
- **wachiman-v2-local:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d5|state-transition] The step-by-step trace is verified against the code. Line 2144 replaces the whole reasoning map, in contrast t
  - [real-minor:c02|d2|test-gap] The same rewritten test as A-f02 and C-f01. The scenario in which an explicit level meets an unsupported refre
- **greptile:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] The same mechanism. The false emitted after the bundled catalog loads and before the live list returns causes 

#### `orpc-2591` (middleapi/orpc#2591)
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] handler.test.ts:47 now uses Effect.die, so the test name 'throws failed ORPCError as-is' is stale. The newly r
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|other] middleware.ts:38 and :63 still use Effect.Effect<any, any, ...>, and the diff does not touch middleware.ts. A 
  - [real-minor:c03|d3|cross-file-contract] The effect/wrap docs example maps a NotFoundError domain error. Under the new types, a handler can only raise 
- **wachiman-v2-opus-ci:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] Same as A-f01. handler.test.ts:47 now tests a defect under a name that says failure, and no runtime test cover
  - [real-minor:c02|d3|other] Same as B-f01. middleware.ts is unchanged and still accepts any failure, so the title and body overstate the s
- **coderabbit:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The snippet is a plain `ts` block, not twoslash, so it is never type-checked. It already uses undeclared helpe
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 2 total (**0 High**, 0 Minor, 2 Noise / 0 FP)
  - [style-nit|d1|test-gap] This only asks to rename the test that now uses Effect.die. It is cosmetic and covers the naming half of A-f01
  - [style-nit|d1|other] This is about the PR title and body conventions and not about the code. The narrowing of the error type is int

#### `browser-use-6624` (browser-use/browser-use#6624)
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] service.py:29 whsec_ class lacks '%', so percent-encoded +,/,= (%2B/%2F/%3D) end the run early. If the run bef
  - [unverifiable|d4|resource-leak] Depends on posthog's ExceptionCapture hook install/restore behavior. The package is not in the checkout, so it
- **cubic:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|logic-edge-case] service.py:41 recurses on dict values only and copies keys unchanged. A secret used as a key would go unscrubb
  - [real-important:c01|d3|logic-edge-case] Same root cause as A-f01: the whsec_ pattern at service.py:29 misses percent-encoded +,/,=. The suggested fix 
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Same root cause: '%' is absent from the whsec_ character class, so encoded base64 secrets leak whole (short fi
  - [unverifiable|d3|api-spec-misuse] This is a speculative question about posthog's before_send coverage with no concrete defect. The PR's test ass
- **wachiman-v2-local:** 3 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|test-gap] test_telemetry.py pulls the undecorated class out of the singleton closure (`isinstance(c.cell_contents, type)
  - [real-important:c01|d3|logic-edge-case] Same percent-encoding gap in the whsec_ class at service.py:29, with a concrete leaking input and a suggested 
  - [unverifiable|d3|api-spec-misuse] This is a speculative question about posthog's hook contract with no demonstrated failure. The test exercises 
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|logic-edge-case] scrub_secrets leaves dict keys and set containers unscrubbed (service.py:41-44). The author admits no current 

#### `fiber-5004` (gofiber/fiber#5004)
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] limiter_fixed.go:72 decrements currHits whenever remaining<0 && SkipFailedRequests, before cfg.reject (limiter
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] Same mechanism: the hit is removed before LimitReached decides the final status (limiter_fixed.go:72 vs :87). 
  - [real-minor:c01|d3|other] The new doc sentence says only refusals with 429 are skipped, but the code skips every refusal whatever status
- **pullfrog-byok:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] Same root cause: the refusal hit is removed before LimitReached sets its status, so 3xx/200/Drop responses are
  - [real-minor:c02|d2|other] config.go:80-84 godoc for SkipFailedRequests is unchanged, while the markdown table was updated. The godoc is 

#### `biome-13614` (biomejs/biome#13614)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] The claim holds. `terminates_statement` (ast_utils.rs:195-216) only treats `;`, `{`, `:`, `else`, `do`, and ce
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `agent-orchestrator-11369` (OrchestratorInc/agent-orchestrator#11369)
- **wachiman-v2-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] ThisComputerAccess.tsx:195 renders the switch only when `typeof record.cloudSessions === "boolean"`. The contr
- **coderabbit:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|cross-file-contract] The new `host` field text documents 503 HOST_OFFLINE. The createWorkerChild responses at openapi.yaml:8102-812
  - [real-minor:c03|d4|async-concurrency] account-remote-hosts.ts:51-53 uses the default 10s timeout through AbortSignal.timeout (line 21), unlike the s
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Same mismatch as A-f01: the contract at openapi.yaml:9957 says absent means false, while the UI gate at ThisCo
- **wachiman-v2-local:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Same root cause as A-f01. The typeof gate at ThisComputerAccess.tsx:195 contradicts the contract text 'absent 
- **wachiman-v2-opus-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Same root cause as A-f01. The row is gated on field presence, but the contract makes the field optional with a

#### `agent-orchestrator-9954` (OrchestratorInc/agent-orchestrator#9954)
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] review_done.go:111/121 skip without settling; the pending query has no switch or age filter, so skipped rows s
- **wachiman-v2-local:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|state-transition] Verified: gates at review_done.go:111/121/146 never call MarkReviewRunNoticeSent or RecordReviewRunNoticeFailu
  - [real-minor:c04|d2|test-gap] The snapshot-disabled subtest only uses a completed run and does not assert the pending state. A failed-run ca
  - [real-important:c03|d4|cross-file-contract] review_done.go:111 and :142-148 read the requester's AutoInjectReview. The DB trigger (migration line 23) and 
- **wachiman-v2-opus-ci:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|cross-file-contract] Same mismatch: the gate checks the requester's switch while the trigger and run snapshot follow the worker's. 
  - [real-important:c02|d5|state-transition] Failed/cancelled transitions never refresh run.AutoInjectReview (only the submit path does). EnableAutoInject 
- **coderabbit:** 1 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
  - [unverifiable|d4|async-concurrency] service/chat has no AutoInjectReview reference, so the Chat dispatch path does not recheck the flag. But the f
- **pullfrog-byok:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d5|state-transition] Same mechanism as C-f02: for failed, cancelled or superseded passes where the toggle is turned on after the pa
  - [real-important:c03|d4|cross-file-contract] The live toggle read at lines 111 and 142-148 is the requester's session, not run.SessionID (the worker). When

#### `agent-orchestrator-11380` (OrchestratorInc/agent-orchestrator#11380)
- **wachiman-v2-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The diff does add multi-line comment blocks, for example manager.go:787-793 and byte_pipe.go:17-19. That is a 
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d1|other] The updated test assertion (attach: 1) is expected, and the finding itself says it found no input where the ne
- **coderabbit:** 7 total (**0 High**, 2 Minor, 5 Noise / 0 FP)
  - [real-minor:c01|d2|test-gap] attach_test.go readToBoundary sends the output on `end || err != nil` and never asserts that a boundary was se
  - [style-nit|d1|other] ReadReplayBoundary deliberately mirrors the context-free Read of the ports.Stream/io.Reader family and is call
  - [style-nit|d1|other] Comment-length convention complaint with no functional impact.
  - [style-nit|d1|other] Comment-length convention complaint with no functional impact.
  - [style-nit|d1|other] Comment-length convention complaint with no functional impact.
  - [style-nit|d1|other] Comment-length convention complaint with no functional impact.
  - [real-minor:c02|d4|async-concurrency] In terminal-mux.ts the `opened` branch only sets replayBoundary to false when the attach number is stale. It s
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d4|cross-file-contract] The protocol.go comment says replay-end is sent "once per attach". onReplayEnd is wired per attachment and cop
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-v2-ci | 12 | $0.33 | $0.20 | $1.99 | $0.21 / $0.10 / $0.02 | 21.3 | 77s | light=8, standard=1, exhaustive=3 | 0 |
| wachiman-v2-local | 12 | $0.38 | $0.26 | $0.91 | $0.23 / $0.12 / $0.03 | 24.4 | 92s | light=7, standard=2, exhaustive=3 | 1 |
| wachiman-v2-opus-ci | 12 | $0.69 | $0.49 | $1.66 | $0.52 / $0.15 / $0.02 | 21.3 | 114s | light=6, standard=3, exhaustive=3 | 1 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 12 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-v2-local | 12 | $0.38 | $0.26 | $4.55 | $0.91 | $0.41 | 5 / 11 | 24.4 | 92s |
| **Overall** | pullfrog-byok | 12 | $0.74 | $0.67 | $8.84 | $1.47 | $0.63 | 6 / 14 | 19.9 | 113s |
| `byok-heavy` | wachiman-v2-local | 2 | $1.18 | $1.18 | $2.35 | $1.18 | $0.78 | 2 / 3 | 62.0 | 235s |
| `byok-heavy` | pullfrog-byok | 2 | $1.17 | $1.17 | $2.33 | $1.17 | $1.17 | 2 / 2 | 27.0 | 207s |
| `byok-medium` | wachiman-v2-local | 5 | $0.26 | $0.28 | $1.29 | $0.65 | $0.43 | 2 / 3 | 17.6 | 75s |
| `byok-medium` | pullfrog-byok | 5 | $0.68 | $0.70 | $3.41 | $1.14 | $0.57 | 3 / 6 | 19.2 | 101s |
| `byok-small` | wachiman-v2-local | 5 | $0.18 | $0.12 | $0.91 | $0.91 | $0.18 | 1 / 5 | 16.2 | 52s |
| `byok-small` | pullfrog-byok | 5 | $0.62 | $0.54 | $3.09 | $3.09 | $0.52 | 1 / 6 | 17.8 | 88s |

### Where wachiman-v2-local catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `state-transition` | 3 | 2 | 1 | 67% |
| Defect class | `logic-edge-case` | 2 | 1 | 1 | 50% |
| Defect class | `cross-file-contract` | 2 | 2 | 0 | 100% |
| Evidence location | `cross-file` | 5 | 3 | 2 | 60% |
| Evidence location | `same-file-outside-diff` | 1 | 1 | 0 | 100% |
| Evidence location | `in-diff` | 1 | 1 | 0 | 100% |
| Difficulty | `d4` | 3 | 2 | 1 | 67% |
| Difficulty | `d5` | 2 | 1 | 1 | 50% |
| Difficulty | `d3` | 2 | 2 | 0 | 100% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `agent-orchestrator-9954` | real-important | 5/5 | `state-transition` | `cross-file` | wachiman-v2-opus-ci, pullfrog-byok | Failed/cancelled transitions never refresh run.AutoInjectReview (only the submit path does). EnableAutoInject turns the worker switch on after the run is inserted, so the DB trigger marks the run pending. The new review_done.go:121 check then skips it forever, which is a regression because the notice used to be delivered. |
| `fiber-5004` | real-important | 4/5 | `logic-edge-case` | `cross-file` | coderabbit, wachiman-v2-opus-ci, pullfrog-byok | limiter_fixed.go:72 decrements currHits whenever remaining<0 && SkipFailedRequests, before cfg.reject (limiter.go:99-113) runs LimitReached. A callback that replaces the 429 with 200 still has its hit uncounted, unlike the status-based skipsHit (limiter.go:85-95). Confirmed in code; same applies to limiter_sliding.go:69. |

## Mode 2: Target Stress-Tests (3 PRs — diagnostic, not blended)

- **Distinct Important+Critical bug clusters found by any reviewer:** 2
- **Blind judge spend:** $0.63

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 3 | 4 | **1** (1 clusters) | 2 | 1 (0 FP) | **25%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 1 | 3 | **0** (0 clusters) | 2 | 1 (0 FP) | **0%** | 0.00 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci-api-key) | 3 | 5 | **2** (1 clusters) | 3 | 0 (0 FP) | **40%** | 0.00 | 100% |
| wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci-api-key) | 3 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 1 | 2 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 1 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -0 | 2 / +0 / -1 | 4 vs 4 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +1 / -0 | 3 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 1 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -0 | 1 / +1 / -2 | 5 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 1 (0 FP) |
| wachiman-v2-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -0 | 2 / +0 / -1 | 3 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +0 / -0 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci-api-key) | 3 | 1 / **+0** / -0 | 0 / +2 / -2 | 4 vs 5 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci-api-key) | 3 | 1 / **+0** / -0 | 1 / +1 / -1 | 4 vs 3 | 1 (0 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `fiber-4973` (gofiber/fiber#4973) [escaped]
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] app.go:1510 calls beginDraining after the server==nil check for every shutdown. listen.go:828-830 sets shutdow
- **coderabbit:** 3 total (**0 High**, 2 Minor, 1 Noise / 0 FP)
  - [real-minor:c02|d3|other] The claim that a stopped call can return a BeforeServeFunc error instead of nil is true. docs/api/fiber.md:440
  - [real-minor:c03|d3|test-gap] In Test_Shutdown_ServesDuringOnPreShutdown, the 'during startup' row can reach Serve before the Shutdown gorou
  - [style-nit|d2|test-gap] This is test cleanup hygiene on assertion failure only. There is no production defect, and the second-close cl
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] This is the same mechanism as A-f01. A second concurrent or late Shutdown reaches beginDraining (listen.go:827
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d4|state-transition] prefork.go:77 calls startRun before p.ListenAndServe binds. This takes shutdownPending, which the master never
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] Shutdown on an app that never served sets shutdownPending, so a retried Listen returns nil silently. This foll

#### `orpc-2383` (middleapi/orpc#2383) [escaped]
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|other] dedupe-middleware.mdx:135-136 says authProvider is not the leading middleware of foo and bar, but both are `ba
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d4|logic-edge-case] router-utils.ts:83 uses `middlewares.every(...)`, so dedupe is all-or-nothing. Meta dedupe in meta-utils.ts co
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d4|logic-edge-case] Same root cause as C-f01. With base = os.use(auth) and `base.use(logger).router({ping: base.handler})`, the ro
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|other] This is the all-or-nothing mismatch from C-f01 and D-f01, framed as a docs issue. router-utils.ts:83 requires 

#### `cline-15644` (cline/cline#15644) [escaped]
- **wachiman-v2-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] main.ts:980 now derives isYoloMode from effectiveMode, so default one-shot runs hit enableSpawnAgent/enableAge
- **greptile:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] README team examples with --team-name and no --act now run in yolo and lose team tools; true consequence of th
  - [real-important:c02|d4|cross-file-contract] utils/hooks.ts:176 createRuntimeHooks returns no hooks when yolo is true, and run-agent.ts:183 passes config.m
- **wachiman-v2-local:** 3 total (**1 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] Same root cause as A-f01: effectiveMode drives isYoloMode, so spawn/team tools, teamName, skills tool and hub 
  - [style-nit|d2|other] --act is hideHelp (program.ts:95) but the new help and docs mention it. The flag works and sets modeExplicitly
  - [real-minor:c03|d3|test-gap] The nonInteractive predicate at main.ts:897-899 is untested. An empty piped stdin leaves nonInteractive true a
- **wachiman-v2-opus-ci:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] The yolo preset in core presets.ts:98-110 disables search, web fetch, skills and ask_question. Default one-sho
  - [real-important:c01|d4|cross-file-contract] Same as A-f01: /team one-shot and --team-name stop working because isYoloMode follows the resolved mode (main.
  - [real-minor:c01|d2|cross-file-contract] The README claim that one-shot includes spawn and teams is now stale. It is a doc consequence of the same beha
- **pullfrog-byok:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|cross-file-contract] Same root cause and the strongest evidence: main.test.ts:1573 expects enableAgentTeams: true for a plain one-s
  - [real-minor:c03|d3|logic-edge-case] With empty piped stdin and no prompt, nonInteractive is true because stdinHasPipedInput only checks the stdin 

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-v2-ci | 3 | $0.41 | $0.30 | $1.23 | $0.30 / $0.07 / $0.04 | 16 | 107s | standard=2, light=1 | 0 |
| wachiman-v2-local | 3 | $0.39 | $0.35 | $1.18 | $0.34 / $0.02 / $0.03 | 16.3 | 109s | standard=1, light=2 | 0 |
| wachiman-v2-opus-ci | 3 | $0.94 | $0.93 | $2.81 | $0.85 / $0.07 / $0.03 | 20 | 193s | light=2, standard=1 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 3 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-v2-local | 3 | $0.39 | $0.35 | $1.18 | $1.18 | $0.39 | 1 / 3 | 16.3 | 109s |
| **Overall** | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $2.82 | $0.70 | 1 / 4 | 21.7 | 175s |
| `byok-heavy` | wachiman-v2-local | 3 | $0.39 | $0.35 | $1.18 | $1.18 | $0.39 | 1 / 3 | 16.3 | 109s |
| `byok-heavy` | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $2.82 | $0.70 | 1 / 4 | 21.7 | 175s |

### Where wachiman-v2-local catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `cross-file-contract` | 2 | 1 | 1 | 50% |
| Evidence location | `cross-file` | 2 | 1 | 1 | 50% |
| Difficulty | `d4` | 2 | 1 | 1 | 50% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-15644` | real-important | 4/5 | `cross-file-contract` | `cross-file` | greptile | utils/hooks.ts:176 createRuntimeHooks returns no hooks when yolo is true, and run-agent.ts:183 passes config.mode==='yolo'. Default one-shot runs now silently skip workspace hooks, including PreToolUse blockers the docs recommend. This is a real behavior regression, though the arm only asks for a docs fix. |

## Cross-Family Judge Verification

- **Primary judge:** `claude-sonnet-5-5(high)` · **Second judge:** `gpt-6.3-astra(medium)`
- **Coverage:** 15 cases, 95 paired findings
- **Agreement:** High-vs-non-High **92%** · Real-vs-Noise **87%** · Exact verdict **79%**

| Case | Finding | Tool | Primary | Second Judge | Agreement | Primary vs Second Rationale |
| --- | --- | --- | --- | --- | --- | --- |
| `fiber-4876` | `A-f01` | pullfrog-byok | `real-minor` | `style-nit` | `disagree-real-vs-noise` | The diff keeps `// builtinConstraints is the registry...` as a context line at c // constraint.go:142–145 places the registry comment in parseConstraintInt's docume |
| `fiber-4876` | `B-f01` | wachiman-v2-ci | `real-minor` | `style-nit` | `disagree-real-vs-noise` | Same root cause. The registry comment at constraint.go:142 is now stuck to `pars // The diff confirms that constraint.go:143–152 separates the existing registry com |
| `fiber-4876` | `C-f01` | wachiman-v2-opus-ci | `real-minor` | `style-nit` | `disagree-real-vs-noise` | Same root cause. Go attaches the line-142 comment to the function that follows i // constraint.go:142–144 forms a contiguous comment block immediately preceding par |
| `fiber-4876` | `D-f01` | wachiman-v2-local | `real-minor` | `style-nit` | `disagree-real-vs-noise` | Same root cause. The helper's doc block now starts with the wrong sentence, and  // constraint.go:142–153 confirms that the helper was inserted between the registry |
| `cline-16094` | `A-f01` | wachiman-v2-ci | `real-important` | `real-important` | `exact` | The new effect at chat-input-bar.tsx:945-949 treats modelSupportsReasoning===fal // chat-input-bar.tsx:2144-2153 publishes bundled capabilities before the live requ |
| `cline-16094` | `B-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | hasReasoningCapability at line 246 returns false for models missing from the lis // chat-input-bar.tsx:2052-2059 and 2091-2095 explicitly accommodate models absent  |
| `cline-16094` | `D-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | The step-by-step trace is verified against the code. Line 2144 replaces the whol // builtins.ts:1104-1108 defines an empty bundled Ollama model catalog with dynamic |
| `cline-16094` | `E-f01` | greptile | `real-important` | `real-important` | `exact` | The same mechanism. The false emitted after the bundled catalog loads and before // chat-input-bar.tsx:2144-2153 publishes the bundled reasoning map before awaiting |
| `orpc-2591` | `B-f02` | pullfrog-byok | `real-minor` | `false-positive` | `disagree-real-vs-noise` | The effect/wrap docs example maps a NotFoundError domain error. Under the new ty // apps/content/docs/integrations/effect.mdx:135 already directs users to Effect.di |
| `orpc-2591` | `D-f01` | coderabbit | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The snippet is a plain `ts` block, not twoslash, so it is never type-checked. It // apps/content/docs/integrations/effect.mdx:140-142 accesses input.id without decl |
| `browser-use-6624` | `A-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | service.py:29 whsec_ class lacks '%', so percent-encoded +,/,= (%2B/%2F/%3D) end // browser_use/telemetry/service.py:29 excludes '%' from the webhook secret body. E |
| `browser-use-6624` | `B-f01` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | service.py:41 recurses on dict values only and copies keys unchanged. A secret u // browser_use/telemetry/service.py:41 preserves dictionary keys verbatim. browser_ |
| `browser-use-6624` | `B-f02` | cubic | `real-important` | `real-important` | `exact` | Same root cause as A-f01: the whsec_ pattern at service.py:29 misses percent-enc // browser_use/telemetry/service.py:29 requires 32 consecutive allowed characters a |
| `browser-use-6624` | `C-f01` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Same root cause: '%' is absent from the whsec_ character class, so encoded base6 // browser_use/telemetry/service.py:29,39 reproduces both reported outcomes for enc |
| `browser-use-6624` | `D-f02` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Same percent-encoding gap in the whsec_ class at service.py:29, with a concrete  // browser_use/telemetry/service.py:29 excludes percent escapes from the whsec_ bra |
| `browser-use-6624` | `E-f01` | wachiman-v2-ci | `real-minor` | `real-important` | `disagree-high-vs-other` | scrub_secrets leaves dict keys and set containers unscrubbed (service.py:41-44). // browser_use/telemetry/service.py:41 copies keys unchanged. browser_use/telemetry |
| `fiber-5004` | `B-f01` | coderabbit | `real-important` | `real-important` | `exact` | limiter_fixed.go:72 decrements currHits whenever remaining<0 && SkipFailedReques // limiter_fixed.go:72-87 and limiter_sliding.go:69-95 decrement and persist the hi |
| `fiber-5004` | `D-f01` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Same mechanism: the hit is removed before LimitReached decides the final status  // limiter_sliding.go:69-71 removes every over-limit hit before LimitReached runs a |
| `fiber-5004` | `E-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | Same root cause: the refusal hit is removed before LimitReached sets its status, // limiter_fixed.go:72-87 and limiter_sliding.go:69-95 exclude refusals before thei |
| `fiber-5004` | `E-f02` | pullfrog-byok | `real-minor` | `style-nit` | `disagree-real-vs-noise` | config.go:80-84 godoc for SkipFailedRequests is unchanged, while the markdown ta // config.go:80-84 already states that requests with status codes of 400 or above a |
| `agent-orchestrator-11369` | `A-f01` | wachiman-v2-ci | `real-important` | `real-important` | `exact` | ThisComputerAccess.tsx:195 renders the switch only when `typeof record.cloudSess // contracts/cloud/openapi.yaml:9940,9955-9957 permits omission of cloudSessions an |
| `agent-orchestrator-11369` | `B-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | The new `host` field text documents 503 HOST_OFFLINE. The createWorkerChild resp // contracts/cloud/openapi.yaml:15017-15018 explicitly documents 503 HOST_OFFLINE,  |
| `agent-orchestrator-11369` | `B-f02` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | account-remote-hosts.ts:51-53 uses the default 10s timeout through AbortSignal.t // account-remote-hosts.ts:15-21,52 applies a 10-second timeout. renderer-client.ts |
| `agent-orchestrator-11369` | `C-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | Same mismatch as A-f01: the contract at openapi.yaml:9957 says absent means fals // contracts/cloud/openapi.yaml:9940,9955-9957 allows an omitted cloudSessions valu |
| `agent-orchestrator-11369` | `D-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Same root cause as A-f01. The typeof gate at ThisComputerAccess.tsx:195 contradi // packages/cloud-client/src/schema.ts:4863-4864 confirms the optional boolean and  |
| `agent-orchestrator-11369` | `E-f01` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Same root cause as A-f01. The row is gated on field presence, but the contract m // contracts/cloud/openapi.yaml:9940,9955-9957 permits an absent cloudSessions fiel |
| `fiber-4973` | `B-f03` | coderabbit | `style-nit` | `real-minor` | `disagree-real-vs-noise` | This is test cleanup hygiene on assertion failure only. There is no production d // listen_test.go:1801-1802 blocks the shutdown hook until release is closed at lin |
| `cline-15644` | `A-f01` | wachiman-v2-ci | `real-important` | `real-important` | `exact` | main.ts:980 now derives isYoloMode from effectiveMode, so default one-shot runs  // main.ts:980,1102-1103,1124 disables spawn and teams and discards teamName for im |
| `cline-15644` | `B-f01` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | README team examples with --team-name and no --act now run in yolo and lose team // apps/cli/README.md:127-128,146-147 promises team support and demonstrates named  |
| `cline-15644` | `B-f02` | greptile | `real-important` | `false-positive` | `disagree-high-vs-other` | utils/hooks.ts:176 createRuntimeHooks returns no hooks when yolo is true, and ru // utils/hooks.ts:176-181 disables the CLI runtime callbacks, but Core independentl |
| `cline-15644` | `C-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Same root cause as A-f01: effectiveMode drives isYoloMode, so spawn/team tools,  // main.ts:896-901,980,1102-1103,1124 applies the explicit-yolo team restrictions t |
| `cline-15644` | `C-f02` | wachiman-v2-local | `style-nit` | `real-minor` | `disagree-real-vs-noise` | --act is hideHelp (program.ts:95) but the new help and docs mention it. The flag // program.ts:93-95 explicitly hides --act, while line 120 now advertises it in arg |
| `cline-15644` | `D-f01` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | The yolo preset in core presets.ts:98-110 disables search, web fetch, skills and // main.ts:885-901,1096 changes the default mode despite existing wildcard auto-app |
| `cline-15644` | `D-f02` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Same as A-f01: /team one-shot and --team-name stop working because isYoloMode fo // main.ts:980,1102-1103,1124 disables team capabilities and drops the requested na |
| `cline-15644` | `E-f01` | pullfrog-byok | `real-critical` | `real-important` | `both-high` | Same root cause and the strongest evidence: main.test.ts:1573 expects enableAgen // main.test.ts:1573-1589 invokes an unflagged /team prompt and explicitly expects  |
| `cline-15644` | `E-f02` | pullfrog-byok | `real-minor` | `false-positive` | `disagree-real-vs-noise` | With empty piped stdin and no prompt, nonInteractive is true because stdinHasPip // main.ts:70-71 accepts only FIFOs and regular files, excluding the /dev/null char |
| `agent-orchestrator-9954` | `B-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Verified: gates at review_done.go:111/121/146 never call MarkReviewRunNoticeSent // review/review.go:639 captures the initial worker policy, while service/review/re |
| `agent-orchestrator-9954` | `B-f03` | wachiman-v2-local | `real-important` | `real-important` | `exact` | review_done.go:111 and :142-148 read the requester's AutoInjectReview. The DB tr // review/review.go:376-384 permits a distinct active requester. The requester migr |
| `agent-orchestrator-9954` | `C-f01` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Same mismatch: the gate checks the requester's switch while the trigger and run  // cli/review.go:469-473 records the invoking session as requester, and review.sql: |
| `agent-orchestrator-9954` | `C-f02` | wachiman-v2-opus-ci | `real-important` | `real-important` | `exact` | Failed/cancelled transitions never refresh run.AutoInjectReview (only the submit // The CLI requests EnableAutoInject by default at cli/review.go:464. review/review |
| `agent-orchestrator-9954` | `D-f01` | coderabbit | `unverifiable` | `real-important` | `disagree-high-vs-other` | service/chat has no AutoInjectReview reference, so the Chat dispatch path does n // review_done.go:151-153,328 submits Chat notices and feedback through Nudge. serv |
| `agent-orchestrator-9954` | `E-f01` | pullfrog-byok | `real-important` | `real-important` | `exact` | Same mechanism as C-f02: for failed, cancelled or superseded passes where the to // review/review.go:639 snapshots the worker before service/review/review.go:562 en |
| `agent-orchestrator-9954` | `E-f02` | pullfrog-byok | `real-important` | `real-important` | `exact` | The live toggle read at lines 111 and 142-148 is the requester's session, not ru // review_done_test.go:697-715 demonstrates that an orchestrator can receive a work |
| `agent-orchestrator-11380` | `B-f01` | wachiman-v2-local | `false-positive` | `style-nit` | `both-noise` | The updated test assertion (attach: 1) is expected, and the finding itself says  // terminal-mux.ts:277-285 increments attachSeq from zero for the first open, so te |
| `agent-orchestrator-11380` | `C-f07` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | In terminal-mux.ts the `opened` branch only sets replayBoundary to false when th // terminal-mux.ts:248-250 dispatches mismatched numbered opened frames with replay |
