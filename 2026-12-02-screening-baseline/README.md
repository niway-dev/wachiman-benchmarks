# Screening baseline: Wachiman v1.22.2 on the six-case screening set (2026-12-02)

- **What:** the first run of the scripted [screening set](../replay/README.md#screening-set-and-the-benchmark-funnel):
  three kaipu-record PRs (clean control, serious bug, noisy) and three agent-orchestrator Go review events.
- **Engine:** Wachiman v1.22.2 (tag `v1.22.2`, `c8c9a44`), default model `claude-sonnet-5-5`, effort `high`,
  verifier off, run locally on a Claude subscription (`wachiman local`, no API key). Every dollar figure is
  Claude Code's API-price estimate, not a bill.
- **Runs:** **one** (`run-1/`). A screening run cost $3.58, above the $3 line the issue set for going to three
  runs, so N stayed at 1.
- **Commands:** `replay/screening-run.sh --runs 1`, then `replay/screening-verify.sh` (verifier replay with the
  internal `scripts/replay-verifier.ts` from the Wachiman change that adds it, not yet released),
  `replay/screening-score.py` and `replay/screening-summary.py`.

## Cost and findings, one run

| Case | Findings | Review calls | Review cost | Verifier cost | Verifier: supported / inconclusive / not reached |
| --- | --- | --- | --- | --- | --- |
| kaipu-269 (control) | 5 | 2 | $0.53 | $0.26 | 5 / 0 / 0 |
| kaipu-255 (serious bug) | 3 | 1 | $0.17 | $0.12 | 2 / 0 / 1 |
| kaipu-467 (noisy) | 19 | 6 | $1.94 | $0.52 | 17 / 1 / 0 |
| ao-9086-r1 (Go) | 2 | 1 | $0.33 | $0.12 | 2 / 0 / 0 |
| ao-8720-r1 (Go) | 3 | 1 | $0.32 | $0.26 | 3 / 0 / 0 |
| ao-9076-r1 (Go) | 3 | 1 | $0.29 | $0.22 | 2 / 1 / 0 |
| **Total** | **35** | 12 | **$3.58** | **$1.50** | |

The verifier replay refuted nothing here. One run does not say whether that is the verifier or the set.

## Location pre-match (candidates, not verdicts)

[`score.tsv`](score.tsv) pairs findings and key defects by file and line range only: 3 of 17 key defects have a
finding within 10 lines of their location. They are the activation-policy defect in kaipu-255
(`settings-store.ts:82`), the missing-re-list defect E1 in kaipu-467 (`export-page.tsx:117`, a file-level
match) and a check-then-act defect in ao-8720-r1 (`workspace.go:2053`). A judge has not read them, so none is
counted as found. The 32 findings no defect claimed are in [`unmatched.md`](unmatched.md); the control
(kaipu-269) contributes 5 of them.

No judge has run: this folder is the scripted output, and scoring the matches and the unmatched findings is the
next step.

## Files

`run-1/<case>.json` is the `wachiman.review-result/2` file, `.log` the run's log, `.cost` its `wachiman-cost`
lines, `.verified.json` and `.verify.log` the verifier replay (the log holds its `wachiman-cost` line).
`summary.tsv` and `verify-summary.tsv` are the cost tables, `score.tsv` and `unmatched.md` the pre-match.
