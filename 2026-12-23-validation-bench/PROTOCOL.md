# How a change to Wachiman is tried

Status, 2026-12-23: **built, no change tried yet.** The goal is more High and Critical bugs (P0 and P1) than the other tools.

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
- Everything is compared with Opus 5.5 at high effort. Another model needs its own baseline.
- Both sides review the same prepared input, made by the baseline engine. A change to how the diff is read from git needs its own.
- Trying many changes on `work` wears it out: a change shaped by its misses proves nothing until `confirm`. Each run on `confirm`
  spends some of it too, which is why changes go there together.
