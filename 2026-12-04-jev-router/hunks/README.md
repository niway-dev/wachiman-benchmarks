# Jev as a K9 hunk pointer (cheap experiment)

Question: can Jev point at the hunk that holds a bug, not just the file? Same three K9 questions as
`../prompts.v2.json`, unchanged, asked once per hunk instead of once per file. The state is the PR
title, the file path, the file header lines and that one hunk.

## Method

- **Bug hunks** (`resolve-bug-hunks.ts`, `bug-hunks.csv`, `bug-hunks-unresolved.csv`). For each row of
  `../bug-files.csv`, the fix PR's patch for the same file (read-only `gh api`) is compared with the
  hunks of the introducing diff. A hunk holds the bug when a line the fix deletes or rewrites has the
  same text as a line the hunk added (content match, drift-proof) and/or the fix's old-side change lies
  within 5 lines of the hunk's added or changed lines (position). Confidence: `high` = both,
  `medium` = content only, `low` = position only (used only when the fix deletes nothing it could match
  on, one fix PR, no rename). Everything else is unresolved.
- **Asked**: every hunk of the code files that `../answers.v2.csv` already asked, for the resolved PRs
  (`ask-jev-hunks.ts`, `answers.hunks.csv`).
- **Scored** (`score-hunks.ts`, `results.json`). Unit = the bug's K9 unit from `../shapes.v2.csv`; the 16
  PRs with no unit use the best of the three questions. Ties take the average of the positions they
  cover (so a tied first counts as 1.5, not first). Several bug hunks: the best rank counts. Random is
  the mean over 200 seeded shuffles per group.

## Counts

- 150 positive PRs, 188 bug-file rows. 101 PRs resolved (120 file groups, 176 bug-hunk rows: 77 high,
  51 medium, 48 low). 68 rows unresolved: 45 no content match and no reliable position (drift or
  rewrite), 8 fix PR does not patch the file under that path, 8 no fix PR found in the note or the
  catalogue, 7 the bug file has no hunks in the cached diff.
- 7,760 hunks asked (median 34 hunks per PR), 0 rejected, 0 truncated.

## Results

(a) Rank of the bug hunk among the hunks of the bug file (120 file groups; 74 have at least 2 hunks,
the rest are trivially first):

| Ranking | First (all 120) | First (74 with 2+ hunks) | Top 2 (74) | Median rank (74) |
| --- | ---: | ---: | ---: | ---: |
| Jev, bug's unit | 75.0% | 59.5% | 77.0% | 1 |
| Hunk size | 81.7% | 70.3% | 86.5% | 1 |
| Random | 58.3% | 32.6% | 54.8% | 2.6 |

Within a file, hunk size beat Jev.

(b) Rank among all hunks of the PR (101 PRs, median 34 hunks):

| Ranking | First | Top 2 | Median rank |
| --- | ---: | ---: | ---: |
| Jev hunk score | 32.7% | 47.5% | 3 |
| Jev file score, then hunk score | 30.7% | 38.6% | 4 |
| Jev file + 0.3 x log(1 + file lines), then hunk score | 34.7% | 45.5% | 3 |
| Hunk size | 18.8% | 41.6% | 3 |
| Random | 8.3% | 16.5% | 11.1 |

On the 83 PRs with high or medium confidence only, the numbers move by about 1 point (hunk score
33.7% first, 48.2% top 2; size 14.5% first, 41.0% top 2).

(c) A K9 that reads only the top 3 hunks (changed lines are those of the asked code hunks; 98 of 101
PRs have more than 3 hunks):

| Ranking | Bug hunk among top 3 | Median share of changed lines read |
| --- | ---: | ---: |
| Jev hunk score | 60.4% | 21.4% |
| Jev file then hunk | 48.5% | 14.2% |
| Jev file + 0.3 log, then hunk | 56.4% | 20.9% |
| Hunk size | 58.4% | 57.3% |

Jev hunk score and size find the bug hunk about equally often, but Jev reads about a third of the
lines size would.

(d) Cost: 7,760 requests, 14.57M input tokens, $0.61 (about 1,880 tokens each). Latency per request:
median 198 ms, p95 239 ms. The 5-PR smoke test (964 hunks) is included.

## Weak points

- Content match needs a non-trivial deleted line in the fix; fixes that only add code are resolved by
  position alone (48 low-confidence rows) or left unresolved.
- Only 101 of 150 positives resolved; the unresolved ones skew to rewrites and added-only fixes.
- Ties are scored conservatively; the hunk score has many ties near 0.
- One cheap run, no held-out split, no repeat.
