# The question map: more bugs, not proven yet

**Status, 2026-12-25: a lead. Do not build it or quote it as a result.** On 40 pull requests we had already studied it found many more bugs than one plain read, and about as many severe
ones. Nobody has run it on the other 128 of the set, and that is the evidence it needs ([what would prove it](#what-would-prove-it)). It is a lab of plain agents outside the
engine; no release holds it.

## In one minute

- **What it is.** Before anybody reviews, one agent splits the change into parts and writes concrete questions about each. Another agent answers every question with the code open.
  Everything runs on Sonnet 5.5.
- **What it found on `work`** (40 pull requests, one run): 175 of 269 bugs, against 112 for one read by Opus 5.5.
- **What it did not improve.** Severe bugs: 38 of 50 against 37. That is no gain.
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

## Why this is not evidence yet

- **We wrote the sheet after reading the bugs missed on `work`.** The figures on those 40 are optimistic, also on the 34 that were not used to try it.
- **One run for each row**, and the five pull requests above show how much a run can move.
- **More money was spent on it.** The map costs 1.5 times the plain read. Two plain Opus reads at a similar price were not run on these sets.
- **The 14 pull requests are not a fair sample.** They were picked because CodeRabbit found a lot in them, and a list made by the tools under test decides what counts as a defect.
- **It is not the engine.** It has no verifier, no publishing rules and another judge of matches, so its figures do not compare with those in `results/`.

## What would prove it

**The full set: the 128 pull requests of `confirm`, whose bugs nobody has read.** With the 40 above that completes the 168. Not run, and it needs the owner's yes.

Part of the reference is already paid: another lab ran the same plain read, Opus 5.5 high, on 40 of the 128 and found 121 of 250 bugs and 35 of 54 severe ones, with 239 comments, for
$41 ([draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107)). That lab counted several configurations on those 40, so they
are unread but no longer fresh. The run can go in two steps:

| Step | Run | About, at list price |
| --- | --- | --- |
| 1 | The map on those 40, prompts frozen as published here, against the read we have | $70 |
| 2 | The map on the other 88 | $160 |
| 2 | The plain read by Opus 5.5 high on the other 88 | $90 to $105 |
| | **The full set** | **$320 to $335** |

The estimates are the price for each pull request in the runs we have, without matching the comments to the bugs. The filter would add $25 on the 128.

Before it starts:

1. **Write the rule.** Proposed, not decided: more bugs than the plain read with the interval above zero, severe bugs not down by more than 3 points at the low end of the interval, and
   $2.50 a pull request at most, on the 128. Passing it proves "more bugs", and says "more severe bugs" only if that interval is above zero too. Step 1 can only stop the run: go on
   if the map finds more bugs than 121 and does not lose more than 3 severe ones.
2. **Decide whether this is the version to spend `confirm` on.** [PROTOCOL.md](../PROTOCOL.md) keeps it closed until one final version, and each run wears it out. Its rule to adopt an
   engine asks for more severe bugs and for precision that holds. With what `work` shows, the map would probably fail both parts of it.
3. **The control nobody ran:** a second plain Opus read on `work`, about $47, joined to the first. It says how much of the gain is the map and how much is only reading twice.

After that, in order: severe bugs (Opus only on the parts the map marks as high), fewer comments without losing severe ones, and a design for the engine.

## To review with DeepSeek

**Asked by the owner on 2026-12-25; not run.** Two questions: how much changes when DeepSeek does the work instead of Sonnet 5.5, and whether its price lets us run the map at a larger scale,
starting with the full set.

**What we know.** In the engine, on 15 other pull requests, DeepSeek V4.1 Flash at low effort cost 7.6 times less than Sonnet 5.5 ($0.05 against $0.38 a pull request) and found about as
many bugs, but took 5 times longer and had 5 failed calls ([report](../../2026-12-20-opencode-deepseek-validation/README.md)). Nobody has given it the map. If the same ratio held here, the map would
cost about $0.25 a pull request and $30 on the 128. That is a guess: the map asks for many more turns and longer answers.

**What to run,** on the 14 pull requests of agent-orchestrator, where every other reader already has a figure:

| | Map written by | Questions answered by | What it tells | Defects of 74 |
| --- | --- | --- | --- | --- |
| Known | Sonnet 5.5 | Sonnet 5.5 | The reference | 62, 17 of 20 serious, $23.58 |
| 1 | Nobody: one plain read | DeepSeek | How good it is without the map | not run |
| 2 | Sonnet 5.5, the maps we already have | DeepSeek | Whether it can answer; only the reader changes | not run |
| 3 | DeepSeek | DeepSeek | Whether the cheap version of everything holds | not run |

Count bugs, severe bugs, comments, price, minutes and failed calls. If row 2 or 3 stays close to the reference, run it on `work` next and on the 128 after that, with its rule written first.
The figures of one model do not count as proof for the other.

**What is missing to start:** the owner's word that there is room in the DeepSeek plan, and a way to call it from the lab, which today calls only Claude.
