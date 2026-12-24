# finder-lean, on work: GOES ON

The one reader with five open questions in place of the four passes, with the verifier, without lead or specialists, and with files that have a finding counted as read.

**Why:** all bugs up 3 points or more: yes; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: yes; at least 15% cheaper.

40 pull requests, one pass each side, claude-opus-5-5 high. Engine `00432913` with `WACHIMAN_EXP_ONE_READER=finder`, `WACHIMAN_ADAPTIVE_SQUAD=0`, against `27d3179c`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 23/50 (46.0%) | 32/50 (64.0%) | +18.0 | +6.0 to +31.1 | 10 / 1 |
| All bugs found | 78/269 (29.0%) | 103/269 (38.3%) | +9.3 | +4.3 to +16.3 | 42 / 17 |
| Strict precision | 49.0% | 48.5% | -0.5 | -9.0 to +7.8 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 75.1 | 58.6 | -22.0% | -30.6 to -10.1 |
| Minutes, summed | 158.2 | 155.4 | -1.8% | -11.3 to +8.4 |
| Comments | 149 | 196 | +31.5% | +9.2 to +57.9 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place * | 20/66 (30.3%) | 33/66 (50.0%) | +19.7 | +9.5 to +35.3 | 15 / 2 |
| failure_path * | 15/33 (45.5%) | 11/33 (33.3%) | -12.1 | -36.4 to +14.3 | 3 / 7 |
| unusual_case | 6/30 (20.0%) | 11/30 (36.7%) | +16.7 | +5.7 to +30.8 | 5 / 0 |
| stale_state * | 5/28 (17.9%) | 5/28 (17.9%) | +0.0 | -8.8 to +9.7 | 2 / 2 |
| concurrency | 7/27 (25.9%) | 11/27 (40.7%) | +14.8 | +3.1 to +33.3 | 6 / 2 |
| external_contract * | 7/25 (28.0%) | 7/25 (28.0%) | +0.0 | -12.5 to +9.1 | 1 / 1 |
| lost_behaviour * | 7/24 (29.2%) | 11/24 (45.8%) | +16.7 | +5.0 to +28.6 | 4 / 0 |
| access | 2/10 (20.0%) | 3/10 (30.0%) | +10.0 | -23.1 to +50.0 | 2 / 1 |
| local_logic | 4/9 (44.4%) | 5/9 (55.6%) | +11.1 | +0.0 to +42.9 | 1 / 0 |
| cost | 2/8 (25.0%) | 4/8 (50.0%) | +25.0 | -25.0 to +71.4 | 3 / 1 |
| test_or_docs | 2/7 (28.6%) | 1/7 (14.3%) | -14.3 | -50.0 to +0.0 | 0 / 1 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
