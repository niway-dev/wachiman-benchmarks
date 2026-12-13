# Bring Your Own Prompt (`2026-12-12`): Your prompt alone vs Your prompt + Wachiman engine vs Wachiman built-in prompt vs Both prompts in parallel (21 Frozen OSS PRs)

- **Question:** With Wachiman v2 (`main` at `f96568d1` / `v2.0.0-beta.4` RC: Context Graph + Hunk Ledger + Adaptive Squad + Sonnet 5.5 Verifier), does **bringing your own prompt into Wachiman's engine** (`--prompt dev.md --prompt-runs instead`) beat running that **same prompt alone** in isolated Claude Code, and how do both compare against **Wachiman's built-in prompt** and **both prompts in parallel** (`--prompt-runs beside`)?

## The four arms (names used everywhere below)

| Arm (report name) | How it runs | Passes | Mean `$/PR` |
| --- | --- | ---: | ---: |
| **Your prompt alone** | `claude -p` with `dev.md`, isolated | 1 | **`$0.08`** |
| **Your prompt + Wachiman engine** | `--prompt dev.md --prompt-runs instead` | 1 | **`$0.33`** |
| **Wachiman built-in prompt** | no `--prompt` (Patrol v2 defaults) | 1 | **`$0.34`** |
| **Both prompts in parallel** | `--prompt dev.md --prompt-runs beside` | 2 | **`$0.47`** |

`instead` replaces Wachiman's built-in task prompt with yours (one pass). `beside` runs Wachiman's built-in prompt **and** yours as two parallel passes and merges the findings. They are different arms with different costs; never read one as the other. The harness identifiers (`prompt-only`, `wachiman-instead`, `wachiman-solo`, `wachiman-beside`) appear only in the raw data and `results-byop-2026-12-12.json`.
- **Sample:** All **21 frozen OSS PRs** from [`manifest-mode2-2026-12-12.tsv`](manifest-mode2-2026-12-12.tsv) across TypeScript, Python, Go, and Rust (`1` run per PR per arm; zero-leak 2-commit `git archive` fixtures; zero repo memory).
  - **Mode 1 (`representative`, `n = 12`):** consecutive eligible PRs (unbiased signal vs noise & routine-PR recall).
  - **Mode 2a (`target / escaped`, `n = 5`):** confirmed post-merge fix/revert bugs (zero bot bias).
  - **Mode 2b (`target / rival-challenge`, `n = 4`):** diagnostic P0/P1 stress tests.
- **Custom prompt:** [`../2026-12-custom-prompts/prompts/dev.md`](../2026-12-custom-prompts/prompts/dev.md) — frozen on 2026-12-06, prior to mining any of these 21 PRs (100% held-out).
- **Model & isolation:** `claude-sonnet-5-5` (`effort=high`) across all 4 arms; **Your prompt alone** ran isolated (`--restricted --strict-mcp-config --disable-slash-commands --no-session-persistence`, read-only tools + `git diff/log/show`, structured JSON schema).
- **Engine fix discovered & applied for _Your prompt + Wachiman engine_ (harness-run code is `f96568d1` plus the one-line patch in [`niway-dev/wachiman#476`](https://github.com/niway-dev/wachiman/pull/476)):** On unmodified `f96568d1`, `src/engine.ts:7116` (`ctx.patrolV2 && !instead ? enumerateHunks(files) : []`) enumerated no hunks for `runs: instead`, so no hunk ledger was produced, while the output schema (`src/engine.ts:7583` and `:7585`) still required `hunk_ledger` whenever the ledger was on. Per the run logs, this surfaced as `0/N hunks covered` and a wasted retry on every PR. Removing `&& !instead` restored the intended v2 contract (the same expression without the guard at `src/engine.ts:7158`, and `src/patrol-v2.test.ts:366`).
- **Dual-family blind judging (all 21 PRs, 119 paired findings, seed `2026-12-12-byop`):**
  - Primary judge: `claude-sonnet-5-5 (high)` (`$2.83`)
  - Cross-family judge: `gpt-6.2-sol (high)` (`codex exec --sandbox read-only`, all 21 PRs, 0 skipped)
  - Cross-judge agreement: **87.4% Real-vs-Noise**, **75.6% High-binary**, **62.2% exact 6-way**.
- **Raw runs:** kept local, outside git; only compact aggregates ship in `results-byop-2026-12-12.json`.

---

## Executive Verdict

1. **Block A — same prompt, with and without Wachiman's engine (Your prompt alone vs Your prompt + Wachiman engine).** Wrapping the exact same `dev.md` in Wachiman v2 more than **doubled real defect recall** on **both judges** for about **`$0.25` more per PR** (`$0.33` vs `$0.08`):
   - **Sonnet 5.5:** `32` vs `14` distinct real clusters (**`12 shared / +20 / -2`**, **+129%**), `97%` vs `88%` real signal, `0` FP vs `1` FP. High clusters are identical (`7` vs `7`).
   - **GPT-6.2-sol:** `31` vs `14` distinct real clusters (**`12 shared / +19 / -2`**, **+121%**) and `16` vs `10` High clusters (`10 shared / +6 / -0`). Read the High gap with the calibration caveat in section 5: five of the six extra GPT Highs came from findings Wachiman itself labelled `consider`.
   - In Mode 1 (`n = 12`): `20` vs `5` real clusters (`+15 / -0`) on both judges.
   - The advantage survives removing the one PR with a base-drift problem (`browser-use#6623`, section 5.1): `27` vs `12` real clusters on Sonnet.
2. **Block B — built-in prompt vs both prompts in parallel, Mode 2b (`rival-challenge`, `n = 4`).** Wachiman built-in prompt (`$0.55/PR` in this mode) found `2/2` High and `5/4` real clusters (Sonnet/GPT) with `0/0` FP; **Both prompts in parallel** (`$0.72/PR`) topped the mode with **`3/4` High** and `8/7` real clusters, also `0/0` FP. Mode 2b is a small diagnostic set (`n = 4`); across all 21 PRs the picture is flatter: Sonnet High is level (`7` vs `7`), GPT High is `11` vs `10`, and GPT FP is `2` vs `0`. The extra pass costs **`+$0.13/PR`** (`$0.47` vs `$0.34`); the harness did not measure prompt-cache hits, so the reason it is that cheap is not established. The `15` findings only the second prompt raised were `100%` real under Sonnet (`3` High, `12` minor, `0` FP) and `92%` of verifiable ones under GPT (`6` High, `6` minor, `1` FP, `2` unverifiable).
3. **Your prompt + Wachiman engine out-recalled the Wachiman built-in prompt at the same price** (`$0.33` vs `$0.34`): `32` vs `22` real clusters on Sonnet and `31` vs `23` on GPT. The built-in prompt was cleaner only on the GPT judge (`0` FP and `100%` real vs `1` FP and `94%`); on Sonnet both arms have `0` FP (`97%` vs `89%` real). Caveat: this arm still inherits most of Wachiman's engine framing (section 5.3), so the result says the engine plus a concise 22-line checklist beats the engine plus the longer built-in task block; it does not say Wachiman's engine is unnecessary. A controlled Patrol v2 A/B is tracked in [`niway-dev/wachiman-benchmarks#87`](https://github.com/niway-dev/wachiman-benchmarks/issues/87).

---

## 1. Overall 21-PR Comparison & Economics

Every arm below is named as in "The four arms"; `$/PR` is the mean over all 21 PRs. The *Wachiman built-in prompt* runs were reused from an earlier same-day run (section 5.4), so its cost, time and turns come from a separate run.

| Arm | What it runs | Passes | Total USD | **Mean $/PR** | Mean turns / time | Verifier drops | **Sonnet 5.5:** Real clusters (High) · Real % · FP | **GPT-6.2-sol:** Real clusters (High) · Real % · FP |
| --- | --- | ---: | ---: | ---: | --- | ---: | --- | --- |
| **Your prompt alone** | Isolated `claude -p` (`dev.md`) | 1 | `$1.76` | **`$0.08`** | `8.8 · 25s` | `0` | `14` (`7` High) · `88%` · `1 FP` | `14` (`10` High) · `94%` · `1 FP` |
| **Your prompt + Wachiman engine** | `--prompt dev.md --prompt-runs instead` *(+ledger fix)* | 1 | `$6.84` | **`$0.33`** | `19.2 · 90s` | `2` | **`32`** (`7` High) · **`97%`** · **`0 FP`** | **`31`** (**`16` High**) · `94%` · `1 FP` |
| **Wachiman built-in prompt** | Wachiman v2 `f96568d1` defaults (no `--prompt`) | 1 | `$7.14` | **`$0.34`** | `19.5 · 92s` | `4` | `22` (`7` High) · `89%` · **`0 FP`** | `23` (`10` High) · **`100%`** · **`0 FP`** |
| **Both prompts in parallel** | `--prompt dev.md --prompt-runs beside` | 2 | `$9.97` | **`$0.47`** | `27.8 · 90s` | `4` | `28` (`7` High) · `95%` · **`0 FP`** | `25` (`11` High) · `92%` · `2 FP` |

### Block A — apples-to-apples: the same `dev.md`, with and without Wachiman's engine

| Matchup | **Your prompt alone** `$0.08/PR` | **Your prompt + Wachiman engine** `$0.33/PR` | Sonnet 5.5 High (shared / +A / -B) | Sonnet 5.5 All Real | GPT-6.2-sol High (shared / +A / -B) | GPT-6.2-sol All Real |
| --- | --- | --- | --- | --- | --- | --- |
| **Your prompt + Wachiman engine** (A) vs **Your prompt alone** (B) | `14` real (Sonnet) / `14` (GPT) | `32` real (Sonnet) / `31` (GPT) | `7 / +0 / -0` | **`12 / +20 / -2`** | **`10 / +6 / -0`** | **`12 / +19 / -2`** |

### Block B — built-in prompt vs both prompts in parallel (Mode 2b `rival-challenge`, `n = 4`)

| Arm | `$/PR` (Mode 2b) | Passes | **Sonnet 5.5:** High / Real clusters / FP | **GPT-6.2-sol:** High / Real clusters / FP |
| --- | ---: | ---: | --- | --- |
| **Wachiman built-in prompt** | `$0.55` | 1 | `2` High / `5` real / `0 FP` | `2` High / `4` real / `0 FP` |
| **Both prompts in parallel** | `$0.72` | 2 | **`3`** High / **`8`** real / `0 FP` | **`4`** High / **`7`** real / `0 FP` |

Block A answers "does the engine help my own prompt?" (`instead`). Block B answers "does adding my prompt on top of Wachiman's own help?" (`beside`). The two blocks never share a row because they answer different questions at different prices.

### Other pairwise head-to-heads (all 21 PRs, distinct clusters)

| Matchup | Sonnet 5.5 High (shared / +A / -B) | Sonnet 5.5 All Real | GPT-6.2-sol High (shared / +A / -B) | GPT-6.2-sol All Real |
| --- | --- | --- | --- | --- |
| **Wachiman built-in prompt** vs **Your prompt alone** | `7 / +0 / -0` | `9 / +13 / -5` | `7 / +3 / -3` | `9 / +14 / -5` |
| **Both prompts in parallel** vs **Your prompt alone** | `6 / +1 / -1` | `10 / +18 / -4` | `7 / +4 / -3` | `10 / +15 / -4` |
| **Your prompt + Wachiman engine** vs **Wachiman built-in prompt** | `7 / +0 / -0` | `16 / +16 / -6` | `10 / +6 / -0` | `17 / +14 / -6` |
| **Both prompts in parallel** vs **Wachiman built-in prompt** | `6 / +1 / -1` | `18 / +10 / -4` | `7 / +4 / -3` | `18 / +7 / -5` |

---

## 2. Mode-Separated Results (Never Blended)

### Mode 1: Representative Consecutive PRs (`n = 12`)

In the *Both prompts in parallel* rows, `c` counts clusters and `f` counts raw findings (`1c (2f)` = one cluster made of two findings).

| Arm | Mean $/PR | **Sonnet 5.5:** High / Minor / Nit / FP (Real clusters) | **GPT-6.2-sol:** High / Minor / Nit / FP (Real clusters) |
| --- | ---: | --- | --- |
| Your prompt alone | `$0.08` | `1` / `4` / `0` / `1 FP` (**`5`** real, `83%`) | `4` / `1` / `0` / `1 FP` (**`5`** real, `83%`) |
| **Your prompt + Wachiman engine** | `$0.34` | `1` / `19` / `1` / **`0 FP`** (**`20`** real, **`95%`**) | **`8`** / `12` / `0` / `1 FP` (**`20`** real, `95%`) |
| Wachiman built-in prompt | `$0.30` | `1` / `11` / `3` / **`0 FP`** (`11` real, `80%`) | `4` / `11` / `0` / **`0 FP`** (`14` real, **`100%`**) |
| Both prompts in parallel | `$0.44` | `1c` (`2f`) / `16` / `2` / **`0 FP`** (`12` real, `90%`) | `3c` (`5f`) / `13` / `1` / `1 FP` (`12` real, `90%`) |

### Mode 2a: Target — Post-Merge Escaped Bugs (`n = 5`, zero bot bias)

| Arm | Mean $/PR | **Sonnet 5.5:** High clusters / Real clusters / FP | **GPT-6.2-sol:** High clusters / Real clusters / FP |
| --- | ---: | --- | --- |
| Your prompt alone | `$0.07` | `4` High / `5` real / `0 FP` (`100%`) | `4` High / `4` real / `0 FP` (`100%`) |
| **Your prompt + Wachiman engine** | `$0.21` | **`4`** High / **`7`** real / **`0 FP`** (`100%`) | **`5`** High / **`6`** real / **`0 FP`** (`86%`) |
| Wachiman built-in prompt | `$0.27` | `4` High / `6` real / `0 FP` (`100%`) | `4` High / `5` real / `0 FP` (`100%`) |
| Both prompts in parallel | `$0.37` | `3` High / **`8`** real / `0 FP` (`100%`) | `4` High / **`6`** real / `1 FP` (`90%`) |

### Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests (`n = 4`, diagnostic)

| Arm | Mean $/PR | **Sonnet 5.5:** High clusters / Real clusters / FP | **GPT-6.2-sol:** High clusters / Real clusters / FP |
| --- | ---: | --- | --- |
| Your prompt alone | `$0.12` | `2` High / `4` real / `0 FP` (`80%`) | `2` High / `5` real / `0 FP` (`100%`) |
| Your prompt + Wachiman engine | `$0.42` | `2` High / `5` real / `0 FP` (`100%`) | `3` High / `5` real / `0 FP` (`100%`) |
| Wachiman built-in prompt | `$0.55` | `2` High / `5` real / `0 FP` (`100%`) | `2` High / `4` real / `0 FP` (`100%`) |
| **Both prompts in parallel** | `$0.72` | **`3`** High / **`8`** real / **`0 FP`** (`100%`) | **`4`** High / **`7`** real / **`0 FP`** (`100%`) |

---

## 3. Source Attribution Inside *Both prompts in parallel*

Breaking down all `43` raw findings by engine-stamped `sources`:

| Source | Raw findings | **Sonnet 5.5:** High / Minor / Nit / FP / Unv | **GPT-6.2-sol:** High / Minor / Nit / FP / Unv |
| --- | ---: | --- | --- |
| `patrol-v2` only (Wachiman built-in prompt) | `22` | `4` / `14` / `2` / `0` / `2` (`90%` real) | `8` / `10` / `1` / `1` / `2` (`90%` real) |
| **`prompt` only (added by your prompt)** | **`15`** | **`3` / `12` / `0` / `0` / `0` (`100%` real)** | **`6` / `6` / `0` / `1` / `2` (`92%` of verif.)** |
| `both` (`patrol-v2` + `prompt`) | `5` | `3` / `2` / `0` / `0` / `0` (`100%` real) | `2` / `3` / `0` / `0` / `0` (`100%` real) |
| `squad` only | `1` | `0` / `1` / `0` / `0` / `0` | `0` / `0` / `0` / `0` / `1` |

---

## 4. Concrete Actionable Follow-Ups

1. **Ship the 1-line `instead` Hunk Ledger fix in `niway-dev/wachiman` before `v2.0.0-beta.4`** ([`niway-dev/wachiman#476`](https://github.com/niway-dev/wachiman/pull/476)): remove `&& !instead` in the ledger enumeration (`src/engine.ts:7116` at `f96568d1`) (and update `src/lean-prompt-v2.fake.test.ts:375` + `docs/features/own-prompt.md`). Without it, every `runs: instead` user in v2 hits `0/N hunks covered` and pays a mandatory wasted retry on every PR.
2. **Investigate why `dev.md` (22 lines) beat native Patrol v2's task prompt inside the same v2 harness** with a controlled A/B of Patrol v2's `reviewTaskV2` opening against `dev.md`-style defect triggers, preserving Patrol's `0 FP` precision: [`niway-dev/wachiman-benchmarks#87`](https://github.com/niway-dev/wachiman-benchmarks/issues/87).
3. **Tighten cross-source deduplication in `runs: beside`:** several findings reported by both `patrol-v2` and `prompt` at the exact same `path:line` survived as separate findings (`43` raw findings -> `28` distinct clusters). `ownCall` also does not run a hunk ledger, which limits the Mode 1 lift of *Both prompts in parallel*.

---

## 5. Forensic Audit & Disclosures

A forensic audit by `gpt-6.2-sol` followed the judging. Note that `gpt-6.2-sol` is also the cross-family judge, so this audit is independent of the Sonnet judge and of the harness, not of the GPT scores it qualifies. Its findings, which qualify the headline numbers above, are:

### 5.1 `browser-use#6623` base drift and the sensitivity check

`manifest-mode2-2026-12-12.tsv` recorded `base_sha = 14ea9cad` for `browser-use#6623`, but the true merge-base is `f109c384`. The recorded base pulled two extra files outside the original PR into the reviewed diff, so every arm reviewed a slightly larger change than the PR itself. The drift hit every arm, though not equally (on this PR *Your prompt + Wachiman engine* produced `5` findings vs `2` for the built-in prompt). We re-ran the aggregates **excluding `browser-use#6623` entirely** to check that no conclusion depends on it:

| Excluding `browser-use#6623` (`n = 20`) | Sonnet 5.5 real clusters | Sonnet 5.5 High | GPT-6.2-sol real clusters | GPT-6.2-sol High |
| --- | ---: | ---: | ---: | ---: |
| **Your prompt + Wachiman engine** (`$0.33/PR`) | `27` | `6` | `26` | `13` |
| **Wachiman built-in prompt** (`$0.34/PR`) | `20` | `6` | `21` | `8` |
| **Your prompt alone** (`$0.08/PR`) | `12` | `6` | not derived from the shipped JSON | `8` |

The lead shrinks (Sonnet net lead over the built-in prompt goes from `+10` to `+7` clusters; GPT High `+6` becomes `+5`) but *Your prompt + Wachiman engine* keeps its lead over the *Wachiman built-in prompt* (`27` vs `20` on Sonnet, `26` vs `21` on GPT) and stays more than `2x` *Your prompt alone* on Sonnet (`27` vs `12`, derived from the per-PR ledger in `results-byop-2026-12-12.json`). The Sonnet High count is level (`6` vs `6`); the GPT High lead remains (`13` vs `8`). The ranking does not change.

### 5.2 Severity calibration: Sonnet `7/7` High vs GPT `16/10` High

The two judges disagree on how many High clusters *Your prompt + Wachiman engine* found against the *Wachiman built-in prompt*:

- **Sonnet 5.5 scored both arms identically: `7` vs `7` High, the exact same 7 bugs.**
- **`gpt-6.2-sol` scored `16` vs `10` High.** Of the `6` extra High clusters it awarded to *Your prompt + Wachiman engine*, **`5` were findings Wachiman itself had emitted as `consider`** (including a non-compiling docs example in `orpc#2591`) and **`1` was a `fix`** (`browser-use#6624`, secret redaction).
- Across **all** findings only *Your prompt + Wachiman engine* raised (exclusives over the *Wachiman built-in prompt*), `15` of `16` (Sonnet) and `13` of `14` (GPT) were `consider`, and `0` were `blocker`.
- The *Wachiman built-in prompt* stayed at `0` FP on both judges.

Reading: the extra recall is real, but most of it is lower-severity advice. Treat the GPT High gap (`+6`) as a judge-calibration difference, not as six extra release-blocking bugs; the Sonnet result (`+0` High) is the conservative reading.

### 5.3 What *Your prompt + Wachiman engine* (`instead`) still inherits from Wachiman

`--prompt-runs instead` replaces **only** the task text (`reviewTaskV2`) with `dev.md`, and omits `siblingConventions` and `rewrittenAssertions`. It still receives the rest of Wachiman's engine framing: `RULES_V2`, `RISK_PARAGRAPH_V2`, `FLOW_QUESTIONS_V2`, the Context Graph, the Hunk Ledger, the Adaptive Squad and the Sonnet Verifier. The comparison "Your prompt + Wachiman engine vs Wachiman built-in prompt" therefore isolates the **task prompt**, not the whole engine; "Your prompt + Wachiman engine vs Your prompt alone" is the one that measures the engine.

### 5.4 Minor execution differences

- The initial batch cost reserve differed between the runs (`$1.50` vs `$0.90`). A reserve only caps spend; it does not change prompts or output.
- The *Wachiman built-in prompt* runs were **reused from an earlier run the same day** (`oss-bench-beta4-2026-12-12`), not re-run inside this experiment, and were re-judged blind alongside the other three arms.

---

## 6. Limits & Disclosures

- `1` run per PR per arm (`n = 21` independent PRs); individual-PR flips reflect single-run variance, so conclusions rest on aggregate and paired comparisons across Mode 1 (`n = 12`) and Mode 2 (`n = 9`). Mode 2b (`n = 4`) is diagnostic only.
- Items 5.1 to 5.4 above are the audit's disclosures; none changes the ranking of the four arms, but 5.2 lowers the weight of the GPT High-severity gap.
- Total new experiment spend: `$1.76` (Your prompt alone) + `$6.84` (Your prompt + Wachiman engine) + `$9.97` (Both prompts in parallel) + `$2.83` (Sonnet 5.5 primary judge) = **`$21.40`** (plus `gpt-6.2-sol` cross-judge via Codex CLI).
