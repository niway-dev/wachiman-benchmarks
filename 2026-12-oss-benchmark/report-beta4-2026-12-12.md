# Combined Validation (`2026-12-12`): Wachiman `main` (`f96568d1` / `v2.0.0-beta.4` RC) vs `v2.0.0-beta.3` vs CodeRabbit, Greptile, Cubic & Pullfrog

- **Candidate under test (`wachiman-main`):** `niway-dev/wachiman` `main` at **`f96568d1`** — combines **Wave 1 (`#469`) + WS1 (`#471`, redaction/regex) + WS2 (`#472`, log-error-return-success) + WS3 (`#470`, Sonnet 5.5 verifier default + calibrated `style-nit` filter)** + Apache-2.0 (`#475`).
- **Out-of-the-box test (no flags):** Run across all **21 frozen PRs** from [`manifest-mode2-2026-12-12.tsv`](manifest-mode2-2026-12-12.tsv) **without passing `--verifier-model`**, directly testing the real user default (`claude-sonnet-5-5` at `medium` effort + risk gate).
- **Baseline arm (`wachiman-beta3`):** `v2.0.0-beta.3` (`a223945a`, Sonnet 5.5 + explicit `--verifier-model claude-sonnet-5-5`), evaluated inside the exact same strictly blinded packets (`seed = 2026-12-12`).
- **Dual-family blind judging:**
  - **Primary judge:** `claude-sonnet-5-5 (high)` on all 21 PRs (`$2.84`).
  - **Cross-family second judge:** `gpt-6.2-sol (high)` (`codex exec --sandbox read-only`) on all 18 non-trivial PRs (92 paired findings; **89.1% Real-vs-Noise agreement**, **73.9% High-binary agreement**).
- **Frozen artifacts:** [`manifest-mode2-2026-12-12.tsv`](manifest-mode2-2026-12-12.tsv) · [`results-beta4-2026-12-12.json`](results-beta4-2026-12-12.json)
- **Raw runs (local only, outside git):** `~/Documents/Workspace/Personal/wachiman-data/oss-bench-beta4-2026-12-12/`

> **Release verdict for `v2.0.0-beta.4` (`niway-dev/wachiman#459`):** **GO.** Across all 21 PRs, `main` (`f96568d1`) achieved **`0` false positives on BOTH judges** (`100%` real signal across 27 findings under `gpt-6.2-sol`, `92%` real under `claude-sonnet-5-5`), cut total review cost by **-13%** (`$0.34/PR` vs `$0.39/PR`, Squad **-45%**), activated WS3's verifier filtering (**4/4 clean non-defect drops, 0 real defects dropped**), and outperformed `v2.0.0-beta.3` on Mode 2a `escaped` bugs (**+50% High clusters under GPT at -35% cost**).

---

## 1. Overall 21-PR Economics & Out-of-the-Box Verifier Calibration

| Metric (All 21 Frozen PRs) | `v2.0.0-beta.3` (`a223945a`) | **`main` (`f96568d1` / `beta.4` RC)** | Delta |
| --- | ---: | ---: | ---: |
| **Total spend (21 PRs)** | `$8.20` | **`$7.14`** | **-13%** |
| **Mean cost / PR** | `$0.39` (`P $0.24 / S $0.11 / V $0.04`) | **`$0.34`** (`P $0.25 / S $0.06 / V $0.03`) | **Squad -45%** |
| **Mean turns / wall time** | `23.0 turns · 99s/PR` | **`19.5 turns · 92s/PR`** | **-15% turns · -7% time** |
| **Default verifier model (0 flags)** | `claude-opus-5-5` *(override needed)* | **`claude-sonnet-5-5` (default)** | **Aligned** |
| **Verifier drops** | `0` | **`4`** *(4/4 non-defect noise, 0 real bugs dropped)* | **WS3 active** |
| **False positives across all 21 PRs (Sonnet / GPT)** | `0` / `1` | **`0` / `0`** | **0.00 FP/PR on both** |

### Audit of all 4 WS3 (`#470`) Verifier Drops
Every single drop removed non-defect `"confirm this rewritten assertion"` noise without touching any real defect:
1. `orpc-1983` (`1` drop): Dropped `"Rewritten assertion: optional path param no longer errors; confirm this is the intended behavior"` — eliminated the exact non-defect confirmation that leaked pre-WS3.
2. `cline-16014` (`2` drops): Dropped `"Skills tool description format changed and its assertion was rewritten; PR does not document it"` while retaining both real `definitions.ts` findings.
3. `fiber-5013` (`1` drop): Dropped `"Expected body of an existing assertion changed to match the new opening comment"` (`"The candidate itself says it is not wrong and only asks the author to confirm"`).

---

## 2. Mode 1: Representative Sample (`n = 12` PRs across TS, Python, Go, Rust)

### Signal vs Noise — Both Judges (Never Blend With Mode 2)

| Tool | PRs | Total | **Sonnet 5.5: High / Minor / Noise (FP)** | **GPT-6.2-sol: High / Minor / Noise (FP)** | Mean $/PR |
| --- | ---: | ---: | --- | --- | ---: |
| **`wachiman-main` (`f96568d1`)** | 12 | 15 | **1** (1c) / 12 / 2 (**0 FP**) — `87%` real | **4** (4c, 3 excl.) / 11 / **0 (0 FP)** — **`100%` real** | **`$0.30`** (`-17%`) |
| `wachiman-beta3` (`a223945a`) | 12 | 14 | **2** (2c) / 10 / 2 (**0 FP**) — `86%` real | **4** (4c, 3 excl.) / 9 / 1 (**0 FP**) — `93%` real | `$0.36` |
| `coderabbit` (OSS) | 7 | 8 | **0** / 5 / 3 (1 FP) — `63%` real | **3** (3c) / 4 / 1 (0 FP) — `88%` real | — |
| `pullfrog` (`deepseek-v4.1-flash-1017`) | 4 | 3 | **0** / 2 / 1 (1 FP) — `67%` real | **0** / 2 / 1 (0 FP) — `67%` real | — |
| `greptile` (OSS) | 2 | 0 | **0** / 0 / 0 (0 FP) | **0** / 0 / 0 (0 FP) | — |
| `cubic` (OSS) | 2 | 6 | **1** (1c) / 3 / 1 (1 FP) *(+1 unv.)* | **5** (5c) / 0 / 1 (1 FP) — `83%` real | — |

### Targeted WS1 / WS2 Verification on Mode 1
- **WS1 (`#471`, redaction/regex) fired live on both `browser-use` PRs:**
  - `browser-use#6624` (`$0.24` vs `$0.43`, **-44% cost**): Caught `service.py:41` dict-key redaction omission (matching Cubic, `real-important` on GPT-6.2-sol) AND dropped `beta.3`'s `__closure__` `style-nit` (`0` noise).
  - `browser-use#6623` (`$0.26` vs `$0.31`): Caught `stats.py:175` `whsec_` URL-encoded `%XX` bypass (`real-important` on GPT-6.2-sol) plus `browser.py:232` multi-zone CDP hostname bug (`real-important` on both judges).
- **WS2 (`#472`, log-error-return-success):** On `bunkerweb#4152`, this single run surfaced the 3 baseline real bugs (`crowdsec.lua:293`, `.relver`, `SETUP_STREAM_ERR`) without surfacing `crowdsec.lua:299` (which WS2's dedicated replay caught — single-run variance at `n = 1`).
- **Rust (`biome#13596`):** `main` caught a real never-settling `import().then(...)` promise empty-content bug (`node.rs:15,54`, 2 findings on same root cause) at `$0.46` where `beta.3` was silent.

---

## 3. Mode 2a: Target — Post-Merge Escaped Bugs (`n = 5`, zero bot bias)

| Tool | PRs | Total | **Sonnet 5.5: High / Minor / Noise (FP)** | **GPT-6.2-sol: High / Minor / Noise (FP)** | Mean $/PR |
| --- | ---: | ---: | --- | --- | ---: |
| **`wachiman-main` (`f96568d1`)** | 5 | 5 | **2** (**2c**) / 3 / **0 (0 FP)** — **`100%` real** | **4** (**3c**, 2 excl.) / 2 / **0 (0 FP)** — **`100%` real** | **`$0.27`** (`-35%`) |
| `wachiman-beta3` (`a223945a`) | 5 | 6 | **2** (2c) / 3 / 1 (0 FP) — `83%` real | **2** (2c) / 3 / 1 (1 FP) — `83%` real | `$0.41` |
| `coderabbit` (OSS) | 1 | 3 | **0** / 2 / 1 (0 FP) | **0** / 3 / 0 (0 FP) | — |
| `pullfrog` (`DeepSeek Flash`) | 1 | 1 | **0** / 0 / 1 (0 FP) | **0** / 0 / 1 (0 FP) | — |
| `greptile` (OSS) | 1 | 2 | **1** (1c) / 0 / 0 *(+1 unv.)* | **1** (1c) / 0 / 1 (**1 FP**) | — |
| `cubic` (OSS) | 1 | 3 | **0** / 3 / 0 (0 FP) | **1** (1c) / 2 / 0 (0 FP) | — |

- **`cline#15644` (escaped bug fixed by `#15748`):** `main` caught **BOTH** High-severity bugs (`B-f01`: exact escaped `/team` & spawn disable bug + `B-f03`: `isHeadless` TTY OAuth skip — both `real-important` on **both** judges, `$0.36`, `0 FP`), beating both `beta.3` (1 High + 1 FP on GPT, `$0.69`) and Greptile (1 High + 1 FP on GPT)!
- **`orpc#1983` (reverted by `#1988`):** Verifier cleanly dropped the non-defect confirmation (`0` noise); cross-file `OpenAPILink` runtime break remains tracked for Wave 2 (`niway-dev/wachiman#473`).

---

## 4. Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests (`n = 4`, diagnostic only)

| Tool | PRs | Total | **Sonnet 5.5: High / Minor / Noise (FP)** | **GPT-6.2-sol: High / Minor / Noise (FP)** | Mean $/PR |
| --- | ---: | ---: | --- | --- | ---: |
| **`wachiman-main` (`f96568d1`)** | 4 | 6 | **2** (2c, 1 excl.) / 4 / **0 (0 FP)** — **`100%` real** | **4** (3c, 2 excl.) / 2 / **0 (0 FP)** — **`100%` real** | `$0.55` |
| `wachiman-beta3` (`a223945a`) | 4 | 6 | **2** (2c, 1 excl.) / 4 / **0 (0 FP)** — **`100%` real** | **3** (3c, 2 excl.) / 3 / **0 (0 FP)** — **`100%` real** | `$0.45` |
| `coderabbit` (OSS) | 1 | 3 | **1** (1c) / 1 / 0 *(+1 unv.)* | **2** (2c) / 1 / 0 (0 FP) | — |
| `greptile` (OSS) | 2 | 7 | **1** (1c) / 6 / 0 (0 FP) | **5** (5c) / 2 / 0 (0 FP) | — |
| `cubic` (OSS) | 1 | 4 | **1** (1c) / 3 / 0 (0 FP) | **3** (3c) / 1 / 0 (0 FP) | — |

- **New win on `infisical#10441` (Greptile's own P1 PR):** `main` **caught Greptile's P1 org-deletion license-binding bug** (`B-f03`: traces `org-service`, `admin-router`, `org-deletion-service` and proves deleting the oldest root org breaks `findOldestRootOrgId` — `real-important` on **both** judges!) **PLUS** the exclusive `token-provider.ts:110-113` stale `pending` promise race that Greptile missed!
- **`browser-use#6477` (Cubic's PR):** `main` again caught the exclusive High tail-output drop race (`cli_mcp.py:676-679`, `real-important` on both judges) that Cubic missed.
- **Honest variance notes (`n = 1` pass):** In this single pass, `main` missed `fiber#5013` `shutdown.go:96` (caught by both `beta.3` and earlier Wave 1; verifier dropped a separate non-defect test-expectation note) and still missed Greptile's 4 `infisical#10501` findings (`CODE_QUALITY.md`, ClickHouse `FINAL`, post-`superRefine` defaults, `VIEW_AUDIT_LOGS` parity — tracked in `niway-dev/wachiman#473`).

---

## 5. Cross-Family Judge Verification & Total Spend

- **Cross-family agreement (`claude-sonnet-5-5` vs `gpt-6.2-sol`, 18 PRs, 92 paired findings):**
  - Real vs Noise: **89.1%**
  - High vs non-High: **73.9%**
  - Exact 6-way verdict: **62.0%**
- **Total spend for this validation run:** `$7.14` (`wachiman-main`, 21 PRs) + `$2.84` (Sonnet 5.5 primary judge, 21 PRs) = **`$9.98`** (reusing `beta.3` runs and rival reviews at `$0`, plus `gpt-6.2-sol` via Codex CLI).
- **Disclosures:** Pullfrog OSS ran on subsidized DeepSeek models (`deepseek-v4.1-flash-1017` / `DeepSeek Flash`); live rival bots ran with repo memory while Wachiman ran cold on isolated 2-commit fixtures.
