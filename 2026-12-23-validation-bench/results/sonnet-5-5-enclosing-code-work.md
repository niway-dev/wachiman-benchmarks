# sonnet-5-5-enclosing-code, on work: GOES ON

sonnet-5-5-finder, with the whole enclosing function of each changed production file next to the diff, so the reader does not have to open the file to see it.

**Why:** all bugs up 3 points or more: yes; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: yes.

40 pull requests, one pass each side, claude-sonnet-5-5 high. Engine `023f10b5` with `WACHIMAN_EXP_ONE_READER=finder`, `WACHIMAN_ADAPTIVE_SQUAD=0`, `WACHIMAN_EXP_ENCLOSING_CODE=1`, against `sonnet-5-5-finder`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 21/50 (42.0%) | 23/50 (46.0%) | +4.0 | -4.5 to +14.3 | 5 / 3 |
| All bugs found | 70/269 (26.0%) | 79/269 (29.4%) | +3.3 | -1.3 to +8.2 | 29 / 20 |
| Strict precision | 39.0% | 47.0% | +8.0 | +0.2 to +15.4 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 23.5 | 23.3 | -0.9% | -9.4 to +8.4 |
| Minutes, summed | 86.3 | 80.8 | -6.4% | -14.8 to +4.3 |
| Comments | 172 | 164 | -4.7% | -13.3 to +6.0 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 22/66 (33.3%) | 29/66 (43.9%) | +10.6 | +1.4 to +21.9 | 10 / 3 |
| failure_path | 9/33 (27.3%) | 9/33 (27.3%) | +0.0 | -16.7 to +15.2 | 3 / 3 |
| unusual_case | 7/30 (23.3%) | 5/30 (16.7%) | -6.7 | -23.8 to +4.3 | 1 / 3 |
| stale_state | 3/28 (10.7%) | 4/28 (14.3%) | +3.6 | +0.0 to +16.0 | 2 / 1 |
| concurrency | 5/27 (18.5%) | 7/27 (25.9%) | +7.4 | -9.7 to +36.4 | 4 / 2 |
| external_contract | 6/25 (24.0%) | 3/25 (12.0%) | -12.0 | -32.0 to +0.0 | 1 / 4 |
| lost_behaviour * | 8/24 (33.3%) | 9/24 (37.5%) | +4.2 | -19.0 to +25.8 | 4 / 3 |
| access | 2/10 (20.0%) | 1/10 (10.0%) | -10.0 | -30.0 to +0.0 | 0 / 1 |
| local_logic * | 3/9 (33.3%) | 4/9 (44.4%) | +11.1 | +0.0 to +33.3 | 1 / 0 |
| cost | 2/8 (25.0%) | 5/8 (62.5%) | +37.5 | +10.0 to +71.4 | 3 / 0 |
| test_or_docs | 2/7 (28.6%) | 2/7 (28.6%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
