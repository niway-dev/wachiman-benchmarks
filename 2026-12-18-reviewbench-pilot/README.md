# ReviewBench test set: Wachiman pilot (2026-12-18)

One Wachiman run on the 25 pull requests of GitHub ReviewBench's public test set
([review-bench/ReviewBench](https://github.com/review-bench/ReviewBench), commit `5aab619`), judged offline
with ReviewBench's own evaluator and its leaderboard judge, Claude Sonnet 5.

**Result:** high precision, moderate recall. 92.3% grounded precision, 36.8% grounded recall, 10.2
comments per PR. Of the 35 high-severity expert findings, Wachiman was credited with 18. Most of the 17 it missed
need context outside the diff: something the PR should have changed in another file but did not.
Several of those 17 were reported under a different anchor; see [IMPROVEMENTS.md](IMPROVEMENTS.md).

This is an offline, self-judged pilot. It is not a leaderboard result: the official final runs three
rounds on the full 219 PRs and is judged by ReviewBench.

## Setup

| | |
| --- | --- |
| Reviewer | Wachiman `main` at [c9edc4a3](https://github.com/niway-dev/wachiman/tree/c9edc4a3) (reports 2.0.0-beta.4; 11 commits past that tag), `wachiman local --format json`, Claude Sonnet 5.5, effort high, budget $10 per review, verifier on (default) |
| Corpus | `corpus/test/test.json`: 25 PRs, 25 repositories, 13 languages; 28% of them change more than 1,000 lines |
| Checkout | Each PR from its frozen mirror `review-bench/<owner>_<repo>`, reviewed as branch `pr-<n>` against the PR's base SHA |
| Judge | `npm run judge`, provider `anthropic`, model `claude-sonnet-5`, concurrency 4, full golden set |
| Conversion | Every Wachiman finding becomes one candidate; message = title + body; `start_line` = `end_line` = the finding's line |

## Quality

| Metric | Value |
| --- | --- |
| Grounded precision (micro) | 92.3% |
| Grounded recall (micro) | 36.8% |
| Augmented precision / recall (micro) | 88.7% / 53.1% |
| Strict precision (only golden matches count as correct) | 42.2% (108 of 256) |
| Candidates | 256 (10.2 per PR) |
| Judged correct (matched + novel true positives) | 227 of 256 (88.7%) |
| Judged false positives | 29 (9 matched to a golden judged a false positive, 20 unmatched) |
| High severity (macro): grounded precision / recall / F1 | 90.0% / 49.9% / 64.2% |
| High severity found (micro) | 18 of 35 |
| Medium severity recall (grounded, macro) | 43.9% |
| Low severity recall (grounded, macro) | 19.6% |

Grounded precision ignores candidates that match no golden finding, so it rewards volume. That is why
strict precision and comments per PR are reported next to it. Reference point, from another tool's
self-reported local run on the same test set: 23.5 comments per PR, 23.7% strict precision. Different
reviewers judged by different people are not a claim, only context.

## Cost

| Item | Cost | Paid by |
| --- | --- | --- |
| 25 reviews | $24.91 at API list prices (mean $1.00, median $0.45, p90 $2.21, max $8.22) | Claude subscription, $0 cash |
| Judge, classifier calls | about $14.84 (51.0M cache-read, 1.13M cache-write, 0.18M output tokens) | API key |
| Judge, matcher calls | not logged; about 7,500 tokens per PR in the smoke test, so about $1 | API key |
| Wall time | reviews about 45 min with two queues; judge about 10 min | |

Review cost tracks PR size: the three most expensive reviews account for $13 of the $25. The largest
(simnaut/emdash #2, 406 files) reached $8.22 and ended partial because one
file was a pure rename the engine could not read, not because of the budget; it ran under the default $10
cap (`BUDGET_USD`) and finished.

## What to improve

1. **Cross-file omissions.** 15 of the 17 missed high-severity findings are labeled
   `diff-plus-related-files` (12) or `broader-project-context` (3). Typical cases: a dependency used but not
   declared in `package.json`, an Electron API called but not exposed in `preload.js`, a `Model`
   interface missing the method the command needs, a reverse-proxy bug fixed in one call site and not
   the sibling. Wachiman reviews what the diff does well; it misses what the diff should have touched.
2. **Volume on large PRs is noise, not coverage.** cmik/apilix #12 produced 54 findings and was credited
   with 4 of its 10 high-severity goldens. 12 of the run's 29 false positives came from it, all from one
   deterministic lockfile check that reported each transitive dependency separately.
3. **Hunk ledger entries are dropped.** In 4 of 25 reviews the model wrote ledger ids with a suffix
   (`H1: path:+1-62`) instead of `H1`, and the engine dropped them: 99 notices on vanyastaff/nebula #224,
   40 on emdash, 20 on apilix, 7 on Mcp-Docker. Four of those 166 notices are unrelated citation downgrades, so 162 are real drops. Coverage still reports every file reviewed, but those
   hunks' ledger entries are lost.
4. **Security.** Grounded precision 50% and recall 24% on 27 security goldens, the weakest category
   besides performance (12.5% recall on 11).

## Harness notes

- The judge needs `compat.forceAdaptiveThinking: true` for `claude-sonnet-5` (see
  [scripts/judge-models.json](scripts/judge-models.json)). Without it the bundled pi SDK sends
  `thinking.type: enabled`, the API answers 400, and every PR fails with
  `matcher returned invalid JSON response`. ReviewBench's documented `models.json` example lacks it.
- Two mirror clones timed out on the first fetch; a second fetch succeeded. No review was retried for
  any other reason.
- The judge's own token stats are not written to `results.json`; the classifier cost above comes from
  its session logs, priced at Claude Sonnet 5 list rates ($2 input, $10 output, $0.20 cache read,
  $2.50 cache write per million tokens).

## Reproduce

```sh
W=~/.cache/wachiman-reviewbench
git clone https://github.com/review-bench/ReviewBench.git $W/ReviewBench && (cd $W/ReviewBench && npm ci)
scripts/fetch.sh $W/ReviewBench $W
scripts/review.sh $W <label> claude-sonnet-5-5 high          # env PROFILE, QUEUES, BUDGET, ONLY
python3 -I scripts/to_reviewbench.py $W/ReviewBench/corpus/test/test.json $W/runs/<label>/reviews $W/runs/<label>/findings
ANTHROPIC_API_KEY=... scripts/judge.sh $W/ReviewBench $W/runs/<label>/findings $W/runs/<label>/scoring/results.json
```

`review.sh` and `judge.sh` write `runs/<label>/run-meta.json`: the Wachiman version and git commit that ran
(`WACHIMAN_GIT_SHA`, or the checkout that holds the `wachiman` executable; it refuses to start when neither
resolves), the ReviewBench commit, model, effort and budget, and the SHA-256 of the golden directory, the
findings directory, `corpus/test/test.json`, the manifest, the converter and `judge-models.json`.
The pilot predates it: its commit is in the setup table.

## Recall breakdown

Any breakdown of `results.details.json` must resolve its indices against the `golden/<pr_key>.json` files the
judge was given, not against `corpus/test/findings.json`, which omits records the golden files hold (see
[IMPROVEMENTS.md](IMPROVEMENTS.md), section 1). `judge.sh` runs [analyze_results.py](scripts/analyze_results.py)
after judging and writes `results.breakdown.md` and `.json` next to `results.json`. It refuses to print a
breakdown until every per-PR and micro count, overall and by severity and category, is rebuilt from the golden
records and equals `results.json`, and exits non-zero otherwise. To run it on the frozen pilot, with the
ReviewBench checkout at `5aab619`:

```sh
RB=$W/ReviewBench
python3 -I scripts/analyze_results.py --results data/scoring/results.json --golden $RB/golden \
  --findings data/findings --corpus $RB/corpus/test/test.json
```

On the pilot it reconciles with no mismatch: 126 of 342 goldens covered, 18 of 35 high-severity, and 4 of 10
on cmik/apilix #12 (G1, G2, G6, G19). The golden files are not in this repository, so the script needs the
checkout. `--annotations` takes manual audit labels (alternate anchor, duplicate trigger, disputed golden) and
shows them in their own section; they never change an official count.

Tests, which need no network (the frozen-pilot cases skip unless the checkout is at `$REVIEWBENCH_DIR`, by
default `~/.cache/wachiman-reviewbench/ReviewBench`):

```sh
python3 -I -m unittest discover -s scripts -p 'test_*.py'
```

## Data

- [data/reviews/](data/reviews/): the 25 Wachiman `ReviewResult` JSON files
- [data/findings/](data/findings/): the same findings in ReviewBench's candidate format
- [data/scoring/results.json](data/scoring/results.json) and
  [results.details.json](data/scoring/results.details.json): the judge's aggregate and per-finding output
- [data/run.log](data/run.log): review attempts, exit codes and durations
