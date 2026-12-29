# The question map: more bugs, far more noise, closed

**Status, 2026-12-29: closed by the owner as a failed experiment. Do not build it or quote it as a result.** On 40 pull requests we had already studied it found many more bugs than one plain
read. Nearly all of the extra ones are low, it made far more noise (261 of its 658 comments, 40%), and we cannot show any gain in severe bugs. The run on the other 128 pull requests of the
set is not planned. It was a lab of plain agents outside the engine; no release holds it. Every count of this lab and of its sister lab: [lab-data.md](lab-data.md).

## Why it was tried, and why it was closed

**Tried because asking the exact question helps.** With the first map (written by Sonnet 5.5, answered by Opus 5.5 high, six pull requests of `work`), a question asked for 28 of the 60 bugs
and the reader reported 22 of those. No question asked for the other 32, and it reported 7 of them.

**Closed because the map paid for that with noise.** To ask for more bugs it asks many more questions, and the reader answers with many more comments. On `work`, by the same judge
(Sonnet 5.5, which opened the code behind every comment):

| 40 pull requests of `work` | Comments | Noise | Comments on a listed bug: severe, high, medium, low |
| --- | --- | --- | --- |
| One plain read, Opus 5.5 high | 210 | 29 (14%) | 37, 1, 28, 35 |
| Map, Sonnet 5.5 | 658 | 261 (40%) | 38, 2, 29, 84 |

"Noise" is a comment nobody should have written: a repeat, a failure that cannot happen, a choice made on purpose, not a defect, something nobody would notice, or a bug that was there
before the change. High, medium and low are the judge's opinion. The map's kinds of comment are in [question-loop.json](question-loop.json), the plain read's in
[recall-lab.json](recall-lab.json).

## In one minute

- **What it is.** Before anybody reviews, one agent splits the change into parts and writes concrete questions about each. Another agent answers every question with the code open.
  Everything runs on Sonnet 5.5.
- **What it found on `work`** (40 pull requests, one run): 175 of 269 bugs, against 112 for one read by Opus 5.5.
- **What it did not improve.** Severe bugs: 38 of 50 against 37. That is no gain.
- **What it added.** Noise: 261 comments against 29.
- **What it costs.** $1.78 a pull request against $1.17, and three times the comments (658 against 210).

## How it works

1. **Wide map.** One call sees the whole diff, puts every file in one part, gives the part a priority and writes its first questions.
2. **Sheet of cases.** One call for each part lists the places that changed and crosses each with a list of cases that break that kind of code: a list that shrinks between two reads,
   a flag that nobody clears, an old version running next to the new one. Each case becomes one question with its path and line.
3. **Reader.** One call for each part answers every question with "fine", "wrong" or "unsure" and the line that settles it. "Fine" needs a line it opened. Then it reports the
   defects, and may add its own.
4. **Filter, optional.** A cheap call opens the code behind each comment and drops some. It failed its rule (below).

The prompts, word for word: [question-map-prompts.md](question-map-prompts.md). Counts for each pull request: [question-map.json](question-map.json).

## What we measured

List prices. One run for each row. "Matching" is the share of comments that describe a bug in the list; the list is incomplete, so it is a floor and not a precision.

### `work`: 40 pull requests, 269 bugs, 50 severe

| Reader | Bugs | Severe | Comments | Matching | $ a pull request |
| --- | --- | --- | --- | --- | --- |
| One plain read, Opus 5.5 high | 112 | 37 | 210 | 53% | 1.17 |
| **Map, Sonnet 5.5** | **175** | **38** | 658 | 33% | 1.78 |
| Both together | 186 | 40 | 868 | | 2.96 |

The plain read here also got hints about the code from a script; the one on the 14 pull requests below did not. The gain in all bugs is +63, with a 95% interval of +26 to +107. In severe bugs it is +1, from -2 to +4. Six of the 40 were used to build it. On the other 34 it found 142 of 209 bugs
and 33 of 43 severe ones, against 96 and 32. The rule written before the run asked for 150 bugs, 37 severe and $2.50 a pull request at most: it passed.

### 14 pull requests of agent-orchestrator, 74 known defects, 20 serious

They are from 2026-11-19 to 2026-11-29, after the models finished training.

| Reader | Defects | Serious | Comments | Cost |
| --- | --- | --- | --- | --- |
| One plain read, Sonnet 5.5 | 33 | 13 | 80 | $4.46 |
| One plain read, Opus 5.5 high | 46 | 18 | 99 | $16.69 |
| **Map, Sonnet 5.5** | **62** | **17** | 307 | $23.58 |
| Map answered by Opus 5.5 medium | 60 | 15 | 336 | $31.87 |
| Map answered by Opus 5.5 high | 66 | 17 | 389 | $47.60 |
| Map answered by Opus 5.6 medium | 66 | 19 | 551 | $57.94 |

The gain over the plain Opus read is +16, from +7 to +25; the rule asked for 10. Paying for a dearer reader adds at most 4 defects.

## What failed

- **It does not repeat well on a small set.** On five pull requests with 45 bugs the same method found 33, then 26 and 27. The rule for the repeats asked for 30.
- **The filter loses severe bugs.** It lost none on the first two sets. On 34 more pull requests it lost 5 of the 33 found. It cut 658 comments to 381 and kept 146 of 175 bugs.
- **The short list loses more.** With only medium and above after the filter there are 4.5 comments a pull request, and 26 of those 33 severe bugs. The rule asked for 90%.
- **A second round in the same session** added 1 bug for $5.96.
- **A table of facts made by a parser** (ctags and ripgrep) gave a fifth fewer questions and no more bugs asked about.

Most of the noise is small and real: Opus 5.5, without knowing which were which, judged 45 filtered comments that match no listed bug, and called 31 of them real, 28 of those low.

## Limits of these figures

- **We wrote the sheet after reading the bugs missed on `work`.** The figures on those 40 are optimistic, also on the 34 that were not used to try it.
- **One run for each row**, and the five pull requests above show how much a run can move.
- **More money was spent on it.** The map costs 1.5 times the plain read. Two plain Opus reads at a similar price were not run on these sets.
- **The 14 pull requests are not a fair sample.** They were picked because CodeRabbit found a lot in them, and a list made by the tools under test decides what counts as a defect.
- **It is not the engine.** It has no verifier, no publishing rules and another judge of matches, so its figures do not compare with those in `results/`.

**One result goes the other way.** On the 14 pull requests of agent-orchestrator the Sonnet 5.5 map went from 13 to 17 of 20 serious defects. The four came from three pull requests.
That is too few to call it a gain, and also too few to call it nothing.

## Not planned: the run on `confirm`

The test that was waiting was the map on the 128 pull requests of `confirm`, whose bugs nobody has read, at about $320 to $335 at list price. It was never run and it is not planned. So
what this page says about severe bugs is "no gain that we can show", on pull requests we had already studied, and not a proof that there is none.

## To review with DeepSeek

**Asked by the owner on 2026-12-25, run on 2026-12-28: no.** On the 14 pull requests of agent-orchestrator the map did not give DeepSeek more serious defects that we can show, and it added noise on every one.

| Map written by | Questions answered by | Defects of 74 | Serious of 20 | Comments | Cost |
| --- | --- | --- | --- | --- | --- |
| Sonnet 5.5 | Sonnet 5.5 (the reference) | 62 | 17 | 307 | $23.58 |
| Nobody: one plain read | DeepSeek | 42 | 13 | 78 | $1.20 |
| Sonnet 5.5 | DeepSeek | 56 | 14 | 361 | $10.52 |
| DeepSeek | DeepSeek | 58 | 14 | 448 | $3.29 |

The noise by kind, the 40 pull requests of `work` without the map, the times and the limits are in [question-map-deepseek.md](question-map-deepseek.md).
