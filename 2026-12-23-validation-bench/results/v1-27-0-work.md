# v1-27-0, on work: STOPS

The last release of version 1 with its own defaults, to know what version 2 gained.

**Why:** all bugs up 3 points or more: no; P0+P1 not down more than 5 points: yes; strict precision not down more than 3 points: no.

40 pull requests, one pass each side, claude-opus-5-5 high. Engine `v1.27.0`, against `27d3179c`. 2026-12-24. A sample figure, not a Validation Bench score.

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| **P0+P1 found** | 23/50 (46.0%) | 23/50 (46.0%) | +0.0 | -8.0 to +7.8 | 2 / 2 |
| All bugs found | 78/269 (29.0%) | 69/269 (25.7%) | -3.3 | -7.0 to +0.4 | 16 / 25 |
| Strict precision | 49.0% | 36.1% | -12.9 | -20.1 to -5.7 | |

| | Before | After | Change | 95% interval |
| --- | --- | --- | --- | --- |
| Cost, $ at list price | 75.1 | 33.8 | -55.0% | -60.5 to -49.3 |
| Minutes, summed | 158.2 | 69.3 | -56.2% | -60.8 to -50.7 |
| Comments | 149 | 183 | +22.8% | +5.9 to +40.9 |

By the question the bug needed (`*` is what this change aims at):

| | Before | After | Change, points | 95% interval | Won / lost |
| --- | --- | --- | --- | --- | --- |
| other_place | 20/66 (30.3%) | 14/66 (21.2%) | -9.1 | -18.5 to -1.1 | 2 / 8 |
| failure_path | 15/33 (45.5%) | 12/33 (36.4%) | -9.1 | -28.9 to +9.5 | 3 / 6 |
| unusual_case | 6/30 (20.0%) | 5/30 (16.7%) | -3.3 | -12.9 to +9.1 | 1 / 2 |
| stale_state | 5/28 (17.9%) | 5/28 (17.9%) | +0.0 | -8.8 to +9.7 | 1 / 1 |
| concurrency | 7/27 (25.9%) | 8/27 (29.6%) | +3.7 | -6.7 to +20.0 | 3 / 2 |
| external_contract | 7/25 (28.0%) | 5/25 (20.0%) | -8.0 | -22.7 to +7.7 | 1 / 3 |
| lost_behaviour | 7/24 (29.2%) | 5/24 (20.8%) | -8.3 | -15.2 to +0.0 | 0 / 2 |
| access | 2/10 (20.0%) | 2/10 (20.0%) | +0.0 | -27.3 to +27.3 | 1 / 1 |
| local_logic | 4/9 (44.4%) | 5/9 (55.6%) | +11.1 | +0.0 to +42.9 | 1 / 0 |
| cost | 2/8 (25.0%) | 4/8 (50.0%) | +25.0 | +0.0 to +57.1 | 2 / 0 |
| test_or_docs | 2/7 (28.6%) | 3/7 (42.9%) | +14.3 | +0.0 to +50.0 | 1 / 0 |
| platform_version | 1/2 (50.0%) | 1/2 (50.0%) | +0.0 | +0.0 to +0.0 | 0 / 0 |
