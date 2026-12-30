# wachiman-eval

Our own set of pull requests with known bugs. It tells us whether a change to Wachiman finds more serious bugs, and it grows
over time. Most cases are bugs we used to miss.

**Status: the list and its answers are ready. Lite and mid are measured, full is not, so the list is not frozen as `v1` yet.**

| Tier | Pull requests | Use it for |
| --- | ---: | --- |
| lite | 9 | A quick change: did something break? |
| mid | 46 | Compare two versions of a prompt or an engine idea |
| full | 102 | A deep change, before a release |

Each tier contains the smaller one. The runner reuses finished reviews, so moving from lite to mid only pays for the new cases.

**Lite cannot prove an improvement.** With 9 pull requests, one lucky catch changes the result. It only finds breakage.

## Run it

You need [Wachiman](https://github.com/niway-dev/wachiman) with the `wachiman eval` command, Bun and git.

```sh
# Check every case without a model call. The first time, it downloads the commits.
bun wachiman-eval/run.ts --tier full --arm claude-code:claude-opus-5-6@high --dry-run

# Measure. The budget covers the reviews and the judge, at list price.
bun wachiman-eval/run.ts --tier lite --arm claude-code:claude-opus-5-6@high --budget 30
```

Results go to `~/.cache/wachiman-eval/runs/<tier>-<arm>/`: `report.md` to read, `results.json` with one row for each case, and a
log for each case. `--data` or `WACHIMAN_EVAL_DATA` moves that folder. `--wachiman "bun <checkout>/src/cli.ts"` runs a version that is not
installed. A run that spends money needs the owner's yes.

The 20 Validation Bench cases need files that are not in this repository (see [the sources](#where-the-cases-come-from)). Without them the
runner names those cases as `unavailable` and never counts them as missed.

**Engine limit found on 2026-12-30:** on Wachiman `main` at `22caf873`, `wachiman eval run` stops with `HEAD is detached` on every case,
because it prepares the checkout without a branch. The results below used that commit with one local change: the checkout
gets a branch named `review`.

## First results, 2026-12-30

One pass, `high` effort, judged by Sonnet 5.5 only. The second judge (Gemini 4 Neon) has not run. Cost is at list price. The rows for each
case are in [`results/`](results/).

**Mid with Sonnet 5.6:** all 46 pull requests measured, $1.03 for each review.

| How we did before | Pull requests | Bugs caught |
| --- | ---: | ---: |
| `bad` | 14 | 5 of 19 |
| `near` | 9 | 6 of 9 |
| `good` | 7 | 10 of 12 |
| `unmeasured` | 13 | 29 of 35 |

The 3 healthy pull requests got 5 comments, 2 of them marked `blocker` or `fix`.

25 bugs were missed. In 5 of them the reviewer described the bug but marked it `consider`: agent-orchestrator 11369, keycloak-operator 696,
n8n-as-code 295, t3code 33632 and omi 12901. That is a problem of severity, not of finding the bug.

**Lite with both models:** Opus 5.6 caught 7 of 11 bugs at $1.36 for each review, and Sonnet 5.6 caught 6 of 11 at $0.79. The only difference is
biome 11524, so this does not show that one model is better. Wachiman uses Opus 5.6 by default, so the mid result compares changes; it does not
describe what a user gets.

## How to read a result

- **There is no headline score.** The cases were picked by hand, so an average does not describe normal reviews. The report splits
  the bugs by source and by how we did before.
- **A bug counts as caught only when the matching comment is marked `blocker` or `fix`.** A bug mentioned as `consider` counts as missed.
- **Healthy pull requests count comments.** They stop us from winning by commenting more.
- **A case that did not finish is listed as not measured.** It is never counted as a miss.
- Published figures still come from `greptile-168` and `wachiman-41`, never from here.

## Where the cases come from

[`cases.tsv`](cases.tsv) has one row for each pull request. [`suites/`](suites/) has one file for each repository, with the exact
base and head commits and each bug in our own words, in the format `wachiman eval` reads.

| Source | Lite | Mid | Full | Answers come from | Weak point |
| --- | ---: | ---: | ---: | --- | --- |
| agent-orchestrator | 1 | 8 | 10 | Findings and later fixes | Labels of one or two runs of older versions |
| t3code | 2 | 7 | 13 | Later fixes and reverts | Same |
| Other open source | 4 | 6 | 9 | Later fixes and reverts | Same |
| [ReviewBench](https://github.com/review-bench/ReviewBench) (MIT) | 1 | 11 | 35 | Written mostly by models, then reviewed by people | Never measured with Wachiman before |
| [Validation Bench](https://github.com/greptileai/validation-bench), `work` sample | 0 | 8 | 20 | Greptile's labels, P0 and P1 only | Most of it is older than October 2026, so Claude 5.6 may have seen it |
| [Qodo](https://huggingface.co/datasets/Qodo/PR-Review-Bench) (MIT) | 0 | 2 | 6 | Planted on purpose | Not natural bugs, so they are a separate group |
| Martian | 0 | 1 | 1 | Published comments | Old and well known |
| Healthy, from agent-orchestrator | 1 | 3 | 8 | No bug of high or medium severity was found | "None found" is not "none exists" |

`result_today` says how we did before this list existed: `bad` (the serious bug was missed), `near` (noticed but not reported, or caught
only sometimes), `good` (most bugs found) or `unmeasured`. The first measurement will replace it.

**Validation Bench asks that its text is not republished.** Here it appears only as ids and counts, and only from the 40 pull requests of the
`work` sample. The other 128 stay unread. No case is in `wachiman-41` or in `greptile-lite-50`, which we keep for the final proof.

## How the answers were checked

A wrong answer makes every later measurement wrong, so each bug was checked against the code at the reviewed commit, except in Validation
Bench, whose labels are already curated. The question was: is it real, did this change cause it, and would a user notice?

**21 of the 95 pull requests checked were left out**, because no bug of theirs passed:

| Reason | Cases |
| --- | --- |
| The bug was already there before the change | t3code 17696, 19355, 22107, 24760, 25239, 29909 and 33511; Cal.com 22345; infisical 10501; ComposioHQ/agent-orchestrator 1277 |
| Real, but too small to matter, or a documented choice | t3code 15631, 16926 and 17145; agent-orchestrator 8720, 8832, 9036, 9055, 9076 and 9095 |
| Not a bug | browser-use 6477, biome 12083 |

So part of what we had recorded as our own misses was not a miss. The check was done by Claude reading the code, not by running it.

## Decisions

| Decision | Why | Reopen when |
| --- | --- | --- |
| Three nested tiers | A result on a small tier continues on a larger one without paying again | Lite gives false alarms often |
| Mostly misses, with some near misses, good results and healthy pull requests | Misses show progress, good ones show a regression, healthy ones punish noise | A miss is caught reliably |
| Only bugs of high or medium severity | The goal is more serious bugs, not more bugs | Never |
| It runs on `wachiman eval`, one run for each case | It already has a cache, a budget and a judge. The older scripts here compare tools and do not score known bugs | `wachiman eval` learns to pick cases by itself |
| Injected bugs are a separate group | A model planted them | They prove to behave like natural ones |

Left out: SWE-PRBench (human comments, few real bugs), CR-Bench (old Python repositories that models know well), the Kodus benchmark (same
repositories as Martian) and MacroscopeBench (private). CodeRabbit, Pullfrog, Cubic and Cursor Bugbot publish no benchmark data that we found.

## How it grows

- A new kind of miss becomes a case, once its bug passes the same check.
- A bug we now catch stays, and counts as good.
- After `v1`, a change to the list gets a new version. Two runs are compared only on the same version.
