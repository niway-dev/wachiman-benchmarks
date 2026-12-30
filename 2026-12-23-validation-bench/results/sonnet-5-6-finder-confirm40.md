# Sonnet 5.6 with the five questions, on 40 pull requests of `confirm`

**Date:** 2026-12-30. **Engine:** `main` at `22caf873`. **In short: it passed the rule written before the run. It found 41 of 54 severe bugs (P0+P1), and 47.7% of its comments match a known bug, for $0.98 a review.**

This is not a verdict of [PROTOCOL.md](../PROTOCOL.md): it has 40 pull requests and not 128, and no Sonnet 5.6 baseline on them.

| On the same 40 pull requests, one pass each | Severe | All bugs | Comments | Strict precision | $ per review |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Sonnet 5.6, five questions, `22caf873`** | **41 of 54** | **134 of 250** | **262** | **47.7%** | **0.98** |
| Opus 5.5, five questions, `00432913` | 33 of 54 | 102 of 250 | 224 | 43.8% | 1.27 |
| Opus 5.5, six switches, `6f534aaf` | 33 of 54 | 99 of 250 | 161 | 56.5% | 1.80 |
| Opus 5.5, lead and specialists, `27d3179c` | 22 of 54 | 75 of 250 | 147 | 49.7% | 1.67 |

Against the five questions on Opus 5.5, severe bugs go up 14.8 points (95% interval +1.9 to +27.5, by drawing whole pull requests again).

## The rule, written before the run

40 or more of the 54 severe bugs, and strict precision of 45% or more. Both held, the first by one bug.

## How it was run

- `claude-sonnet-5-6`, effort high, with `WACHIMAN_EXP_ONE_READER=finder` and `WACHIMAN_ADAPTIVE_SQUAD=0`: what the engine turns on by itself for Claude Opus. The verifier is Sonnet 5.5, the default.
- The 40 are the ones `confirm-s56` used in [lab-data.md](../lab/lab-data.md), chosen before that run. The benchmark's own matcher graded them. Only counts were read, never a bug or a comment.
- All 40 reviews finished. Median 207 seconds, longest 696. Reviews cost $39.22 and grading $31.13, at list price, on a Claude subscription.

## Limits

- **It does not say how much the five questions add on Sonnet 5.6.** Its earlier default (hunk ledger and specialists) was not run on these pull requests. The nearest comparison is on
  [wachiman-41](../../2026-12-oss-benchmark/report-wachiman41-main-2026-12-28.md), which 5.6 has not seen in training: 19 serious bugs with that default, 21 with the five questions over the code and three other switches. That is small, and one run each.
- **Sonnet 5.6 may have seen some of these pull requests in training**, so part of its distance from Opus 5.5 can be that. The benchmark's figures for 5.6 are not a published score.
- One pass. A severe bug more or less is chance.
- These 40 were used by earlier trials for counts. They stay unread.
