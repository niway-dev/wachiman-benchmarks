# How a change to Wachiman is tried

Status, 2026-12-24: **in use; `finder-lean` is the first ADOPT.** What to try next is in [NEXT.md](NEXT.md). The goal is more High and Critical bugs (P0 and P1) than the other tools.

| File | What it holds |
| --- | --- |
| [CHANGES.md](CHANGES.md) | The list: every idea, what it aims at, and its result. Written by the script |
| [changes.json](changes.json) | The same list as the script reads it: engine commit and switches of each change. Edit this one |
| [order.tsv](order.tsv) | The 168 pull requests in the order fixed before any score was seen |
| [labels.json](labels.json) | The question each bug needed, for the breakdown |
| `results/<change>-<group>.md` and `.json` | One standard result per run |

## The loop

1. **Add the change** to `changes.json`: one idea, its engine commit, its switches and the kinds of bug it aims at. One change
   at a time.
2. **Start it.** The script reviews, grades, compares and writes the result. No agent has to watch it.
   ```bash
   python3 -I scripts/trial.py check <change>     # what it will run and cost; calls no model
   python3 -I scripts/trial.py start <change>     # in the background; the same command resumes
   python3 -I scripts/trial.py status
   ```
3. **Read the result.** The first line is the verdict. To learn why, read `won-lost.md`, which the script leaves next to the
   run, outside this repository, with the text of each bug won or lost.
4. **Confirm.** Changes that go on are put together as one entry, tried on `work`, then run once with `--group confirm`.
5. **Only an ADOPT on Confirm turns a switch on by default.** The full 168 are run again only to publish a figure.

## The two groups

| Group | Pull requests | Bugs | P0+P1 | Pass 1 found, P0+P1 | Pass 1 found, all | Strict precision | $ at list price |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `work` | first 40 | 269 | 50 | 46.0% | 29.0% | 49.0% | 75 |
| `confirm` | other 128 | 777 | 177 | 41.8% | 28.7% | 45.0% | 232 |
| All | 168 | 1,046 | 227 | 42.7% | 28.8% | 45.9% | 308 |

**Decided by the owner on 2026-12-24.** Ideas are tried on `work`, on Sonnet 5.5 first because a trial costs about $24 instead of $59. `confirm` was used once, for
`finder-lean` on Opus. It stays closed until one final version holds every change that went on, and then runs on each model whose default would change.

Bugs of `work` can be read to get ideas. Nobody reads the bugs of `confirm`: the script gives counts only.

## The rules

Each side is one pass on the same pull requests, compared bug by bug. Intervals are 95%, by drawing whole pull requests again.

| Group | Verdict | When |
| --- | --- | --- |
| `work` | GOES ON | All bugs up 3 points or more, P0+P1 down 5 at most, strict precision down 3 at most. Or cost down 15% or more, all bugs down 3 at most, and the same two limits |
| `work` | STOPS | Anything else |
| `confirm` | ADOPT | The P0+P1 interval is above zero and strict precision falls 3 points at most |
| `confirm` | ADOPT, CHEAPER | Cost down 15% or more, the P0+P1 interval stays above -3 points, strict precision falls 3 at most |
| `confirm` | HARMFUL | The P0+P1 interval is below zero |
| `confirm` | NOT SHOWN | Anything else. It is not reported as a small gain |

**Against another change.** A change that builds on an adopted one names it: `"against": "finder-lean"` in `changes.json`. That change's
runs take the baseline's place, with the same rules, model and effort. The same engine and switches twice give NOISE, not a verdict.

**Declared for `code-first` on 2026-12-24, before its first run.** It has to pass the `work` rules against `finder-lean`. The goals it was built
for, on `work`: at most 1 severe bug fewer in net, cost down 20% or more, and 60% fewer comments on tests, docs and cleanup. It is dropped
if it loses 3 severe bugs or more in net, or 2 or more because a file was taken for a test or a document. `finder-lean-2` runs next to it: a
difference that the same engine also gives against itself is noise.

**Another model.** A change names its `"model"`, and `"against"` names a rival on the same model. The rival that starts a model has
`"isBaseline": true`: `sonnet-5-5-v2` for Sonnet 5.5. The script refuses to compare two models.

**Model-agnostic rule (decided by the owner on 2026-12-26).** Do not discard a reasoning-heavy idea (such as a second look or
dependency source reading) solely because it fails on Sonnet 5.5: earlier trials showed `finder-lean`, dependency sources, and a
second look all failed on Sonnet 5.5 while winning on Opus 5.5. A negative on Sonnet 5.5 only withholds enabling the switch by
default on Sonnet 5.5; confirm the idea on Opus 5.5 here, or evaluate it on Claude 5.6 (Sonnet 5.6 / Opus 5.6) on `wachiman-41`.
Sonnet 5.5 remains the right screen for noise-reduction changes such as `code-first`.

**Declared for `sonnet-5-5-code-first` on 2026-12-24, before its first run.** It has to pass the `work` rules against `sonnet-5-5-v2`, the engine Sonnet users have today.
`sonnet-5-5-finder` failed them on precision alone (-7.7 points, the limit is -3). Its figures are also read next to `sonnet-5-5-finder`: 3 severe bugs fewer in net, or more, drops it.

**Declared for `sonnet-5-5-enclosing-code` on 2026-12-24, before its first run.** It has to pass the `work` rules against `sonnet-5-5-finder`, which differs only in
this switch. An offline check, which calls no model, says the added code holds the place of 11 of the 37 places behind the severe bugs that run missed, and every place of 3 of those 16 bugs. So
the most it can explain is about 3 severe bugs won; more than that is chance or an indirect effect, and is reported as such. It is dropped if it loses 2 severe bugs
or more in net, or if the cost goes up more than 25%, even with GOES ON.
Result: GOES ON by one bug (9 more of 269; 8 would have failed), at the same cost. The three severe bugs whose whole code the switch added were all missed again, and one of
the five severe bugs won had part of its missing code added. So the gain is not explained by the intended mechanism, and it needs a repeat before it is believed.

**Declared for `sonnet-5-5-enclosing-code-2` on 2026-12-25, before its first run.** The same engine and switches again, against `sonnet-5-5-v2`, the engine Sonnet users have
today. The first run beat that engine too, but that comparison was made after seeing the result; this one is declared. The first result holds if this run passes the `work` rules
against `sonnet-5-5-v2`, finds 20 severe bugs or more (the first found 23) and keeps strict precision at 43% or more (the first had 47%). It does not say how much the
enclosing code adds to the five questions: that needs `sonnet-5-5-finder-2` as well.
Result: STOPS on precision (39.8%, down 6.9 points from `sonnet-5-5-v2`), so the first result does not hold. It found 22 severe bugs, 70 in all, for $25.9: the same as
`sonnet-5-5-finder` in all bugs and precision. The same engine twice gave 79 and 70 bugs, and 47.0% and 39.8% precision: one pass cannot show a difference of that size.

**Why all bugs filter on `work` and only P0+P1 decide on `confirm`.** `work` has 50 severe bugs, so one is 2 points. A
simulation gives the chance of proving a real gain with one pass on each side:

| Real gain | P0+P1, 40 | P0+P1, 84 | P0+P1, 128 | All bugs, 40 |
| --- | --- | --- | --- | --- |
| 5 points | 11% | 23% | 31% | 32% |
| 8 points | 20% | 44% | 58% | 62% |
| 10 points | 28% | 54% | 78% | 79% |
| 15 points | 53% | 88% | 97% | 96% |

With P0+P1 deciding on 40, most real gains would be thrown away. A change that finds only minor bugs can pass `work` and still
cannot be adopted.

**How often the filter is wrong.** In the simulation, without the precision limit, `work` lets through 10% of changes that do nothing, 44%
of those worth 3 points, 70% of those worth 5 and 92% of those worth 8. On real repeats of one engine, on another benchmark
with half the bugs per pull request, the whole filter let 26% through. `confirm` is there to stop those.

## Limits

- The noise is taken from another benchmark until `repeat`, the first entry of the list, runs the same engine again here.
- The question breakdown used all 168 pull requests, so `confirm` is unseen for tuning and not for choosing ideas.
- The labels come from a model. A second labelling of 200 bugs agreed on 81%.
- Opus 5.5 and Sonnet 5.5 have a baseline, both at high effort. Another model needs its own. Sonnet's covers `work` only.
- An idea that wins on one model is not assumed to win on the other: the five questions passed on Opus and not on Sonnet.
- Both sides review the same prepared input, made by the baseline engine. A change to how the diff is read from git needs its own.
- Trying many changes on `work` wears it out: a change shaped by its misses proves nothing until `confirm`. Each run on `confirm`
  spends some of it too, which is why changes go there together.
