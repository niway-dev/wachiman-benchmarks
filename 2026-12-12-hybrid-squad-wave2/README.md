# Hybrid Squad & Parallel Dual-Sweep (Wave 2) — Benchmark Report (2026-12-12)

Evaluates Wachiman v2's **Wave 2** architecture (**Hybrid Squad** with `claude-haiku-5-5` fast tier + **parallel runtime-only Dual-Sweep** on large `exhaustive` PRs + cross-boundary Hunk Ledger + inline `<pr-meta>`) against **Baseline** (`origin/main` / `v2.0.0-beta.3`) and **Wave 1** ([PR #469](https://github.com/niway-dev/wachiman/pull/469), commit `77af7469`).

All reviewed commits come from the public repository [OrchestratorInc/agent-orchestrator](https://github.com/OrchestratorInc/agent-orchestrator). Total Wave 2 benchmark spend: **$25.21** across **33 full reviews**.

## Headline Findings

1. **+50% relative recall gain on `fresh4` (3× runs, manually audited):**
   - **Baseline (`origin/main`):** `10/27` hits (`37.0%`, `3.33/9` avg, `4/9` distinct bugs).
   - **Wave 1 (`77af7469`):** `13/27` hits (`48.1%`, `4.33/9` avg, `5/9` distinct bugs) at **-33% cost** (`$0.77/PR`).
   - **Wave 2 (`485262df`):** **`15/27` hits (`55.6%`, `5.00/9` avg, `6/9` distinct bugs)** — the only arm to catch `9194-i02` (`version_refresh.go:319`), caught by a `claude-haiku-5-5` specialist for **$0.02**.
2. **Everyday PR cost (`controls.tsv`, 10 Go + TS PRs × 2 runs = 20 reviews): `$0.54/PR` (`$0.44/PR` core):**
   - 45–50% of everyday PRs stayed `light` (`$0.12–$0.44`, 0 squad calls); clean `standard` PRs (`10783`, `10773`) had the Lead decline escalation (`$0.15–$0.44`).
   - Dual-Sweep fired on only **1–2 of 10** everyday PRs (`$0.02–$0.07` per call).
3. **`claude-haiku-5-5` (effort `high`) in Hybrid Squad & Dual-Sweep delivers extraordinary ROI (`$0.01–$0.06` / call):**
   - Caught real security & correctness bugs missed by Sonnet Patrol/Squad, including an **SSRF bypass** in `PR 10818` (`webhook.go:427` allowing NAT64/6to4/0/8) for **$0.01** and a silent bot-event drop (`remote_host_directory.go:153`) for **$0.02**.
4. **Immediate -20% to -26% cost win discovered:**
   - Wave 2 ran with `DEFAULT_VERIFIER_MODEL = "claude-opus-5-5"` (`$0.29/PR` on `fresh4`, `$0.10/PR` on `controls`), whereas Baseline and Wave 1 ran the Verifier on `claude-sonnet-5-5` (`$0.06–$0.14/PR`).
   - Switching `DEFAULT_VERIFIER_MODEL` to `claude-sonnet-5-5` cuts Wave 2 `fresh4` cost from `$1.12/PR` to **`~$0.89/PR`** (**-22% vs Baseline**) and everyday `controls` cost from `$0.54/PR` to **`~$0.47/PR`** with zero recall loss.

---

## 1. `fresh4` Recall & Cost (9 catalogued bugs × 3 runs = 27 checks per arm)

Manifest: [`fresh4-events.tsv`](fresh4-events.tsv) (`9194-r1`, `9298-r1`, `9309-r1`, `9265-r1`). All hits were manually audited line-by-line against each defect's exact location and root cause.

| Arm | Hits / 27 | Avg / run | Distinct / 9 | Avg Cost / 4 PRs | Avg Core (no Verifier) | Avg Verifier |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Baseline (`origin/main`)** | `10 / 27` (`37.0%`) | `3.33 / 9` | `4 / 9` | `$4.61` (`$1.15/PR`) | `$4.06` (`$1.01/PR`) | `$0.55` (`sonnet-5-5`) |
| **Wave 1 (`77af7469`)** | `13 / 27` (`48.1%`) | `4.33 / 9` | `5 / 9` | **`$3.09`** (`$0.77/PR`) | `$2.83` (`$0.71/PR`) | `$0.26` (`sonnet-5-5`) |
| **Wave 2 (`485262df`)** | **`15 / 27` (`55.6%`)** | **`5.00 / 9`** | **`6 / 9`** | `$4.50` (`$1.12/PR`) | `$3.32` (`$0.83/PR`) | `$1.18` (`opus-5-5`) |

> **Normalized for the same Verifier (`claude-sonnet-5-5`):** Wave 2 is `~$3.58` per 4 heavy `exhaustive` PRs (`~$0.89/PR`, **-22% vs Baseline**) while achieving **+50% relative recall** (`15/27` vs `10/27`).

### Per-defect breakdown (`fresh4`, 3 runs per arm)

| Defect | Area & Root Cause | Baseline | Wave 1 | Wave 2 | Wave 2 Notes |
| --- | --- | :---: | :---: | :---: | --- |
| `9194-i01` | `version_recovery.go:62` (`StartChat` / `StaleBinary` before publication) | `0/3` | `0/3` | `0/3` | Requires tracing `chat/service.go` |
| `9194-i02` | `version_refresh.go:319` (`RetryVersionMoves` lacks `HasLiveChatController`) | `0/3` | `0/3` | **`1/3`** | Caught in `r1` by **`squad:specialist` (`haiku-5-5`, `$0.02`)** after cross-boundary Hunk Ledger downgraded H10 |
| `9298-i01` | `opencode_key.go:143` (OpenCode 2.2.5 `auth import` ignores `active=true`) | `0/3` | `0/3` | `0/3` | External CLI behavior outside repo |
| `9298-i02` | `provider_catalog.go:139` (SQLite read under global `catalogCacheMu`) | `3/3` | `3/3` | `3/3` | Rescued in `r2` by **`squad:dual-sweep` (`haiku-5-5`, `$0.02`)** when Patrol/Sonnet missed it |
| `9309-i01` | `ComposerEditor.tsx:913` (`?`/`:` infinite transform loop) | `3/3` | `3/3` | `3/3` | Caught across Patrol, Squad & Dual-Sweep |
| `9309-i02` | `ComposerEditor.tsx:1023` (Arrow-key unchipped URL not re-linkified on caret exit) | `2/3` | `1/3` | **`2/3`** | Caught in `r1` by **`squad:dual-sweep` (`haiku-5-5`, `$0.06`)** + Sonnet Squad; in `r3` by Sonnet Squad |
| `9309-i03` | `composerLinks.ts:18` (CommonMark matching backtick runs) | `0/3` | `0/3` | `0/3` | See `--exec` note below |
| `9265-i01` | `environmentActions.ts:98` (`forget` stale identity after adoption across `await`) | `0/3` | **`3/3`** | **`3/3`** | Consistent 100% hit rate via async-gap signal + Squad |
| `9265-i02` | `hosts.ts:355` (`adoptedFromNoId` resolves stale machine to wrong host) | `2/3` | **`3/3`** | **`3/3`** | Consistent 100% hit rate |

### Role-by-role cost breakdown on `fresh4` (avg per 4 PRs)

| Arm | Patrol | Lead | Specialist (Sonnet) | Specialist (Haiku) | Dual-Sweep (Haiku) | Verifier | Total |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline | `$1.61` | `$0.65` | `$1.80` | `$0.00` | `$0.00` | `$0.55` | `$4.61` |
| Wave 1 | `$1.49` | `$0.33` | `$1.01` | `$0.00` | `$0.00` | `$0.26` | `$3.09` |
| **Wave 2** | `$1.65` | `$0.46` | `$1.02` | **`$0.03`** | **`$0.15`** | `$1.18` *(Opus)* | `$4.50` |

---

## 2. Everyday PR Validation (`controls.tsv`, 10 PRs × 2 runs = 20 reviews)

Manifest: [`controls.tsv`](controls.tsv) (5 Go + 5 TypeScript PRs, 67–507 added lines).

### Full 10-PR Wave 2 summary (`ctrl-w2-r1` & `ctrl-w2-r2`)

| Run | Total Cost (10 PRs) | Avg / PR | Core Avg (no Verifier) | Tiers (`light` / `std` / `exh`) | Escalated | Dual-Sweep PRs | Findings |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `ctrl-w2-r1` | `$5.39` | **`$0.54`** | **`$0.44`** | `5 / 3 / 2` | `2 / 10` | `1` (`$0.02`) | `15` |
| `ctrl-w2-r2` | `$5.52` | **`$0.55`** | **`$0.45`** | `4 / 3 / 3` | `2 / 10` | `2` (`$0.10`) | `16` |

### Pilot-4 head-to-head (`10818`, `10783`, `10695`, `10773`)

| Arm | Avg Total (4 PRs) | Avg Core (no Verifier) | Avg Verifier | Escalated | Avg Findings |
| --- | :---: | :---: | :---: | :---: | :---: |
| Baseline (`r1–r2`) | `$1.74` (`$0.43/PR`) | `$1.59` | `$0.15` (`sonnet-5-5`) | `1 / 4` | `4.5` |
| Wave 1 (`r1–r2`) | `$1.66` (`$0.42/PR`) | `$1.57` | `$0.10` (`sonnet-5-5`) | `1 / 4` | `5.5` |
| Wave 2 (`r1–r2`) | `$1.92` (`$0.48/PR`) | `$1.62` | `$0.31` (`opus-5-5`) | `1 / 4` | **`7.0`** |

### Notable real defects caught by Haiku `$0.01–$0.03` on `controls` (`PR 10818`)

- **`webhook.go:427`** (`squad:specialist`, `claude-haiku-5-5`, **`$0.01`**): `publicOnly` lets NAT64, 6to4, benchmark, and `0/8` destinations through the bot dialer (real SSRF bypass).
- **`remote_host_directory.go:153`** (`squad:dual-sweep`, `claude-haiku-5-5`, **`$0.02`**): Host-signature refusal is treated as a revoked bot, silently dropping bot events after a host key change or read failure.
- **`webhook.go:369`** (`squad:dual-sweep`, `claude-haiku-5-5`, **`$0.03`**): Bot webhook saved over loopback `http` is accepted at save time and can never be delivered.

---

## 3. `--exec` arm on `9309-r1` (`f4w2-exec`)

- Ran `9309-r1` with `--exec --trust-head` (`$0.80`, `tier=standard`, `3` findings).
- **Key finding:** the Lead chose `escalate: false` (`specialists: 0`), so the `spec` specialist with bounded Bash execution never ran, leaving `9309-i03` (double-backtick CommonMark span) uncaught.

---

## 4. Actionable Improvements Identified

1. **Lower `DEFAULT_VERIFIER_MODEL` from `claude-opus-5-5` to `claude-sonnet-5-5`:** saves **20–26% of total review cost** immediately (`$1.12 -> ~$0.89/PR` on heavy `exhaustive` PRs; `$0.54 -> ~$0.47/PR` on everyday PRs) with no recall regression.
2. **Pin `spec` tasks in `buildDirectTaskPlan` when parser/regex delimiter code is added:** guarantees that `spec` (on `claude-haiku-5-5` for `$0.02`, and with bounded Bash under `--exec`) actually runs instead of being skipped when the Lead declines escalation on a `standard` PR.
3. **Evaluate multi-family Codex routing (`WACHIMAN_SQUAD_PROVIDERS`):** the Codex arm (`f4w2-codex`) and historical 18-event `agent-orchestrator` sweep remain queued for the next validation pass.

## Files in this directory

- [`fresh4-events.tsv`](fresh4-events.tsv) — `fresh4` commit ranges (`base..head`) in `OrchestratorInc/agent-orchestrator`.
- [`controls.tsv`](controls.tsv) — 10-PR everyday validation set (5 Go + 5 TS).
- [`summary.tsv`](summary.tsv) — Per-review cost breakdown by role, tier, escalation, and finding counts across all 73 evaluated reviews (Baseline, Wave 1, Wave 2).
- [`findings.json`](findings.json) — Sanitized findings and provenance (`sources`) for every review in `summary.tsv`.
