# Custom review prompts: Wachiman vs prompt alone vs both (phase 1)

Tracker: niway-dev/wachiman-benchmarks issue 66. Phase 1 = the 5 wachiman-demo-shop scenarios, 25 runs.

## Question
Does a repository's own review prompt (`.github/wachiman.md`) help Wachiman find more, does the prompt alone
(plain Claude Code, same model) find as much, and what does each cost?

## Arms
| Arm | Runs |
|---|---|
| A | `wachiman local`, no focus file |
| B-dev / B-std | `wachiman local`, `prompts/dev.md` / `prompts/standards.md` committed as `.github/wachiman.md` at the base (merge-base) |
| C-dev / C-std | `claude -p` in the checkout at head, read-only tools, same prompt file, model claude-sonnet-5-5, effort high, `--max-budget-usd 3` |

Wachiman 1.24.0, Claude Code 2.1.336, model claude-sonnet-5-5 at effort high (engine defaults; the demo-shop `.wachiman.yml` sets neither). Wachiman ran with its local defaults (`verify: off`, budget $3), profile `personal` (external). Baseline `baseline-v2` has no CLAUDE.md, AGENTS.md or wachiman.md; its `.wachiman.yml` is identical across arms.

## Cases
s-001 (boundary), s-008 (access), s-027 (race), s-009 (design, derived state), s-012 (clean refactor, false-positive check).

## Rerun
```sh
export DEMO_SHOP=<path to wachiman-demo-shop checkout, with origin/scenarios fetched>
scripts/run-all.sh <scratch-dir> [case...]   # scripts/build-repos.sh builds scratch repos, scripts/run-arm.sh runs each arm
```
Cost per run is appended to `runs/costs.tsv`; raw outputs are `runs/<case>/<arm>.json` (+ `.stderr.log`). Scoring is manual against `key.yml`, into `results.tsv`.

## Scoring rules
Caught = a finding names the key's cause in the key's file, lines within +-10. FP (s-012 only) = findings of medium or higher (Wachiman blocker/fix; C high/medium). Standards findings = findings about style, patterns, naming, docs/comments, commit messages (Wachiman topics docs and cleanup, except where the cleanup finding is the key defect). Wachiman cost = `execution.costUsdEstimate`; C cost = `total_cost_usd`.

## Results
| case | arm | caught | FP | std | total | cost USD |
|---|---|---|---|---|---|---|
| s-001 | A | yes | - | 1 | 2 | 0.0481 |
| s-001 | B-dev | yes | - | 0 | 1 | 0.0472 |
| s-001 | B-std | yes | - | 0 | 1 | 0.0445 |
| s-001 | C-dev | yes | - | 0 | 1 | 0.1904 |
| s-001 | C-std | yes | - | 2 | 3 | 0.1794 |
| s-008 | A | yes | - | 0 | 1 | 0.0484 |
| s-008 | B-dev | yes | - | 0 | 1 | 0.0471 |
| s-008 | B-std | yes | - | 0 | 1 | 0.0620 |
| s-008 | C-dev | yes | - | 0 | 1 | 0.1848 |
| s-008 | C-std | yes | - | 2 | 4 | 0.1902 |
| s-027 | A | yes | - | 0 | 3 | 0.1162 |
| s-027 | B-dev | yes | - | 1 | 3 | 0.0700 |
| s-027 | B-std | yes | - | 2 | 4 | 0.0738 |
| s-027 | C-dev | yes | - | 0 | 3 | 0.2091 |
| s-027 | C-std | yes | - | 5 | 7 | 0.1774 |
| s-009 | A | yes | - | 0 | 1 | 0.0395 |
| s-009 | B-dev | yes | - | 0 | 1 | 0.0398 |
| s-009 | B-std | yes | - | 0 | 1 | 0.0408 |
| s-009 | C-dev | yes | - | 0 | 1 | 0.1949 |
| s-009 | C-std | yes | - | 1 | 2 | 0.1781 |
| s-012 | A | n/a | 0 | 0 | 0 | 0.0387 |
| s-012 | B-dev | n/a | 0 | 0 | 0 | 0.0378 |
| s-012 | B-std | n/a | 0 | 0 | 0 | 0.0373 |
| s-012 | C-dev | n/a | 0 | 0 | 0 | 0.1569 |
| s-012 | C-std | n/a | 0 | 3 | 3 | 0.1647 |

## Totals
| Arm | cost USD | caught | cost per caught |
|---|---|---|---|
| A | 0.2909 | 4/4 | 0.0727 |
| B-dev | 0.2419 | 4/4 | 0.0605 |
| B-std | 0.2585 | 4/4 | 0.0646 |
| C-dev | 0.9362 | 4/4 | 0.2340 |
| C-std | 0.8898 | 4/4 | 0.2225 |

## Caveats
- One run per arm and case. Every arm caught all 4 planted defects and none raised a medium-or-higher false positive on s-012, so recall does not differ on this set; arms differ in cost and in noise (standards findings).
- C ran with `CLAUDE_CONFIG_DIR=~/.claude-personal`: the owner's global CLAUDE.md, rules, hooks and skills were loaded (several C answers came in Spanish; the model list shows a Haiku sub-call). Wachiman passes `--restricted --strict-mcp-config --tools`; C did not. C cost is inflated by that context and C is not isolated like Wachiman.
- Wachiman prints no line confirming the focus file was read. Evidence: `instructionChanges.baseSha` in the B output equals the commit that adds the file.

## Phase 2, step 1: C rerun isolated (demo-shop)
`C-dev-isolated` / `C-std-isolated` mirror the engine's own isolation (`--restricted --strict-mcp-config --tools Read,Grep,Glob,Bash`, an engine-style `--settings` file, `--disable-slash-commands`, `--no-session-persistence`, small-model env set to Sonnet). Output is English and `modelUsage` lists only claude-sonnet-5-5. The first C runs are kept and marked `-contaminated` in `results.tsv`. Isolated totals: C-dev 0.1772 and C-std 0.2160 USD, 4/4 caught each (cost per caught 0.0443 and 0.0540).
