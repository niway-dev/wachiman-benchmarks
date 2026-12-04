# Can Jev filter review noise? (2026-12-04)

Question: can the cheap hosted model Jev (`jev-1.14.0`) tell a review finding that matches a known bug from one the
Martian judge calls a false positive, well enough to let the cheap Haiku reviewer match Opus's precision?

## Answer

Not well enough. Jev is a little better than Wachiman's own severity order on the judge labels (AUC 0.68 against
0.67), and the sum of Jev's rank and the severity rank is better than either (0.73). That is a modest gain.
Haiku reaches Opus's 39.8% precision only after dropping about 40% of its findings, and it then keeps 102 goldens
and 47 High+Critical against Opus's unfiltered 117 and 51.

## Method

- Findings: the 283 Opus findings (117 goldens, 51 High+Critical, 177 judge FP) and the 447 Haiku-high findings
  (119 goldens, 52 High+Critical, 331 FP) of the corrected runs, both read with
  `martian/analysis/2026-11-11-scorer/scripts/data.py` (`opus()` and `haiku_fixed()`). The Haiku labels are the judge's
  per-finding output stored in the run, so they exist; the audit labels exist only for 85 Opus FP (Cal.com, Sentry).
- State per finding: severity, `path:line`, title, body, then 61 lines of the cited file around the line, fetched from
  the public repository (`prepare.py`). 146 files came from the benchmark head commit and 143 from the pull request's
  current head ref, because the benchmark commit is not reachable by hash for those. One finding had no code.
- Two `score` questions in one call per finding, written before any result (`prompts.json`): `behaves` (does the code
  behave as the finding says) and `importance` (runtime defect against style, docs, test gap, speculation).
  Scores are 0 to 4. One call per finding, no replicates, 730 calls, no failures.
- Rankings: Jev, severity then confidence (blocker, fix, consider, info, then confidence), the earlier Opus and Haiku
  scorers (Opus findings only, joined from `findings-*.csv`), and sums of ranks. Nothing was tuned: the sums are
  the only combinations tried (all are listed). Precision is goldens / (goldens + FP), the benchmark's definition.
- Findings that matched neither a golden nor a FP (3 in Opus) are left out of the AUC.

## AUC against the judge labels (golden against FP)

| Ranking | Opus: golden | Opus: High+Critical golden | Haiku: golden | Haiku: High+Critical golden |
|---|---|---|---|---|
| Jev `behaves` | 0.679 | 0.726 | 0.709 | 0.740 |
| Jev `importance` | 0.639 | 0.782 | 0.687 | 0.800 |
| Severity then confidence | 0.672 | 0.718 | 0.690 | 0.719 |
| Earlier Haiku scorer | 0.634 | 0.725 | n/a | n/a |
| Earlier Opus scorer | 0.633 | 0.732 | n/a | n/a |
| Jev `behaves` + severity (rank sum) | **0.729** | 0.789 | **0.750** | 0.784 |
| Jev `behaves` + `importance` + severity | 0.719 | 0.808 | 0.745 | 0.804 |

The earlier scorers and severity reproduce the stored 0.634, 0.633 and 0.672.

## Haiku against Opus's precision

Dropping findings from Haiku (447 findings, 119 goldens, 52 High+Critical, precision 26.4%). Opus unfiltered is
283 findings, 117 goldens, 51 High+Critical, 39.8%.

| Filter on Haiku | Findings kept | Goldens | High+Critical | FP | Precision |
|---|---|---|---|---|---|
| none | 447 | 119 | 52 | 331 | 26.4 |
| `behaves` >= 3.0 | 176 | 71 | 34 | 105 | 40.3 |
| `importance` >= 3.5 | 175 | 67 | 43 | 108 | 38.3 |
| Top 254 by `behaves` + severity ranks | 254 | 102 | 47 | 154 | 39.8 |
| Top 181 by severity alone | 181 | 73 | 36 | 110 | 39.9 |
| Severity blocker or fix | 170 | 72 | 36 | 100 | 41.9 |

The same filter on Opus helps too: top 60% by `behaves` + severity gives 95 goldens, 45 High+Critical, 52.8%.
Full threshold grids (both arms, both questions) are in `results.json`.

## Audit categories (Opus findings, 85 audited FP)

| Category | n | Mean `behaves` | Mean `importance` |
|---|---|---|---|
| Real defect missing from goldens | 34 | 3.04 | 3.63 |
| True but minor | 47 | 2.62 | 1.98 |
| Wrong | 2 | 2.57 | 2.95 |
| Golden (same two repositories) | 49 | 3.22 | 3.19 |

Against "serious" (golden or audited real defect, 83) and "other" (49): AUC `importance` 0.843, `behaves` 0.759,
severity 0.785, earlier Opus scorer 0.842, earlier Haiku scorer 0.826, `behaves` + severity 0.865.
`importance` separates real defects from minor ones as well as the earlier scorers do; `behaves` does not
(it rates minor findings as true, which they are).

## Limits

- One run, no replicates; the AUC gaps (0.68 against 0.67) are inside what 177 FP can move. The sum-of-ranks gain
  (+0.05) is the only one that looks beyond noise, and it was not checked on held-out data.
- 143 of 290 source files are from the pull request's current head, not the benchmark commit; line numbers may be off.
- The judge labels are known to count real defects as FP. A filter that removes true-but-unlisted findings looks
  bad here and may be fine for users.
- Haiku's findings have no audit labels. Top-N cuts break ties by input order; single-score cuts have many ties.
- Cost: 1,192,600 billed input tokens, $0.050 (cap 6,000,000).

Files: `prompts.json`, `prepare.py` (builds `states.json`), `run.ts` (calls Jev, caches), `analyze.py`, `results.json`.
