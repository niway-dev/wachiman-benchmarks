# What we learned from reading the bugs one by one

Status, 2026-12-29. **These are lab results, not engine results and not Validation Bench scores.** Nothing here is in a release.

The owner and an agent read the missed bugs of the 40 `work` pull requests one at a time, and turned each pattern into a small test. This file keeps
what held, what did not, and what is still an idea, so that nobody pays for the same answer twice. The rules are in [PROTOCOL.md](PROTOCOL.md), the
engine results in [NEXT.md](NEXT.md), and one row for each idea ever tried in [INDEX.md](INDEX.md).

How to read the figures:

- The lab is a plain agent, not the engine: Opus 5.5 at high effort reads, Sonnet 5.5 decides which comments match a known bug. No second model checks the comments.
- The pull requests were **chosen because they hold the kind of bug being tested**: 9 with bugs of state (121 bugs, 13 severe) and 7 that depend on a
  library (107 bugs, 11 severe). Three are in both. The questions were written after reading missed bugs, so every gain here is optimistic.
- One run of the same reader moves by a few bugs. Two runs are shown as "61 and 54".
- Prices are list prices for all the pull requests of the set together, not for one.

## In one minute

- **Asking a second time in the same session finds more bugs.** From about 42 to 61 and 54 of 121, for $9 and $10 more on nine pull requests.
- **It pays on large pull requests, much less on small ones.** From 5,000 changed lines on, it added 12 and 9 bugs at $0.45 and $0.72 each. Under 600
  lines it added 6 and 3 at $0.60 and $1.22 each, and nothing at all in 2 and 4 of the 6.
- **Sonnet 5.5 can do the second look for a third of the price**, with the findings of Opus 5.5 in hand: 11 and 14 more bugs for $3.36 and $3.18. None was severe.
- **The source of the libraries finds bugs that no reading of the repository can prove**, best as a second question.
- **22 of the 269 bugs were never found**, by five engines and every lab run on these 40 that was graded by 2026-12-25 at 01:40. Three are severe. It was 31 the day before: a run
  of [another lab](INDEX.md#the-question-loop) that turns the change into concrete questions found nine of them.

## Held

### Ask again in the same session

After the first read, the agent stays in the same session and gets one more question, so it does not open the code again. Bugs found, of 121:

| | First read | Added | Total | Severe of 13 | Comments that match a known bug | Price |
| --- | --- | --- | --- | --- | --- | --- |
| Two separate first reads | 38 and 39 | | 46 together | 8 | | $26.23 |
| Second question about states | 43 and 42 | 18 and 12 | 61 and 54 | 10 and 10 | 46% and 45% | $21.91 and $24.93 |
| Second question: "find what you missed" (control) | 41 | 11 | 52 | 9 | 48% | $24.05 |

The control shows that **most of the gain is the second look itself**. Each second question added one severe bug; the rest of the 10 comes from first reads
that were luckier than the two separate ones.

Kinds: `stale_state`, `failure_path`, `concurrency`

### The second question pays on large changes

The same runs, by size. "Added" is what the second question found, and its price for each added bug.

| Changed lines | First read | Added, states | Added, control |
| --- | --- | --- | --- |
| 75 to 586 (6 pull requests) | 19 and 19 bugs, $0.22 and $0.23 each | 6 and 3, $0.60 and $1.22 each | 3, $0.85 each |
| 4,929 to 12,054 (3 pull requests) | 24 and 23 bugs, $0.36 and $0.46 each | 12 and 9, $0.45 and $0.72 each | 8, $1.05 each |

With both questions a large pull request costs $4.3 to $6.4 and a small one $0.55 to $2.4. The sizes were compared after the runs, and there are only three large ones.

Kinds: `stale_state`, `failure_path`, `concurrency`

### A second look by the cheap model

Opus 5.5 reads first. Then Sonnet 5.5, in a session of its own, gets the change, the list of what Opus reported and the question about states. Its rule was 10 more bugs for $4.75 or less, twice.
The first reads are the same ones as in the table above.

| Second look | Bugs added, of 121 | Severe added | New comments | Price |
| --- | --- | --- | --- | --- |
| Opus 5.5, states | 18 and 12 | 1 and 1 | 60 and 52 | $9.02 and $10.10 |
| Opus 5.5, "find what you missed" | 11 | 1 | 37 | $10.97 |
| **Sonnet 5.5, states** | **11 and 14** | **0 and 0** | **34 and 32** | **$3.36 and $3.18** |

- With the first read it gives 54 and 56 bugs for $16.25 and $18.01, against 46 for two first reads by Opus at $26.23.
- On the three large changes it added 8 and 11 bugs at $0.28 and $0.19 each; on the six small ones, 3 and 3 at about $0.36.
- **It added no severe bug.** Each Opus second look added one. That is too few to say which is better for severe bugs, and it is what a trial in the engine has to answer.
- In another lab, Sonnet asked again after its own first read added one bug for $5.96. A different first reader may be what helps; nobody has tested that.

Kinds: `stale_state`, `failure_path`, `concurrency`

### Name the states and take every way out

The second question asks for each state the change adds (a flag, a lock, a pending mark, a cached value) and what happens when it fails, is cancelled,
never answers, or its owner disappears. It sent the second look to more bugs of state: 16 and 10, against 6 of the control, for the same money. There is
one control run, so the choice of words is a lead and not proof.

As a separate read it also passed its rule twice: a first read plus this one gives 53 and 50 bugs, against 46 for two first reads, for 0.87 and 0.93 of the price.

Kinds: `stale_state`, `failure_path`, `concurrency`

### Give the agent the source of the libraries

`lab/library_source.py` finds the libraries a change uses, at the pinned version, and unpacks their source beside the repository. It installs and runs
nothing. With it the agent found 7 of the 13 bugs that need something outside the repository, in both runs, against 4 without it. As a **second** question it
found four bugs of libraries that decide in seven known cases; three of them no earlier run of this lab had found.

It costs attention when it is there from the start: the total of the repeat was 29, the same as with no libraries.

Kinds: `external_contract`

## Did not hold

### Rewrite question 5 inside the first read

It asked for states and ways out inside the five questions. It passed once (17 bugs of state) and failed the repeat (14, no more than the two plain reads). Dropped:
a longer first question does not add a look.

Kinds: `stale_state`, `concurrency`

### The library question for the cheap model

The same Sonnet second look also got the libraries, only when the change moved or started to use one. It found one of the seven known library bugs, the same in both runs, and its rule asked for two.
Opus 5.5 found three with its own second question. The one it found is severe (vb-2516) and the four extra reads cost about $1, so it is weak and not useless.

Kinds: `external_contract`

### More severe bugs from the libraries

The first run found 5 severe bugs against 3, and the repeat found 3. One severe bug stays in both runs; the other was luck.

Kinds: `external_contract`

### More text in the prompt means more severe bugs

Of the 32 severe bugs the five questions found, 21 (66%) needed code that was not in the prompt. Of the 18 they missed, 12 did (67%). There is no
difference, and the changed line was in the prompt in all 18. The agent can open files, so a missing file rarely explains a miss; a question nobody asked
does. This does not settle whether sending the whole function around a change helps: that is a separate trial.

Kinds: `other_place`, `lost_behaviour`

## Patterns in the severe bugs we missed

What would have found each of the 18 severe bugs that the five questions missed. A bug can be in two rows.

| What finds it | Bugs | Can the engine help? |
| --- | --- | --- |
| Read the called function, or the destructor, to the end | vb-2513, vb-1648, vb-1526, vb-1091, vb-115 | Yes: send the body of what the new lines call |
| Follow one real case to the end | vb-1685, vb-2324, vb-1067, vb-875 | With a question; the whole function also helps vb-2324 |
| Follow a value to where it is written or defined | vb-1731, vb-2508 | Partly: definitions of constants, writers of a state |
| Compare the new path with the removed one, or with its twin | vb-2521, vb-2513 | With a question; the removed lines are already sent |
| Read the source of the library at its pinned version | vb-2516, vb-225 | Yes for vb-2516. For vb-225 the source was not enough |
| Ask what other limit is above this one | vb-994 | With a question |
| Know how an outside service behaves, or run the app | vb-1041, vb-918 | Not by reading |
| Everything was sent and it was not seen | vb-2222 | Two other engines reported it: chance |

Of the 22 bugs never found, 13 need other code of the repository, 4 only the changed code and 5 something outside. The severe ones are vb-918, vb-225
and vb-1041: one needs the app running and two need to know how a live service behaves. vb-1648 was found by every arm of this lab, so it proves nothing
about the idea it suggested.

## What main still misses

Added on 2026-12-29. `main` `6f534aaf` with its six switches misses 171 of the 269 bugs of `work`, 19 of them severe. We read the 19 in the code and sorted the other
152 by what would have found them. One agent chose the group, and it is one run. The bugs of `confirm` stay unread, so for them there are only counts.

| What finds it | Bugs | The severe ones |
| --- | --- | --- |
| Follow a value to where it is written | 29 | vb-1731 |
| Compare with the removed path or the twin | 26 | vb-937, vb-1098, vb-1496, vb-1632, vb-2521 |
| What changes while it waits | 22 | vb-875, vb-1040 |
| What if this step fails or is cancelled | 22 | vb-1648 |
| Follow one real case to the end | 21 | vb-1067, vb-1685, vb-2324 |
| Who else must change with this | 16 | none |
| Read the library at its version | 12 | vb-2516 |
| Read the called function to the end | 9 | vb-1526, vb-2513 |
| How much work it does | 5 | none |
| The test or the document is wrong | 4 | none |
| Behaviour of a live service | 2 | vb-225, vb-1041 |
| What other limit is above this one | 2 | vb-994 |
| Needs the app running | 1 | vb-918 |

Three habits explain most of the severe ones better than any missing text:

- **It finds a neighbour and stops: 9 of 19** (vb-1040, vb-1648, vb-1731, vb-1098, vb-1067, vb-1526, vb-1685, vb-1496, vb-994). It commented on the same mechanism with another
  cause or another effect, and did not go on.
- **It closes too early: 4 of 19.** In vb-994, vb-1067 and vb-2521 the bug was inside an action the review had marked closed. In vb-1496 a specialist confirmed that a
  check is skipped, called it a design choice and left it inside a comment about another problem. The verifier never judged it: on `work` it dropped one finding of 155.
- **It was sent and not seen: 5 of 19** (vb-875, vb-1496, vb-1685, vb-2324, vb-2521). Every place was in the prompt.

Of the bugs of the table above this section, `main` finds vb-1091, vb-115, vb-2508 and vb-2222. The first two needed the body of a called function, which `main` sends. For vb-2513 and vb-1648 the
function or destructor that matters was not among the ones sent. Its second look ran on the pull requests of 12 of the 19 and found none of them; on the other 7 it was skipped as a small, ordinary change.

## To try

None of these has run alone. Each run needs the owner's yes. In order of what we expect for the money.

### Ask what else goes wrong in the same place

After each finding: what else reaches this same line, list or mark, and what else goes wrong there? The finding is then written for the mechanism, with every cause. It asks again only where there is
already a finding, so it should cost little. The figure to beat is the 9 severe bugs above.

Kinds: `failure_path`, `concurrency`, `stale_state`, `other_place`, `unusual_case`

### Close an action only with the line that proves it

An action is closed only when the review quotes the line that makes it safe on the other path too. A skipped check of trust, access or policy is always reported: "the author wanted it" does not close it.

Kinds: `access`, `lost_behaviour`, `other_place`

### Ask again when the change is large or dangerous

**Built in `main` as a switch, and weak there:** on 85 of the 168 pull requests it added 21 bugs, 2 of them severe, for $48.8. That is $2.32 a bug, against $0.45 to $1.22 in the lab. Not yet compared with the same engine without it.

Decided by the owner on 2026-12-25. A second question is asked when the change is large, or when it touches something important or dangerous for the
codebase. A small, ordinary change keeps today's price.

- *Large* has figures. Seven of the 40 `work` pull requests have 1,000 changed lines or more, and they hold 140 of the 269 bugs.
- *Dangerous* has one case. In one run the severe bug that the second question added was in a change of 116 lines (vb-1040). Nobody has measured
  what marks a change as dangerous, so the first version needs a list to test: saved data, access, money, concurrency, shared code.
- Test the size first, on the four large ones this lab has not read, with "find what you missed" as the control.

Kinds: `stale_state`, `failure_path`, `concurrency`, `other_place`, `unusual_case`

### Join the state question and the library question

**The owner likes it.** With Sonnet 5.5 the library half failed (see above); with Opus 5.5 nobody has run both together. One second look that asks about states always, and about libraries only when the change moves a version or starts using one. Give the library folder from the second
question on: in the run above it was open from the start and the agent used it early in 3 of 7 pull requests.

Kinds: `stale_state`, `failure_path`, `concurrency`, `external_contract`

### Read large changes in portions, then ask again

A large change gets few comments for each bug it holds. Portions of a few hundred lines and a second look may add up, or may find the same bugs twice.

Kinds: `other_place`, `unusual_case`, `local_logic`

### Follow one real case to the end

Four severe misses of the five questions need it, and three of `main`. `main` got the whole function for vb-2324 and still missed it, so more text does not replace the walk. The agent takes one real use **of this change** and walks it line by line to the end. The case comes from the pull request, never from a fixed
list, because each kind of project has its own:

| The change is in | A case to follow |
| --- | --- |
| A library | One call, with the example of its documentation or of the pull request |
| A backend | One request, from the route to the answer |
| A database or a parser | One small query or one short text |
| A screen | The first time it opens, before its data arrives |
| A command or a job | One run, and the same run again |

The four cases were a page that starts, a sentence that goes through a function, a window that closes, and a list that arrives before its panel (vb-1685, vb-2324, vb-1067, vb-875).

Kinds: `local_logic`, `unusual_case`, `failure_path`

### Compare with the twin

For every new path, name the old path or the sibling that does the same, and list the checks of the old one that the new one lacks. `main` already asks it as a question and still misses 26 bugs of this group, 5 of them severe. What has not been tried is to make it write the list.

Kinds: `lost_behaviour`, `access`, `other_place`

### The notes and the documentation of outside services

When the source of the library is not enough, its changelog, its issues and the service's documentation may say what happens in use. The reviewed text would have
to stay out of the searches.

Kinds: `external_contract`

### Show medium and above, fold the rest

The second look nearly doubles the comments: 70 became 130 in the first run. The reader already gives each one a severity, and most of the new ones are low. What stays if the low ones are folded:

| Run | Comments | Bugs of 121 | Severe of 13 |
| --- | --- | --- | --- |
| States, first run | 130 to 56 | 61 to 34 | 10 to 9 |
| States, second run | 123 to 54 | 54 to 30 | 10 to 9 |
| "Find what you missed" | 112 to 55 | 52 to 34 | 9 to 9 |

It costs nothing, and the low comments are still there for who wants them. The price is that 18 to 27 real bugs are folded too, nearly all of them small.

On all 40 `work` pull requests, with the runs of two other labs, it folds a few severe bugs:

| Run | Comments | Bugs of 269 | Severe of 50 |
| --- | --- | --- | --- |
| One read by Opus 5.5 | 210 to 114 | 112 to 79 | 37 to 33 |
| The map of questions, Sonnet 5.5 | 658 to 259 | 175 to 120 | 38 to 36 |

So **fold them, never delete them**. All of this was read after the runs, so it needs a run where it is declared first. A cheap model that opens the code behind each comment and
drops some is worse: on 34 pull requests it lost 5 of the 33 severe bugs found.

Kinds: `test_or_docs`

### Review source folders named build

The engine skips any folder named `build`. In one of the 40 pull requests that hid changed source and one known bug. It is a rule to fix, not a question to ask.

Kinds: `other_place`

### Go and Swift libraries

`lab/library_source.py` covers npm, PyPI and crates.io. It does not fetch Go modules, Swift packages, Maven or C and C++ dependencies.

Kinds: `external_contract`

## Do it again

- `lab/library_source.py` downloads the libraries of a pull request; `lab/second-look-*.md` are the second questions, word for word. `second-look-other-model.md` is the one Sonnet 5.5 got.
- The runs, the matches and the reader that shows each bug stay on the owner's machine, because they hold benchmark text.
