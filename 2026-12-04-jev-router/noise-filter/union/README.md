# Union of runs, filtered by frozen R1 (2026-12-04)

Question: if the reviewer runs two or three times and the findings are merged, does the frozen Jev rule R1 (rank of `behaves` + rank of severity-then-confidence, `../README.md`, `../heldout/README.md`) keep precision at the single-run level while keeping more goldens? Offline: judge labels plus cached Jev answers, no missing answer (0 of 3,070 findings across the 8 runs), no model call.

## Answer

No gain in goldens at the same comment budget. The union holds more goldens (Sonnet r1+r2+r3: 143 against 120.7 for one run), but filtering it back to one run's size or to one run's precision keeps about the same as the single run: 117 goldens and 53 High+Critical against 120.7 and 52.7. Union plus filter costs 2 to 3 times the review price for it.

## Definitions

- Precision = unique goldens matched by the kept findings / kept findings. Same for single runs. The benchmark's goldens / (goldens + FP) is in `results.json` as `precision_benchmark`.
- Target precision = mean unfiltered single-run precision of the family (Sonnet 38.1%, Opus 41.1%, Haiku 26.6%, Haiku high only). K at target = largest K whose top-K by R1 reaches it. Same budget = K is the mean finding count of the runs merged.
- Merge: a golden counts once if any run matched it. Dedup: same PR, same file, lines within 5, title word-Jaccard >= 0.25 (fixed before the results); at most one finding per run in a cluster; keeper = higher R1 in the concatenated pool; the keeper inherits the goldens of the whole cluster; R1 is then recomputed on the deduped set. Order ties are broken without labels.
- Cost = sum of $/PR from `martian/models.md` (Opus r1 "about $0.50"); the verifier run is $0.57/PR from its `metrics.json`. Jev adds about $0.02 per 50 PRs per run.
- Goldens reachable by any of the 8 runs: 152 of 173, 61 High+Critical of 66.

## Results (pair rows with "averaged": mean over the 3 pairs)

| Combination | Runs $ / PR | Raw -> deduped findings | Union goldens / HC | Precision | Filtered, precision target: K, goldens / HC | Filtered, same budget: K, goldens / HC, precision | One run (mean): findings, goldens / HC, precision | One run filtered at target K: goldens / HC |
|---|---|---|---|---|---|---|---|---|
| Sonnet high r1+r2 | 0.7 | 623.0 -> 483.0 | 132.0 / 55.0 | 27.3% | 293.0, 112.0 / 51.0 | 312.0, 114.0 / 51.0, 36.5% | 311.5, 119.5 / 52.0, 38.4% | 117.0 / 52.0 |
| Sonnet high r1+r2+r3 | 1.04 | 950.0 -> 633.0 | 143.0 / 59.0 | 22.6% | 306.0, 117.0 / 53.0 | 317.0, 117.0 / 53.0, 36.9% | 316.7, 120.7 / 52.7, 38.1% | 119.7 / 52.3 |
| Sonnet high, all 3 pairs averaged | 0.69 | 633.3 -> 493.0 | 135.3 / 57.0 | 27.4% | 305.3, 116.7 / 53.0 | 317.0, 117.7 / 53.7, 37.1% | 316.7, 120.7 / 52.7, 38.1% | 119.0 / 52.5 |
| Opus high r1+r2 | 1.01 | 565.0 -> 417.0 | 127.0 / 54.0 | 30.5% | 272.0, 112.0 / 53.0 | 282.0, 113.0 / 53.0, 40.1% | 282.5, 117.0 / 51.5, 41.4% | 116.0 / 51.5 |
| Opus high r1+r2+r3 | 1.52 | 842.0 -> 530.0 | 135.0 / 57.0 | 25.5% | 262.0, 108.0 / 51.0 | 281.0, 110.0 / 51.0, 39.1% | 280.7, 115.3 / 50.3, 41.1% | 113.0 / 50.0 |
| Opus high, all 3 pairs averaged | 1.01 | 561.3 -> 421.7 | 127.3 / 54.7 | 30.2% | 272.0, 112.0 / 51.7 | 280.7, 113.3 / 52.0, 40.4% | 280.7, 115.3 / 50.3, 41.1% | 114.3 / 50.3 |
| Haiku high + Haiku-with-verifier | 0.76 | 853.0 -> 689.0 | 128.0 / 55.0 | 18.6% | 436.0, 116.0 / 54.0 | 426.0, 115.0 / 53.0, 27.0% | 426.5, 112.5 / 48.5, 26.4% | 112.0 / 48.5 |

## Dedup sensitivity

| Dedup rule (Sonnet r1+r2+r3) | Findings | Union goldens / HC | Same budget (K=317): goldens / HC |
|---|---|---|---|
| title>=0.25, inherit (main) | 633 | 143 / 59 | 117 / 53 |
| title>=0.25, no inherit | 633 | 136 / 56 | 109 / 49 |
| no title test, inherit | 499 | 143 / 59 | 123 / 55 |
| title>=0.5, inherit | 786 | 143 / 59 | 101 / 49 |
| no dedup | 950 | 143 / 59 | 84 / 43 |

## Weak points

- Dedup is a heuristic: of 293 cross-run Sonnet pairs that matched the same golden, the rule merges 190; the rest stay as separate findings (they still count one golden). Results move with the rule (table above); inheriting cluster goldens helps the merged set, not inheriting hurts it.
- Haiku with verifier is another version (v1.10.0, Opus verifier on its findings) and costs more than Haiku high; a proxy for two Haiku runs, not a real one.
- The K at target uses labels, as in the held-out experiment; it shows what a threshold could deliver, not a K a user can pick.
- Same 50 PRs, one set of runs per family, no confidence intervals; the same-budget gaps (about 3 goldens) are small.

Files: `analyze.py`, `results.json`.
