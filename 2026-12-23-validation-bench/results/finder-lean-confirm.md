# finder-lean, on confirm: ADOPT

The one reader with five open questions in place of the four passes, with the verifier, without lead or specialists, and with files that have a finding counted as read.

**Why:** the P0+P1 interval is above zero and strict precision holds.

128 pull requests, one pass each side, claude-opus-5-5 high. Engine `00432913` with `WACHIMAN_EXP_ONE_READER=finder`, `WACHIMAN_ADAPTIVE_SQUAD=0`, against `27d3179c`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 74/177 (41.8%) | 98/177 (55.4%) | +13.6 | +6.7 to +20.2 | 32 / 8 |
| All bugs found | 223/777 (28.7%) | 316/777 (40.7%) | +12.0 | +8.6 to +15.8 | 135 / 42 |
| Strict precision | 45.0% | 46.1% | +1.2 | -3.9 to +5.5 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 232.4 | 177.1 | -23.8% | -29.0 to -17.2 |
| Minutes, summed | 509.1 | 476.2 | -6.5% | -12.1 to -0.5 |
| Comments | 478 | 661 | +38.3% | +24.2 to +56.1 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place * | 32/127 (25.2%) | 57/127 (44.9%) | +19.7 | +12.5 to +27.6 | 29 / 4 |
| failure_path * | 40/123 (32.5%) | 53/123 (43.1%) | +10.6 | +2.1 to +22.0 | 21 / 8 |
| unusual_case | 29/114 (25.4%) | 45/114 (39.5%) | +14.0 | +6.4 to +20.8 | 17 / 1 |
| concurrency | 23/79 (29.1%) | 27/79 (34.2%) | +5.1 | -3.6 to +15.4 | 10 / 6 |
| external_contract * | 25/73 (34.2%) | 26/73 (35.6%) | +1.4 | -7.7 to +10.4 | 7 / 6 |
| stale_state * | 20/64 (31.2%) | 23/64 (35.9%) | +4.7 | -6.8 to +15.9 | 8 / 5 |
| lost_behaviour * | 17/51 (33.3%) | 27/51 (52.9%) | +19.6 | +5.6 to +34.7 | 13 / 3 |
| local_logic | 7/40 (17.5%) | 13/40 (32.5%) | +15.0 | +2.3 to +30.3 | 7 / 1 |
| platform_version | 9/34 (26.5%) | 14/34 (41.2%) | +14.7 | +5.6 to +25.0 | 5 / 0 |
| access | 4/25 (16.0%) | 8/25 (32.0%) | +16.0 | -4.3 to +36.8 | 6 / 2 |
| test_or_docs | 11/24 (45.8%) | 15/24 (62.5%) | +16.7 | -8.7 to +40.9 | 8 / 4 |
| cost | 6/23 (26.1%) | 8/23 (34.8%) | +8.7 | -15.4 to +33.3 | 4 / 2 |
