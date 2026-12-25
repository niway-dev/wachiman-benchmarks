# Finding more severe bugs from the model side: results

Status, 2026-12-24: **draft, and nothing here is adopted.** The change is built and tested in the engine behind a switch that is
off, and it is not released.

**Goal:** find more High and Critical bugs (P0 and P1) than the other reviewers. Minor bugs do not count as progress. The target
for this round was 90%. **It was not reached.**

## The result

Asking the reviewer five open questions, and telling it to report every doubt it cannot disprove, finds many more severe bugs
with the same model. This is measured on 40 [Validation Bench](../2026-12-23-validation-bench/README.md) pull requests whose bugs
we had not read (the _held-out_ set):

| Reviewer | Severe bugs found | All bugs | Comments | Comments that match a bug | $ per review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wachiman engine, Opus 5.5 high | 22 of 54 (41%) | 73 of 250 | 147 | 52% | 1.83 |
| **Five questions, Opus 5.5 high** | **35 of 54 (65%)** | 121 of 250 | 239 | 51% | 1.03 |
| Five questions, Sonnet 5.6 high | 42 of 54 (78%) | 152 of 250 | 325 | 49% | 0.70 |
| Three finders together, Sonnet 5.6 high | 45 of 54 (83%) | 177 of 250 | 901 | 50% | 1.99 |

- **The method is the safe part of the gain.** With the model unchanged, 14 severe bugs are gained and 1 is lost.
- **The part that comes from Sonnet 5.6 is not safe.** Most of these pull requests merged before its training cutoff (October 2026),
  so it may have seen them. Our own rule is to measure 5.6 on [wachiman-41](../2026-12-oss-benchmark/wachiman-41.md), and this run
  goes against it. Splitting by merge date shows no clear fall on later pull requests, but only 3 of these 40 merged from
  October on, which is too few to clear the doubt.
- **More finders do not reach 90%.** One finds 42 to 44, three find 45. They miss mostly the same bugs.

The $1.83 of the engine is its mean over all 168 pull requests; the others are the mean over these 40. The five questions ran
outside the engine, as one call with read-only tools and no verifier. The Sonnet 5.6 rows also carried hints from a script, which
[made no difference](#what-was-tried-and-what-it-gave) on the other set. The two extra finders ask the same kind of questions in
other words, drafted with Gemini 4 Neon.

## The five questions

The reviewer goes over the whole change once per question, returning to the first file each time.

1. For each changed line: which input, state, order of events or platform makes it wrong?
2. For each removed or replaced line: what did it do, and which line of the new code still does it?
3. For each changed function, type, field, event, setting or path: who else uses it or does the same job, and are they still right?
4. For each call out of the change (a library, an API, a command, the operating system): what does it really require, return and
   throw?
5. For each state the change writes: which path leaves it wrong for ever, and what happens when a step in the middle fails or two
   run at once?

Three rules go with them:

- **Name the failure.** A candidate needs what sets it off and the wrong result. Without both there is no candidate.
- **Nothing is safe without proof.** "It is probably handled elsewhere" does not clear a doubt; the line that prevents the failure
  does.
- **Say it with low confidence, do not hide it.** The engine's current prompt lets the reviewer leave a doubt out.

They came from reading what the engine missed on the 40 _work_ pull requests, then removing everything specific to them. The held-out
set is the check that they are not a list of known answers.

## Inside the engine

The same questions as the task of the engine's one-call reader, Sonnet 5.6 high, on the 40 work pull requests (bugs already read):

| Engine task | Severe bugs found | All bugs | Comments | Comments that match a bug | $ per review |
| --- | ---: | ---: | ---: | ---: | ---: |
| One reader, four passes | 37 of 50 | 126 of 269 | 248 | 59% | 1.46 |
| One reader, five questions | 41 of 50 | 139 of 269 | 323 | 47% | 1.66 |

Paired, 5 severe bugs are gained and 1 is lost, which can still be chance. Two costs stand out: 14 of 43 batches were read twice
because the reader did not account for every file (17% of the cost), and the specialists cost 16% and were the only source of 1 of
the 41 severe bugs.

## What was tried and what it gave

On the work set, Sonnet 5.6 high unless noted. The engine with Opus 5.5 finds 23 of 50 there.

| Try | Severe bugs found | Reading |
| --- | ---: | --- |
| Five questions, Opus 5.5 | 37 | The method, with the model unchanged |
| Five questions, two separate runs | 41, 42 | It repeats |
| Without hints from a script (removed calls, outside users) | 43 | The hints add nothing |
| Insisting two more rounds | 42 (from 41) | 1 more severe bug, 167 more comments |
| A verifier over all candidates | 39 (from 42) | It also dropped 39 right comments |
| Dropping low-confidence comments | 39 (from 42) | The cheapest filter: same loss, no extra call |
| Two different finders together | 45 (90%) | It did not hold on the held-out set: 43 of 54 (80%) |

## Against the published reviewers

Published figures, over all 168 pull requests:

| Reviewer | Severe bugs found |
| --- | ---: |
| `/code-review`, Opus 5.5 high | 57.6% |
| `/code-review`, Sonnet 5.6 high | 73.9% |
| `/code-review`, Opus 5.6 xhigh | 82.5% |
| Greptile v6 Apex | 83.3% |

Ours cover 40 of the 168, so **this does not show that we lead anyone.** With Sonnet 5.6 we are in the same range as the best.

## Limits

- One run per configuration on the held-out set, and four configurations were tried on it, all declared before running. It is no
  longer fresh; 88 pull requests have not been used.
- The tables use a quick matcher of ours. The official one was run on the engine's row (22 of 54, 75 of 250) and on the five
  questions with Sonnet 5.6 (44 of 54, 152 of 250, 45.5% precision).
- A comment that matches no listed bug counts as wrong, even when it may be right.
- About half of the comments match no bug. More severe bugs came with more comments to read.
- The task inside the engine was not run on the held-out set.

## Next, in order

1. The five questions inside the engine with Opus 5.5, on pull requests not used yet. This decides adoption.
2. The same with Sonnet 5.6 on wachiman-41, to separate skill from memory.
3. The two savings: account for files without reading them again, and no specialists with this reader.
4. The source of installed dependencies next to the checkout. Some missed bugs depend on code that is not in the repository.

Not run for lack of quota: Opus 5.6, a higher effort, one finder per kind of bug, and v1.27.0 with Sonnet 5.6.
