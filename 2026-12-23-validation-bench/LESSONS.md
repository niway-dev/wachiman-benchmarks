# What we learned from reading the bugs one by one

Status, 2026-12-25. **These are lab results, not engine results and not Validation Bench scores.** Nothing here is in a release.

The owner and an agent read the missed bugs of the 40 `work` pull requests one at a time, and turned each pattern into a small test. This file keeps
what held, what did not, and what is still an idea, so that nobody pays for the same answer twice. The rules are in [PROTOCOL.md](PROTOCOL.md), the
engine results in [NEXT.md](NEXT.md).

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
- **The source of the libraries finds bugs that no reading of the repository can prove**, best as a second question.
- **31 of the 269 bugs were never found**, by five engines and every lab run on these 40 that was graded by 2026-12-25. Three are severe.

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
| Follow one concrete case to the end | vb-1685, vb-2324, vb-1067, vb-875 | With a question; the whole function also helps vb-2324 |
| Follow a value to where it is written or defined | vb-1731, vb-2508 | Partly: definitions of constants, writers of a state |
| Compare the new path with the removed one, or with its twin | vb-2521, vb-2513 | With a question; the removed lines are already sent |
| Read the source of the library at its pinned version | vb-2516, vb-225 | Yes for vb-2516. For vb-225 the source was not enough |
| Ask what other limit is above this one | vb-994 | With a question |
| Know how an outside service behaves, or run the app | vb-1041, vb-918 | Not by reading |
| Everything was sent and it was not seen | vb-2222 | Two other engines reported it: chance |

Of the 31 bugs never found, 17 need other code of the repository, 7 only the changed code and 7 something outside. The severe ones are vb-918, vb-225
and vb-1041: one needs the app running and two need to know how a live service behaves. vb-1648 was found by every arm of this lab, so it proves nothing
about the idea it suggested.

## To try

None of these has run. Each run needs the owner's yes. In order of what we expect for the money.

### Ask again only when the change is large

Seven of the 40 `work` pull requests have 1,000 changed lines or more, and they hold 140 of the 269 bugs. A second question only there keeps the small reviews at
today's price. Test it first on the four large ones this lab has not read, with "find what you missed" as the control.

Kinds: `stale_state`, `failure_path`, `concurrency`, `other_place`, `unusual_case`

### Join the state question and the library question

One second look that asks about states always, and about libraries only when the change moves a version or starts using one. Give the library folder from the second
question on: in the run above it was open from the start and the agent used it early in 3 of 7 pull requests.

Kinds: `stale_state`, `failure_path`, `concurrency`, `external_contract`

### A second look by the cheap model

Sonnet 5.5 with the first read's findings in hand, so that it does not repeat them. As a separate read it cost $3.09, against $10.12 with Opus 5.5, and with a
first read it gave 47 and 48 bugs. That missed the rule written before the run (50.25), but it is the cheapest gain for each bug seen here.

Kinds: `stale_state`, `failure_path`, `concurrency`

### Read large changes in portions, then ask again

A large change gets few comments for each bug it holds. Portions of a few hundred lines and a second look may add up, or may find the same bugs twice.

Kinds: `other_place`, `unusual_case`, `local_logic`

### Follow one concrete case to the end

Four severe misses need it. Ask the agent to take the simplest real case of the change (first start, empty list, the example of the pull request) and
walk it line by line to the end.

Kinds: `local_logic`, `unusual_case`, `failure_path`

### Compare with the twin

For every new path, name the old path or the sibling that does the same, and list the checks of the old one that the new one lacks.

Kinds: `lost_behaviour`, `access`, `other_place`

### The notes and the documentation of outside services

When the source of the library is not enough, its changelog, its issues and the service's documentation may say what happens in use. The reviewed text would have
to stay out of the searches.

Kinds: `external_contract`

### Cut the extra comments

The second look doubles the comments and lowers the share that matches a known bug (70 comments at 60% became 130 at 46% in the first run). A cheap check of each comment has to come with it.

Kinds: `test_or_docs`

### Review source folders named build

The engine skips any folder named `build`. In one of the 40 pull requests that hid changed source and one known bug. It is a rule to fix, not a question to ask.

Kinds: `other_place`

### Go and Swift libraries

`lab/library_source.py` covers npm, PyPI and crates.io. It does not fetch Go modules, Swift packages, Maven or C and C++ dependencies.

Kinds: `external_contract`

## Do it again

- `lab/library_source.py` downloads the libraries of a pull request; `lab/second-look-*.md` are the three second questions, word for word.
- The runs, the matches and the reader that shows each bug stay on the owner's machine, because they hold benchmark text.
