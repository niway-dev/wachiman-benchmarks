# Rerun smoke-1.24.0 against the baseline

- Engine: `wachiman`, version 1.24.0, commit e51522eb85
- Arms: A. Cases: s-001, t3-git-timeout. Repeats: 1. Model claude-sonnet-5-5, effort high.
- Spend: $0.61 of a $3.50 budget (runs and judge).
- Baseline: engine 1.24.0 (the numbers in the README), limited to the same arms and cases as this run. The baseline has 1 run per case for demo-shop and up to 3 for the hard cases, so counts of runs differ unless you rerun with the same repeats.

## Comparison

| Set | Arm | Cost/run baseline | Cost/run smoke-1.24.0 | Runs (base / new) | Distinct real (base / new) | Distinct real-minor (base / new) | False items (base / new) | Key hits (base / new) | Recall, 1 pass (base / new) | Recall, all passes (base / new) |
|---|---|---|---|---|---|---|---|---|---|---|
| demo | A | 0.05 | 0.06 | 1 / 1 | 1 / 1 | 0 / 0 | 0 / 0 | 1 / 1 | 1.0 / 1.0 | 1 / 1 |
| hard | A | 0.36 | 0.35 | 3 / 1 | 1 / 0 | 2 / 2 | 0 / 0 | 0 / 0 | 1.7 / 2.0 | 3 / 2 |

Distinct counts are (case, cluster) pairs. Recall, 1 pass is the mean over single repeats (one repeat of every case) of distinct real or real-minor clusters; all passes is the union over the repeats. Key hits come from the judge's `matches_known` column. Cost is per run, API-equivalent, judge excluded.

## Demo-shop key (key.yml, file and lines +-10)

| Case | Arm | Repeat | Kind | Caught | Medium-or-higher findings on a clean change |
|---|---|---|---|---|---|
| s-001 | A | r1 | defect | yes | - |

## Judge calibration

The baseline verdicts came from a different judge setup, so the scripted judge was re-run on a fixed random sample of baseline items (seed 66, 10 sampled over s-001, t3-git-timeout, spread over cases and verdicts) and compared with the baseline verdicts.

| Measure | Agreement |
|---|---|
| Exact verdict | 8/10 (80%) |
| Real or real-minor versus not | 10/10 (100%) |
| Same cluster, where both say real or real-minor | 5/5 (100%) |

Items judged 10 of 10 sampled. Judge spend $0.12. The baseline cluster names of the case were given to the judge, as in a rerun, so cluster agreement measures reuse, not independent naming.
