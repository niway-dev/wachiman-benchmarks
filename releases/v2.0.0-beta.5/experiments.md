# Wachiman `v2.0.0-beta.5` — Pre-Release Experiment Ledger

Living record of every candidate PR, ablation, and release gate evaluated on the path from `v2.0.0-beta.4` (`9b9efcad`) to `v2.0.0-beta.5`. All runs use the public OSS benchmark harness ([`2026-12-oss-benchmark/BENCHMARK-PLAYBOOK.md`](../../2026-12-oss-benchmark/BENCHMARK-PLAYBOOK.md)) with zero-leak two-commit snapshots, strictly separated **Mode 1** (`representative`) and **Mode 2** (`target`) reporting, and dual blind judges (`claude-sonnet-5-5` high + `gpt-6.3-astra` medium).

## Validation Cadence

![v2.0.0-beta.5 Two-Stage Release Gate Flow](assets/beta5-validation-flow.svg)

- **Per-PR gate (Dev-15, `k=1`):** Run `cli.ts compare` on [`2026-12-pub-track3-pullfrog-byok.tsv`](../../2026-12-oss-benchmark/manifests/2026-12-pub-track3-pullfrog-byok.tsv) (12 Mode 1 + 3 Mode 2) against frozen `v2.0.0-beta.4` baselines (`$0` reuse). Catches regressions cheaply before merge.
- **Integral `v2.0.0-beta.5` release gate (Held-Out 51):** Once all `beta.5` PRs are merged, confirm generalization on [`2026-12-pub-heldout-51.tsv`](../../2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv) (`0` overlap with Dev-15) before tagging or publishing headline claims. Repeat `2x–3x` only if an integral gate lands in a borderline gray zone.

---

## Experiment Index

| ID | Date | PR / Candidate | Commit | Sample | Verdict | Mode 1 High (S / G) | Mode 2 High (S / G) | FP (S / G) | Clean 0-FP (S / G) | Mean $/PR (p95) | Turns | Decision |
| --- | --- | --- | --- | --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Base-CI** | 2026-12-15 | `v2.0.0-beta.4` (CI, no LSP) | `9b9efcad` | Dev-15 | Baseline | 2 / 3 | 1–2 / 1 | 0 / 0 | 100% / 100% | `$0.347` (`$0.918`) | 20.2 | Frozen baseline |
| **Exp-01** | 2026-12-16 | `v2.0.0-beta.4` (local LSP) | `9b9efcad` | Dev-15 | **FAIL** (FP gate) | **5 / 5** | 1 / 1 | 2 / 1 | 86% / 100% | `$0.382` (`$1.460`) | 22.8 | Frozen local baseline |
| **Exp-02** | 2026-12-16 | [niway-dev/wachiman#477](https://github.com/niway-dev/wachiman/pull/477) (gate hygiene + `skeletonOf` + mock skip + `WRITER_REF_CEILING`) | `aeef954e` | Dev-15 | **PASS (6/6)** | **3 / 5** | **2 / 1** | **0 / 0** | **100% / 100%** | `$0.390` (`$1.301`) | 20.7 | **Approved for `beta.5` merge** |
| **Exp-03** | *TBD* | *Next `beta.5` candidate PR* | — | Dev-15 | *Pending* | — | — | — | — | — | — | — |
| **Final** | *TBD* | `v2.0.0-beta.5` integral bundle | — | **Held-Out 51** | *Pending* | — | — | — | — | — | — | Required before tag |

*(Note: Judge severity counts for the same frozen run can shift by ±1 between independent blind-judging batches when borderline findings sit between `real-important` and `real-minor`. Always compare arms judged inside the **same** blind batch, as shown in each experiment section below.)*

---

## Exp-01 — `v2.0.0-beta.4` Local (LSP) vs CI (no LSP) (`2026-12-16`)

- **Question:** How does running `v2.0.0-beta.4` locally with managed LSP (`gopls` + `typescript-language-server`) compare to the frozen CI baseline (no LSP) on Dev-15?
- **Seed:** `2026-12-16-local-vs-ci` · **Judges:** `claude-sonnet-5-5` (high) + `gpt-6.3-astra` (medium)
- **Verdict:** **FAIL** on Zero-FP gates (`2 FP` primary, `1 FP` cross-family), **PASS** on cost (`$0.382/PR`), `cline-16094`, and Mode 1 High recall (`2 -> 5` High, `+3` gained / `0` lost).

### Mode 1: Representative (12 PRs)

| Judge | Arm | High Clusters | Minor Clusters | Style Nits | False Positives | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `claude-sonnet-5-5` (high) | `wachiman-v2-ci` | 2 | 6 | 1 | 0 | 100% |
| `claude-sonnet-5-5` (high) | `wachiman-v2-local` | **5** (+3) | 6 | 2 | 2 (+2) | 86% |
| `gpt-6.3-astra` (medium) | `wachiman-v2-ci` | 3 | 4 | 2 | 0 | 100% |
| `gpt-6.3-astra` (medium) | `wachiman-v2-local` | **5** (+2) | 5 | 4 | 1 (+1) | 100% |

### Mode 2: Target Stress-Tests (3 PRs — diagnostic)

| Judge | Arm | High Clusters | Minor Clusters | False Positives |
| --- | --- | ---: | ---: | ---: |
| `claude-sonnet-5-5` (high) | `wachiman-v2-ci` / `wachiman-v2-local` | 1 / 1 | 2 / 2 | 0 / 0 |
| `gpt-6.3-astra` (medium) | `wachiman-v2-ci` / `wachiman-v2-local` | 1 / 1 | 2 / 3 | 0 / 0 |

**Takeaway:** Local LSP unlocked `+2` to `+3` High cross-file bugs on Mode 1 (notably both High bugs on `agent-orchestrator-9954`) at only `+$0.035/PR` (`$0.382` vs `$0.347`), creating the apples-to-apples local baseline (`wachiman-v2-local`) reused at `$0` in Exp-02.

---

## Exp-02 — PR [#477](https://github.com/niway-dev/wachiman/pull/477): Gate Hygiene, Callee Skeletons, Mock Skip & `WRITER_REF_CEILING` (`2026-12-16`)

- **Interactive visual brief:** [exp-02-pr477-brief.html](assets/exp-02-pr477-brief.html)
- **Candidate:** `wachiman-pr477` at commit `aeef954e` (114 production lines across `src/context-graph/build.ts`, `render.ts`, `src/squad/gate.ts`, `src/engine.ts`; zero prompt edits; specialist cap unchanged at `3`).
- **Baseline:** `wachiman-v2-local` (`v2.0.0-beta.4`, local LSP, `$0` reuse) + extra arms `wachiman-v2-ci`, `wachiman-v2-opus-ci`, `pullfrog-byok` (Opus 5.5), and live OSS bots (`$0` reuse).
- **Seed:** `2026-12-16-pr477-dev15` · **Judges:** `claude-sonnet-5-5` (high) + `gpt-6.3-astra` (medium), 108 paired findings (83% High agreement, 85% Real-vs-Noise agreement).
- **Verdict:** **PASS (6 / 6 Release Gates)**

### Release Gates

| Gate | Status | Result |
| --- | :---: | --- |
| Zero FP (Primary Judge: `claude-sonnet-5-5` high) | **PASS** | `0 FP` (baseline local: `1 FP`) |
| Zero FP (Cross-Family Judge: `gpt-6.3-astra` medium) | **PASS** | `0 FP` (baseline local: `2 FP`) |
| Mean Cost Ceiling (`<= $0.45/PR`) | **PASS** | `$0.390/PR` (median `$0.285`, p95/max `$1.301` vs `$1.460`) |
| Required Controls Retained | **PASS** | `cline-16094` retained (exact agreement on both judges) |
| Mode 1 High Recall (No Regression) | **PASS** | `3 -> 3` High (Sonnet) · `5 -> 5` High (GPT-6.3-Astra) · `0` lost |
| Mode 1 Clean-PR 0-FP Silence | **PASS** | `100%` on both judges (baseline local: `89%` / `83%`) |

### Mode 1: Representative Signal vs Noise (12 PRs, 9 clean — Primary Judge `claude-sonnet-5-5` high)

| Tool | Model / Plan | PRs | Total | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | Clean-PR 0-FP | Mean $/PR | $/High Bug |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`wachiman-pr477`** | `pr477` (`sonnet-5-5`, local-lsp) | 12 | 11 | **3** | 7 | **1 (0 FP)** | **27%** | **100%** | **$0.39** | **$1.56** |
| `wachiman-v2-local` | `beta.4` (`sonnet-5-5`, local-lsp) | 12 | 16 | **3** | 8 | 4 (1 FP) | 20% | 89% | $0.38 | $1.52 |
| `wachiman-v2-ci` | `beta.4` (`sonnet-5-5`, CI) | 12 | 9 | **2** | 7 | 0 (0 FP) | 22% | 100% | $0.33 | $1.99 |
| `wachiman-v2-opus-ci` | `beta.4` (`opus-5-5`, CI) | 12 | 15 | **3** | 10 | 1 (0 FP) | 21% | 100% | $0.69 | $2.77 |
| `pullfrog-byok` | `anthropic/claude-opus-5-5` | 12 | 15 | **4** | 8 | 2 (0 FP) | 29% | 100% | $0.74 | $2.21 |
| `coderabbit` | OSS (undisclosed) | 10 | 13 | **1** | 9 | 3 (1 FP) | 8% | 88% | — | — |
| `pullfrog` | `deepseek-v4.1-flash-1017` | 3 | 2 | **0** | 2 | 0 (0 FP) | 0% | 100% | — | — |

*(Cross-family judge `gpt-6.3-astra` medium on Mode 1: `wachiman-pr477` **5 High** / 4 Minor / 2 Style / **0 FP** / `100%` Clean 0-FP vs `wachiman-v2-local` **5 High** / 5 Minor / 3 Style / **2 FP** / `83%` Clean 0-FP.)*

### Mode 2: Target Stress-Tests (3 Escaped-Bug PRs — Primary Judge)

| Tool | PRs | Total | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | Mean $/PR | $/High Bug |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`wachiman-pr477`** | 3 | 2 | **2** (`fiber-4973`, `cline-15644`) | 0 | **0 (0 FP)** | **100%** | **$0.39** | **$0.59** |
| `wachiman-v2-local` | 3 | 4 | **2** | 2 | 0 (0 FP) | 50% | $0.39 | $0.59 |
| `wachiman-v2-ci` | 3 | 3 | **2** | 1 | 0 (0 FP) | 67% | $0.41 | $0.61 |
| `wachiman-v2-opus-ci` | 3 | 5 | **2** | 3 | 0 (0 FP) | 40% | $0.94 | $1.41 |
| `pullfrog-byok` (Opus 5.5) | 3 | 4 | **2** | 2 | 0 (0 FP) | 50% | $0.94 | $1.41 |

### Causal Evidence & Honest Caveats

- **Proven deterministic impact:** On the heaviest PR (`agent-orchestrator-9954`), `WRITER_REF_CEILING = 1000` dropped the noisy generic `store` writer signal, reducing context-graph build time **3.3x** (`14,504 ms -> 4,434 ms`), graph size (`24,332 -> 22,811` bytes), squad spend (`$0.92 -> $0.81`), and peak PR cost (`$1.46 -> $1.30`) while retaining both High catches (`c01` + `c02`).
- **Not yet statistically conclusive (`k=1, N=15`):** The drop from `1–2 FP -> 0 FP` and `-2.1 turns/PR` (`22.8 -> 20.7`) may partly reflect single-run variance. Mode 1 High recall was flat (`3 -> 3` Sonnet, `5 -> 5` GPT), and `skeletonOf` did not produce a measurable recall gain in these 15 PRs (nor any regression).
- **Remaining gap vs Opus on Mode 1:** `fiber-5004` (`limiter_fixed.go:72` + `LimitReached` in `limiter.go:113`, cross-file `d3`) was caught by `pullfrog-byok` (Opus), `wachiman-v2-opus-ci`, and `coderabbit`, but missed by all three Sonnet arms.
- **Decision:** Merge PR [#477](https://github.com/niway-dev/wachiman/pull/477) into the `beta.5` bundle (no `3x` rerun needed for `#477` alone since the complete `beta.5` bundle will go through the Held-Out 51 integral gate).

---

## Upcoming `v2.0.0-beta.5` Experiments

*(Append Exp-03, Exp-04, … here as each candidate PR finishes its Dev-15 `cli.ts compare` gate.)*

---

## Final Integral Release Gate (`v2.0.0-beta.5` on Held-Out 51 — Pending)

Once every `v2.0.0-beta.5` PR is merged, freeze `v2.0.0-beta.4` once on `2026-12-pub-heldout-51.tsv` and run the integral comparison:

```sh
DATA="$HOME/Documents/Workspace/Personal/wachiman-data/oss-bench-2026-12-pub"
CLI="2026-12-oss-benchmark/scripts/cli.ts"

# 1. Freeze v2.0.0-beta.4 baseline once on the 51 unseen PRs (reusable forever at $0)
bun "$CLI" run \
  --manifest 2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv \
  --out "$DATA" \
  --runs-subdir wachiman-beta4-heldout51 \
  --wachiman-bin /path/to/wachiman-beta4/bin/wachiman.js \
  --profile personal \
  --verifier-model claude-sonnet-5-5 \
  --max-spend-usd 35

# 2. Evaluate the complete v2.0.0-beta.5 candidate against the frozen 51-PR baseline
bun "$CLI" compare \
  --manifest 2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv \
  --out "$DATA/eval-heldout51-beta5" \
  --baseline "wachiman-beta4=$DATA/wachiman-beta4-heldout51=wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp)" \
  --candidate-name "wachiman-beta5" \
  --wachiman-bin /path/to/wachiman-beta5/bin/wachiman.js \
  --profile personal \
  --bots-dir "$DATA/bot-reviews" \
  --max-spend-usd 35 \
  --judge-max-spend-usd 18 \
  --max-mean-cost-usd 0.45 \
  --max-fp 0
```
