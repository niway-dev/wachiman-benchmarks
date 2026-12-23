# Free-Tier Local Review Benchmark: OpenCode Free (`opencode/deepseek-v4.1-flash-free`)

**Benchmark category:** `free-tier-local-review` (stratified S / M / L quality, a quota ceiling hit twice, and one measured 24h recovery)  
**Dates:** 2026-12-22 to 2026-12-23  
**Status:** Complete (2 quota windows run until HTTP 429, 11 completed S/M/L PRs across TS/Python/Go/Rust, every finding graded blind by two judges from different model families, 9-model pool map, one Pool B fallback probe).  
**Engine evaluated:** `niway-dev/wachiman` branch `feat/opencode-free-adapter` (not in a release yet; zero-login `WACHIMAN_PROVIDER=opencode-free`, per-call isolated `HOME`/`XDG_DATA_HOME`), `opencode v2.6.6`.  
**Model & effort:** `opencode/deepseek-v4.1-flash-free` (`effort=low`, verifier `opencode/deepseek-v4.1-flash-free`, `WACHIMAN_CALL_TIMEOUT_S=1800`, `$0` billed, zero login), plus Pool B fallback probe on `opencode/flint-v1.1-free`.  
**Manifest:** [`manifest-sml.tsv`](./manifest-sml.tsv) (31 interleaved S / M / L / XL public OSS PRs built from frozen `2026-12-oss-benchmark` sets, zero-leak 2-commit fixtures).  
**Machine-readable dataset:** [`results.json`](./results.json).

> **Methodology rule:** Mode 1 (`representative`, 8 PRs) and Mode 2 (`target` escaped bugs, 3 PRs) are graded blind by two judges, `claude-sonnet-5-5` (high) and `gemini-4-neon` (high), and reported separately. They are never summed.

---

## Executive Summary (2 Quota Windows, 11 PRs, 2 Blind Judges)

**For `$0.00` billed and zero login, `WACHIMAN_PROVIDER=opencode-free` completed 5 and then 6 S / M / L PR reviews before OpenCode's free limit stopped it (`214` to `248` turns, `11.0` to `13.3M` total tokens, `$0.39` to `$0.50` API-equivalent value per window). Both judges give it the same number of High findings as paid `opencode-go/deepseek-v4.1-flash` in each mode. Against `Claude Sonnet 5.5 Local` the judges split: level or behind for one, ahead for the other.**

1. **Two judges from two model families graded the same 82 findings:**
   - They agree on real versus noise for `75/82` (91%), on High versus not High for `69/82` (84%) and on the exact verdict for `57/82` (70%).
   - **Mode 1 (8 PRs), High findings:** Sonnet gives the free arm `1`, Gemini gives it `2`. **Mode 2 (3 PRs):** Sonnet `1`, Gemini `2`.
   - Counting only findings that both judges call High, the free arm, OpenCode Go and Sonnet 5.5 Local are level at `1` in each mode, and Opus 5.5 CI leads with `2` in each mode.
   - In Mode 1 the free arm has `1` false positive for Sonnet and `2` for Gemini. In Mode 2 it has none for either.
2. **The quota ceiling, hit twice:**
   - **Window 1 (`2026-12-22`, `06:28Z` to `07:17Z`):** 5 complete PRs (`2 S`, `2 M`, `1 L`) plus 24 turns of PR #6 (`L`), in `15` calls, `248` turns, `11.01M` total tokens, `$0.3881` API-equivalent and `48.4m`.
   - **Window 2 (`2026-12-23`, `07:18Z` to `08:16Z`):** 6 complete PRs (`2 S`, `2 M`, `2 L`) plus 29 turns of PR #12 (`L`), in `17` calls, `214` turns, `13.31M` total tokens, `$0.4994` API-equivalent and `57.6m`.
   - **Both windows:** 11 complete PRs (`4 S`, `4 M`, `3 L`), `32` calls, `462` turns, `24.32M` total tokens, `$0.8875` API-equivalent, `0` SQLite errors and `0` context compactions.
3. **Recovery fits a rolling 24-hour window, observed once:**
   - Exhaustion returns HTTP `429`, `type: "provider.free-limit"`, `FreeUsageLimitError`, with a `retryAfterMs` of `3,685s` to `4,414s` (61 to 74 minutes). Waiting that long did not help: it is not a countdown to recovery.
   - Probes stayed `429` at `+76.4m`, `+4.3h`, `+5.1h` and `+16.8h` after the limit. The last one ran at `00:06Z`, after UTC midnight.
   - The next probe, at `2026-12-23T07:18:23Z` (`+24h 01m` after the limit), succeeded. **No probe ran between `+16.8h` and `+24h 01m`**, so the quota may have come back earlier in that gap.
   - Every call used a fresh, empty `HOME` with no login and the limit still held, so it is enforced on the server. A limit per IP address would explain that. We did not test it from a second address.
4. **The 9 OpenCode free models behave as 2 quota pools (probed while Pool A returned `429`):**
   - **Pool A (blocked together):** `deepseek-v4.1-flash-free`, `hy4-flash-free`, `mimo-v2.6-flash-free`, `muse-ember-1.1-free`, `nemotron-3.5-super-vl-free`.
   - **Pool B (still open):** `flint-v1.1-free`, `iceman-free`, `nemotron-3.5-lightning-free`, `subq-savant-1.4-free`.
   - **One full Pool B review (`opencode/flint-v1.1-free` on `orpc-2570` [S]):** it completed for `$0` while Pool A was blocked, in `6` calls, `166` turns and `5.84M` tokens. It needed `34.4m` for 93 lines at `61.2 tok/s`, hit the `40`-turn cap twice and ended with 6 unverified findings. No judge graded that run. `deepseek-v4.1-flash-free` took `17.8m` on the same PR and stays the default.
5. **Adapter reliability and context headroom:**
   - Each call gets its own `HOME` and `XDG_DATA_HOME`, so calls never share an `opencode.db`: `0` SQLite errors in `32` calls.
   - `0` context compactions across all 11 PRs, up to `orpc-2383` (`717L`, `24` files, `76.3k` average context per turn).

---

## 1. Per-PR Telemetry (Window 1 + Window 2: 11 Completed + 2 Quota-Cut PRs)

### Window 1 (`2026-12-22`, `06:28:32Z` to `07:17:22Z`)

| # | Size | PR | Lines · Files · Lang | Stop | Wall | Calls · Turns | Throughput | Avg Ctx / Turn | API-Equiv $ | Findings |
| ---: | :---: | --- | --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **S** | `orpc-2570` | 93L · 4f · TS | `complete` | 17.8m | 4 · 74 | 109.7 tok/s | 32,957 | $0.1119 | 5 |
| 2 | **M** | `browser-use-6624` | 141L · 3f · Py | `complete` | 7.6m | 3 · 25 | 87.0 tok/s | 26,659 | $0.0397 | 3 |
| 3 | **L** | `cline-15644` | 261L · 11f · TS (M2) | `complete` | 8.6m | 3 · 77 | 128.8 tok/s | 51,663 | $0.1101 | 1 |
| 4 | **S** | `bunkerweb-4162` | 73L · 3f · Py | `complete` | 2.2m | 2 · 23 | 140.5 tok/s | 32,320 | $0.0233 | 1 |
| 5 | **M** | `orpc-2591` | 521L · 9f · TS | `complete` | 8.5m | 1 · 25 | 125.7 tok/s | 61,889 | $0.0587 | 2 |
| 6 | **L** | `fiber-4973` | 633L · 8f · Go (M2) | **`quota`** | 3.6m | 2 · 24 | 178.0 tok/s | 54,138 | $0.0443 | 0 |

### Window 2 (`2026-12-23`, `07:18:37Z` to `08:16:17Z`, right after the quota came back)

| # | Size | PR | Lines · Files · Lang | Stop | Wall | Calls · Turns | Throughput | Avg Ctx / Turn | API-Equiv $ | Findings |
| ---: | :---: | --- | --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | **L** | `fiber-4973` | 633L · 8f · Go (M2) | `complete` | 15.7m | 6 · 46 | 105.1 tok/s | 36,280 | $0.1002 | 1 |
| 7 | **S** | `fiber-4876` | 79L · 2f · Go | `complete` | 1.5m | 2 · 13 | 117.7 tok/s | 23,025 | $0.0150 | 1 |
| 8 | **M** | `fiber-5004` | 374L · 7f · Go | `complete` | 2.7m | 2 · 13 | 96.5 tok/s | 22,541 | $0.0217 | 0 |
| 9 | **L** | `orpc-2383` | 717L · 24f · TS (M2) | `complete` | 20.1m | 3 · 68 | 125.0 tok/s | 76,308 | $0.1843 | 3 |
| 10 | **S** | `ast-grep-3172` | 129L · 2f · Rust | `complete` | 1.6m | 1 · 7 | 108.9 tok/s | 20,418 | $0.0091 | 0 |
| 11 | **M** | `biome-13614` | 501L · 13f · Rust | `complete` | 11.9m | 1 · 38 | 99.5 tok/s | 70,370 | $0.1106 | 0 |
| 12 | **L** | `agent-orchestrator-9954` | 629L · 10f · Go | **`quota`** | 4.2m | 2 · 29 | 100.4 tok/s | 91,794 | $0.0584 | 0 |

---

## 2. Cross-Family Dual Judge (`claude-sonnet-5-5` high + `gemini-4-neon` high)

A judge can favour its own model family, and some arms here are Claude models. So a second judge from another family graded every finding again. Both judges read the same blinded packets with the same rubric (`seed=2026-12-23-opencode-free-11prs`). Judge spend, API-equivalent: `$1.51` for Sonnet and `$7.07` for Gemini.

| Agreement over 11 PRs and 82 paired findings | Agreed | Rate |
| --- | ---: | ---: |
| Real versus noise | 75 / 82 | **91%** (0.9146) |
| High versus not High | 69 / 82 | **84%** (0.8415) |
| Exact verdict | 57 / 82 | **70%** (0.6951) |

**How to read the tables:** High is critical plus important. FP is a false positive. Unv. is a finding the judge could not verify. "High for both" counts only findings that both judges call High.

### Mode 1: Representative (8 PRs: 4 S + 4 M)

| Arm | Model and billing | Findings | Sonnet: High / Minor / FP / Style / Unv. | Gemini: High / Minor / FP / Style / Unv. | High for both |
| --- | --- | ---: | :---: | :---: | ---: |
| **`wachiman-opencode-free`** | `deepseek-v4.1-flash-free` `low` (`$0`, zero login) | 12 | **1** / 9 / 1 / 0 / 1 | **2** / 8 / 2 / 0 / 0 | 1 |
| `wachiman-opencode-go` | `deepseek-v4.1-flash` `low` (OpenCode Go) | 4 | **1** / 3 / 0 / 0 / 0 | **2** / 2 / 0 / 0 / 0 | 1 |
| `wachiman-v2-local` | `claude-sonnet-5-5` `high` + LSP (Claude Max) | 9 | **1** / 5 / 1 / 1 / 1 | **1** / 5 / 3 / 0 / 0 | 1 |
| `wachiman-beta4-opus` | `claude-opus-5-5` `high` (API key) | 10 | **2** / 6 / 0 / 1 / 1 | **3** / 6 / 1 / 0 / 0 | 2 |
| `pullfrog-byok` | `claude-opus-5-5` `high` (API key) | 11 | **2** / 7 / 0 / 1 / 1 | **3** / 7 / 1 / 0 / 0 | 2 |
| `coderabbit` (7 PRs) | live bot, model undisclosed | 3 | **1** / 2 / 0 / 0 / 0 | **2** / 1 / 0 / 0 / 0 | 1 |
| `pullfrog` (3 PRs) | live bot, `deepseek-v4.1-flash-1017` | 2 | **0** / 2 / 0 / 0 / 0 | **1** / 1 / 0 / 0 / 0 | 0 |
| `cubic` (1 PR) | live bot, model undisclosed | 2 | **1** / 1 / 0 / 0 / 0 | **1** / 1 / 0 / 0 / 0 | 1 |

Distinct High bugs found by any arm: `2` for Sonnet, `3` for Gemini.

### Mode 2: Target Escaped Bugs (3 Large PRs: `cline-15644`, `fiber-4973`, `orpc-2383`)

| Arm | Model and billing | Findings | Sonnet: High / Minor / FP / Style / Unv. | Gemini: High / Minor / FP / Style / Unv. | High for both |
| --- | --- | ---: | :---: | :---: | ---: |
| **`wachiman-opencode-free`** | `deepseek-v4.1-flash-free` `low` (`$0`, zero login) | 5 | **1** / 4 / 0 / 0 / 0 | **2** / 2 / 0 / 1 / 0 | 1 |
| `wachiman-opencode-go` | `deepseek-v4.1-flash` `low` (OpenCode Go) | 5 | **1** / 4 / 0 / 0 / 0 | **2** / 3 / 0 / 0 / 0 | 1 |
| `wachiman-v2-local` | `claude-sonnet-5-5` `high` + LSP (Claude Max) | 4 | **2** / 2 / 0 / 0 / 0 | **1** / 2 / 0 / 1 / 0 | 1 |
| `wachiman-beta4-opus` | `claude-opus-5-5` `high` (API key) | 5 | **2** / 3 / 0 / 0 / 0 | **3** / 2 / 0 / 0 / 0 | 2 |
| `pullfrog-byok` | `claude-opus-5-5` `high` (API key) | 4 | **2** / 2 / 0 / 0 / 0 | **2** / 1 / 1 / 0 / 0 | 1 |
| `coderabbit` (1 PR) | live bot, model undisclosed | 3 | **0** / 2 / 0 / 1 / 0 | **1** / 2 / 0 / 0 / 0 | 0 |
| `pullfrog` (1 PR) | live bot, `deepseek-v4.1-flash-1017` | 1 | **0** / 1 / 0 / 0 / 0 | **0** / 1 / 0 / 0 / 0 | 0 |
| `greptile` (1 PR) | live bot, model undisclosed | 2 | **0** / 2 / 0 / 0 / 0 | **0** / 1 / 1 / 0 / 0 | 0 |

Distinct High bugs found by any arm: `3` for Sonnet, `4` for Gemini.

The live bots reviewed only some of these PRs, so compare a bot with another arm only on the PRs they share. The per-PR verdicts are in [`results.json`](./results.json).

### Where the judges disagree

**Four defects are High for one judge and Minor for the other. They explain every difference in the High columns.**

| PR | Defect | Sonnet | Gemini | Arms that reported it |
| --- | --- | :---: | :---: | --- |
| `orpc-2570` `c01` | `handler.ts:257-264` swallows the error when a response cannot be encoded | Minor | **High** | free, Go, Opus CI, Pullfrog BYOK, Pullfrog, CodeRabbit |
| `fiber-4973` `c02` | A `Shutdown` that lands after a second `Listen` binds, but before `startRun`, misses that listener | Minor | **High** | free, Go, CodeRabbit |
| `fiber-4973` `c01` | A late or duplicate `Shutdown` leaves `shutdownPending` set, so the next `Listen` returns `nil` without serving | **High** | Minor | Sonnet Local, Pullfrog BYOK |
| `orpc-2383` `c02` | `mergeRouterMiddlewares` deduplicates all or nothing, so a middleware such as auth can run twice | Minor | **High** | Opus CI, Pullfrog BYOK |

The last two do not favour the free arm: it reported neither.

**False positives.** Both free-arm false positives are on `orpc-2570`, and both misread how valibot reports issues. `G-f05` is a false positive for both judges. `G-f04` is unverifiable for Sonnet and a false positive for Gemini. That is why the free arm has 1 for Sonnet and 2 for Gemini. Gemini is also stricter with other arms: it gives Sonnet Local 3, against 1 from Sonnet.

### Known artifacts of our test setup

- **`bunkerweb-4162`:** our snapshot export changed `src/deps/src/luajit/.relver`, a file the real pull request does not touch. The free arm, Sonnet Local, Opus CI and Pullfrog BYOK each reported it, and both judges graded it as a real Minor. The tables keep the judged counts. **Subtract 1 Minor from each of those four arms in Mode 1.** The live bots reviewed the real pull request, so their counts do not change.
- **`orpc-2591`:** one Sonnet Local finding complains about the placeholder title and body in our fixture. Sonnet graded it as style and Gemini as a false positive. It says nothing about the pull request.

---

## 3. Complete Quota & Recovery Timeline

| Timestamp (UTC) | Elapsed from W1 Start / Hit | Event | Detail |
| --- | --- | --- | --- |
| `2026-12-22T06:28:32Z` | `0m` / n/a | `window1_start` | Started `#1 [S] orpc-2570` (`opencode/deepseek-v4.1-flash-free#low`) |
| `2026-12-22T07:17:22Z` | `+48.8m` / `0m` | `window1_quota_hit` | Exhausted on `#6 [L] fiber-4973` turn 23 after **5 PRs / 248 turns / 11.01M tok / `$0.388`** (`429 provider.free-limit`, `retryAfterMs: 3856000`) |
| `2026-12-22T07:18:10Z` | `+49.6m` / `+0.8m` | `pool_probe_1` | `deepseek`, `hy4`, `mimo` all `429`; `flint-v1.1-free` succeeded (`cost: 0`) |
| `2026-12-22T08:33:47Z` | `+125.2m` / `+76.4m` | `recovery_probe_1` | Still `429` (`retryAfterMs: 3689000`), so it is not a 1h reset |
| `2026-12-22T08:34:14Z` | `+125.7m` / `+76.9m` | `pool_probe_2` | Mapped remaining 5 free models into Pool A (`429`) vs Pool B (`OK`) |
| `2026-12-22T11:34:56Z` | `+306.4m` / `+257.6m` | `recovery_probe_2` | Still `429` (`retryAfterMs: 3739000`), so it is not 5h from the start |
| `2026-12-22T11:35:09Z` | `+306.6m` / `+257.8m` | `pool_b_flint_review` | Full S PR review (`orpc-2570`) on `opencode/flint-v1.1-free` succeeded (`34.4m`, `6` calls, `166` turns, `61.2 tok/s`) |
| `2026-12-22T12:25:24Z` | `+356.9m` / `+308.0m` | `recovery_probe_3` | Still `429` (`retryAfterMs: 4042000`), so it is not 5h from the limit |
| `2026-12-23T00:06:46Z` | `+1058.2m` / `+1009.4m` | `recovery_probe_4` | Still `429` (`retryAfterMs: 3762000`), so it is not a reset at `00:00 UTC` |
| **`2026-12-23T07:18:23Z`** | **`+24h 50m` / `+24h 01m`** | **`quota_recovered`** | **Pool A answered again (`OK`, `cost: 0`). This fits a rolling 24h window; no probe ran after `+16.8h`** |
| `2026-12-23T07:18:37Z` | n/a | `window2_start` | Started Window 2 from `#6 [L] fiber-4973` |
| `2026-12-23T08:16:17Z` | `+57.6m` (W2) | `window2_quota_hit` | Exhausted on `#12 [L] agent-orchestrator-9954` turn 29 after **6 PRs / 214 turns / 13.31M tok / `$0.499`** (`429 provider.free-limit`, `retryAfterMs: 4067000`) |
