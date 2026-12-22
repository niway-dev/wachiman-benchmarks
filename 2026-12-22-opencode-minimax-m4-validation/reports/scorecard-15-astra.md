# Version Comparison Scorecard: `wachiman-minimax-m4-low` vs `wachiman-v2-local`

- **Release Gate Verdict:** **FAIL**
- **PRs Evaluated:** 15 (Mode 1 and Mode 2 kept strictly separate)
- **Generated:** 2026-12-22T21:26:31.170Z
- **Sample-size note:** `N = 15` is a fast dev/ablation check. Confirm generalization on `2026-12-pub-heldout-51.tsv` before calling a release win.

## Release Gates

| Gate | Status | Detail |
| --- | :---: | --- |
| Zero FP (Primary Judge) | **FAIL** | 1 FP (limit <= 0) |
| Zero FP (Cross-Family Judge) | **SKIPPED** | cross-judge not run |
| Mean Cost Ceiling | **PASS** | $0.190/PR (limit <= $0.45/PR; p95 $0.52, max $0.52) |
| Required Controls Retained | **FAIL** | REGRESSED on: cline-16094 |
| Mode 1 High Recall (No Regression) | **PASS** | 5 -> 9 High (+4, +6 gained / -2 lost) |
| Mode 1 Clean-PR 0-FP Silence | **PASS** | 100% |

## Cost & Latency Distribution (All Evaluated PRs)

| Arm | PRs | Total $ | Mean $/PR | Median $/PR | p95 $/PR | Max $/PR | Patrol / Squad / Verifier | Turns/PR | Wall Time | Partial |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| `wachiman-v2-local` | 15 | $5.73 | $0.382 | $0.291 | $1.460 | $1.460 | $0.25 / $0.10 / $0.03 | 22.8 | 96s | 0 |
| `wachiman-minimax-m4-low` | 15 | $2.85 | $0.190 | $0.163 | $0.519 | $0.519 | $0.13 / $0.03 / $0.04 | 28.5 | 265s | 0 |

- **Mean cost delta:** `$-0.192/PR`

## Mode 1: Representative (12 PRs)

| Judge | Arm | High Clusters | Minor Clusters | Style Nits | False Positives | Unverifiable | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.3-astra(medium) | `wachiman-v2-local` | **5** | 5 | 3 | 2 | 1 | 80% |
| gpt-6.3-astra(medium) | `wachiman-minimax-m4-low` | **9** (+4) | 10 (+5) | 2 | 0 (-2) | 1 | 100% |

### Gained High Bugs (Primary Judge: gpt-6.3-astra(medium)) (6)

| Case | Verdict | Diff | Class | Cluster | Mechanism |
| --- | --- | ---: | --- | --- | --- |
| `agent-orchestrator-11380` | real-important | 4/5 | `async-concurrency` | `c04` | terminal-mux.test.ts:261-266 explicitly expects a stale opened frame to produce opened:false. terminal-mux.ts:249-250 still invokes the replacement listener, which clears recovery, |
| `agent-orchestrator-11380` | real-important | 5/5 | `async-concurrency` | `c06` | manager.go:767-769 sends unnumbered data even from an attachment awaiting closure, as manager_test.go:1620-1639 demonstrates. host.go:338-349 records live chunks in the ring and 61 |
| `agent-orchestrator-9954` | real-important | 4/5 | `state-transition` | `c02` | service/review/review.go:549-562 explicitly enables delivery for an existing pass. Its initial false snapshot at review/review.go:639 survives failure or cancellation because those |
| `biome-13614` | real-important | 4/5 | `logic-edge-case` | `c01` | expr_ext.rs:835-843 assigns primary precedence to object, function and class expressions. use_exponentiation_operator.rs:199-215 and 268-278 leave them unwrapped in standalone stat |
| `browser-use-6624` | real-important | 4/5 | `security-auth` | `c02` | browser_use/tools/registry/service.py:150-166 preserves custom parameter annotations, including dictionaries. browser_use/agent/service.py:2217-2222,2253 forwards their serialized  |
| `cline-16094` | real-important | 4/5 | `cross-file-contract` | `c04` | provider-schema.ts:31 makes supportsReasoning optional, and local-provider-service.test.ts:1483-1511 explicitly distinguishes undeclared capabilities from authoritative false. chat |

### Regressed / Lost High Bugs (Primary Judge: gpt-6.3-astra(medium)) (2)

| Case | Verdict | Diff | Class | Cluster | Mechanism |
| --- | --- | ---: | --- | --- | --- |
| `agent-orchestrator-9954` | real-important | 4/5 | `state-transition` | `c03` | review_done.go:111-123,146-148 leaves skipped notices pending, and review.sql:198-219 provides neither expiry nor policy filtering. False snapshots remain eligible for every sweep, |
| `cline-16094` | real-important | 4/5 | `async-concurrency` | `c01` | sidecar/ARCHITECTURE.md:181-190 confirms that bundled catalog loading precedes endpoint discovery for Ollama. chat-input-bar.tsx:2144-2153 exposes the bundled map during that inter |

## Mode 2: Target Stress-Tests (3 PRs — diagnostic, not blended)

| Judge | Arm | High Clusters | Minor Clusters | Style Nits | False Positives | Unverifiable | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gpt-6.3-astra(medium) | `wachiman-v2-local` | **1** | 3 | 0 | 0 | 0 | 100% |
| gpt-6.3-astra(medium) | `wachiman-minimax-m4-low` | **2** (+1) | 0 (-3) | 1 | 1 (+1) | 0 | 100% |

### Gained High Bugs (Primary Judge: gpt-6.3-astra(medium)) (1)

| Case | Verdict | Diff | Class | Cluster | Mechanism |
| --- | --- | ---: | --- | --- | --- |
| `fiber-4973` | real-important | 4/5 | `async-concurrency` | `c02` | listen.go:498-518 binds the second listener and invokes ListenerAddrFunc before registration at line 311. With another run registered, lines 828-834 drain only that run and leave n |

### Regressed / Lost High Bugs (Primary Judge: gpt-6.3-astra(medium)) (0)

_None._
