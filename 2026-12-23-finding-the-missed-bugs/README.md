# Finding the bugs Wachiman missed: research notes

Status, 2026-12-23: **draft, and nothing here is adopted.** The work stopped halfway: Neon answered, Astra did not, and DeepSeek
finished one review of the 15 planned.

**Question:** the [first Validation Bench run](https://github.com/niway-dev/wachiman-benchmarks/pull/109) missed 130 of the 227
serious (P0 and P1) bugs. How would a reviewer find them: a better prompt, more or less splitting, better priorities, more
context, or rules the engine enforces?

This is the engine side. The model side is [another draft](https://github.com/niway-dev/wachiman-benchmarks/pull/107).

## What we know now

| Finding | Figure | Source |
| --- | --- | --- |
| The control finds more for less | 57.6% of serious bugs at $0.98 a review; Wachiman 42.7% at $1.83 | Published table; our run |
| Pull requests read in one piece cost about the same as the control | 134 pull requests, $1.03 each, 82 of 162 serious bugs (51%) | Our run |
| Splitting is where the money goes | 34 pull requests, $5.00 each, 15 of 65 serious bugs (23%). They are $170 of the $308 | Our run |
| Each batch costs a full review | 163 batches, $1.04 each | Our run |
| Most missed bugs were next to something we did discuss | 78 of 130: the code was discussed and this risk was never raised | Our run, labelled by a small model |
| Some were named and then lost | 28 called safe, 10 left unproven | Same |
| "Safe" can rest on a test alone | 525 of 3,878 safe claims cite only paths with "test" or "spec" in them | Counted from the run |
| Serious doubts can be hidden by a neighbour | 29 of 81 serious unproven claims sit in a hunk that also has a finding | Counted from the run |

Split pull requests are also the largest and hardest, so reading them whole would not by itself reach 51%. The control's cost on
those 34 is not published.

## How the control gets to $0.98

Both costs are the same kind of figure: tokens at API list price. A subscription does not change it, and the same command runs
on a subscription.

The control is Claude Code's `/code-review high --max-findings all`, not a bare prompt. In our own words, from the installed
version 2.1.336 (the benchmark's version may differ):

- Several independent finders read the same change, each with one question. Three look for wrong behaviour: line by line with the
  function around it, what the deleted lines used to guarantee, and callers and callees. The others look at cleanups and
  conventions.
- A finder passes on what it only half believes. Dropping a doubt early is treated as the main cause of misses.
- A separate verifier then keeps each candidate unless the code proves it wrong.
- It splits by question. Wachiman splits by files, and one reader both finds and judges.
- It could use a shell and the web. Wachiman had Read, Glob and Grep.

Why it is cheaper is not measured. The likely reason is that it does not start a full review per group of files.

## What Neon answered

Gemini 4 Neon, high, read the 27 serious misses of Work, the real prompt and the engine at `27d3179c`. Its full answer names bugs
of the benchmark, so it stays local.

| Question | Its answer | Checked by us |
| --- | --- | --- |
| Improve the prompt? | Yes, three places: "ask it as a question or leave it out", "never read a large file top to bottom", and the flow question about equivalent paths, which should ask for removed guards instead | The lines exist. Their effect is not measured |
| Split more? | Less by files (batches break at 1,000 lines or 140,000 characters), more by question: two finders in parallel, one for removed behaviour and one for the enclosing function, callers and state | Limits confirmed in `config.ts` |
| Do we prioritise well? | No. Nearly half of the comments are `consider` or `info`, and 25% of those match a bug | Confirmed: 75 of 299, against 36 of 39 for `blocker` |
| Is information missing? | Yes. The context graph covers only Go, TypeScript and JavaScript. Also missing: the full enclosing function, a list of removed guards, unused parameters, and who writes each state flag | Graph languages confirmed in `context-graph/run.ts` |
| How to stop it ignoring a risk? | In code: refuse "safe" when the only proof is a test, the changed lines or a sibling; do not hide a doubt because its hunk has a finding; send every serious doubt to an investigator | `validHeadCitation` checks that the line exists, not what it proves. `promoteUnprovenClaims` skips a hunk that has a `blocker` or `fix` finding |

Two warnings about that answer:

- It says the lead and specialists cost $120. They cost **$86**: our brief listed the lead's $34 as if it were extra.
- Its estimates of how many bugs each change would recover are guesses.

## Ideas, in the order we would try them

Not decided. Each needs its own run on Work and then Confirm, under the rules of the protocol in the Validation Bench folder.

| # | Idea | Why first or later | Fails if |
| --- | --- | --- | --- |
| 1 | Run the control ourselves on the 40 Work pull requests | It shows which bugs it finds and we miss, and its cost on large pull requests. About $39 at list price, needs the owner's yes | It misses the same bugs as we do |
| 2 | Split by question, not by files: whole change, two or three finders, a verifier that keeps unless disproved | Aims at the 78 bugs never raised and at the $170 | Serious recall on the split pull requests stays near 23%, or the cost does not fall |
| 3 | Enforce proof in code: "safe" needs proof outside tests, and no serious doubt is hidden | Small change, aims at the 38 bugs named and lost | Fewer than 3 of the Work misses turn into findings, or most new comments are wrong |
| 4 | More context: Python, C++, Rust and Swift in the graph, and the full enclosing function | Aims at bugs that need another file | Fewer than 2 more serious bugs in those languages |
| 5 | Comment only `blocker` and `fix` on lines | Known trade: strict precision 45.9% to 64.9%, serious recall 42.7% to about 39.5% | Already measured on the same run |

Every comparison also needs the same engine run twice, because a second run finds some missed bugs by chance.

## DeepSeek

Two prompts on 15 Work pull requests where a serious bug was missed, with DeepSeek V4.1 Flash Free: a plain one, and one that asks for
three separate passes and for half-believed candidates ([script](scripts/deepseek.ts)). No bug text is sent.

**No result yet.** One review finished: 40 turns, 317 seconds, 2 findings, not graded. Then the free daily quota ran out; the paid
plan was at its weekly limit. At 40 turns a review the free quota allows about 6 a day, so the script now stops each at 25.

## To resume

1. Ask Astra with the [brief](brief.md). Its run was interrupted before it started. Give it the corrected cost above, and do not show
   it Neon's answer.
2. Run `scripts/deepseek.ts` when there is quota. It skips finished reviews and waits when the quota ends. Grade with `grade.py`
   from the Validation Bench folder.
3. Compare both answers, then choose with the owner which idea to build.

The evidence pack, Neon's full answer, the raw run and the one DeepSeek review are kept in the local review data, not here: they
contain benchmark text. **Only Work bugs may be read for ideas; Confirm is counted, never read.**
