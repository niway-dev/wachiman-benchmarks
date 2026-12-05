# Held-out test of the frozen noise-filter rules (2026-12-04)

The first experiment (`../README.md`) chose its best rule on two arms (Opus high, Haiku high). Here the rules are applied, frozen, to nine other judged Martian runs that Jev never saw. Nothing was tuned: same `../prompts.json`, same state construction as `../prepare.py`, same Jev model (`jev-1.14.0`), one call per finding.

## Rules (frozen)

- Baseline: severity then confidence. `behaves`: Jev's `behaves` score alone.
- R1: rank(`behaves`) + rank(severity-then-confidence). R2: rank(`behaves` + `importance`) + rank(severity-then-confidence). Exactly as `../analyze.py`; average ranks for ties, ranks computed once per run over all its findings.
- Labels from `martian/analysis/2026-11-11-scorer/scripts/data.py` `build(run)`; findings that matched neither a golden nor a FP are left out of the AUC. HC = High or Critical golden.
- Bootstrap: 1000 draws resampling PRs with replacement (same draws for every run and rule); 95% percentile interval of the AUC difference. Pooled = mean of the per-run AUCs, with the same PR draw applied to all runs (PRs resampled, runs kept).

## Data

| Run | PRs | Findings | Golden findings | HC golden findings | FP | Exact-commit findings |
|---|---|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 50 | 248 | 106 | 48 | 138 | 120 (48%) |
| 11-11-v1.9.0-sonnet-5-5-high | 49 | 304 | 110 | 48 | 190 | 150 (49%) |
| 11-11-v1.9.0-sonnet-5-5-medium | 49 | 201 | 90 | 41 | 107 | 99 (49%) |
| 11-12-v1.9.0-opus-5-5-high-r2 | 50 | 282 | 108 | 49 | 171 | 141 (50%) |
| 11-12-v1.9.0-opus-5-5-high-r3 | 50 | 277 | 105 | 46 | 169 | 139 (50%) |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 50 | 319 | 105 | 48 | 210 | 165 (52%) |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 50 | 327 | 108 | 50 | 217 | 159 (49%) |
| 11-26-v1.22.0-sonnet-5-5-high | 49 | 306 | 110 | 51 | 196 | 159 (52%) |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 49 | 406 | 97 | 42 | 302 | 206 (51%) |

## AUC, all findings: golden against FP

| Run | Baseline | `behaves` | R1 | R2 | R1 - baseline (95% CI) | R2 - baseline (95% CI) |
|---|---|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 0.622 | 0.638 | 0.677 | 0.651 | +0.055 [0.014, 0.107] | +0.029 [-0.004, 0.067] |
| 11-11-v1.9.0-sonnet-5-5-high | 0.665 | 0.723 | 0.750 | 0.734 | +0.085 [0.045, 0.129] | +0.069 [0.029, 0.111] |
| 11-11-v1.9.0-sonnet-5-5-medium | 0.773 | 0.744 | 0.815 | 0.802 | +0.042 [0.004, 0.087] | +0.029 [-0.013, 0.074] |
| 11-12-v1.9.0-opus-5-5-high-r2 | 0.668 | 0.696 | 0.736 | 0.709 | +0.068 [0.033, 0.115] | +0.041 [0.002, 0.085] |
| 11-12-v1.9.0-opus-5-5-high-r3 | 0.679 | 0.709 | 0.741 | 0.718 | +0.062 [0.022, 0.106] | +0.039 [0.007, 0.076] |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 0.698 | 0.723 | 0.756 | 0.742 | +0.058 [0.021, 0.101] | +0.044 [0.006, 0.086] |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 0.684 | 0.727 | 0.753 | 0.747 | +0.069 [0.033, 0.114] | +0.063 [0.027, 0.103] |
| 11-26-v1.22.0-sonnet-5-5-high | 0.674 | 0.713 | 0.743 | 0.728 | +0.069 [0.029, 0.111] | +0.054 [0.013, 0.092] |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 0.653 | 0.728 | 0.739 | 0.709 | +0.086 [0.048, 0.129] | +0.056 [0.017, 0.099] |
| **Pooled** | 0.680 | 0.711 | 0.746 | 0.727 | +0.066 [0.036, 0.1] | +0.047 [0.019, 0.078] |

Runs with R1 above baseline: 9 of 9; R2 above baseline: 9 of 9.

## AUC, all findings: High/Critical golden against FP

| Run | Baseline | `behaves` | R1 | R2 | R1 - baseline (95% CI) | R2 - baseline (95% CI) |
|---|---|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 0.660 | 0.682 | 0.739 | 0.744 | +0.079 [0.021, 0.161] | +0.084 [0.037, 0.149] |
| 11-11-v1.9.0-sonnet-5-5-high | 0.726 | 0.778 | 0.823 | 0.830 | +0.097 [0.044, 0.172] | +0.104 [0.056, 0.169] |
| 11-11-v1.9.0-sonnet-5-5-medium | 0.832 | 0.802 | 0.887 | 0.892 | +0.055 [0.005, 0.12] | +0.060 [0.011, 0.122] |
| 11-12-v1.9.0-opus-5-5-high-r2 | 0.694 | 0.761 | 0.802 | 0.794 | +0.108 [0.057, 0.179] | +0.100 [0.05, 0.159] |
| 11-12-v1.9.0-opus-5-5-high-r3 | 0.722 | 0.746 | 0.798 | 0.804 | +0.076 [0.028, 0.144] | +0.082 [0.043, 0.134] |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 0.729 | 0.757 | 0.795 | 0.812 | +0.066 [0.02, 0.125] | +0.083 [0.044, 0.132] |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 0.727 | 0.787 | 0.821 | 0.832 | +0.094 [0.043, 0.161] | +0.105 [0.057, 0.164] |
| 11-26-v1.22.0-sonnet-5-5-high | 0.728 | 0.754 | 0.800 | 0.803 | +0.072 [0.016, 0.132] | +0.075 [0.035, 0.123] |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 0.699 | 0.711 | 0.750 | 0.776 | +0.051 [0.01, 0.102] | +0.077 [0.039, 0.122] |
| **Pooled** | 0.724 | 0.753 | 0.802 | 0.810 | +0.078 [0.039, 0.134] | +0.086 [0.052, 0.128] |

Runs with R1 above baseline: 9 of 9; R2 above baseline: 9 of 9.

## AUC, only findings whose code came from the exact reviewed commit: golden against FP

| Run | Baseline | `behaves` | R1 | R2 | R1 - baseline (95% CI) | R2 - baseline (95% CI) |
|---|---|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 0.595 | 0.574 | 0.612 | 0.591 | +0.017 [-0.045, 0.101] | -0.004 [-0.051, 0.051] |
| 11-11-v1.9.0-sonnet-5-5-high | 0.660 | 0.700 | 0.733 | 0.711 | +0.073 [0.016, 0.139] | +0.051 [-0.001, 0.107] |
| 11-11-v1.9.0-sonnet-5-5-medium | 0.834 | 0.732 | 0.848 | 0.831 | +0.014 [-0.038, 0.084] | -0.003 [-0.064, 0.063] |
| 11-12-v1.9.0-opus-5-5-high-r2 | 0.628 | 0.696 | 0.718 | 0.681 | +0.090 [0.029, 0.16] | +0.053 [-0.001, 0.107] |
| 11-12-v1.9.0-opus-5-5-high-r3 | 0.663 | 0.680 | 0.713 | 0.689 | +0.050 [-0.007, 0.124] | +0.026 [-0.012, 0.073] |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 0.678 | 0.714 | 0.743 | 0.731 | +0.065 [0.014, 0.114] | +0.053 [0.011, 0.091] |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 0.689 | 0.714 | 0.742 | 0.728 | +0.053 [0.015, 0.097] | +0.039 [0.003, 0.077] |
| 11-26-v1.22.0-sonnet-5-5-high | 0.674 | 0.703 | 0.739 | 0.712 | +0.065 [-0.002, 0.13] | +0.038 [-0.023, 0.095] |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 0.622 | 0.713 | 0.709 | 0.678 | +0.087 [0.042, 0.136] | +0.056 [0.0, 0.115] |
| **Pooled** | 0.671 | 0.692 | 0.728 | 0.706 | +0.057 [0.017, 0.103] | +0.034 [-0.002, 0.07] |

Runs with R1 above baseline: 9 of 9; R2 above baseline: 7 of 9.

## AUC, only findings whose code came from the exact reviewed commit: High/Critical golden against FP

| Run | Baseline | `behaves` | R1 | R2 | R1 - baseline (95% CI) | R2 - baseline (95% CI) |
|---|---|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 0.620 | 0.639 | 0.686 | 0.660 | +0.066 [-0.027, 0.206] | +0.040 [-0.026, 0.129] |
| 11-11-v1.9.0-sonnet-5-5-high | 0.677 | 0.793 | 0.807 | 0.783 | +0.130 [0.057, 0.245] | +0.106 [0.042, 0.203] |
| 11-11-v1.9.0-sonnet-5-5-medium | 0.879 | 0.790 | 0.909 | 0.902 | +0.030 [-0.029, 0.117] | +0.023 [-0.049, 0.105] |
| 11-12-v1.9.0-opus-5-5-high-r2 | 0.651 | 0.786 | 0.804 | 0.759 | +0.153 [0.073, 0.274] | +0.108 [0.048, 0.201] |
| 11-12-v1.9.0-opus-5-5-high-r3 | 0.694 | 0.755 | 0.794 | 0.763 | +0.100 [0.034, 0.224] | +0.069 [0.024, 0.151] |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 0.713 | 0.767 | 0.797 | 0.802 | +0.084 [0.033, 0.161] | +0.089 [0.053, 0.146] |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 0.751 | 0.807 | 0.848 | 0.837 | +0.097 [0.03, 0.206] | +0.086 [0.028, 0.175] |
| 11-26-v1.22.0-sonnet-5-5-high | 0.699 | 0.752 | 0.788 | 0.769 | +0.089 [0.008, 0.182] | +0.070 [0.009, 0.15] |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 0.633 | 0.661 | 0.680 | 0.697 | +0.047 [0.002, 0.105] | +0.064 [0.028, 0.119] |
| **Pooled** | 0.702 | 0.750 | 0.790 | 0.775 | +0.088 [0.033, 0.178] | +0.073 [0.031, 0.138] |

Runs with R1 above baseline: 9 of 9; R2 above baseline: 9 of 9.

## Top-K by R1 against the same K by baseline

Target precision per model family = the best unfiltered precision of that family (opus 45.2%, sonnet 49.0%, haiku 26.4%). It is the best held-out run of the family, or for Opus and Haiku also the first experiment's unfiltered arm when higher (Haiku: 26.4%, from `../results.json`). K is the largest top-K by R1 whose precision reaches the target (the first experiment's crossing rule); the same K is then applied to the baseline. Precision = goldens / (goldens + FP). Ties at the boundary are included pro rata, so baseline counts are expected values under random tie-breaking. The family's own best run needs almost no filtering, so its row is near-trivial.

| Run | Unfiltered: findings, goldens, HC, precision | K | R1: goldens, HC, precision | Baseline same K: goldens, HC, precision |
|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 248, 114, 50, 45.2% | 247 | 114, 50, 45.4% | 114.0, 50.0, 45.4% |
| 11-11-v1.9.0-sonnet-5-5-high | 304, 122, 52, 39.1% | 219 | 112, 51, 49.1% | 99.4, 44.9, 43.9% |
| 11-11-v1.9.0-sonnet-5-5-medium | 201, 103, 44, 49.0% | 200 | 103, 44, 49.3% | 102.8, 43.9, 49.2% |
| 11-12-v1.9.0-opus-5-5-high-r2 | 282, 117, 52, 40.6% | 239 | 111, 51, 45.3% | 105.1, 46.6, 43.0% |
| 11-12-v1.9.0-opus-5-5-high-r3 | 277, 112, 48, 39.9% | 234 | 108, 48, 45.4% | 103.2, 44.7, 43.5% |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 319, 117, 52, 35.8% | 188 | 95, 45, 49.2% | 88.1, 40.8, 45.2% |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 327, 123, 54, 36.2% | 209 | 109, 52, 49.1% | 94.4, 43.1, 43.0% |
| 11-26-v1.22.0-sonnet-5-5-high | 306, 121, 54, 38.2% | 202 | 104, 49, 49.1% | 95.8, 45.0, 45.2% |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 406, 106, 45, 26.0% | 396 | 105, 45, 26.4% | 103.4, 43.9, 26.0% |

## Jev cost

| Run | Billed input tokens | Per finding | Per PR | USD |
|---|---|---|---|---|
| 11-11-v1.9.0-opus-5-5-medium | 394,946 | 1,593 | 7,899 | 0.0166 |
| 11-11-v1.9.0-sonnet-5-5-high | 497,662 | 1,637 | 10,156 | 0.0209 |
| 11-11-v1.9.0-sonnet-5-5-medium | 316,774 | 1,576 | 6,465 | 0.0133 |
| 11-12-v1.9.0-opus-5-5-high-r2 | 454,815 | 1,613 | 9,096 | 0.0191 |
| 11-12-v1.9.0-opus-5-5-high-r3 | 450,275 | 1,626 | 9,006 | 0.0189 |
| 11-12-v1.9.0-sonnet-5-5-high-r2 | 523,527 | 1,641 | 10,471 | 0.022 |
| 11-12-v1.9.0-sonnet-5-5-high-r3 | 533,509 | 1,632 | 10,670 | 0.0224 |
| 11-26-v1.22.0-sonnet-5-5-high | 499,932 | 1,634 | 10,203 | 0.021 |
| 11-10-v1.10.0-haiku-5-5-high-opus-verifier | 662,218 | 1,631 | 13,515 | 0.0278 |
| **Total** | 4,333,658 | 1,623 | about 9,800 | 0.182 |

2,670 calls, 0 failures, cap 15,000,000 tokens never approached. No finding text in these runs was identical to the first experiment's, so none of the 730 earlier answers were reused (they were only copied into the cache).

## Exact commit

Code came from the exact reviewed commit for 1338 of 2,670 findings (50%), from the pull request's current head ref for 1322, and was missing for 10. The stored review JSON carries the head SHA (already in `worklist.tsv`) but not the diff or file contents (`anchor` is the literal word `diff`), so the unreachable commits could not be recovered; the share is the same as in the first run (about 50%). AUCs for exact-commit findings are in the second set of tables.

## Limits

- The nine runs are the same 50 PRs as the first experiment's two arms, so PRs are not new; the runs, prompts-to-finding texts and Jev's reading of them are. Runs of one model family are re-runs of each other and are correlated; the pooled CI treats runs as exchangeable but resamples PRs jointly.
- Labels are the judge's, which counts real unlisted defects as FP (see `../README.md`). Keycloak rows were read from each run's own stored data (no corrected re-run was applied to these runs).
- Top-K uses labels to find K (target-precision crossing), as in the first experiment; it describes what a threshold could deliver, not a K a user could pick without labels.
- The Haiku family has one held-out run; its target is the first experiment's 26.4%, barely above its own 26.0%, so the Haiku top-K row says little.
- Files: `prepare.py` (states, cached outside the repository), `run.ts` (Jev calls, cache by state hash), `analyze.py` (results), `results.json`.
