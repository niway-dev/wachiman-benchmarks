# Has this been tried?

Read this before you propose a change to the reviewer, and add a row when a trial ends. One row for each idea: what happened, and where the proof is.

- **Set**: `work` is 40 pull requests whose bugs we have read, so its figures are optimistic. `confirm` is 128 that stay unread. `lab` is a plain agent outside the engine, on
  pull requests chosen for the idea: a lead, never a score.
- **Verdict**: *holds* passed the rule written before the run; *no* failed it; *lead* is worth a trial and proves nothing yet; *open* has not run.
- Severe means P0 or P1. Prices are list prices for the whole set.

## The question the reader gets

| Idea | Verdict | What happened | Set | Proof |
| --- | --- | --- | --- | --- |
| Five open questions in place of four passes | **holds** on Opus 5.5 | severe 74 to 98 of 177, 24% cheaper | `confirm` | [result](results/finder-lean-confirm.md) |
| The same on Sonnet 5.5 | no | all bugs 51 to 70 of 269, precision -7.7 points | `work` | [result](results/sonnet-5-5-finder-work.md) |
| The same on Sonnet 5.6 | passed its own rule, with no Sonnet 5.6 baseline | 41 of 54 severe, 134 of 250 bugs, 262 comments, precision 47.7%, $39.22. Opus 5.5 with the same questions: 33 of 54, $50.75 | 40 of `confirm`, one run | [result](results/sonnet-5-6-finder-confirm40.md) |
| One reader in four passes, no specialists | goes on, replaced by the five questions | severe 23 to 28 of 50, 34% cheaper | `work` | [result](results/one-reader-lean-work.md) |
| The reader of 1.27.0 with new questions | goes on for its price only | severe 23 to 21 of 50, 32% cheaper | `work` | [result](results/cheap-v1-work.md) |
| Ask for states and ways out inside question 5 | no | passed once, failed the repeat | lab | [lesson](LESSONS.md#rewrite-question-5-inside-the-first-read) |
| Ask for lists with quoted lines in the first read | no | as many bugs as the plain question outside the pull request it was tuned on | lab | [below](#the-question-loop) |
| Ask only about code, not tests or docs | holds only together with the other five switches | the row below. Never run alone | `confirm` | `code-first` in [CHANGES.md](CHANGES.md) |
| **`main` `6f534aaf` with its six switches together** | **holds** on Opus 5.5 against `27d3179c` | severe 74 to 92 of 177, precision 45.0% to 57.7%, 5% dearer. Against the five questions alone, on the 168: severe 130 to 123 (not shown), precision +11.4 points, 40% dearer | `confirm` | [result](results/main-6flags-confirm.md) |
| Follow one real case of the change to the end | open | 21 of the 171 bugs `main` misses, 3 of its 19 severe ones | | [lesson](LESSONS.md#follow-one-real-case-to-the-end) |
| Compare a new path with its twin | open | 26 of the 171, 5 of the 19. The question alone is in `main` and does not get them, so the answer has to be written down | | [lesson](LESSONS.md#compare-with-the-twin) |
| After a finding, ask what else goes wrong in the same place | open | in 9 of the 19 `main` commented on the same mechanism and stopped at the first cause | | [lesson](LESSONS.md#ask-what-else-goes-wrong-in-the-same-place) |
| Close an action only with the line that proves it | open | 3 of the 19 were inside an action marked closed; one more was seen, called a design choice and left inside a comment about another problem | | [lesson](LESSONS.md#close-an-action-only-with-the-line-that-proves-it) |

## A second look

| Idea | Verdict | What happened | Set | Proof |
| --- | --- | --- | --- | --- |
| Ask again in the same session, about states | **holds** in the lab | about 42 to 61 and 54 of 121 bugs, $9 and $10 | lab | [lesson](LESSONS.md#ask-again-in-the-same-session) |
| "Find what you missed", no new question | lead | 41 to 52 of 121: most of the gain is the second look | lab | [lesson](LESSONS.md#ask-again-in-the-same-session) |
| The same, three rounds, on Sonnet 5.6 | no | 14 more bugs, one of them severe, and 167 more comments | `work` | [draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107) |
| Only on large or dangerous changes, inside the engine | runs, weak | on 85 of 168 pull requests: 21 more bugs, 2 severe, $48.8, so $2.32 a bug. In the lab it was $0.45 to $1.22 | all 168, no run without it | [lesson](LESSONS.md#ask-again-when-the-change-is-large-or-dangerous) |
| A second look by Sonnet 5.5 after its own first read | no | 1 more bug for $5.96 | lab | [below](#the-question-loop) |
| A second look by Sonnet 5.5 after Opus 5.5 | **holds** in the lab | 11 and 14 more bugs of 121 for $3.36 and $3.18, no severe one | lab | [lesson](LESSONS.md#a-second-look-by-the-cheap-model) |
| Several independent readers together | no | three readers find 45 of 54 severe bugs, one finds 42 to 44, for three times the price | 40 unread | [draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107) |
| A second read by Sonnet 5.6 with three written tasks, after its own first read | no | 2 of 5 severe bugs that other runs had found and this one missed (its rule asked for 4), one of them doubtful. 11 new bugs in all, 39 comments, $2.62 a pull request | 4 of `work`, one run | ids [below](#second-read-ids) |
| A second read by Opus 5.6 limited to six picked files | no | 1 of the same 5, 13 new bugs in all, 66 comments, about $3.30 a pull request | the same 4, one run | ids [below](#second-read-ids) |
| DeepSeek V4.1 Flash as a second reader next to Sonnet 5.6 | lead for minor bugs | 22 more bugs for $3.68, none of them severe | `work`, one run | ids of `ds-low-plain` in [question-loop.json](lab/question-loop.json) that `all-s56-r1b` in [recall-lab.json](lab/recall-lab.json) lacks |

<a id="second-read-ids"></a>
The two second reads, 2026-12-30, after the first read `all-s56-r1b`: `microsoft/vscode` 339896, `openclaw/openclaw` 113883 and 143747, `paperclipai/paperclip` 13248. They were chosen because they hold the 5 severe bugs
(vb-875, vb-1685, vb-2508, vb-2513, vb-2521), so this is not a sample. New bugs, matched at 0.5 confidence or more:

- Sonnet 5.6, three tasks: severe vb-875, vb-1685; minor vb-585, vb-1635, vb-2169, vb-2171, vb-2177, vb-2182, vb-2186, vb-2195, vb-2262.
- Opus 5.6, six files: severe vb-2508; minor vb-585, vb-1634, vb-1768, vb-1773, vb-2169, vb-2186, vb-2190, vb-2193, vb-2195, vb-2262, vb-2268, vb-2439.

## What the reader is given

| Idea | Verdict | What happened | Set | Proof |
| --- | --- | --- | --- | --- |
| The source of the libraries, at the pinned version | lead | 7 of 13 outside bugs against 4; best as a second question | lab | [lesson](LESSONS.md#give-the-agent-the-source-of-the-libraries) |
| The libraries, for a second look by Sonnet 5.5 | no | 1 of 7 known library bugs in both runs, its rule asked for 2 | lab | [lesson](LESSONS.md#the-library-question-for-the-cheap-model) |
| Hints from a script: removed calls, outside users | no | the same bugs without them | `work` | [draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107) |
| The body of the functions the change calls | not judged alone | `main` finds 2 of the 5 severe bugs that needed it; on 2 of the other 3 the needed function was not sent | `work`, read after the run | [lesson](LESSONS.md#what-main-still-misses) |
| The whole function around each change, on Sonnet 5.5 | no gain shown, kept by the owner to try again | the same engine gave 79 and then 70 bugs, precision 47.0% and 39.8%. `main` sends it too, never measured alone | `work`, two runs | [first](results/sonnet-5-5-enclosing-code-work.md), [repeat](results/sonnet-5-5-enclosing-code-2-work.md) |
| Portions of about 400 changed lines | lead | 11 and 5 bugs, against 9 and 4.6 of three whole reads at the same price; two pull requests | lab | [below](#the-question-loop) |
| A map of concrete questions, written and answered by Sonnet 5.5 | no, closed by the owner | 175 of 269 bugs, 38 of 50 severe, $71, 658 comments, 261 of them noise. One read by Opus 5.5: 112, 37, $47, 210 comments, 29 noise. No gain in severe bugs | `work`, one run | [lab](lab/question-map.md) |
| The same map, written and answered by DeepSeek V4.1 Flash | no | 14 against 13 of 20 serious defects, 58 against 42 of 74 in all, and noise from 10 to 219 comments, up in all 14 pull requests | 14 of agent-orchestrator, one run | [lab](lab/question-map-deepseek.md) |
| One plain read by DeepSeek V4.1 Flash | cheap and quiet, weak on severe bugs | 99 of 269 bugs, 25 of 50 severe, $3.68, 167 comments, 27 of them noise. Sonnet 5.6 read once: 153, 42, $34.53, 360, 63 | `work`, one run | [lab](lab/question-map-deepseek.md) |
| The same map on five pull requests, repeated | no | 33 of 45 bugs once, then 26 and 27; its rule asked for 30 | lab | [below](#the-question-loop) |
| Folders named `build` are skipped | a rule to fix | hid changed source and one known bug | `work` | [lesson](LESSONS.md#review-source-folders-named-build) |

## Fewer comments

| Idea | Verdict | What happened | Set | Proof |
| --- | --- | --- | --- | --- |
| Show medium and above, fold the low ones | lead, free | the second look: 130 to 56 comments, 10 to 9 severe bugs. On the 40: one Opus read 210 to 114 comments, 37 to 33 severe; the map 658 to 259, 38 to 36 | read after the runs | [lesson](LESSONS.md#show-medium-and-above-fold-the-rest) |
| Drop comments about tests, docs and cleanup | lead, free | precision 48.5% to 60.3%, no severe bug lost | `work` | [NEXT.md](NEXT.md#how-much-of-the-noise-is-tests-docs-and-cleanup) |
| A cheap model opens the code behind each comment and drops some | no | on 34 pull requests it lost 5 of the 33 severe bugs found; with the low ones cut too, 7 of 33 | `work` | [below](#the-question-loop) |
| A verifier over every candidate | no | no better than the reader's own confidence | `work` | [draft report](https://github.com/niway-dev/wachiman-benchmarks/pull/107) |

## Models

| Idea | Verdict | What happened | Set | Proof |
| --- | --- | --- | --- | --- |
| Claude 5.6 as the reader | not judged here | finds more on this set, which merged before its training ended | `work` | [the rule](../README.md#which-benchmark-to-use) |
| Sonnet 5.5 finds other bugs than Opus 5.5 | no | adds 7 to the 171 of 269 that Opus found over all its runs | `work` | [below](#the-question-loop) |
| Version 2 against 1.27.0 | no gain in severe bugs | 23 and 23 of 50, at 2.2 times the price | `work` | [result](results/v1-27-0-work.md) |

## The question loop

A lab of another thread, paused on 2026-12-25. It changes the question on a few pull requests, looks, and repeats. Its rows above are counts from its journal, which stays on the
owner's machine because it holds benchmark text. The map of questions has its own page, with its prompts and why it was closed: [lab/question-map.md](lab/question-map.md). Every count of this lab and of the recall lab: [lab/lab-data.md](lab/lab-data.md). One or two runs each, on five or six pull requests, except the map and the filter of comments, which ran on the 40 or on 34 of them.

## How to use it

1. Look for the idea here, then in [CHANGES.md](CHANGES.md), which lists the engine trials with the kinds of bug each one aims at.
2. If it failed, say what is different this time before asking for money.
3. A lab result goes to the engine as a trial of [PROTOCOL.md](PROTOCOL.md). It is adopted only on `confirm`.
4. Write the result as a row here, with its figures, also when it fails.
