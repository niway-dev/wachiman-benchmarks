# cheap-v1, on work: GOES ON

The reader of 1.27.0 with the verifier and the new questions, without hunk ledger, lead or specialists, and told not to report a missing test on its own.

**Why:** all bugs up 3 points or more: no; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: yes; at least 15% cheaper.

40 pull requests, one pass each side, claude-opus-5-5 high. Engine `def6b730` with `WACHIMAN_EXP_PROMPT=v1`, `WACHIMAN_ADAPTIVE_SQUAD=0`, `WACHIMAN_EXP_LEAN_READER=1`, `WACHIMAN_EXP_QUESTIONS=1`, `WACHIMAN_EXP_STATE_QUESTIONS=1`, `WACHIMAN_EXP_OBLIGATIONS=1`, against `27d3179c`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 23/50 (46.0%) | 21/50 (42.0%) | -4.0 | -14.9 to +5.5 | 2 / 4 |
| All bugs found | 78/269 (29.0%) | 76/269 (28.3%) | -0.7 | -4.1 to +2.5 | 15 / 17 |
| Strict precision | 49.0% | 47.7% | -1.3 | -8.5 to +6.4 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 75.1 | 50.9 | -32.2% | -39.9 to -25.1 |
| Minutes, summed | 158.2 | 100.7 | -36.4% | -41.2 to -30.4 |
| Comments | 149 | 153 | +2.7% | -11.8 to +17.9 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 20/66 (30.3%) | 23/66 (34.8%) | +4.5 | -4.5 to +14.8 | 6 / 3 |
| failure_path * | 15/33 (45.5%) | 13/33 (39.4%) | -6.1 | -13.5 to +0.0 | 0 / 2 |
| unusual_case | 6/30 (20.0%) | 6/30 (20.0%) | +0.0 | -11.4 to +16.0 | 2 / 2 |
| stale_state * | 5/28 (17.9%) | 4/28 (14.3%) | -3.6 | -17.4 to +8.1 | 1 / 2 |
| concurrency * | 7/27 (25.9%) | 5/27 (18.5%) | -7.4 | -21.1 to +7.4 | 1 / 3 |
| external_contract * | 7/25 (28.0%) | 5/25 (20.0%) | -8.0 | -21.1 to +0.0 | 0 / 2 |
| lost_behaviour | 7/24 (29.2%) | 7/24 (29.2%) | +0.0 | +0.0 to +0.0 | 1 / 1 |
| access * | 2/10 (20.0%) | 3/10 (30.0%) | +10.0 | +0.0 to +30.0 | 1 / 0 |
| local_logic | 4/9 (44.4%) | 5/9 (55.6%) | +11.1 | +0.0 to +42.9 | 1 / 0 |
| cost | 2/8 (25.0%) | 2/8 (25.0%) | +0.0 | -30.0 to +42.9 | 1 / 1 |
| test_or_docs | 2/7 (28.6%) | 2/7 (28.6%) | +0.0 | -42.9 to +42.9 | 1 / 1 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
