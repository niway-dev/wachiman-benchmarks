# one-reader-lean, on work: GOES ON

The one reader in four passes with the verifier, without lead or specialists: in the first trial of one-reader-questions the reader alone found 27 of its 28 severe bugs.

**Why:** all bugs up 3 points or more: no; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: yes; at least 15% cheaper.

40 pull requests, one pass each side, claude-opus-5-5 high. Engine `5264ca83` with `WACHIMAN_EXP_ONE_READER=1`, `WACHIMAN_ADAPTIVE_SQUAD=0`, against `27d3179c`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 23/50 (46.0%) | 28/50 (56.0%) | +10.0 | +0.0 to +21.2 | 6 / 1 |
| All bugs found | 78/269 (29.0%) | 84/269 (31.2%) | +2.2 | -2.6 to +8.4 | 28 / 22 |
| Strict precision | 49.0% | 53.0% | +4.0 | -3.8 to +11.3 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 75.1 | 49.2 | -34.5% | -40.1 to -25.9 |
| Minutes, summed | 158.2 | 126.0 | -20.4% | -27.1 to -12.9 |
| Comments | 149 | 149 | +0.0% | -12.7 to +17.3 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place * | 20/66 (30.3%) | 29/66 (43.9%) | +13.6 | +5.5 to +26.1 | 11 / 2 |
| failure_path | 15/33 (45.5%) | 7/33 (21.2%) | -24.2 | -41.3 to -6.5 | 0 / 8 |
| unusual_case | 6/30 (20.0%) | 9/30 (30.0%) | +10.0 | +0.0 to +24.0 | 4 / 1 |
| stale_state | 5/28 (17.9%) | 4/28 (14.3%) | -3.6 | -23.1 to +13.0 | 2 / 3 |
| concurrency | 7/27 (25.9%) | 7/27 (25.9%) | +0.0 | -14.3 to +19.0 | 2 / 2 |
| external_contract | 7/25 (28.0%) | 6/25 (24.0%) | -4.0 | -19.0 to +7.4 | 1 / 2 |
| lost_behaviour * | 7/24 (29.2%) | 9/24 (37.5%) | +8.3 | +0.0 to +20.8 | 3 / 1 |
| access | 2/10 (20.0%) | 2/10 (20.0%) | +0.0 | -27.3 to +27.3 | 1 / 1 |
| local_logic | 4/9 (44.4%) | 4/9 (44.4%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
| cost | 2/8 (25.0%) | 3/8 (37.5%) | +12.5 | -42.9 to +66.7 | 3 / 2 |
| test_or_docs | 2/7 (28.6%) | 3/7 (42.9%) | +14.3 | +0.0 to +50.0 | 1 / 0 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
