# Benchmark 2026-12-02: Wachiman v1.22.0 on Haiku 5.5, same set as the v1.22.0 Sonnet run

- **Question:** on the current engine, what does Haiku 5.5 cost per run next to Sonnet 5.5 (the
  H/S ratio), how many of the 27 known bugs does it catch, and how much noise does it post
  (findings outside the answer key, duplicates, invalid ones)? The answer decides whether Haiku
  can be a cheap screening model for prompt and engine changes. The break-even rule set before
  the run: a Haiku screen saves money only if H/S is well below about 0.6, and does not pay above
  about 0.7.
- **Runs:** H1 = #122–#126, H2 = #127–#131, H3 = #132–#136 in
  [kaipu-bench-wachi-v3](https://github.com/niway-dev/kaipu-bench-wachi-v3), on 2026-12-02. H1–H3
  are labels for this set only; they are not W-numbers.
- **Compared with:** the [v1.22.0 Sonnet run](../2026-11-26-v1.22.0-sonnet/README.md) (S1–S3,
  #107–#121) and, for the baseline column, the
  [v1.21.0 Sonnet baseline](../2026-11-26-v1.21.0-sonnet-baseline/README.md) (B31–B33). Same
  inputs as S1–S3 except the model.
- **Answer:** no, Haiku is not a cheap screen on this engine. It costs $2.79 to $3.46 a run
  against Sonnet's $4.30 to $4.80, so **H/S = 0.67**, inside the 0.6 to 0.7 zone where the saving
  is too small to count. It catches 12, 14 and 12 of the 27 known bugs per run (Sonnet: 13, 14
  and 12), the same as Sonnet within the run-to-run spread, but it posts 86 to 94 findings a run
  against Sonnet's 34 to 42, and only 13% to 15% of what it posts is a known bug (Sonnet: 33% to
  38%). The saving per run is real; the reading cost it adds is not in the table.

## Setup

- **Engine:** Wachiman v1.22.0 (`79ce0f0`), `claude-haiku-5-5`, effort `high`, verifier off,
  `budget_usd: 10`. The only change from the Sonnet v1.22.0 caller is the model
  ([`replay/wachi-workflow-haiku.yml`](../replay/wachi-workflow-haiku.yml) against
  [`replay/wachi-workflow-sonnet.yml`](../replay/wachi-workflow-sonnet.yml)); the comment line
  above `model:` is reworded, which has no effect.
- **Credential:** `CLAUDE_CODE_OAUTH_TOKEN` only; `ANTHROPIC_API_KEY` is not passed. Every batch
  call reports `auth: oauth-token`. Costs are API-equivalent estimates, not a bill.
- **Caller on `main`:** installed as `.github/workflows/wachi-bench.yml` (commit `d3bea76`) before
  round 1, and replaced by `replay/wachi-workflow.yml` after round 3 (commit `f199800`, the same
  file as `dfcb6ed`).
- **Pull requests:** the five kaipu-record PRs of the v1.4.0 replay (#463–#467), with the review
  focus file: `BENCH_BRANCH_PREFIX=replay-v1220h`, `BENCH_FOCUS=rename`,
  `KAIPU_CLONE=/tmp/kaipu-mine/repo`; `./bench.sh push`, `open`, `rounds 2 3`,
  `collect ... v1220h`, as in the Sonnet run. The clone was rebuilt from a local checkout of the
  same repository because the earlier one was gone; every SHA in the manifest was present.
- **Deviations from the Sonnet run:**
  - The caller went to `main` by a `git push` over SSH, not through the contents API. The token
    of the `gh` account lacks the `workflow` scope, and the API refuses to write workflow files
    without it. The file on `main` is the committed `replay/wachi-workflow-haiku.yml`.
  - H2 and H3 were launched about 90 seconds after H1, so the three rounds overlapped, as the
    Sonnet rounds did.
- **Infrastructure failures:** none. All 15 workflow runs ended `success`; none was rerun.

## Runs

| Run | Replay PRs (kaipu-record #463 to #467) |
| --- | --- |
| H1 | #122, #123, #124, #125, #126 |
| H2 | #127, #128, #129, #130, #131 |
| H3 | #132, #133, #134, #135, #136 |

Raw reviews and comments: [`raw/`](raw/). Every batch call's `wachiman-cost` line:
[`batch-calls.jsonl`](batch-calls.jsonl) (42 calls, taken from the 15 workflow run logs). Labels
per pull request: [`prs/`](prs/).

## Cost and turns, side by side

Cost per review is the last `<sub>` footer of each posted review; cost per run is the sum of its
five reviews. Findings posted counts every item the reviews posted (inline comments, findings
with no thread, body questions, duplicates included), the Sonnet reports' method.

| Per run (5 reviews each) | Sonnet v1.21.0 baseline (B31, B32, B33) | Sonnet v1.22.0 (S1, S2, S3) | Haiku v1.22.0 (H1, H2, H3) |
| --- | --- | --- | --- |
| Cost per run (API-equivalent) | $5.74, $5.69, $5.88 (mean $5.77) | $4.30, $4.60, $4.80 (mean $4.57) | $2.79, $3.46, $2.95 (mean $3.07) |
| **H/S** (Haiku mean / Sonnet v1.22.0 mean) | | | **0.67** (0.61, 0.76, 0.65 run by run) |
| Cost per review (run / 5) | $1.15, $1.14, $1.18 | $0.86, $0.92, $0.96 | $0.56, $0.69, $0.59 |
| #467 cost per review | $2.14 to $2.28 | $1.59 to $1.90 | $0.82 to $1.15 |
| Batch calls | 14, 14, 14 (42) | 14, 14, 14 (42) | 14, 14, 14 (42) |
| Turns per batch call, mean | 19.6, 18.9, 19.5 (all 19.3) | 18.0, 20.2, 21.4 (all 19.9) | 29.2, 34.6, 31.6 (all 31.8) |
| Turns per batch call, min to max | 11 to 31 | 11 to 32 | 18 to 50 |
| Cost per batch call, mean (max) | $0.41 ($0.73) | $0.33 ($0.71) | $0.22 ($0.59) |
| Duration per batch call, mean | not recorded here | 82 s | 237 s (2.9 times) |
| Workflow wall-clock per review, mean (max) | not recorded here | 2.3 min (3.9) | 5.8 min (9.5) (2.5 times) |
| Terminal reasons of batch calls | `success` 42 | `success` 42 | `success` 42 |
| Reviews left partial | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 (every review: whole pull request) |
| Findings posted (every item) | 110 in all | 34, 42, 36 (112) | 86, 94, 89 (269) |
| Findings posted (table rows only) | 35, 29, 31 (95) | 29, 33, 30 (92) | 58, 60, 55 (173) |
| Known bugs caught (of 27) | 16, 14, 12 (mean 14.0) | 13, 14, 12 (mean 13.0) | 12, 14, 12 (mean 12.7) |
| Cost per known bug caught (mean run / mean bugs) | $0.41 | $0.35 | $0.24 |

Per review cost, Haiku (H1 / H2 / H3): #463 $0.73 / $1.07 / $0.67, #464 $0.54 / $0.38 / $0.37,
#465 $0.22 / $0.39 / $0.36, #466 $0.48 / $0.47 / $0.53, #467 $0.82 / $1.15 / $1.02.

Wall-clock is the workflow run's start to last update from the GitHub API, in minutes, per review
(#463 / #464 / #465 / #466 / #467, three runs each): Sonnet 3.0, 3.6, 3.9 / 1.4, 1.9, 1.8 / 1.8,
1.6, 1.8 / 2.2, 1.7, 1.6 / 2.3, 2.8, 2.6; Haiku 6.4, 8.7, 5.7 / 5.4, 5.1, 4.5 / 4.4, 4.0, 4.5 /
4.2, 4.5, 4.5 / 7.7, 9.5, 7.4. It includes runner start-up and the three rounds overlapped, so it
is a rough figure. The pre-run expectation of "about 4 times slower, 30 minutes for #467" did not
hold: Haiku's batch calls take 2.9 times as long, and the longest review took 9.5 minutes.

### Why the cost ratio is 0.67 and not lower

Haiku's tokens are cheaper, but it uses more of them. Summed over the 42 batch calls of each set:

| 42 batch calls | Sonnet v1.22.0 | Haiku v1.22.0 | Haiku / Sonnet |
| --- | --- | --- | --- |
| Cache read tokens | 21.66 M | 54.01 M | 2.5 |
| Cache write tokens | 2.83 M | 6.62 M | 2.3 |
| Output tokens | 0.44 M | 2.30 M | 5.2 |
| Turns per batch call | 19.9 | 31.8 | 1.6 |
| Cost (API-equivalent) | $13.69 | $9.20 | 0.67 |

Each Haiku call takes 1.6 times the turns, rereads a longer context each turn, and writes five
times the output (it posts 2.4 times as many findings, with longer text). Its price per token is lower,
but the volume is higher, and the net is a third off the bill and no more.

## Known bugs per pull request

Labelled against the same known-bug list as the Sonnet reports, one file per pull request in
[`prs/`](prs/). A partial (the right place, not the right mechanism) is not counted.

| Kaipu PR (known bugs) | S1 | S2 | S3 | H1 | H2 | H3 |
| --- | --- | --- | --- | --- | --- | --- |
| [#463](prs/pr-463.md) (6) | 2 | 3 | 3 | 4 | 4 | 3 |
| [#464](prs/pr-464.md) (4) | 3 | 2 | 2 | 1 | 3 | 3 |
| [#465](prs/pr-465.md) (3) | 3 | 1 | 1 | 2 | 2 | 1 |
| [#466](prs/pr-466.md) (4) | 2 | 4 | 3 | 2 | 3 | 2 |
| [#467](prs/pr-467.md) (10) | 3 | 4 | 3 | 3 | 2 | 3 |
| **Total (27)** | **13** | **14** | **12** | **12** | **14** | **12** |

H2's #464 count includes a borderline E1 (a body question asking whether leaving the Library
retires cards the grid never showed, with no stated defect); a strict reading gives H2 13 and the
Haiku mean 12.3. Caught in part (not counted): #467 E6 in all three Haiku runs (the Library drop
test passes either way: the reviews say the test does not check the drop and name the missing drop
guard, but none gives the empty-path stub as the reason; a judgement call, and a more generous
reading would add one per run), and none elsewhere; Sonnet had 2, 2 and 1. The 27 include #464's E4,
which is not present at that pull request's head, so 26 is the real ceiling for both models.

### Bug by bug against Sonnet v1.22.0

Distinct known bugs caught in at least one of three runs: **Haiku 17 of 27, Sonnet 19 of 27**. 16 are caught by both.

| Bug | Haiku (H1, H2, H3) | Sonnet (S1, S2, S3) |
| --- | --- | --- |
| Haiku caught, Sonnet did not in any run: #463 E2 (stale "waits on the queue" comment) | yes, yes, no | partial, partial, no |
| Sonnet caught, Haiku did not in any run: #463 E5 (random gap UUIDs change the fingerprint) | no, no, no | no, yes, no |
| Sonnet caught, Haiku did not in any run: #466 E4 (window padding clips the card shadow) | no, no, no | no, yes, no |
| Sonnet caught, Haiku did not in any run: #467 E8 (badge in-progress count untested) | no, no, no | yes, yes, yes |

Neither model caught #464 E4 (absent at head) and #467 E1 to E5; #467 E6 is partial for both.
Where Sonnet is more reliable: #467 E8 (3 of 3 against 0 of 3), #466 E2 (the missing sender check:
3 of 3 against 1 of 3) and #464 E2 (3 of 3 against 2 of 3). Where Haiku is: #463 E4 (3 of 3
against 1 of 3), #463 E1 (2 against 1) and #466 E1 (3 against 2). Bugs caught in all three runs:
Haiku 7 (#463 E3, E4; #464 E3; #466 E1, E3; #467 E7, E9), Sonnet 8 (#463 E3; #464 E2, E3; #466
E2, E3; #467 E7, E8, E9). The two models trade a handful of marginal bugs in both directions and
the totals are indistinguishable at three runs each.

## Noise

Every posted item was put in one category. Known is an item that finds a bug of the key; V is a
claim about behaviour, performance or design that the key does not list, and that looks true at
the head; D is a stale comment or doc, a test that overclaims or a cleanup remark (mostly true,
low value); Q is a body question or an inline question with no claim to verify; U repeats an
item already posted in the same review. Invalid is a claim that is wrong at the head.

| Run | Posted | Known | V: valid, not in the key | D: docs, tests, cleanup | Q: open questions | U: duplicates | Invalid |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H1 | 86 | 12 | 20 | 23 | 18 | 13 | 0 |
| H2 | 94 | 14 | 16 | 26 | 19 | 19 | 0 |
| H3 | 89 | 12 | 11 | 25 | 21 | 20 | 0 |
| Sonnet S1, S2, S3 (for scale) | 34, 42, 36 | 13, 14, 12 | not split | not split | not split | not tallied | 0, 1, 2 |

- **Outside the key:** 74, 80 and 77 items a run (Sonnet: 21, 28 and 24). Of what Haiku posts, 13%
  to 15% is a known bug; Sonnet's share is 33% to 38%.
- **Duplicates:** 13, 19 and 20 a run, 15% to 22% of what it posts. The usual pattern is one
  finding posted inline and again as one or two body questions on the same code, or the same
  unverified platform assumption (the hidden window staying excluded from the running capture,
  mediabunny repeating the last frame) asked three or four ways. The Sonnet files list few
  (#463 has 2, 1 and 0 for its three runs). The duplicate counts here follow a stricter rule than
  the Sonnet files (any repeat of the same claim, inline or question), so the gap is partly method;
  the per-PR files list each one.
- **Invalid:** none found. The claims that could be checked were: the hub page named in a comment
  does not exist, `--bg-hover` is not defined anywhere, the Chat copy still lists Email
  (`en.json:828`), `.m4v` and `.webm` are importable, `DESTINATION_COPY` has one importer, there
  is no estimates module in `features/prepare`, the 1000-gap cap, the `.screen` overflow and the
  card `aria-label`. All matched what Haiku said. About ten claims (V and D together) were checked this
  way; the rest are marked "plausible, not checked" in the per-PR files, so "0 invalid" means none
  found, not none present.
- **Malformed output:** none. No raw JSON in any review body and no literal `\n` in any comment.
  One engine note, "A citation did not resolve in the head", appears in 3 of the 15 reviews (#122
  twice, #123 twice, #128 once) and in none of the Sonnet files; it is in the "What the change
  connects to" section, not in a finding.
- **Partial reviews:** 0 of 15.

## Verdict against the break-even rule

- **H/S = 0.67.** The per-run ratios, against Sonnet's mean, are 0.61, 0.76 and 0.65. That is not well below 0.6, and one
  run is above 0.7. A Haiku screen would save about a third of the review spend, and a person
  would read 2.4 times as many items to find the same number of known bugs. In my judgement that
  does not clear the bar.
- **Cost per known bug found is lower** ($0.24 against $0.35), because Haiku finds as many bugs for
  less. That is the best argument for it, but it counts only the bugs of the key, and the key is
  26 bugs on five pull requests.
- **Known bugs: no detectable difference.** Haiku's 12, 14 and 12 sit inside Sonnet's 12 to 14.
- **Turns per batch call: changed.** All three Haiku runs (29.2 to 34.6) are above Sonnet's
  highest (21.4).
- **Cost: changed.** All three Haiku runs ($2.79 to $3.46) are below Sonnet's cheapest ($4.30).

Reading it as a screening model: it would catch what Sonnet catches on this set, about as often, but
a change screened on Haiku cannot be judged by findings counts, because the noise (D, Q and U
items) moves with the model, not with the change. The three cheapest ways to improve the ratio were
not tried here: a lower `budget_usd`, a lower effort, or a prompt that asks for fewer, shorter
findings.

## Limits

- Three runs per set. Haiku's own spread is $2.79 to $3.46 (24%); Sonnet's is $4.30 to $4.80.
- **Scoring is not blind.** One reader (Claude Sonnet 5.5) labelled all 15 reviews knowing the
  key, the Sonnet labels and the cost figures. The borderline calls are listed above and in the
  per-PR files. A second reader could move a few items between K, V and D.
- The V and D split is a judgement; Q and U follow rules but U is stricter than the Sonnet files.
- Cost is an API-equivalent estimate on the subscription token, with the 5-minute cache write
  price v1.22.0 forces. It is not a bill, and it is not what a Haiku API key would pay.
- Only about ten claims (V and D findings together) were checked against the head code.
- The Sonnet v1.22.0 run was on 2026-11-26 and this one on 2026-12-02; nothing else about the
  model service was controlled. The three rounds overlapped.
- One engine version (v1.22.0), one set (five pull requests, 27 known bugs, one of them absent).
