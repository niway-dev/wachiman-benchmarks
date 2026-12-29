# What we know and what to try next

Status, 2026-12-24: **nothing here is on by default in any release.** The engines `00432913` and `32560613` are commits of an unpublished
Wachiman branch. Start here before a new trial. **To know if an idea was already tried, read [INDEX.md](INDEX.md).** The rules
are in [PROTOCOL.md](PROTOCOL.md) and the engine trials in [CHANGES.md](CHANGES.md).

## In short

- **On Opus 5.5 the five questions replace version 2's reader.** They found more serious bugs on 128 pull requests nobody had
  read, for less money ([ADOPT](results/finder-lean-confirm.md)).
- **On Sonnet 5.5, the default Claude model of the product, they do not pass yet.** They find more bugs and cost less, but too many
  comments match nothing ([STOPS](results/sonnet-5-5-finder-work.md)).
- **Sending the whole function around each change has no proven gain yet.** Its first run found 79 bugs with 47.0% precision; the same engine
  again found 70 with 39.8% ([first](results/sonnet-5-5-enclosing-code-work.md), [repeat](results/sonnet-5-5-enclosing-code-2-work.md)). The owner
  keeps it to be tried again, also together with other changes.
- **The next step is less noise.** `code-first` is built for that and has not run.

## Where each engine stands

The same 40 pull requests (`work`), one pass each:

| Engine | Model | P0+P1 of 50 | All bugs of 269 | Strict precision | Comments | $ per review |
| --- | --- | --- | --- | --- | --- | --- |
| 1.27.0 | Opus 5.5 | 23 | 69 | 36.1% | 183 | 0.85 |
| v2 (`27d3179c`) | Opus 5.5 | 23 | 78 | 49.0% | 149 | 1.88 |
| **Five questions** | Opus 5.5 | **32** | **103** | 48.5% | 196 | 1.47 |
| v2 (`27d3179c`) | Sonnet 5.5 | 16 | 51 | 46.7% | 105 | 0.84 |
| Five questions | Sonnet 5.5 | 21 | 70 | 39.0% | 172 | 0.59 |
| Five questions and enclosing code | Sonnet 5.5 | 23 | 79 | 47.0% | 164 | 0.58 |
| The same engine again | Sonnet 5.5 | 22 | 70 | 39.8% | 171 | 0.65 |

- **These 40 favour the five questions a little**: their misses were read while the questions were written. On the other 128, with
  Opus, the gain in P0+P1 was 13.6 points instead of 18.0.
- **Version 2 did not find more serious bugs than 1.27.0 here** (23 and 23, interval -8.0 to +7.8). It gained precision, at 2.2 times the cost.
- **On Sonnet, only the gain in all bugs is shown** (+7.1 points, +1.9 to +15.2). For P0+P1 it is +10.0, -3.9 to +24.5.
- **Agent-orchestrator gives one result against them**: on 9 known defects with Sonnet they caught 10 of 27, and two improved versions of v2
  caught 13 and 15 ([details](../agent-orchestrator/README.md#against-v2-on-four-other-pull-requests)).

## How much of the noise is tests, docs and cleanup

The same finished runs, counted again without the comments of those three topics (`scripts/by_topic.py`):

| Engine, `work` | P0+P1 | All bugs | Strict precision | Comments |
| --- | --- | --- | --- | --- |
| 1.27.0, Opus | 23 to 23 | 69 to 64 | 36.1% to 61.0% | 183 to 100 |
| v2, Opus | 23 to 23 | 78 to 76 | 49.0% to 65.7% | 149 to 108 |
| Five questions, Opus | 32 to 32 | 103 to 102 | 48.5% to 60.3% | 196 to 156 |
| v2, Sonnet | 16 to 15 | 51 to 46 | 46.7% to 63.8% | 105 to 69 |
| Five questions, Sonnet | 21 to 21 | 70 to 67 | 39.0% to 56.1% | 172 to 114 |

With the filter, the five questions on Sonnet have more bugs and more precision than today's v2 without it, and less precision than v2 with
it. **It is a lead, not a result**: for Sonnet this count was made after the scores were seen. For Opus it was declared before the run.

## What still gets away

On the 128, the five questions with Opus miss 79 of 177 serious bugs (45%). No gain is shown for three kinds:

| Kind | Found by v2 | Found by the five questions | Idea |
| --- | --- | --- | --- |
| `external_contract` | 25 of 73 | 26 of 73 | `read-dependency`: 332 of 336 reviews had no installed package to open, so the model judged the dependency from memory |
| `stale_state` | 20 of 64 | 23 of 64 | `while-it-waits` |
| `concurrency` | 23 of 79 | 27 of 79 | `while-it-waits` |

That both ideas address the cause is a hypothesis. A lab outside the engine has tried both on chosen pull requests: a second question in the same session
adds bugs, mostly because it is a second look, and the source of the libraries finds bugs the repository cannot show. The figures, what failed and the ideas
left are in [LESSONS.md](LESSONS.md).

## The next trials, in order

| | Trial | What it answers | Built | About, at list price |
| --- | --- | --- | --- | --- |
| 1 | `sonnet-5-5-code-first` | Does asking only over the code bring the precision back on Sonnet? | yes | $24 |
| 2 | `sonnet-5-5-finder-2` | How much does a score on Sonnet move by chance? | yes | $24 |
| 3 | `code-first` | The same on Opus, against the five questions | yes | $59 |
| 4 | `code-comments-only` | The filter alone, if `code-first` loses bugs | no | $24 on Sonnet |
| 5 | `while-it-waits` | One more question, for `stale_state` and `concurrency`. In the lab, a second question worked and a longer first one did not ([why](LESSONS.md#held)) | no | $24 on Sonnet |
| 6 | `read-dependency` | The dependency's real behaviour, for `external_contract`. In the lab it worked best as a second question ([why](LESSONS.md#held)) | no | unknown |
| 7 | One final version, on `confirm` | The changes that went on, together | no | up to $180 on each model |

**Waiting for the owner's yes, outside this order:** the [question map](lab/question-map.md) on the 128 of `confirm`. On `work` it found 175 bugs against 112 for one plain read, with no gain in
severe ones. It is not proven until that run, about $320 to $335 in two steps, the first for $70. With
[DeepSeek](lab/question-map-deepseek.md) it was tried on 14 pull requests and the answer is no: 209 more comments of noise and no gain in serious bugs that we can show.

`WACHIMAN_EXP_ENCLOSING_CODE` can be added to any of these on an engine that has it. Compare each combination with the same engine without the
switch, and repeat both sides: the same engine moved by 9 bugs and 7 points of precision between two runs.

The figures are the cost of the closest finished run, without grading; grading adds $15 to $19 on Sonnet. The last one for Sonnet includes its v2 baseline on the 128, which has
never run.

```bash
python3 -I scripts/trial.py check sonnet-5-5-code-first     # what it will run and cost; calls no model
python3 -I scripts/trial.py start sonnet-5-5-code-first     # reviews, grades, compares and writes the result
python3 -I scripts/by_topic.py sonnet-5-5-code-first        # its noise by topic
```

Each run needs the owner's yes, and enough of the week's quota: `run.py` holds new reviews from 85% on (`MAX_WEEK`).
