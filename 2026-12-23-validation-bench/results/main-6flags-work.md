# main-6flags, on work: GOES ON

Wachiman main `6f534aaf` with its six improvement switches on.

**Why:** all bugs up 3 points or more: yes; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: yes.

40 pull requests, one pass each side, claude-opus-5-5 high. Engine `6f534aaf` with `WACHIMAN_EXP_ONE_READER=code-first`, `WACHIMAN_EXP_CALLEE_BODIES=1`, `WACHIMAN_EXP_ENCLOSING_CODE=1`, `WACHIMAN_EXP_VERIFY_EVIDENCE=1`, `WACHIMAN_EXP_SECOND_LOOK=1`, `WACHIMAN_EXP_SECOND_LOOK_DEPS=1`, against `27d3179c`. 2026-12-29. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 23/50 (46.0%) | 31/50 (62.0%) | +16.0 | +6.2 to +26.1 | 8 / 0 |
| All bugs found | 78/269 (29.0%) | 98/269 (36.4%) | +7.4 | +1.2 to +13.6 | 31 / 11 |
| Strict precision | 49.0% | 59.4% | +10.4 | +2.6 to +17.8 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 75.1 | 84.8 | +12.9% | -4.8 to +36.5 |
| Minutes, summed | 158.2 | 219.4 | +38.6% | +26.5 to +51.7 |
| Comments | 149 | 160 | +7.4% | -7.0 to +27.6 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 20/66 (30.3%) | 30/66 (45.5%) | +15.2 | +6.1 to +28.3 | 11 / 1 |
| failure_path | 15/33 (45.5%) | 16/33 (48.5%) | +3.0 | -10.8 to +15.2 | 3 / 2 |
| unusual_case | 6/30 (20.0%) | 14/30 (46.7%) | +26.7 | +10.8 to +45.5 | 9 / 1 |
| stale_state | 5/28 (17.9%) | 4/28 (14.3%) | -3.6 | -9.1 to +0.0 | 0 / 1 |
| concurrency | 7/27 (25.9%) | 6/27 (22.2%) | -3.7 | -15.4 to +13.6 | 1 / 2 |
| external_contract | 7/25 (28.0%) | 7/25 (28.0%) | +0.0 | -12.5 to +9.1 | 1 / 1 |
| lost_behaviour | 7/24 (29.2%) | 10/24 (41.7%) | +12.5 | -5.7 to +32.0 | 4 / 1 |
| access | 2/10 (20.0%) | 2/10 (20.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
| local_logic | 4/9 (44.4%) | 4/9 (44.4%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
| cost | 2/8 (25.0%) | 2/8 (25.0%) | +0.0 | -50.0 to +57.1 | 2 / 2 |
| test_or_docs | 2/7 (28.6%) | 2/7 (28.6%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
