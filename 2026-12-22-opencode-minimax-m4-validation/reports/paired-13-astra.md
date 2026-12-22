# OSS Benchmark Analytics Report

> **Methodology rule:** `representative` (blind consecutive PRs) and `target` (escaped / rival-challenge stress-tests)
> are reported in separate sections and NEVER blended into a single headline score.

## Mode 1: Representative Sample (10 PRs, 4 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 12
- **Blind judge spend:** $0.00

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 10 | 16 | **9** (9 clusters) | 5 | 1 (0 FP) | **60%** | 0.00 | 100% |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 10 | 12 | **3** (3 clusters) | 4 | 4 (2 FP) | **27%** | 0.20 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 13 | **5** (5 clusters) | 4 | 3 (1 FP) | **42%** | 0.10 | 100% |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 10 | 7 | **4** (3 clusters) | 2 | 1 (0 FP) | **57%** | 0.00 | 100% |
| wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 10 | 20 | **5** (5 clusters) | 7 | 7 (4 FP) | **26%** | 0.40 | 75% |
| wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 10 | 23 | **7** (5 clusters) | 9 | 2 (1 FP) | **39%** | 0.10 | 75% |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 10 | 17 | **5** (5 clusters) | 10 | 1 (0 FP) | **31%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 8 | 5 | **3** (3 clusters) | 2 | 0 (0 FP) | **60%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash-1017 | 3 | 2 | **0** (0 clusters) | 2 | 0 (0 FP) | **0%** | 0.00 | 100% |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 10 | 12 | **4** (4 clusters) | 6 | 1 (0 FP) | **36%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 1 | 1 | **1** (1 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |
| cubic | oss(undisclosed) | 1 | 2 | **2** (2 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 4 / **+5** / -1 | 2 / +3 / -2 | 16 vs 13 | 1 (0 FP) vs 3 (1 FP) |
| wachiman-sonnet56 | coderabbit | oss(undisclosed) | 8 | 3 / **+2** / -0 | 1 / +3 / -1 | 11 vs 5 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | greptile | oss(undisclosed) | 1 | 1 / **+1** / -0 | 0 / +1 / -0 | 3 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | cubic | oss(undisclosed) | 1 | 2 / **+0** / -0 | 0 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 3 / **+0** / -2 | 2 / +2 / -2 | 12 vs 13 | 4 (2 FP) vs 3 (1 FP) |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 8 | 0 / **+1** / -3 | 0 / +3 / -2 | 7 vs 5 | 3 (1 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 0 / +1 / -2 | 3 vs 2 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 3 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 2 / **+1** / -3 | 2 / +0 / -2 | 7 vs 13 | 1 (0 FP) vs 3 (1 FP) |
| wachiman-deepseek-low | coderabbit | oss(undisclosed) | 8 | 0 / **+2** / -3 | 1 / +1 / -1 | 6 vs 5 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +0 / -1 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | greptile | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +0 / -0 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 2 / **+3** / -3 | 2 / +5 / -2 | 20 vs 13 | 7 (4 FP) vs 3 (1 FP) |
| wachiman-minimax-m4-high | coderabbit | oss(undisclosed) | 8 | 2 / **+1** / -1 | 1 / +5 / -1 | 16 vs 5 | 6 (4 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +2 / -1 | 5 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 2 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 3 / **+2** / -2 | 2 / +5 / -2 | 23 vs 13 | 2 (1 FP) vs 3 (1 FP) |
| wachiman-minimax-m4-medium | coderabbit | oss(undisclosed) | 8 | 2 / **+1** / -1 | 1 / +5 / -1 | 15 vs 5 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +3 / -1 | 7 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +1 / -0 | 4 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 4 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 2 / **+3** / -3 | 2 / +8 / -2 | 17 vs 13 | 1 (0 FP) vs 3 (1 FP) |
| wachiman-minimax-m4-low | coderabbit | oss(undisclosed) | 8 | 0 / **+2** / -3 | 1 / +8 / -1 | 12 vs 5 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+0** / -0 | 1 / +4 / -1 | 5 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | greptile | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | cubic | oss(undisclosed) | 1 | 2 / **+0** / -0 | 0 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 10 | 4 / **+0** / -1 | 3 / +2 / -1 | 12 vs 13 | 1 (0 FP) vs 3 (1 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 8 | 1 / **+2** / -2 | 1 / +3 / -1 | 9 vs 5 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash-1017 | 3 | 0 / **+1** / -0 | 1 / +2 / -1 | 4 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | cubic | oss(undisclosed) | 1 | 1 / **+0** / -1 | 0 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 10 | 4 / **+1** / -5 | 5 / +5 / -0 | 17 vs 16 | 1 (0 FP) vs 1 (0 FP) |
| wachiman-minimax-m4-low | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 10 | 2 / **+3** / -1 | 2 / +8 / -2 | 17 vs 12 | 1 (0 FP) vs 4 (2 FP) |
| wachiman-minimax-m4-low | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 10 | 2 / **+3** / -1 | 2 / +8 / -0 | 17 vs 7 | 1 (0 FP) vs 1 (0 FP) |
| wachiman-minimax-m4-low | wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 10 | 3 / **+2** / -2 | 4 / +6 / -3 | 17 vs 20 | 1 (0 FP) vs 7 (4 FP) |
| wachiman-minimax-m4-low | wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 10 | 3 / **+2** / -2 | 7 / +3 / -0 | 17 vs 23 | 1 (0 FP) vs 2 (1 FP) |
| wachiman-minimax-m4-low | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 10 | 2 / **+3** / -2 | 4 / +6 / -1 | 17 vs 12 | 1 (0 FP) vs 1 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2570` (middleapi/orpc#2570)
- **wachiman-sonnet56:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:257-266 consumes the encoding exception on a successful retry. Pino's routing interceptor at handle
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:235-237 records only the original exception. The successful retry at lines 257-266 prevents the enc
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:257-266 returns a matched response after retrying without recording the encoding failure. This bypa
- **wachiman-minimax-m4-high:** 2 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:257-266 converts the first encoding rejection into a successful handler return, bypassing exception
  - [unverifiable|d3|test-gap] schema-utils.ts:77-84 and shared/src/object.ts:265-267 confirm that a numeric key would be retained. Whether V
- **wachiman-minimax-m4-medium:** 2 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:235-237 executes before encoding, and lines 257-266 consume the first encoding exception. The traci
  - [unverifiable|d3|test-gap] schema-utils.ts:77-84 would preserve a numeric set key and truncate a null key, as confirmed by shared/src/obj
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] The successful fallback at handler.ts:257-266 bypasses Pino's error logger at handler-plugin.ts:161-167 and tr
  - [real-minor:c02|d2|other] schema-utils.ts:66-69 describes retaining the path and reducing object segments to their keys, while lines 77-
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:236 can only record the original error. After the catch at lines 257-264 successfully retries encod
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257-266 returns normally when fallback encoding succeeds, so the tracing catch at lines 355-362 can
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|error-handling] handler.ts:140-144 wraps the encoding path in routing interceptors, but lines 257-266 consume the first encodi

#### `bunkerweb-4162` (bunkerity/bunkerweb#4162)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-medium:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] Configurator.py:36,409,431 permits comma-separated values when regex validation is disabled. Templator.py:635 
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] Configurator.py:409,431 allows commas and tabs with IGNORE_REGEX_CHECK=yes, and badbehavior.lua:68-69 rejects 
- **pullfrog-byok:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] test_badbehavior_report_limits_lua.py:22,43-45 exercises a configured 403 and asserts a successful queue push.
  - [real-minor:c03|d3|data-integrity] The diff changes only .relver within LuaJIT. src/deps/src/luajit/src/Makefile:508,691 consumes that stamp and 
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|data-integrity] src/deps/install.sh:62-64 builds the vendored LuaJIT. Its src/Makefile:508 reads .relver without a nested Git 
- **wachiman-sonnet56:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-high:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] Configurator.py:36,409,431 permits the comma-separated example when validation is disabled. init-lua.conf:97-1
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|data-integrity] The sole LuaJIT change is .relver:1. src/deps/src/luajit/src/Makefile:508,691 transfers it into luajit_relver.
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] _t2_helpers.py:181 supplies status 403 by default, and test_badbehavior_report_limits_lua.py:22,43-45 verifies

#### `fiber-4876` (gofiber/fiber#4876)
- **wachiman-minimax-m4-medium:** 2 total (**0 High**, 0 Minor, 2 Noise / 1 FP)
  - [style-nit|d1|other] constraint.go:142-145 forms a single doc comment attached to parseConstraintInt, leaving builtinConstraints at
  - [false-positive|d3|logic-edge-case] path.go:1117-1122 skips only the unrecognized max constraint. The preceding range(1,10) remains active, and pa
- **wachiman-deepseek-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-145 attaches the registry description to parseConstraintInt, while the declaration at line 1
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The helper inserted at constraint.go:143-151 separates the registry comment at line 142 from its declaration a
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-144 is one contiguous comment block immediately preceding parseConstraintInt. The misplaced 
- **pullfrog-byok:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142 now belongs to the helper's doc comment, leaving builtinConstraints at line 153 without its 
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:143-151 places parseConstraintInt between the registry description and builtinConstraints. The r
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-sonnet56:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The contiguous comments at constraint.go:142-144 describe two declarations but attach to the function at line 
- **wachiman-minimax-m4-high:** 3 total (**0 High**, 1 Minor, 2 Noise / 0 FP)
  - [style-nit|d1|other] constraint.go:142-145 confirms the misplaced registry comment. Both declarations are unexported, and .golangci
  - [style-nit|d3|other] path.go:1105-1119 preserves the trailing space in 'min ' and skips that unknown name, consistent with docs/gui
  - [real-minor:c01|d3|other] constraint.go:145-150,543-551 now accepts whitespace around numeric bounds, as demonstrated by path_test.go:44

#### `ast-grep-3172` (ast-grep/ast-grep#3172)
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|test-gap] basic.rs:705-710 and 742-750 use the same manifest directory for both paths. On a canonical Linux checkout, li
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-high:** 4 total (**0 High**, 1 Minor, 3 Noise / 3 FP)
  - [false-positive|d3|api-spec-misuse] Cargo.lock:1109-1120 resolves ls-types 0.0.6. Its [Uri API](https://docs.rs/ls-types/0.0.6/ls_types/struct.Uri
  - [real-minor:c01|d3|test-gap] When manifest_dir is already canonical, basic.rs:705-710 and 742-750 construct document paths beneath the exac
  - [false-positive|d3|api-spec-misuse] The [ls-types 0.0.6 Uri documentation](https://docs.rs/ls-types/0.0.6/ls_types/struct.Uri.html#method.from_fil
  - [false-positive|d3|api-spec-misuse] Safe. The [pinned ls-types 0.0.6 API](https://docs.rs/ls-types/0.0.6/ls_types/struct.Uri.html) defines Uri as 
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] basic.rs:705-710 and 742-750 do not force a prefix mismatch. On the ordinary Ubuntu checkout used by coverage.
- **wachiman-minimax-m4-medium:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The fixtures at basic.rs:705-710 and 742-750 preserve the lexical base prefix whenever the manifest directory 
  - [real-minor:c02|d4|async-concurrency] cli/src/config.rs:87-93 and cli/src/lsp.rs:21-30 supply the canonical project base. On prefix mismatch, lsp/sr
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The ordinary canonical Unix checkout makes both fixtures at basic.rs:705-710 and 742-750 take lib.rs:243-244. 
- **wachiman-sonnet56:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|test-gap] coverage.yaml:12,23 runs workspace coverage on Ubuntu. With a canonical checkout, basic.rs:706,710,743,750 pro
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] The coverage gap is valid because basic.rs:705-710 and 742-750 allow lib.rs:243-244 to return immediately on c
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] basic.rs:748 verifies that the unsaved file is absent, but lib.rs:243-244 checks only path components. Both fi
  - [real-minor:c02|d4|async-concurrency] lib.rs:287,400,447,467 and 762 repeatedly resolve paths during diagnostics. When the canonical CLI base from c

#### `cline-16094` (cline/cline#16094)
- **wachiman-v2-local:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2143-2153 publishes bundled capabilities before awaiting live models at 2177-2182. Lines 23
  - [real-minor:c02|d3|test-gap] chat-input-bar.test.tsx:1847-1852 and 1912-1921 now provide positive capability metadata throughout the High-s
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|cross-file-contract] local-provider-registry.ts:230-245 and 270-277 explicitly preserve undeclared reasoning capability as undefine
  - [real-minor:c02|d3|test-gap] The changed fixture at chat-input-bar.test.tsx:1913 always reports support, and line 1921 now expects an enabl
- **greptile:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2144-2153 exposes the bundled reasoning list before the live result at 2177-2182. A missing
- **wachiman-minimax-m4-high:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|cross-file-contract] chat-input-bar.tsx:2038-2051 deliberately retains models absent from partial catalogs, yet 246-257 and 2332-23
  - [real-minor:c02|d3|test-gap] chat-input-bar.test.tsx:1847-1852 and 1913 now keep reasoning support true, leaving the callback assertion at 
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] The refreshed entry at chat-input-bar.test.tsx:1913 now explicitly supports reasoning, removing the previous f
- **wachiman-minimax-m4-medium:** 4 total (**2 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|cross-file-contract] chat-input-bar.tsx:1929-1940 reapplies nonempty live lists, and 1910-1915 discards entries with undefined supp
  - [real-minor:c02|d3|test-gap] chat-input-bar.test.tsx:1913 and 1921 change the refresh to an explicitly supported model and expect an enable
  - [real-minor:c02|d3|test-gap] The fixture at chat-input-bar.test.tsx:2270-2275 supplies only an empty reasoning list, which cannot distingui
  - [real-important:c03|d4|cross-file-contract] commands.ts:3099-3104 and provider-handlers.ts:119-131 route live model requests to getLocalProviderModels. lo
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-sonnet56:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d5|cross-file-contract] chat-input-bar.tsx:947 sets both fields to undefined. use-chat-session.ts:3164-3171 sends the parsed config th
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2143-2153 marks the bundled result ready before the provider-specific await at 2177. Lines 
  - [real-minor:c02|d3|test-gap] The catalog and refresh at chat-input-bar.test.tsx:1847-1852 and 1912-1913 now both report support. The new te
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] chat-input-bar.tsx:2038-2051 preserves live-only models, but 2143-2153 publishes the incomplete catalog before

#### `orpc-2591` (middleapi/orpc#2591)
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] effect.mdx:140-142 accesses input.id without an input schema. packages/server/src/builder.ts:288-294 uses Infe
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] handler.test.ts:47 now exercises Effect.die and line 52 expects defined to be false. Lines 178-193 exercise a 
  - [real-minor:c03|d4|cross-file-contract] effect.mdx:135 recommends converting undeclared failures to defects. context.ts:100-104 still demonstrates Eff
- **wachiman-minimax-m4-high:** 2 total (**0 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-minor:c04|d4|cross-file-contract] handler.ts:15-17 and 52-61 reduce the default empty constructor map to a never failure channel. A standalone u
  - [false-positive|d2|api-spec-misuse] packages/effect/package.json:69 targets Effect 4.1.2. The [Effect v4 migration guide](https://github.com/Effec
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [real-important:c05|d3|cross-file-contract] At the reviewed snapshot, middleware.ts:38 and 63-67 retain any as the failure type, and line 21 gives next() 
  - [false-positive|d3|cross-file-contract] effect.mdx:180-192 uses Effect.catchCause and Cause.squash, which handle defects. The example never instructs 
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] handler.test.ts:30-52 retains the failure-oriented title but now tests an undeclared defect. The other failure
  - [real-important:c05|d3|cross-file-contract] middleware.ts:38 and 63-67 still permit arbitrary failure types at the reviewed snapshot. middleware.test.ts:1
- **wachiman-v2-local:** 2 total (**0 High**, 0 Minor, 2 Noise / 1 FP)
  - [style-nit|d1|other] handler.test.ts:30 says failed ORPCError while line 47 uses Effect.die. The terminology is imprecise, but this
  - [false-positive|d2|other] The type narrowing at handler.ts:24-28 and 53-61 is real, but bench-pr and head are the local checkout's branc
- **wachiman-minimax-m4-medium:** 4 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d4|cross-file-contract] Following effect.mdx:135 with orDie moves a domain error outside the Effect.mapError hook documented at contex
  - [real-minor:c03|d3|cross-file-contract] error.ts:93, 136 and 182 implement recovery through Effect.catchIf. error.test.ts:33-41 explicitly confirms th
  - [real-minor:c02|d3|test-gap] handler.test.ts:47 replaces the direct failure with a defect while lines 51-52 retain the identity and undefin
  - [unverifiable|d2|test-gap] handler.test-d.ts:114-115, 121-122 and 128-129 place the directives immediately before the generator arguments
- **wachiman-sonnet56:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|test-gap] handler.test.ts:30-52 now exercises a defect, and lines 173-223 exercise error conversion through wrap. The pr
  - [real-minor:c03|d4|cross-file-contract] context.ts:82-104 presents Effect.mapError as a wrapper for handlers and middleware. The restriction at handle
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `browser-use-6624` (browser-use/browser-use#6624)
- **wachiman-minimax-m4-high:** 2 total (**1 High**, 0 Minor, 1 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/telemetry/service.py:29 excludes percent escapes, and line 39 replaces only matching spans. Reprod
  - [style-nit|d3|other] tests/ci/test_telemetry.py:20-22 depends on decorator internals, but browser_use/utils.py:513-521 currently cl
- **wachiman-v2-local:** 3 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|state-transition] tests/ci/test_telemetry.py:20-22 extracts the underlying class, and line 26 constructs it directly. The cache 
  - [real-critical:c01|d3|security-auth] browser_use/telemetry/service.py:29 requires 32 consecutive allowed characters and excludes '%'. The supplied 
  - [unverifiable|d4|api-spec-misuse] browser_use/telemetry/service.py:112 registers the hook, and tests/ci/test_telemetry.py:28-35 exercises explic
- **wachiman-deepseek-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] Running browser_use/telemetry/service.py:28-44 with 32 literal characters followed by '%2B' and ten more chara
- **cubic:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|security-auth] browser_use/telemetry/service.py:41 preserves dictionary keys verbatim. browser_use/agent/service.py:2217-2222
  - [real-critical:c01|d3|security-auth] The character class at browser_use/telemetry/service.py:29 excludes percent escapes. An encoded '+' or '/' bef
- **wachiman-minimax-m4-medium:** 4 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/agent/service.py:2240,2254 includes task text and visited URLs, while browser_use/mcp/server.py:12
  - [unverifiable|d4|security-auth] browser_use/telemetry/service.py:29 establishes the 43-character threshold. browser_use/browser/cloud/cloud.py
  - [unverifiable|d3|api-spec-misuse] browser_use/telemetry/service.py:104-113 passes before_send to the external Posthog constructor. pyproject.tom
  - [unverifiable|d3|api-spec-misuse] tests/ci/test_telemetry.py:19,32-35 expects JSON batches at /batch/ and checks both event types. The actual en
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/telemetry/service.py:29,39 cannot match across '%2F' or '%2B'. An escape before 32 literal charact
  - [unverifiable|d5|state-transition] browser_use/telemetry/service.py:111 enables exception autocapture, and tests/ci/test_telemetry.py:31 calls sh
- **wachiman-sonnet56:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/agent/service.py:2240,2254 forwards task text and history URLs. The urls() implementation in brows
  - [real-important:c02|d4|security-auth] browser_use/tools/registry/service.py:150-159 preserves action parameter annotations, including dictionaries. 
- **wachiman-minimax-m4-low:** 3 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/mcp/server.py:155-183,1274 forwards joined parent arguments without URL decoding. browser_use/tele
  - [real-important:c02|d4|security-auth] browser_use/telemetry/views.py:17-21,39 retains nested action dictionaries. browser_use/agent/service.py:2217-
  - [unverifiable|d4|api-spec-misuse] browser_use/telemetry/service.py:111-112 enables autocapture and registers before_send. tests/ci/test_telemetr
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-critical:c01|d3|security-auth] browser_use/telemetry/service.py:29 requires 32 consecutive literal characters and excludes percent escapes. L
  - [unverifiable|d4|api-spec-misuse] browser_use/telemetry/service.py:111-112 configures both options, and tests/ci/test_telemetry.py:29 explicitly

#### `fiber-5004` (gofiber/fiber#5004)
- **wachiman-minimax-m4-medium:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_fixed.go:72-87 and limiter_sliding.go:69-95 remove the hit before limiter.go:101-113 invokes LimitReac
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_sliding.go:69-71 decrements every refusal before limiter.go:113 invokes the callback. Setting 200 befo
  - [real-minor:c01|d3|cross-file-contract] docs/middleware/limiter.md:192-193 describes replaceable refusal statuses and status-based exclusion, while li
- **wachiman-sonnet56:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_sliding.go:69-71 removes the ten custom successful refusals before limiter.go:113 runs LimitReached. A
- **coderabbit:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] res.go:1551-1554 confirms SendStatus(200) replaces the preset 429. limiter_fixed.go:72-87 has already removed 
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_fixed.go:72-87 and limiter_sliding.go:69-95 exclude refusals before LimitReached can replace the statu
  - [style-nit|d2|other] config.go:80-84 already states that requests with status codes of at least 400 are excluded, which includes th
- **wachiman-minimax-m4-high:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] limiter_fixed.go:72-87 and limiter_sliding.go:69-95 remove the hit and return through reject without final-sta
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|other] For an open fixed window, limiter_fixed.go:129-135 leaves expiration unchanged and lines 61,73 cancel the hit 

#### `biome-13614` (biomejs/biome#13614)
- **wachiman-minimax-m4-high:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] expr_ext.rs:835-843 assigns Primary precedence to object, function and class expressions. use_exponentiation_o
- **wachiman-sonnet56:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] use_exponentiation_operator.rs:268-278 leaves Primary expressions unwrapped, including objects and functions p
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|logic-edge-case] The object base has Primary precedence at expr_ext.rs:842-843, bypassing wrapping at use_exponentiation_operat
  - [real-minor:c02|d3|test-gap] invalidAsiHazard.js:1-28 exercises several continuation tokens but omits object, function and class bases. Thi
- **wachiman-deepseek-low:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-medium:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|logic-edge-case] ast_utils.rs:182-215 classifies postfix update tokens through the default false branch, so use_exponentiation_
- **pullfrog-byok:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-opus-ci:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `agent-orchestrator-11369` (OrchestratorInc/agent-orchestrator#11369)
- **wachiman-v2-opus-ci:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 permits omission of cloudSessions and defines absence as false. account-remote-hos
- **wachiman-v2-local:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] schema.ts:4863-4864 declares cloudSessions optional with an absent value meaning false. ThisComputerAccess.tsx
- **wachiman-minimax-m4-high:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|async-concurrency] account-remote-hosts.ts:15-21,52 applies a ten-second timeout. renderer-client.ts:37-46 races the IPC promise 
  - [real-minor:c03|d3|cross-file-contract] account-remote-hosts.ts:4,41 now accepts cloudSessions through Omit<AccountRemoteHost, "url">, but lines 46-48
- **wachiman-minimax-m4-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 explicitly permits an omitted false value, while ThisComputerAccess.tsx:195 requir
- **wachiman-minimax-m4-medium:** 3 total (**3 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9955-9957 gives an omitted cloudSessions value false semantics. account-remote-hosts.ts:32 return
  - [real-important:c02|d4|async-concurrency] account-remote-hosts.ts:52 inherits the timeout, transport.ts:34-49 rejects only the renderer promise, and clo
  - [real-important:c01|d4|cross-file-contract] ThisComputerAccess.tsx:127-130 deletes the listing, and link-this-computer.ts:53-61 registers without cloudSes
- **wachiman-sonnet56:** 4 total (**3 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 allows omitted cloudSessions and defines it as false. ThisComputerAccess.tsx:68,19
  - [unverifiable|d4|cross-file-contract] openapi.yaml:15018-15020 lists seven fields the machine's session carries but never says those are its only fi
  - [real-important:c04|d3|cross-file-contract] openapi.yaml:15011-15018 documents HOST_REFUSED and 503 HOST_OFFLINE, but createWorkerChild at lines 8102-8125
  - [real-important:c02|d4|async-concurrency] account-remote-hosts.ts:15-21,52 times out the setter, while renderer-client.ts:37-46 abandons only the wait. 
- **coderabbit:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d3|cross-file-contract] openapi.yaml:15017-15018 promises a 503 HOST_OFFLINE response. The operation's response map at lines 8102-8125
  - [real-important:c02|d4|async-concurrency] The reviewed setter at account-remote-hosts.ts:52 still omits the timeout override. renderer-client.ts:37-46 a
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] The optional property at openapi.yaml:9940,9955-9957 explicitly assigns false to absence. ThisComputerAccess.t
- **wachiman-deepseek-low:** 3 total (**3 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] The conditional failure is established by openapi.yaml:9955-9957 and ThisComputerAccess.tsx:68,195. A valid om
  - [real-important:c01|d3|cross-file-contract] openapi.yaml:9940,9955-9957 permits omission of cloudSessions. cloud-cp-proxy.ts:294-297 only removes tokens, 
  - [real-important:c05|d4|async-concurrency] ThisComputerAccess.tsx:191 permits sharing changes during a cloud-sessions PUT, while lines 127-130 delete the

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 10 | $0.13 | $0.15 | $0.25 | $0.09 / $0.01 / $0.03 | 23.7 | 210s | light=5, standard=4, exhaustive=1 | 2 |
| wachiman-minimax-m4-medium | 10 | $0.23 | $0.21 | $0.46 | $0.15 / $0.04 / $0.04 | 38.3 | 353s | standard=5, light=4, exhaustive=1 | 2 |
| wachiman-minimax-m4-high | 10 | $0.26 | $0.27 | $0.51 | $0.19 / $0.04 / $0.03 | 37.5 | 401s | standard=6, light=3, exhaustive=1 | 2 |
| wachiman-deepseek-low | 10 | $0.03 | $0.02 | $0.08 | $0.02 / $0.01 / $0.00 | 18.3 | 268s | light=7, standard=2, exhaustive=1 | 2 |
| wachiman-v2-local | 10 | $0.22 | $0.18 | $0.73 | $0.16 / $0.03 / $0.02 | 16.9 | 64s | light=7, standard=2, exhaustive=1 | 1 |
| wachiman-v2-opus-ci | 10 | $0.46 | $0.46 | $1.14 | $0.41 / $0.03 / $0.02 | 15.6 | 82s | light=6, standard=3, exhaustive=1 | 0 |
| wachiman-sonnet56 | 10 | $0.36 | $0.29 | $0.40 | $0.29 / $0.02 / $0.05 | 26.4 | 96s | light=7, standard=2, exhaustive=1 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 10 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-minimax-m4-low | 10 | $0.13 | $0.15 | $1.27 | $0.25 | $0.09 | 5 / 15 | 23.7 | 210s |
| **Overall** | pullfrog-byok | 10 | $0.65 | $0.59 | $6.50 | $1.30 | $0.72 | 5 / 9 | 18.5 | 94s |
| `byok-medium` | wachiman-minimax-m4-low | 5 | $0.17 | $0.16 | $0.84 | $0.21 | $0.10 | 4 / 8 | 27.4 | 288s |
| `byok-medium` | pullfrog-byok | 5 | $0.68 | $0.70 | $3.41 | $0.85 | $0.85 | 4 / 4 | 19.2 | 101s |
| `byok-small` | wachiman-minimax-m4-low | 5 | $0.09 | $0.06 | $0.43 | $0.43 | $0.06 | 1 / 7 | 20.0 | 132s |
| `byok-small` | pullfrog-byok | 5 | $0.62 | $0.54 | $3.09 | $3.09 | $0.62 | 1 / 5 | 17.8 | 88s |

### Where wachiman-minimax-m4-low catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `cross-file-contract` | 6 | 2 | 4 | 33% |
| Defect class | `async-concurrency` | 3 | 0 | 3 | 0% |
| Defect class | `security-auth` | 2 | 2 | 0 | 100% |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 10 | 5 | 5 | 50% |
| Evidence location | `same-file-outside-diff` | 2 | 0 | 2 | 0% |
| Difficulty | `d4` | 8 | 4 | 4 | 50% |
| Difficulty | `d3` | 3 | 1 | 2 | 33% |
| Difficulty | `d5` | 1 | 0 | 1 | 0% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-16094` | real-important | 5/5 | `cross-file-contract` | `cross-file` | wachiman-sonnet56 | chat-input-bar.tsx:947 sets both fields to undefined. use-chat-session.ts:3164-3171 sends the parsed config through desktop-client.ts:708, where JSON serialization omits both keys. sidecar/chat-session.ts:772-800 retains previous reasoning fields during the merge, and 1733-1777 uses that merged config for rebuilds and updates. connection-update.ts:37 and 54-78 also leave reasoning unchanged when no reset is supplied. Existing sessions can therefore retain the old thinking setting. |
| `agent-orchestrator-11369` | real-important | 4/5 | `async-concurrency` | `cross-file` | wachiman-minimax-m4-high, wachiman-minimax-m4-medium, wachiman-sonnet56, coderabbit | account-remote-hosts.ts:15-21,52 applies a ten-second timeout. renderer-client.ts:37-46 races the IPC promise against cancellation while cloud-cp-proxy.ts:452-457,606 continues the fetch. ThisComputerAccess.tsx:155-159 reports failure and refetches before a delayed successful write necessarily finishes, allowing an incorrect permission display. |
| `agent-orchestrator-11369` | real-important | 4/5 | `async-concurrency` | `same-file-outside-diff` | wachiman-deepseek-low | ThisComputerAccess.tsx:191 permits sharing changes during a cloud-sessions PUT, while lines 127-130 delete the host independently. Lines 135-148 clear the error only when a sharing change starts, and lines 151-159 allow an older request to set it again without checking listing identity. A delayed rejection after relinking can therefore display a stale error on the new listing, with the old pending value also controlling lines 207-208 until completion. |
| `cline-16094` | real-important | 4/5 | `async-concurrency` | `cross-file` | wachiman-v2-local, greptile, wachiman-sonnet56, pullfrog-byok | chat-input-bar.tsx:2143-2153 publishes bundled capabilities before awaiting live models at 2177-2182. Lines 2321-2338 can consequently report false, triggering the clear at 946-947 and subsequent default seeding at 957-977. local-provider-service.test.ts:895-955 demonstrates a live-only reasoning model. The specific Ollama example is less certain, but the reset is reachable. |
| `fiber-5004` | real-important | 4/5 | `cross-file-contract` | `cross-file` | wachiman-minimax-m4-medium, wachiman-v2-opus-ci, wachiman-sonnet56, coderabbit, pullfrog-byok, wachiman-minimax-m4-high | limiter_fixed.go:72-87 and limiter_sliding.go:69-95 remove the hit before limiter.go:101-113 invokes LimitReached, bypassing skipsHit at limiter.go:85-95. A downstream handler explicitly setting 200 or calling Drop therefore loses its hit contrary to docs/middleware/limiter.md:180,193. Next alone preserves the preset 429, but an explicit downstream 200 establishes the defect. |
| `agent-orchestrator-11369` | real-important | 3/5 | `cross-file-contract` | `same-file-outside-diff` | wachiman-sonnet56, coderabbit | openapi.yaml:15011-15018 documents HOST_REFUSED and 503 HOST_OFFLINE, but createWorkerChild at lines 8102-8125 has neither 503 nor a default response. Its 403 references WorkerScopeRequired, described solely as missing token scope at lines 9834-9839. The generated operation at schema.ts:18417-18453 reproduces the omission. |
| `orpc-2591` | real-important | 3/5 | `cross-file-contract` | `cross-file` | pullfrog-byok, wachiman-v2-opus-ci | At the reviewed snapshot, middleware.ts:38 and 63-67 retain any as the failure type, and line 21 gives next() an unknown failure channel. middleware.test.ts:111-124 explicitly accepts a plain Error failure. The changed middleware tests only constrain nested handlers, leaving middleware outside the restriction advertised by the PR. |

## Mode 2: Target Stress-Tests (3 PRs — diagnostic, not blended)

- **Distinct Important+Critical bug clusters found by any reviewer:** 6
- **Blind judge spend:** $0.00

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 3 | 5 | **1** (1 clusters) | 3 | 1 (1 FP) | **20%** | 0.33 | n/a |
| wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 3 | 8 | **2** (2 clusters) | 6 | 0 (0 FP) | **25%** | 0.00 | n/a |
| wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 3 | 8 | **3** (3 clusters) | 4 | 0 (0 FP) | **43%** | 0.00 | n/a |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 3 | 5 | **1** (1 clusters) | 4 | 0 (0 FP) | **20%** | 0.00 | n/a |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 3 | 9 | **3** (3 clusters) | 5 | 0 (0 FP) | **38%** | 0.00 | n/a |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 3 | 4 | **2** (2 clusters) | 0 | 2 (1 FP) | **50%** | 0.33 | n/a |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 3 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | n/a |
| coderabbit | oss(undisclosed) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 4 | **2** (2 clusters) | 1 | 1 (1 FP) | **50%** | 0.33 | n/a |
| pullfrog | deepseek-v4.1-flash | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | n/a |
| greptile | oss(undisclosed) | 1 | 2 | **0** (0 clusters) | 1 | 1 (1 FP) | **0%** | 1.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -1 | 0 / +3 / -1 | 5 vs 4 | 1 (1 FP) vs 1 (1 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 1 vs 1 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-medium | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +2 / -2 | 2 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+1** / -1 | 1 / +5 / -0 | 8 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-medium | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 0 / +3 / -1 | 5 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-high | coderabbit | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +1 / -2 | 2 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+2** / -1 | 1 / +3 / -0 | 8 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-high | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+1** / -0 | 0 / +1 / -1 | 3 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-deepseek-low | coderabbit | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 0 / **+1** / -2 | 0 / +4 / -1 | 5 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-deepseek-low | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | greptile | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +2 / -0 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-sonnet56 | coderabbit | oss(undisclosed) | 1 | 0 / **+1** / -1 | 0 / +2 / -2 | 3 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 2 / **+1** / -0 | 1 / +4 / -0 | 9 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-sonnet56 | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 1 / +1 / -0 | 3 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 0 / +1 / -1 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | coderabbit | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+1** / -1 | 0 / +0 / -1 | 4 vs 4 | 2 (1 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 1 vs 1 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +0 / -1 | 2 vs 2 | 1 (1 FP) vs 1 (1 FP) |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -1 | 0 / +1 / -2 | 1 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 3 | 1 / **+0** / -1 | 1 / +2 / -0 | 4 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 3 | 1 / **+1** / -0 | 0 / +0 / -3 | 4 vs 5 | 2 (1 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-low | wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 3 | 1 / **+1** / -1 | 0 / +0 / -6 | 4 vs 8 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 3 | 2 / **+0** / -1 | 0 / +0 / -4 | 4 vs 8 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 3 | 1 / **+1** / -0 | 0 / +0 / -4 | 4 vs 5 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 3 | 1 / **+1** / -2 | 0 / +0 / -5 | 4 vs 9 | 2 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 3 | 1 / **+1** / -0 | 0 / +0 / -3 | 4 vs 4 | 2 (1 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `fiber-4973` (gofiber/fiber#4973) [escaped]
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] prefork.go:77 registers the master before ListenAndServe at line 109, consuming a pending shutdown through lis
- **wachiman-minimax-m4-medium:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] prefork.go:76-78 consumes the pending flag before child startup can fail at lines 109-110. Only the child reac
  - [real-minor:c02|d3|state-transition] After listen.go:805 removes the previous run, another Shutdown sets shutdownPending at lines 828-830. The next
- **wachiman-minimax-m4-high:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|state-transition] listen.go:804-806 removes a completed run, and lines 828-830 treat a subsequent cleanup Shutdown exactly like 
  - [real-important:c03|d4|async-concurrency] Two Listen calls can both bind at listen.go:499-501 and block at line 518 before registration at line 311. Shu
- **wachiman-deepseek-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|async-concurrency] listen.go:517-519 invokes ListenerAddrFunc after binding and before startRun at line 311. With another registe
- **wachiman-sonnet56:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|async-concurrency] app.go:1492-1510 captures only the server before executing pre-shutdown hooks. hooks.go:455-463 permits overla
  - [real-minor:c02|d3|state-transition] listen.go:828-830 arms the pending flag for a second shutdown after the previous run has returned. Lines 776-7
  - [real-minor:c01|d3|cross-file-contract] prefork.go:77 consumes a pending shutdown through listen.go:776-779, but the master proceeds to ListenAndServe
- **wachiman-minimax-m4-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|async-concurrency] listen.go:499-518 creates a bound listener and invokes the callback before line 311 registers its run. A shutd
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|state-transition] app.go:1496-1510 permits shutdown on an initialized app after its run ends. listen.go:805 removes the run, lin
- **coderabbit:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d4|async-concurrency] The stronger claim is confirmed by listen.go:501-518, 311 and 828-834. Another registered run prevents a pendi
  - [real-minor:c05|d3|test-gap] listen_test.go:1757-1764 cancels a context or launches a goroutine, and lines 1785-1788 immediately return fro
  - [real-minor:c06|d4|resource-leak] listen_test.go:1800-1803 blocks the shutdown hook on release, but fatal assertions at lines 1819-1820 can bypa
- **pullfrog-byok:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|async-concurrency] The overlapping-shutdown example exposes a concrete timing defect. app.go:1505-1510 checks for runs only after

#### `orpc-2383` (middleapi/orpc#2383) [escaped]
- **wachiman-sonnet56:** 3 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [unverifiable|d4|cross-file-contract] packages/server/src/router-utils.ts:83-88 and tests/dedupe/dedupe.test.ts:57-71 confirm that middleware regist
  - [real-minor:c01|d2|other] dedupe-middleware.mdx:126-130 defines both procedures with authProvider first. Lines 137-142 put an anonymous 
  - [real-minor:c02|d4|cross-file-contract] packages/contract/src/meta-utils.ts:58-63 removes the shared GET plugin from the target while retaining the ro
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|other] dedupe-middleware.mdx:126-130 places authProvider first on foo and bar. The anonymous middleware precedes auth
- **wachiman-minimax-m4-low:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d3|other] router-utils.ts:91 does reuse the array, and router-utils.test.ts:426-427 explicitly requires reference identi
- **wachiman-minimax-m4-high:** 3 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c03|d2|api-spec-misuse] dedupe-middleware.mdx:79 imports contract with import type, then line 83 uses it as a runtime argument to impl
  - [real-minor:c04|d3|cross-file-contract] builder.ts:180 returns BuilderWithMiddlewares from .use, and builder-variants.ts:15-19 explicitly removes $con
  - [unverifiable|d4|cross-file-contract] router-utils.ts:83-88 establishes the current sequence and schema restrictions, and tests/dedupe/dedupe.test.t
- **wachiman-minimax-m4-medium:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d3|cross-file-contract] builder-variants.ts:15-19 excludes $config after .use, and builder.ts:180-188 returns that restricted interfac
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|logic-edge-case] The predicted [a, b, a] sequence is correct, but builder.ts:33-37 and dedupe-middleware.mdx:19 require the pro
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|other] dedupe-middleware.mdx:126-130 makes authProvider the first middleware of both original procedures. Lines 137-1
- **pullfrog-byok:** 1 total (**0 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|logic-edge-case] router-utils.ts:71-74 specifies that the procedure must already start with the router's middleware sequence. r

#### `cline-15644` (cline/cline#15644) [escaped]
- **wachiman-deepseek-low:** 3 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] apps/cli/README.md:127 promises spawn and teams for a plain prompt, but startup-settings.ts:28-34 promotes the
  - [real-minor:c02|d5|cross-file-contract] The documentation omits real changes to tool availability and backend routing at presets.ts:98-110 and run-age
  - [real-minor:c03|d4|logic-edge-case] A valid multiword TTY prompt with --plan or --auto-approve false reaches main.ts:993-1000 with both isHeadless
- **wachiman-minimax-m4-high:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] main.ts:896-901,980,1102-1103,1124 disables teams and discards the name for default one-shot runs. The rewrite
  - [real-minor:c05|d3|logic-edge-case] main.ts:67-71,897-899 classifies an empty FIFO or regular file as one-shot input. After trimming at lines 1158
  - [real-minor:c01|d3|cross-file-contract] README.md:127,145-147 describes team-enabled one-shot commands without a mode override. main.ts:980,1102-1103,
- **wachiman-sonnet56:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] The documented command at docs/cli/agent-teams.mdx:18 reaches main.ts:1233-1253 after main.ts:1102-1103,1124 h
  - [real-important:c06|d5|cross-file-contract] definitions.ts:886-907 marks submit_and_exit as completing the run and returns the executor output. approval.t
  - [real-minor:c05|d3|logic-edge-case] main.ts:67-71 checks descriptor type before reading content. Lines 897-899 select the one-shot default, but li
- **wachiman-minimax-m4-medium:** 5 total (**2 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] program.ts:135-136,223 leaves a team request without an explicit mode. main.ts:980,1102-1103,1124 therefore di
  - [real-minor:c02|d4|cross-file-contract] presets.ts:25-37,98-110 and runtime-builder.ts:157-185,451-461 confirm reduced search, fetch and question capa
  - [real-minor:c05|d4|logic-edge-case] main.ts:897-899 selects yolo from descriptor type while lines 1158-1160,1185-1221 route empty input to the int
  - [real-minor:c07|d3|cross-file-contract] program.ts:35,120 and cli-reference.mdx:27,33,80 omit the piped-only case included at main.ts:897-899. The app
  - [real-important:c08|d5|cross-file-contract] run-agent.ts:175 passes forceLocalBackend for inferred yolo. session.ts:38-60 pins local and omits hub configu
- **wachiman-v2-local:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] main.ts:1102-1103,1124 disables the team tools and discards the name before dispatch at lines 1233-1253. Unlik
  - [real-minor:c09|d2|logic-edge-case] program.ts:93-95 explicitly hides the legacy --act option and says it should not be advertised, while line 120
  - [real-minor:c05|d3|logic-edge-case] The resolver tests at startup-settings.test.ts:52-103 supply the classification directly. The concrete missed 
- **wachiman-v2-opus-ci:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d4|cross-file-contract] presets.ts:98-110 and runtime-builder.ts:157-185 remove built-in search, fetch and ask_question from ordinary 
  - [real-important:c04|d4|cross-file-contract] main.ts:1102-1103,1124 disables teams and drops teamName for inferred yolo. Both the piped rewrite at lines 11
  - [real-minor:c01|d3|cross-file-contract] apps/cli/README.md:127-128 promises spawn and teams for the default one-shot example, contradicting the new de
- **greptile:** 2 total (**0 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-minor:c01|d3|cross-file-contract] apps/cli/README.md:127,146-147 shows team-enabled commands without a mode override. main.ts:980,1102-1103,1124
  - [false-positive|d5|cross-file-contract] utils/hooks.ts:176-180 disables the CLI event adapter. Workspace hooks are independently installed by local-ru
- **pullfrog-byok:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c04|d4|cross-file-contract] main.ts:896-901,980 makes the default /team invocation yolo. Lines 1102-1103,1124 disable the tools and discar
  - [real-minor:c05|d3|logic-edge-case] The general empty-pipe finding is valid at main.ts:897-899,1158-1160,1185-1221 for FIFOs and empty regular fil
- **wachiman-minimax-m4-low:** 2 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [real-important:c04|d4|cross-file-contract] main.ts:980,1102-1103,1124 disables team capabilities for the /team request that lines 1233-1253 still dispatc
  - [false-positive|d3|state-transition] main.ts:980,983-993 deliberately skips browser OAuth for headless runs and permits runtime credential resoluti

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 3 | $0.24 | $0.27 | $0.35 | $0.17 / $0.03 / $0.04 | 28.7 | 347s | standard=2, light=1 | 3 |
| wachiman-minimax-m4-medium | 3 | $0.54 | $0.58 | $0.81 | $0.45 / $0.04 / $0.05 | 60 | 721s | standard=2, light=1 | 1 |
| wachiman-minimax-m4-high | 3 | $0.33 | $0.36 | $0.33 | $0.27 / $0.04 / $0.02 | 33.7 | 502s | standard=1, light=2 | 0 |
| wachiman-deepseek-low | 3 | $0.07 | $0.05 | $0.21 | $0.06 / $0.00 / $0.01 | 30.3 | 757s | standard=1, light=2 | 1 |
| wachiman-v2-local | 3 | $0.39 | $0.35 | $1.18 | $0.34 / $0.02 / $0.03 | 16.3 | 109s | standard=1, light=2 | 0 |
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
| Defect class | `cross-file-contract` | 3 | 1 | 2 | 33% |
| Defect class | `async-concurrency` | 2 | 1 | 1 | 50% |
| Defect class | `api-spec-misuse` | 1 | 0 | 1 | 0% |
| Evidence location | `cross-file` | 5 | 2 | 3 | 40% |
| Evidence location | `in-diff` | 1 | 0 | 1 | 0% |
| Difficulty | `d4` | 3 | 2 | 1 | 67% |
| Difficulty | `d5` | 2 | 0 | 2 | 0% |
| Difficulty | `d2` | 1 | 0 | 1 | 0% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-15644` | real-important | 5/5 | `cross-file-contract` | `cross-file` | wachiman-sonnet56 | definitions.ts:886-907 marks submit_and_exit as completing the run and returns the executor output. approval.ts:170-171 prefixes the summary, agent-runtime.ts:1022-1026,2708-2710 prioritizes that output, and session-runtime-orchestrator.ts:1604-1607 passes it through to run-agent.ts:377. The RCA sample at github-issue-rca.mdx:193-194 consequently extracts a receipt on submission-completed runs. |
| `cline-15644` | real-important | 5/5 | `cross-file-contract` | `cross-file` | wachiman-minimax-m4-medium | run-agent.ts:175 passes forceLocalBackend for inferred yolo. session.ts:38-60 pins local and omits hub configuration, and host.ts:20-28 prioritizes that explicit value over CLINE_SESSION_BACKEND_MODE. This silently overrides the documented forced backend at cli-reference.mdx:327, including an explicit remote selection. The local-only rule for yolo is deliberate, but its newly implicit application changes the backend contract. |
| `fiber-4973` | real-important | 4/5 | `async-concurrency` | `cross-file` | wachiman-sonnet56, pullfrog-byok | app.go:1492-1510 captures only the server before executing pre-shutdown hooks. hooks.go:455-463 permits overlapping hook executions. An earlier shutdown can remove the serving run at listen.go:804-806 while another invocation remains in its hooks. The latter then sets shutdownPending at lines 828-830, unexpectedly stopping a future restart even though both shutdowns began during the original run. |
| `orpc-2383` | real-important | 2/5 | `api-spec-misuse` | `in-diff` | wachiman-minimax-m4-high | dedupe-middleware.mdx:79 imports contract with import type, then line 83 uses it as a runtime argument to implement. This produces TypeScript TS1361. apps/content/shared/planet.ts:30 confirms contract is a value export. The example is invalid regardless of whether the docs renderer treats the diagnostic as fatal. |
