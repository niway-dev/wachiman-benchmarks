# Publish Bring Your Own Prompt (BYOP) 21-PR Benchmark Report

- **Status:** ready for `cs-cook` (2026-12-13).
- **Branch / worktree:** `bench/v2-byop-21pr` (existing worktree `wachiman-benchmarks/.claude/worktrees/bench-byop-v2`).
- **Execution model:** `cs-cook` — **one Sonnet high thread** (1 layer = 1 clean PR targeting `main`).

## Summary (one minute)

The 21-PR Bring Your Own Prompt experiment (`prompt-only`, `wachiman-instead`, `wachiman-solo`, `wachiman-beside`) is already complete with zero failures, dual blind judging (`claude-sonnet-5-5` + `gpt-6.2-sol`, 119 paired findings, 87.4% real-vs-noise agreement), and an independent forensic audit. All harness extensions and initial artifacts already live in the `bench/v2-byop-21pr` worktree:
- `2026-12-oss-benchmark/scripts/{cli.ts,run.ts,packets.ts,judge.ts,harness.test.ts}`
- `2026-12-oss-benchmark/report-byop-2026-12-12.md`
- `2026-12-oss-benchmark/results-byop-2026-12-12.json`

Before opening the PR to `main`, the report must incorporate the forensic audit nuances so every public claim survives skeptical scrutiny, clarify arm naming so external readers never confuse `instead` vs `beside`, and link the report from `2026-12-oss-benchmark/README.md`.

## Layers

| # | What it builds | Criteria | Risk | Depends on |
| --- | --- | --- | --- | --- |
| 1 | Polish `report-byop-2026-12-12.md` with forensic audit disclosures & clear arm labels, link from `README.md`, validate tests, and open PR | AC1, AC2, AC3, AC4, AC5 | 🟢 Low | — |

---

## Layer 1 — Forensic polish, README link & PR

### Exact updates required in `2026-12-oss-benchmark/report-byop-2026-12-12.md`
1. **Unambiguous arm naming + explicit cost column (`$/PR`) in every headline table:**
   - `prompt-only` → **Your prompt alone** (`claude -p`, `$0.08/PR`)
   - `wachiman-instead` → **Your prompt + Wachiman engine** (`--prompt-runs instead`, 1 pass, `$0.33/PR`)
   - `wachiman-solo` → **Wachiman built-in prompt** (`no --prompt`, 1 pass, `$0.34/PR`)
   - `wachiman-beside` → **Both prompts in parallel** (`--prompt-runs beside`, 2 passes, `$0.47/PR`)
2. **Forensic disclosure — `browser-use#6623` base-drift sensitivity check:**
   - Explicitly note that `manifest-mode2-2026-12-12.tsv` recorded `base_sha = 14ea9cad` for `browser-use#6623` while the true merge-base is `f109c384` (pulling in 2 extra files outside the original PR).
   - Report the sensitivity check excluding `browser-use#6623` completely: `wachiman-instead` retains **`27` vs `20` real clusters** on Sonnet 5.5 (`6` vs `6` High) and **`26` vs `21` real clusters** on GPT-6.2-sol (`13` vs `8` High) against `wachiman-solo`, and remains >2× `prompt-only`.
3. **Forensic disclosure — why `wachiman-instead` vs `wachiman-solo` diverged on High count between judges (`7/7` Sonnet vs `16/10` GPT):**
   - Explicitly document that **Sonnet 5.5 scored both arms identically (`7` vs `7` High — the exact same 7 bugs)**.
   - Document that of the **6 additional High clusters** GPT-6.2-sol awarded to `wachiman-instead`, **5 were emitted by Wachiman as `consider`** (including a non-compiling docs example in `orpc#2591`) and **1 as `fix`** (`browser-use#6624` secret redaction). Across all exclusives of `instead`, `15/16` (Sonnet) and `13/14` (GPT) were `consider` (`0` `blocker`).
   - Document that `wachiman-instead` **still inherits most of Wachiman's engine framing** (`RULES_V2`, `RISK_PARAGRAPH_V2`, `FLOW_QUESTIONS_V2`, Context Graph, Hunk Ledger, Adaptive Squad, Sonnet Verifier), replacing only `reviewTaskV2` and omitting `siblingConventions`/`rewrittenAssertions`.
   - Note minor execution differences (`$1.50` vs `$0.90` initial batch reserve; `wachiman-solo` reused from an earlier run the same day) and link follow-up issue `niway-dev/wachiman-benchmarks#87` for the controlled Patrol v2 A/B.
4. **Link from `2026-12-oss-benchmark/README.md`:**
   - Add a concise row/link pointing to `report-byop-2026-12-12.md` and `results-byop-2026-12-12.json` alongside `baseline-2026-12-12.md` and `report-beta4-2026-12-12.md`.
5. **Hygiene & privacy check:**
   - Confirm `git status` contains **zero** raw run JSONs/logs (all raw data stays in local `~/Documents/Workspace/Personal/wachiman-data/oss-bench-byop-2026-12-12/`), and **zero** mentions of any private repository or private path.

### Acceptance criteria (Layer 1)
- [ ] **AC1** `report-byop-2026-12-12.md` uses the four unambiguous arm names with `$/PR` clearly shown in every summary table.
- [ ] **AC2** `report-byop-2026-12-12.md` includes the `browser-use#6623` base-drift sensitivity check, the Sonnet `7/7` vs GPT `16/10` (`consider` vs `fix`) severity breakdown, what `instead` inherits from Wachiman's framing, and a link to `niway-dev/wachiman-benchmarks#87` and `niway-dev/wachiman#476`.
- [ ] **AC3** `2026-12-oss-benchmark/README.md` links `report-byop-2026-12-12.md` and `results-byop-2026-12-12.json`.
- [ ] **AC4** `bun test 2026-12-oss-benchmark/scripts/harness.test.ts` passes (10/10 green).
- [ ] **AC5** `git diff` has zero raw run dumps, zero secrets, and zero references to private repos; PR opened cleanly on `niway-dev/wachiman-benchmarks` targeting `main` (never merged automatically).

## Ready-to-paste `cs-cook` starter brief (Layer 1 — Sonnet high)
> Execute Layer 1 of `2026-12-oss-benchmark/SPEC-byop-publish.md` using `cs-cook` on Sonnet high in the existing worktree `wachiman-benchmarks/.claude/worktrees/bench-byop-v2` (branch `bench/v2-byop-21pr`, rebase onto `origin/main` first if `bench/v2-beta4-combined-validation` has landed). Update `2026-12-oss-benchmark/report-byop-2026-12-12.md` and `2026-12-oss-benchmark/README.md` per AC1–AC5, run `bun test 2026-12-oss-benchmark/scripts/harness.test.ts`, verify clean git diff with no private references or raw run data, run `cs-review-loop`, commit, push, and open the PR on `niway-dev/wachiman-benchmarks`. Do not merge.
