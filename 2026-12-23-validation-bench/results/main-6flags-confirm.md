# main-6flags, on confirm: ADOPT

Wachiman main `6f534aaf` with its six improvement switches on.

**Why:** the P0+P1 interval is above zero and strict precision holds.

128 pull requests, one pass each side, claude-opus-5-5 high. Engine `6f534aaf` with `WACHIMAN_EXP_ONE_READER=code-first`, `WACHIMAN_EXP_CALLEE_BODIES=1`, `WACHIMAN_EXP_ENCLOSING_CODE=1`, `WACHIMAN_EXP_VERIFY_EVIDENCE=1`, `WACHIMAN_EXP_SECOND_LOOK=1`, `WACHIMAN_EXP_SECOND_LOOK_DEPS=1`, against `27d3179c`. 2026-12-29. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 74/177 (41.8%) | 92/177 (52.0%) | +10.2 | +3.9 to +16.4 | 27 / 9 |
| All bugs found | 223/777 (28.7%) | 284/777 (36.6%) | +7.9 | +4.7 to +11.1 | 113 / 52 |
| Strict precision | 45.0% | 57.7% | +12.7 | +6.9 to +18.1 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 232.4 | 244.8 | +5.3% | -3.5 to +16.1 |
| Minutes, summed | 509.1 | 642.7 | +26.3% | +18.3 to +34.2 |
| Comments | 478 | 468 | -2.1% | -13.8 to +12.6 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 32/127 (25.2%) | 55/127 (43.3%) | +18.1 | +11.3 to +25.8 | 29 / 6 |
| failure_path | 40/123 (32.5%) | 55/123 (44.7%) | +12.2 | +3.5 to +22.0 | 26 / 11 |
| unusual_case | 29/114 (25.4%) | 43/114 (37.7%) | +12.3 | +5.2 to +18.8 | 15 / 1 |
| concurrency | 23/79 (29.1%) | 26/79 (32.9%) | +3.8 | -3.4 to +12.1 | 8 / 5 |
| external_contract | 25/73 (34.2%) | 24/73 (32.9%) | -1.4 | -9.7 to +7.0 | 4 / 5 |
| stale_state | 20/64 (31.2%) | 24/64 (37.5%) | +6.2 | -6.9 to +18.6 | 9 / 5 |
| lost_behaviour | 17/51 (33.3%) | 20/51 (39.2%) | +5.9 | -7.5 to +21.3 | 8 / 5 |
| local_logic | 7/40 (17.5%) | 9/40 (22.5%) | +5.0 | -6.1 to +18.2 | 4 / 2 |
| platform_version | 9/34 (26.5%) | 12/34 (35.3%) | +8.8 | -2.9 to +22.6 | 4 / 1 |
| access | 4/25 (16.0%) | 6/25 (24.0%) | +8.0 | -7.7 to +23.1 | 3 / 1 |
| test_or_docs | 11/24 (45.8%) | 3/24 (12.5%) | -33.3 | -56.0 to -8.0 | 2 / 10 |
| cost | 6/23 (26.1%) | 7/23 (30.4%) | +4.3 | +0.0 to +15.8 | 1 / 0 |
