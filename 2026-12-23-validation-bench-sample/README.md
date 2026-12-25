# A fixed Validation Bench sample for improving the engine

Status, 2026-12-23: **the order is fixed and nothing has been scored.** The work resumes when the full
[Validation Bench](https://github.com/greptileai/validation-bench) run is graded.

Until now engine changes were compared on Martian, which the owner no longer accepts as evidence, and on sets of our
own, which nobody outside can use as a reference. Validation Bench is public and larger: 168 pull requests, 36
repositories, 1,046 labelled bugs, 227 of them P0 or P1. Running all of it for each idea is too slow, so ideas are tried on a sample
and the whole set is kept for the official figure.

## The sample

[order.tsv](order.tsv) lists all 168 pull requests in one fixed order. [scripts/sample.py](scripts/sample.py) makes it
from a seed and two facts per pull request: how many labelled bugs and how many changed files. Every pull request has
at least one P0 or P1 bug. Any prefix holds the mix of the whole set in proportion. It was drawn before any Wachiman review was graded.

| Group | Taken from | Use | At 40 pull requests |
| --- | --- | --- | --- |
| Work | The front of the order | Try ideas and read what was missed | 269 bugs, 50 P0/P1, 20 repositories |
| Confirm | The back of the order | Check an idea that won on Work. Counts only; nobody reads its bugs | 232 bugs, 57 P0/P1, 21 repositories |
| Rest | The middle | Untouched until a full run | 88 pull requests |

### Size

40 is a starting point. The full run reviews every pull request three times with the same engine, which shows how much a
score moves by chance. Work and Confirm take the smallest of 40, 50, 60, 70 or 84 where, in both groups:

1. the standard deviation of P0/P1 recall between the three passes is 3 points or less, and
2. mean P0/P1 recall and mean precision are within 5 points of the full set.

If none passes, use 84, which is half the set each, and state the noise. With 50 severe bugs one bug is 2 points, so 40 may well be too few. The order is never drawn again.

## The baseline

The full run: engine `27d3179c` with default settings, `claude-opus-5-5` at high effort, $10 budget per review, three passes. Its reviews of
the sampled pull requests are reused, so the baseline costs nothing more. That holds only while the model, the
effort, the budget and the grader stay the same. Another model, such as Sonnet 5.5, needs its own baseline.

## Trying a change

1. One change at a time, on the same base commit as the baseline.
2. One pass on Work, compared pull request by pull request with the mean of the three baseline passes.
3. If it wins, three passes on Confirm. Only Confirm decides whether it improves the engine.
4. Changes that win on their own are then run together, on Confirm.

**P0/P1 recall decides**, as in the benchmark's own headline: a change that finds only minor bugs does not count as an
improvement. Intervals are 95%, by bootstrap over pull requests.

| Result | Rule |
| --- | --- |
| Finds more | The interval of the P0/P1 recall change is above zero, and precision falls by 3 points at most |
| Cheaper or faster | Cost or turns fall by at least 15% with the interval below zero, and the P0/P1 recall interval stays above −3 points |
| Harmful | The interval of the P0/P1 recall change is below zero |
| Not shown | Anything else. It is not reported as a small gain |

Recall over all bugs and over the 174 that a later fix proved is reported next to every result.

First in line are the four switches of the engine experiment: questions, graph, preload and verifier pack.

## When the full run is graded

1. Publish its result for all 168 pull requests.
2. Fix the size with the rule above and write it here.
3. Read the Work misses and group them by cause: not in the context, in the context and not reported, reported and then
   dropped, or reported with the wrong defect.
4. Order the switches and any new idea by how many misses each could reach.
5. Run them as above.

## Limits

- A sample score is never quoted as a Validation Bench score. Only a run of all 168 is.
- Greptile built the benchmark and is scored on it. 872 of the 1,046 labels came from review tools or models rather
  than a later fix.
- Work and Confirm can hold different pull requests of the same repository.
- The matcher is a model, so a verdict near its cut-off can flip. Both sides are graded with the same version.
- Work is no longer a fair test of a change designed from its misses. That is why Confirm exists.

The order uses pull request data from Validation Bench v0.1 (Greptile, CC BY 4.0). No bug text is copied here.
