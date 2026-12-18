# Martian run 2026-12-18: Wachiman v2.0.0-beta.4 on Sonnet 5.5, effort high

- **Answer:** v2.0.0-beta.4 finds fewer of Martian's known bugs than v1.22.0 (recall 60.1% against
  69.9%) and posts fewer wrong comments (146 against 196, precision 41.6% against 38.2%). It finds
  the same number of High and Critical bugs (54 of 66). F2 Core, the score Martian ranks by, fell
  from 59.6 to 56.4. The reviews cost about twice as much: $31.78 against $16.54 for the 50. One run
  each, so the size of the change is uncertain. The drop comes from four of the seven repository
  groups (Cal.com, Discourse, Grafana, Sentry); Keycloak found one more, the two small groups the
  same (see "Where recall fell").
- **Engine:** Wachiman v2.0.0-beta.4 (`9b9efcad`), pinned with `WACHIMAN_DIR` (a
  `git archive v2.0.0-beta.4` export with `bun install --frozen-lockfile`), `claude-sonnet-5-5`,
  effort `high`, `WACHIMAN_BUDGET_USD=10`, two queues, `wachiman local` on the owner's Claude
  subscription (`ANTHROPIC_API_KEY` unset). Everything else is the release's default, so this is
  the product as a user gets it: the verifier on (Sonnet 5.5 at medium effort), risk escalation,
  and the context graph.
- **Command:** `JUDGE_PORT=8897 REVIEW_PROFILE=personal WACHIMAN_DIR=/tmp/wachiman-2.0.0-beta.4 QUEUES=2 ./scripts/run-weekly.sh 2026-12-18-v2.0.0-beta.4-sonnet-5-5-high claude-sonnet-5-5 high`,
  first with `JUDGE=0` (reviews only, to price the judge), then again to judge.
- **Time:** reviews 13:42 to 14:52 (70 minutes, 50 of 50 on the first attempt), judging 14:53 to
  15:35 (42 minutes). About 1 h 53 min in all.
- **Data:** [metrics.json](metrics.json), [data/](data/), [run.log](run.log).

## Against v1.22.0, same model and effort

| Measure | v1.9.0 Sonnet high (11-11, r2, r3) | v1.22.0 (2026-11-26) | v2.0.0-beta.4 |
| --- | --- | --- | --- |
| Recall | 70.5%, 67.6%, 71.1% | 69.9% | **60.1%** |
| Precision | 39.1%, 35.8%, 36.2% | 38.2% | **41.6%** |
| F1 (All profile) | 50.3%, 46.8%, 48.0% | 49.4% | 49.2% |
| F2 (Core profile) | 60.4%, 55.9%, 59.2% | 59.6% | **56.4%** |
| High/Critical goldens found (of 66) | 52, 52, 54 | 54 | 54 |
| Goldens found (of 173) | 122, 117, 123 | 121 | 104 |
| False positives | 190, 210, 217 | 196 | 146 |
| Findings posted | | 306 | 263 |
| Reviews total | $17.94, $17.07, $16.95 | $16.54 | **$31.78** |
| $/PR median | $0.30, $0.29, $0.27 | $0.24 | $0.57 |
| $/PR p90 | $0.57, $0.55, $0.54 | $0.44 | $1.08 |
| $/golden found | $0.15, $0.15, $0.14 | $0.14 | $0.31 |
| $/High+Critical found | | $0.31 | $0.59 |
| Partial reviews | 1, 0, 1 | 2 | 0 |
| Verifier | off | off | on (by default) |

Costs are API-list-price estimates from the CLI, not a bill. Recall is below all four earlier
Sonnet high runs, by 7.5 to 11 points; precision is above all four. F2 Core is inside the v1.9.0
spread (55.9 to 60.4) but at its low end, 3.2 points under v1.22.0.

## By severity

Goldens found per severity, from `data/evaluations/wachiman.json` of each run. Martian counts a
posted finding whatever severity Wachiman gave it; the severity here is the golden's.

| Golden severity | Goldens | Found, v1.22.0 | Found, v2.0.0-beta.4 | Change |
| --- | --- | --- | --- | --- |
| Critical | 12 | 9 | 9 | 0 |
| High | 54 | 45 | 45 | 0 |
| Medium | 61 | 43 | 33 | -10 |
| Low | 46 | 24 | 17 | -7 |
| All | 173 | 121 | 104 | -17 |

All of the recall loss is in Medium and Low goldens. Critical and High are level, and in the same
run v2 posted 50 fewer false positives (146 against 196). F2 Core weighs recall four times as much
as precision, so it falls; F1, which weighs them equally, is level (49.2 against 49.4).

The two runs did not find the same High and Critical goldens. Each missed 12; 8 are missed by both
(among them a Critical unescaped `request.referer` written into JavaScript, discourse-graphite PR
4, and a Critical recursive call, keycloak PR 32918). Each version found 4 that the other missed.
Of the 4 that v2 missed and v1.22.0 found:

- `calcom/cal.com` PR 14943: the review posted the stale `retryCount + 1` read as a `consider`
  cleanup, and the verifier refuted it ("the only real double-run risk is overlapping cron runs,
  which is speculative") and dropped it. That is the golden.
- `grafana/grafana` PR 76186: risk escalation rated the change low ("This is a refactor"), it ran
  the `light` tier and posted no finding. The run missed both High goldens on that pull request.
- `grafana/grafana` PR 97529: the review found a different race on the same index cache, not the
  concurrent `BuildIndex` the golden names; the judge did not match it.
- `discourse-graphite` PR 10: eleven findings, none on the SQL query the golden names.

Four cases are a signal, not a measurement.

## Where recall fell

Goldens found (true positives) and false positives per repository group, v1.22.0 against
v2.0.0-beta.4:

| Group | Goldens | Found, v1.22.0 | Found, v2.0.0-beta.4 | False positives, v1.22.0 | False positives, v2.0.0-beta.4 |
| --- | --- | --- | --- | --- | --- |
| cal.com | 41 | 32 | 28 | 47 | 35 |
| discourse-graphite | 41 | 30 | 23 | 41 | 31 |
| grafana | 25 | 18 | 14 | 28 | 21 |
| keycloak | 28 | 15 | 16 | 23 | 21 |
| keycloak-greptile | 2 | 2 | 2 | 3 | 1 |
| sentry | 19 | 13 | 10 | 30 | 19 |
| sentry-greptile | 17 | 11 | 11 | 24 | 18 |

The loss is spread over Cal.com, Discourse, Grafana and Sentry, not one repository, and wrong
comments fell in every group. v2 posts fewer comments (263 against 306) and keeps fewer of the
smaller ones that happened to match a golden; it holds the serious ones (High/Critical level).
Why it posts fewer is not established by this run. Candidates, untested: the v2 review prompts and
tiers (133 of the 263 findings are `Nit`, 129 `Important`, 1 `Pre-existing`), and the verifier,
which dropped 11 findings and marked 11 inconclusive (kept, at low confidence). A run with `--no-verify` would separate the verifier
from the rest.

## What v2 does differently, and what it cost

- **Risk escalation:** v2 sorts each pull request by its danger signals. 31 of the 50 ran the
  `exhaustive` tier, 4 `standard`, 15 `light`. The exhaustive tier runs more calls (210 calls for
  the 50 reviews), which is most of the cost rise: 46 of the 50 reviews cost more than in v1.22.0.
- **Verifier:** on by default since v2.0.0. It checked 47 reviews (3 had nothing to check), kept
  240 findings, dropped 11, left 11 inconclusive (kept, confidence lowered to low) and moved 1 by
  one severity. It cost $3.27 of the $31.78.
- **Lead squad:** one review (`keycloak/36880`) lost its lead squad because the lead call ran out
  of turns, and two other reviews each lost one specialist call the same way. No review was
  partial by Wachiman's own coverage measure (v1.22.0 had 2).
- **Context graph:** on by default. The machine had `typescript-language-server` 4.3.3 (managed by
  `wachiman lsp install`) and `gopls` v0.24.0 on the `PATH`, so the graph could use them on the
  TypeScript (Cal.com) and Go (Grafana) pull requests. The result JSON does not record whether it
  did, per review.

## Judge cost

The judge is unchanged: Martian's dedup and judge steps, Claude Opus 4.5, through
[`judge_shim.py`](../../scripts/judge_shim.py), which since the v1.22.0 run passes
`--strict-mcp-config` with an empty MCP config on every call.

- **Before judging**, three real judge calls (Martian's own `LLMJudge.match_comment` on three
  golden and finding pairs) cost $0.054 together, about 3,400 prompt tokens each, against about
  69,000 in the v1.22.0 run. That projected $21.37 for the run (1,123 golden-finding pairs plus
  about 55 dedup calls).
- **The run:** 1,168 judge calls, $23.52, zero judge errors. With the three trial calls, $23.57.
  v1.22.0's judging cost $107.96 for 1,296 calls; the v1.9.0 runs, $30.42 to $31.37.

So this run's judge calls are back in the v1.9.0 condition, without the 65,000 tokens of connector
tool definitions that the v1.22.0 judge calls carried.

## The machine

The reviews and the judging ran on a desktop, read from it on 2026-12-18:

- `lscpu`: 12th Gen Intel Core i5-12600K (10 cores, 16 threads)
- `free -b`: 33,412,050,944 bytes of memory (31 GiB)
- `nvidia-smi --query-gpu=name --format=csv`: NVIDIA GeForce RTX 3060 Ti
- `/etc/os-release`: Fedora Linux 45 (Workstation Edition), kernel 7.3.9

Every model call, reviews and judge, runs on Anthropic's servers, so the hardware should not change
a score; it changes how long the local steps (snapshots, git, the language servers) take. The
installed language servers are a different matter: they can change what the context graph gives
the reviewer, so they are listed above.

The v1.22.0 run ran on a MacBook with an Apple M5 (Mac17,2, 24 GB).

## Changes to the procedure

- **Linux:** [`run-weekly.sh`](../../scripts/run-weekly.sh) now runs on Linux as well as macOS. On
  Linux the snapshots go to `/dev/shm/martianram` (`/dev/shm` is already RAM-backed) instead of an
  `hdiutil` RAM disk, and the run used `systemd-inhibit` in place of `caffeinate`.
- **v2 settings:** v2.0.0 reads `WACHIMAN_MODEL`, `WACHIMAN_EFFORT` and `WACHIMAN_BUDGET_USD`
  instead of the `AGENT_REVIEW_*` names. The script now sets both, so either major version gets the
  same run.
- **Profile:** `REVIEW_PROFILE` picks the `wachiman local --profile` value (default
  `isolated:personal`, as before). On this machine `personal` is registered as an external profile
  (the owner's own Claude configuration), and v2 refuses `isolated:personal` there. The managed
  profile `~/.wachiman/claude-personal` could not stand in either: Claude Code had synced claude.ai
  skills into it, and v2 refuses an isolated profile that holds more than a sign-in. So the reviews
  ran on `--profile personal`. v2 passes `--restricted` and `--strict-mcp-config` on every call,
  which keep that profile's skills, hooks and MCP servers out of the review; the judge still ran in
  `~/.wachiman/claude-personal`, as before.
- **Judge gate:** `JUDGE=0` stops after the reviews and the bench copy, so a few judge calls can be
  priced before the full judging. Running again with the same label keeps the finished reviews.
- **New machine bootstrap:** [`bootstrap-repos.sh`](../../scripts/bootstrap-repos.sh) fills
  `repos/` from [worklist.tsv](../../worklist.tsv). For the 25 flattened rows it rebuilds the
  single commit (the head's tree on the merge base) with a fixed author and date; the hash differs
  from the worklist's, the parent and tree are checked to be the same, so the reviewed diff is the
  same.
- **Martian's bench pinned:** `martian-upstream` was checked out at `ad16713` (2026-11-12), the
  last upstream commit before the v1.22.0 run. Upstream has since dropped `temperature=0.0` from
  the judge calls (the shim never forwarded it) and added other tools' reviews; the golden comments
  are identical at both commits.

## Limits

- One run against one (v1.22.0) and three (v1.9.0). Run-to-run variance on this bench is 1 to 3
  High/Critical goldens and several points of recall; a 10-point recall drop is larger than the
  v1.9.0 spread, but a second run would confirm it.
- Several things changed together between v1.22.0 and this run: the engine (with its verifier and
  escalation defaults), the machine, and the profile. The model calls do not run on the machine,
  and v2's flags keep the profile's customisations out of the review, so the engine is the likely
  cause; that is not isolated by an experiment.
- Same judge model, prompts and Martian bench as every row in [history.md](../../history.md).
  Not comparable with Martian's stored numbers; see [reference/](../../reference/README.md).
