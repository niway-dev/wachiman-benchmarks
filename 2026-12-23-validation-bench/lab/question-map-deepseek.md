# DeepSeek with and without the question map

**Status, 2026-12-28: measured in the lab, one run for each row.** Do not use the map with DeepSeek: it adds noise on every pull request and no severe bugs that we can show. Without the map
DeepSeek is cheap and quiet, and finds far fewer severe bugs than Sonnet 5.6 or Opus 5.5. These are plain agents outside the engine; no release holds the map.

## In one minute

- **The map with DeepSeek**, 14 pull requests: 14 of 20 serious defects against 13 without it, and 219 comments of noise against 10. Noise went up in all 14.
- **DeepSeek without the map**, 40 pull requests of `work`: 25 of 50 severe bugs for $3.68. Sonnet 5.6 found 42 for $34.53 and Opus 5.5 found 37 for $46.87.
- **Does the map suit some models and not others?** Not shown. It finds more bugs with the three models tried, nearly all of them low. Only Sonnet 5.5 seems to gain serious ones, 13 to 17, and that
  comes from three pull requests.
- **Noise is not the same as low.** A low bug is real and small. Noise is a comment nobody should have written. The two are counted apart below.

## What was run

DeepSeek V4.1 Flash, effort `low`, through Wachiman's OpenCode adapter at `6f534aaf`, on an OpenCode Go subscription. The prompts are the [published ones](question-map-prompts.md). "Without the map" is
one reader that sees the whole change once. The Claude rows were run between 2026-12-24 and 2026-12-25 and are the ones in [question-map.md](question-map.md), except Sonnet 5.6, which comes from another lab
([draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107)).

Prices are list prices. DeepSeek is priced with models.dev ($0.15 input, $0.60 output, $0.003 cache read, per million tokens), the list that
[matched the plan's own meter](../../2026-12-23-opencode-go-plan-usage/README.md).

## 14 pull requests of agent-orchestrator: 74 known defects, 20 serious

| Reader | Serious | All | Comments | Matching | Cost |
| --- | --- | --- | --- | --- | --- |
| DeepSeek, no map | 13 | 42 | 78 | 56% | $1.20 |
| Sonnet 5.5, no map | 13 | 33 | 80 | 41% | $4.46 |
| Opus 5.5 high, no map | 18 | 46 | 99 | 44% | $16.69 |
| Map by Sonnet 5.5, answered by DeepSeek | 14 | 56 | 361 | 23% | $10.52, of which $8.44 is the map |
| Map and answers by DeepSeek | 14 | 58 | 448 | 19% | $3.29 |
| Map and answers by Sonnet 5.5 | 17 | 62 | 307 | 27% | $23.58 |
| Map by Sonnet 5.5, answered by Opus 5.5 high | 17 | 66 | 389 | 25% | $47.60 |

"Matching" is the share of comments that describe a listed defect. The list is incomplete, so what does not match is **not** all noise.

### What the map changes, pull request by pull request

| Model | Serious | 95% interval | All | 95% interval | Noise | Pull requests with more noise |
| --- | --- | --- | --- | --- | --- | --- |
| DeepSeek | 13 to 14 | -3 to +5 | 42 to 58 | +7 to +25 | 10 to 219 | 14 of 14 |
| Sonnet 5.5 | 13 to 17 | 0 to +9 | 33 to 62 | +21 to +37 | 13 to 106 | 13 of 14 |
| Opus 5.5 high | 18 to 17 | -3 to 0 | 46 to 66 | +13 to +28 | not judged with the map | |

The intervals draw whole pull requests again. They do not cover the chance of one run: the same map method with Sonnet 5.5 found 33, 26 and 27 of 45 bugs in three runs.

## `work`: 40 pull requests, 269 bugs, 50 severe

| Reader | Severe | All | Comments | Matching | Cost | $ a pull request |
| --- | --- | --- | --- | --- | --- | --- |
| **DeepSeek, no map** | **25** | **99** | 167 | 60% | $3.68 | 0.09 |
| Sonnet 5.6 high, no map, with hints | 42 | 153 | 360 | 47% | $34.53 | 0.86 |
| Opus 5.5 high, no map, with hints | 37 | 112 | 210 | 53% | $46.87 | 1.17 |
| Map and answers by Sonnet 5.5 | 38 | 175 | 658 | 33% | $71.35 | 1.78 |

Against DeepSeek on the same pull requests, with 95% intervals:

| Reader | Severe | All | Noise |
| --- | --- | --- | --- |
| Sonnet 5.6 high | +17 (+10 to +24) | +54 (+33 to +80) | +36 (+18 to +56) |
| Opus 5.5 high | +12 (+6 to +18) | +13 (+2 to +25) | +2 (-10 to +13) |
| Map and answers by Sonnet 5.5 | +13 (+7 to +19) | +76 (+38 to +120) | +234 (+149 to +326) |

An earlier run of the same Sonnet 5.6 reader found 41 severe bugs, so its 42 is not a lucky run.

Two things make this comparison unequal. The Sonnet 5.6 and Opus 5.5 readers got hints about the code from a script, and DeepSeek did not; the lab that wrote them found
[the same bugs without them](../INDEX.md#what-the-reader-is-given). And most of these pull requests merged before Claude 5.6 finished training, so it may have seen the fixes. The map was not run with DeepSeek here.

## What each comment is

Sonnet 5.5 medium opened the code behind every comment and said if the failure can happen, how much it matters, if the change introduced it and if it repeats another. Each comment is counted once.
"Serious" is from the list of known bugs. That list only tells P0 and P1 from P2, so **medium and low are this judge's opinion**, for listed and new bugs alike.

| Set | Reader | Serious | High or medium | Low | Doubtful | Noise | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 14 | DeepSeek, no map | 13 | 4 | 46 | 5 | 10 (13%) | 78 |
| 14 | Sonnet 5.5, no map | 13 | 6 | 41 | 7 | 13 (16%) | 80 |
| 14 | Opus 5.5 high, no map | 18 | 9 | 55 | 11 | 6 (6%) | 99 |
| 14 | DeepSeek, map | 14 | 7 | 165 | 43 | 219 (49%) | 448 |
| 14 | Sonnet 5.5, map | 17 | 16 | 135 | 33 | 106 (35%) | 307 |
| 40 | DeepSeek, no map | 25 | 29 | 71 | 15 | 27 (16%) | 167 |
| 40 | Sonnet 5.6 high, no map | 42 | 63 | 149 | 43 | 63 (18%) | 360 |
| 40 | Opus 5.5 high, no map | 37 | 39 | 79 | 26 | 29 (14%) | 210 |
| 40 | Sonnet 5.5, map | 38 | 52 | 233 | 74 | 261 (40%) | 658 |

"Doubtful" is a comment the judge could not settle, or a listed bug it called wrong. "Serious" counts comments; one can describe two bugs.

### What the noise is made of

| Set | Reader | Not a defect | Repeats another | On purpose | Older than the change | Cannot happen | Nobody would notice |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 14 | DeepSeek, no map | 3 | 3 | 2 | 1 | 0 | 1 |
| 14 | Sonnet 5.5, no map | 5 | 0 | 6 | 1 | 1 | 0 |
| 14 | Opus 5.5 high, no map | 3 | 0 | 1 | 2 | 0 | 0 |
| 14 | DeepSeek, map | 100 | 42 | 36 | 31 | 10 | 0 |
| 14 | Sonnet 5.5, map | 33 | 43 | 20 | 9 | 1 | 0 |
| 40 | DeepSeek, no map | 5 | 7 | 2 | 9 | 4 | 0 |
| 40 | Sonnet 5.6 high, no map | 9 | 21 | 9 | 22 | 2 | 0 |
| 40 | Opus 5.5 high, no map | 11 | 4 | 6 | 8 | 0 | 0 |
| 40 | Sonnet 5.5, map | 113 | 71 | 28 | 28 | 12 | 9 |

## Can a stronger model filter the noise?

**No, on this test, 2026-12-29.** The idea: DeepSeek writes many comments for little money, and a better model throws the bad ones away. Opus 5.6 at effort `high` opened the code behind each of the 448 map
comments on the 14 pull requests, with the [published filter prompt](question-map-prompts.md#4-the-filter). One run.

| Comments kept | Comments | All, of 74 | Serious, of 20 | Matching | Cost, with the review |
| --- | --- | --- | --- | --- | --- |
| DeepSeek, no map | 78 | 42 | 13 | 56% | $1.20 |
| DeepSeek, map, every comment | 448 | 58 | 14 | 19% | $3.29 |
| After Sonnet 5.5 medium | 257 | 50 | 12 | 28% | $6.96 |
| After Opus 5.6 high | 263 | 49 | 13 | 27% | $32.71 |
| After Opus 5.6 high, medium and above only | 57 | 21 | 11 | 51% | $32.71 |
| Opus 5.5 high reads the change itself, no map | 99 | 46 | 18 | 44% | $16.69 |

"After" drops what the model calls wrong, on purpose, not a defect, unnoticeable or older than the change.

- **The better model does not filter better here.** It keeps about as many comments and bugs as Sonnet 5.5, for eight times the price ($29.42 against $3.67).
- **The filter costs more than a good review.** Opus 5.5 reads the same changes for $16.69 and finds 18 serious defects.
- **Most of what is left is low, not false.** Of the 263 comments kept, 206 are low. The short list drops them, and more than half of the listed bugs with them.
- **"Noise" depends on who judges.** Of the 177 comments with no listed bug that Sonnet 5.5 would drop, Opus 5.6 keeps 57. Read the noise counts on this page as one judge's view.

## Time, failures and the plan

- **Time.** One DeepSeek read took 8.4 minutes a pull request on the 14 and 8.2 on the 40 (longest, 25), with several running at once. With the map it took 11.1, and 3.6 more for the first map. Sonnet 5.5 took 1.6 and
  Opus 5.5 took 3.9.
- **Failures.** None of the 170 calls that started came back with an error or a broken answer. The five failures of the [2026-12-20 report](../../2026-12-20-opencode-deepseek-validation/README.md) were on an engine from before the fixes.
- **One checkout was refused before any call.** `apache/nuttx` 20614 holds a link, `fs/zipfs/zlib`, that points outside the repository, and the OpenCode adapter will not open such a folder. The link was removed from
  the test copy, which changes no file of the pull request. Anyone who reviews a repository like that with OpenCode gets the same refusal.
- **Plan.** $10.70 at list price for everything on this page, about 11% of a week of the plan ($100 for this model). Two calls cut by a pause are not counted.

## Limits

- One run for each row. The gap in noise with DeepSeek holds on all 14 pull requests; a gap of one to four serious bugs could be chance.
- The judge of the noise errs. On an earlier sample a stronger model called 2 of 15 listed bugs false. The judge is also Sonnet 5.5, which wrote some of the comments it judged.
- The 14 pull requests were picked because CodeRabbit found a lot in them, and the tools under test helped to write the list. `work` holds bugs we have read.
- Only effort `low` was run in full. `high` was tried on one pull request and stopped because it was slow.
- Not run: the row "Map by Sonnet 5.5, answered by DeepSeek" was not judged for noise, and Sonnet 5.6 was never run on the 14.

## Raw data

[question-map-deepseek.json](question-map-deepseek.json) has the counts for each pull request and reader, the comment classes, the intervals and the ids of the bugs DeepSeek found on `work`. The comments, matches and
verdicts hold Validation Bench text, so they are kept outside git in a permanent folder of the owner's machine, with the log of every DeepSeek call. The raw event stream of each call was not kept.
