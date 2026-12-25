# sonnet-5-5-enclosing-code-2, on work: STOPS

sonnet-5-5-enclosing-code again, against the baseline engine, to see if the first result holds.

**Why:** all bugs up 3 points or more: yes; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: no.

40 pull requests, one pass each side, claude-sonnet-5-5 high. Engine `023f10b5` with `WACHIMAN_EXP_ONE_READER=finder`, `WACHIMAN_ADAPTIVE_SQUAD=0`, `WACHIMAN_EXP_ENCLOSING_CODE=1`, against `sonnet-5-5-v2`. 2026-12-25. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 16/50 (32.0%) | 22/50 (44.0%) | +12.0 | +0.0 to +25.0 | 10 / 4 |
| All bugs found | 51/269 (19.0%) | 70/269 (26.0%) | +7.1 | +2.0 to +14.0 | 37 / 18 |
| Strict precision | 46.7% | 39.8% | -6.9 | -13.4 to -0.2 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 33.6 | 25.9 | -22.8% | -34.0 to -10.4 |
| Minutes, summed | 102.3 | 89.8 | -12.2% | -24.3 to +2.4 |
| Comments | 105 | 171 | +62.9% | +33.7 to +102.7 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 13/66 (19.7%) | 23/66 (34.8%) | +15.2 | +4.1 to +26.0 | 11 / 1 |
| failure_path | 10/33 (30.3%) | 7/33 (21.2%) | -9.1 | -29.4 to +12.0 | 4 / 7 |
| unusual_case | 7/30 (23.3%) | 7/30 (23.3%) | +0.0 | -16.7 to +11.4 | 2 / 2 |
| stale_state | 3/28 (10.7%) | 3/28 (10.7%) | +0.0 | -11.1 to +13.3 | 1 / 1 |
| concurrency | 5/27 (18.5%) | 6/27 (22.2%) | +3.7 | -11.1 to +24.0 | 4 / 3 |
| external_contract | 5/25 (20.0%) | 6/25 (24.0%) | +4.0 | -8.7 to +19.0 | 2 / 1 |
| lost_behaviour * | 3/24 (12.5%) | 8/24 (33.3%) | +20.8 | +4.8 to +38.1 | 5 / 0 |
| access | 1/10 (10.0%) | 1/10 (10.0%) | +0.0 | +0.0 to +0.0 | 1 / 1 |
| local_logic * | 3/9 (33.3%) | 4/9 (44.4%) | +11.1 | -20.0 to +66.7 | 2 / 1 |
| cost | 0/8 (0.0%) | 4/8 (50.0%) | +50.0 | +20.0 to +100.0 | 4 / 0 |
| test_or_docs | 0/7 (0.0%) | 1/7 (14.3%) | +14.3 | +0.0 to +50.0 | 1 / 0 |
| platform_version | 1/2 (50.0%) | 0/2 (0.0%) | -50.0 | -100.0 to +0.0 | 0 / 1 |
