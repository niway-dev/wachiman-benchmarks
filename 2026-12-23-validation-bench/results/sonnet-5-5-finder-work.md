# sonnet-5-5-finder, on work: STOPS

finder-lean on Sonnet 5.5.

**Why:** all bugs up 3 points or more: yes; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: no.

40 pull requests, one pass each side, claude-sonnet-5-5 high. Engine `00432913` with `WACHIMAN_EXP_ONE_READER=finder`, `WACHIMAN_ADAPTIVE_SQUAD=0`, against `sonnet-5-5-v2`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 16/50 (32.0%) | 21/50 (42.0%) | +10.0 | -3.9 to +24.5 | 9 / 4 |
| All bugs found | 51/269 (19.0%) | 70/269 (26.0%) | +7.1 | +1.9 to +15.2 | 36 / 17 |
| Strict precision | 46.7% | 39.0% | -7.7 | -15.2 to +0.0 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 33.6 | 23.5 | -30.0% | -38.5 to -18.4 |
| Minutes, summed | 102.3 | 86.3 | -15.6% | -25.1 to -5.4 |
| Comments | 105 | 172 | +63.8% | +40.3 to +96.5 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place * | 13/66 (19.7%) | 22/66 (33.3%) | +13.6 | +5.3 to +23.0 | 11 / 2 |
| failure_path * | 10/33 (30.3%) | 9/33 (27.3%) | -3.0 | -19.2 to +18.2 | 3 / 4 |
| unusual_case | 7/30 (23.3%) | 7/30 (23.3%) | +0.0 | -10.0 to +10.0 | 1 / 1 |
| stale_state * | 3/28 (10.7%) | 3/28 (10.7%) | +0.0 | -13.3 to +7.9 | 1 / 1 |
| concurrency | 5/27 (18.5%) | 5/27 (18.5%) | +0.0 | -13.0 to +17.6 | 2 / 2 |
| external_contract * | 5/25 (20.0%) | 6/25 (24.0%) | +4.0 | -16.0 to +26.9 | 4 / 3 |
| lost_behaviour * | 3/24 (12.5%) | 8/24 (33.3%) | +20.8 | +0.0 to +43.5 | 6 / 1 |
| access | 1/10 (10.0%) | 2/10 (20.0%) | +10.0 | +0.0 to +30.0 | 2 / 1 |
| local_logic | 3/9 (33.3%) | 3/9 (33.3%) | +0.0 | -33.3 to +66.7 | 2 / 2 |
| cost | 0/8 (0.0%) | 2/8 (25.0%) | +25.0 | +0.0 to +66.7 | 2 / 0 |
| test_or_docs | 0/7 (0.0%) | 2/7 (28.6%) | +28.6 | +0.0 to +66.7 | 2 / 0 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
