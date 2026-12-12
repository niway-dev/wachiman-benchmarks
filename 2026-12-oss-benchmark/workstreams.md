# Actionable Findings & Workstreams (`2026-12-12` OSS Baseline)

This document breaks down the concrete gaps observed in [`baseline-2026-12-12.md`](baseline-2026-12-12.md)
into **four independent workstreams** designed to be executed in separate engineering threads.

Each workstream lists the exact repo/member to build in, the real missed case(s), root cause,
verification gate, and a ready-to-paste thread starter brief.

---

## Workstream 1 — Data-Sanitization & Regex Encoding Invariants

- **Target member:** `wachiman` (engine prompts / review playbooks & tests)
- **Evidence (where Cubic beat Wachiman 3–1 on `browser-use`):**
  - [`browser-use/browser-use#6624`](https://github.com/browser-use/browser-use/pull/6624) — `service.py:41` (`scrub_secrets` rebuilds `{k: scrub_secrets(v)}`, leaving dictionary **keys** untouched so secrets embedded in keys leak).
  - [`browser-use/browser-use#6624`](https://github.com/browser-use/browser-use/pull/6624) — `whsec_` secret regex `[A-Za-z0-9+/=_-]` omits `%`, so URL-encoded webhook secrets (`%2B`, `%2F`, `%3D`) bypass redaction.
  - [`browser-use/browser-use#6623`](https://github.com/browser-use/browser-use/pull/6623) — `stats.py:185` (same dict-key omission in `scrub_secrets`).
- **Root cause:** When reviewing sanitizers, redactors, or secret-stripping helpers, Patrol checks the primary value path and ReDoS backtracking (`stats.py:176` was caught), but does not systematically ask:
  1. Does recursive redaction cover **both keys and values** (and headers/query params/nested structures)?
  2. Does token/secret matching handle **encoded representations** (URL-encoding `%XX`, base64url, escaped JSON)?
- **Success gate:** Add targeted security-redaction check without increasing false positives on the 8-PR baseline (keep `0 FP` on clean PRs) and verify Wachiman catches both `browser-use#6624` defects on replay.
- **Starter brief for a new thread:**
  > In `wachiman`, add a concise redaction/sanitization invariant check (dict keys + values, URL/encoding variants in secret regexes) motivated by `wachiman-benchmarks/2026-12-oss-benchmark/baseline-2026-12-12.md` (`browser-use#6624` and `#6623`). Keep prompt token delta tiny, add unit tests, and replay `browser-use-6624` and `browser-use-6623` to verify recall improves with 0 added FPs.

---

## Workstream 2 — Log-Error-But-Return-Success Failure Pattern

- **Target member:** `wachiman` (error-handling / failure-path review rules)
- **Evidence (where CodeRabbit beat both Wachiman and Pullfrog):**
  - [`bunkerity/bunkerweb#4152`](https://github.com/bunkerity/bunkerweb/pull/4152) — `crowdsec.lua:290-299` logs an error at `ERR` when timer creation fails, yet still falls through and returns `ret = true` to `init-worker`, masking startup failure.
- **Root cause:** Patrol checks uncaught exceptions and missing error checks, but frequently misses **contradictory error handling** where code explicitly detects/logs an error (`ERR` / `error(...)` / `warn(...)`) and then returns a success sentinel (`true`, `nil`, `200 OK`) to a caller that relies on the return value.
- **Success gate:** Replay `bunkerweb-4152` and confirm Wachiman catches `crowdsec.lua:290-299` alongside the 3 existing real findings, with 0 new FPs across the 8 baseline PRs.
- **Starter brief for a new thread:**
  > In `wachiman`, strengthen failure-path checking for functions that log an error (`ERR`/`error`) on a failure branch but still return a success value (`true`/`nil`/`ok`) to callers, motivated by `bunkerity/bunkerweb#4152` (`crowdsec.lua:290-299`) in `wachiman-benchmarks/2026-12-oss-benchmark/baseline-2026-12-12.md`. Validate via unit tests and replay on `bunkerweb-4152` + clean controls.

---

## Workstream 3 — Verifier Calibration (`0 drops`) & Default Model Alignment

- **Target member:** `wachiman` (`src/verify.ts`, `src/config.ts`)
- **Evidence across BOTH `fresh4` and the 8-PR OSS baseline:**
  - In `2026-12-oss-benchmark` (8 PRs): verifier cost `$0.03/PR` (Sonnet 5.5) and achieved **`0 drops`**, letting through both `style-nit` findings (`bunkerweb-4152` brittle regex test nit; `browser-use-6624` `__closure__` test nit).
  - In `fresh4` (`v2.0.0-beta.3`): verifier cost `$0.14/PR` (Sonnet 5.5) and also achieved **`0 drops`**, while downgrading 1 real defect (`fix` -> `consider`).
  - Meanwhile `src/config.ts` still ships `DEFAULT_VERIFIER_MODEL = "claude-opus-5-5"`, which adds **+$0.25–$0.35/PR** out-of-the-box without proven drop/precision lift over Sonnet.
- **Root cause:** Two separate issues:
  1. Verifier drop threshold only drops provably refuted claims, so `style-nit` / non-defect test-style opinions pass untouched.
  2. Default verifier model (`claude-opus-5-5`) is misaligned with the validated benchmark default (`claude-sonnet-5-5`).
- **Success gate:** Measure offline verifier replay on saved findings (`fresh4` + `oss-bench-baseline-2026-12-12`) to decide whether to (a) switch `DEFAULT_VERIFIER_MODEL` to `claude-sonnet-5-5` (or risk-gate verification to `fix`/`blocker` only), and (b) tighten nitpick/non-defect filtering without dropping any real defects.
- **Starter brief for a new thread:**
  > In `wachiman`, audit `src/verify.ts` and `DEFAULT_VERIFIER_MODEL` in `src/config.ts`. Across both `fresh4` and the 8-PR OSS baseline (`2026-12-oss-benchmark/baseline-2026-12-12.md`), the verifier recorded 0 drops (not even filtering the 2 `style-nit` findings) while defaulting to Opus 5.5 in code. Replay the verifier offline against saved outputs, propose the calibrated policy + default model change, and add tests.

---

## Workstream 4 — Mode 2 (`target`) High-Severity Benchmark Expansion & Wave 1/2 Comparison

- **Target member:** `wachiman-benchmarks` (`2026-12-oss-benchmark/`)
- **Evidence:**
  - The 8-PR Mode 1 (`representative`) pilot had **`0 High (Critical/Important)`** defects across all 5 tools. It proved Wachiman's routine-PR precision (`0.00 FP/PR`), signal ratio (`83%` real), and adaptive cost (`$0.33/PR`), but **has not yet tested High/Critical recall** against CodeRabbit, Greptile, Cubic, and Pullfrog.
- **Plan:**
  1. Mine **6–10 `mode=target` PRs** using `scripts/cli.ts mine-target`:
     - **4–5 `escaped` PRs:** confirmed post-merge fix/revert bugs across `gofiber/fiber`, `biomejs/biome`, `middleapi/orpc`, `cline/cline`, `browser-use/browser-use` (zero rival bias).
     - **3–5 `rival-challenge` PRs:** verified P0/P1 bugs caught live by CodeRabbit, Greptile, or Cubic (strictly tagged `rival-challenge` for diagnostic stress-testing).
  2. Expand Mode 1 (`representative`) from 8 -> **20–24 PRs** (adding `gofiber/fiber` Go + `biomejs/biome` Rust so all 4 languages are represented).
  3. Run **Wachiman v2.0.0-beta.3 vs Wave 1/Wave 2** on the exact same frozen manifest (~$15–$20 total with Sonnet verifier + Sonnet judge) and add a **cross-family second judge** (`gpt-6.2-sol`) on all High-severity findings and disagreements.
- **Starter brief for a new thread:**
  > In `wachiman-benchmarks` (`2026-12-oss-benchmark/`), build the Mode 2 (`target`) High-severity set (4–5 post-merge `escaped` bugs + 3–5 P0/P1 `rival-challenge` PRs across `fiber`, `biome`, `orpc`, `cline`, `browser-use`) using `scripts/cli.ts mine-target`, expand Mode 1 to include Go (`gofiber/fiber`) and Rust (`biomejs/biome`), and run the blind baseline comparing `v2.0.0-beta.3` vs Wave 1/Wave 2 under a $20 spend cap.
