# Second-set test of the frozen noise-filter rules (2026-12-04)

The rules R1 and R2 of `../README.md` were frozen and beat severity alone on all 10 Martian runs, but all of those
review the same 50 Martian pull requests. Here the same rules, with no tuning, are applied to Wachiman findings on
10 other pull requests that already carry a truth label.

## Which set, and what the label is

`agent-orchestrator/replays` (a public Go and TypeScript repository). For 24 review events on 10 pull requests, every
Wachiman finding was shown to a blind judge (Sonnet 5.5 high, one pass, source read at the event's head commit) that
ruled `real` (the defect exists and causes wrong behavior), `style` (true, no wrong behavior), `false` or `unsure`.
Stored in `agent-orchestrator/replays/judging-2026-11-26/` (v1.17 findings) and `judging-2026-11-26-versions/`
(v1.4 and v1.9 findings). The v1.17 findings were judged twice; the first judgement is used, the second is a check.

- Positive: `real`. Negative: `style` or `false`. `unsure` (3) is left out of the AUC.
- This is **a model judge's label, not a human's**, and it is not the Martian label. Martian asks "matches a golden
  comment"; this asks "is a runtime defect". 103 of the 108 negatives are `style` (true but harmless), so the test is
  closer to Jev's `importance` question than to the Martian one.
- Other places searched, none usable: `t3code/` (recall of one named bug per case; its README says findings that match
  no case are not scored), `dataset/labels.csv` (matches to known bugs, but only 5 pull requests of one repository,
  many repeated runs of the same 5), `martian/` (the first set).
- Different pull requests from Martian: yes (10 pull requests, none from Martian). Same 10 pull requests in all three
  Wachiman versions, so the three runs are correlated.

| Version | PRs | Findings | real | style | false | unsure | High real | Code from exact commit |
|---|---|---|---|---|---|---|---|---|
| v1.4 | 10 | 65 | 25 | 37 | 2 | 1 | 1 | 65 |
| v1.9 | 10 | 60 | 27 | 28 | 3 | 2 | 0 | 60 |
| v1.17 | 10 | 64 | 26 | 38 | 0 | 0 | 1 | 64 |
| All | 10 | 189 | 78 | 103 | 5 | 3 | 2 | 189 |

Findings per PR: 8714, 8720, 8764, 8832, 9036, 9055, 9076, 9086, 9095, 9148 (see `results.json`).

## Method

Same `../prompts.json`, same state text as `../prepare.py` (severity, location, title, body, 61 lines of code around
the line), same model `jev-1.14.0`, one call per finding, 189 calls, no failures. Code came from the exact reviewed
commit for every finding. v1.4 findings carry no confidence, so for that version "severity then confidence" is
severity alone. Ranks are computed once per Wachiman version (average ranks for ties), as in `../heldout/`.
Bootstrap: 1000 draws resampling the 10 PRs (the same draws for every version and rule), 95% percentile interval;
pooled = mean of the per-version AUCs. Files: `prepare.py`, `run.ts`, `analyze.py`, `results.json` (states and Jev
answers are cached outside the repository).

## AUC, real against noise

| Version | Severity (baseline) | `behaves` | R1 | R2 | R1 - baseline (95% CI) | R2 - baseline (95% CI) |
|---|---|---|---|---|---|---|
| v1.4 | 0.723 | 0.807 | 0.885 | 0.912 | +0.162 [0.072, 0.274] | +0.189 [0.097, 0.300] |
| v1.9 | 0.709 | 0.814 | 0.833 | 0.935 | +0.124 [0.029, 0.259] | +0.226 [0.142, 0.350] |
| v1.17 | 0.538 | 0.830 | 0.763 | 0.847 | +0.225 [0.136, 0.336] | +0.309 [0.210, 0.410] |
| **Pooled** | 0.657 | 0.817 | 0.827 | 0.898 | **+0.170 [0.092, 0.273]** | +0.242 [0.160, 0.343] |

A single ranking over all 189 findings: baseline 0.629, `behaves` 0.810, R1 0.790, R2 0.855.
Leave-one-PR-out, pooled R1 - baseline stays between +0.144 and +0.202.
High-severity real findings: only 2 exist, so no High AUC is reported as a result (the table is in `results.json`).

## Share of real findings hidden in the bottom 30%

Bottom 30% of each version's findings by score, ties at the boundary pro rata; 78 real findings.

| Ranking | Real findings hidden | Share |
|---|---|---|
| Severity then confidence | 17.0 | 21.8% |
| `behaves` alone | 6.0 | 7.7% |
| R1 | 5.5 | 7.1% |

Severity minus R1 share: +14.7 points, 95% CI over PRs [8.5, 23.6]. The 2 High real findings were hidden by none.

## Checks and weak points

- Same direction as the Martian runs: R1 above severity in 3 of 3 versions, and the gain (+0.17) is larger than on
  Martian (+0.07). The reason is mostly the baseline: severity is near chance on v1.17 (0.538), (a likely cause, not tested: many harmless style findings carry the same severities
  as real ones). Here `behaves` alone is as good as R1 (0.817 against
  0.827), and R2 (adds `importance`) is better than R1 (0.898), which was not so on Martian. R1 was frozen as the
  rule, and is reported as such.
- Only 10 pull requests, 189 findings, 78 positives; the three versions are the same PRs, so they are not three
  independent confirmations.
- The label is one model's single pass. On the v1.17 findings, the two judgements agree on 60 of 64 verdicts (61 of 64
  on real against not real). Using the second judgement: baseline 0.526, `behaves` 0.824, R1 0.756, R2 0.845.
- `style` includes true findings. A filter that hides them is rewarded here; whether users want them is not tested.
- Cost: 365,468 billed input tokens, $0.0153 (cap 15,000,000).
