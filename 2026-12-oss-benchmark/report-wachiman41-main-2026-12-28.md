# Wachiman `main` on wachiman-41

**Date:** 2026-12-28. **Engine:** `main` at `6f534aaf`. **Set:** [wachiman-41](wachiman-41.md), 41 public pull requests. **Data:** [`results-wachiman41-main-2026-12-28.json`](results-wachiman41-main-2026-12-28.json).

**In short: with Sonnet 5.6, `main` finds about as many serious bugs as beta 4, and its switches add a few.** Both judges accept 19 without switches, 21 with five, 22 with all six, and
20 for beta 4. One run each, so these differences do not show that one version is better. The second look costs 25% more, and no serious bug that both judges accept came from it.

## Sonnet 5.6, four versions judged together

| Version | Serious, both judges | Sonnet 5.5 judge | Gemini 4 Neon judge | Findings | $ per review | Median seconds |
| --- | --- | --- | --- | --- | --- | --- |
| main, six switches | 22 | 23 | 65 | 140 | 0.90 | 198 |
| main, five switches (no second look) | 21 | 22 | 64 | 130 | 0.72 | 167 |
| main, no switches | 19 | 20 | 56 | 96 | 0.67 | 166 |
| v2.0.0-beta.4 | 20 | 21 | 49 | 97 | 0.67 | 155 |

"Serious" is a distinct bug rated `real-critical` or `real-important`. "Both judges" counts it only when the two agree.

- From no switches to six: 3 gained, none lost. From beta 4 to six: 2 gained, none lost. From beta 4 to `main` without switches: 2 gained, 3 lost.
- **The second look ran on 28 of the 41**, proposed 14 findings and logged $7.05. None of the serious bugs both judges accept came from it. So the step from 21 to 22 is not its work.
- False positives, with the six switches: 0 for one judge and 1 for the other, of 140 findings.

## Against the tools that reviewed live

Only on the pull requests each tool reviewed. Each cell is both judges, then Sonnet 5.5, then Gemini 4 Neon.

| Tool | Pull requests | The tool | `main`, six switches | `main`, no switches |
| --- | --- | --- | --- | --- |
| CodeRabbit | 21 | 7 (7, 20) | 13 (13, 35) | 12 (12, 30) |
| Greptile | 9 | 3 (3, 5) | 6 (6, 15) | 4 (4, 10) |
| Cubic | 9 | 1 (1, 6) | 2 (3, 14) | 2 (3, 14) |
| Pullfrog | 5 | 0 (0, 0) | 1 (1, 2) | 1 (1, 4) |

These tools do not say which model they use, so this compares products and not models.

## Sonnet 5.5, the default model

Judged in another round, together with the Sonnet 5.6 versions:

| Version | Serious, both judges | Sonnet 5.5 judge | Gemini 4 Neon judge | Findings | $ per review | Median seconds |
| --- | --- | --- | --- | --- | --- | --- |
| main, six switches | 15 | 16 | 35 | 76 | 0.58 | 116 |
| v2.0.0-beta.4 | 13 | 13 | 26 | 64 | 0.43 | 96 |

3 gained, 1 lost, 36% dearer. In that same round the six switches on Sonnet 5.6 got 25: the model changes more than the switches do.

## How it was run

- `wachiman local` on two-commit snapshots, on a Claude subscription. Prices are list prices. Effort `high`. For `main` on Sonnet 5.6 the verifier is Sonnet 5.6 too.
- Six switches: `WACHIMAN_EXP_ONE_READER=code-first`, `WACHIMAN_EXP_CALLEE_BODIES`, `WACHIMAN_EXP_ENCLOSING_CODE`, `WACHIMAN_EXP_VERIFY_EVIDENCE`, `WACHIMAN_EXP_SECOND_LOOK`,
  `WACHIMAN_EXP_SECOND_LOOK_DEPS`. "Five" leaves out the second look.
- Two blind judges: `claude-sonnet-5-5` high and `gemini-4-neon` high. Every version in a table was judged in the same packets.

## Limits

- One run of each version. **The judges move too:** the six switches on Sonnet 5.6 got 25 in one round of judging and 22 in the other, from the same reviews. Compare only inside one table.
- The set is small, above all for Greptile, Cubic and Pullfrog.
- Two defects of the snapshots listed in [wachiman-41](wachiman-41.md#limits) are still there, the same for every version.
- The Sonnet judge is of the same family as the reviewer.
