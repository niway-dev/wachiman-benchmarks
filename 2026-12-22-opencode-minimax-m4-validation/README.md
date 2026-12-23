# OpenCode Local Adapter Validation: MiniMax M4 (`low` / `medium` / `high`) vs DeepSeek V4.1 Flash & Claude Baselines

- **Date:** 2026-12-22
- **Engine evaluated:** `niway-dev/wachiman` branch `feat/opencode-minimax-m4` (based on `origin/main` `739eb334`, `2.0.0-beta.5` + OpenCode hardening PRs #534/#535 + built-in `opencode-go/minimax-m4` pricing `$0.80 / $0.05 / $3.10` per MTok and `#variant` support `["low", "medium", "high", "xhigh", "max"]`), `opencode v2.6.6` on an OpenCode Go subscription (`$0` billed API; all dollar figures are API-equivalent estimates).
- **Benchmark set:** Stratified 15-PR Track 3 manifest ([`2026-12-pub-track3-pullfrog-byok.tsv`](../2026-12-oss-benchmark/manifests/2026-12-pub-track3-pullfrog-byok.tsv)): **5 Small, 5 Medium, 5 Heavy** across 8 OSI-licensed repositories and 4 languages (TS, Go, Python, Rust) — **12 Mode 1 (`representative`)** + **3 Mode 2 (`target` escaped bugs)**.
- **Experimental design:**
  1. **Stratified 3-PR probe (`orpc-2570`, `browser-use-6624`, `cline-15644`):** `opencode-go/minimax-m4` at `low`, `medium`, and `high` (verifier set to `opencode-go/minimax-m4`), strictly blind-judged by **`claude-sonnet-5-5` (`high`)** alongside `deepseek-v4.1-flash` (`low`/`high`), `deepseek-v4.1-flash-fast` (`low`/`high`), Claude Sonnet 5.5/5.6 Local, Opus 5.5 CI, Pullfrog BYOK, and live OSS bots.
  2. **Full 15-PR Track 3 run (`low`) + 13-PR paired 3-effort sweep (`low` vs `medium` vs `high`):** All three efforts ran in parallel (3× concurrency). `low` completed **15/15 PRs**; `medium` and `high` completed **13/15 PRs** each (all 5 Small, all 5 Medium, and all 3 Mode 2 Heavy PRs) before the OpenCode Go subscription hit its 5-hour rolling quota ceiling (`provider.go-limit` after **41 completed PR reviews**, `~$10.45` API-equivalent). Both the full 15-PR set and the 13-PR paired set were strictly blind-judged by **`gpt-6.3-astra` (`medium`)** (the Claude Code subscription on the runner machine hit its weekly limit before the 15-PR pass).
- **Machine-readable summary:** [`results.json`](./results.json).

> **Methodology rule:** Mode 1 (`representative`) and Mode 2 (`target` escaped bugs) are evaluated and reported strictly separately — never blended into a single headline score.

---

## Executive Summary

**Short version: `opencode-go/minimax-m4` at `effort=low` is the best OpenCode Go review configuration measured so far. On all 15 public PRs (blind-judged by `gpt-6.3-astra` `medium`), `minimax-m4` `low` found `9` Mode 1 High bugs with `0` false positives (`100%` clean-PR silence) plus `2` Mode 2 High bugs — outscoring `deepseek-v4.1-flash` `low` (`7 + 1`), Pullfrog BYOK Opus (`6 + 2`), Claude Opus 5.5 CI (`5 + 1`), and Claude Sonnet 5.5 Local (`5 + 1`), while running 1.85× faster than DeepSeek `low` (`4.4 min/PR` vs `8.2 min/PR`, `3×` faster on Heavy PRs) with `0` operational errors.**

- **`low` beats `medium` and `high` on precision, latency, cost, and reliability.** On the 13 paired PRs (10 Mode 1 + 3 Mode 2):
  - **`low`** matched both `medium` and `high` on Mode 1 High clusters (**5 clusters**), kept **0 Mode 1 FPs** (`100%` clean-PR silence), ran **1.8× faster** (`4.0m` vs `7.3m` / `7.1m`), cost **half as much** (`$0.152/PR` vs `$0.302` / `$0.274`), and had **0 operational errors**.
  - **`medium`** had the highest raw finding count (`7` Mode 1 High across `5` clusters, `2` Mode 2 High with `0` Mode 2 FPs), but cost `2×` more, was `1.8×` slower, added `1` Mode 1 FP (`fiber-4876`), and hit `3` JSON schema errors (inventing `*_note` keys or omitting a required `line` key).
  - **`high`** reached the highest Mode 2 recall (**3 High, 0 FP** on the 3 escaped-bug PRs), but added **4 Mode 1 FPs** (`3` on `ast-grep-3172` guessing external `ls-types` crate signatures, `1` on `orpc-2591` guessing Effect v4 APIs) without gaining a single Mode 1 High cluster over `low` (`5` vs `5`).
- **OpenCode adapter hardening (PRs #534/#535) held up under 3× parallel load:** across **41 completed PR reviews** (`117+` provider calls), there were **0 SQLite lock errors**, **0 preflight timeouts**, **0 agent-not-found errors**, **0 call timeouts**, and **100% hunk ledger coverage** (`293/293` in `low`, `214/214` in `medium` and `high`).
- **Observed OpenCode Go 5-hour quota ceiling:** running all 3 efforts concurrently exhausted the Go 5-hour window (`provider.go-limit`) after **41 completed PRs** (`~$10.45` API-equivalent value at `$0` billed).

---

## 1. Full 15-PR Comparison: `minimax-m4` (`low`) vs `deepseek-v4.1-flash` (`low`) & Claude Baselines

Strictly blind-judged in one 15-PR packet set (`seed=2026-12-22-minimax-m4-15`) by **`gpt-6.3-astra` (`medium`)**:

| Arm | Billing / Model | Mode 1 (12 PRs): High (cl) / Minor / FP | Clean-PR 0-FP | Mode 2 (3 PRs): High (cl) / Minor / FP | Mean $/PR (API-equiv) | Mean Wall Time | Errors |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| **Wachiman Sonnet 5.6 Local** | Sub* · `claude-sonnet-5-6` `high` + LSP | **12** (12) · 5 · **0 FP** | 100% | **3** (3) · 4 · 1 FP | $0.613* | 151s (2.5m) | 0 |
| **Wachiman MiniMax M4 (`low`)** | Sub* · `opencode-go/minimax-m4` **`low`** + LSP | **9** (9) · **10** · **0 FP** | **100%** | **2** (2) · 0 · 1 FP† | **$0.190*** | **265s (4.4m)** | **0** |
| **Wachiman DeepSeek (`low`)** | Sub* · `deepseek-v4.1-flash` `low` + LSP | **8** (7) · 4 · 1 FP | 100% | **1** (1) · 3 · **0 FP** | **$0.050*** | 490s (8.2m) | 5 |
| **Pullfrog BYOK** | API key · `claude-opus-5-5` `high` | **6** (6) · 5 · 1 FP | 80% | **2** (2) · 1 · 1 FP | $0.777 | 126s (2.1m) | 0 |
| **Wachiman Opus 5.5 CI** | API key · `claude-opus-5-5` `high` | **5** (5) · 8 · **0 FP** | 100% | **1** (1) · 4 · **0 FP** | $0.742 | 130s (2.2m) | 0 |
| **Wachiman Sonnet 5.5 Local** | Sub* · `claude-sonnet-5-5` `high` + LSP | **5** (5) · 5 · 2 FP | 80% | **1** (1) · 3 · **0 FP** | $0.382* | 96s (1.6m) | 0 |
| **Wachiman Sonnet 5.5 CI** | API key · `claude-sonnet-5-5` `high` | **3** (3) · 4 · **0 FP** | 100% | **1** (1) · 2 · **0 FP** | $0.347 | 83s (1.4m) | 0 |
| **CodeRabbit OSS** (10 M1 / 1 M2) | Live OSS (undisclosed) | **5** (5) · 3 · **0 FP** | 100% | **1** (1) · 2 · **0 FP** | — | — | — |

*\*Subscription runs report API list-price equivalent (`$0` direct API bill).*  
*†The sole Mode 2 FP on `minimax-m4` `low` (`cline-15644` `c05`, TTY OAuth login skipped via `isHeadless`) was graded **`real-important`** by `claude-sonnet-5-5` (`high`) in the 3-PR probe pass below; the two judges disagreed on whether documented headless behavior overrides the interactive TTY expectation.*

### Latency & Cost by PR Size Bucket (15 PRs)

| Bucket (5 PRs each) | Sonnet 5.5 Wall | Sonnet 5.6 Wall | DeepSeek `low` Wall | **MiniMax M4 `low` Wall** | DeepSeek `low` $ | **MiniMax M4 `low` $** | Sonnet 5.5 $ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Small** | 52s | 79s | 219s (3.7m) | **132s (2.2m)** | $0.104 | **$0.432** | $0.911 |
| **Medium** | 75s | 113s | 291s (4.9m) | **288s (4.8m)** | $0.149 | **$0.838** | $1.290 |
| **Heavy** | 160s | 262s | 959s (16.0m) | **374s (6.2m)** | $0.499 | **$1.578** | $3.529 |
| **All 15 PRs** | **96s** | **151s** | **490s** | **265s** | **$0.752** | **$2.848** | **$5.729** |

---

## 2. Paired 13-PR Effort Sweep: `minimax-m4` `low` vs `medium` vs `high`

Paired on the exact 13 PRs where all three efforts completed cleanly before OpenCode Go's 5-hour quota ceiling (**10 Mode 1 PRs + all 3 Mode 2 escaped-bug PRs**: `orpc-2570` through `cline-15644`), blind-judged by **`gpt-6.3-astra` (`medium`)** (`seed=2026-12-22-minimax-m4-13-paired`):

| Arm (13 PRs) | Mode 1 (10 PRs): High (cl) / Minor / FP | Clean-PR 0-FP | Mode 2 (3 PRs): High (cl) / Minor / FP | Mean Wall Time | Stage Mean (`P / L / S / V`) | Mean $/PR | Throughput | Errors |
| --- | --- | ---: | --- | ---: | --- | ---: | ---: | --- |
| **`minimax-m4` (`low`)** | **5** (5) · **10** · **0 FP** | **100%** | **2** (2) · 0 · 1 FP† | **242s (4.0m)** | `174 / 9 / 13 / 42` | **$0.152** | 90.1 tok/s (9.6s/t) | **0** |
| **`minimax-m4` (`medium`)** | **7** (5) · 9 · 1 FP | 75% | **2** (2) · 6 · **0 FP** | 438s (7.3m) | `327 / 30 / 36 / 50` | $0.302 | 92.5 tok/s (9.8s/t) | 3 schema |
| **`minimax-m4` (`high`)** | **5** (5) · 7 · 4 FP | 75% | **3** (3) · 4 · **0 FP** | 424s (7.1m) | `304 / 34 / 37 / 45` | $0.274 | 101.0 tok/s (11.5s/t) | 0 (1 verif `go-limit`*) |
| `deepseek-v4.1-flash` (`low`) | 4 (3) · 2 · **0 FP** | 100% | 1 (1) · 4 · **0 FP** | 368s (6.1m) | `278 / 29 / 24 / 37` | **$0.035** | 87.9 tok/s (17.8s/t) | 3 schema |
| `claude-sonnet-5-5` Local | 3 (3) · 4 · 2 FP | 100% | 1 (1) · 3 · **0 FP** | 74s (1.2m) | `58 / 4 / 5 / 5` | $0.260 | 145.6 tok/s (4.2s/t) | 0 |
| `claude-opus-5-5` CI | 4 (4) · 6 · **0 FP** | 100% | 1 (1) · 3 · 1 FP | 112s (1.9m) | — | $0.630 | — | 0 |
| `pullfrog-byok` (`opus-5-5`) | 5 (5) · 4 · 1 FP | 100% | 2 (2) · 1 · 1 FP | 119s (2.0m) | — | $0.690 | — | 0 |
| `claude-sonnet-5-6` Local | **9** (9) · 5 · **0 FP** | 100% | **3** (3) · 5 · **0 FP** | 135s (2.3m) | — | $0.517 | 153.9 tok/s (3.9s/t) | 0 |

*\*In `minimax-m4` `high`, `orpc-2383` completed Patrol cleanly, then hit `provider.go-limit` on the Verifier step.*

### Why `low` Beats `medium` and `high` on MiniMax M4

1. **Higher effort inflated external-API speculation FPs without adding Mode 1 High recall.** Three of `high`'s 4 Mode 1 FPs came from `ast-grep-3172` (guessing `ls-types 0.0.6` `Uri` method behavior without web access) and the fourth from `orpc-2591` (guessing Effect v4 APIs). `low` emitted **0 Mode 1 FPs** across all 12 PRs while matching `medium` and `high` on Mode 1 High clusters (`5` each on the 10 paired PRs).
2. **Nearly 2× less reasoning verbosity than DeepSeek `low` explains the speedup.** Both models serve at ~85–90 tok/s on OpenCode Go, but `minimax-m4` `low` averages **8,438 output+reasoning tokens/call** (`9.5s/turn`) vs DeepSeek `low`'s **15,955 tokens/call** (`18.0s/turn`) — cutting Heavy PR wall time from `16.0m` to `6.2m`.
3. **Schema discipline:** `low` and `high` had `0` JSON schema failures across 80 combined calls; `medium` hit `3` schema errors (inventing extra `body_note`/`reason_note` keys rejected by `additionalProperties: false` on `fiber-4973` and `orpc-2591`, and omitting required `line` in `risk_facts` on `orpc-2383`).

---

## 3. Stratified 3-PR Probe (`claude-sonnet-5-5` `high` Blind Judge)

Paired on `orpc-2570` (Small), `browser-use-6624` (Medium), and `cline-15644` (Heavy Mode 2 escaped), judged strictly blind by **`claude-sonnet-5-5` (`high`)** (`seed=2026-12-22-minimax-m4-probe-3`):

| Arm (3 PRs) | Mode 1 (2 PRs) | Mode 2 (`cline-15644`) | Total High / FP | Mean Wall Time | Mean $/PR |
| --- | --- | --- | ---: | ---: | ---: |
| **`minimax-m4` (`low`)** | 1H · 2M · **0 FP** | **2H** (`c01`+`c05`) · 0M · **0 FP** | **3H / 0 FP** | **300s (5.0m)** | $0.180 |
| **`minimax-m4` (`medium`)** | 1H · 1M · **0 FP** | **2H** (`c01`+`c02`) · 2M · **0 FP** | **3H / 0 FP** | 501s (8.3m) | $0.303 |
| **`minimax-m4` (`high`)** | 1H · 1M · **0 FP** | 1H (`c01`) · 2M · **0 FP** | 2H / 0 FP | 383s (6.4m) | $0.220 |
| `deepseek-v4.1-flash` (`low`) | 1H · 1M · 0 FP | 1H (`c03`, missed `c01`) · 2M · 0 FP | 2H / 0 FP | 365s (6.1m) | $0.034 |
| `deepseek-v4.1-flash` (`high`) | 1H · 3M · 0 FP | **3H** (`c01`+`c02`+`c05`) · 2M · 0 FP | **4H / 0 FP** | 834s (13.9m) | $0.080 |
| `claude-opus-5-5` CI (`high`) | 1H · 1M · 0 FP | **2H** (`c01`+`c02`) · 1M · 0 FP | **3H / 0 FP** | 101s (1.7m) | $0.533 |
| `claude-sonnet-5-5` Local (`high`) | 1H · 0M · 1 FP | 1H (`c01`) · 2M · 0 FP | 2H / 1 FP | 72s (1.2m) | $0.249 |
| `claude-sonnet-5-6` Local (`high`) | 1H · 2M · 0 FP | 1H (`c01`) · 2M · 0 FP | 2H / 0 FP | 167s (2.8m) | $0.687 |
| `pullfrog-byok` (`opus-5-5`) | 1H · 1M · 0 FP | 1H (`c01`) · 1M · 0 FP | 2H / 0 FP | 99s (1.6m) | $0.670 |

---

## 4. Recommendation: MiniMax M4 vs DeepSeek V4.1 Flash on OpenCode Go

| Scenario | Recommended Model & Effort | Why |
| --- | --- | --- |
| **Default OpenCode Go daily reviewer (best speed + quality + 0 FP)** | **`opencode-go/minimax-m4` + `WACHIMAN_EFFORT=low`** | Strongest overall OpenCode Go configuration: **9 Mode 1 High (0 FP) + 2 Mode 2 High** across 15 PRs, **1.85× faster** than DeepSeek `low` (`2.2m` Small, `4.8m` Medium, `6.2m` Heavy), and **0 operational errors**. |
| **Lowest API-equivalent cost / maximum PRs per 5h Go quota window** | **`opencode-go/deepseek-v4.1-flash` + `WACHIMAN_EFFORT=low`** | **3.8× lower API-equivalent cost** (`$0.050/PR` vs `$0.190/PR`) and, by the plan's per-model limits, [about 14× less of the Go quota](../2026-12-23-opencode-go-plan-usage/README.md) (corrected 2026-12-23; this said 3–4×), at the trade-off of `2×` slower reviews (`8.2m` mean, up to `24.8m` Heavy) and slightly lower Mode 1 High recall (`7` vs `9` clusters). |
| **Avoid for routine reviews** | **`opencode-go/minimax-m4` at `effort=high`** | Doubles latency (`7.1m` vs `4.0m`) and cost (`$0.274` vs `$0.152`) while introducing `4` Mode 1 FPs from external-API speculation, with `0` Mode 1 High cluster gain over `low`. Reserve `medium`/`high` only for targeted deep audits of complex cross-file PRs. |

## Limits

- Single run per configuration (`N = 15` dev set for `low`; `N = 13` paired subset for `medium` and `high` due to OpenCode Go's 5-hour quota limit on the last two Heavy PRs). Confirm generalization on `2026-12-pub-heldout-51.tsv` before making release claims.
- The 3-PR probe was blind-judged by `claude-sonnet-5-5` (`high`); the 15-PR and 13-PR sets were blind-judged by `gpt-6.3-astra` (`medium`) because the Claude Code subscription reached its weekly limit on the runner machine.

## Files

- [`results.json`](./results.json) — consolidated per-PR telemetry, token counts, throughput, reliability, and blind-judge tool summaries across all three passes.
- [`manifest-13-paired.tsv`](./manifest-13-paired.tsv) — the 13-PR subset completed across all three efforts (`low`, `medium`, `high`).
- [`reports/`](./reports/) — full unblinded blind-judge reports (`probe-3-sonnet55.md`, `full-15-astra.md`, `scorecard-15-astra.md`, `paired-13-astra.md`).
- [`analytics/`](./analytics/) — machine-readable blind-judge analytics and Release Gate scorecard JSONs (`probe-3-sonnet55.json`, `full-15-astra.json`, `scorecard-15-astra.json`, `paired-13-astra.json`).
- [`runs/`](./runs/) — sanitized per-effort Wachiman run summaries (`summary-minimax-m4-low.json`, `summary-minimax-m4-medium.json`, `summary-minimax-m4-high.json`).
