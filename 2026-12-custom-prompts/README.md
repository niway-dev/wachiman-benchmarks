# Custom review prompts versus Wachiman, with cost and a three-phase variant

Tracker: niway-dev/wachiman-benchmarks issue 66. Engine: [niway-dev/wachiman](https://github.com/niway-dev/wachiman) 1.24.0 (the lean-patrol arms E0 to E3 use a development copy of the engine).

## In one minute

**Question.** Does a repository's own review prompt help Wachiman, can the same prompt alone (plain Claude Code, same model) do the job, and what does each cost?

**Answer.**
- On the planted-bug demo every arm caught 4 of 4 with no false positive. That makes the demo a regression alarm. It says nothing about review quality.
- On 3 hard cases (3 runs each), Wachiman's measured advantage is that it removes false positives. It does not find more. The prompt alone found about as many real and minor issues for about half the cost, but 9 of its 41 findings were false.
- Adding a cheap filter and Wachiman's verifier after the prompt removed most false findings at a higher cost than Wachiman alone.
- A single run misses a lot. Different runs find different things, so combining passes is the clearest lever for finding more.

Hard cases, 3 cases x 3 runs per arm. "Distinct" counts each (case, cluster) once across the runs of an arm. Real and minor come from a blind LLM judge.

| Arm | What it is | Runs | USD per run | Distinct real | Distinct minor | False findings (distinct) |
|---|---|---|---|---|---|---|
| A | Installed Wachiman, no focus file | 9 | 0.39 | 2 | 9 | 0 |
| C-dev-isolated | Dev prompt alone, plain Claude Code | 9 | 0.21 | 2 | 12 | 9 (6), plus 2 unverifiable |
| 3P | Dev prompt, Haiku filter, engine verifier | 9 | 0.58 | 1 shown + 2 in collapsed tail | 8 shown + 5 in tail | 0 shown, 3 in tail |
| V-all | Dev prompt, then verifier on every finding | 8 of 9 | 0.64 | 2 | 10 | 2 (2) |
| E0 | Lean-patrol engine copy, no experiment | 9 | 0.32 | 1 | 6 | 2 (2) |
| E1 | E0 + targeted reads | 9 | 0.29 | 1 | 2 | 1 (1) |
| E2 | E0 + targeted reads + lean instructions | 9 | 0.22 | 1 | 3 | 1 (1) |
| E3 | E0 + lean instructions only | 9 | 0.36 | 2 | 5 | 2 (1) |

Demo-shop, 5 scenarios (4 planted bugs, 1 clean refactor), one run per arm: A, B-dev, B-std, C-dev-isolated and C-std-isolated all caught 4/4 with 0 false. A costs $0.29 in total, C-dev-isolated $0.18.

## Findings

1. **Demo-shop does not separate arms.** All arms caught 4/4 and none raised a medium-or-higher finding on the clean refactor (`judging/balance.tsv`; E1 and E2 also 4/4 in the verdicts). Use it to detect a regression, not to claim quality.
2. **Hard cases: A versus the prompt alone.** A: $0.39 per run, 2 distinct real, 9 distinct minor, 0 false. C-dev-isolated: $0.21 per run, 2 real, 12 minor, 9 false items (6 distinct) and 2 unverifiable. Only 1 of the 10 known defects of `ao-9055` and neither t3 golden was named by any arm (`results.tsv`).
3. **Three-phase (dev prompt, Haiku R1 filter, engine verifier on Opus 5.5).** 3P costs $0.58 per run and V-all $0.64 per run. V-all covers 8 of 9 runs: the 9th (`t3-detach-session` r3) was never run, because the previous call cost $0.75 and tripped the $0.60 per-call gate. On the 8 runs the verifier removed 7 of the 9 false findings, dropped no real finding and dropped 2 real-minor items. The Haiku scorer answered "the claim cannot be judged from the code shown" on 25 of 41 candidates, which pushed 2 real findings into the 3P tail, where they are shown collapsed and never verified.
4. **Lean-patrol experiments.** E1 (targeted reads) and E2 (targeted reads plus lean instructions) are cheaper than E0 and lose minor findings (2 and 3 distinct against 6). E3 (lean instructions only) costs more than E0 ($0.36 against $0.32) and kept 5 distinct minor. A costs 19% more than E0 ($0.39 against $0.32) and the cause is unexplained, so a saving under about 20% is noise. A had 0 false findings in 9 runs and E0 had 2, also unexplained.
5. **Recall across runs.** 20 distinct (case, cluster) real or real-minor findings were found by any arm. Counting the three cases of one repeat as one pass:

   | Combination | Distinct found |
   |---|---|
   | One A pass | 4 to 6 |
   | Two A passes | 8 to 9 |
   | Three A passes | 11 |
   | One A pass plus one C-dev-isolated pass of the same repeat | 9 to 10 |
   | A and C-dev-isolated over all runs | 16 |

   Single runs vary a lot, and a second pass adds more than any prompt change measured here.
6. **Invalid runs.** The first C runs (C-dev, C-std, "contaminated") loaded the owner's global configuration and are excluded from every table above and from the pool. Nothing in this folder compares their cost.

## Limits

- 3 hard cases, 3 runs per arm (B-dev, B-std, D and D-dev have 1 run per case). Small counts, wide variance.
- One LLM judge, blind to arm. Cluster labels were assigned per judging batch and not cross-checked between batches, so "distinct" counts can be off by a few.
- Costs are API-equivalent estimates (`execution.costUsdEstimate` for Wachiman, `total_cost_usd` for Claude Code), not billed amounts.
- V-all covers 8 of 9 runs, so its totals are not directly comparable with 9-run arms.
- E arms ran on a development copy of the engine, not on the installed 1.24.0.
- Distinct counts in the three-phase buckets can overlap between buckets.

## Arms
| Arm | Runs |
|---|---|
| A | `wachiman local`, no focus file |
| B-dev / B-std | `wachiman local`, `prompts/dev.md` / `prompts/standards.md` committed as `.github/wachiman.md` at the base (merge-base) |
| C-dev-isolated / C-std-isolated | `claude -p` in the checkout at head with the same prompt file, claude-sonnet-5-5, effort high, `--max-budget-usd 3`, isolated like the engine: `--restricted --strict-mcp-config --tools Read,Grep,Glob,Bash` (Bash limited to git diff/log/show), an engine-style settings file (`scripts/c-isolated.settings.json`), `--disable-slash-commands`, `--no-session-persistence`, small-model env set to Sonnet. Output English, `modelUsage` only claude-sonnet-5-5 |
| C-dev / C-std (CONTAMINATED) | the first C runs: owner's global CLAUDE.md, rules, hooks and skills were loaded, a Haiku sub-call ran, some output in Spanish. Kept, not valid for cost comparison |

Wachiman 1.24.0, Claude Code 2.1.336, model claude-sonnet-5-5 at effort high, local defaults (`verify: off`, budget $3), profile `personal` (external). Demo-shop baseline `baseline-v2` has no CLAUDE.md, AGENTS.md or wachiman.md. The agent-orchestrator base has AGENTS.md and CLAUDE.md (same in every arm).

Other arms: D and D-dev run `wachiman local --mode detective` on the A and B-dev repos. E0 to E3 run a development copy of the engine on the A repo with `WACHIMAN_EXPERIMENT` unset (E0), `targeted-reads` (E1), `targeted-reads,lean-instructions` (E2) or `lean-instructions` (E3). 3P and V-all are post-processing of the C-dev-isolated findings (see Findings 3 and How to rerun), not new reviews.

## Cases
- demo-shop (`set=demo-shop`): s-001 (boundary), s-008 (access), s-027 (race), s-009 (design, derived state), s-012 (clean refactor, FP check). Key: the scenario `key.yml`.
- hard (`set=hard`), see `hard-cases.tsv`:
  - `ao-9055`: agent-orchestrator PR 9055, range of events 9055-r1 base to 9055-r5 head (the whole PR). Chosen because the 10 CodeRabbit-only defects (`coderabbit-only-why.tsv`) are spread over reviews r1, r2, r4 and r5; the first event alone holds only 5 of them. Key: those 10 rows.
  - `t3-git-timeout`: `git-timeout-no-force-kill-permit-leak` (replay-shortlist #2). Golden in `t3code/cases.tsv`.
  - `t3-detach-session`: `detach-session-strands-pending-approval` (replay-shortlist #3). Chosen because it is an escaped case with no bot comment and the judge experiment records every judge catching only the ssh-stale-pid case on the first 7 escaped cases. Not found in `history.md` by name, so "missed in every recorded run" rests on that sentence.


## Scoring
Blind judging: `scripts/pool.py` pools every finding with a shuffled id, a judge labels each as real, real-minor, style, false or unverifiable and gives a cluster, and `scripts/balance.py` joins the verdicts with the pool key and `runs/costs.tsv`. The judge never sees the arm.

Caught = a finding names the key's cause in the key's file (demo-shop: lines within +-10). A finding in the right file about another cause is not caught. FP (s-012 only) = medium or higher (Wachiman blocker/fix; C high/medium). Standards findings = style, patterns, naming, docs/comments, commit messages. Hard cases: caught = key items named (10 for ao-9055, 1 for each t3 case). A key item named only in passing inside a finding about something else is counted and flagged in `note`. Wachiman cost = `execution.costUsdEstimate`; C cost = `total_cost_usd`. No run hit its budget cap.

## Pitch matrix: one command
This rerun compares the plain Claude Code arm with the five Wachiman arms of the pitch. Run it in this folder, from a checkout where the engine's `bin/wachiman` is the one to measure (or put `wachiman` on PATH):

```
scripts/rerun.sh --label <label> --wachiman /path/to/wachiman/bin/wachiman --arms C-dev-isolated,W-own-instead,W-own-instead-vsonnet,W-own-beside,W-default-graph,W-default-v2 --repeats 3 --budget <usd>
```

| Arm | What it runs |
|---|---|
| `C-dev-isolated` | `claude -p` with `prompts/dev.md`, alone (the baseline arm, unchanged) |
| `W-own-instead` | `wachiman local --prompt prompts/dev.md --prompt-runs instead` |
| `W-own-instead-vsonnet` | `W-own-instead` plus `--verify`, with the verifier on `claude-sonnet-5-5` |
| `W-own-beside` | `wachiman local --prompt prompts/dev.md --prompt-runs beside` |
| `W-default-graph` | Wachiman's default patrol |
| `W-default-v2` | `--mode patrol-v2` |

All five Wachiman arms run with `WACHIMAN_CONTEXT_GRAPH=1` and `--result-version 2`, so each finding keeps its `sources`, and `patrol-v2` keeps its `hunkLedger`. The verifier model comes from `WACHIMAN_VERIFIER_MODEL`, because the engine has no `--verifier-model` flag. The `--prompt` file is read from this folder, so the engine sees the same prompt in every run.

Before you spend:
- Run the same command with `--dry-run` first. It spends nothing, but it prices only `C-dev-isolated`: the Wachiman arms have no baseline cost, so the estimate leaves them out. Measure one or two cases, then set `--budget` from what they cost. The default budget of 15 USD stops the matrix before it completes.
- A stopped run is safe to resume: rerun the same command with the same `--label`, and finished runs are skipped.
- The engine flags used here were on the engine's `origin/main` when this section was written (2026-12-06): `--prompt`, `--prompt-runs`, `--result-version`, `--verify`, `--mode patrol-v2` and `WACHIMAN_CONTEXT_GRAPH`. Costs are API-equivalent estimates, as elsewhere in this folder.

## How to rerun
One command reruns the arms, judges the findings with a scripted judge, scores the keys and prints a comparison with the baseline above:

```
scripts/rerun.sh --label v1.25.0 --wachiman /path/to/wachiman/bin/wachiman --arms A,C-dev-isolated --repeats 3 --budget 15
scripts/rerun.sh --label v1.25.0 --dry-run          # plan and estimated cost, spends nothing
scripts/calibrate-judge.sh --label v1.25.0          # re-judge 30 baseline findings, report agreement
```

| Option | Default | Meaning |
|---|---|---|
| `--label` | required | Name of the run. Output goes to `runs/<label>/`; the baseline under `runs/` is never touched |
| `--wachiman` | `wachiman` on PATH | Command that starts the engine. A local checkout works: `/path/to/wachiman/bin/wachiman` (the launcher the installed command uses) |
| `--arms` | `A` | Comma list of `A`, `B-dev`, `B-std`, `D`, `D-dev`, `C-dev-isolated`, `C-std-isolated`, `E0` to `E3` (E arms need `WACHIMAN_ENGINE_DIR`), and the pitch arms `W-own-instead`, `W-own-instead-vsonnet`, `W-own-beside`, `W-default-graph`, `W-default-v2` (see [Pitch matrix](#pitch-matrix-one-command)) |
| `--repeats` | 3 | Repeats per case and arm |
| `--cases` | all 8 | Comma list of the five demo-shop cases and the three in `hard-cases.tsv` |
| `--work-dir` | `$HOME/.cache/wachiman-bench-tmp/work` | Full clones of the demo-shop and the hard-case sources (`src/`) and the scratch repos (`<label>/`). `TMPDIR` for every run is `$HOME/.cache/wachiman-bench-tmp` (override: `BENCH_TMPDIR`) |
| `--budget` | 15 | USD. No run or judge call starts once runs plus judge spend reach it; a rerun with the same label resumes and skips finished runs |
| `--dry-run` | off | Print the plan and the estimate from baseline per-run costs (about $0.02 per judged finding for the judge) |

Other environment: `BENCH_PROFILE` (Wachiman profile with your own key, default `personal`), `BENCH_CLAUDE_CONFIG_DIR` (Claude Code config dir with your own key, default `$HOME/.claude-personal`), `DEMO_SHOP_URL`.

What it writes to `runs/<label>/`: `<case>/<arm>[.rN].json`, `costs.tsv`, `judge-costs.tsv`, `meta.json` (wachiman `--version`, the git commit and dirty flag of the checkout the command lives in, Claude Code version, model), `judging/` (`pool.tsv`, `pool-key.tsv`, `verdicts.tsv`, ids `n-NNNN`) and `report.md`.

How it judges and scores:
- The judge (`prompts/judge.md`, `claude -p`, claude-sonnet-5-5, isolated like the C arms, your own key) sees the scratch repo at head and one batch of pooled findings per call, never the arm. It gets the baseline cluster names of the case and must reuse one when it is the same defect. `judging/keys/` holds the known defects of the hard cases; the demo-shop key comes from the scenario `key.yml`. The rubric was reconstructed from "Scoring" and the verdict columns, so it is not the original judge.
- Demo-shop: caught = the judge matched the key and the finding is in the key's file within +-10 lines; false positive (s-012) = a medium-or-higher finding. Hard cases: `matches_known` from the judge.
- `report.md` compares, per arm, the baseline limited to the same cases with this label: cost per run, distinct real, real-minor, false, key hits, and recall (mean of one pass against all passes). It reuses `scripts/balance.py`.
- `scripts/calibrate-judge.sh` re-judges a seeded sample of baseline findings and writes the agreement (exact verdict, real-or-minor versus not, same cluster) to `runs/<label>/calibration.md`, which `report.md` includes. Read it before trusting a difference: the baseline verdicts came from another judge setup.

Tests of the pure parts (arguments, plan, budget gate, estimate, judge parsing, scoring, calibration, report join, pitch-arm parsing and report), no spend: `python3 -m unittest discover -s scripts -p 'test_*.py'`. `test_run_arm.py` runs `run-arm.sh` against a stub engine and checks the flags and environment each pitch arm passes.

### Reference: the individual scripts
The command above calls these. Each still works alone (`run-arm.sh` reads `RUNS_DIR`, `WACHIMAN_CMD`, `BENCH_TMPDIR`, `BENCH_PROFILE`, `BENCH_CLAUDE_CONFIG_DIR`).

| Script | What it does | Needs |
|---|---|---|
| `scripts/build-repos.sh <case> <work-dir>` | Builds scratch repos A, B-dev and B-std for one demo-shop case | `DEMO_SHOP`: a wachiman-demo-shop checkout with `origin/scenarios` fetched |
| `scripts/build-hard.sh <case> <src-clone> <work-dir>` | Builds the scratch repos for one hard case from `hard-cases.tsv` | A clone holding the base and head commits of the case |
| `scripts/run-arm.sh <case> <arm> <work-dir> [rN]` | Runs one arm (A, B-dev, B-std, D, D-dev, C-dev-isolated, C-std-isolated, E0 to E3, W-*), appends to `runs/costs.tsv` | `wachiman` on PATH (A to D-dev), a local engine checkout in `WACHIMAN_ENGINE_DIR` (E arms), `claude` with an own-key profile (C arms), `jq` |
| `scripts/c-isolated.settings.json` | Settings file for the isolated C arms | Used by `run-arm.sh` |
| `scripts/run-all.sh <work-dir> [case...]` | Builds and runs the five demo-shop cases | `DEMO_SHOP` |
| `scripts/phase3.sh <hard-work-dir>` | Repeats r2 and r3 for A and C-dev-isolated and runs D and D-dev, with a cost gate ($6 per run, $20 total) | Built hard cases |
| `scripts/phase4.sh <work-dir> <case> <arm:repeat>...` | Runs the E arms with a cost gate ($1.50 per run, $15 total) | Built hard cases, `WACHIMAN_ENGINE_DIR` |
| `scripts/pool.py [--append]` | Builds the blind pool; `--append` adds only new runs | `runs/` |
| `scripts/balance.py` | Per-arm balance from verdicts, key and costs (writes `judging/balance.tsv` when redirected) | Verdicts for every pool item |
| `scripts/usage.py` | Writes `runs/usage.tsv` from the Wachiman stderr logs | `runs/` |
| `scripts/three-phase/candidates.py` | Takes the C-dev-isolated findings of each run as phase 1 candidates | Pool and verdicts |
| `scripts/three-phase/score.py` | Haiku scorer on the "behaves" question, cached in `three-phase/scores.json` | `claude` own-key profile, scratch checkouts at head |
| `scripts/three-phase/phase2.py`, `r1.py` | Applies the R1 cut (bottom 30% is the tail) per run | `scores.json` |
| `scripts/three-phase/verify.ts`, `run-verify.sh <engine-copy> <hard-work> <3P or V-all>...` | Runs the engine's verifier on 3P or V-all, with a cost gate ($0.60 per call, $8 per job) | `bun`, a scratch copy of the engine source that exports `verifyFindings`, built hard cases |
| `scripts/three-phase/assemble.py` | Writes `three-phase/summary.tsv` and `scoring.tsv` | Verifier output and verdicts |

Without `rerun.sh`, two steps are manual: the judge pass over `judging/new-items*.txt` (write `judging/verdicts-*.tsv`), and the scoring of the key for `results.tsv`. Raw outputs are `runs/<case>/<arm>[.rN].json`. The tests are `scripts/three-phase/test_r1.py` and `test_candidates.py`.
