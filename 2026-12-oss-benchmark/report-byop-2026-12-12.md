# Bring Your Own Prompt (`2026-12-12`): `prompt-only` vs `wachiman-instead` vs `wachiman-solo` vs `wachiman-beside` (21 Frozen OSS PRs)

- **Question:** With Wachiman v2 (`main` at `f96568d1` / `v2.0.0-beta.4` RC: Context Graph + Hunk Ledger + Adaptive Squad + Sonnet 5.5 Verifier), does **bringing your own prompt into Wachiman** (`--prompt dev.md --prompt-runs instead`) beat running that **same prompt alone** in isolated Claude Code (`prompt-only`), and how do both compare against **Wachiman solo** and **Wachiman + your prompt** (`--prompt-runs beside`)?
- **Sample:** All **21 frozen OSS PRs** from [`manifest-mode2-2026-12-12.tsv`](manifest-mode2-2026-12-12.tsv) across TypeScript, Python, Go, and Rust (`1` run per PR per arm; zero-leak 2-commit `git archive` fixtures; zero repo memory).
  - **Mode 1 (`representative`, `n = 12`):** consecutive eligible PRs (unbiased signal vs noise & routine-PR recall).
  - **Mode 2a (`target / escaped`, `n = 5`):** confirmed post-merge fix/revert bugs (zero bot bias).
  - **Mode 2b (`target / rival-challenge`, `n = 4`):** diagnostic P0/P1 stress tests.
- **Custom prompt:** [`../2026-12-custom-prompts/prompts/dev.md`](../2026-12-custom-prompts/prompts/dev.md) — frozen on 2026-12-06, prior to mining any of these 21 PRs (100% held-out).
- **Model & isolation:** `claude-sonnet-5-5` (`effort=high`) across all 4 arms; `prompt-only` ran isolated (`--restricted --strict-mcp-config --disable-slash-commands --no-session-persistence`, read-only tools + `git diff/log/show`, structured JSON schema).
- **Engine fix discovered & applied for `wachiman-instead`:** On unmodified `f96568d1`, `src/engine.ts:7116` omitted `## Hunk ledger` from the v2 lean prompt for `runs: instead`, while `src/engine.ts:7573` still required `hunk_ledger` in the output schema and checked it, causing `0/N hunks covered` and a mandatory wasted retry on every PR. Removing `&& !instead` on line 7116 restored the intended v2 contract (*"the ledger is engine tooling, not patrol's task"*, matching line 7158 and `src/patrol-v2.test.ts:366`).
- **Dual-family blind judging (all 21 PRs, 119 paired findings, seed `2026-12-12-byop`):**
  - Primary judge: `claude-sonnet-5-5 (high)` (`$2.83`)
  - Cross-family judge: `gpt-6.2-sol (high)` (`codex exec --sandbox read-only`, all 21 PRs, 0 skipped)
  - Cross-judge agreement: **87.4% Real-vs-Noise**, **75.6% High-binary**, **62.2% exact 6-way**.
- **Raw runs (local only, outside git):** `~/Documents/Workspace/Personal/wachiman-data/oss-bench-byop-2026-12-12/`

---

## Executive Verdict

1. **The "Bring Your Own Prompt" premise is decisively validated in v2.** Wrapping the exact same prompt (`dev.md`) inside Wachiman v2 (`wachiman-instead`) more than **doubled real defect recall** over `prompt-only` on **both judges**:
   - **Sonnet 5.5:** `32` vs `14` distinct real clusters (**`12 shared / +20 / -2`**, **+129%**), `97%` vs `88%` real signal, **`0` FP vs `1` FP**.
   - **GPT-6.2-sol:** `31` vs `14` distinct real clusters (**`12 shared / +19 / -2`**, **+121%**) and **`16` vs `10` High-severity clusters (`10 shared / +6 / -0` — zero High bugs lost, +60% High recall)**.
   - In Mode 1 (`n = 12`), `wachiman-instead` caught **`20` vs `5` real clusters (`+15 / -0`)** on both judges without missing a single finding from `prompt-only`.
2. **Major engineering insight for native Patrol v2:** At identical cost (`$0.33/PR` vs `$0.34/PR`), `wachiman-instead` (the 22-line `dev.md` prompt + Wachiman v2 harness) **out-recalled native `wachiman-solo`** (`32` vs `22` real clusters on Sonnet; `31` vs `23` real and `16` vs `10` High on GPT — catching `16/17` of all High clusters across all arms!). `wachiman-solo` remained slightly cleaner (`0` FP on both judges, `100%` real on GPT vs `1` FP on GPT for `instead`). This suggests Wachiman's **v2 engine harness** (Context Graph + Hunk Ledger + Adaptive Squad + Sonnet Verifier) is doing massive heavy lifting, and Patrol v2's longer instruction set may be making native Patrol more conservative than a concise 22-line defect checklist.
3. **`wachiman-beside` (`patrol + dev.md`, `$0.47/PR`) wins Mode 2b (`rival-challenge`) and stays cheap via prefix caching:** Adding the partner call added only **`+$0.13/PR`** over `wachiman-solo` (`$0.47` vs `$0.34`), and topped Mode 2b on both judges (`3` High / `8` real on Sonnet; `4` High / `7` real on GPT). Inside `beside`, the `15` findings raised exclusively by `prompt` were **100% real (`3` High, `12` minor, `0` FP) under Sonnet** and **80% real (`6` High, `6` minor, `1` FP) under GPT**. Two concrete follow-ups for `beside`: `ownCall` does not run a hunk ledger (limiting its Mode 1 lift), and cross-source dedup left a few duplicate `patrol`/`prompt` items on the same `path:line` (`43` raw findings -> `28` distinct clusters).

---

## 1. Overall 21-PR Comparison & Economics

| Arm | What it runs | Total USD | Mean $/PR | Mean turns / time | Verifier drops | **Sonnet 5.5:** Real clusters (High) · Real % · FP | **GPT-6.2-sol:** Real clusters (High) · Real % · FP |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| **`prompt-only`** | Isolated `claude -p` (`dev.md`) | `$1.76` | `$0.08` | `8.8 · 25s` | `0` | `14` (`7` High) · `88%` · `1 FP` | `14` (`10` High) · `94%` · `1 FP` |
| **`wachiman-instead`** | Wachiman v2 `--prompt dev.md --prompt-runs instead` *(+ledger fix)* | `$6.84` | **`$0.33`** | `19.2 · 90s` | `2` | **`32`** (`7` High) · **`97%`** · **`0 FP`** | **`31`** (**`16` High**) · `94%` · `1 FP` |
| **`wachiman-solo`** | Wachiman v2 `f96568d1` defaults | `$7.14` | `$0.34` | `19.5 · 92s` | `4` | `22` (`7` High) · `89%` · **`0 FP`** | `23` (`10` High) · **`100%`** · **`0 FP`** |
| **`wachiman-beside`** | Wachiman v2 `--prompt dev.md --prompt-runs beside` | `$9.97` | `$0.47` | `27.8 · 90s` | `4` | `28` (`7` High) · `95%` · **`0 FP`** | `25` (`11` High) · `92%` · `2 FP` |

### Key Pairwise Head-to-Head (All 21 PRs, Distinct Clusters)

| Matchup | Sonnet 5.5 High (shared / +A / -B) | Sonnet 5.5 All Real | GPT-6.2-sol High (shared / +A / -B) | GPT-6.2-sol All Real |
| --- | --- | --- | --- | --- |
| **`wachiman-instead` vs `prompt-only`** | `7 / +0 / -0` | **`12 / +20 / -2`** | **`10 / +6 / -0`** | **`12 / +19 / -2`** |
| **`wachiman-solo` vs `prompt-only`** | `7 / +0 / -0` | **`9 / +13 / -5`** | `7 / +3 / -3` | **`9 / +14 / -5`** |
| **`wachiman-beside` vs `prompt-only`** | `6 / +1 / -1` | **`10 / +18 / -4`** | `7 / +4 / -3` | **`10 / +15 / -4`** |
| **`wachiman-instead` vs `wachiman-solo`** | `7 / +0 / -0` | **`16 / +16 / -6`** | **`10 / +6 / -0`** | **`17 / +14 / -6`** |
| **`wachiman-beside` vs `wachiman-solo`** | `6 / +1 / -1` | **`18 / +10 / -4`** | `7 / +4 / -3` | `18 / +7 / -5` |

---

## 2. Mode-Separated Results (Never Blended)

### Mode 1: Representative Consecutive PRs (`n = 12`)

| Arm | Mean $/PR | **Sonnet 5.5:** High / Minor / Nit / FP (Real clusters) | **GPT-6.2-sol:** High / Minor / Nit / FP (Real clusters) |
| --- | ---: | --- | --- |
| `prompt-only` | `$0.08` | `1` / `4` / `0` / `1 FP` (**`5`** real, `83%`) | `4` / `1` / `0` / `1 FP` (**`5`** real, `83%`) |
| **`wachiman-instead`** | `$0.34` | `1` / `19` / `1` / **`0 FP`** (**`20`** real, **`95%`**) | **`8`** / `12` / `0` / `1 FP` (**`20`** real, `95%`) |
| `wachiman-solo` | `$0.30` | `1` / `11` / `3` / **`0 FP`** (`11` real, `80%`) | `4` / `11` / `0` / **`0 FP`** (`14` real, **`100%`**) |
| `wachiman-beside` | `$0.44` | `1c` (`2f`) / `16` / `2` / **`0 FP`** (`12` real, `90%`) | `3c` (`5f`) / `13` / `1` / `1 FP` (`12` real, `90%`) |

### Mode 2a: Target — Post-Merge Escaped Bugs (`n = 5`, zero bot bias)

| Arm | Mean $/PR | **Sonnet 5.5:** High clusters / Real clusters / FP | **GPT-6.2-sol:** High clusters / Real clusters / FP |
| --- | ---: | --- | --- |
| `prompt-only` | `$0.07` | `4` High / `5` real / `0 FP` (`100%`) | `4` High / `4` real / `0 FP` (`100%`) |
| **`wachiman-instead`** | `$0.21` | **`4`** High / **`7`** real / **`0 FP`** (`100%`) | **`5`** High / **`6`** real / **`0 FP`** (`86%`) |
| `wachiman-solo` | `$0.27` | `4` High / `6` real / `0 FP` (`100%`) | `4` High / `5` real / `0 FP` (`100%`) |
| `wachiman-beside` | `$0.37` | `3` High / **`8`** real / `0 FP` (`100%`) | `4` High / **`6`** real / `1 FP` (`90%`) |

### Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests (`n = 4`, diagnostic)

| Arm | Mean $/PR | **Sonnet 5.5:** High clusters / Real clusters / FP | **GPT-6.2-sol:** High clusters / Real clusters / FP |
| --- | ---: | --- | --- |
| `prompt-only` | `$0.12` | `2` High / `4` real / `0 FP` (`80%`) | `2` High / `5` real / `0 FP` (`100%`) |
| `wachiman-instead` | `$0.42` | `2` High / `5` real / `0 FP` (`100%`) | `3` High / `5` real / `0 FP` (`100%`) |
| `wachiman-solo` | `$0.55` | `2` High / `5` real / `0 FP` (`100%`) | `2` High / `4` real / `0 FP` (`100%`) |
| **`wachiman-beside`** | `$0.72` | **`3`** High / **`8`** real / **`0 FP`** (`100%`) | **`4`** High / **`7`** real / **`0 FP`** (`100%`) |

---

## 3. Source Attribution Inside `wachiman-beside`

Breaking down all `43` raw findings of `wachiman-beside` by engine-stamped `sources`:

| Source inside `wachiman-beside` | Raw findings | **Sonnet 5.5:** High / Minor / Nit / FP / Unv | **GPT-6.2-sol:** High / Minor / Nit / FP / Unv |
| --- | ---: | --- | --- |
| `patrol-v2` only | `22` | `4` / `14` / `2` / `0` / `2` (`90%` real) | `8` / `10` / `1` / `1` / `2` (`90%` real) |
| **`prompt` only (added by partner)** | **`15`** | **`3` / `12` / `0` / `0` / `0` (`100%` real!)** | **`6` / `6` / `0` / `1` / `2` (`92%` of verif.)** |
| `both` (`patrol-v2` + `prompt`) | `5` | `3` / `2` / `0` / `0` / `0` (`100%` real) | `2` / `3` / `0` / `0` / `0` (`100%` real) |
| `squad` only | `1` | `0` / `1` / `0` / `0` / `0` | `0` / `0` / `0` / `0` / `1` |

---

## 4. Concrete Actionable Follow-Ups

1. **Ship the 1-line `instead` Hunk Ledger fix in `niway-dev/wachiman` before `v2.0.0-beta.4`:** Remove `&& !instead` at `src/engine.ts:7116` (and update `src/lean-prompt-v2.fake.test.ts:375` + `docs/features/own-prompt.md`). Without it, every `runs: instead` user in v2 hits `0/N hunks covered` and pays a mandatory wasted retry on every PR.
2. **Investigate why `dev.md` (22 lines) beat native Patrol v2's task prompt inside the same v2 harness:** Run a controlled A/B comparing Patrol v2's current task block against a tighter `dev.md`-style defect checklist while preserving Patrol's `0 FP` precision.
3. **Tighten cross-source deduplication in `runs: beside`:** Several findings reported by both `patrol-v2` and `prompt` at the exact same `path:line` survived as separate findings (`43` raw findings -> `28` distinct clusters).

---

## 5. Limits & Disclosures

- `1` run per PR per arm (`n = 21` independent PRs); individual-PR flips reflect single-run variance, so conclusions rest on aggregate & paired comparisons across Mode 1 (`n = 12`) and Mode 2 (`n = 9`).
- `wachiman-solo` (`f96568d1`) runs were reused directly from `oss-bench-beta4-2026-12-12` (`$0` extra review spend), and re-judged strictly blind inside the same 4-arm packets alongside the 3 new arms.
- Total new experiment spend: `$1.76` (`prompt-only`) + `$6.84` (`wachiman-instead`) + `$9.97` (`wachiman-beside`) + `$2.83` (Sonnet 5.5 primary judge) = **`$21.40`** (plus `gpt-6.2-sol` cross-judge via Codex CLI).
