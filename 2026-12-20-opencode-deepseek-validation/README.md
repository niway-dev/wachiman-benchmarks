# OpenCode Local Adapter Validation: DeepSeek V4.1 Flash vs Claude Sonnet 5.5 (15 Public PRs)

- **Date:** 2026-12-20
- **Engine evaluated:** `niway-dev/wachiman` `main` at [`210dafde`](https://github.com/niway-dev/wachiman/commit/210dafde) (reports `2.0.0-beta.5`, includes the local OpenCode adapter from PR #524), `opencode v2.6.6` on an OpenCode Go subscription (`$0` billed API; API-equivalent figures priced from `src/providers/opencode.ts`).
- **Benchmark set:** The stratified 15-PR competitor comparison manifest from [`2026-12-oss-benchmark`](../2026-12-oss-benchmark/report-byok-4way-v2-beta4-2026-12-16.md) ([`2026-12-pub-track3-pullfrog-byok.tsv`](../2026-12-oss-benchmark/manifests/2026-12-pub-track3-pullfrog-byok.tsv)): **5 Small, 5 Medium, 5 Heavy** across 8 OSI-licensed repositories and 4 languages (TS, Go, Python, Rust) — **12 Mode 1 (`representative`)** + **3 Mode 2 (`target` escaped bugs)**.
- **Experimental design:**
  1. **Full 15-PR arm:** `WACHIMAN_PROVIDER=opencode`, `WACHIMAN_MODEL=opencode-go/deepseek-v4.1-flash`, `WACHIMAN_EFFORT=low` (verifier on default `deepseek-v4.1-flash`, which clamps `medium -> low`; `WACHIMAN_CALL_TIMEOUT_S=1200`, 3× concurrency).
  2. **Stratified 3-PR probe (Small / Medium / Heavy: `orpc-2570`, `browser-use-6624`, `cline-15644`):** direct 4-arm comparison across `deepseek-v4.1-flash` (`low` vs `high`) and `deepseek-v4.1-flash-fast` (`low` vs `high`).
- **Blind judging:** All arms were shuffled into strictly blinded zero-leak packets (0 leaks) alongside the frozen baselines (`wachiman-v2-local` Sonnet 5.5 + LSP, `wachiman-v2-ci` Sonnet 5.5, `wachiman-v2-opus-ci` Opus 5.5, `pullfrog-byok` Opus 5.5, and live OSS bots) and graded by `claude-sonnet-5-5` (`effort: high`) reading the actual `head` code.
- **Machine-readable summary:** [`results.json`](./results.json).

> **Methodology rule:** Mode 1 (`representative`, 12 consecutive PRs) and Mode 2 (`target`, 3 escaped-bug PRs) are evaluated and reported separately — never blended into one headline score.

---

## Executive Summary

**Short version: DeepSeek V4.1 Flash (`effort=low`) matches Claude Sonnet 5.5 Local's Mode 1 High-bug recall (`3 vs 3`) with `0` false positives across all 15 PRs at 7.6× lower API-equivalent cost (`$0.050/PR` vs `$0.382/PR`), but is 5.1× slower (`8.2 min/PR` mean vs `1.6 min/PR`, up to `24.8 min` on Heavy PRs) and hit four concrete OpenCode adapter reliability issues under load.**

- **Latency is the primary constraint, not quality.** On `deepseek-v4.1-flash`:
  - `effort=low` averages **490s (8.2 min)** engine wall time per PR (Small `3.7m`, Medium `4.9m`, Heavy `16.0m`, max `24.8m` on `agent-orchestrator-11380`). Even in `low`, two Heavy PR patrol calls exceeded Wachiman's default `900s` call timeout (`orpc-2383` at `908s`, `agent-orchestrator-11380` batch 1 at `926.5s`).
  - `effort=high` averages **815s (13.6 min)** on the 3-PR probe (up to `17.7 min` on `cline-15644`), and achieved the highest recall of any arm on `cline-15644` (**3 High + 2 Minor + 0 FP**, beating Claude Opus 5.5 and Pullfrog BYOK Opus) for `$0.13`.
  - `deepseek-v4.1-flash-fast` (`low`) cuts **Patrol latency by 3.7×** (`83s` mean vs `308s` on standard `flash`, close to Sonnet's `59s`), but total engine wall time remained `220s` (`3.7 min`) because `WACHIMAN_VERIFIER_MODEL` still defaulted to the slow `deepseek-v4.1-flash` (`72s` mean, `153s` on `browser-use-6624`). It costs **6.8× more** than standard `flash` (`$0.228/PR` vs `$0.034/PR` on the 3-PR probe).
  - `deepseek-v4.1-flash-fast` (`high`) is **not recommended**: `365s` mean (`6.1 min`), `$0.746/PR` API-equivalent (matching Claude Opus 5.5 at `$0.74/PR`), hit `WACHIMAN_MAX_TURNS=40` + an empty-response error on `orpc-2570` (`$1.19` for a Small PR), and caught fewer High bugs than standard `flash` `high` (`2 vs 4`).

---

## 1. Full 15-PR Comparison: Claude Sonnet 5.5 vs OpenCode DeepSeek V4.1 Flash (`low`)

### Side-by-Side Summary (All 15 PRs, Same Blind Judge Pass)

| Metric | Wachiman Local `claude-sonnet-5-5` (`high`, LSP) | Wachiman OpenCode `deepseek-v4.1-flash` (`low`, LSP) | Ratio / Delta |
| --- | ---: | ---: | --- |
| **PRs completed / partial** | 15 / 15 (`0` partial) | 15 / 15 (`0` partial) | Tie |
| **Mode 1 (12 PRs) — High (Crit+Imp)** | **3** (3 clusters) | **3** (3 clusters) | `0` (+1 gained, -1 lost) |
| **Mode 1 (12 PRs) — Real Minor** | 9 (9 clusters) | 10 (9 clusters) | +1 finding |
| **Mode 1 (12 PRs) — Noise (Style / FP)** | 3 (2 Style, **1 FP**) | **1** (1 Style, **0 FP**) | **-1 FP** |
| **Mode 1 (12 PRs) — Unverifiable** | 1 | **0** | -1 |
| **Mode 1 — Clean-PR 0-FP silence** | 100% | **100%** | Tie |
| **Mode 2 (3 escaped PRs) — High / Minor / FP** | **2 High** · 2 Minor · 0 FP | **1 High** · 4 Minor · **0 FP** | -1 High, +2 Minor |
| **Total findings (all 15 PRs)** | 20 (5H · 11M · 2S · 1FP · 1U) | 19 (4H · 14M · 1S · **0FP**) | 94.7% real vs 80.0% real |
| **Engine wall time — Mean / Median / p90 / Max** | **96s / 88s / 194s / 276s** | **490s / 322s / 1,229s / 1,489s** | **5.1× slower** mean |
| **Stage split (mean/PR) — Patrol / Lead / Spec / Verif** | `67s / 7s / 15s / 5s` | `331s / 44s / 58s / 71s` | Verifier **14.8× slower** |
| **API-equiv cost — Total (15 PRs)** | $5.73 ($0 billed, Claude Max) | **$0.75** ($0 billed, OpenCode Go) | **7.6× cheaper** |
| **API-equiv cost — Mean / Median / p90 / Max** | `$0.382 / $0.291 / $0.889 / $1.460` | **`$0.050 / $0.035 / $0.130 / $0.163`** | `-$0.332/PR` |
| **Input tokens (uncached, 15 PRs)** | 392 | 1,783,725 | OpenCode reports uncached input |
| **Output + reasoning tokens (15 PRs)** | 200,905 | 612,932 | **3.05×** |
| **Cache read / cache write tokens (15 PRs)** | 6.39M / 1.23M | 20.33M / 0 | **3.18×** cache read |
| **Total calls / mean turns per call** | 38 / 9.0 | 40 / 10.3 | +14% turns/call |
| **Hunk ledger coverage** | 293/293 (100%) | **293/293 (100%)** | `0` missing, `0` downgraded |
| **Verifier checked / dropped / inconclusive** | 18 / 1 (6%) / 1 (6%) | 14 / 3 (21%) / 3 (21%*) | *All 3 inconclusive from call errors |
| **Adapter call errors / retries** | 0 / 0 | **5 errors** (3 schema, 1 SQL, 1 agent-not-found) / 1 retry | Main operational gap |

### Competitor Context on the Same 15 PRs (Same Blind Judge Pass)

| Arm | Billing / Model | Mode 1 (12 PRs): High / Minor / Noise (FP) | Mode 2 (3 PRs): High / Minor / FP | Mean $/PR | Mean Engine Wall |
| --- | --- | --- | --- | ---: | ---: |
| **Pullfrog BYOK** | API key · `claude-opus-5-5` high | **5H** · 9M · 0N (0 FP) | **2H** · 2M · 0 FP | $0.777 | 126s |
| **Wachiman CI Opus** | API key · `claude-opus-5-5` high | **4H** · 10M · 0N (0 FP) | **2H** · 3M · 0 FP | $0.742 | 130s |
| **Wachiman Local Sonnet** | Sub* · `claude-sonnet-5-5` high + LSP | **3H** · 9M · 3N (1 FP, 1U) | **2H** · 2M · 0 FP | $0.382* | 96s |
| **Wachiman OpenCode DeepSeek** | Sub* · `deepseek-v4.1-flash` **low** + LSP | **3H** · 10M · 1N (**0 FP**) | **1H** · 4M · **0 FP** | **$0.050*** | **490s** |
| **Wachiman CI Sonnet** | API key · `claude-sonnet-5-5` high | **1H** · 8M · 0N (0 FP) | **1H** · 2M · 0 FP | $0.347 | 83s |
| **CodeRabbit OSS** (10 M1 / 1 M2) | Live OSS (undisclosed) | **2H** · 10M · 1N (0 FP) | 0H · 1M · 0 FP (2S) | — | — |
| **Pullfrog OSS** (3 M1 / 1 M2) | Live OSS · `deepseek-v4.1-flash` | **0H** · 2M · 0N (0 FP) | 0H · 1M · 0 FP | — | — |

*\*Subscription runs report API list-price equivalent (`$0` direct API bill). Note: the 2026-12-16 report graded `wachiman-v2-local` in an earlier blind judge pass; the table above reflects the single fresh blind-judge pass (`seed=2026-12-20-opencode-deepseek-low`) where every arm was re-graded side-by-side in the same packets.*

### Latency & Cost by PR Size Bucket (15 PRs)

| Bucket (5 PRs each) | Sonnet 5.5 Mean Engine Wall | DeepSeek `low` Mean Engine Wall | Slowdown | Sonnet 5.5 Bucket $ | DeepSeek `low` Bucket $ | Savings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Small** (`orpc-2570`, `bunkerweb-4162`, `fiber-4876`, `ast-grep-3172`, `cline-16094`) | 52s | **219s** (3.7m) | 4.2× | $0.91 | **$0.10** | 8.8× |
| **Medium** (`orpc-2591`, `browser-use-6624`, `fiber-5004`, `biome-13614`, `ao-11369`) | 75s | **291s** (4.9m) | 3.9× | $1.29 | **$0.15** | 8.6× |
| **Heavy** (`fiber-4973`, `orpc-2383`, `cline-15644`, `ao-9954`, `ao-11380`) | 160s | **959s** (16.0m) | 6.0× | $3.53 | **$0.50** | 7.1× |

### Quality Deltas (Where DeepSeek `low` Won and Lost vs Sonnet 5.5 Local)

- **Gained Mode 1 High (`agent-orchestrator-9954`, difficulty 5/5):** DeepSeek `low` caught **both** High bugs (`c01` state-transition snapshot not refreshed on failed/cancelled runs + `c03` requester-vs-worker switch mismatch) — matching Claude Opus 5.5 and Pullfrog BYOK Opus, while Sonnet 5.5 Local caught only `c03`.
- **Lost Mode 1 High (`cline-16094`, required control, difficulty 4/5):** DeepSeek `low` patrol noticed the catalog tradeoff in `riskMap.judgement` but did not trace `providerReasoningModels` replacement across `page.tsx:2144-2182` and stayed at `tier=light`. Its single `tests` finding was validly refuted and dropped by its verifier.
- **Mode 2 (`cline-15644` and `fiber-4973`):** On `cline-15644`, DeepSeek `low` caught a different real-important bug (`c04`: `yolo` silently disables runtime hooks in `hooks.ts:176-180`) while missing `c01` (`enableAgentTeams`/`teamName` dropped); on `fiber-4973`, it found a `d5` concurrency race (`real-minor`) instead of the duplicate-`Shutdown` `shutdownPending` bug (`c01`).
- **Zero false positives:** DeepSeek `low` avoided the `browser-use-6624` test-closure FP that Sonnet 5.5 Local tripped on.

---

## 2. Per-PR Breakdown (15 PRs: Sonnet 5.5 Local vs DeepSeek V4.1 Flash `low`)

| PR | Mode / Bucket | Sonnet Wall | Sonnet $ | Sonnet Verdicts | DeepSeek `low` Engine Wall | Stage Split (`P / L / S / V`) | DeepSeek $ | Turns (Calls) | DeepSeek Verdicts | Reliability Notes |
| --- | --- | ---: | ---: | --- | ---: | --- | ---: | ---: | --- | --- |
| `orpc-2570` | M1 / Small | 32s | $0.125 | 0H / 0M | **474s** | `466 / 0 / 0 / 0` | $0.046 | 36 (2) | **0H / 1M** | Patrol schema error (21t, 322s); retry OK (15t, 144s) |
| `bunkerweb-4162` | M1 / Small | 29s | $0.119 | 0H / 1M | **98s** | `98 / 0 / 0 / 0` | $0.009 | 7 (1) | 0H / 0M | Clean |
| `fiber-4876` | M1 / Small | 29s | $0.115 | 0H / 1M | **65s** | `63 / 0 / 0 / 0` | $0.007 | 5 (1) | 0H / 1M | Clean |
| `ast-grep-3172` | M1 / Small | 33s | $0.111 | 0H / 1M | **277s** | `133 / 59 / 55 / 30` | $0.024 | 23 (4) | 0H / 1M | Clean (escalated `standard`) |
| `cline-16094` | M1 / Small | 137s | $0.441 | **1H** / 1M | **182s** | `152 / 0 / 0 / 21` | $0.017 | 20 (2) | 0H / 0M | Verifier dropped 1 weak `tests` finding |
| `orpc-2591` | M1 / Medium | 68s | $0.234 | 0H / 1M / 1S | **322s** | `316 / 0 / 0 / 0` | $0.035 | 22 (1) | 0H / 0M | Clean |
| `browser-use-6624` | M1 / Medium | 88s | $0.283 | **1H** / 1FP / 1U | **239s** | `112 / 95 / 0 / 31` | $0.020 | 16 (3) | **1H** / 0FP | Squad lead schema error (6t, 95s, dropped squad); verif dropped 1 |
| `fiber-5004` | M1 / Medium | 37s | $0.136 | 0H / 0M | **119s** | `117 / 0 / 0 / 0` | $0.012 | 9 (1) | 0H / 0M | Clean |
| `biome-13614` | M1 / Medium | 96s | $0.291 | 0H / 1M | **319s** | `312 / 0 / 0 / 0` | $0.025 | 10 (1) | 0H / 0M | Clean |
| `ao-11369` | M1 / Medium | 86s | $0.347 | 0H / 1M | **456s** | `132 / 58 / 258 / 70` | $0.057 | 35 (6) | 0H / **3M** | Clean (`exhaustive`, 3 specialists) |
| `fiber-4973` | M2 / Heavy | 90s | $0.351 | **1H** / 0M | **652s** | `455 / 161 / 0 / 33` | $0.049 | 18 (3) | 0H / 1M | Verifier schema error (4t, 33s -> 1 inconclusive) |
| `orpc-2383` | M2 / Heavy | 143s | $0.488 | 0H / 0M | **1,229s** | `908 / 0 / 0 / 301` | $0.122 | 53 (2) | 0H / 1M | Patrol **908s** (>900s default!); verif 301s, dropped 1 |
| `cline-15644` | M2 / Heavy | 95s | $0.340 | **1H** / 2M | **358s** | `347 / 0 / 0 / 0` | $0.035 | 20 (1) | **1H** / 2M | Clean |
| `ao-9954` | M1 / Heavy | 276s | $1.460 | **1H** / 2M | **1,067s** | `303 / 282 / 285 / 304` | $0.130 | 75 (6) | **2H** / 1M | Clean (`exhaustive`, 3 specialists) |
| `ao-11380` | M1 / Heavy | 194s | $0.889 | 0H / 1S | **1,489s** | `1051 / 0 / 273 / 277` | $0.163 | 63 (6) | 0H / **3M** / 1S | Batch 1 **926.5s** (>900s!); spec 3 `Agent not found`; verif `Failed to execute statement` (-> 2 inconclusive) |

---

## 3. Stratified 3-PR Probe: `low` vs `high` vs `deepseek-v4.1-flash-fast`

Paired on **`orpc-2570`** (Small, TS), **`browser-use-6624`** (Medium, Python), and **`cline-15644`** (Heavy Mode 2 escaped, TS), all re-judged strictly blind in one 3-PR packet set (`seed=2026-12-20-probe-4arms`):

| Arm (3 PRs) | High (M1 + M2) | Real Minor | Noise (Style / FP) | Unv. | Mean Engine Wall | Stage Mean (`P / L / S / V`) | Mean $/PR | Total $ | Output+Reas. Tokens | Operational Errors (incl. attempt 1) |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | --- |
| **Sonnet 5.5 Local (`high`)** | **1** (0+1) | 2 | 2 (1S, 1FP) | 1 | **72s** (1.2m) | `59 / 4 / 0 / 6` | $0.249 | $0.75 | 28.9k | 0 |
| **Opus 5.5 CI (`high`)** | **3** (1+2) | 2 | 0 (0 FP) | 1 | **101s** (1.7m) | `84 / 4 / 0 / 11` | $0.533 | $1.60 | — | 0 |
| **Pullfrog BYOK (`opus-5-5`)** | **2** (1+1) | 2 | 0 (0 FP) | 1 | **101s** (1.7m) | — | $0.670 | $2.01 | — | 0 |
| **`deepseek-v4.1-flash` (`low`)** | **2** (1+1) | 3 | **0** (0 FP) | 0 | **357s** (6.0m) | `308 / 32 / 0 / 10` | **$0.034** | **$0.10** | 102.7k | 2 schema errors (1 recovered via retry) |
| **`deepseek-v4.1-flash` (`high`)** | **4** (1+3) | 5 | **0** (0 FP) | 0 | **815s** (13.6m) | `540 / 122 / 56 / 82` | **$0.080** | **$0.24** | 199.0k | 3 SQL errors (`cline-15644` killed at 3×; passed at 1×) |
| **`deepseek-v4.1-flash-fast` (`low`)** | **2** (0+2) | 4 | 1 (1 FP) | 0 | **220s** (3.7m) | **`83 / 12 / 32 / 72*`** | $0.228 | $0.68 | 102.0k | 0 |
| **`deepseek-v4.1-flash-fast` (`high`)** | **2** (1+1) | 4 | **0** (0 FP) | 1 | **365s** (6.1m) | `218 / 22 / 54 / 71*` | $0.746 | $2.24 | 278.5k | 2 preflight `ETIMEDOUT` (attempt 1); 1 max-turns/schema; 1 `empty-response` |

*\*Important verifier bottleneck in `flash-fast`:* When `WACHIMAN_MODEL=opencode-go/deepseek-v4.1-flash-fast` is set without `WACHIMAN_VERIFIER_MODEL`, Wachiman keeps the verifier on the default **slow** `opencode-go/deepseek-v4.1-flash`. On `browser-use-6624` (`flash-fast` `low`), patrol + squad lead + specialist together took only **92s**, while the slow verifier alone took **153s** (61% of engine wall time). Setting `WACHIMAN_VERIFIER_MODEL=opencode-go/deepseek-v4.1-flash-fast` removes that bottleneck.

### Per-PR Probe Breakdown

| PR | Sonnet Local | `flash` `low` | `flash` `high` | `flash-fast` `low` | `flash-fast` `high` |
| --- | --- | --- | --- | --- | --- |
| **`orpc-2570`** (Small) | `32s` · $0.125 · 0H/0M | `474s` (144s clean) · $0.046 · **1H**/0M | `809s` · $0.076 · **1H**/1M | `116s` (P:72s) · $0.115 · 0H/1M | `583s` (retry+err) · $1.191 · **1H**/0M/1U |
| **`browser-use-6624`** (Medium) | `88s` · $0.283 · 0H/1M/1FP/1U | `239s` · $0.020 · 0H/1M | `573s` · $0.033 · 0H/2M | `249s` (P:43s, V:153s*) · $0.121 · 0H/2M/1FP | `216s` (P:91s) · $0.308 · 0H/2M |
| **`cline-15644`** (Heavy M2) | `95s` · $0.340 · **1H**/1M/1S | `358s` · $0.035 · **1H**/2M | `1,063s` · $0.131 · **3H**/2M | `296s` (P:133s) · $0.447 · **2H**/1M | `295s` (P:162s) · $0.740 · **1H**/2M |

*(Note: in the 3-PR blind judge pass, the judge graded `orpc-2570` `c01` as `real-important` and `browser-use-6624` `c01` as `real-minor` across all arms uniformly; the relative arm rankings are unaffected.)*

### Finding-by-Finding Delta: `deepseek-v4.1-flash` `low` vs `high` (3-PR Probe)

| PR | `deepseek-v4.1-flash` (`low`) | `deepseek-v4.1-flash` (`high`) | What `high` Actually Added |
| --- | --- | --- | --- |
| **`orpc-2570`** (Small, TS) | **1H · 0M · 0FP** (`144s` clean, `$0.015`): `c01` (High: `encodeError` failure swallowed without span/log) | **1H · 1M · 0FP** (`809s`, `$0.076`): `c01` (High, deeper `step` trace) + `c03` (Minor: unguarded fallback `encodeError`, same as pre-change) | **0 extra High bugs.** +11 min for 1 non-blocking `minor`. |
| **`browser-use-6624`** (Medium, Py) | **0H · 1M · 0FP** (`239s`, `$0.020`): `c01` (Minor: `whsec_` regex stops at `%`) | **0H · 2M · 0FP** (`573s`, `$0.033`): `c01` (Minor) + `c02` (Minor: dict keys unscrubbed at `service.py:41`) | **0 extra High bugs.** +5.6 min for 1 low-likelihood `minor`. |
| **`cline-15644`** (Heavy M2, TS) | **1H · 2M · 0FP** (`358s`, `$0.035`, `tier=light`): `c04` (High: `yolo` disables runtime hooks), `c02` (Minor: stale README), `c07` (Minor: pre-existing `--plan` edge case) | **3H · 2M · 0FP** (`1,063s`, `$0.131`, `tier=standard`): **`c01` (High: primary post-merge bug — `yolo` breaks `/team`, drops `teamName`, breaks `main.test.ts:1573`)**, `c04` (High: hooks + tool preset + workflow sample), **`c05` (High: `isHeadless` via `isYoloMode` skips TTY OAuth login — missed by Sonnet, Opus, and Pullfrog BYOK)**, `c02` (Minor: stale README) | **+2 real High bugs (`c01`, `c05`), 0 FP.** Beat Opus 5.5 (`2H`) and Sonnet 5.5 (`1H`). |

**Key takeaway:** `high` added `0` High-severity findings on Small/Medium diffs where the defect sits close to the diff, but added `+2` real High-severity findings on the multi-file contract PR (`cline-15644`) by exploring further and triggering Adaptive Squad (`standard`). This directly motivates making `effort=auto` the default for OpenCode.

### Throughput Decomposition: Why `effort=high` Takes So Long

Computing effective output throughput (`output + reasoning tokens / call duration`) across all successful calls separates **model/endpoint physics** from **engine configuration**:

| Arm (successful calls) | Calls | Mean Output+Reasoning / Call | Mean Turns / Call | Effective Throughput | Mean sec / Turn | Mean sec / Call |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Claude Sonnet 5.5 Local (`high`, 15 PRs)** | 38 | **5,287 tok** | 9.0 | **141.6 tok/s** | **4.1 s** | **37.3 s** |
| **`deepseek-v4.1-flash` (`low`, 15 PRs)** | 35 | 15,955 tok (3.0×) | 10.5 | 84.4 tok/s (0.60×) | 18.0 s | 188.9 s (5.1×) |
| **`deepseek-v4.1-flash` (`high`, 3 PRs)** | 9 | 21,800 tok (4.1×) | 14.1 | 84.0 tok/s (0.59×) | 18.4 s | 259.4 s (7.0×) |
| **`deepseek-v4.1-flash-fast` (`low`, patrol/squad)** | 7 | 12,870 tok (2.4×) | 11.9 | **237.9 tok/s (1.68×)** | **4.6 s** | **54.1 s (1.45×)** |
| **`deepseek-v4.1-flash-fast` (`high`, patrol/squad)** | 8 | 23,623 tok (4.5×) | 16.1 | **305.6 tok/s (2.16×)** | **4.8 s** | **77.3 s (2.07×)** |

Two multiplicative factors explain the `high` latency on standard `deepseek-v4.1-flash`:
1. **Reasoning verbosity (model trait):** DeepSeek V4.1 Flash emits **3.0×** more output+reasoning tokens per call in `low` (`16k`) and **4.1×** in `high` (`21.8k`, peaking at `55.9k` on `orpc-2570`) than Sonnet 5.5 (`5.3k`), and takes more tool turns (`14.1` vs `9.0` in `high`).
2. **Endpoint speed (tier trait, not fixed):** The standard `deepseek-v4.1-flash` endpoint runs at **~84 tok/s** effective (`18s/turn`). On `deepseek-v4.1-flash-fast`, throughput jumps to **238–306 tok/s** (`4.6–4.8s/turn`, faster per token than Sonnet 5.5), bringing per-call duration down to **54s** in `low` — close to Sonnet's **37s**. The remaining latency gap on `flash-fast` came primarily from `WACHIMAN_VERIFIER_MODEL` still defaulting to the slow `deepseek-v4.1-flash` (`src/config.ts`).

---

## 4. Adapter Reliability Findings (Actionable Engine Follow-ups)

Across all 24 completed PR runs (+3 failed initial attempts = 27 PR attempts, 69 total provider calls):

1. **SQLite `opencode.db` lock contention (`unknown: Failed to execute statement`) — 4 occurrences, 1 full PR aborted:**
   - Hit on `agent-orchestrator-11380` verifier (`deepseek-low`, 3× concurrency), `browser-use-6624` verifier (`deepseek-high`, 3× concurrency), and **both** patrol attempts of `cline-15644` (`deepseek-high`, 3× concurrency -> `exit=1`). Re-running `cline-15644` at `concurrency=1` succeeded cleanly on the first try.
   - Cause: `opencode run --standalone --archived` still persists archived sessions to the shared `XDG_DATA_HOME/opencode/opencode.db` (`docs/providers/opencode.md`). Even inside a single multi-batch or multi-specialist Wachiman review, parallel calls hit the same SQLite DB.
   - **Fix idea:** Copy or isolate `opencode.db` (or copy only OAuth credentials into a per-call `XDG_DATA_HOME`), or default OpenCode concurrency to lower parallelism + retry `Failed to execute statement` as transient.
2. **JSON Schema validation failures (`opencode did not return valid JSON matching the requested schema`) — 4 occurrences (7.5% of calls in `deepseek-low`):**
   - `orpc-2570` patrol (`deepseek-low`, recovered on retry at +322s cost), `browser-use-6624` squad lead (`deepseek-low`, dropped squad), `fiber-4973` verifier (`deepseek-low`, left finding inconclusive), and `orpc-2570` patrol (`deepseek-fast-high`, hit `turns=40` cap).
   - **Bug spotted:** When an OpenCode call hits `WACHIMAN_MAX_TURNS` (40 steps) before emitting the final JSON (`orpc-2570` in `flash-fast` `high`), `src/providers/opencode.ts` classifies it as `terminal_reason: "error"` (`"opencode did not return valid JSON matching the requested schema"`) instead of `terminal_reason: "turns"`.
3. **Preflight `ETIMEDOUT` (`AUTH_PROBE_TIMEOUT_MS = 15_000`) — 2 full PR aborts:**
   - `orpc-2570` and `browser-use-6624` (`deepseek-fast-high`, attempt 1) failed before starting with `Cannot check opencode sign-in: spawnSync opencode ETIMEDOUT` when disk I/O was busy, because `opencode auth list --standalone --format json` boots a standalone server inside a 15s timeout.
   - **Fix idea:** Raise `AUTH_PROBE_TIMEOUT_MS` (e.g. `30_000`) or retry preflight once on `ETIMEDOUT`.
4. **Mid-run agent disappearance (`unknown: Agent not found: "wachiman-reviewer"`) — 1 occurrence:**
   - `agent-orchestrator-11380` `squad specialist 3` (`deepseek-low`) failed after **12 turns / 218s** with `Agent not found: "wachiman-reviewer"`.
5. **Default `WACHIMAN_CALL_TIMEOUT_S=900` is too tight for DeepSeek V4.1 Flash:**
   - Even at `effort=low`, two Heavy PR batches took `908s` (`orpc-2383`) and `926.5s` (`agent-orchestrator-11380`). At `effort=high`, a *Small* PR (`orpc-2570`) took `699.5s` in patrol alone. Raising `WACHIMAN_CALL_TIMEOUT_S` to `1800` is needed for reliable Heavy PR reviews on standard `flash`.
6. **What worked reliably:** `0` symlink/path refusals, `0` call timeouts (with 1200s/1800s cap), **100% hunk ledger coverage (`293/293` in `deepseek-low`, `23/23` in every 3-PR probe arm, `0` dropped/missing hunks)**, and `0` partial reviews on every completed PR.

---

## 5. Recommendation: When to Use OpenCode DeepSeek V4.1 Flash

| Scenario | Recommended Setting | Why |
| --- | --- | --- |
| **Interactive local review while waiting** | **Keep Claude Sonnet 5.5** (`~1.5 min/PR`) — or if using OpenCode Go, **`opencode-go/deepseek-v4.1-flash-fast` + `WACHIMAN_EFFORT=low` + `WACHIMAN_VERIFIER_MODEL=opencode-go/deepseek-v4.1-flash-fast`** | Standard `flash` (`5–25 min`) is too slow for synchronous local dev loops. `flash-fast` (`low`) cuts patrol to `43–133s`; pairing it with a `flash-fast` verifier eliminates the slow verifier bottleneck (`~2–3 min/PR` total). |
| **Background / overnight / zero-Claude-quota local reviews** | **`opencode-go/deepseek-v4.1-flash` + `WACHIMAN_EFFORT=low` + `WACHIMAN_CALL_TIMEOUT_S=1800`** | Best cost-to-quality ratio measured: matches Sonnet 5.5 Local's Mode 1 High recall (`3 vs 3`) with `0 FP` across 15 PRs at `$0.050/PR` API-equiv (`$0` on OpenCode Go). |
| **Deep audit of a critical / risky PR (when time doesn't matter)** | **`opencode-go/deepseek-v4.1-flash` + `WACHIMAN_EFFORT=high` + `WACHIMAN_CALL_TIMEOUT_S=1800`** (sequential, avoid concurrent `opencode` runs) | Outperformed Claude Opus 5.5 on `cline-15644` (`3 High + 2 Minor + 0 FP` for `$0.13`), at the cost of `10–20+ min/PR` and high sensitivity to concurrent `opencode.db` writes. |
| **Avoid** | **`opencode-go/deepseek-v4.1-flash-fast` at `WACHIMAN_EFFORT=high`** | Worst efficiency point: `$0.75/PR` API-equiv (same as Claude Opus 5.5), `6.1 min/PR` mean, hits `40`-turn caps on Small PRs, and delivered no recall gain over standard `flash` `high`. |
