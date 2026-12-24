# Wachiman Release & Ablation Benchmark Playbook (`2026-12-oss-benchmark`)

Quick-reference guide for testing **any new Wachiman version or branch** (`v2.0.0-beta.5`, `W1–W3`, `v2.1.0`, etc.) against our frozen baselines and rival reviews in **one command**, with automatic **PASS / FAIL** Release Gates.

## 1. Frozen Sample Partition (Never Blend Dev vs Held-Out)

| Manifest | PRs | Composition | Role | Reuse at `$0` |
| --- | ---: | --- | --- | --- |
| [`manifests/2026-12-pub-track3-pullfrog-byok.tsv`](manifests/2026-12-pub-track3-pullfrog-byok.tsv) | **15** | 12 Mode 1 + 3 Mode 2 (`escaped`), 5 Small / 5 Medium / 5 Heavy, 8 OSI repos | **Fast Dev & Ablation Set** (also 24 public Actions replay repos) | `beta.4` Sonnet, `beta.4` Opus, Pullfrog BYOK Opus, live OSS bots |
| [`manifests/2026-12-pub-heldout-51.tsv`](manifests/2026-12-pub-heldout-51.tsv) | **51** | 41 Mode 1 + 6 Mode 2a (`escaped`) + 4 Mode 2b (`rival-challenge`), 10 repos | **Clean Held-Out Release Gate** (`0` overlap with the 15 dev PRs) | 51/51 live OSS bots (CodeRabbit, Greptile, Cubic, Pullfrog OSS) + `beta.4` baseline once frozen |
| [`manifests/blind-41.tsv`](manifests/blind-41.tsv) | **41** | The 41 Mode 1 PRs of the held-out 51, nothing else | **Blind-41**, the set for comparing with rivals ([where it comes from](../2026-12-23-model-side-plan/README.md#blind-41-the-41-pull-requests)) | Same as the 51 |
| [`manifests/2026-12-pub-master-66.tsv`](manifests/2026-12-pub-master-66.tsv) | **66** | Union of Dev (15) + Held-Out (51) | **Full Publication Set** | 66/66 live OSS bots |
| [`manifests/2026-12-pub-track2-ao-heldout.tsv`](manifests/2026-12-pub-track2-ao-heldout.tsv) | **15** | 15 held-out `OrchestratorInc/agent-orchestrator` PRs (38 CodeRabbit inline findings) | **CodeRabbit Gap-Tracking Slice** | 15/15 CodeRabbit reviews |

> **Anti-overfitting rule:** The 15 dev PRs were audited forensically to design engine upgrades. A win on the 15 dev PRs is a necessary check, **never** sufficient proof of generalization — always confirm on `2026-12-pub-heldout-51.tsv` before shipping a release claim.

---

## 2. One-Command Version Comparison (`cli.ts compare`)

`cli.ts compare` runs **only** the new Wachiman candidate binary, reuses your frozen baseline and pre-captured rival reviews at `$0`, builds strictly blinded shuffled packets (`0` leaks enforced), runs both blind judges (**`claude-sonnet-5-5` high** + **`gpt-6.3-astra` medium** by default to conserve Codex quota), and writes:
- `report.md` + `analytics.json` (full unblinded multi-arm breakdown)
- **`scorecard.md` + `scorecard.json`** (Release Gate **PASS / FAIL** verdict + exact tables of **Gained High Bugs** and **Regressed / Lost High Bugs** separated by Mode 1 and Mode 2)

### A. Fast Dev Check (15 PRs — reuse frozen `beta.4` Sonnet + Opus + Pullfrog BYOK at `$0`)

```sh
DATA="$HOME/Documents/Workspace/Personal/wachiman-data/oss-bench-2026-12-pub"
CLI="2026-12-oss-benchmark/scripts/cli.ts"
CAND_BIN="/path/to/wachiman-worktree/bin/wachiman.js"

# Preview plan first (--dry-run mutates nothing)
bun "$CLI" compare \
  --manifest 2026-12-oss-benchmark/manifests/2026-12-pub-track3-pullfrog-byok.tsv \
  --out "$DATA/eval-dev15-<tag>" \
  --baseline "wachiman-beta4=$DATA/wachiman-ci-runs=wachiman@2.0.0-beta.4(sonnet-5-5)" \
  --candidate-name "wachiman-<tag>" \
  --wachiman-bin "$CAND_BIN" \
  --extra-arm "wachiman-beta4-opus=$DATA/wachiman-opus-ci-runs" \
  --bots-dir "$DATA/bot-reviews" \
  --extra-bot-dir "$DATA/pullfrog-byok-reviews" \
  --pullfrog-byok-summary "$DATA/pullfrog-byok-runs/summary.json" \
  --required-case cline-16094 \
  --max-mean-cost-usd 0.45 \
  --max-fp 0 \
  --dry-run
```

Remove `--dry-run` to execute. (Add `--allow-api-key` only if running against `ANTHROPIC_API_KEY` instead of Claude subscription.)

### B. Clean Held-Out Release Gate (51 PRs — proves real generalization)

Step 1 — Freeze the `v2.0.0-beta.4` baseline **once** on the 51 held-out PRs (never rerun it afterward):

```sh
bun "$CLI" run \
  --manifest 2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv \
  --out "$DATA" \
  --runs-subdir wachiman-beta4-heldout51 \
  --wachiman-bin /path/to/wachiman-beta4/bin/wachiman.js \
  --verifier-model claude-sonnet-5-5 \
  --max-spend-usd 35
```

Step 2 — Compare any new candidate version against that frozen 51-PR baseline in one command:

```sh
bun "$CLI" compare \
  --manifest 2026-12-oss-benchmark/manifests/2026-12-pub-heldout-51.tsv \
  --out "$DATA/eval-heldout51-<tag>" \
  --baseline "wachiman-beta4=$DATA/wachiman-beta4-heldout51=wachiman@2.0.0-beta.4(sonnet-5-5)" \
  --candidate-name "wachiman-<tag>" \
  --wachiman-bin "$CAND_BIN" \
  --bots-dir "$DATA/bot-reviews" \
  --max-spend-usd 35 \
  --judge-max-spend-usd 18 \
  --max-mean-cost-usd 0.45 \
  --max-fp 0
```

### C. Re-score an already-judged directory at `$0` (`cli.ts scorecard`)

```sh
bun "$CLI" scorecard \
  --out "$DATA/run-track3-3way" \
  --baseline "wachiman-v2-sonnet=$DATA/wachiman-ci-runs" \
  --candidate "wachiman-v2-opus=$DATA/wachiman-opus-ci-runs" \
  --max-mean-cost-usd 0.45 \
  --required-case cline-16094
```

---

## 3. Automated Release Gates (`PASS / FAIL`)

Every `cli.ts compare` / `scorecard` run evaluates six gates automatically (exits code `1` on `FAIL` so it can gate CI/release workflows):

| Gate | Default Threshold | Why it exists |
| --- | --- | --- |
| **Zero FP (Primary Judge)** | `0 FP` (`claude-sonnet-5-5`, high) | Never trade precision for noisy recall |
| **Zero FP (Cross-Family Judge)** | `0 FP` (`gpt-6.3-astra`, medium) | Guards against same-family judge blind spots |
| **Mean Cost Ceiling** | `≤ $0.45/PR` (reports median, p95, max) | Keeps Sonnet economics intact while closing the Opus gap |
| **Required Controls Retained** | e.g. `--required-case cline-16094` | Ensures Patrol stays exploratory and never regresses known Sonnet wins |
| **Mode 1 High Recall (No Regression)** | `candidate High >= baseline High` | Never ship a net High-severity drop on unbiased consecutive PRs |
| **Mode 1 Clean-PR 0-FP Silence** | `100%` | Keeps routine clean PRs noise-free |

## 4. Published Baselines to Compare Against

- [`report-byok-3way-2026-12-15.md`](report-byok-3way-2026-12-15.md) (`results-byok-3way-2026-12-15.json`) — 15-PR public BYOK 3-way baseline: Wachiman `v2.0.0-beta.4` Sonnet (`$0.347/PR`, 2H Mode 1 / 1H Mode 2) vs Wachiman `v2.0.0-beta.4` Opus (`$0.742/PR`, 4H Mode 1 / 2H Mode 2) vs Pullfrog BYOK Opus (`$0.777/PR`, 5H Mode 1 / 1H Mode 2), dual-judged (92% High agreement).
- [`report-beta4-2026-12-12.md`](report-beta4-2026-12-12.md) — 21-PR `v2.0.0-beta.4` vs `v2.0.0-beta.3` baseline (`0 FP` on both judges).
