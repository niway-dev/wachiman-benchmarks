# Jev as a pull request router: does it beat diff size?

## In one minute

**What was measured.** Whether Jev (`jev-1.14.0`, a hosted decision model that turns text into typed
probabilistic answers) can tell the pull requests that introduced a catalogued bug from the ones that
did not, from the title and the diff alone. Four prompt sets ("arms", version `v1`) asked 9 questions
per PR. The answer key is the [t3code bug catalogue](../t3code/catalogue.md): 150 introducing PRs
(positives) and 711 other merged PRs (negatives). All 861 PRs were scored.

**Answer.** No. Jev is not better than diff size at finding the PRs that introduced bugs. The best
Jev signal, the expected review tier of the `direct` arm, has AUROC 0.860 against 0.862 for added
plus deleted lines. The paired difference is -0.002 (95% interval -0.019 to +0.015). No other Jev
signal is above size, and several are clearly below it. Inside size terciles, where size alone is
held roughly constant, every Jev signal sits between 0.65 and 0.71, and size still scores 0.70.

**How much review a router would skip at 95% recall.** Keeping 95% of the bug-introducing PRs, the
tier signal skips 56% of the negatives (58% on the heldout days); diff size skips 46% (62% on the
heldout days). That is a gain on all days, a loss on the heldout days, and neither is a clear win.
The thresholds are picked on the same data they are scored on, so these shares are optimistic.

**Cost.** US$0.8231 for 19,596,729 input tokens, 3,444 answers kept in the cache, median latency
211 ms, p95 325 ms.

**Limits that matter.**

- A negative is "no known bug", not "no bug". The catalogue traces 366 of 534 fix PRs, so some
  negatives hide a bug nobody linked to them.
- The two groups differ a lot in size. Positives have a median of 531 changed lines, negatives 84.
  70 of the 150 positives were merged before the six-day window, from 2026-03-01 to 2026-11-05.
  That is why size alone gets 0.86.
- 33 of 150 positives (22%) were cut to fit Jev's request limit; only 14 of 711 negatives (2%) were.
  Jev saw less of the largest positives.
- One run, one prompt version, no prompt tuning. Severity 4 or more has only 13 positives.

## What is in this folder

| File | What it is |
| --- | --- |
| `prompts.v1.json` | The exact questions of the four arms. Written before any result and not changed. |
| `lib.ts` | Answer key parsing, diff cleaning, truncation, cache layout, CSV helpers. |
| `fetch-diffs.ts` | Fetches diffs and metadata with `gh` (read-only) into the cache, writes `cases.csv`. |
| `ask-jev.ts` | One request per PR per arm, cached, with a spend cap. |
| `score.ts` | Writes `answers.csv` from the cache, computes `metrics.json` from the two CSV files. |
| `cases.csv` | One row per PR: `pr, label, severity, class, escaped, day, split, additions, deletions, changedFiles, truncated`, plus `in_window, merged_at, diff_status`. |
| `answers.csv` | One row per question answer: `pr, arm, question, value, confidence, input_tokens, latency_ms`. |
| `metrics.json` | Every number in this page, with more cuts. |

Diffs and the API key are not stored here. `input_tokens` and `latency_ms` are filled on the first
row of each request only, so a sum over the column is the real total. For the `direct` arm the
`tier` row holds the chosen tier and the `tier_ev` row holds the expected tier value
(minimal 0, light 1, standard 2, deep 3, weighted by Jev's probabilities).

## Method

**Positives.** The 150 distinct intro PRs of the 183 catalogue rows (188 row and intro-PR pairs:
some rows name several). One row has no intro PR and is skipped. Where a row splits its answer
as "(a) ... (b) ...", each intro PR takes its own part. Severity is the highest of the PR's rows;
the catalogue rates only 73 of the 150 positives, the rest are blank. `escaped` means every row of
the PR says no bot commented before merge: 67 PRs (from the 73 escaped rows). Severity 4 or more:
13 PRs.

**Negatives.** The 791 merged PRs of the six daily lists in `t3code/batches/` that are not an intro
PR: 711 (80 of the 150 intro PRs are inside the lists). Intro PRs can be much older than the six
days, so the groups differ in date and size (see Limits).

**Split.** Days 2026-11-06 to 2026-11-09 are `dev` (69 positives, 360 negatives); 2026-11-10 and
2026-11-11 are `heldout` (81 positives, 351 negatives). A positive inside the lists takes its merge
day; one outside takes the day of its newest catalogue row. Nothing was tuned on `dev`: this unit
measures `v1` only. `heldout` figures are computed on the heldout PRs alone, with the threshold
picked there; no threshold was learned on `dev` and applied to `heldout`.

**What Jev saw.** The same text in every arm: the PR title, the changed files with +/- counts, then
the cleaned diff. No body, no labels. Lockfiles, snapshots, generated files, assets and binary hunks
are cut out and listed as omitted. Diffs come from the GitHub diff endpoint; for PRs it refuses,
the per-file patches are joined. Model `jev-1.14.0`, no long-context header.

**Length.** The ceiling was an estimated 55,000 tokens (3.5 characters per token), cut per file in
proportion. The estimate undershoots on dense code: Jev refused 46 PRs as over its 64k-token
limit. Those were cut again to a lower ceiling (22,000 estimated tokens for 44 of them, 35,000 for
2) and every arm was resent. 47 PRs are marked `truncated` in the end; the ceiling per PR is in the
cache, not in this folder. No request failed for any other reason.

**Arms** (one request each, so they cannot influence each other):

- A `stakes-workload`: two 5-level scores. `stakes` (how bad a shipped defect would be), `workload`
  (how much a reviewer must reconstruct beyond the diff).
- B `fragility`: one 5-level score (shared state, ordering and timing, implicit contracts, error and
  cancellation paths, values that must stay in sync).
- C `k9-shapes`: three yes-probabilities, "does this diff contain the kind of code the unit
  examines?", paraphrased from the `between`, `outside` and `twice` units of the public engine. The
  prompt text is not copied.
- D `direct`: a four-tier choice (`minimal`, `light`, `standard`, `deep`) and `bug_likely`, the
  probability that the change introduces a bug a careful reviewer could catch.

`k9_max` is the largest of the three K9 answers. I defined it before looking at results; it is the
"any unit fires" router. Every signal is read as "higher means riskier" and none is flipped.

**Baselines.** Added plus deleted lines, changed files, and a seeded random number.

**Metrics.** AUROC of positives over negatives (ties count half), with a 95% bootstrap interval
(2,000 resamples, positives and negatives resampled separately, seed 20261204). The triage table:
the threshold is the highest value that keeps at least 95% (or 90%) of the positives; the figure is
the share of negatives strictly below it. Size control: PRs are split into three size terciles
(cuts at 59 and 184.7 changed lines, from all scored PRs) and the AUROC is the share of
positive-negative pairs ranked right among pairs in the same tercile. Checked by hand: the
`tier_ev` AUROC (0.8596) and the size AUROC (0.8619), recomputed with an independent pair-counting
script, match `metrics.json`.

Two cuts were added after the first look at the results, and change nothing that was sent to Jev:
the in-window positives column, and the paired difference to size.

## Results

Negatives skipped at a given recall are shares of the negatives in that split. Positives are 17% of
all PRs here because of how the catalogue was made, not because it is the real rate.

### All positives (150 positives, 711 negatives)

| signal | AUROC, all (95% CI) | heldout | dev | negatives skipped at 95% recall, all | heldout | at 90%, all | heldout |
|---|---|---|---|---|---|---|---|
| stakes | 0.804 (0.769 to 0.839) | 0.807 | 0.803 | 43% | 43% | 52% | 53% |
| workload | 0.843 (0.810 to 0.876) | 0.866 | 0.819 | 47% | 51% | 58% | 60% |
| fragility | 0.821 (0.786 to 0.855) | 0.841 | 0.799 | 45% | 53% | 55% | 60% |
| k9_between | 0.840 (0.809 to 0.869) | 0.850 | 0.830 | 51% | 54% | 60% | 61% |
| k9_outside | 0.816 (0.779 to 0.852) | 0.822 | 0.808 | 38% | 34% | 46% | 48% |
| k9_twice | 0.824 (0.787 to 0.859) | 0.832 | 0.816 | 45% | 45% | 51% | 58% |
| tier_ev | 0.860 (0.828 to 0.888) | 0.877 | 0.842 | 56% | 58% | 62% | 67% |
| bug_likely | 0.771 (0.729 to 0.808) | 0.761 | 0.781 | 35% | 35% | 43% | 44% |
| k9_max | 0.851 (0.819 to 0.880) | 0.851 | 0.851 | 52% | 49% | 61% | 62% |
| size (lines) | 0.862 (0.830 to 0.892) | 0.887 | 0.838 | 46% | 62% | 61% | 72% |
| size (files) | 0.794 (0.752 to 0.835) | 0.787 | 0.801 | 13% | 10% | 13% | 10% |
| random | 0.477 (0.428 to 0.528) | 0.428 | 0.533 | 4% | 3% | 9% | 5% |

The random row shows the noise floor: the same signal-free ranking scores 0.43 on `heldout` and 0.53
on `dev`.

### Other positive groups (all days)

"In window" keeps only the 80 positives merged inside the six days, the ones that share a period
with the negatives.

| signal | escaped (n=67): AUROC (CI) | skipped at 95% | severity 4+ (n=13): AUROC (CI) | skipped at 95% | in window (n=80): AUROC (CI) | skipped at 95% |
|---|---|---|---|---|---|---|
| stakes | 0.873 (0.828 to 0.911) | 45% | 0.953 (0.925 to 0.978) | 87% | 0.740 (0.691 to 0.785) | 43% |
| workload | 0.871 (0.820 to 0.917) | 42% | 0.894 (0.791 to 0.976) | 42% | 0.805 (0.760 to 0.847) | 47% |
| fragility | 0.843 (0.791 to 0.892) | 32% | 0.886 (0.813 to 0.946) | 59% | 0.791 (0.742 to 0.834) | 45% |
| k9_between | 0.861 (0.817 to 0.901) | 51% | 0.914 (0.878 to 0.946) | 75% | 0.811 (0.770 to 0.850) | 51% |
| k9_outside | 0.824 (0.768 to 0.876) | 31% | 0.889 (0.827 to 0.945) | 63% | 0.795 (0.742 to 0.847) | 40% |
| k9_twice | 0.822 (0.772 to 0.870) | 48% | 0.799 (0.712 to 0.878) | 48% | 0.815 (0.765 to 0.862) | 41% |
| tier_ev | 0.885 (0.834 to 0.928) | 45% | 0.932 (0.860 to 0.988) | 64% | 0.829 (0.789 to 0.863) | 56% |
| bug_likely | 0.790 (0.727 to 0.850) | 21% | 0.791 (0.689 to 0.877) | 46% | 0.756 (0.708 to 0.800) | 43% |
| k9_max | 0.872 (0.831 to 0.909) | 54% | 0.919 (0.880 to 0.953) | 76% | 0.824 (0.784 to 0.866) | 51% |
| size (lines) | 0.892 (0.844 to 0.933) | 51% | 0.935 (0.879 to 0.979) | 70% | 0.828 (0.786 to 0.867) | 42% |
| size (files) | 0.831 (0.772 to 0.886) | 13% | 0.775 (0.621 to 0.922) | 13% | 0.751 (0.693 to 0.801) | 13% |
| random | 0.479 (0.407 to 0.555) | 4% | 0.523 (0.329 to 0.707) | 2% | 0.479 (0.416 to 0.544) | 5% |

The escaped bugs, the ones no review bot caught, are the largest PRs (median 1,126 changed lines),
and size ranks them even better (0.892). Severity 4 or more has 13 positives; its intervals are wide.
Among the 13, `stakes` skips 87% of negatives at 95% recall, but 13 positives make that one
number unreliable: at 95% recall the threshold is set by the lowest one or two positives.

### Controlling for size

| signal | within size terciles, all (95% CI) | heldout | escaped | small / middle / large tercile AUROC (all) |
|---|---|---|---|---|
| stakes | 0.686 (0.631 to 0.735) | 0.707 | 0.784 | 0.843 / 0.728 / 0.661 |
| workload | 0.701 (0.648 to 0.752) | 0.736 | 0.761 | 0.628 / 0.659 / 0.720 |
| fragility | 0.663 (0.609 to 0.717) | 0.686 | 0.698 | 0.629 / 0.627 / 0.677 |
| k9_between | 0.686 (0.635 to 0.736) | 0.699 | 0.713 | 0.759 / 0.743 / 0.663 |
| k9_outside | 0.696 (0.644 to 0.749) | 0.726 | 0.697 | 0.765 / 0.531 / 0.745 |
| k9_twice | 0.681 (0.627 to 0.733) | 0.705 | 0.670 | 0.691 / 0.661 / 0.687 |
| tier_ev | 0.711 (0.660 to 0.761) | 0.731 | 0.783 | 0.723 / 0.677 / 0.721 |
| bug_likely | 0.646 (0.590 to 0.699) | 0.640 | 0.670 | 0.695 / 0.563 / 0.670 |
| k9_max | 0.700 (0.650 to 0.748) | 0.702 | 0.725 | 0.751 / 0.705 / 0.695 |
| size (lines) | 0.699 (0.646 to 0.752) | 0.742 | 0.787 | 0.691 / 0.596 / 0.733 |
| size (files) | 0.626 (0.568 to 0.685) | 0.626 | 0.699 | 0.575 / 0.454 / 0.686 |
| random | 0.490 (0.432 to 0.551) | 0.444 | 0.483 | 0.549 / 0.540 / 0.470 |

Size is still informative inside a tercile (0.70 for lines), because the terciles are wide: the
large tercile holds 120 of the 150 positives and PRs from 185 to thousands of lines. A Jev signal
is worth something over size only if it is clearly above the size row. None is. The small tercile
has 5 positives, so its column is noise.

Paired difference to size (lines), same resamples:

| signal | all: AUROC minus size (95% CI) | all, within terciles | escaped: AUROC minus size | escaped, within terciles |
|---|---|---|---|---|
| stakes | -0.057 (-0.097 to -0.020) | -0.013 (-0.075 to 0.052) | -0.019 (-0.061 to 0.025) | -0.003 (-0.078 to 0.067) |
| workload | -0.019 (-0.044 to 0.007) | +0.002 (-0.052 to 0.058) | -0.020 (-0.047 to 0.004) | -0.026 (-0.090 to 0.037) |
| fragility | -0.041 (-0.069 to -0.013) | -0.036 (-0.093 to 0.019) | -0.049 (-0.079 to -0.021) | -0.089 (-0.160 to -0.018) |
| k9_between | -0.022 (-0.051 to 0.007) | -0.013 (-0.075 to 0.047) | -0.030 (-0.066 to 0.003) | -0.074 (-0.158 to 0.004) |
| k9_outside | -0.046 (-0.079 to -0.016) | -0.003 (-0.061 to 0.058) | -0.068 (-0.112 to -0.025) | -0.090 (-0.162 to -0.019) |
| k9_twice | -0.038 (-0.068 to -0.007) | -0.018 (-0.078 to 0.043) | -0.070 (-0.108 to -0.030) | -0.117 (-0.193 to -0.041) |
| tier_ev | -0.002 (-0.019 to 0.015) | +0.012 (-0.031 to 0.052) | -0.006 (-0.024 to 0.009) | -0.004 (-0.050 to 0.040) |
| bug_likely | -0.091 (-0.128 to -0.054) | -0.053 (-0.113 to 0.005) | -0.102 (-0.146 to -0.058) | -0.117 (-0.187 to -0.036) |
| k9_max | -0.011 (-0.035 to 0.014) | +0.001 (-0.057 to 0.056) | -0.020 (-0.048 to 0.013) | -0.062 (-0.139 to 0.015) |

Only `tier_ev`, `k9_max` and `workload` are statistically level with size. None is above it in any
cut. `bug_likely`, the plainest question, is the worst of the Jev signals.

### K9 shapes by defect class (exploratory)

The catalogue's `class` column is empty in every row. A class exists for 16 of the 150 positives,
from [`cases.tsv`](../t3code/cases.tsv) (the escaped cases), grouped by the first word of the text.
The grouping and its link to the three units are ours and loose: `between` fits race, ordering and
state machine; `outside` and `twice` fit contract only roughly. Mean probability per question:

| class | n | between | outside | twice |
|---|---|---|---|---|
| race | 2 | 0.970 | 0.900 | 0.790 |
| ordering | 3 | 0.953 | 0.710 | 0.730 |
| state machine | 5 | 0.944 | 0.738 | 0.826 |
| contract | 6 | 0.960 | 0.848 | 0.828 |
| no class recorded (positives) | 134 | 0.935 | 0.875 | 0.822 |
| all positives | 150 | 0.937 | 0.867 | 0.820 |
| negatives | 711 | 0.681 | 0.628 | 0.494 |

With 2 to 6 PRs per class this says nothing about which unit fits which class. What it does show:
Jev answers "yes" to these shape questions for most PRs (mean 0.49 to 0.68 even for negatives), so
the question works as a size-like signal, not as a detector of one shape.

## Cost and latency

| arm | input tokens |
|---|---|
| stakes-workload | 5,014,341 |
| fragility | 4,849,029 |
| k9-shapes | 4,888,635 |
| direct | 4,844,724 |
| **total** | **19,596,729** |

At US$0.042 per million input tokens that is **US$0.8231**, under the US$1.50 cap. The dry run on 5
PRs (20 requests) cost 84,665 tokens and the full run was extrapolated from it before it started.
Not counted: requests Jev refused as too long (no usage came back, so I assume they were free, which
I could not check), and at most four in-flight requests lost when the first dry-run attempt crashed
on a missing cache folder (at most a few tens of thousands of tokens, well under US$0.01).

Latency per request: median 211 ms, p95 325 ms, the same in every arm (median 210 to 213 ms).
Requests ran four at a time; latency is the last successful attempt, without backoff.

## Reading the result

- A router that skips by diff size would do as well as one that asks Jev, on this key, and costs
  nothing. Jev adds no ranking information about "introduced a bug" that the line count does not
  already have, at the level this key can measure.
- This does not say Jev is useless for routing. It says that on this key, with these four prompts,
  it does not beat a free baseline. A different question, or a signal that combines Jev with size,
  was not tried here.
- Skipped negatives are shares of PRs, not of review cost. Skipped PRs are the small ones, so the
  share of review spend saved would be smaller than the share of PRs skipped. Not computed.

## Reproduce

```sh
# Needs bun, gh (read-only, logged in) and a file holding the Jev API key.
# Caches go to a folder under the home cache directory; set JEV_CACHE_DIR to move it.
bun 2026-12-04-jev-router/fetch-diffs.ts                  # diffs and cases.csv, free
TYPESAFE_API_KEY_FILE=<key file> bun 2026-12-04-jev-router/ask-jev.ts --limit 5   # dry run
TYPESAFE_API_KEY_FILE=<key file> bun 2026-12-04-jev-router/ask-jev.ts             # full run
bun 2026-12-04-jev-router/score.ts                        # answers.csv and metrics.json
```

`score.ts` reads only `cases.csv` and `answers.csv` when the cache is absent, so the metrics can be
recomputed from this folder without Jev or GitHub. A rerun of `ask-jev.ts` without the cache pays
about US$0.82 again. `ask-jev.ts --cap-usd` sets the cap (default 1.50); it stops before the cap and
leaves a random subset, because cases are sent in one seeded shuffle.
