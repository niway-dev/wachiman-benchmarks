# Benchmark results so far

Every measurement of Wachiman against Pullfrog and CodeRabbit, in one place, with the pull request
and the runs behind each number. Newest first. Each line links to the full report; this page makes
no claim the reports do not.

- **Last updated:** 2026-12-29, [Validation Bench with `main` and its six switches](2026-12-23-validation-bench/README.md#main-with-its-six-switches-on-all-168-2026-12-29) on Opus 5.5 high, 168 public PRs, one pass: 123 of 227 P0 and P1 bugs (54.2%) against 97 for the baseline, and strict precision 58.1% against 45.9%, at $1.96 a review. Claude Code's `/code-review` finds 57.6% for $0.98. The five questions alone found 130 for $1.40 with 46.7% precision. Not an official score. [What it still misses](2026-12-23-validation-bench/LESSONS.md#what-main-still-misses).
- **Earlier on 2026-12-28:** [`main` on wachiman-41 with Sonnet 5.6](2026-12-oss-benchmark/report-wachiman41-main-2026-12-28.md), 41 public PRs, two blind judges: serious bugs both judges accept go from 19 without switches to 22 with the six, against 20 for beta 4. One run each and small differences, so no version is shown to be better.
- **Earlier on 2026-12-28:** [DeepSeek with and without the question map](2026-12-23-validation-bench/lab/question-map-deepseek.md), in the lab, one run each. On 14 pull requests of agent-orchestrator the map takes DeepSeek V4.1 Flash `low` from 13 to 14 of 20 serious defects and from 10 to 219 comments of noise. Without the map, on 40 pull requests of Validation Bench, it finds 25 of 50 severe bugs for $3.68, against 42 for $34.53 with Sonnet 5.6 and 37 for $46.87 with Opus 5.5.
- **Earlier on 2026-12-25:** [OpenCode free tier re-run](2026-12-25-opencode-free-recheck/README.md) on six of the free-tier PRs with the engine of 2026-12-25 (`e04fb86b`, experimental switches off): Gemini 4 Neon, blind, counts 3 High findings, as in the first run, 1 false positive in place of 2, and 7 findings in place of 9, in 35 minutes in place of 50. One run each, so it shows no regression, not an improvement.
- **Earlier on 2026-12-23:** [Validation Bench, first run](2026-12-23-validation-bench/README.md) on Opus 5.5 high, 168 public PRs, one pass: 97 of 227 P0 and P1 bugs found (42.7%) and 130 missed, against 57.6% for Claude Code's `/code-review` on the same model and effort at about half the price per review. Strict precision 45.9% against 37.3%. 38 of the 130 were named by the review and then called safe or left unproven. Not an official score.
- **Earlier on 2026-12-23:** [OpenCode Go Plus usage](2026-12-23-opencode-go-plan-usage/README.md): 66 reviews from the two OpenCode reports took about 20% of a $40 month ($0.12 each, estimated). MiniMax M4 `low` takes about 14× the allowance of DeepSeek V4.1 Flash `low`, not the 3–4× first reported.
- **Earlier on 2026-12-22:** [OpenCode Go MiniMax M4 (`low`/`medium`/`high`) vs DeepSeek V4.1 Flash and Claude](2026-12-22-opencode-minimax-m4-validation/README.md) on the 15-PR Track 3 set: `minimax-m4` `low` finds 9 Mode 1 High clusters with 0 FP (100% clean-PR silence) + 2 Mode 2 High clusters (blind-judged by `gpt-6.3-astra` `medium`), beating DeepSeek `low` (7+1) and running 1.85× faster (`4.4m` vs `8.2m/PR`, `$0.190/PR` API-equiv at `$0` Go billed) with 0 operational errors. On 13 paired PRs, `medium` and `high` roughly double latency and cost and add Mode 1 FPs without gaining Mode 1 High clusters.
- **Earlier on 2026-12-21:** [Claude 5.6 against 5.5](2026-12-21-models-5-6/README.md) as the reviewer model, everything else fixed: on 51 public PRs Sonnet 5.6 costs 60% more ($21.39 to $34.30, list prices) and two blind judges count more High defects (representative sample: 9 to 16 and 22 to 52). On Martian it finds 53 of 66 High/Critical known bugs against 54. One 5.6 run per set.
- **Earlier on 2026-12-20:** [OpenCode Go DeepSeek V4.1 Flash (`low`) vs Sonnet 5.5 Local](2026-12-20-opencode-deepseek-validation/README.md) on the 15-PR Track 3 set: `deepseek-v4.1-flash` `low` matches Sonnet 5.5 Local's Mode 1 High recall (`3 vs 3`) with `0` FP across all 15 PRs at `$0.050/PR` API-equivalent against `$0.382/PR`, but is 5.1× slower (`490s` vs `96s` mean). A 3-PR stratified probe compares `high` and `deepseek-v4.1-flash-fast`: `high` adds 2 High bugs on `cline-15644` at `815s` mean, while `flash-fast` is faster but no cheaper at `high` (`$0.746/PR`).
- **Earlier on 2026-12-18:** [v2.0.0-beta.4 on Sonnet on Martian](martian/runs/2026-12-18-v2.0.0-beta.4-sonnet-5-5-high/README.md): F2 Core 56.4 against v1.22.0's 59.6. Recall fell from 69.9% to 60.1%, precision rose from 38.2% to 41.6%, the same 54 of 66 High/Critical bugs, and the reviews cost about twice as much ($31.78 against $16.54 for 50, with the verifier and risk escalation on by default). One run, on a Linux desktop.
- **Earlier on 2026-12-03:** [v1.23.0 detective against patrol](2026-12-03-detective-vs-patrol/README.md) on 6 escaped t3code bugs, one run each, blind-scored: detective caught 2, patrol 0, at 2.6 times the estimated cost (about $0.98 against $0.38 a review) and no added time. By the pre-registered rule that is "worth measuring further", with the margin resting on one borderline case. Nothing changes for a normal user (patrol stays the default); detective is an initial improvement and a promising step, not yet everything we want.
- **Earlier on 2026-11-26:** agent-orchestrator (React + Go): three versions on the same 24 CodeRabbit review events find about half of CodeRabbit's real defects, level with each other, so no regression; the gap is in small defects, not serious bugs.
- **Earlier on 2026-11-26:** v1.22.0 on Sonnet: the same Medium+ known bugs as v1.21.0, about 21% cheaper per review on the replay, and inside v1.9.0's spread on Martian.
- **Earlier on 2026-11-26:** why the older versions look better on known bugs: v1.3.0's share comes from Low items; on Medium bugs it catches the fewest.
- **Earlier on 2026-11-26:** credential probe: a plain Claude Code call at Wachiman's $0.75 batch cap makes about 16 turns on an API key and about 11 on a subscription token.
- **Previous update:** 2026-11-26, release bisect: the turns per batch call follow the credential (API key or subscription token); no release up to v1.15.0 cut them.
- **The five PRs:** kaipu-record #463–#467, replayed at their exact commits
  ([method](https://github.com/niway-dev/wachiman/blob/main/docs/specs/2026-10-31-review-benchmark-design.md)). Every finding in a replay was
  checked against the code by reading, not by running the app.
- **The fair measure:** the 14 real bugs of severity Medium or higher found on these PRs by any
  reviewer, with the author's later fix where one exists
  ([list](2026-11-01/README.md#the-real-bugs-severity-medium-or-high)).
- **t3code cases (2026-11-12):** escaped and replayed bugs of pingdotgg/t3code as a second unit next to Martian, one row per run set in [t3code/history.md](t3code/history.md); the key is [t3code/cases.tsv](t3code/cases.tsv).

## Three versions against CodeRabbit on agent-orchestrator (2026-11-26, 24 review events)

**Short version: v1.4.0, v1.9.0 and v1.17.0 each find about half of the real defects CodeRabbit
finds on the same review events. The three are level, so the gap is not a regression: it has been
there since the first versions. It sits in the volume of small defects. On serious bugs Wachiman is
close to CodeRabbit, which matches Martian.**

- **Unit:** 11 merged PRs of OrchestratorInc/agent-orchestrator (React + Go), split into the 24
  CodeRabbit review events they received. Each event is the commit and the exact range CodeRabbit
  reviewed; every Wachiman version reviewed the same range. All findings of all tools were judged
  blind, with one brief, in one pass
  ([report](agent-orchestrator/README.md#three-wachiman-versions-on-the-same-events-2026-11-26)).
  One run per version.

  | Tool | Findings | Real | Style | False | Medium or high | Shared with CodeRabbit | Only this tool | Cost |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | CodeRabbit | 62 | 56 | 2 | 4 | 18 | | 32 vs all three versions | |
  | v1.4.0 | 65 | 25 | 37 | 2 | 10 | 14 | 11 | $8.54 |
  | v1.9.0 | 60 | 27 | 28 | 3 | 11 | 16 | 11 | $8.41 |
  | v1.17.0 | 64 | 23 | 40 | 0 | 8 | 12 | 11 | $8.78 |

- **What it means:** every version also finds about 11 real defects CodeRabbit missed, and the
  only high-severity defect (PR #9148) was found by CodeRabbit, v1.4.0 and v1.17.0. Only 9
  defects were found by all three versions; the union of the three runs reaches 45, so one run is
  a sample. Between 47% (v1.9.0) and 63% (v1.17.0) of Wachiman's findings are style suggestions,
  the first noise to cut.
- **Why CodeRabbit finds more** ([analysis](agent-orchestrator/why-coderabbit-found-more.md)):
  defects outside the changed lines, async interleaving, and rules from its project memory
  (4 of its 62 comments). The gap is about 2x in both Go and TypeScript, so Go support is not the
  main cause.
- **Why Martian looked closer:** Martian scores only its curated High/Critical bugs. On its Cal.com
  PRs, v1.9.0 on Sonnet high found 18, 17 and 16 of the 19 in three runs (15–18 across all nine
  v1.9.0 runs, `martian/runs/*v1.9.0*/data/evaluations/wachiman.json`) and CodeRabbit 18 of 19, with
  the same judge ([Martian reference](martian/reference/README.md)). This unit counts every real
  defect, so the small ones show the gap.

## v1.22.0 on Sonnet (2026-11-26, kaipu-record five PRs and Martian)

**Short version: v1.22.0 catches the same Medium+ known bugs as v1.21.0 and costs about 21% less
per review. On Martian it scores inside v1.9.0's spread, slightly cheaper. Neither is a quality gain.**

- **Replay, kaipu-record #463–#467, Sonnet 5.5, subscription token, 3 runs each**
  ([report](2026-11-26-v1.22.0-sonnet/README.md); dataset runs W31–W33 against W37–W39). Known bugs
  caught per run, by severity from `dataset/known-bugs.csv`:

  | Version | Medium+ (of 9) | Low (of 18) | Cost per review |
  | --- | --- | --- | --- |
  | v1.21.0 (W31–W33) | 5, 5, 3 | 11, 9, 9 | $1.15 mean |
  | v1.22.0 (W37–W39) | 4, 6, 4 | 9, 8, 8 | $0.91 mean |

  4.7 against 4.3 Medium+ per run is inside the run-to-run spread; the Low count is slightly lower.
- **Martian, 50 public PRs, Sonnet 5.5 high, one run** (`dataset/martian-runs.csv`): F1 0.494,
  recall 0.699, 54 of 66 high-confidence comments, $0.239 median per PR. The three v1.9.0 runs on
  the same setting score F1 0.468–0.503, 52–54 of 66, $0.27–$0.30 median per PR. One judge scores
  both, so the F1 difference is noise.
- **How to see it:** the benchmark viewer's by-version questions (cost, known bugs, Martian) show
  v1.22.0 next to the earlier versions; filter the model to Sonnet to compare like with like.

## Why the older versions look better on known bugs (2026-11-26, kaipu-record #465 and #467)

**Short version: v1.3.0 is not better than the later versions. Its higher known-bug share comes
from Low test-quality items, and it catches the fewest Medium bugs.**

- **The list leans toward v1.2.0.** The expected issues were built on 2026-11-01 from the live
  reviews of Wachiman v1.2.0 and Pullfrog; 17 of the 26 were v1.2.0's own findings, mostly Low
  test quality ([2026-11-01](2026-11-01/README.md)). v1.3.0 reviews much like v1.2.0, so it finds
  them again in every run. On #467 it wins on E2, E3 and E4, all Low.
- **It is not noise.** v1.3.0 posted 0 invalid findings. Later versions post more findings (about
  10 per run on #467 against 6), and the extra ones were mostly labelled valid but outside the list.
- **On the Medium bugs** (#465 E3, #467 E1 and E10), full catches over runs, from `labelled-runs.csv`:

| Configuration | Runs | #465 E3 | #467 E10 | #467 E1 | Medium per run |
| --- | --- | --- | --- | --- | --- |
| v1.3.0 Opus (W-R1–W-R3) | 3 | 0 | 2 | 0 | 0.67 |
| v1.4.0 Opus (W4–W6, W16–W18) | 6 | 4 | 3 | 0 (1 partial) | 1.17 |
| v1.15.0 Opus, API key (W28–W30) | 3 | 3 | 1 | 0 (2 partial) | 1.33 |
| v1.21.0 Opus, token (W10–W15) | 6 | 4 | 2 | 0 | 1.00 |
| v1.21.0 Sonnet, token (W31–W33) | 3 | 1 | 2 | 0 | 1.00 |
| v1.21.0 + 5-minute cache, token (W34–W36) | 3 | 2 | 0 (1 partial) | 0 | 0.67 |

- **The "drop on #467 since v1.20.1" is in Low items, not Medium.** E8 (a Low test gap) went from
  5 of 6 runs on v1.4.0 to 1 of 6 on v1.21.0; on Medium bugs v1.21.0 is near v1.4.0.
- **Time follows turns.** Median run time per configuration tracks its turns at about 4–5 s per
  turn on Opus, so the later versions are slower because they take more turns, not because of
  local processing. This is read from the data; the split between model time and tool time was
  not measured.
- **Limit:** 3 Medium bugs and 3–6 runs per configuration. One catch more or less moves a row
  from 0.67 to 1.33, so this ranks nothing; it only shows that the all-bugs share misleads.
- **Consequence:** compare versions on Medium-or-higher bugs caught per run, with Low items in a
  separate column, and build known-bug lists from later fixes in the code's history, not from one
  reviewer's findings.

## Replay of v1.20.1 and v1.21.0 against v1.4.0 (2026-11-25, kaipu-record, five PRs)

Five sets of three runs each, 15 reviews per set, all on Opus 5.5 at effort `high`, on the same
commits. Known bugs are the 27 Expected rows of the per-PR docs, counted once per run, so a set
has 81 chances. The headline table further down scores the same W4–W6 runs out of 26 expected
issues: it uses its own earlier count, so compare W4–W6 with the newer sets only in this table.
Reports: [v1.20.1](2026-11-25-v1.20.1-replay/README.md),
[v1.21.0 with the focus file](2026-11-25-v1.21.0-focus-replay/README.md),
[v1.21.0 with $10](2026-11-25-v1.21.0-budget-replay/README.md),
[v1.4.0 again](2026-11-25-v1.4.0-rerun/README.md). Rows: `run_label` W4–W18 in `dataset/`.

**Short version: with the budget to read every file, v1.21.0 caught 32 of 81 against v1.4.0's
34 the same day (35 on Nov 2). Three runs per set cannot tell a gap that small from the 9-to-14
spread between runs of one version, so no loss is shown. With the $3
default it leaves 11 to 19 of #467's 47 files unread in every run and catches 27.** The cut batches
ended on `budget`, and with $10 no review was partial. The mechanism, read from the engine code, is the
parallel batches: each running
batch reserves its $0.75 cap, so the ones that start last on a large PR find too little left.

| Per set (15 reviews) | v1.4.0, Nov 2 (W4–W6) | v1.20.1 (W7–W9) | v1.21.0, $3 (W10–W12) | v1.21.0, $10 (W13–W15) | v1.4.0, Nov 25 (W16–W18) |
| --- | --- | --- | --- | --- | --- |
| `budget_usd` | 3 | 3 | 3 | 10 | 3 |
| Model, effort, max turns, batch cap | Opus 5.5, high, 40, $0.75 | same | same | same | same |
| Batches at once | 1 | 4 | 4 | 4 | 1 |
| Known bugs caught (of 81) | 35, plus 4 in part | 30, plus 2 | 27, plus 3 | 32, plus 2 | 34, plus 5 |
| Per run | 12, 11, 12 | 10, 9, 11 | 9, 8, 10 | 12, 11, 9 | 9, 11, 14 |
| Distinct known bugs (of 27) | 19 | 16 | 13 | 18 | 17 |
| Reviews left partial | 0 | 2 | 3 | 0 | 0 |
| Total cost | $20.87 | $21.45 | $22.04 | $22.25 | $21.47 (billed) |
| Cost per known bug | $0.60 | $0.71 | $0.82 | $0.70 | $0.63 |
| Findings posted | 80 | 61 | 65 | 71 | 78 |
| Turns per batch call | 13.7 | 8.2 | 8.5 | 10.1 | 14.1 |
| Median wall time of a run | not measured | 97 s | 86 s | 87 s | 180 s |

The base commits keep kaipu-record's review focus file at its old name, `.github/agent-review.md`.
v1.20.1 does not read that name, so it ran without the focus file. The v1.21.0 runs added a commit
that copies it to `.github/wachiman.md`, so they read it. The other inputs match. Cost on the subscription token (W7–W15) is an API-price estimate; W4–W6 and
W16–W18 ran on a billed API key, because v1.4.0 cannot use the token.

### Per pull request

Size is `git diff --shortstat` between the manifest base and head
([manifest](replay/manifest-2026-10-31.tsv)). Cost is the range over the three reviews of a set.
Catches are known bugs caught in the three runs, out of three times the PR's Expected rows.

| PR | Files | Lines | Batches | Cost per review, all sets | Known bugs: v1.4.0 Nov 2 | v1.20.1 | v1.21.0 $3 | v1.21.0 $10 | v1.4.0 Nov 25 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| #463 camera off and on mid-take | 23 | +1413 −44 | 2 | $0.97–$1.27 | 7 of 18 | 6 | 6 | 5 | 6 |
| #464 ready copy in the Library | 31 | +1139 −123 | 2 | $0.89–$1.30 | 5 of 12 | 5 | 3 | 4 | 4 |
| #465 recording detail screen | 14 | +1056 −559 | 2 | $0.90–$1.28 | 7 of 9 | 6 | 7 | 8 | 5 |
| #466 floating "video is ready" | 28 | +1283 −12 | 2 | $0.82–$1.20 | 5 of 12 | 6 | 7 | 5 | 7 |
| **#467 Export screen** | **47** | **+2676 −2177** | **6** | **$2.75–$3.15** | **11 of 30** | **7** | **4** | **10** | **12** |

- **Head to head, v1.21.0 at $10 against v1.4.0 on the same day:** v1.4.0 caught more on three
  PRs (#463 by 1, #466 by 2, #467 by 2), tied on #464, and lost on #465 (by 3). Against the Nov 2
  v1.4.0 set the split is the same: three, one tie, one. The two v1.4.0 sets, same engine, differ
  from each other by up to 2 on a PR (#465: 7 and 5; #466: 5 and 7). Every PR where v1.4.0 is
  ahead (by 1 or 2) is inside that spread; v1.21.0's lead on #465 (3) is just outside it. That v1.21.0 is
  behind on most PRs, and never clearly ahead, is the pattern to test with more runs, not a
  measured loss.
- **What does differ, every time: fewer turns per batch call** (10.1 against 14.1; on #467, 6 to
  15 against 10 to 18 in one run each) **and fewer findings** (71 against 78). Model, effort, turn
  limit and batch cap are the same (every review records them; one run log of each set was read), and no batch ended on a limit, so the
  model chose to stop earlier. **The [release bisect](2026-11-26-release-bisect/README.md)
  (2026-11-26) points to the credential.** v1.4.0 ran on an API key and v1.21.0 on a Claude
  subscription token. The same v1.15.0 makes about 15 turns per call on the key and about 9 on
  the token, and v1.5.0 and v1.9.0 on the key make about 15, so no release up to v1.15.0 cut the
  turns, and parallel batches (v1.16.0) are cleared. v1.20.1 and v1.21.0 were not run on the key:
  that the whole gap here is the credential is likely, not measured.
  A [credential probe](2026-11-26-credential-probe/README.md) then ran one plain Claude Code call,
  with no Wachiman, on #465: at the $0.75 batch cap it made 15 to 17 turns on the key and 10 to 12
  on the token, and every call ended on its own below the cap. Why it stops earlier is not
  measured; the token's prompt cache is written for 1 hour instead of 5 minutes, which raises its
  cost per turn.
- **The budget only matters on #467.** The four smaller PRs fit in two batches and about $1, and
  every set caught 22 to 24 of their 51 chances. #467 needs six batches and about $3 to read in
  full, which is the whole default budget. Every partial review in this table is a #467 review.
- **A partial review costs as much as a full one.** At $3, v1.21.0 spent $2.89–$3.15 on #467 and
  left 11 to 19 of its 47 files unread. The money went, the review was not finished.
- **What would prevent it:** an estimate before the review starts, and a stop that asks for more
  budget when the estimate is above it, instead of a review that runs out halfway. That is the
  [budget gate design](https://github.com/niway-dev/wachiman/blob/main/docs/specs/2026-11-21-budget-gate-design.md)
  in the engine repository, being built, as of 2026-11-25, in two open pull requests: the
  [skip and approve](https://github.com/niway-dev/wachiman/pull/295) step and the
  [room for one turn](https://github.com/niway-dev/wachiman/pull/298) fix. Until they ship, a
  caller that reviews large PRs should raise `budget_usd`.

## Martian's Code Review Bench (2026-11-07, public PRs)

**Update 2026-11-12:** five model arms (Opus high and medium, Sonnet high and medium, Haiku high) and
the audit of the judge's false positives are read together in [martian/models.md](martian/models.md).
Short version: Opus medium matches Opus high for less; Sonnet high finds the most; of 85 audited Opus
false positives, 34 are real defects missing from the golden set, 47 are true but minor and 2 are wrong.

One blind run of Wachiman 1.9.0 · Opus 5.5 on Martian's 50 public PRs, every row judged the same way
([report](martian/runs/2026-11-07-v1.9.0-opus-5-5/README.md); every run: [martian/history.md](martian/history.md)):

| Tool | High+Critical found | Recall | Precision | F1 |
| --- | --- | --- | --- | --- |
| qodo-extended-v2 | 44/66 | 56.1% | 63.0% | 59.3% |
| augment | 46/66 | 59.0% | 57.0% | 58.0% |
| **wachiman** | **47/66** | **63.6%** | 38.7% | 48.1% |
| claude-code | 29/66 | 44.5% | 45.8% | 45.2% |

Highest recall, lowest precision of the four. On the site's metric (Core, F2) Wachiman scores 55.7 with
our stricter judge; corrected for the judge offset that is an estimated 4th or 5th of 22. One run only;
Pullfrog is not in Martian's dataset.

## Headline (kaipu-record, five PRs)

| | Wachiman 1.3.0 · Opus | Wachiman 1.4.0 · Opus | Wachiman 1.4.0 · Sonnet | Pullfrog | CodeRabbit |
| --- | --- | --- | --- | --- | --- |
| Runs | 3 | 3 | 3 | 2 | 2 |
| Real Medium+ bugs per run (of 14) | 0, 3, 1 → **1.3** | 7, 7, 8 → **7.3** | 6, 5, 5 → **5.3** | 3, 4 → **3.5** | 2, 3 → **2.5** |
| Distinct real Medium+ bugs, all runs | 3 | **11** | 9 | 5 | 4 |
| Expected issues per run (of 26) | 10, 10, 11 | 12, 11, 12 | 13, 13, 9 | 4, 1 | 2, 3 |
| Invalid findings | 0 | 0 | 0 | 0 | 0 |
| Cost per run, five PRs | $3.85 | $6.96 | $4.58 | $7.15 | $0 (public repo); seat-priced on private repos |
| Cost per real Medium+ bug found | $2.89 | $0.95 | **$0.86** | $2.04 | — |
| Report | [#55](https://github.com/niway-dev/wachiman/pull/55) | [#82](https://github.com/niway-dev/wachiman/pull/82) | [#83](https://github.com/niway-dev/wachiman/pull/83) | [#55](https://github.com/niway-dev/wachiman/pull/55) | [#55](https://github.com/niway-dev/wachiman/pull/55) |

**Bias to keep in mind.** The 14 bugs were known when v1.4.0 was designed, so the 1.4.0 columns
show that the targeted gap closed, not that Wachiman is better in general. Held-out pull requests
decide that. See [What is not proven yet](#what-is-not-proven-yet).

## The 14 real bugs, by reviewer

Each cell is "found in k of n runs"; "~" means seen but not posted, or posted with the wrong
mechanism.

| PR | Bug | W 1.3 Opus | W 1.4 Opus | W 1.4 Sonnet | Pullfrog | CodeRabbit |
| --- | --- | --- | --- | --- | --- | --- |
| #463 | The face is recorded in no file | 1/3 | 1/3 | 1/3 | 0/2 | 0/2 |
| #463 | A queued camera-on reopens the camera after a newer off | 0/3 | 2/3 | 1/3 | ~ | 1/2 |
| #463 | The take's first relay feed is ignored | 0/3 | 0/3 | 0/3 | 0/2 | 1/2 |
| #463 | Random gap ids break Share's reuse | 0/3 | 0/3 | 0/3 | 1/2 | 0/2 |
| #463 | A superseded camera-on closes the gap too early | 0/3 | 1/3 | 1/3 | 2/2 | 0/2 |
| #464 | Ready card skips `markCopySeen` | 0/3 | 3/3 | 3/3 | 0/2 | 2/2 |
| #465 | Drag handle skips `markCopySeen` | 0/3 | 2/3 | 0/3 | 0/2 | 0/2 |
| #465 | A failed probe leaves the cards at "…" | 1/3 | 3/3 | 1/3 | 1/2 | 0/2 |
| #466 | `show()` / a failed load loses the card | 0/3 | 2/3 | 1/3 | 0/2 | 1/2 |
| #466 | Back re-floats the card (difficulty 5) | 0/3 | 3/3 | 3/3 | 0/2 | 0/2 |
| #467 | Export never re-lists the Library | 0/3 | ~ | ~ | 0/2 | 0/2 |
| #467 | Email copy listed as "Slack · Discord" | 2/3 | 1/3 | 2/3 | ~ | 0/2 |
| #467 | A Library drop navigates the window to `file://` | 0/3 | 3/3 | 3/3 | 2/2 | 0/2 |
| #467 | Editor exports labelled as destination copies | 0/3 | 1/3 | 0/3 | 1/2 | 0/2 |

Real bugs found outside the 14, by v1.4.0 (#466):

- A press on the floating card during the next take shows the main window mid-recording: Opus
  1/3, Sonnet 3/3.
- On Windows before build 19041 the card can land in the video as a black box: Opus 2/3, Sonnet
  0/3.

## Field run: the kaipu-record workspaces chain (2026-11-02, live, not replayed)

Seven live PRs (kaipu-record #439, #449, #478, #479, #482, #483, #484), about 24,000 added lines,
mostly reviewed by Wachiman v1.3.0. Only one of the eight v1.4.0 runs was a full review. On the
three PRs all three bots reviewed (#478, #479, #482), with 11 distinct real Medium+ bugs:

| | Wachiman (v1.3.0, re-review on every push) | Pullfrog | CodeRabbit |
| --- | --- | --- | --- |
| Findings posted | 44 | 9 | 17 |
| Invalid findings | 0 | 0 | 0 |
| Real Medium+ bugs found (of 11) | 2 | 4 | **6** |
| The one High bug (#479) | missed | found | found |
| Cost on the 7 commits both reviewed | **$4.31** | $8.83 | $0 (public repo) |
| Total on these three PRs | $9.03 (10 runs after Pullfrog was turned off) | $8.83 (stopped early) | $0 |

- **Wachiman's misses cluster on data paths:** destructive recovery steps that don't re-verify
  their target, read errors treated as empty and written back, overlapping calls, unbounded
  waits, and cached state written over another machine's change.
- **Re-reviews on every push cost $7.23 (49 % of Wachiman's bill)** and found one real Medium+ bug.
  An engine bug inflates them: a merge from `main` is re-reviewed as if the author wrote it.
- These PRs are a held-out set for v1.4.0. Replaying them is the next measurement.
- Report: [2026-11-02-field](2026-11-02-field/README.md).

## A/B: the data-path questions on the field run's misses (2026-11-03)

Batch-level A/B on the five batches that held the field run's 10 missed real Medium+ bugs: engine
`main` (A) against [wachiman#88](https://github.com/niway-dev/wachiman/pull/88) (B), Opus 5.5,
two runs per arm. Run on the owner's Claude Code login; $11.11 is the provider's reported cost.

| | A: without the questions | B: with the questions |
| --- | --- | --- |
| Distinct bugs found at least once (of 10) | 2 | **7** |
| Bug-runs found / partly (of 20) | 2 / 1 | **12 / 4** |
| #479's High bug | 0 of 2 | **2 of 2** |
| Invalid findings | 0 | 0 |
| Cost / turns per batch | $0.59 / 7.7 | **$0.52 / 5.9** |

- **In-sample only:** the questions were written from these 10 bugs. Held-out bugs decide whether
  they generalise.
- Report: [2026-11-03-data-path-questions-ab](2026-11-03-data-path-questions-ab/README.md).

## What each experiment showed

### v1.3.0 baseline (2026-11-01, [#55](https://github.com/niway-dev/wachiman/pull/55))

- Wachiman led on breadth (test quality, docs, leftovers) and was behind on the bugs a user feels:
  1.3 per run, against Pullfrog's 3.5.
- Its summaries had looked at the code where the bugs were and approved it. On #465 it said "no
  problems with the Drag handle"; on #466 it praised the `location.key` ref behind the Back bug.
- Pullfrog started no subagents in any of the 14 saved runs.
- Runs: kaipu-bench-wachi #1–#15; kaipu-bench-pullfrog #1–#5 and kaipu-bench-pullfrog-v2 #2–#6;
  kaipu-bench-coderabbit #1–#5 and kaipu-bench-coderabbit-v2 #2–#6.

### v1.4.0 on Opus (2026-11-02, [#82](https://github.com/niway-dev/wachiman/pull/82); hypothesis [#75](https://github.com/niway-dev/wachiman/pull/75))

- **Changes measured:**
  - call-site evidence ([#69](https://github.com/niway-dev/wachiman/pull/69));
  - flow and failure questions, `contracts[]` and `confidence` ([#70](https://github.com/niway-dev/wachiman/pull/70));
  - the confidence rule ([#73](https://github.com/niway-dev/wachiman/pull/73)).
- **Hypothesis met on every quality metric, missed on cost.** 7.3 real bugs per run, 11 of 14
  distinct, 0 invalid, at $6.96 against the predicted $4.50–$6.00. Seven of nine per-bug
  predictions were met.
- **Open problems:**
  - 13 real Medium+ bugs were posted as `Consider`;
  - the same defect was posted on its source and on its test (`dedupeFindings` matches file and
    line);
  - 3 defects appeared in the contracts block but were not posted.
- Runs: kaipu-bench-wachi #16–#30.

### E1: v1.4.0 on Sonnet (2026-11-02, [#83](https://github.com/niway-dev/wachiman/pull/83))

- **Sonnet keeps about 73 % of Opus's real bugs at 66 % of the cost.** It still finds more per run
  than Pullfrog or CodeRabbit, and is the cheapest per real bug ($0.86). The $3.50 cost target was
  not met: $4.58 per run.
- **The per-class prediction was backwards.** Sonnet held the reasoning cases (Back 3/3, `file://`
  3/3) and lost a sibling call-site case (#465 `markCopySeen`, 0/3).
- **Why it loses: wrong conclusions from the right evidence.** In all three runs Sonnet cited the
  sibling drag at `export-status-cards.tsx:231-236`, the line with `markCopySeen`. It compared only
  the failure paths and concluded the new handle "matches its siblings".
- It almost never labels `Fix`: all 15 findings on #465 were `Consider`.
- Runs: kaipu-bench-wachi #31–#45.

## Would "Sonnet reports, Opus judges" have found what Sonnet lost?

**Not shown yet. Plausible only if the judge re-checks code, not reports.** This is the question
the [reader and judge design](https://github.com/niway-dev/wachiman/blob/main/docs/specs/2026-11-02-reader-judge-and-local-index-design.md)
([#80](https://github.com/niway-dev/wachiman/pull/80), draft) depends on.

- **A judge that reads Sonnet's text** receives "the new handle matches its siblings, see
  `export-status-cards.tsx:231-236`". That is a conclusion with a citation attached, and it is
  likely to be ratified: the failure [ADR 0009](https://github.com/niway-dev/wachiman/blob/main/docs/adr/0009-investigation-is-requested-by-the-model-and-admitted-by-the-engine.md)
  rejected, and the one GPT-6.1 Sol warned about.
- **A judge that receives the cited code and the claim to check** sees both sequences: the new
  `startFileDrag` and the sibling's `markCopySeen` then `startFileDrag`. The same Opus found that
  pairing in 2 of 3 runs with the same evidence.

Sonnet's losses against Opus, placed by cause:

| Loss | Cause | Recoverable by a judge that re-checks cited code? (estimate) |
| --- | --- | --- |
| #465 `markCopySeen` | evidence present, wrong conclusion | likely: the line is cited |
| #463 queued camera-on | wrong conclusion ("guarded by the request counter") | likely: the counter is cited |
| #467 editor exports | evidence present, no contract asked | possibly |
| #466 a failed load loses the card | a contract said "no fallback", nothing was posted | almost certainly: the defect is already written |
| #466 Windows black box | the evidence never reached the code | no |

The budget is tight. To meet Sol's 20 % saving against Opus's $6.96, the whole pipeline must stay
under $5.57. With Sonnet at $4.58, that leaves about $1 for five judges, roughly $0.20 per pull
request.

**The cheap test.** Run it offline on the reports already collected, without building the
pipeline. Give Opus only the Sonnet contracts and the cited code, without the diff and without
naming the bug, and count how many of the five losses it reopens and at what cost. Three or more
at about $0.20 per pull request would be the design's first real evidence. Fewer would confirm that
the reader caps recall. This is gate 2 of #80.

## Held-out set (2026-11-02, [#86](https://github.com/niway-dev/wachiman/pull/86)): four PRs nobody tuned for

Five kaipu-record PRs that introduced catalogued bugs, none used to design v1.4.0; one (#269) turned
out not to carry its bug (catalogue error: the commit came in #286). Judged blind. Pullfrog absent
(key out of credit). Full report: [2026-11-02-heldout](2026-11-02-heldout/README.md).

| | Wachiman 1.4.0 · Opus (3 runs) | CodeRabbit (1 run) |
| --- | --- | --- |
| Catalogued bugs found, distinct (of 4) | **2** (#255 3/3, #276 1/3) | **3** (#402, #255, #276) |
| Catalogued bugs per run | 2, 1, 1 → 1.33 | 3 |
| Posted / valid / invalid | 49 / 40 / 1 | 12 / 7 / 0 |
| Message quality (0–5) | 4.17 | 3.22 |
| Cost per run | $4.14 | $0 (public repo) |

**Reading.** Wachiman's hypothesis (at least 2 of the catalogued bugs) was met, so the v1.4.0 gain
is not only memorisation. CodeRabbit found more of these bugs, including the cross-file ordering
race on #402 that every Wachiman run missed. On the exhibition set the order was the reverse (7.3
against 2.5 per run). Four PRs and one CodeRabbit run cannot rank the two; they can say the lead
is not general.

## What is not proven yet

1. **More held-out pull requests.** The first held-out set (above) has four usable PRs and no
   Pullfrog run. The catalogue has ten more candidates; its #269 row must be corrected to #286.
2. **Blind judging** was used on the held-out set; the exhibition verdicts were not blind.
3. **Which change did it.** Pinning `review.yml@4842d98` (#69's evidence without #70's questions)
   separates the two.
4. **Equal runs.** Pullfrog and CodeRabbit have two runs each against Wachiman's three.

## Cheap fixes the results point at

- **Name the property to compare** in the sibling-call question: what the sibling does right before
  and after that the new call does not. "Do they fail the same way" is what lost #465 on both
  models.
- **Labels:** a real Medium+ bug posted as `Consider` 13 times on Opus, more on Sonnet.
- **Deduplicate across a source and its test.**
- **Seen, not published:** a contract that states a defect should become a finding or a question.
