# Two-Mode OSS Benchmark Harness (`2026-12-oss-benchmark`)

> **Testing a new Wachiman version?** Start at **[`BENCHMARK-PLAYBOOK.md`](BENCHMARK-PLAYBOOK.md)** for the frozen **15-PR Dev / 51-PR Held-Out** sample map, one-command `cli.ts compare` recipes, and automated `PASS / FAIL` Release Gates.

> **Comparing with other tools?** Use **[wachiman-41](wachiman-41.md)**: what it is, where it comes from and how to run it.

Automated, zero-leak, blind-judged benchmark harness for measuring **Wachiman** against live OSS
reviews from **CodeRabbit**, **Greptile**, **Cubic**, and **Pullfrog** on public repositories with
non-trivial production logic.

## Why this benchmark exists (and why Martian is not enough)

Martian's 50-PR set primarily measures diff-local High+Critical bugs (where Wachiman v1 already hits
82% at $0.33/PR, while costing ~$48–60 per run including the Opus judge). Real-world engineering
gaps live in cross-file contracts, async/concurrency interleavings, state transitions, and noisy
false positives on routine PRs.

This harness uses real OSS repositories where rival review bots already run in production, and
enforces **two strictly separated measurement modes** so engineering stress-tests never contaminate
headline quality comparisons:

| Mode | How PRs enter | What it measures | Can be used for headline comparison? |
| --- | --- | --- | --- |
| **`representative`** | Consecutive merged PRs per repo that pass an **objective diff filter BEFORE reading any bot comments** (40–500 added lines, ≤15 files, non-docs/deps/generated). | Mutual recall, **Wachiman-only vs Rival-only** important bugs, precision, FP/PR, clean-PR 0-FP silence, cost/PR, latency. | **Yes.** |
| **`target`** | **(a) `escaped`**: post-merge fix/revert bugs proven in git history (zero bot bias); **(b) `rival-challenge`**: hard bugs where a rival beat Wachiman. | Whether engine upgrades close specific hard defect classes (`cross-file-contract`, `async-concurrency`, difficulty 4–5). | **`escaped`: Yes (separately). `rival-challenge`: No (diagnostic only).** |

> **Hard rule:** `scripts/report.ts` computes and renders `representative` and `target` in completely
> separate sections and **never blends them into a single score**.

---

## Verified OSS Repository Registry ([`repos.tsv`](repos.tsv))

All candidates below were probed live via `gh api` on recent merged PRs (2026-12-12) to confirm
active bot reviews, exact GitHub bot logins, and disclosed model/plan metadata:

| Repo | Lang | Bots verified | Disclosed model / plan note | Role |
| --- | --- | --- | --- | --- |
| `middleapi/orpc` | TS | **Pullfrog + CodeRabbit** (15/15 both) | Pullfrog OSS: `deepseek-v4.1-flash-1017`; CodeRabbit OSS | Core (head-to-head 3-way) |
| `bunkerity/bunkerweb` | Python | **Pullfrog + CodeRabbit** (3/5 both) | Pullfrog OSS: `deepseek-v4.1-flash-1017`; CodeRabbit OSS | Core (security/WAF 3-way) |
| `gofiber/fiber` | Go | **CodeRabbit** (15/15) | CodeRabbit OSS | Core (Go concurrency/HTTP) |
| `biomejs/biome` | Rust | **CodeRabbit** (15/15) | CodeRabbit OSS | Core (Rust AST/compiler) |
| `cline/cline` | TS | **Greptile** (12/12) | Greptile OSS | Core (async/agent state) |
| `Infisical/infisical` | TS | **Greptile** (12/12) | Greptile OSS | Core (auth/RBAC/crypto) |
| `browser-use/browser-use` | Python | **Cubic** (8/12) | Cubic OSS | Core (async browser state) |
| `n8n-io/n8n` | TS | **Cubic** (6/12) | Cubic OSS | Core (workflow engine) |

### Required Disclosure Rules (Anti-Bias / Credibility)

1. **Pullfrog OSS model disclosure:** Every sampled Pullfrog OSS review ran on subsidized
   **`deepseek-v4.1-flash-1017`**, *not* Claude Opus/Sonnet. Every report table prints `rival_models`
   verbatim. Never compare Wachiman Sonnet 5.5 against Pullfrog OSS without naming DeepSeek Flash;
   for a paid-tier Pullfrog comparison, rerun Pullfrog BYOK on the same model/snapshots.
2. **Cold vs live deployment disclosure:** Live CodeRabbit, Greptile, and Cubic reviews may benefit
   from repository memory (`Learnings`) or custom repo rules, while Wachiman runs cold on isolated
   two-commit snapshots. That asymmetry is always stated explicitly — matching or beating a live bot
   from cold state is a stronger result.
3. **Zero leak & zero base-drift:** `scripts/mine.ts` resolves each PR's exact `merge_base_commit.sha`
   against the bot-reviewed `head_sha` (via GitHub's compare API) so `base..head` never includes
   unrelated commits from `main` in reverse, and `scripts/run.ts` / `scripts/judge.ts` both build
   fresh two-commit repositories from `git archive base` -> `git archive head` so neither Wachiman
   nor the judge can see later fix commits, PR threads, or git history after `head`.
4. **Strict blinding:** `scripts/packets.ts` shuffles arms deterministically (`Arm A`, `Arm B`, ...),
   supports multiple Wachiman arms in the same blind packet (`--wachiman-arm name=dir`), strips all
   tool names, HTML badges (`pullfrog.com/badges`, `greptile-static-assets`), severity tags (`P1`,
   `Major`, `Fix`, `Custom agent:`), AI-fix `<details>` blocks, `"Addressed in commit"` markers,
   cost footers, and tier names, and **throws an error** if any leak pattern survives.
5. **Cross-family judge verification:** `scripts/cli.ts judge-cross` runs an independent blind
   second judge (`gpt-6.2-sol` via `codex exec --sandbox read-only`) on all High-severity findings
   and arm disagreements, reporting Real-vs-Noise and High-severity agreement alongside the primary
   Claude Sonnet 5.5 judge.

---

## Analytics Measured & Judge Rubric ([`prompts/judge.md`](prompts/judge.md))

The blind judge reads the actual code at `head` (read-only `Read,Glob,Grep`, `--strict-mcp-config`)
and outputs structured JSON for every anonymized finding:

- **`verdict`**: `real-critical` | `real-important` | `real-minor` | `style-nit` | `false-positive` | `unverifiable`
- **`defect_class`**: `cross-file-contract` | `async-concurrency` | `state-transition` | `error-handling` | `security-auth` | `data-integrity` | `api-spec-misuse` | `logic-edge-case` | `resource-leak` | `test-gap` | `other`
- **`evidence_location`**: `in-diff` | `same-file-outside-diff` | `cross-file` | `external-api-or-runtime`
- **`difficulty`**: `1` (obvious local) to `5` (subtle cross-file / multi-step interleaving)
- **`actionability`**: `must-fix-before-merge` | `should-fix` | `nice-to-have` | `noise`
- **`cluster_id`**: shared ID across arms when two findings describe the same root cause (`null` for FPs/nits)

From those structured verdicts, `scripts/report.ts` produces **five core analytics** — always
separating **Signal vs Noise** so raw finding volume never hides quality (e.g., 5 findings = 5 High / 0 Noise
vs 20 findings = 3 High / 17 Noise):
1. **Signal vs Noise per tool:** `Total Findings` split into **High (`real-critical + real-important`)**, **Mid-Low (`real-minor`)**, and **Noise (`style-nit + false-positive`)**, plus **High Signal %**.
2. **Head-to-head High vs Mid-Low advantage matrix:** separately tracks `Shared / Wachiman-Only / Rival-Only` for **High** bugs AND **Mid-Low** bugs on paired PRs — immediately answering whether Wachiman wins on high-severity defects or only on minor/mid-low items.
3. **Precision, FP/PR, and Clean-PR 0-FP rate** (share of clean PRs where the reviewer stayed silent) + a **per-PR transparent ledger** listing every finding's verdict and mechanism.
4. **Wachiman economics & speed** (`$/PR` mean/median, `$/important-bug`, Patrol/Squad/Verifier split, turns/PR, wall-clock seconds/PR, tier counts, verifier drops).
5. **Engineering diagnostic matrix** (catch rate broken down by `defect_class`, `evidence_location`, and `difficulty`, plus the top 15 missed high-difficulty bugs ready for the next iteration).

### Persistent Reporting Rules (for every future baseline / comparison run)

When presenting results from this harness to the owner:
1. **Default model:** run Wachiman and the blind judge on **Claude Sonnet 5.5 (`high`)** (`--verifier-model claude-sonnet-5-5 --judge-model claude-sonnet-5-5`) unless explicitly comparing models.
2. **Never headline raw finding counts:** always display `High (Critical+Important)` vs `Mid-Low (Minor)` vs `Noise (Style + FP)` side by side so noise inflation is impossible to miss.
3. **Explicitly answer the product differentiation question:** state where Wachiman beats rivals (High vs Mid-Low, precision, cross-file depth, cost/bug), where rivals still beat Wachiman, and how the data should drive the next engineering decision.

---

## Cost & Weekly Quota Model (API-Equivalent Estimates)

Assumes Wachiman v2 + Wave 1 (Sonnet 5.5 high, Sonnet verifier: **~$0.50–$0.75/PR** mixed average)
and blind judge on Sonnet 5.5 high with `--strict-mcp-config` (**~$0.20–$0.35/PR**):

| Run Scope | PRs | Wachiman Reviews | Blind Judge (Sonnet) | Total Est. (USD) | Est. Claude Max Weekly Quota | Wall Time |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| **Pilot** (`orpc` + `bunkerweb` + 1 Greptile + 1 Cubic) | 8 | ~$4.50 – $6.00 | ~$2.00 – $2.80 | **~$6.50 – $8.80** | ~2–4% (Max 20x) / ~5–8% (Max 5x) | ~25–35 min |
| **Engineering Iteration** (4 repos × 5 PRs) | 20 | ~$11 – $15 | ~$4 – $7 | **~$15 – $22** | ~5–8% (Max 20x) / ~12–18% (Max 5x) | ~1–1.5 h |
| **Full Public Benchmark** (6 repos × 5 rep + 10 target) | 40 | ~$22 – $32 | ~$8 – $14 | **~$30 – $46** | ~10–16% (Max 20x) / ~25–40% (Max 5x) | ~2–3 h |
| **Extended Public Benchmark** (60 PRs) | 60 | ~$35 – $48 | ~$12 – $21 | **~$47 – $69** | ~15–24% (Max 20x) / ~35–55% (Max 5x) | ~3–4.5 h |

> While a run is going, write its raw output to a permanent folder outside this repository (e.g. `~/Documents/Workspace/Personal/wachiman-data/oss-bench-<date>`),
> never to a temporary one. When it ends, follow [Keep the raw output](../README.md#keep-the-raw-output).

---

## Automated One-Command Runbook

All commands live in [`scripts/cli.ts`](scripts/cli.ts).

### Step 1: Mine a representative pilot (no LLM calls, `$0`)

```sh
OUT="$HOME/Documents/Workspace/Personal/wachiman-data/oss-bench-pilot"

bun 2026-12-oss-benchmark/scripts/cli.ts mine \
  --repos middleapi/orpc:ts,bunkerity/bunkerweb:python,cline/cline:ts,browser-use/browser-use:python \
  --per-repo 2 \
  --out "$OUT"
```

Optional: append target stress-test PRs (stored as `mode=target`, never mixed into representative scores):

```sh
bun 2026-12-oss-benchmark/scripts/cli.ts mine-target \
  --repo middleapi/orpc --pr 2595 --lang ts \
  --kind rival-challenge --notes "hard cross-file bug" \
  --out "$OUT"
```

### Step 2: Dry-run preview (verifies manifest & flags, `$0`)

```sh
bun 2026-12-oss-benchmark/scripts/cli.ts all \
  --manifest "$OUT/manifest.tsv" \
  --out "$OUT" \
  --wachiman-bin "$HOME/Documents/Workspace/Personal/wachiman-workspace/wachiman/bin/wachiman.js" \
  --verifier-model claude-sonnet-5-5 \
  --max-spend-usd 10 \
  --dry-run
```

### Step 3: Run the full automated pipeline (`run` -> `packets` -> `judge` -> `report`)

```sh
bun 2026-12-oss-benchmark/scripts/cli.ts all \
  --manifest "$OUT/manifest.tsv" \
  --out "$OUT" \
  --wachiman-bin "$HOME/Documents/Workspace/Personal/wachiman-workspace/wachiman/bin/wachiman.js" \
  --verifier-model claude-sonnet-5-5 \
  --max-spend-usd 10 \
  --judge-model claude-sonnet-5-5 \
  --judge-max-spend-usd 5 \
  --seed 2026-12-12
```

Or execute each stage individually (`run`, `packets`, `judge`, `judge-cross`, `report`). Existing PR
outputs are kept by default so interrupted runs resume cleanly without re-spending. Outputs:
- `$OUT/report.md` — full Markdown analytics report (mode-separated tables + `escaped` vs `rival-challenge` split + cross-family judge verification + missed-bug backlog)
- `$OUT/analytics.json` — machine-readable JSON for dashboards or trend charts

## Pullfrog BYOK arm (same Claude model, billed API key)

Frozen publication manifests live in [`manifests/`](manifests/) (`2026-12-pub-master-66.tsv` = `2026-12-pub-track3-pullfrog-byok.tsv` [15 dev PRs] + `2026-12-pub-heldout-51.tsv` [51 clean held-out PRs], `0` overlap). Track 3 runs Pullfrog on the
manifest's 15 stratified PRs with the owner's own Anthropic key, one isolated replay repo per source repo
(`<owner>/<prefix><repo>`), so cost and findings compare directly with Wachiman.

```sh
M=2026-12-oss-benchmark/manifests/2026-12-pub-track3-pullfrog-byok.tsv
CLI="bun 2026-12-oss-benchmark/scripts/cli.ts"
$CLI pullfrog-setup --manifest $M --owner <gh-owner> --prefix bench-pf- --out <dir> --public --dry-run   # plan only
$CLI pullfrog-setup --manifest $M --owner <gh-owner> --prefix bench-pf- --out <dir> --public --set-secret ANTHROPIC_API_KEY
$CLI pullfrog-trigger --map <dir>/pullfrog-byok-map.json --mode comment --model anthropic/claude-opus-5-5 --effort high
$CLI pullfrog-harvest --map <dir>/pullfrog-byok-map.json --out <dir>
$CLI packets --manifest $M --out <dir> --extra-bot-dir pullfrog-byok-reviews
$CLI report --out <dir>            # picks up <dir>/pullfrog-byok-runs/summary.json
$CLI pullfrog-cleanup-secrets --map <dir>/pullfrog-byok-map.json
```

Replay repos carry no upstream CI and no commit after `head_sha`; the injected workflow only runs for the owner and the
Pullfrog bot and only receives the Anthropic credentials. `pullfrog-byok` is a separate arm from the live OSS
`pullfrog` (DeepSeek Flash) one.

## Published Baselines & Reports

- [`baseline-2026-12-12.md`](baseline-2026-12-12.md) — Early 8-PR Mode 1 pilot (`v2.0.0-beta.3`) + [`workstreams.md`](workstreams.md)
- [`report-mode2-2026-12-12.md`](report-mode2-2026-12-12.md) — 21-PR Go/Rust + Mode 2 (`escaped` + `rival-challenge`) High-severity benchmark (`v2.0.0-beta.3` vs Wave 1 `61c657e1`, dual-judged by `claude-sonnet-5-5` + `gpt-6.2-sol`)
- [`report-beta4-2026-12-12.md`](report-beta4-2026-12-12.md) — Combined 21-PR validation of `main` (`f96568d1` / `v2.0.0-beta.4` RC: Wave 1 + WS1–WS3, out-of-the-box defaults) vs `v2.0.0-beta.3`, dual-judged (`0 FP` across all 21 PRs on both judges)
- [`report-byop-2026-12-12.md`](report-byop-2026-12-12.md) + [`results-byop-2026-12-12.json`](results-byop-2026-12-12.json) — Bring Your Own Prompt, 21 PRs: Your prompt alone (`$0.08/PR`) vs Your prompt + Wachiman engine (`instead`, `$0.33/PR`) vs Wachiman built-in prompt (`$0.34/PR`) vs Both prompts in parallel (`beside`, `$0.47/PR`), dual-judged, with the independent forensic audit disclosures
- [`report-byok-3way-2026-12-15.md`](report-byok-3way-2026-12-15.md) + [`results-byok-3way-2026-12-15.json`](results-byok-3way-2026-12-15.json) — 15-PR public GitHub Actions BYOK head-to-head (5 Small / 5 Medium / 5 Heavy across 8 OSI repos, 24 public replay repos): Wachiman `v2.0.0-beta.4` Sonnet 5.5 (`$5.21`, `$0.35/PR`) vs Wachiman `v2.0.0-beta.4` Opus 5.5 (`$11.13`, `$0.74/PR`) vs Pullfrog BYOK Opus 5.5 (`$11.66`, `$0.78/PR`), dual-judged (`claude-sonnet-5-5` + `gpt-6.3-astra`, 92% High agreement)
- [`report-byok-4way-v2-beta4-2026-12-16.md`](report-byok-4way-v2-beta4-2026-12-16.md) + [`results-byok-4way-v2-beta4-2026-12-16.json`](results-byok-4way-v2-beta4-2026-12-16.json) — 4-arm `v2.0.0-beta.4` release benchmark (adds `wachiman local` Sonnet 5.5 + managed LSP on Claude Max `$0` API / `$0.382/PR` equiv beside CI Sonnet `$0.347/PR`, CI Opus `$0.742/PR`, Pullfrog BYOK Opus `$0.777/PR`, and live OSS bots; 95 paired findings, 92% High agreement)
- [`report-heldout51-v2-beta4-2026-12-16.md`](report-heldout51-v2-beta4-2026-12-16.md) + [`results-heldout51-v2-beta4-2026-12-16.json`](results-heldout51-v2-beta4-2026-12-16.json) - 51-PR held-out `v2.0.0-beta.4` benchmark (41 Mode 1 + 6 Mode 2a escaped + 4 Mode 2b rival-challenge across 10 public repos, 0 overlap with 15-PR dev set): `wachiman local` Sonnet 5.5 + managed LSP on Claude Max (`$0` API, `$21.39` / `$0.42/PR` list-price equiv) vs live OSS CodeRabbit, Greptile, Cubic, and Pullfrog (`deepseek-v4.1-flash`), dual-judged 51/51 by `claude-sonnet-5-5(high)` + `gemini-4-neon(high)` (158 paired findings, 89% Real-vs-Noise agreement, with full harness-artifact disclosure)

## Tests

```sh
bun test ./2026-12-oss-benchmark/scripts/harness.test.ts
```
