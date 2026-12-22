# OSS Benchmark Analytics Report

> **Methodology rule:** `representative` (blind consecutive PRs) and `target` (escaped / rival-challenge stress-tests)
> are reported in separate sections and NEVER blended into a single headline score.

## Mode 1: Representative Sample (2 PRs, 1 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 1
- **Blind judge spend:** $0.34

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 2 | 3 | **1** (1 clusters) | 0 | 1 (1 FP) | **50%** | 0.50 | 100% |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 2 | 5 | **1** (1 clusters) | 2 | 1 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 2 | 2 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | 100% |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 2 | 3 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | 100% |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 2 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash-1017 | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | 100% |
| wachiman-deepseek-fast-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,high) | 2 | 4 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | 100% |
| pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 3 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | 100% |
| wachiman-deepseek-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,high) | 2 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| wachiman-deepseek-fast-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,low) | 2 | 4 | **1** (1 clusters) | 2 | 1 (1 FP) | **25%** | 0.50 | 100% |
| wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 2 | 4 | **1** (1 clusters) | 1 | 1 (0 FP) | **33%** | 0.00 | 100% |
| wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 2 | 6 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | 100% |
| cubic | oss(undisclosed) | 1 | 2 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-v2-local | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 0 / +0 / -1 | 3 vs 3 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-v2-local | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 3 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +1 / -0 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 2 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 1 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 3 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +1 / -0 | 3 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +1 / -0 | 4 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +2 / -0 | 4 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +1 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +0 / -0 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 0 / +2 / -1 | 4 vs 3 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +1 / -1 | 1 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +0 / -0 | 3 vs 2 | 1 (1 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 4 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 2 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog | deepseek-v4.1-flash-1017 | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog-byok | anthropic/claude-opus-5-5 | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 6 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 1 / +0 / -0 | 2 vs 1 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 0 / +0 / -1 | 4 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 2 | 1 / **+0** / -0 | 0 / +1 / -0 | 6 vs 3 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-medium | wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 2 | 1 / **+0** / -0 | 1 / +0 / -1 | 6 vs 5 | 0 (0 FP) vs 1 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 6 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 6 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 2 | 1 / **+0** / -0 | 1 / +0 / -1 | 6 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-fast-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,high) | 2 | 1 / **+0** / -0 | 1 / +0 / -1 | 6 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,high) | 2 | 1 / **+0** / -0 | 1 / +0 / -2 | 6 vs 4 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-fast-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,low) | 2 | 1 / **+0** / -0 | 0 / +1 / -2 | 6 vs 4 | 0 (0 FP) vs 1 (1 FP) |
| wachiman-minimax-m4-medium | wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 2 | 1 / **+0** / -0 | 1 / +0 / -0 | 6 vs 4 | 0 (0 FP) vs 1 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2570` (middleapi/orpc#2570)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-minimax-m4-low:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] handler.ts:257-264 swallows the encodeError failure; previously it escaped handle() and was recorded by Tracin
  - [style-nit|d1|other] JSDoc at schema-utils.ts:66-69 omits the truncation behavior; documentation phrasing only, no defect.
- **wachiman-deepseek-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same as c01: the catch at handler.ts:257 drops the cause (ORPCError.toJSON omits it) and never calls recordSpa
- **wachiman-v2-opus-ci:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause: encoding failure swallowed with no recordSpanError(span, cause) at handler.ts:257.
- **wachiman-sonnet56:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause. Correctly notes the pino routing catch and span recording no longer see the failure.
- **pullfrog:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause: handle() now returns normally so TracingHandlerPlugin's catch won't record the encoding f
- **wachiman-deepseek-fast-high:** 2 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause. Correctly traces that step stays 'call_procedure' (line 210), so recordSpanError at 235 i
  - [unverifiable|d4|api-spec-misuse] Speculative question about valibot's set path item shape. It cannot be verified from the repo and the reviewer
- **pullfrog-byok:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause: the encodeError failure is swallowed at handler.ts:257 without recordSpanError.
- **wachiman-deepseek-high:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause, with an accurate trace of step remaining 'call_procedure' so no span error is recorded an
  - [real-minor:c02|d3|error-handling] The fallback encodeError call at handler.ts:258 is unguarded, so a deterministic encoder failure still rejects
- **wachiman-deepseek-fast-low:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d3|logic-edge-case] The old code used issue.path?.map, which tolerated null. The new check at schema-utils.ts:71 tests only === un
- **wachiman-minimax-m4-high:** 2 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause. Cites the tracing plugin's catch at lines 355-362 and the lack of any recording of cause.
  - [unverifiable|d4|api-spec-misuse] Speculation about valibot's set path key shape that the reviewer could not verify. No concrete defect shown.
- **wachiman-minimax-m4-medium:** 2 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause: the cause of the encodeError failure is no longer recorded on the span (tracing catch is 
  - [unverifiable|d4|api-spec-misuse] Unverified speculation about valibot's set path item. No demonstrated failure.
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same c01 root cause: recordSpanError(span, cause) is missing in the new catch at handler.ts:257.

#### `browser-use-6624` (browser-use/browser-use#6624)
- **wachiman-v2-opus-ci:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] service.py:29 whsec_ class has +,/,= but not %XX, so a percent-encoded base64 secret is either unmatched or on
  - [unverifiable|d3|api-spec-misuse] Asks whether posthog invokes before_send for autocaptured exceptions. It depends on SDK internals and is a que
- **wachiman-deepseek-fast-high:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Same percent-encoding bypass of the whsec_ pattern at service.py:29. The concrete example is correct.
  - [real-minor:c02|d3|logic-edge-case] service.py:41 scrubs dict values but not keys. Keys in action_history come from model_dump of dynamic params, 
- **wachiman-minimax-m4-high:** 2 total (**1 High**, 0 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Percent-encoded characters end the whsec_ match, so the secret leaks in full or in part. It traces parent_proc
  - [style-nit|d2|test-gap] Fragility of recovering the class from the singleton closure is a maintainability preference. The test works, 
- **cubic:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d2|logic-edge-case] service.py:41 leaves dict keys unscrubbed. The fix keeps non-string keys intact and was applied in a follow-up
  - [real-important:c01|d3|logic-edge-case] Same percent-encoded whsec_ bypass at service.py:29. The proposed fix covers only %2B, %2F and %3D, which is s
- **wachiman-sonnet56:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Same percent-encoding leak. It also traces the urls_visited and task paths into telemetry.
  - [real-minor:c02|d3|logic-edge-case] Dict keys are not scrubbed at service.py:41. Narrow in practice, but true.
- **wachiman-minimax-m4-medium:** 4 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] The percent-encoded base64 character splits the whsec_ match. Correct, and it names the paths that carry such 
  - [unverifiable|d3|other] Asks what length real bu_ keys have. The answer is not in the repo and no concrete defect is shown.
  - [unverifiable|d3|api-spec-misuse] Speculative question about whether Posthog accepts before_send. The review cannot verify it, and it is not sho
  - [unverifiable|d3|test-gap] Speculation about the SDK's transport and gzip behaviour, with no demonstrated defect.
- **wachiman-deepseek-fast-low:** 3 total (**1 High**, 1 Minor, 1 Noise / 1 FP)
  - [real-minor:c02|d2|logic-edge-case] Dict keys are left unscrubbed at service.py:41. Narrow impact.
  - [real-important:c01|d3|logic-edge-case] Same percent-encoded whsec_ bypass, with a correct concrete example.
  - [false-positive|d3|test-gap] The test pulls the undecorated class out of the singleton closure (test_telemetry.py:19-21) and instantiates i
- **wachiman-deepseek-high:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Percent-encoded whsec_ tokens are missed or truncated at service.py:29.
  - [real-minor:c02|d3|logic-edge-case] Dict keys are not scrubbed at service.py:41.
- **wachiman-v2-local:** 3 total (**1 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d3|test-gap] The test calls the unwrapped class recovered from the closure (test_telemetry.py:19-21), not the cached wrappe
  - [real-important:c01|d3|logic-edge-case] The whsec_ pattern does not match percent-encoded base64 characters, so an encoded secret leaks.
  - [unverifiable|d3|api-spec-misuse] Speculative question about the posthog before_send contract, with no demonstrated defect.
- **wachiman-minimax-m4-low:** 3 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Percent-encoding inside a whsec_ secret escapes or truncates the redaction.
  - [real-minor:c02|d3|logic-edge-case] Dict keys pass through unscrubbed at service.py:41. The example, an Authorization header key, is weak, but the
  - [unverifiable|d3|api-spec-misuse] Speculative question about whether the SDK skips before_send for $exception events.
- **pullfrog-byok:** 2 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] Percent-encoded whsec_ secrets leak in full or in part. It correctly notes that base64 secrets often contain +
  - [unverifiable|d4|resource-leak] Depends on posthog's ExceptionCapture hook installation and restoration behaviour. That code is not in the rep
- **wachiman-deepseek-low:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] The match truncates at % and leaves the tail of the whsec_ secret in the output.

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 2 | $0.14 | $0.14 | $0.27 | $0.10 / $0.01 / $0.02 | 28 | 251s | light=1, standard=1 | 1 |
| wachiman-minimax-m4-medium | 2 | $0.26 | $0.26 | $0.51 | $0.15 / $0.07 / $0.04 | 49.5 | 468s | standard=2 | 1 |
| wachiman-minimax-m4-high | 2 | $0.24 | $0.24 | $0.48 | $0.15 / $0.05 / $0.03 | 41 | 425s | standard=2 | 2 |
| wachiman-deepseek-low | 2 | $0.03 | $0.03 | $0.07 | $0.03 / $0.00 / $0.00 | 26 | 361s | light=1, standard=1 | 1 |
| wachiman-deepseek-high | 2 | $0.05 | $0.05 | $0.11 | $0.05 / $0.00 / $0.00 | 33.5 | 711s | standard=2 | 0 |
| wachiman-deepseek-fast-low | 2 | $0.12 | $0.12 | $0.24 | $0.09 / $0.02 / $0.01 | 24 | 214s | light=1, standard=1 | 1 |
| wachiman-deepseek-fast-high | 2 | $0.75 | $0.75 | $1.50 | $0.66 / $0.08 / $0.01 | 61.5 | 410s | standard=2 | 1 |
| wachiman-v2-local | 2 | $0.20 | $0.20 | $0.41 | $0.17 / $0.02 / $0.02 | 16.5 | 60s | light=1, standard=1 | 0 |
| wachiman-v2-opus-ci | 2 | $0.42 | $0.42 | $0.83 | $0.36 / $0.03 / $0.03 | 16 | 78s | light=1, standard=1 | 0 |
| wachiman-sonnet56 | 2 | $0.43 | $0.43 | $0.86 | $0.35 / $0.03 / $0.05 | 35 | 115s | light=1, standard=1 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 2 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-minimax-m4-medium | 2 | $0.26 | $0.26 | $0.51 | $0.51 | $0.26 | 1 / 2 | 49.5 | 468s |
| **Overall** | pullfrog-byok | 2 | $0.59 | $0.59 | $1.17 | $1.17 | $0.59 | 1 / 2 | 17.5 | 98s |
| `byok-medium` | wachiman-minimax-m4-medium | 1 | $0.23 | $0.23 | $0.23 | $0.23 | $0.23 | 1 / 1 | 48.0 | 470s |
| `byok-medium` | pullfrog-byok | 1 | $0.64 | $0.64 | $0.64 | $0.64 | $0.64 | 1 / 1 | 18.0 | 114s |
| `byok-small` | wachiman-minimax-m4-medium | 1 | $0.28 | $0.28 | $0.28 | n/a | $0.28 | 0 / 1 | 51.0 | 466s |
| `byok-small` | pullfrog-byok | 1 | $0.53 | $0.53 | $0.53 | n/a | $0.53 | 0 / 1 | 17.0 | 83s |

### Where wachiman-minimax-m4-medium catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Evidence location | `in-diff` | 1 | 1 | 0 | 100% |
| Difficulty | `d3` | 1 | 1 | 0 | 100% |

## Mode 2: Target Stress-Tests (1 PRs — diagnostic, not blended)

- **Distinct Important+Critical bug clusters found by any reviewer:** 4
- **Blind judge spend:** $0.33

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| greptile | oss(undisclosed) | 1 | 2 | **0** (0 clusters) | 2 | 0 (0 FP) | **0%** | 0.00 | n/a |
| wachiman-minimax-m4-medium | wachiman@2.0.0-beta.5(minimax-m4,medium) | 1 | 5 | **2** (2 clusters) | 2 | 1 (0 FP) | **40%** | 0.00 | n/a |
| wachiman-deepseek-fast-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,low) | 1 | 3 | **2** (2 clusters) | 1 | 0 (0 FP) | **67%** | 0.00 | n/a |
| wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 1 | 3 | **2** (2 clusters) | 1 | 0 (0 FP) | **67%** | 0.00 | n/a |
| wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 1 | 2 | **2** (2 clusters) | 0 | 0 (0 FP) | **100%** | 0.00 | n/a |
| wachiman-deepseek-fast-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,high) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 2 | **1** (1 clusters) | 1 | 0 (0 FP) | **50%** | 0.00 | n/a |
| wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 1 | 3 | **1** (1 clusters) | 2 | 0 (0 FP) | **33%** | 0.00 | n/a |
| wachiman-deepseek-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,high) | 1 | 5 | **3** (3 clusters) | 2 | 0 (0 FP) | **60%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Wachiman Arm | Rival / Peer | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| wachiman-deepseek-low | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-low | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 0 / **+1** / -1 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 0 / +2 / -1 | 5 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+1** / -0 | 1 / +1 / -0 | 5 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 1 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-low | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 0 / **+2** / -1 | 0 / +1 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-sonnet56 | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+0** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 1 / +0 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-opus-ci | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+1** / -0 | 0 / +1 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | greptile | oss(undisclosed) | 1 | 0 / **+2** / -0 | 0 / +0 / -1 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-low | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+1** / -0 | 0 / +0 / -1 | 2 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-fast-high | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+0** / -0 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-high | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+0** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | greptile | oss(undisclosed) | 1 | 0 / **+1** / -0 | 0 / +2 / -1 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-v2-local | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+0** / -0 | 1 / +1 / -0 | 3 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | greptile | oss(undisclosed) | 1 | 0 / **+3** / -0 | 1 / +0 / -0 | 5 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-deepseek-high | pullfrog-byok | anthropic/claude-opus-5-5 | 1 | 1 / **+2** / -0 | 0 / +1 / -1 | 5 vs 2 | 0 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,low) | 1 | 0 / **+2** / -1 | 0 / +2 / -2 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-fast-low | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,low) | 1 | 0 / **+2** / -2 | 0 / +2 / -1 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-sonnet56 | wachiman@2.0.0-beta.4(sonnet-5-6,local-lsp) | 1 | 1 / **+1** / -0 | 1 / +1 / -1 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-v2-opus-ci | wachiman@2.0.0-beta.4(opus-5-5,ci) | 1 | 2 / **+0** / -0 | 0 / +2 / -1 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-minimax-m4-low | wachiman@2.0.0-beta.5(minimax-m4,low) | 1 | 1 / **+1** / -1 | 0 / +2 / -0 | 5 vs 2 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-fast-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash-fast,high) | 1 | 1 / **+1** / -0 | 0 / +2 / -2 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-minimax-m4-high | wachiman@2.0.0-beta.5(minimax-m4,high) | 1 | 1 / **+1** / -0 | 1 / +1 / -1 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 1 | 1 / **+1** / -0 | 1 / +1 / -1 | 5 vs 3 | 1 (0 FP) vs 0 (0 FP) |
| wachiman-minimax-m4-medium | wachiman-deepseek-high | wachiman@2.0.0-beta.5(deepseek-v4.1-flash,high) | 1 | 2 / **+0** / -1 | 0 / +2 / -1 | 5 vs 5 | 1 (0 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `cline-15644` (cline/cline#15644) [escaped]
- **wachiman-deepseek-low:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d2|cross-file-contract] apps/cli/README.md:127 still says one-shot 'includes tools, spawn, and teams', which is false now that main.ts
  - [real-important:c03|d3|cross-file-contract] hooks.ts:176 returns no hooks when yolo is set. Default one-shot runs now silently skip configured runtime hoo
  - [real-minor:c06|d3|logic-edge-case] isHeadless (main.ts:986-990) with `--plan "hi"` on a TTY does reach the OAuth flow. But that behaviour predate
- **greptile:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d3|cross-file-contract] README team examples (146-147) use --team-name without --act. main.ts:1124 now drops teamName under implicit y
  - [real-minor:c03|d3|cross-file-contract] The docs still recommend PreToolUse hooks for blocking commands, but hooks.ts:176 skips hooks in yolo, which i
- **wachiman-minimax-m4-medium:** 5 total (**2 High**, 2 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] main.ts:980 now derives isYoloMode from effectiveMode, so main.ts:1102-1103 and 1124 disable spawn and teams a
  - [real-important:c02|d4|logic-edge-case] Returning yolo switches the tool preset to one without search, web_fetch, skills and ask_question, and with su
  - [real-minor:c07|d3|logic-edge-case] nonInteractive is computed from the stdin fd type alone (main.ts:897-899). An empty pipe resolves to yolo, the
  - [style-nit|d2|other] The help text says 'with a prompt' while piped stdin also defaults to yolo. This is wording precision only, an
  - [real-minor:c08|d4|cross-file-contract] Yolo forces the local backend (run-agent.ts:175), so default one-shot runs no longer use hub routing or honour
- **wachiman-deepseek-fast-low:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c05|d4|state-transition] main.ts:980 now makes isYoloMode true for default prompt runs, so isHeadless (986-990) is true and the OAuth g
  - [real-important:c03|d3|cross-file-contract] hooks.ts:176 skips runtime hooks for yolo. Default one-shot runs previously ran hooks configured under ~/.clin
  - [real-minor:c04|d2|cross-file-contract] README:127 and agent-teams.mdx:39 contradict the new default. The yolo side effects are not documented.
- **wachiman-sonnet56:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] isYoloMode follows effectiveMode, so main.ts:1102-1103 and 1124 disable teams, spawn and teamName for default 
  - [real-minor:c09|d4|data-integrity] When submit_and_exit is called under yolo, agent-runtime.ts:1022-1026 uses the tool message text as outputText
  - [real-minor:c07|d3|logic-edge-case] An empty pipe with no prompt resolves to yolo (main.ts:897) and then falls through to runInteractive with yolo
- **wachiman-v2-opus-ci:** 3 total (**2 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|logic-edge-case] The yolo preset drops search, web_fetch, skills and ask_question. Act one-shot runs were already auto-approved
  - [real-important:c01|d3|cross-file-contract] /team prompts are still rewritten (main.ts:1233-1241) but the run has no team tools because isYoloMode follows
  - [real-minor:c04|d2|cross-file-contract] README:127-128 is stale about one-shot runs including spawn and teams.
- **wachiman-minimax-m4-low:** 2 total (**2 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Spawn, teams and teamName are disabled by the implicit yolo mode, and the /team prompt is still rewritten. The
  - [real-important:c05|d4|state-transition] main.ts:980 makes isHeadless true for TTY one-shot runs, so the OAuth sign-in at main.ts:993 is skipped. The r
- **wachiman-deepseek-fast-high:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Teams, spawn and teamName are disabled for default one-shot runs, and main.test.ts:1573-1590 fails. The sugges
  - [real-minor:c04|d2|cross-file-contract] README 127 and 145-147 still advertise one-shot teams and --team-name, which the new default disables.
  - [real-minor:c10|d4|cross-file-contract] approval.ts:72-77 auto-denies tools without a TTY, so `echo prompt | cline --auto-approve false` can't prompt 
- **pullfrog-byok:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Same teams regression: main.ts:1102-1124 disable spawn and teams and drop teamName for implicit yolo, and main
  - [real-minor:c07|d3|logic-edge-case] An empty pipe with no prompt falls through to the TUI with yolo mode. `cline < /dev/null` is a char device, no
- **wachiman-minimax-m4-high:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Teams, spawn and teamName are silently disabled for implicit yolo. The test at main.test.ts:1573-1591 asserts 
  - [real-minor:c07|d3|logic-edge-case] nonInteractive is derived from the fd type alone, and an empty pipe routes to runInteractive in yolo mode (mai
  - [real-minor:c04|d2|cross-file-contract] README:127 and 145-147 are stale: they still advertise one-shot teams and --team-name.
- **wachiman-v2-local:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] Everything keyed on isYoloMode now changes for default prompt runs: spawn, teams, teamName and the local backe
  - [real-minor:c11|d2|cross-file-contract] program.ts:95 hides --act as a legacy option with the comment 'Act mode is the default'. The new help text and
  - [real-minor:c07|d3|test-gap] The nonInteractive predicate in main.ts:897-899 is untested. The empty-pipe case routes to the TUI in yolo mod
- **wachiman-deepseek-high:** 5 total (**3 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] main.ts:980 with 1102-1124 disables teams and drops teamName under implicit yolo, and the existing test at mai
  - [real-important:c02|d4|cross-file-contract] Implicit yolo swaps in the restricted tool preset and skips hooks, although approvals were already automatic. 
  - [real-minor:c04|d2|cross-file-contract] README:127 and 145-147 are stale about one-shot spawn, teams and --team-name.
  - [real-minor:c03|d3|cross-file-contract] github-pr-review.mdx:204 says workspace hooks run. Under yolo, hooks.ts:176 skips them, so the sample's claim 
  - [real-important:c05|d4|state-transition] isYoloMode now derives from effectiveMode, so isHeadless is true and the OAuth login gate at main.ts:993 is sk

### Wachiman arm economics & latency comparison

| Arm | PRs | Mean $/PR | Median $/PR | $/High Bug | Patrol / Squad / Verifier | Turns/PR | Wall Time | Tiers | Verifier Drops |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: |
| wachiman-minimax-m4-low | 1 | $0.27 | $0.27 | $0.14 | $0.14 / $0.07 / $0.07 | 54 | 398s | standard=1 | 2 |
| wachiman-minimax-m4-medium | 1 | $0.40 | $0.40 | $0.20 | $0.20 / $0.09 / $0.10 | 81 | 566s | standard=1 | 1 |
| wachiman-minimax-m4-high | 1 | $0.19 | $0.19 | $0.19 | $0.15 / $0.00 / $0.03 | 28 | 300s | light=1 | 0 |
| wachiman-deepseek-low | 1 | $0.04 | $0.04 | $0.04 | $0.04 / $0.00 / $0.00 | 20 | 375s | light=1 | 0 |
| wachiman-deepseek-high | 1 | $0.13 | $0.13 | $0.04 | $0.07 / $0.04 / $0.02 | 65 | 1080s | standard=1 | 0 |
| wachiman-deepseek-fast-low | 1 | $0.45 | $0.45 | $0.22 | $0.30 / $0.14 / $0.00 | 48 | 570s | standard=1 | 0 |
| wachiman-deepseek-fast-high | 1 | $0.74 | $0.74 | $0.74 | $0.47 / $0.27 / $0.01 | 77 | 382s | standard=1 | 0 |
| wachiman-v2-local | 1 | $0.34 | $0.34 | $0.34 | $0.30 / $0.00 / $0.04 | 22 | 95s | light=1 | 0 |
| wachiman-v2-opus-ci | 1 | $0.77 | $0.77 | $0.39 | $0.73 / $0.00 / $0.04 | 27 | 147s | light=1 | 0 |
| wachiman-sonnet56 | 1 | $1.21 | $1.21 | $1.21 | $0.59 / $0.47 / $0.15 | 117 | 271s | standard=1 | 0 |

### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK

Same Claude model, billed API keys, paired on the 1 PR(s) both arms ran. Bug counts are distinct judged clusters on those PRs. `n/a` means nothing was parseable or found, never zero.

| Scope | Arm | PRs | Mean $/PR | Median $/PR | Total $ | $/High Bug | $/Real Bug | High / Real clusters | Mean Turns | Mean Wall Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **Overall** | wachiman-minimax-m4-medium | 1 | $0.40 | $0.40 | $0.40 | $0.20 | $0.10 | 2 / 4 | 81.0 | 566s |
| **Overall** | pullfrog-byok | 1 | $0.84 | $0.84 | $0.84 | $0.84 | $0.42 | 1 / 2 | 23.0 | 100s |
| `byok-heavy` | wachiman-minimax-m4-medium | 1 | $0.40 | $0.40 | $0.40 | $0.20 | $0.10 | 2 / 4 | 81.0 | 566s |
| `byok-heavy` | pullfrog-byok | 1 | $0.84 | $0.84 | $0.84 | $0.84 | $0.42 | 1 / 2 | 23.0 | 100s |

### Where wachiman-minimax-m4-medium catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `cross-file-contract` | 2 | 1 | 1 | 50% |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Defect class | `state-transition` | 1 | 0 | 1 | 0% |
| Evidence location | `cross-file` | 2 | 1 | 1 | 50% |
| Evidence location | `same-file-outside-diff` | 2 | 1 | 1 | 50% |
| Difficulty | `d3` | 2 | 1 | 1 | 50% |
| Difficulty | `d4` | 2 | 1 | 1 | 50% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-15644` | real-important | 4/5 | `state-transition` | `same-file-outside-diff` | wachiman-deepseek-fast-low, wachiman-minimax-m4-low, wachiman-deepseek-high | main.ts:980 now makes isYoloMode true for default prompt runs, so isHeadless (986-990) is true and the OAuth gate at 993 is skipped. A TTY one-shot with the default cline provider and no credentials used to start OAuth login. Now it runs with an empty apiKey and fails. |
| `cline-15644` | real-important | 3/5 | `cross-file-contract` | `cross-file` | wachiman-deepseek-low, wachiman-deepseek-fast-low | hooks.ts:176 returns no hooks when yolo is set. Default one-shot runs now silently skip configured runtime hooks, and the docs don't mention it. The claim also lists the reduced tool preset, which overlaps c02. |
