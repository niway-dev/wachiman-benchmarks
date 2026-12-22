# OSS Benchmark Analytics Report

> **Methodology rule:** `representative` (blind consecutive PRs) and `target` (escaped / rival-challenge stress-tests)
> are reported in separate sections and NEVER blended into a single headline score.

## Mode 1: Representative Sample (12 PRs, 5 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 19
- **Blind judge spend:** $0.00

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 12 | 16 | **5** (5 clusters) | 5 | 5 (2 FP) | **33%** | 0.17 | 80% |
| pullfrog | deepseek-v4.1-flash-1017 | 3 | 2 | **0** (0 clusters) | 2 | 0 (0 FP) | **0%** | 0.00 | 100% |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 12 | 22 | **9** (9 clusters) | 10 | 2 (0 FP) | **43%** | 0.00 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 15 | **6** (6 clusters) | 5 | 3 (1 FP) | **43%** | 0.08 | 80% |
| wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci) | 12 | 9 | **3** (3 clusters) | 4 | 2 (0 FP) | **33%** | 0.00 | 100% |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 12 | 14 | **8** (7 clusters) | 4 | 2 (1 FP) | **57%** | 0.08 | 100% |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 12 | 21 | **12** (12 clusters) | 5 | 3 (0 FP) | **60%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 10 | 13 | **5** (5 clusters) | 3 | 5 (0 FP) | **38%** | 0.00 | 100% |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 12 | 15 | **5** (5 clusters) | 8 | 1 (0 FP) | **36%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 1 | 1 | **1** (1 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |
| cubic | oss(undisclosed) | 1 | 2 | **2** (2 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 0 / +1 / -2 | 3 vs 2 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 4 / **+1** / -2 | 2 / +3 / -3 | 16 vs 15 | 5 (2 FP) vs 3 (1 FP) |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 10 | 0 / **+3** / -5 | 0 / +4 / -3 | 11 vs 13 | 4 (1 FP) vs 5 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 3 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +3 / -1 | 5 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 4 / **+5** / -2 | 2 / +7 / -3 | 22 vs 15 | 2 (0 FP) vs 3 (1 FP) |
| wachiman-minimax-m4-low | coderabbit | oss(undisclosed) | 10 | 1 / **+5** / -4 | 1 / +7 / -2 | 17 vs 13 | 2 (0 FP) vs 5 (0 FP) |
| wachiman-minimax-m4-low | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | cubic | oss(undisclosed) | 1 | 2 / **+0** / -0 | 0 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 0 / +1 / -2 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 2 / **+1** / -4 | 1 / +2 / -4 | 9 vs 15 | 2 (0 FP) vs 3 (1 FP) |
| wachiman-v2-ci | coderabbit | oss(undisclosed) | 10 | 0 / **+1** / -5 | 0 / +2 / -3 | 6 vs 13 | 2 (0 FP) vs 5 (0 FP) |
| wachiman-v2-ci | greptile | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +0 / -1 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 4 / **+3** / -2 | 2 / +2 / -3 | 14 vs 15 | 2 (1 FP) vs 3 (1 FP) |
| wachiman-deepseek-low | coderabbit | oss(undisclosed) | 10 | 0 / **+6** / -5 | 1 / +3 / -2 | 13 vs 13 | 2 (1 FP) vs 5 (0 FP) |
| wachiman-deepseek-low | greptile | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +0 / -0 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 6 / **+6** / -0 | 2 / +3 / -3 | 21 vs 15 | 3 (0 FP) vs 3 (1 FP) |
| wachiman-sonnet56 | coderabbit | oss(undisclosed) | 10 | 3 / **+5** / -2 | 1 / +3 / -2 | 16 vs 13 | 3 (0 FP) vs 5 (0 FP) |
| wachiman-sonnet56 | greptile | oss(undisclosed) | 1 | 1 / **+1** / -0 | 0 / +1 / -0 | 3 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | cubic | oss(undisclosed) | 1 | 2 / **+0** / -0 | 0 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +3 / -1 | 4 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 12 | 5 / **+0** / -1 | 4 / +3 / -1 | 15 vs 15 | 1 (0 FP) vs 3 (1 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 10 | 1 / **+3** / -4 | 1 / +5 / -2 | 12 vs 13 | 1 (0 FP) vs 5 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 12 | 3 / **+6** / -2 | 2 / +7 / -3 | 22 vs 16 | 2 (0 FP) vs 5 (2 FP) |
| wachiman-minimax-m4-low | wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci) | 12 | 2 / **+7** / -1 | 3 / +6 / -0 | 22 vs 9 | 2 (0 FP) vs 2 (0 FP) |
| wachiman-minimax-m4-low | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 12 | 5 / **+4** / -2 | 3 / +6 / -1 | 22 vs 14 | 2 (0 FP) vs 2 (1 FP) |
| wachiman-minimax-m4-low | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 12 | 6 / **+3** / -6 | 4 / +5 / -1 | 22 vs 21 | 2 (0 FP) vs 3 (0 FP) |
| wachiman-minimax-m4-low | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 12 | 4 / **+5** / -1 | 5 / +4 / -2 | 22 vs 15 | 2 (0 FP) vs 1 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2570` (middleapi/orpc#2570)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257-266 returns a successful fallback without recording the encoding exception. TracingHandlerPlugi
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:257-266 absorbs the first encoding exception when the retry succeeds. Pino's routing interceptor th
  - [style-nit|d2|other] schema-utils.ts:66-69 describes the retained fields without explicitly promising complete paths. Lines 77-87 i
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257-266 retains the encoding exception only as the replacement error's cause. The RPC codec at rpc-
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:235-237 handles only the original exception and skips procedure failures. The subsequent encoding e
- **wachiman-sonnet56:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:175-227 places ordinary interceptors inside the error-handling boundary. Encoding occurs afterward 
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:235-237 can record only the original exception. The encoding exception caught at line 257 is never 
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:140-144 wraps error encoding in routing interceptors, but lines 257-266 convert the first encoding 

#### `bunkerweb-4162` (bunkerity/bunkerweb#4162)
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|cross-file-contract] Configurator.py:36,409,431 permits comma-separated values when regex validation is disabled. badbehavior.lua:6
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|data-integrity] The diff changes only .relver within LuaJIT. src/deps/src/luajit/src/Makefile:508,691 reads that stamp for ven
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|test-gap] badbehavior.lua:66-69 explicitly fixes status 0 matching 400. _t2_helpers.py:181 defaults to 403, and test_bad
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|data-integrity] The .relver change from 1794214561 to 1794219942 has no accompanying LuaJIT source change. src/Makefile:508,69
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|test-gap] The existing log test at test_badbehavior_report_limits_lua.py:22,43-45 checks a legitimate 403 increment. _t2
  - [real-minor:c02|d3|data-integrity] The isolated .relver modification changes the generated LuaJIT version through src/deps/src/luajit/src/Makefil
- **wachiman-sonnet56:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `fiber-4876` (gofiber/fiber#4876)
- **pullfrog-byok:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-145 attaches the registry comment to parseConstraintInt, leaving builtinConstraints at line 
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-144 forms one contiguous comment block above parseConstraintInt. The registry declaration at
- **wachiman-sonnet56:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:143-151 separates the registry comment at line 142 from builtinConstraints at line 153. The misp
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-145 confirms the registry sentence now opens the helper's documentation. Restoring it above 
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-144 is the comment block for parseConstraintInt at line 145, while builtinConstraints at lin
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-145 places the registry sentence in the helper's documentation, and line 152 separates the h
- **wachiman-deepseek-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-144 forms a single documentation block for parseConstraintInt at line 145, leaving builtinCo

#### `ast-grep-3172` (ast-grep/ast-grep#3172)
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] crates/lsp/tests/basic.rs:705-710 and 742-750 construct both URI paths beneath the manifest directory. On an o
- **wachiman-sonnet56:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The fixtures at crates/lsp/tests/basic.rs:705-710 and 742-750 preserve the canonical base prefix on a normal L
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The prefix check at crates/lsp/src/lib.rs:243-244 succeeds for both fixtures at crates/lsp/tests/basic.rs:705-
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The Ubuntu workspace job at .github/workflows/coverage.yaml:12-23 uses a standard checkout. Both new fixtures 
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] crates/lsp/tests/basic.rs:742-750 verifies that the unsaved file is absent, but crates/lsp/src/lib.rs:243-244 
  - [real-minor:c02|d4|async-concurrency] crates/cli/src/config.rs:87-93 canonicalizes the project directory passed to Backend at crates/cli/src/lsp.rs:
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] crates/lsp/tests/basic.rs:705-710 and 742-750 use the same manifest directory for the base and document paths.
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] On ordinary Unix checkouts, both document paths at crates/lsp/tests/basic.rs:710 and 747-750 already have the 

#### `cline-16094` (cline/cline#16094)
- **wachiman-v2-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2144-2153 publishes bundled capabilities before awaiting live models at 2177. An absent mod
  - [real-minor:c02|d2|test-gap] chat-input-bar.test.tsx:1847-1852 and 1913-1921 now supply reasoning support both initially and after refresh.
- **wachiman-sonnet56:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d5|cross-file-contract] chat-input-bar.tsx:947 clears both fields with undefined. chat-session/helpers.ts:164-173 retains undefined an
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2357-2369 explicitly preserves remembered live-only models. Lines 2144-2153 publish bundled
  - [real-minor:c02|d2|test-gap] chat-input-bar.test.tsx:1847-1852 and 1913 now keep the capability true throughout the High-selection test. Th
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2040-2060 and 2091-2096 deliberately retain models absent from the catalog. Lines 246-257 n
- **wachiman-v2-local:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] sidecar/ARCHITECTURE.md:181-190 confirms that bundled catalog loading precedes endpoint discovery for Ollama. 
  - [real-minor:c02|d2|test-gap] chat-input-bar.test.tsx:1847-1852 and 1913-1921 change the High-selection scenario to continuously supported m
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] chat-input-bar.test.tsx:1913-1921 now exercises only a supported refresh while retaining the no-change asserti
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] provider-schema.ts:31 makes supportsReasoning optional, and local-provider-service.test.ts:1483-1511 explicitl
  - [real-minor:c02|d2|test-gap] chat-input-bar.test.tsx:1913 adds supportsReasoning: true to the refresh and 1921 changes the disabled asserti
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **greptile:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2144-2153 marks bundled capabilities available before awaiting the live list at 2177. Lines

#### `orpc-2591` (middleapi/orpc#2591)
- **wachiman-v2-opus-ci:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] handler.test.ts:47 now exercises Effect.die and line 52 asserts defined is false. The declared failure at hand
  - [real-minor:c02|d3|cross-file-contract] The PR title includes middleware, but middleware.ts:38 and 63-67 retain unrestricted failure types, and middle
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] handler.test.ts:47 replaces the direct failure with a defect. The remaining generator failure at lines 178-180
  - [real-minor:c03|d3|error-handling] error.test.ts:33-41 explicitly verifies that catchORPCError ignores defects. The guidance at effect.mdx:135-14
- **pullfrog-byok:** 2 total (**0 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-minor:c02|d3|cross-file-contract] middleware.ts:38 and 63-67 still permit arbitrary failures, while line 21 gives next() an unknown error channe
  - [false-positive|d3|error-handling] effect.mdx:180-193 uses Effect.catchCause and Cause.squash, which handle defects. The example never instructs 
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] handler.test.ts:30-52 retains the failure-oriented title while testing an undeclared defect. handler.test-d.ts
- **wachiman-sonnet56:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] handler.test.ts:47 exercises a defect, while lines 173-223 exercise wrapper-based mapping and defect conversio
  - [real-minor:c04|d4|cross-file-contract] context.ts:82-104 presents mapError for both handlers and middleware. handler.ts:53-61 now excludes ordinary d
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c05|d3|cross-file-contract] effect.mdx:140-142 accesses input.id without an input schema. server/src/builder.ts:288-295 uses InferSchemaOu
- **wachiman-v2-local:** 2 total (**0 High**, 0 Minor, 2 Noise / 1 FP)
  - [style-nit|d2|other] handler.test.ts:30 describes a failure while line 47 produces a defect. The finding requests only a more preci
  - [false-positive|d2|other] The type restriction is real, but bench-pr and head are the local checkout branch and commit subject. The actu

#### `browser-use-6624` (browser-use/browser-use#6624)
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29 excludes percent escapes from the webhook secret body. Executing the scrub
  - [unverifiable|d4|state-transition] browser_use/telemetry/service.py:111 enables exception autocapture and tests/ci/test_telemetry.py:31 calls shu
- **wachiman-deepseek-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29 stops matching at the first percent sign, and line 39 replaces only the ma
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d2|security-auth] The character class and minimum length at browser_use/telemetry/service.py:29 allow an internal percent escape
  - [unverifiable|d3|api-spec-misuse] browser_use/telemetry/service.py:111-112 registers the hook, and tests/ci/test_telemetry.py:29-35 explicitly c
- **wachiman-v2-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|security-auth] browser_use/telemetry/service.py:41 preserves dictionary keys. Contrary to the finding's assumption about fixe
- **wachiman-minimax-m4-low:** 3 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29,39 cannot consume encoded base64 punctuation. An escape before 32 characte
  - [real-important:c02|d4|security-auth] browser_use/tools/registry/service.py:150-166 preserves custom parameter annotations, including dictionaries. 
  - [unverifiable|d3|api-spec-misuse] browser_use/telemetry/service.py:107-113 supplies before_send, and tests/ci/test_telemetry.py:29-35 checks the
- **wachiman-v2-local:** 3 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|state-transition] tests/ci/test_telemetry.py:20-22 already extracts the undecorated class from the closure by selecting the cell
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29 requires 32 consecutive permitted characters after whsec_. A %2B after 20 
  - [unverifiable|d3|api-spec-misuse] browser_use/telemetry/service.py:40-41 returns a dictionary for dictionary input, and line 112 registers the h
- **cubic:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|security-auth] At the reviewed head, browser_use/telemetry/service.py:41 still preserves keys unchanged. browser_use/agent/se
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29 excludes the percent sign, so encoded + or / characters interrupt the requ
- **wachiman-sonnet56:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d2|security-auth] browser_use/telemetry/service.py:29,39 leaves a webhook secret intact when %2F occurs after 16 body characters
  - [real-important:c02|d4|security-auth] browser_use/agent/service.py:2217-2222 serializes action parameters and line 2253 sends them as action_history

#### `fiber-5004` (gofiber/fiber#5004)
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_fixed.go:72-87 and limiter_sliding.go:69-95 remove the hit before limiter.go:101-113 invokes LimitReac
  - [style-nit|d2|other] config.go:80-84 already states that requests with status >= 400 are excluded, which covers 429 responses. The 
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-sonnet56:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_sliding.go:69-70 removes every excess hit before limiter.go:113 calls the custom handler. At rollover,
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|other] For an already-open fixed window, limiter_fixed.go:129-135 leaves expiration unchanged and lines 61-73 cancel 
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] Both strategies decrement before calling reject and return directly from it at limiter_fixed.go:87 and limiter
  - [real-minor:c01|d3|cross-file-contract] docs/middleware/limiter.md:192-193 describes replaceable 429 responses and status-based exclusion, while limit
- **coderabbit:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] The defect remains in the reviewed code. limiter_fixed.go:72-87 removes and persists the hit before limiter.go

#### `biome-13614` (biomejs/biome#13614)
- **wachiman-v2-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] expr_ext.rs:835-843 assigns primary precedence to object, function and class expressions. use_exponentiation_o
  - [real-minor:c01|d3|test-gap] invalidAsiHazard.js:1-28 omits object, function and class bases. These are concrete coverage gaps because use_
- **wachiman-sonnet56:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] use_exponentiation_operator.rs:119-123,164-187 and 268-278 emit an unparenthesized object or function base at 
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|logic-edge-case] ast_utils.rs:182-214 treats postfix update tokens as possible continuation points, so use_exponentiation_opera
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `agent-orchestrator-11369` (OrchestratorInc/agent-orchestrator#11369)
- **wachiman-v2-local:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 permits omission and defines it as false. account-remote-hosts.ts:30-36 preserves 
- **wachiman-minimax-m4-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9230-9235 defines the setter and 9940,9955-9957 allows an omitted false value. ThisComputerAccess
- **wachiman-v2-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] The optional boolean in openapi.yaml:9940,9955-9957 reaches ThisComputerAccess.tsx:68 unchanged. The boolean g
- **wachiman-v2-opus-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9955-9957 defines omission as false, while 9967-9972 separately describes deployment capabilities
- **coderabbit:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d3|cross-file-contract] openapi.yaml:15017-15018 explicitly documents 503 HOST_OFFLINE, but createWorkerChild at 8102-8125 declares ne
  - [real-important:c03|d4|async-concurrency] account-remote-hosts.ts:15-21,51-52 applies a 10-second timeout. renderer-client.ts:37-46 races the bridge pro
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 and schema.ts:4863-4864 allow omission as false. ThisComputerAccess.tsx:68,195 ins
- **wachiman-sonnet56:** 4 total (**3 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] account-remote-hosts.ts:30-36 returns the host records unchanged. An omitted cloudSessions value permitted by 
  - [unverifiable|d3|cross-file-contract] openapi.yaml:15018-15020 names seven fields but never says they are the only fields returned. The 201 schema a
  - [real-important:c02|d3|cross-file-contract] openapi.yaml:15011-15018 documents HOST_REFUSED and HOST_OFFLINE. The response map at 8102-8125 omits 503 and 
  - [real-important:c03|d4|async-concurrency] The setter at account-remote-hosts.ts:51-52 inherits the timeout at lines 15-21. renderer-client.ts:37-46 stop
- **wachiman-deepseek-low:** 3 total (**3 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] The guard at ThisComputerAccess.tsx:195 excludes undefined even though openapi.yaml:9940,9955-9957 explicitly 
  - [real-important:c01|d3|cross-file-contract] cloud-cp-proxy.ts:294-297 removes tokens without defaulting cloudSessions, and account-remote-hosts.ts:32 retu
  - [real-important:c04|d4|async-concurrency] ThisComputerAccess.tsx:191 permits sharing changes during a Cloud-sessions write. Lines 127-148 delete and ref

#### `agent-orchestrator-9954` (OrchestratorInc/agent-orchestrator#9954)
- **wachiman-v2-opus-ci:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] service/review/review.go:761-766 passes RequesterSessionID to delivery, while 20261119061500000_review_request
  - [real-important:c02|d4|state-transition] review/review.go:639 captures the worker's original setting before service/review/review.go:562 enables it. Fa
- **wachiman-sonnet56:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|state-transition] cli/review.go:464 and mcpserver/catalog.go:438 enable injection by default. The run captures the previous sett
  - [real-important:c01|d4|cross-file-contract] session_manager/manager.go:7250 permits both sessions to inherit a disabled project policy. service/review/rev
- **pullfrog-byok:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|state-transition] service/review/review.go:977 refreshes the snapshot on submission, whereas review/run_lifecycle.go:225,358,383
  - [real-important:c01|d4|cross-file-contract] review_done_test.go:697-715 establishes delivery to a distinct orchestrator. service/review/review.go:965-977 
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|state-transition] review_done.go:121-123 skips immutable false snapshots without changing notice state or attempts. review.sql:1
- **wachiman-v2-local:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|state-transition] review_done.go:111-123,146-148 leaves skipped notices pending, and review.sql:198-219 provides neither expiry 
  - [real-minor:c04|d3|test-gap] review_done_test.go:792-805 uses a completed approved run and checks only message count. Existing failed and c
  - [real-important:c01|d4|cross-file-contract] review/review.go:376-384 allows a distinct active requester with matching project and bot. The trigger at 2026
- **wachiman-minimax-m4-low:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] cli/review.go:469-473 records the orchestrator as requester, and service/review/review.go:761-766 routes deliv
  - [real-important:c02|d4|state-transition] service/review/review.go:549-562 explicitly enables delivery for an existing pass. Its initial false snapshot 
- **wachiman-deepseek-low:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] Both service/review/review.go:761-766 and review.sql:205-209 identify the requester as the delivery target. Th
  - [real-important:c02|d4|state-transition] mcpserver/catalog.go:438 requests auto-enablement, which service/review/review.go:562 applies after insertion.
  - [real-minor:c05|d4|async-concurrency] service/session/service.go:1738-1745 updates the setting independently of reviewNoticeMu. A toggle can commit 
- **coderabbit:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c06|d5|async-concurrency] reactions.go:1164-1171 and review_done.go:146-153 gate initial submission. review_done.go:189-195,223-224 expl

#### `agent-orchestrator-11380` (OrchestratorInc/agent-orchestrator#11380)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|cross-file-contract] protocol.go:46-48 promises one boundary per attach. attachment.go:187-215 retries copyOut, which invokes onRep
- **wachiman-sonnet56:** 3 total (**1 High**, 0 Minor, 2 Noise / 0 FP)
  - [real-important:c02|d4|state-transition] useTerminalSession.ts:931 calls flushReplay() on input. Lines 717-725 disable buffering without setting replay
  - [style-nit|d1|other] manager.go:787-793 and the other cited additions contain multiline explanations exceeding AGENTS.md:100's one-
  - [style-nit|d1|other] useTerminalSession.test.tsx:809-810 and 841-842 contain multiline test narration contrary to AGENTS.md:100. Th
- **coderabbit:** 7 total (**1 High**, 1 Minor, 5 Noise / 0 FP)
  - [real-minor:c03|d2|test-gap] attach_test.go:186-196 returns accumulated bytes for either end or an error, discarding which occurred. The as
  - [style-nit|d3|other] byte_pipe.go:77-81 introduces a blocking method without the context argument prescribed by AGENTS.md:106. Howe
  - [style-nit|d1|other] proto.go:42-44 and byte_pipe.go:72-76 contain multiline comments exceeding AGENTS.md:100's limit. The requeste
  - [style-nit|d1|other] attachment.go:60-62 and 219-223, manager.go:787-793, and the cited frontend additions contain multiline explan
  - [style-nit|d1|other] XtermTerminal.tsx:2040-2045 and XtermTerminal.test.tsx:582-583 exceed the one-line comment rule in AGENTS.md:1
  - [style-nit|d1|other] terminal-local-echo.ts:486-488 explains an ordering constraint over three lines despite AGENTS.md:100's one-li
  - [real-important:c04|d4|async-concurrency] terminal-mux.ts:248-250 delivers mismatched numbered opened frames with replayBoundary false. The replacement 
- **wachiman-deepseek-low:** 4 total (**2 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-important:c05|d4|state-transition] useTerminalSession.ts:795 stores each chunk's source and 680 honors it during normal draining. Teardown at 321
  - [real-minor:c01|d4|cross-file-contract] attachment.go:192 and 246-248 forward a boundary on every qualifying runtime stream. The one-shot opened guard
  - [real-important:c06|d4|async-concurrency] manager.go:767-769 enqueues data without an attach number, and terminal-mux.ts:244-245 dispatches it solely by
  - [false-positive|d2|test-gap] terminal-mux.ts:276-285 assigns the first open number 1, matching terminal-mux.test.ts:145. The wire change is
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-low:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|async-concurrency] terminal-mux.test.ts:261-266 explicitly expects a stale opened frame to produce opened:false. terminal-mux.ts:
  - [real-important:c06|d5|async-concurrency] manager.go:767-769 sends unnumbered data even from an attachment awaiting closure, as manager_test.go:1620-163
  - [real-minor:c01|d4|cross-file-contract] attachment.go:355-365 suppresses subsequent opened notifications, while 192 and 246-248 continue reporting bou
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d2|other] terminal-mux.test.ts:145 correctly expects the number generated by terminal-mux.ts:276-285. Both terminal-mux.
- **wachiman-v2-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] manager.go:787-793, attachment.go:219-223, and XtermTerminal.tsx:2040-2045 contain multiline comments exceedin

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 12 | $0.18 | $0.16 | $0.24 | $0.12 / $0.02 / $0.04 | 28.4 | 244s | light=5, standard=4, exhaustive=3 | 3 |
| wachiman-deepseek-low | 12 | $0.04 | $0.03 | $0.08 | $0.03 / $0.01 / $0.00 | 26.8 | 440s | light=7, standard=2, exhaustive=3 | 2 |
| wachiman-v2-local | 12 | $0.38 | $0.26 | $0.91 | $0.23 / $0.12 / $0.03 | 24.4 | 92s | light=7, standard=2, exhaustive=3 | 1 |
| wachiman-v2-ci | 12 | $0.33 | $0.20 | $1.33 | $0.21 / $0.10 / $0.02 | 21.3 | 77s | light=8, standard=1, exhaustive=3 | 0 |
| wachiman-v2-opus-ci | 12 | $0.69 | $0.49 | $1.66 | $0.52 / $0.15 / $0.02 | 21.3 | 114s | light=6, standard=3, exhaustive=3 | 1 |
| wachiman-sonnet56 | 12 | $0.54 | $0.31 | $0.54 | $0.39 / $0.09 / $0.06 | 35.3 | 131s | light=7, standard=2, exhaustive=3 | 1 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 12 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-minimax-m4-low | 12 | $0.18 | $0.16 | $2.14 | $0.24 | $0.12 | 9 / 18 | 28.4 | 244s |
| **Overall** | pullfrog-byok | 12 | $0.74 | $0.67 | $8.84 | $1.47 | $0.80 | 6 / 11 | 19.9 | 113s |
| `byok-heavy` | wachiman-minimax-m4-low | 2 | $0.43 | $0.43 | $0.87 | $0.22 | $0.17 | 4 / 5 | 52.0 | 415s |
| `byok-heavy` | pullfrog-byok | 2 | $1.17 | $1.17 | $2.33 | $1.17 | $1.17 | 2 / 2 | 27.0 | 207s |
| `byok-medium` | wachiman-minimax-m4-low | 5 | $0.17 | $0.16 | $0.84 | $0.21 | $0.12 | 4 / 7 | 27.4 | 288s |
| `byok-medium` | pullfrog-byok | 5 | $0.68 | $0.70 | $3.41 | $1.14 | $0.85 | 3 / 4 | 19.2 | 101s |
| `byok-small` | wachiman-minimax-m4-low | 5 | $0.09 | $0.06 | $0.43 | $0.43 | $0.07 | 1 / 6 | 20.0 | 132s |
| `byok-small` | pullfrog-byok | 5 | $0.62 | $0.54 | $3.09 | $3.09 | $0.62 | 1 / 5 | 17.8 | 88s |

### Where wachiman-minimax-m4-low catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `async-concurrency` | 6 | 2 | 4 | 33% |
| Defect class | `cross-file-contract` | 6 | 3 | 3 | 50% |
| Defect class | `state-transition` | 4 | 1 | 3 | 25% |
| Defect class | `security-auth` | 2 | 2 | 0 | 100% |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 15 | 8 | 7 | 53% |
| Evidence location | `same-file-outside-diff` | 3 | 0 | 3 | 0% |
| Evidence location | `in-diff` | 1 | 1 | 0 | 100% |
| Difficulty | `d4` | 13 | 6 | 7 | 46% |
| Difficulty | `d5` | 3 | 1 | 2 | 33% |
| Difficulty | `d3` | 2 | 1 | 1 | 50% |
| Difficulty | `d2` | 1 | 1 | 0 | 100% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `agent-orchestrator-9954` | real-important | 5/5 | `async-concurrency` | `cross-file` | coderabbit | reactions.go:1164-1171 and review_done.go:146-153 gate initial submission. review_done.go:189-195,223-224 explicitly recognizes queued Chat notices. service/session/service.go:1738-1745 only persists the toggle, while service/chat/controller.go:2505-2521 dispatches previously queued turns through SendTurn at line 2194 without checking review policy. An already queued relay can therefore reach the agent after opt-out. |
| `cline-16094` | real-important | 5/5 | `cross-file-contract` | `cross-file` | wachiman-sonnet56 | chat-input-bar.tsx:947 clears both fields with undefined. chat-session/helpers.ts:164-173 retains undefined and desktop-client.ts:708 serializes the request with JSON.stringify, omitting those keys. sidecar/chat-session.ts:780-800 preserves previous reasoning fields during the merge, and 1733-1777 passes that merged configuration into the rebuild or connection update. connection-update.ts:37 also specifies that omitted thinking preserves existing state. |
| `agent-orchestrator-11369` | real-important | 4/5 | `async-concurrency` | `cross-file` | coderabbit, wachiman-sonnet56 | account-remote-hosts.ts:15-21,51-52 applies a 10-second timeout. renderer-client.ts:37-46 races the bridge promise without cancelling the main-process fetch at cloud-cp-proxy.ts:452-457. ThisComputerAccess.tsx:155-158 can refetch before the write commits and leave the displayed permission stale. |
| `agent-orchestrator-11369` | real-important | 4/5 | `async-concurrency` | `same-file-outside-diff` | wachiman-deepseek-low | ThisComputerAccess.tsx:191 permits sharing changes during a Cloud-sessions write. Lines 127-148 delete and refresh the listing independently, while lines 151-159 retain unscoped pending state and allow a late failure to restore the cleared error. A re-listed host can display the previous request's pending value or error at lines 201-208. The final invalidation refreshes host data but does not clear that error. |
| `agent-orchestrator-11380` | real-important | 4/5 | `state-transition` | `same-file-outside-diff` | wachiman-sonnet56 | useTerminalSession.ts:931 calls flushReplay() on input. Lines 717-725 disable buffering without setting replayTailPending, so line 703 discards the subsequent boundary even with outstanding writes. Lines 622-632 and 786-797 then require the live queue to drain before revealing, potentially keeping a busy pane covered indefinitely. |
| `agent-orchestrator-11380` | real-important | 4/5 | `state-transition` | `cross-file` | wachiman-deepseek-low | useTerminalSession.ts:795 stores each chunk's source and 680 honors it during normal draining. Teardown at 321 and 717-720 reaches line 613, which substitutes initialWriteSource for every queued chunk. XtermTerminal.tsx:2089-2098 and 2110-2113 consequently suppress live cursor-request tracking and resize completion for those bytes. |
| `agent-orchestrator-9954` | real-important | 4/5 | `state-transition` | `cross-file` | wachiman-v2-local | review_done.go:111-123,146-148 leaves skipped notices pending, and review.sql:198-219 provides neither expiry nor policy filtering. False snapshots remain eligible for every sweep, while previously enabled snapshots can deliver after re-enablement because review_done.go:237-239,351-390 has no freshness rejection. The claim that every skipped notice is permanently undeliverable is too broad, and line 111 returns before the per-session list query. |
| `cline-16094` | real-important | 4/5 | `async-concurrency` | `cross-file` | wachiman-v2-ci, wachiman-sonnet56, pullfrog-byok, wachiman-v2-local, greptile | chat-input-bar.tsx:2144-2153 publishes bundled capabilities before awaiting live models at 2177. An absent model yields false at 246-257, triggering the clear at 945-949. page.tsx:2680-2695 stores that clear, so the subsequent seed at 957-977 can replace a carried-over High with Low when no provider preference exists. |
| `fiber-5004` | real-important | 4/5 | `cross-file-contract` | `cross-file` | pullfrog-byok, wachiman-sonnet56, wachiman-v2-opus-ci, coderabbit | limiter_fixed.go:72-87 and limiter_sliding.go:69-95 remove the hit before limiter.go:101-113 invokes LimitReached. A callback can replace 429 or drop the connection. Both paths bypass the effective-status and no-response checks at limiter.go:85-95, contradicting docs/middleware/limiter.md:180,192-193. |
| `agent-orchestrator-11369` | real-important | 3/5 | `cross-file-contract` | `same-file-outside-diff` | coderabbit, wachiman-sonnet56 | openapi.yaml:15017-15018 explicitly documents 503 HOST_OFFLINE, but createWorkerChild at 8102-8125 declares neither 503 nor a default response. The generated response mapping in schema.ts:18434-18452 consequently omits that documented outcome. |

## Mode 2: Target Stress-Tests (3 PRs — diagnostic, not blended)

- **Distinct Important+Critical bug clusters found by any reviewer:** 4
- **Blind judge spend:** $0.00

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 3 | 5 | **1** (1 clusters) | 4 | 0 (0 FP) | **20%** | 0.00 | 100% |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 3 | 4 | **2** (2 clusters) | 0 | 2 (1 FP) | **50%** | 0.33 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 4 | **2** (2 clusters) | 1 | 1 (1 FP) | **50%** | 0.33 | 100% |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 3 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 3 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 3 | 9 | **3** (3 clusters) | 4 | 1 (1 FP) | **38%** | 0.33 | 100% |
| coderabbit | oss(undisclosed) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci) | 3 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 1 | 2 | **0** (0 clusters) | 1 | 1 (1 FP) | **0%** | 1.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -1 | 1 / +3 / -0 | 5 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+1** / -1 | 0 / +0 / -1 | 4 vs 4 | 2 (1 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | coderabbit | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 1 vs 1 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +0 / -1 | 2 vs 2 | 1 (1 FP) vs 1 (1 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -1 | 0 / +3 / -1 | 4 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 0 / **+1** / -2 | 0 / +3 / -1 | 4 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-deepseek-low | coderabbit | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | greptile | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +2 / -0 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 2 / **+1** / -0 | 0 / +4 / -1 | 9 vs 4 | 1 (1 FP) vs 1 (1 FP) |
| wachiman-sonnet56 | coderabbit | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +2 / -2 | 3 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 1 / +1 / -0 | 3 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 0 / +0 / -1 | 3 vs 2 | 1 (1 FP) vs 1 (1 FP) |
| wachiman-v2-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -1 | 1 / +1 / -0 | 3 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-v2-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-ci | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +0 / -1 | 1 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 3 | 1 / **+1** / -0 | 0 / +0 / -4 | 4 vs 5 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 3 | 1 / **+1** / -0 | 0 / +0 / -3 | 4 vs 4 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 3 | 1 / **+1** / -0 | 0 / +0 / -3 | 4 vs 4 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 3 | 1 / **+1** / -2 | 0 / +0 / -4 | 4 vs 9 | 2 (1 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | wachiman-v2-ci | wachiman@2.0.0-beta.4(sonnet-5-5,ci) | 3 | 1 / **+1** / -0 | 0 / +0 / -2 | 4 vs 3 | 2 (1 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `fiber-4973` (gofiber/fiber#4973) [escaped]
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] prefork.go:77 registers the master before ListenAndServe at line 109. listen.go:776-779 consumes the pending s
- **wachiman-minimax-m4-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|async-concurrency] listen.go:498-518 binds the second listener and invokes ListenerAddrFunc before registration at line 311. With
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|async-concurrency] The overlapping-shutdown example is concrete. app.go:1505-1510 executes pre-shutdown hooks before inspecting r
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d3|state-transition] listen.go:804-806 removes the completed run, so a subsequent cleanup shutdown sets shutdownPending at lines 82
- **wachiman-deepseek-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|async-concurrency] A synchronous Shutdown inside ListenerAddrFunc at listen.go:517-519 finishes before the second startRun at lin
- **wachiman-sonnet56:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|async-concurrency] app.go:1492-1510 captures the server but does not record active runs before executing hooks. hooks.go:455-463 
  - [real-minor:c04|d3|state-transition] After the first run is removed at listen.go:805, a redundant shutdown arms the next run at lines 828-830. Line
  - [real-minor:c01|d3|cross-file-contract] prefork.go:76-82 consumes pending shutdown on a master run that never passes its draining flag to Serve, and l
- **coderabbit:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|async-concurrency] The second claim identifies the same missed shutdown as B-f01 and E-f01. listen.go:517-518 invokes the callbac
  - [real-minor:c05|d3|test-gap] listen_test.go:1757-1764 starts asynchronous shutdown work, and the OnListen callback at lines 1785-1788 retur
  - [real-minor:c06|d4|resource-leak] listen_test.go:1800-1803 blocks the hook until release, but fatal assertions at lines 1819-1820 can skip the o
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d3|state-transition] A bind failure returns at listen.go:303-306 before registration. Cleanup Shutdown therefore sets shutdownPendi

#### `orpc-2383` (middleapi/orpc#2383) [escaped]
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|cross-file-contract] packages/server/src/router-utils.ts:83-97 produces [a,b,a] for the described divergent builders, while package
- **wachiman-sonnet56:** 3 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [unverifiable|d4|cross-file-contract] packages/server/src/router-utils.ts:86-88 and tests/dedupe/dedupe.test.ts:57-70 confirm that v2 executes auth 
  - [real-minor:c02|d2|other] dedupe-middleware.mdx:126-130 defines both procedures with authProvider first. Lines 137-143 put the anonymous
  - [real-minor:c03|d4|cross-file-contract] packages/contract/src/meta-utils.ts:58-63 skips the shared GET plugin, preserving the router's POST value. pac
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|other] dedupe-middleware.mdx:128-130 places authProvider first on both procedures. The anonymous middleware precedes 
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|cross-file-contract] packages/server/src/router-utils.ts:83-97 prepends both auth and logger when the procedure contains only auth.
- **wachiman-v2-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] packages/server/src/router-utils.ts:83-97 requires every router middleware to match, and router-utils.test.ts:
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d3|other] packages/server/src/router-utils.ts:91 deliberately returns the existing array, and router-utils.test.ts:427-4
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-15644` (cline/cline#15644) [escaped]
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [real-important:c01|d4|cross-file-contract] main.ts:896-901,980,1102-1103 disables both capabilities for implicit yolo, while lines 1233-1253 still dispat
  - [false-positive|d3|cross-file-contract] The browser-flow change is real, but it implements the documented behavior. README.md:82 explicitly requires n
- **wachiman-deepseek-low:** 3 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|cross-file-contract] apps/cli/README.md:127-128 advertises spawn and teams for a plain prompt. startup-settings.ts:28-34 now select
  - [real-minor:c03|d4|cross-file-contract] README.md:89-91 omits meaningful preset and routing changes confirmed by presets.ts:98-110 and run-agent.ts:17
  - [real-minor:c04|d3|logic-edge-case] The literal single-word prompt is rejected by main.ts:133-135,785-790. With a valid multiword prompt, an expli
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [real-important:c01|d4|cross-file-contract] main.ts:980,1102-1103,1124 disables teams and discards the requested team name for implicit yolo. Lines 1233-1
  - [false-positive|d3|logic-edge-case] main.ts:71 accepts only FIFOs and regular files, excluding the /dev/null character device. Even an actual empt
- **wachiman-v2-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] main.ts:980,1102-1103,1124 disables spawn and team configuration for inferred yolo. The unchanged rewrite at l
- **wachiman-v2-local:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] main.ts:1102-1103,1124 disables teams and drops teamName before forwarding the rewritten prompt at lines 1233-
  - [real-minor:c05|d2|cross-file-contract] program.ts:93-95 explicitly hides the legacy act option and describes act as the default, while line 120 now a
  - [real-minor:c06|d3|test-gap] startup-settings.test.ts:52-103 supplies nonInteractive directly, leaving the new classification at main.ts:89
- **wachiman-sonnet56:** 3 total (**2 High**, 0 Minor, 1 Noise / 1 FP)
  - [real-important:c01|d4|cross-file-contract] The documented commands in agent-teams.mdx:18 and apps/cli/README.md:146-147 now encounter disabled team capab
  - [real-important:c07|d5|cross-file-contract] definitions.ts:886-907 marks submit_and_exit as completing the run and invokes the CLI executor, which returns
  - [false-positive|d3|logic-edge-case] An empty FIFO reaches main.ts:1221 with the inferred yolo configuration, but run-interactive.ts:194 immediatel
- **greptile:** 2 total (**0 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-minor:c02|d3|cross-file-contract] apps/cli/README.md:127,146-147 promises team capabilities and demonstrates named teams without a mode override
  - [false-positive|d5|cross-file-contract] Yolo skips the CLI event adapter at utils/hooks.ts:176-180, but workspace hooks are registered separately by l
- **wachiman-v2-opus-ci:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d4|cross-file-contract] presets.ts:25-37,98-110 and runtime-builder.ts:157-175 confirm reduced search, fetch and question capabilities
  - [real-important:c01|d4|cross-file-contract] main.ts:980,1102-1103,1124 disables team capabilities and clears teamName for inferred yolo. Both the piped an
  - [real-minor:c02|d3|cross-file-contract] apps/cli/README.md:127-128 still promises spawn and teams for a plain one-shot prompt despite lines 89-91,268 

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 3 | $0.24 | $0.27 | $0.35 | $0.17 / $0.03 / $0.04 | 28.7 | 347s | standard=2, light=1 | 3 |
| wachiman-deepseek-low | 3 | $0.07 | $0.05 | $0.21 | $0.06 / $0.00 / $0.01 | 30.3 | 757s | standard=1, light=2 | 1 |
| wachiman-v2-local | 3 | $0.39 | $0.35 | $1.18 | $0.34 / $0.02 / $0.03 | 16.3 | 109s | standard=1, light=2 | 0 |
| wachiman-v2-ci | 3 | $0.41 | $0.30 | $1.23 | $0.30 / $0.07 / $0.04 | 16 | 107s | standard=2, light=1 | 0 |
| wachiman-v2-opus-ci | 3 | $0.94 | $0.93 | $2.81 | $0.85 / $0.07 / $0.03 | 20 | 193s | light=2, standard=1 | 0 |
| wachiman-sonnet56 | 3 | $0.90 | $0.85 | $0.90 | $0.54 / $0.25 / $0.12 | 59 | 233s | standard=3 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 3 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-minimax-m4-low | 3 | $0.24 | $0.27 | $0.71 | $0.35 | $0.35 | 2 / 2 | 28.7 | 347s |
| **Overall** | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $1.41 | $0.94 | 2 / 3 | 21.7 | 175s |
| `byok-heavy` | wachiman-minimax-m4-low | 3 | $0.24 | $0.27 | $0.71 | $0.35 | $0.35 | 2 / 2 | 28.7 | 347s |
| `byok-heavy` | pullfrog-byok | 3 | $0.94 | $0.84 | $2.82 | $1.41 | $0.94 | 2 / 3 | 21.7 | 175s |

### Where wachiman-minimax-m4-low catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `async-concurrency` | 2 | 1 | 1 | 50% |
| Defect class | `cross-file-contract` | 2 | 1 | 1 | 50% |
| Evidence location | `cross-file` | 4 | 2 | 2 | 50% |
| Difficulty | `d4` | 3 | 2 | 1 | 67% |
| Difficulty | `d5` | 1 | 0 | 1 | 0% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-15644` | real-important | 5/5 | `cross-file-contract` | `cross-file` | wachiman-sonnet56 | definitions.ts:886-907 marks submit_and_exit as completing the run and invokes the CLI executor, which returns a prefixed receipt at approval.ts:170-171. agent-runtime.ts:1022-1026,2708-2710 prioritizes that output over assistant text. runtime-event-adapter.ts:427 and run-agent.ts:377 propagate it to JSON, changing the answer consumed by github-issue-rca.mdx:92-93,194. |
| `fiber-4973` | real-important | 4/5 | `async-concurrency` | `cross-file` | pullfrog-byok, wachiman-sonnet56 | The overlapping-shutdown example is concrete. app.go:1505-1510 executes pre-shutdown hooks before inspecting runs. While the second shutdown is in its hooks, listen.go:804-806 can remove the run stopped by the first. Lines 828-830 then arm the next run despite both shutdowns having started while serving. A separate shutdown initiated after the run ends is covered by the documented pending behavior. |
