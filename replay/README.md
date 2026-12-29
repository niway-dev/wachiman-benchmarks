# Replay repositories

`bench.sh` builds, runs and collects the code-review benchmark: it replays real
[niway-dev/kaipu-record](https://github.com/niway-dev/kaipu-record) pull requests in throwaway
public repositories, one per reviewer (`niway-dev/kaipu-bench-<reviewer>[-vN]`), so that no
reviewer reads another's comments.

## Usage in one minute

```sh
cd replay
export BENCH_FOCUS=rename                          # wachi: review with the focus file (see below)
./bench.sh create wachi kaipu-bench-wachi-v3      # repo + main + replay branches; setup PR is #1
# owner: install the apps, add the ANTHROPIC_API_KEY secret (the links are printed)
./bench.sh open kaipu-bench-wachi-v3               # replay PRs (#2...) and the review trigger
./bench.sh rounds kaipu-bench-wachi-v3 2 3         # wachi only: extra rounds on the same commits
./bench.sh collect kaipu-bench-wachi-v3 out/ v3    # bot reviews and comments -> out/v3-pr-<n>-*.md
```

Add `--dry-run` to any command to print every `gh` and `git` command without running it.
Prerequisites: `gh` logged in as `csdev19` (checked, never switched), the SSH alias
`github-csdev`, and a kaipu-record clone that contains every SHA of the manifest
(`KAIPU_CLONE`, default `/tmp/kaipu-mine/repo`). Bash 3.2 compatible.

## Subcommands

| Command | What it does |
| --- | --- |
| `create <wachi\|pullfrog\|coderabbit> <repo-name> [manifest]` | Creates the public repository. `main` is one fresh commit: the README plus the reviewer's files. Pushes `replay/pr-<n>/{base,head}` at the manifest SHAs and checks them on the remote. Then registers and disables the replayed workflows (below) and prints the owner's setup links. |
| `push <repo-name> [manifest]` | Pushes the replay branches to a repository that already exists, with the same checks as `create`. Use it with `BENCH_BRANCH_PREFIX` to add a second set of runs next to the first. |
| `open <repo-name> [manifest]` | Opens one `[replay] <title>` PR per manifest row, head into base, labelled `replay`, body = preamble + the original description. Skips a pair that already has an open PR. Then triggers the reviewer on the PRs it created. |
| `rounds <repo-name> <k...>` | Wachi repositories only. Pushes `replay/pr-<n>/head-r<k>` at the same head SHA and opens one `[replay r<k>]` PR per row and round, because the engine does not review a head it already marked. |
| `collect <repo-name> <out-dir> [label]` | Saves, per replay PR whose base branch starts with `BENCH_BRANCH_PREFIX`, the bot reviews, the bot inline comments and (CodeRabbit) the bot issue comments to `<out-dir>/<label>-pr-<num>-{reviews,comments,issue-comments}.md`. For Pullfrog it also writes each run's cost row to `<out-dir>/<label>-costs.txt`. `label` defaults to the repository name without `kaipu-bench-`. |

The reviewer comes from the repository name (`kaipu-bench-wachi-v2` is Wachi). Triggers on `open`
and `rounds`:

| Reviewer | `main` carries | Trigger |
| --- | --- | --- |
| wachi | `wachi-workflow.yml` as `.github/workflows/wachi-bench.yml` | comment `/wachi review` |
| pullfrog | kaipu-record's `pullfrog.yml`, unchanged | none; Pullfrog runs when the PR opens |
| coderabbit | nothing | comment `@coderabbitai review` |

CodeRabbit needs the comment because it reads `.coderabbit.yaml` from the PR's head commit, and
kaipu-record's own file there limits automatic review to the production and master branches, so
the automatic review always skips. A config on `main` cannot change that.

Branch names start with `BENCH_BRANCH_PREFIX` (default `replay`), so `replay/pr-<n>/base` above
is `<prefix>/pr-<n>/base`. Pass the same prefix to `push`, `open` and `rounds` of one set of runs.

## Review focus file

Wachiman reads a repository's review focus (its rules for the reviewer) from the pull request's
base commit, at `.github/wachiman.md` (`.github/claude-review.md` is still read too). Since v1.14.0 it
no longer reads `.github/agent-review.md`, the name kaipu-record used until
[kaipu-record#728](https://github.com/niway-dev/kaipu-record/pull/728). Every manifest base has
the file under that old name, so a Wachiman review of a replay sees the repository's rules only
if the base also has `.github/wachiman.md`. Runs W7–W9 (v1.20.1) were reviewed without them.

For a Wachi repository, `create`, `push`, `open` and `rounds` decide this from `BENCH_FOCUS` (pass the
same value, and the same `BENCH_BRANCH_PREFIX`, to all of them):

| `BENCH_FOCUS` | What the base branch gets |
| --- | --- |
| `check` (default) | Nothing; the command stops if a base has the file only under a name Wachiman ignores |
| `rename` | One commit on top of the manifest base that copies the file to `.github/wachiman.md`, unchanged. Its author, committer and date are fixed, so every machine computes the same SHA. The PR bodies of `open` and `rounds` name it, and both stop if the remote base branch is not at that commit |
| `as-is` | The manifest base unchanged: the review runs without the repository's rules. Say so in the report |

The extra commit does not change what is reviewed: GitHub diffs a pull request from the merge base
to the head, and the merge base is still the manifest base.

## Review budget

Every Wachi run of the current engine gets `budget_usd: 10`, set in `wachi-workflow.yml`. The $3
default is not enough for kaipu-record #467 (47 files, 6 batches, about $3 to read in full): from v1.20.1 on, batches
run four at once, each reserves its $0.75 cap, and the last ones end on `budget` with files
unread. W7–W12 lost 2 and 3 reviews of #467 that way; at $10 (W13–W15) none was partial, at
the same cost ([budget report](../2026-11-25-v1.21.0-budget-replay/README.md)).

- **Before labelling a set,** check that every review body says the whole pull request was
  reviewed. A partial review is compared with a full one only if the report says so.
- **A repository that already exists** keeps the workflow its `main` got when it was created.
  Put the current `wachi-workflow.yml` on `main` (the contents API is enough) before round 1.
- **An older engine** keeps the $3 default when the point is to reproduce an earlier set, as
  W16–W18 did for v1.4.0. Say so in the report.

## Why `create` registers and disables workflows

The replayed commits carry kaipu-record's workflows. Two of them (`agent-review.yml`, Wachi
v1.2.0, and `pr-checks.yml`) would run as soon as the reviewer's API key secret exists, and the
first would post another reviewer's comments. GitHub lists a workflow only after an event has used
it, so `create` opens one draft setup PR, polls `gh workflow list --all` for up to about 90
seconds, runs `gh workflow disable` on both and closes the PR. If they never appear, the script
warns and continues; disable them by hand under Actions before adding a secret.

The setup PR takes number 1, so the benchmark PRs of a repository start at #2.

## Files

- [`reproduce-the-evidence.md`](reproduce-the-evidence.md): the from-zero guide to rebuild the
  token, budget and Sonnet evidence, with one table of every measured set.
- `bench.sh`: the script.
- `manifest-2026-10-31.tsv`: tab-separated kaipu PR number, base SHA, head SHA, original title.
  Pass another manifest as the last argument of `create` and `open` (or set `BENCH_MANIFEST`,
  which `rounds` uses). `#` lines and blank lines are ignored.
- `repo-README.md`: the readme `create` puts in each repository, under a one-line header naming
  the repository, the reviewer and the manifest.
- `wachi-workflow.yml`: the on-demand Wachi workflow. A `pull_request` event would use the
  workflow at the replayed commit, not this one, hence `/wachi review`. The pin in it names the
  engine version under test.
- `wachi-workflow-budget-10.yml` and `wachi-workflow-v1.4.0.yml`: the variants that ran W13–W15
  (`budget_usd: 10`) and W16–W18 (v1.4.0, API key only). The first is kept because its report
  links it; `wachi-workflow.yml` now has the same inputs. `bench.sh` never installs them: they were
  put on the repository's `main` through the contents API for those runs, then `main` went back to
  `wachi-workflow.yml`.
- `wachi-workflow-v1.5.0.yml`, `wachi-workflow-v1.9.0.yml`, `wachi-workflow-v1.15.0.yml`,
  `wachi-workflow-v1.15.0-api-key.yml` and `manifest-2026-11-26-bisect.tsv`: the release bisect
  (W19–W30): each release pinned by SHA with
  W4–W6's inputs plus `budget_usd: 10` (and `verify: false` for v1.15.0), on kaipu-record #465 and
  #467 only. v1.5.0, v1.9.0 and the `-api-key` file pass only `ANTHROPIC_API_KEY`;
  `wachi-workflow-v1.15.0.yml` only `CLAUDE_CODE_OAUTH_TOKEN`. Put on `main` the same way.
- `wachi-workflow-sonnet.yml`: `wachi-workflow.yml` with `claude-sonnet-5-5` and only
  `CLAUDE_CODE_OAUTH_TOKEN` passed: the release baseline (W31–W33,
  [report](../2026-11-26-v1.21.0-sonnet-baseline/README.md)). For the next release, change only its
  pin. Put on `main` the same way, then `main` went back to `wachi-workflow.yml`.
- `wachi-workflow-haiku.yml`: `wachi-workflow-sonnet.yml` with `claude-haiku-5-5`, nothing else
  changed (v1.22.0 on Haiku, [report](../2026-12-02-v1.22.0-haiku/README.md)). It went to `main` with
  a `git push` over SSH, because the `gh` token lacked the `workflow` scope the contents API needs
  for workflow files; `main` then went back to `wachi-workflow.yml`.
- `credential-probe.yml`: runs one plain Claude Code call (no Wachiman) per credential and run, by
  hand from the Actions tab ([credential probe](../2026-11-26-credential-probe/README.md)). Put on
  `main` the same way. The run's summary page opens with the comparison: mean turns per
  credential and whether the ranges overlap, cost per turn and prompt-cache lifetime. Then one row
  per credential, the calls that hit a limit or left no summary, and every call, collapsed. The
  `probe-summary` artifact holds every field of every call in one JSON file.

## Details worth knowing

- `pullfrog.yml` is read from `origin/main` of the clone (`KAIPU_PULLFROG_REF`), not from the
  working tree, which may predate it. The commit message of the repository's `main` records the
  kaipu-record SHA it came from.
- Use a bare clone as `KAIPU_CLONE` (`git clone --bare <kaipu-record checkout> /tmp/kaipu-mine/repo`).
  A working checkout runs its own `pre-push` hooks on the replay push, and they check that checkout's
  files, not the replay; a bare clone has none installed.
- The Wachi workflow passes `CLAUDE_CODE_OAUTH_TOKEN` (a token from `claude setup-token`, which runs
  the review on a Claude subscription) as well as `ANTHROPIC_API_KEY`. Either secret is enough; with
  both, the engine uses the token, and every cost it reports is an API-equivalent estimate.
  **Compare releases on one credential:** a batch call on the token makes about 9 turns where the
  same call on a key makes about 15 ([release bisect](../2026-11-26-release-bisect/README.md)).
  Name the credential in every report.
- `open` and `rounds` trigger only the PRs they create. To re-trigger a skipped one, comment by hand.
- `--dry-run` still reads the manifest and checks the local clone; it never calls `gh`, pushes or
  creates files outside what it prints. With `BENCH_FOCUS=rename` it still builds the focus commit
  in the clone (git objects only), to print its SHA.
- The cost row of a Pullfrog run is the first non-separator line after the `Cost ($)` header in
  `gh run view <id> --log`; a run without one gets a placeholder line. Actions logs expire, so
  collect soon after the runs.
