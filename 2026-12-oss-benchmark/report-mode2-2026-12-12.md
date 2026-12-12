# Mode 2 High-Severity & Go/Rust Expansion Benchmark (`2026-12-12`): Wachiman `v2.0.0-beta.3` vs Wave 1 (`61c657e1`) vs CodeRabbit, Greptile, Cubic & Pullfrog

- **Scope:** 21 frozen OSS PRs across **4 languages** (TypeScript, Python, Go, Rust) and **4 rival bots** (CodeRabbit, Greptile, Cubic, Pullfrog), strictly separated into:
  - **Mode 1 (`representative`, `n = 12`):** The 8 TS/Python consecutive PRs from [`baseline-2026-12-12.md`](baseline-2026-12-12.md) + **2 Go (`gofiber/fiber`)** + **2 Rust (`biomejs/biome`)** consecutive eligible PRs.
  - **Mode 2a (`target / escaped`, `n = 5`, zero bot bias):** Confirmed post-merge fix/revert bugs across `gofiber/fiber`, `biomejs/biome`, `middleapi/orpc`, `cline/cline`, and `browser-use/browser-use`.
  - **Mode 2b (`target / rival-challenge`, `n = 4`, diagnostic only — never blended into Mode 1):** Verified live P0/P1/Major bugs caught by CodeRabbit (`fiber#5013`), Greptile (`infisical#10441`, `infisical#10501`), and Cubic (`browser-use#6477`).
- **Wachiman arms compared blind inside the same packets (`seed = 2026-12-12`):**
  - `wachiman-beta3`: `v2.0.0-beta.3` (`a223945a`), Claude Sonnet 5.5 (`high`), `--verifier-model claude-sonnet-5-5` (all 21 PRs).
  - `wachiman-wave1`: Wave 1 PR `#469` (`t3/v2-recall-cost-wave1`, `61c657e1`), Claude Sonnet 5.5 (`high`), `--verifier-model claude-sonnet-5-5` (all 13 new PRs: 4 Go/Rust Mode 1 + 9 Mode 2).
- **Dual-family blind judging (both read-only on zero-leak 2-commit fixtures at `head`, strictly anonymized `Arm A..D`):**
  - **Primary judge:** `claude-sonnet-5-5 (high)` (`--strict-mcp-config`, `Read,Glob,Grep`) across all 21 PRs (`$2.58` total).
  - **Cross-family second judge:** `gpt-6.2-sol (high)` (`codex exec --sandbox read-only`) independently judging all 17 PRs with High findings or arm disagreements (82 paired findings; **90.2% Real-vs-Noise agreement**).
- **Frozen artifacts:** [`manifest-mode2-2026-12-12.tsv`](manifest-mode2-2026-12-12.tsv) · [`results-mode2-2026-12-12.json`](results-mode2-2026-12-12.json)
- **Raw runs (local only, outside git):** `~/Documents/Workspace/Personal/wachiman-data/oss-bench-mode2-2026-12-12/`

> **Hard methodology rule:** Mode 1 (`representative`), Mode 2a (`escaped`), and Mode 2b (`rival-challenge`) are computed and reported separately and **never blended into a single headline score**.

---

## Executive Summary — Where Wachiman Wins, Where Wave 1 Improves, and Where Rivals Still Beat Us

1. **Wave 1 (`61c657e1`) beats `v2.0.0-beta.3` on BOTH High-severity recall and cost across the 13 paired PRs:**
   - **Economics (13 paired PRs):** Mean cost dropped **-14.4%** (`$0.43 -> $0.37/PR`), Squad spend dropped **-43%** (`$0.17 -> $0.10/PR`), and mean turns dropped **-21%** (`23.0 -> 18.2`). On the 5 Mode 2a `escaped` PRs, Wave 1 cut cost by **-52%** (`$0.41 -> $0.20/PR`) and latency by **-39%** (`89s -> 54s`).
   - **High-severity recall (9 Mode 2 PRs):**
     - Under **Sonnet 5.5 (`high`)**: Wave 1 caught **3 High clusters** (`1` escaped + `2` rival-challenge) vs `beta.3`'s **2 High clusters** (`1` + `1`), at **0 FP** (`93%` real signal across Mode 2).
     - Under **GPT-6.2-sol (`high`)**: Wave 1 caught **8 High clusters** (`4` escaped + `4` rival-challenge) vs `beta.3`'s **5 High clusters** (`2` + `3`) — **+60% more High-severity bug clusters**!
   - **Concrete Wave 1 wins over `beta.3`:**
     - Caught the exact post-merge escaped `/team` regression in `cline#15644` (`beta.3` missed it).
     - Matched Cubic's P1 `test_compat.py` breakage in `browser-use#6477` (`beta.3` missed it).
     - Matched Cubic's `normalize_src` query-leak bug + found an exclusive `include_attributes` contract violation in `browser-use#5541` (`beta.3` missed both).
     - Caught a real Rust ESM `require()` fallback bug in `biome#13596` (`beta.3` was silent).
2. **Where Wachiman beats rivals (High-severity concurrency & cross-file races with near-zero noise):**
   - **Precision & zero-FP discipline:** Across all 21 PRs, `wachiman-beta3` recorded **0 FP** under Sonnet 5.5 (`0.00 FP/PR`, `88%` real) and only **2 FPs** under GPT-6.2-sol (`0.10 FP/PR`). On Mode 2b (`rival-challenge`), BOTH Wachiman arms achieved **100% real signal (`0 FP`, `0 style-nit`)**.
   - **Exclusive High-severity concurrency/race catches even on rivals' own cherry-picked PRs:**
     - `browser-use#6477` (Cubic's PR): BOTH Wachiman arms found an exclusive High tail-output race (`cli_mcp.py:676-679` — `new_output()` advances `_shown` before `done.is_set()`, silently dropping final output on exit; `real-important` on **both** judges) that Cubic missed.
     - `infisical#10441` (Greptile's PR): BOTH Wachiman arms found an exclusive async invalidation race (`token-provider.ts:110-113` — `invalidate()` leaves in-flight `pending` promise unversioned; `real-important` on GPT-6.2-sol) that Greptile missed.
     - `fiber#5013` (CodeRabbit's PR): BOTH Wachiman arms independently matched CodeRabbit's #1 `real-critical` Go SSE shutdown race (`middleware/sse/shutdown.go:96` — lazy hook registration misses an ongoing `OnPreShutdown` snapshot).
     - `fiber#4973` (escaped Go PR): BOTH Wachiman arms caught a real `shutdownPending` state-machine bug (`listen.go:828`; `real-important` on GPT-6.2-sol) that CodeRabbit missed completely.
3. **Where rivals still beat Wachiman (the top 3 engineering priorities for Wave 2):**
   - **Repo-rule & sibling-query parity (`infisical#10501` — Greptile `4 High` vs Wachiman `0 High` under GPT-6.2-sol):** Greptile cited `CODE_QUALITY.md:300-340` (forbidding plan checks on read paths), spotted missing ClickHouse `FINAL` vs sibling queries (`audit-log-clickhouse-dal.ts:324`), caught post-`superRefine` default-date mutation (`organization-router.ts:441`), and flagged missing `VIEW_AUDIT_LOGS` parity (`organization-router.ts:386`). Wachiman cold-scanned without consulting `CODE_QUALITY.md` or comparing sibling route/DAL patterns.
   - **Product/domain lifecycle invariants & non-local spec omissions (`infisical#10441` org-deletion breaks licensing; `orpc#1983` optional path params break `OpenAPILink`; `browser-use#6477` unbounded `StringIO` growth + concurrent `exec` thread after timeout):** Rivals (especially Greptile and Cubic) ask "what happens to existing invariants if an admin deletes/downgrades or if a cell runs for hours?" — architectural failure modes outside local hunk diffing.
   - **Verifier still recorded `0 drops` across all 34 Wachiman runs (21 `beta.3` + 13 `Wave 1`):** In `orpc#1983`, Wave 1 emitted a non-defect confirmation (`A-f01`) that `gpt-6.2-sol` marked `false-positive` and Sonnet marked `style-nit`, confirming **Workstream 3** (verifier calibration) remains high-leverage.

---

## 1. Mode 1: Representative Sample (`n = 12` PRs across TS, Python, Go, Rust)

Consecutive eligible merged PRs selected purely by objective diff rules **before** reading any bot comments:
- 4 TypeScript (`middleapi/orpc` ×2, `cline/cline` ×2)
- 4 Python (`bunkerity/bunkerweb` ×2, `browser-use/browser-use` ×2)
- **2 Go (`gofiber/fiber#5004`, `#4987`)** — *new*
- **2 Rust (`biomejs/biome#13614`, `#13596`)** — *new*

### Signal vs Noise — Primary Judge (`claude-sonnet-5-5`, high)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (`real-minor`) | Noise (`style-nit` + `FP`) | Real Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **wachiman-beta3** | `v2.0.0-beta.3` (Sonnet 5.5 + Sonnet verifier) | 12 | 14 | **0** (0c) | **12** | 2 (0 FP) | **86%** | **0.00** | **100%** |
| **wachiman-wave1** *(Go+Rust)* | `wave1-61c657e1` (Sonnet 5.5 + Sonnet verifier) | 4 | 2 | **0** (0c) | **2** | **0 (0 FP)** | **100%** | **0.00** | **100%** |
| **coderabbit** | OSS (undisclosed) | 7 | 8 | **0** (0c) | 5 | 3 (0 FP) | 63% | 0.00 | 100% |
| **pullfrog** | OSS (`deepseek-v4.1-flash-1017`) | 4 | 3 | **0** (0c) | 2 | 1 (1 FP) | 67% | 0.25 | 75% |
| **greptile** | OSS (undisclosed) | 2 | 0 | **0** (0c) | 0 | 0 (0 FP) | n/a | 0.00 | 100% |
| **cubic** | OSS (undisclosed) | 2 | 6 | **0** (0c) | 4 | 1 (1 FP) *(+1 unv.)* | 80% | 0.50 | 50% |

### Signal vs Noise — Cross-Family Second Judge (`gpt-6.2-sol`, high)

| Tool | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (`real-minor`) | Noise (`style-nit` + `FP`) | Real Signal % | High Signal % | FP / PR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **wachiman-beta3** | 12 | 14 | **4** (4c, 3 excl.) | 7 | 3 (1 FP) | **79%** | 29% | 0.08 |
| **wachiman-wave1** *(Go+Rust)* | 4 | 2 | **0** (0c) | 2 | **0 (0 FP)** | **100%** | 0% | **0.00** |
| **coderabbit** | 7 | 8 | **2** (2c, 2 excl.) | 4 | 2 (0 FP) | 75% | 25% | 0.00 |
| **pullfrog** (`deepseek-v4.1-flash-1017`) | 4 | 3 | **0** (0c) | 2 | 1 (0 FP) | 67% | 0% | 0.00 |
| **greptile** | 2 | 0 | **0** (0c) | 0 | 0 (0 FP) | n/a | n/a | 0.00 |
| **cubic** | 2 | 6 | **5** (5c, 4 excl.) | 0 | 1 (1 FP) | 83% | 83% | 0.50 |

### New Go & Rust Mode 1 Per-PR Breakdown (4 PRs paired: `beta.3` vs `Wave 1` vs `CodeRabbit`)

| Case | Lang | Diff | `beta.3` | `Wave 1` | `CodeRabbit` | Key Findings |
| --- | --- | --- | --- | --- | --- | --- |
| `fiber-5004` | Go | 4f `+70/-1` | `0` ($0.41, `exhaustive`) | `0` ($0.18, `standard`) | 1 real (S: minor / G: **High**) | CodeRabbit-only: `limiter_fixed.go:72` / `limiter_sliding.go:69` decrements `currHits` before reject under `SkipFailedRequests` |
| `fiber-4987` | Go | 5f `+133/-14` | **2 minor** ($0.52, `exhaustive`) | **1 minor** ($0.46, `exhaustive`) | 1 minor | **Shared (all 3):** cursor `PageInfo` leaves `config=nil` (`paginate.go:71-78`). **`beta.3`-only:** `page_info.go:127-130` zero-offset `pageKey` mismatch |
| `biome-13614` | Rust | 13f `+399/-102` | `0` ($0.32, `light`) | `0` ($0.32, `light`) | `0` | Unanimous clean silence (0 findings, 0 FP) |
| `biome-13596` | Rust | 2f `+196/-16` | `0` ($0.50, `exhaustive`) | **1 minor** ($0.67, `exhaustive`) | 1 real (S: minor / G: **High**) | **`Wave 1`-only:** `node.rs:35-48` ESM `require()` namespace fallback without default export. **CodeRabbit-only:** `node.rs:86` `toJSON()` primitive wrapper preserved |

---

## 2. Mode 2a: Target — Post-Merge Escaped Bugs (`n = 5`, zero bot bias)

Every PR below introduced a **confirmed post-merge bug** proven by a later fix or revert PR in git history (neither Wachiman nor either blind judge ever saw the fix/revert commit).

### Signal vs Noise (Mode 2a `escaped` — Both Judges)

| Tool | PRs | Total | **Sonnet 5.5 High** | Sonnet Minor / Noise (FP) | **GPT-6.2-sol High** | GPT Minor / Noise (FP) | GPT High Signal % |
| --- | ---: | ---: | ---: | --- | ---: | --- | ---: |
| **wachiman-wave1** (`61c657e1`) | 5 | 8 | **1** (1c) | 6 / 1 (0 FP) | **5** (**4c**, 2 excl.) | 2 / 1 (1 FP) | **63%** |
| **wachiman-beta3** (`a223945a`) | 5 | 6 | **1** (1c) | 4 / 1 (0 FP) | **2** (2c, 2 excl.) | 2 / 2 (1 FP) | 33% |
| **coderabbit** | 1 | 3 | **0** (0c) | 2 / 1 (0 FP) | **1** (1c, 1 excl.) | 2 / 0 (0 FP) | 33% |
| **pullfrog** (`DeepSeek Flash`) | 1 | 1 | **0** (0c) | 0 / 1 (0 FP) | **0** (0c) | 0 / 1 (0 FP) | 0% |
| **greptile** | 1 | 2 | **2** (2c) | 0 / 0 (0 FP) | **1** (1c) | 0 / 1 (**1 FP**) | 50% |
| **cubic** | 1 | 3 | **0** (0c) | 3 / 0 (0 FP) | **1** (1c) | 2 / 0 (0 FP) | 33% |

### Per-PR Escaped Bug Audit (`n = 5`)

| Case (Lang) | Post-Merge Fix / Revert | `beta.3` | `Wave 1` | Rival | Did Wachiman Catch the Escaped Bug or Other Real High Defects? |
| --- | --- | --- | --- | --- | --- |
| `cline-15644` (TS) | Fixed by [`#15748`](https://github.com/cline/cline/pull/15748): promoting one-shot runs to yolo disabled `/team` & spawn | 1 High + 1 minor + 1 nit ($0.69) | **1 High + 1 minor/High** ($0.23, `light`) | Greptile: 1 High + 1 disputed (S: High / G: **FP**) | **YES (`Wave 1`):** `Wave 1` caught the **exact escaped bug** (`main.ts:980` `effectiveMode === 'yolo'` disables `enableSpawnAgent`/`enableTeams` — `real-important` on both judges, matching Greptile, at **-67% cost** vs `beta.3`). `beta.3` missed `/team` but caught an exclusive `isHeadless` TTY bug (`real-important` on both judges). |
| `fiber-4973` (Go) | Fixed by [`#4992`](https://github.com/gofiber/fiber/pull/4992): prefork master ignores kept shutdown + unlogged kept shutdown | 1 real (S: minor / G: **High**) ($0.92) | 1 real (S: minor / G: **High**) ($0.42) | CodeRabbit: 2 minor + 1 test-leak (G: High) | **PARTIAL (adjacent High bug in same state machine):** Both Wachiman arms caught `listen.go:828` leaving `shutdownPending` armed after return/bind failure (killing the next `Listen`, `real-important` on GPT-6.2-sol) which CodeRabbit missed. None caught the prefork-master follow-up. `Wave 1` cut cost **-54%**. |
| `browser-use-5541` (Py) | Fixed by [`#5586`](https://github.com/browser-use/browser-use/pull/5586): DOM image context missed directly clickable `<img>` | 1 minor ($0.20) | **4 real (G: 2 High + 2 minor)** ($0.18) | Cubic: 3 real (G: 1 High + 2 minor) | **Escaped omission missed by all 3, but `Wave 1` won the PR:** `Wave 1` matched Cubic's `normalize_src` query-leak bug (`serializer.py:931-932`, G: High) AND found an exclusive `include_attributes` contract bug (`AGENTS.md:320`, G: High) that both `beta.3` and Cubic missed. |
| `orpc-1983` (TS) | Reverted by [`#1988`](https://github.com/middleapi/orpc/pull/1988): optional path params break `OpenAPILink` URL building at runtime | 1 minor (`SKILL.md` drift) ($0.14) | 1 noise (S: nit / G: **FP**) ($0.10) | Pullfrog: 1 nit | **NO (all 3 missed cross-file `OpenAPILink` runtime break):** Strongest negative signal in Mode 2a — neither Wachiman nor Pullfrog traced consumers (`OpenAPILink`) of the relaxed contract. Wave 1 also emitted a non-defect confirmation (verifier `0 drops`). |
| `biome-11524` (Rust) | Reverted by [`#11536`](https://github.com/biomejs/biome/pull/11536): `noDescendingSpecificity` max-specificity regression | `0` ($0.09) | `0` ($0.06) | *(none)* | **NO:** Both stayed silent on the semantic CSS specificity-tracking regression. |

---

## 3. Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests (`n = 4`, diagnostic only)

> **Selection-bias disclosure:** These 4 PRs were explicitly selected because CodeRabbit, Greptile, or Cubic caught live P0/P1/Major bugs on them. They are a **diagnostic stress test** of Wachiman against rivals' strongest catches and are **never** blended into Mode 1 comparisons.

### Signal vs Noise (Mode 2b `rival-challenge` — Both Judges)

| Tool | PRs | Total | **Sonnet 5.5 High** | Sonnet Minor / Noise (FP) | **GPT-6.2-sol High** | GPT Minor / Noise (FP) | Real Signal % (Both Judges) |
| --- | ---: | ---: | ---: | --- | ---: | --- | ---: |
| **wachiman-wave1** (`61c657e1`) | 4 | 7 | **2** (**2c**, 1 excl.) | 5 / **0 (0 FP)** | **4** (**4c**, 2 excl.) | 3 / **0 (0 FP)** | **100% / 100%** |
| **wachiman-beta3** (`a223945a`) | 4 | 6 | **1** (1c, 1 excl.) | 5 / **0 (0 FP)** | **3** (3c, 2 excl.) | 3 / **0 (0 FP)** | **100% / 100%** |
| **coderabbit** | 1 | 3 | **0** (0c) | 2 / 0 *(+1 unv.)* | **2** (2c, 1 excl.) | 1 / 0 (0 FP) | 100% / 100% |
| **greptile** | 2 | 7 | **0** (0c) | 6 / 1 (0 FP) | **5** (5c, 5 excl.) | 2 / 0 (0 FP) | 86% / 100% |
| **cubic** | 1 | 4 | **1** (1c) | 3 / 0 (0 FP) | **3** (3c, 2 excl.) | 1 / 0 (0 FP) | 100% / 100% |

### Paired Head-to-Head on Mode 2b (Diagnostic: What Wachiman Caught vs Missed)

| Case (Lang, Rival) | Wachiman `Wave 1` (vs `beta.3`) | Rival Live Catches | Diagnostic Takeaway |
| --- | --- | --- | --- |
| `fiber-5013` (Go, **CodeRabbit**) | **1 Critical (G) / 1 minor (S)** ($0.73; `beta.3`: same bug, $0.47) | **1 Critical + 1 Important (G)** (S: 2 minor + 1 unv.) | **Matched CodeRabbit's #1 `real-critical` race:** Both Wachiman arms independently caught `middleware/sse/shutdown.go:96` (lazy hook registration misses ongoing `OnPreShutdown` snapshot). Missed CodeRabbit's 2nd race (`shutdown.go:100` non-atomic `begin`/`finish` pair registration). |
| `browser-use-6477` (Py, **Cubic**) | **2 High (both judges!) + 2 minor** ($0.48; `beta.3`: 1 High + 2 minor, $0.44) | **1 High (S) / 3 High (G)** + 1 minor | **`Wave 1` beat `beta.3` AND found an exclusive High race Cubic missed:** `Wave 1` matched Cubic's P1 `test_compat.py:1224` `buffer=` breakage (both judges) AND both Wachiman arms caught an **exclusive High race** (`cli_mcp.py:676-679` `new_output()` before `done.is_set()` drops tail output on exit — `real-important` on both judges!). Missed Cubic's 2 architectural P1s (unbounded `StringIO` memory + concurrent `exec` thread after timeout). |
| `infisical-10441` (TS, **Greptile**) | **1 real (G: High / S: minor)** ($0.51; `beta.3`: same bug, $0.47) | **1 real (G: High / S: minor)** + 1 minor | **Clean split — complementary strengths:** Both Wachiman arms caught an **exclusive async race** (`token-provider.ts:110-113` `invalidate()` leaves in-flight `pending` promise unversioned — G: High) that Greptile missed. Greptile caught the **domain lifecycle bug** (`organization-store.ts:87` deleting oldest root org breaks license binding — G: High) that Wachiman missed. |
| `infisical-10501` (TS, **Greptile**) | **1 minor** ($0.45; `beta.3`: 1 minor, $0.42) | **4 High (G) + 1 minor** (S: 4 minor + 1 nit) | **Biggest engineering gap (4 distinct patterns):** Greptile caught (1) `CODE_QUALITY.md:300-340` plan-check ban on reads (`audit-log-service.ts:268`), (2) missing ClickHouse `FINAL` vs sibling queries (`audit-log-clickhouse-dal.ts:324`), (3) default dates populated after `superRefine` validation (`organization-router.ts:441`), and (4) missing `VIEW_AUDIT_LOGS` parity (`organization-router.ts:386`). |

---

## 4. Wachiman `v2.0.0-beta.3` vs Wave 1 (`61c657e1`) Economics & Latency (13 Paired PRs)

Measured sequentially on identical zero-leak fixtures (`--profile personal --verifier-model claude-sonnet-5-5`):

| Slice | Arm | PRs | Total USD | Mean $/PR | Patrol / Squad / Verifier | Mean Turns | Mean Wall Time | Tiers (`light`/`std`/`exh`) | Verifier Drops | High Clusters (Sonnet / GPT) |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | --- | ---: | --- |
| **All 13 paired PRs** | `v2.0.0-beta.3` | 13 | `$5.60` | `$0.43` | `$0.22 / $0.17 / $0.04` | `23.0` | `103s` | `4 / 5 / 4` | `0` | `2` / `5` |
| **All 13 paired PRs** | **Wave 1 (`61c657e1`)** | 13 | **`$4.80`** (**-14%**) | **`$0.37`** | `$0.24 / $0.10 / $0.03` (**Squad -43%**) | **`18.2`** (**-21%**) | `100s` | `5 / 5 / 3` | `0` | **`3`** / **`8`** (**+60%**) |
| Mode 1 Go+Rust (4 PRs) | `v2.0.0-beta.3` | 4 | `$1.75` | `$0.44` | `$0.23 / $0.19 / $0.02` | `26.5` | `113s` | `1 / 0 / 3` | `0` | `0` / `0` |
| Mode 1 Go+Rust (4 PRs) | **Wave 1 (`61c657e1`)** | 4 | `$1.63` | `$0.41` | `$0.19 / $0.20 / $0.02` | `23.5` | `121s` | `1 / 1 / 2` | `0` | `0` / `0` |
| Mode 2a `escaped` (5 PRs) | `v2.0.0-beta.3` | 5 | `$2.05` | `$0.41` | `$0.18 / $0.19 / $0.04` | `23.6` | `89s` | `3 / 1 / 1` | `0` | `1` / `2` |
| Mode 2a `escaped` (5 PRs) | **Wave 1 (`61c657e1`)** | 5 | **`$0.99`** (**-52%**) | **`$0.20`** | `$0.16 / $0.01 / $0.02` | **`10.4`** (**-56%**) | **`54s`** (**-39%**) | `4 / 1 / 0` | `0` | **`1`** / **`4`** (**2×**) |
| Mode 2b `rival-challenge` (4 PRs) | `v2.0.0-beta.3` | 4 | `$1.80` | `$0.45` | `$0.31 / $0.08 / $0.06` | `18.8` | `111s` | `0 / 4 / 0` | `0` | `1` / `3` |
| Mode 2b `rival-challenge` (4 PRs) | **Wave 1 (`61c657e1`)** | 4 | `$2.17` | `$0.54` | `$0.39 / $0.10 / $0.05` | `22.8` | `138s` | `0 / 3 / 1` | `0` | **`2`** / **`4`** (**+33%**) |
| **Full 21-PR `beta.3` baseline** | `v2.0.0-beta.3` | 21 | `$8.20` | `$0.39` | `$0.24 / $0.11 / $0.04` | `23.0` | `99s` | `9 / 8 / 4` | `0` | `2` / `9` |

---

## 5. Cross-Family Judge Verification (`claude-sonnet-5-5` vs `gpt-6.2-sol`)

Every PR with a High-severity finding or any arm disagreement (17 of 21 PRs; 82 paired findings; the other 4 PRs had 0 findings or unanimous silence) was independently blind-judged by **OpenAI `gpt-6.2-sol (high)`** with zero access to Sonnet's verdicts:

| Metric | Measured Value (17 PRs, 82 paired findings) |
| --- | ---: |
| **Real vs Noise agreement** (`real-*` vs `style-nit`/`false-positive`/`unverifiable`) | **90.2%** (74 / 82) |
| **High-severity binary agreement** (`real-critical`/`real-important` vs other) | **61.0%** (50 / 82) |
| **Exact 6-way verdict agreement** | **53.7%** (44 / 82) |

### Key calibration observation (why both judges matter)
- **High agreement on whether a bug is real (90.2%):** Only 8 of 82 findings disagreed on Real vs Noise (e.g., `gpt-6.2-sol` caught 2 subtle FPs — Greptile `A-f02` and `beta.3` `C-f02` on `cline-15644` — and downgraded Wave 1's non-defect confirmation `A-f01` on `orpc-1983` from `style-nit` to `false-positive`).
- **Systematic severity calibration gap:** `claude-sonnet-5-5` is substantially stricter on the `real-minor` vs `real-important` boundary — rating confirmed concurrency races (`fiber#5013` `shutdown.go:96` pre-shutdown hook miss; `infisical#10441` `token-provider.ts` stale promise race; `browser-use#6477` unbounded buffer & concurrent thread) and repo-rule violations (`infisical#10501` `CODE_QUALITY.md` downgrade block + ClickHouse `FINAL` omission) as `real-minor`, whereas `gpt-6.2-sol` rated them `real-important` or `real-critical`.
- **Both judges agree on the directional conclusions:** Wave 1 beats `beta.3` on High-severity recall under **both** judges (`3 vs 2` on Sonnet; `8 vs 5` on GPT), and both judges identify the exact same diagnostic gap (`infisical#10501` repo-rule & sibling-query parity) and the exact same Wachiman strengths (exclusive concurrency/race catches at near-zero FP).

---

## 6. Actionable Engineering Follow-ups (Driven by Mode 2 Evidence)

1. **In-repo engineering-guide discovery (`CODE_QUALITY.md`, `CONTRIBUTING.md`, `AGENTS.md`):** On `infisical#10501`, Greptile beat Wachiman on `audit-log-service.ts:268` by reading `CODE_QUALITY.md:300-340`. Patrol/Squad should cheaply scan top-level repo engineering guides when present (bounded to a few KB) for explicit "never do X on read paths / bound all string inputs" rules.
2. **Sibling-function & sibling-route parity checks:** On `infisical#10501`, both the ClickHouse `FINAL` omission (`audit-log-clickhouse-dal.ts:324`) and missing `VIEW_AUDIT_LOGS` audit event (`organization-router.ts:386`) were provable by comparing the new function directly against its immediate sibling in the same file.
3. **Post-validation default mutation & lifecycle deletion checks:** Check (a) whether route handlers inject defaults *after* schema validation (`organization-router.ts:441`), and (b) whether new foreign-key/singleton lookups break when an existing entity is deleted (`infisical#10441` `findOldestRootOrgId`) or when a relaxed contract reaches downstream callers (`orpc#1983` `OpenAPILink`).
4. **Verifier non-defect drop rule (corroborates Workstream 3):** Across 34 total Wachiman runs (`21 beta.3 + 13 Wave 1`), `verifier_dropped_total = 0`, letting through a literal non-defect confirmation (`orpc#1983` `A-f01`) and 3 `style-nit` findings.

---

## 7. Disclosures, Harness Bug Fix & Exact Spend Accounting

1. **Pullfrog OSS model disclosure:** All sampled Pullfrog OSS reviews ran on subsidized DeepSeek models (`deepseek-v4.1-flash-1017` / `DeepSeek Flash`), *not* Claude Opus/Sonnet.
2. **Cold vs live deployment disclosure:** Live CodeRabbit, Greptile, and Cubic reviews ran in production with any repo learnings/rules enabled; Wachiman ran cold on isolated 2-commit `git archive` fixtures with zero repo memory.
3. **Merge-base drift harness bug caught & fixed during this workstream:** While auditing cross-family judge rationales, we discovered that `scripts/mine.ts` previously recorded GitHub's `pr.base.sha` (the target branch tip at merge time) instead of `merge_base_commit.sha` for the bot-reviewed `head_sha`. On 6 of the 13 new PRs (`fiber-4987`, `biome-13614`, `biome-13596`, `cline-15644`, `browser-use-5541`, `fiber-5013`), `main` had advanced after the bot reviewed `head_sha`, causing `git diff base..head` to contain 13–99 unrelated commits in reverse. We fixed `scripts/mine.ts` (`resolveMergeBaseSha` via GitHub's compare API), added an ancestry warning guard in `scripts/run.ts`, and re-ran all 6 PRs cleanly on their exact PR diffs (verified 0 drift; cross-family Real-vs-Noise agreement jumped from 82.8% to 90.2%).
4. **Clean benchmark spend:** `$8.20` (`v2.0.0-beta.3`, 21 PRs, including `$2.60` reused from the 8-PR pilot) + `$4.80` (`Wave 1`, 13 paired PRs) + `$2.58` (Claude Sonnet 5.5 primary judge, 21 PRs, including `$0.71` reused) = **`$15.58` total clean run value (`$12.27` net new clean spend)**, plus `gpt-6.2-sol` cross-family judging via Codex CLI.
