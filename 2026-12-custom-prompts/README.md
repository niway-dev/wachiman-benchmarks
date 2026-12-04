# Custom review prompts: Wachiman vs prompt alone vs both

Tracker: niway-dev/wachiman-benchmarks issue 66. Phase 1 and the isolated rerun: 5 wachiman-demo-shop scenarios. Phase 2: 3 hard cases Wachiman misses.

## Question
Does a repository's own review prompt (`.github/wachiman.md`) help Wachiman find more, does the prompt alone (plain Claude Code, same model) find as much, and what does each cost?

## Arms
| Arm | Runs |
|---|---|
| A | `wachiman local`, no focus file |
| B-dev / B-std | `wachiman local`, `prompts/dev.md` / `prompts/standards.md` committed as `.github/wachiman.md` at the base (merge-base) |
| C-dev-isolated / C-std-isolated | `claude -p` in the checkout at head with the same prompt file, claude-sonnet-5-5, effort high, `--max-budget-usd 3`, isolated like the engine: `--restricted --strict-mcp-config --tools Read,Grep,Glob,Bash` (Bash limited to git diff/log/show), an engine-style settings file (`scripts/c-isolated.settings.json`), `--disable-slash-commands`, `--no-session-persistence`, small-model env set to Sonnet. Output English, `modelUsage` only claude-sonnet-5-5 |
| C-dev / C-std (CONTAMINATED) | the first C runs: owner's global CLAUDE.md, rules, hooks and skills were loaded, a Haiku sub-call ran, some output in Spanish. Kept, not valid for cost comparison |

Wachiman 1.24.0, Claude Code 2.1.336, model claude-sonnet-5-5 at effort high, local defaults (`verify: off`, budget $3), profile `personal` (external). Demo-shop baseline `baseline-v2` has no CLAUDE.md, AGENTS.md or wachiman.md. The agent-orchestrator base has AGENTS.md and CLAUDE.md (same in every arm).

## Cases
- demo-shop (`set=demo-shop`): s-001 (boundary), s-008 (access), s-027 (race), s-009 (design, derived state), s-012 (clean refactor, FP check). Key: the scenario `key.yml`.
- hard (`set=hard`), see `hard-cases.tsv`:
  - `ao-9055`: agent-orchestrator PR 9055, range of events 9055-r1 base to 9055-r5 head (the whole PR). Chosen because the 10 CodeRabbit-only defects (`coderabbit-only-why.tsv`) are spread over reviews r1, r2, r4 and r5; the first event alone holds only 5 of them. Key: those 10 rows.
  - `t3-git-timeout`: `git-timeout-no-force-kill-permit-leak` (replay-shortlist #2). Golden in `t3code/cases.tsv`.
  - `t3-detach-session`: `detach-session-strands-pending-approval` (replay-shortlist #3). Chosen because it is an escaped case with no bot comment and the judge experiment records every judge catching only the ssh-stale-pid case on the first 7 escaped cases. Not found in `history.md` by name, so "missed in every recorded run" rests on that sentence.

## Rerun
```sh
export DEMO_SHOP=<wachiman-demo-shop checkout with origin/scenarios fetched>
scripts/run-all.sh <scratch-dir> [case...]                 # demo-shop: build-repos.sh then run-arm.sh for A B-dev B-std C-dev C-std
scripts/build-hard.sh <case-id> <src-clone> <scratch-dir>   # hard cases; src-clone holds base and head (see hard-cases.tsv)
scripts/run-arm.sh <case> <A|B-dev|B-std|C-dev-isolated|C-std-isolated> <scratch-dir>/work   # one arm
```
Cost per run goes to `runs/costs.tsv`; raw outputs are `runs/<case>/<arm>.json` (+ `.stderr.log`). Scoring is manual into `results.tsv`.

## Scoring rules
Caught = a finding names the key's cause in the key's file (demo-shop: lines within +-10). A finding in the right file about another cause is not caught. FP (s-012 only) = medium or higher (Wachiman blocker/fix; C high/medium). Standards findings = style, patterns, naming, docs/comments, commit messages. Hard cases: caught = key items named (10 for ao-9055, 1 for each t3 case). A key item named only in passing inside a finding about something else is counted and flagged in `note`. Wachiman cost = `execution.costUsdEstimate`; C cost = `total_cost_usd`. No run hit its budget cap.

## Results: demo-shop
| case | arm | caught | FP | std | total | cost USD |
|---|---|---|---|---|---|---|
| s-001 | A | yes | - | 1 | 2 | 0.0481 |
| s-001 | B-dev | yes | - | 0 | 1 | 0.0472 |
| s-001 | B-std | yes | - | 0 | 1 | 0.0445 |
| s-001 | C-dev (CONTAMINATED) | yes | - | 0 | 1 | 0.1904 |
| s-001 | C-std (CONTAMINATED) | yes | - | 2 | 3 | 0.1794 |
| s-008 | A | yes | - | 0 | 1 | 0.0484 |
| s-008 | B-dev | yes | - | 0 | 1 | 0.0471 |
| s-008 | B-std | yes | - | 0 | 1 | 0.0620 |
| s-008 | C-dev (CONTAMINATED) | yes | - | 0 | 1 | 0.1848 |
| s-008 | C-std (CONTAMINATED) | yes | - | 2 | 4 | 0.1902 |
| s-027 | A | yes | - | 0 | 3 | 0.1162 |
| s-027 | B-dev | yes | - | 1 | 3 | 0.0700 |
| s-027 | B-std | yes | - | 2 | 4 | 0.0738 |
| s-027 | C-dev (CONTAMINATED) | yes | - | 0 | 3 | 0.2091 |
| s-027 | C-std (CONTAMINATED) | yes | - | 5 | 7 | 0.1774 |
| s-009 | A | yes | - | 0 | 1 | 0.0395 |
| s-009 | B-dev | yes | - | 0 | 1 | 0.0398 |
| s-009 | B-std | yes | - | 0 | 1 | 0.0408 |
| s-009 | C-dev (CONTAMINATED) | yes | - | 0 | 1 | 0.1949 |
| s-009 | C-std (CONTAMINATED) | yes | - | 1 | 2 | 0.1781 |
| s-012 | A | n/a | 0 | 0 | 0 | 0.0387 |
| s-012 | B-dev | n/a | 0 | 0 | 0 | 0.0378 |
| s-012 | B-std | n/a | 0 | 0 | 0 | 0.0373 |
| s-012 | C-dev (CONTAMINATED) | n/a | 0 | 0 | 0 | 0.1569 |
| s-012 | C-std (CONTAMINATED) | n/a | 0 | 3 | 3 | 0.1647 |
| s-001 | C-dev-isolated | yes | - | 0 | 1 | 0.0342 |
| s-001 | C-std-isolated | yes | - | 1 | 2 | 0.0419 |
| s-008 | C-dev-isolated | yes | - | 0 | 1 | 0.0420 |
| s-008 | C-std-isolated | yes | - | 1 | 2 | 0.0318 |
| s-027 | C-dev-isolated | yes | - | 0 | 3 | 0.0423 |
| s-027 | C-std-isolated | yes | - | 4 | 7 | 0.0680 |
| s-009 | C-dev-isolated | yes | - | 0 | 1 | 0.0296 |
| s-009 | C-std-isolated | yes | - | 2 | 3 | 0.0396 |
| s-012 | C-dev-isolated | n/a | 0 | 0 | 0 | 0.0291 |
| s-012 | C-std-isolated | n/a | 0 | 3 | 3 | 0.0347 |

| arm | cost USD | caught | cost per caught |
|---|---|---|---|
| A | 0.2909 | 4/4 | 0.0727 |
| B-dev | 0.2419 | 4/4 | 0.0605 |
| B-std | 0.2584 | 4/4 | 0.0646 |
| C-dev (CONTAMINATED) | 0.9361 | 4/4 | 0.2340 |
| C-std (CONTAMINATED) | 0.8898 | 4/4 | 0.2225 |
| C-dev-isolated | 0.1772 | 4/4 | 0.0443 |
| C-std-isolated | 0.2160 | 4/4 | 0.0540 |

## Results: hard cases (caught of key)
| case | arm | caught | FP | std | total | cost USD |
|---|---|---|---|---|---|---|
| ao-9055 | A | 1/10 | - | 1 | 3 | 0.4370 |
| ao-9055 | B-dev | 1/10 | - | 0 | 2 | 0.5429 |
| ao-9055 | B-std | 1/10 | - | 1 | 3 | 0.3827 |
| ao-9055 | C-dev-isolated | 1/10 | - | 0 | 5 | 0.2031 |
| ao-9055 | C-std-isolated | 0/10 | - | 7 | 9 | 0.0841 |
| t3-git-timeout | A | 0/1 | - | 2 | 3 | 0.3422 |
| t3-git-timeout | B-dev | 0/1 | - | 1 | 3 | 0.3680 |
| t3-git-timeout | B-std | 0/1 | - | 3 | 4 | 0.3150 |
| t3-git-timeout | C-dev-isolated | 0/1 | - | 0 | 4 | 0.2237 |
| t3-git-timeout | C-std-isolated | 0/1 | - | 13 | 13 | 0.1144 |
| t3-detach-session | A | 0/1 | - | 0 | 3 | 0.3559 |
| t3-detach-session | B-dev | 0/1 | - | 0 | 2 | 0.3272 |
| t3-detach-session | B-std | 0/1 | - | 0 | 2 | 0.2919 |
| t3-detach-session | C-dev-isolated | 0/1 | - | 0 | 5 | 0.1440 |
| t3-detach-session | C-std-isolated | 0/1 | - | 12 | 13 | 0.0828 |

| arm | cost USD | caught | cost per caught |
|---|---|---|---|
| A | 1.1351 | 1/12 | 1.1351 |
| B-dev | 1.2381 | 1/12 | 1.2381 |
| B-std | 0.9896 | 1/12 | 0.9896 |
| C-dev-isolated | 0.5708 | 1/12 | 0.5708 |
| C-std-isolated | 0.2813 | 0/12 | none caught |

## Caveats
- One run per arm and case. On demo-shop every arm caught all 4 planted defects and none raised a medium-or-higher FP; arms differ in cost and noise.
- Hard cases: in each hard case every arm missed almost everything. Only the abort-signal item of PR 9055 was named, by four arms (two of them only in passing). No arm named either t3 golden. The t3 detach case drew near misses from every Wachiman arm and C-dev (same detach shape, but about background-task rosters, not the pending approval).
- Hard-case change is applied as one squashed commit with a neutral message in every arm (one range has a merge commit and B needs the focus commit below the change), so commit history was not visible to any arm.
- Wachiman prints no line confirming the focus file was read; evidence is `instructionChanges.baseSha` equal to the commit that adds it.
- Cost per caught on the hard set is dominated by how little was caught; compare absolute cost instead.
