# What a bottom-cut hides (2026-12-04)

Question: if a cheap scorer (Jev) plus severity ranked code-review findings and we hid the bottom X%, what would be lost,
and is what the judge calls a "false positive" really noise? Analysis of the cached Jev answers of `../` and `../heldout/`,
no model calls. Code: `analyze.py` (reads those caches and the audit; ranks as in `../analyze.py`). Data: `results.json`.

## Answer

At the bottom 30% by R1, Opus high loses 17 of 117 goldens (14.5%) and 3 of 51 High+Critical (5.9%), and precision rises from
39.8% to 48.1%. Of the 85 hidden findings, 26 are audited true-but-minor, 2 audited wrong, 4 audited real defects the
goldens lack, 15 carry goldens and 36 are unaudited judge FP. Judge FP are mostly not wrong claims: the audit found 2 wrong of 85.
But the hidden part is not pure noise: every hidden golden and every hidden real defect is a finding the reviewer itself had
labelled `consider`, and some are real bugs (3 High golden bugs at 30%).

Rules: R1 = rank(`behaves`) + rank(severity then confidence). R2 = rank(`behaves` + `importance`) + rank(severity then
confidence). `sev` = severity then confidence alone. Ranks over all findings of the run. "Hide the bottom X%" hides
round(n*X) findings; ties straddling the cut are split pro rata, so some counts are expected values (fractions).
Goldens count goldens (a finding can match two); the category columns count findings.

## 1. Opus high, with audit labels (283 findings)

Categories (findings): golden 103 (carrying 117 goldens), audited real defect missing from goldens 34, true-but-minor 47,
wrong 2, unverifiable 2, unaudited FP 92 (other repositories than Cal.com and Sentry), neither 3. Cell = hidden / total (share hidden).

| Rule | Cut | Findings hidden | Goldens | HC goldens | Real defect (audit) | True but minor | Wrong | Unverifiable | Unaudited FP | Precision kept |
|---|---|---|---|---|---|---|---|---|---|---|
| R1 | 20% | 57 | 7 / 117 (6.0%) | 1 / 51 (2.0%) | 3 / 34 (8.8%) | 20 / 47 (42.6%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 24 / 92 (26.1%) | 46.4% |
| R1 | 30% | 85 | 17 / 117 (14.5%) | 3 / 51 (5.9%) | 4 / 34 (11.8%) | 26 / 47 (55.3%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 36 / 92 (39.1%) | 48.1% |
| R1 | 40% | 113 | 22 / 117 (18.8%) | 6 / 51 (11.8%) | 5 / 34 (14.7%) | 34 / 47 (72.3%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 50 / 92 (54.3%) | 52.8% |
| R1 | 50% | 142 | 31 / 117 (26.5%) | 8 / 51 (15.7%) | 11 / 34 (32.4%) | 41 / 47 (87.2%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 58 / 92 (63.0%) | 57.3% |
| R2 | 20% | 57 | 10 / 117 (8.5%) | 2 / 51 (3.9%) | 2 / 34 (5.9%) | 21 / 47 (44.7%) | 2 / 2 (100.0%) | 0 / 2 (0.0%) | 23 / 92 (25.0%) | 45.3% |
| R2 | 30% | 85 | 19 / 117 (16.2%) | 3 / 51 (5.9%) | 4 / 34 (11.8%) | 27.5 / 47 (58.5%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 33.5 / 92 (36.4%) | 47.3% |
| R2 | 40% | 113 | 29 / 117 (24.8%) | 5.7 / 51 (11.1%) | 4 / 34 (11.8%) | 33.7 / 47 (71.6%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 45 / 92 (48.9%) | 49.1% |
| R2 | 50% | 142 | 36 / 117 (30.8%) | 7 / 51 (13.7%) | 7 / 34 (20.6%) | 43 / 47 (91.5%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 55 / 92 (59.8%) | 54.0% |
| sev | 20% | 57 | 12.7 / 117 (10.9%) | 4.9 / 51 (9.6%) | 4.9 / 34 (14.4%) | 13.8 / 47 (29.3%) | 2 / 2 (99.0%) | 1 / 2 (50.0%) | 23.6 / 92 (25.6%) | 44.2% |
| sev | 30% | 85 | 22.5 / 117 (19.2%) | 7.8 / 51 (15.3%) | 5.6 / 34 (16.3%) | 21.8 / 47 (46.4%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 33.7 / 92 (36.7%) | 45.6% |
| sev | 40% | 113 | 32.3 / 117 (27.6%) | 10.7 / 51 (20.9%) | 6.1 / 34 (18.0%) | 29.9 / 47 (63.6%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 43.8 / 92 (47.7%) | 47.4% |
| sev | 50% | 142 | 42.4 / 117 (36.3%) | 13.7 / 51 (26.8%) | 6.7 / 34 (19.8%) | 38.2 / 47 (81.4%) | 2 / 2 (100.0%) | 1 / 2 (50.0%) | 54.3 / 92 (59.0%) | 49.9% |

Precision without a cut: 39.8%. Of the 85 audited FP, 34 are real defects (40%); among the audited FP hidden at 30% by R1 only 4 of 33 (12%) are, so R1 hides mostly the minor ones, but it does hide some real defects.

## 2. Every arm: goldens and High+Critical goldens hidden, precision of what stays

Cell = goldens hidden / High+Critical goldens hidden -> precision kept (%). Held-out runs are `../heldout/`.

### R1

| Arm | Goldens / HC | Precision, no cut | 20% | 30% | 40% | 50% |
|---|---|---|---|---|---|---|
| opus-high | 117 / 51 | 39.8% | 7 / 1 -> 46.4 | 17 / 3 -> 48.1 | 22 / 6 -> 52.8 | 31 / 8 -> 57.3 |
| haiku-high | 119 / 52 | 26.4% | 10 / 2 -> 30.3 | 11.5 / 2 -> 34.1 | 16 / 4 -> 38.1 | 21 / 7 -> 43.6 |
| heldout:11-11-v1.9.0-opus-5-5-medium | 114 / 50 | 45.2% | 13 / 3 -> 50.0 | 20 / 4 -> 52.8 | 29 / 8 -> 55.2 | 36 / 10 -> 60.5 |
| heldout:11-11-v1.9.0-sonnet-5-5-high | 122 / 52 | 39.1% | 5 / 0 -> 46.4 | 11 / 2 -> 50.0 | 19 / 3 -> 53.9 | 31 / 8 -> 57.2 |
| heldout:11-11-v1.9.0-sonnet-5-5-medium | 103 / 44 | 49.0% | 5 / 0 -> 57.6 | 9 / 0 -> 63.1 | 16 / 2 -> 67.4 | 26 / 5 -> 70.6 |
| heldout:11-12-v1.9.0-opus-5-5-high-r2 | 117 / 52 | 40.6% | 9 / 1 -> 46.6 | 11 / 1 -> 52.2 | 22 / 7 -> 54.3 | 31 / 10 -> 58.1 |
| heldout:11-12-v1.9.0-opus-5-5-high-r3 | 112 / 48 | 39.9% | 5 / 1 -> 47.3 | 12 / 4 -> 50.5 | 21 / 5 -> 53.8 | 30 / 6 -> 57.3 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r2 | 117 / 52 | 35.8% | 8 / 2 -> 41.6 | 17 / 4 -> 43.9 | 21 / 7 -> 49.0 | 28 / 9 -> 54.6 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r3 | 123 / 54 | 36.2% | 8 / 1 -> 41.8 | 12 / 2 -> 45.9 | 19 / 4 -> 50.0 | 32 / 9 -> 52.9 |
| heldout:11-26-v1.22.0-sonnet-5-5-high | 121 / 54 | 38.2% | 10 / 3 -> 43.4 | 15 / 4 -> 47.3 | 21 / 6 -> 51.5 | 28 / 8 -> 57.1 |
| heldout:11-10-v1.10.0-haiku-5-5-high-opus-verifier | 106 / 45 | 26.0% | 9 / 4 -> 29.6 | 13 / 6 -> 32.4 | 17.5 / 7 -> 35.5 | 24 / 8 -> 39.6 |

### R2

| Arm | Goldens / HC | Precision, no cut | 20% | 30% | 40% | 50% |
|---|---|---|---|---|---|---|
| opus-high | 117 / 51 | 39.8% | 10 / 2 -> 45.3 | 19 / 3 -> 47.3 | 29 / 5.7 -> 49.1 | 36 / 7 -> 54.0 |
| haiku-high | 119 / 52 | 26.4% | 8 / 1 -> 30.8 | 10 / 2 -> 34.6 | 16 / 3 -> 38.1 | 28 / 7 -> 40.4 |
| heldout:11-11-v1.9.0-opus-5-5-medium | 114 / 50 | 45.2% | 11 / 2 -> 51.0 | 20 / 3 -> 52.8 | 31 / 8 -> 53.9 | 42 / 11 -> 55.8 |
| heldout:11-11-v1.9.0-sonnet-5-5-high | 122 / 52 | 39.1% | 6 / 1 -> 46.2 | 11 / 2 -> 50.0 | 22 / 5 -> 52.4 | 31 / 6 -> 56.5 |
| heldout:11-11-v1.9.0-sonnet-5-5-medium | 103 / 44 | 49.0% | 5 / 0 -> 57.6 | 8 / 1 -> 63.3 | 16.5 / 2 -> 66.5 | 26.5 / 5.5 -> 70.2 |
| heldout:11-12-v1.9.0-opus-5-5-high-r2 | 117 / 52 | 40.6% | 8 / 1 -> 47.0 | 13 / 2 -> 51.0 | 22 / 4 -> 53.7 | 33 / 11 -> 56.4 |
| heldout:11-12-v1.9.0-opus-5-5-high-r3 | 112 / 48 | 39.9% | 6 / 0 -> 46.9 | 14 / 3 -> 49.5 | 24 / 5 -> 52.1 | 34 / 9 -> 55.3 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r2 | 117 / 52 | 35.8% | 10 / 2 -> 40.8 | 17 / 3 -> 43.7 | 21 / 5 -> 49.0 | 33 / 9 -> 51.2 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r3 | 123 / 54 | 36.2% | 7.5 / 1 -> 42.0 | 14 / 2 -> 45.2 | 22 / 5 -> 48.8 | 29 / 7 -> 53.7 |
| heldout:11-26-v1.22.0-sonnet-5-5-high | 121 / 54 | 38.2% | 10 / 2 -> 43.5 | 13 / 3 -> 48.2 | 22 / 6 -> 51.0 | 33 / 9 -> 54.3 |
| heldout:11-10-v1.10.0-haiku-5-5-high-opus-verifier | 106 / 45 | 26.0% | 7 / 1 -> 30.3 | 14 / 5 -> 32.1 | 18 / 7 -> 35.3 | 28 / 7 -> 37.7 |

### sev

| Arm | Goldens / HC | Precision, no cut | 20% | 30% | 40% | 50% |
|---|---|---|---|---|---|---|
| opus-high | 117 / 51 | 39.8% | 12.7 / 4.9 -> 44.2 | 22.5 / 7.8 -> 45.6 | 32.3 / 10.7 -> 47.4 | 42.4 / 13.7 -> 49.9 |
| haiku-high | 119 / 52 | 26.4% | 11 / 3.4 -> 29.9 | 18.7 / 6 -> 31.7 | 27.6 / 9.2 -> 33.8 | 36.5 / 12.3 -> 36.6 |
| heldout:11-11-v1.9.0-opus-5-5-medium | 114 / 50 | 45.2% | 17.4 / 7.1 -> 48.1 | 26 / 9.6 -> 49.6 | 34.9 / 12.1 -> 51.8 | 43.9 / 14.7 -> 54.8 |
| heldout:11-11-v1.9.0-sonnet-5-5-high | 122 / 52 | 39.1% | 15.5 / 4.6 -> 42.5 | 24.3 / 7.7 -> 44.3 | 33.4 / 10.8 -> 46.9 | 41.7 / 13.7 -> 50.7 |
| heldout:11-11-v1.9.0-sonnet-5-5-medium | 103 / 44 | 49.0% | 8.9 / 2.7 -> 55.4 | 13.4 / 3.9 -> 59.5 | 18 / 5 -> 64.9 | 27.3 / 6.4 -> 68.7 |
| heldout:11-12-v1.9.0-opus-5-5-high-r2 | 117 / 52 | 40.6% | 15.8 / 7.4 -> 43.8 | 23.2 / 9.9 -> 46.2 | 30.2 / 12 -> 49.4 | 37.2 / 14.2 -> 53.7 |
| heldout:11-12-v1.9.0-opus-5-5-high-r3 | 112 / 48 | 39.9% | 10.8 / 3.9 -> 45.0 | 19.6 / 6.4 -> 47.0 | 28.5 / 8.8 -> 49.6 | 37.1 / 11.2 -> 53.1 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r2 | 117 / 52 | 35.8% | 12.7 / 5.7 -> 39.7 | 20.4 / 8.4 -> 42.0 | 28 / 11 -> 44.9 | 37.7 / 13.4 -> 48.1 |
| heldout:11-12-v1.9.0-sonnet-5-5-high-r3 | 123 / 54 | 36.2% | 14.6 / 4.9 -> 39.6 | 23.3 / 8.6 -> 41.5 | 32 / 12.3 -> 44.1 | 41 / 15.2 -> 47.6 |
| heldout:11-26-v1.22.0-sonnet-5-5-high | 121 / 54 | 38.2% | 14.4 / 5.1 -> 41.7 | 22.2 / 7.9 -> 44.1 | 30.1 / 10.5 -> 46.9 | 39.4 / 12.5 -> 50.3 |
| heldout:11-10-v1.10.0-haiku-5-5-high-opus-verifier | 106 / 45 | 26.0% | 12.5 / 4.8 -> 28.5 | 17.9 / 6.9 -> 30.5 | 26.1 / 9.1 -> 32.1 | 34.6 / 11.3 -> 34.3 |

Pooled over the nine held-out runs (1035 goldens, 451 High+Critical, precision without a cut 37.8%):

| Rule | Cut | Goldens hidden | HC hidden | FP hidden | Precision kept |
|---|---|---|---|---|---|
| R1 | 20% | 72 (7.0%) | 15 (3.3%) | 27.1% | 43.7% |
| R1 | 30% | 120 (11.6%) | 27 (6.0%) | 40.2% | 47.4% |
| R1 | 40% | 185.5 (17.9%) | 49 (10.9%) | 52.0% | 51.0% |
| R1 | 50% | 266 (25.7%) | 73 (16.2%) | 63.3% | 55.2% |
| R2 | 20% | 70.5 (6.8%) | 10 (2.2%) | 27.3% | 43.8% |
| R2 | 30% | 124 (12.0%) | 24 (5.3%) | 39.9% | 47.1% |
| R2 | 40% | 198.5 (19.2%) | 47 (10.4%) | 51.1% | 50.2% |
| R2 | 50% | 289.5 (28.0%) | 74.5 (16.5%) | 61.7% | 53.4% |
| sev | 20% | 122.6 (11.8%) | 46.2 (10.2%) | 24.4% | 41.5% |
| sev | 30% | 190.3 (18.4%) | 69.3 (15.4%) | 36.1% | 43.7% |
| sev | 40% | 261.2 (25.2%) | 91.6 (20.3%) | 47.6% | 46.5% |
| sev | 50% | 339.9 (32.8%) | 112.6 (25.0%) | 58.9% | 49.9% |

## 3. Hidden goldens at the 30% cut by R1

`sev` is the reviewer's own severity; `b` and `i` are Jev `behaves` and `importance` (0 to 4); G is the golden's severity and category. Full golden text in `results.json`. Listing is ordered by R1 (lowest first).

### opus-high: 15 hidden golden findings of 85 hidden, 3 with a High or Critical golden

High or Critical goldens (finding title, then golden text):

- `keycloak-36880-flat` #2, sev consider, b 2.71, i 3.82: In V2, deleting a client leaves its permission resource behind
  - G High bug: Inconsistent feature flag bug causing orphaned permissions. The AdminPermissions event listener, responsible for cleaning up permissions upon role, client, or group removal, is incorrectly guarded by the ADMIN_FINE_GRAINED_AUTHZ (V1) featur...
- `grafana-94942` #1, sev consider, b 2.35, i 3.71: Legacy parse path still reaches the stub and reports SQL expressions as invalid SQL
  - G High api: The DB methods NewInMemoryDB().RunCommands, DB.QueryFramesInto, and DB.TablesList in pkg/expr/sql/db.go return hardcoded 'not implemented' errors after removing the go-duck dependency.
- `cal.com-14943` #1, sev consider, b 3.06, i 3.77: A failing update in the catch block now aborts the whole batch
  - G High concurrency: Using retryCount: reminder.retryCount + 1 reads a possibly stale value and can lose increments under concurrency; consider an atomic increment via Prisma (increment: 1) to avoid race conditions (also applies to the similar update in the cat...

All hidden golden findings:

| PR | id | sev | b | i | G | Finding title |
|---|---|---|---|---|---|---|
| cal.com-22532 | 2 | consider | 2.21 | 2.88 | Medium bug | Does `updateMany` with empty `data` actually bump `SelectedCalendar.updatedAt`? |
| keycloak-33832-flat | 3 | consider | 2.43 | 3.49 | Low speculative | New abstract `order()` breaks external CryptoProvider implementations |
| cal.com-22345 | 0 | consider | 1.91 | 3.04 | Low bug | Two branches of getBaseConditions can never run |
| keycloak-36880-flat | 3 | consider | 2.03 | 1 | Low style | Dead code and unused imports |
| sentry-93824-flat | 3 | consider | 2.11 | 1.6 | Low test_gap, Medium test_gap | `time.sleep(0.1)` does nothing because the test patched `time.sleep` to a no-op |
| keycloak-36880-flat | 2 | consider | 2.71 | 3.82 | High bug | In V2, deleting a client leaves its permission resource behind |
| discourse-graphite-2 | 7 | consider | 2.27 | 0.31 | Low style | Typo in property name `stopNotificiationsText` |
| grafana-94942 | 1 | consider | 2.35 | 3.71 | High api | Legacy parse path still reaches the stub and reports SQL expressions as invalid SQL |
| discourse-graphite-1 | 3 | consider | 2.88 | 3.84 | Medium data | Downsize loop ignores failures and flattens or fails on animated GIFs |
| keycloak-37634 | 3 | consider | 2.42 | 3.63 | Low doc_defect | Javadoc says '3-letters' shortcut, but the decoder requires exactly 2 characters and nothing ch... |
| keycloak-38446-flat | 3 | consider | 2.93 | 3.79 | Low bug | Federated recovery credential has no id and cannot be disabled |
| discourse-graphite-8 | 4 | consider | 2.43 | 1.14 | Medium api | remove_member spec uses PUT, but the route is DELETE |
| keycloak-37634 | 4 | consider | 2.43 | 1.46 | Low bug | testIncorrectGrantType passes on a NullPointerException, not the intended validation |
| cal.com-14943 | 1 | consider | 3.06 | 3.77 | High concurrency | A failing update in the catch block now aborts the whole batch |
| sentry-77754 | 4 | consider | 2.54 | 0.1 | Low style, Low style | Typo in test name |

### haiku-high: 11 hidden golden findings of 134 hidden, 2 with a High or Critical golden

High or Critical goldens (finding title, then golden text):

- `cal.com-7232` #2, sev consider, b 2.26, i 3.65: Immediate SendGrid cancel on reschedule leaves no retry if the cancel fails
  - G High data: When immediateDelete is true, the deleteScheduledEmailReminder function cancels the SendGrid email but fails to delete the corresponding WorkflowReminder record from the database. This creates orphaned database entries and is inconsistent w...
- `discourse-graphite-4` #18, sev consider, b 2.54, i 3.76: Feed item without content would abort the whole poll
  - G High bug: Calling `i.content.scrub` assumes that `i.content` is always populated. However, many RSS feeds do not provide a `content` field, leading to a potential nil pointer exception when `i.content` is nil. A fallback to `description` should be im...

All hidden golden findings:

| PR | id | sev | b | i | G | Finding title |
|---|---|---|---|---|---|---|
| discourse-graphite-4 | 14 | consider | 1.09 | 1.87 | Medium bug | Stray `end if` in the header block |
| discourse-graphite-1 | 7 | consider | 2.31 | 3.42 | Medium data | Does gifsicle accept a percentage for `--resize-fit`? |
| cal.com-22532 | 5 | consider | 2.12 | 2.3 | Medium bug | SelectedCalendar.updatedAt is bumped on every cache refresh but nothing in this part reads it |
| cal.com-7232 | 2 | consider | 2.26 | 3.65 | High data | Immediate SendGrid cancel on reschedule leaves no retry if the cancel fails |
| discourse-graphite-4 | 18 | consider | 2.54 | 3.76 | High bug | Feed item without content would abort the whole poll |
| keycloak-37429-flat | 8 | consider | 1.88 | 0.71 | Low style, Low style | Naming and unused parameters |
| discourse-graphite-2 | 6 | consider | 1.96 | 0.07 | Low style | Misspelled property name stopNotificiationsText |
| keycloak-36880-flat | 10 | consider | 2.05 | 1.63 | Low style | Unused helper and imports in ClientPermissionsV2 |
| discourse-graphite-8 | 9 | consider | 2.06 | 1.04 | Medium api | The remove_member test sends PUT, but the route is DELETE; coverage gaps remain |
| keycloak-37634 | 6 | consider | 2.1 | 1.84 | Low doc_defect | Javadoc says 3-letter shortcuts; the format requires 2 letters |
| sentry-greptile-5-flat | 2 (half-hidden) | consider | 2.76 | 3.32 | Low bug | Error `id` is paired with the wrong nodestore value when a node is missing |

Mean Jev scores of the golden findings, hidden against kept (30%, R1): Opus `behaves` 2.45 against 3.3, `importance` 2.51 against 3.29; Haiku `behaves` 2.1 against 3.22, `importance` 2.15 against 3.31.

### Pattern (read from the lists and `golden_findings_hidden_by_feature_30pct_R1` in `results.json`)

- Every hidden golden finding, in both arms, was labelled `consider` by the reviewer. None was `blocker` or `fix`. R1 hides 15 of 42 `consider` golden findings in Opus (36%) and about 10.5 of 45 in Haiku (23%), and none of the others.
- Roughly half are low-stakes goldens: typos, dead code, a test name, a Javadoc wording, a test that sends the wrong HTTP verb. Low-severity goldens are the bulk of the loss (Opus: 8 of 20 Low goldens hidden against 3 of 40 High; Haiku: 4.5 of 20 against 2 of 42).
- The rest are real bugs the reviewer rated `consider`, with Jev `importance` 3 to 4 but `behaves` 2.2 to 3.1: stale or lost write under concurrency, orphaned data on delete, a hard-coded 'not implemented' stub, a missing nil guard, a failing update aborting a batch. They are hidden because their severity rank is low and `behaves` is mid-range, not because Jev thought them unimportant. R2 (which adds `importance`) hides the same number of High+Critical in Opus at 30% (3).
- By reading, 2 of the 3 Opus High+Critical findings look like clean matches of their golden (the Keycloak V2 orphaned permissions finding, the Grafana stub finding); the Cal.com one describes a different defect of the same function from the golden's stale `retryCount` read, so the match is loose. This is my reading, not checked.
- Jev did not score these as wrong: most hidden goldens sit at `behaves` 2 (Opus: 10 of the 13 goldens with that score are hidden), and several titles are questions or hedges ("Does X actually...?"). Not tested beyond the titles.

## 4. Audited real-defect findings hidden at 30% (Opus high, R1)

Four of 34. Audit has no golden; claim is the auditor's restatement, kind and would-fix from `audit.csv`.

| PR | id | sev | b | i | Audit kind / would fix | Finding title | Auditor's claim |
|---|---|---|---|---|---|---|---|
| sentry-95633-flat | 8 | consider | 2.18 | 2.69 | test-gap / yes | Commit assertions can race the worker's `finally` block | The offset-commit unit test can observe an earlier partial commit after its processing-complete event and fail its final-offset assertion. |
| cal.com-10967 | 7 | consider | 2.28 | 3.75 | bug / yes | Member calendars without credentialId end up on the organizer's credentials | A collective member destination without credentialId is processed with organizer credentials and can create a duplicate organizer event. |
| sentry-greptile-2-flat | 6 | consider | 2.59 | 3.59 | bug / yes | ZUNIONSTORE sums scores for duplicate payloads, which distorts eviction order | ZUNIONSTORE adds duplicate payload scores, allowing older redelivered spans to survive eviction ahead of newer spans. |
| sentry-greptile-2-flat | 7 | consider | 2.39 | 1.09 | bug / maybe | Redirect depth limit cut from 10000 to 1000, and the comment explaining it was removed | Reducing redirect traversal from 10000 to 1000 can split a deep segment instead of joining its spans under the actual ancestor. |

All four were `consider`. Two are bugs the auditor would fix with high confidence (Cal.com collective members processed with the organizer's credentials, a duplicate event; Sentry ZUNIONSTORE summing scores of duplicate payloads), one is a test race and one is a `maybe` (redirect depth cut 10000 to 1000). Same pattern as the goldens: real, but filed `consider`. The hidden set is small (4), so no pattern beyond that is claimable.

## Limits

- One Opus high run and one Haiku high run for the audit comparison; audit labels exist for 85 of 177 Opus FP (Cal.com and Sentry only), by one model auditor, no human check. The 92 unaudited FP (Discourse, Grafana, Keycloak) and 3 findings matching neither are unknown.
- Counts are expected values where ties straddle the cut; `sev` has few distinct values so its cut is mostly pro rata. The listing in section 3 and 4 uses R1 only, and one Haiku finding (`sentry-greptile-5-flat` #2) is half-hidden.
- Jev saw the code from the pull request's current head for about half the findings (see `../README.md`); a hidden golden may be hidden partly for that reason.
- Pattern statements are from reading 15 and 11 findings; nothing here is a test of significance. The hidden-by-feature table in `results.json` is descriptive.
- A "golden" is a known bug from the benchmark list, not all real bugs: hiding the bottom 30% costs the audited real-defect findings above in addition to the goldens counted.
