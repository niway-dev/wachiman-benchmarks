# rerun

One command per experiment, pinned to an engine tag, with the same output every time. The design and its acceptance
criteria are in [DESIGN.md](DESIGN.md).

```
bun rerun/run.ts <suite> --tier N --version vX.Y.Z [--dry-run] [--cap-usd N] [--rescore] [--wachiman <path>]
  [--prs N | --pr-list a,b] [--fixtures <dir>] [--seed N] [--only demo-shop|martian] [--demo-shop <path>]
```

Suites today: `ranker` ([what each tier measures](ranker/README.md)).

## Tiers

Tiers are split by cost and never chain on their own.

| Tier | Reads | Cost |
| --- | --- | --- |
| 1 | Frozen labelled data committed under `<suite>/data/` | $0, no network when the engine is already installed |
| 2 | Our own production reviews | a few dollars, needs `--cap-usd` |
| 3 | Full reviews through other projects' runners | $10 or more, needs `--cap-usd` |

Martian is [retired](../README.md#which-benchmark-to-use): run tier 3 with `--only demo-shop`.

A tier that is not built yet prints "not built yet" and exits 2.

## Flags

| Flag | Meaning |
| --- | --- |
| `--tier N` | 1, 2 or 3. Required. |
| `--version vX.Y.Z` | The engine tag to measure. Required. |
| `--dry-run` | Print the planned calls and the estimated cost; make no call and write nothing. The engine is never extracted or installed: the plan reads the tag from git only. With `--rescore` the figure is an estimate (an upper bound) because the Jev cache cannot be checked without the engine. |
| `--cap-usd N` | Spend limit in dollars. Work that may spend money refuses to start without it. |
| `--rescore` | Tier 1 of `ranker`: re-score with Jev when the tag's prompt or model changed. Needs `TYPESAFE_API_KEY`, `--cap-usd` and `--states <file>`. |
| `--wachiman <path>` | Local clone of `niway-dev/wachiman`. Else `WACHIMAN_REPO`, else the `wachiman` folder next to this repository's checkout. |
| `--states <file>` | A local JSON file of findings with their text, for `--rescore`. Never commit it. |
| `--prs N`, `--pr-list a,b` | Tier 2 of `ranker`: the latest N pull requests with a Wachiman review (default 20), or exactly these. |
| `--fixtures <dir>` | Tier 2 of `ranker`: read `<dir>/pr-<n>/` instead of GitHub. |
| `--seed N` | Tier 2 of `ranker`: seed of the sample Sonnet re-labels (default 1). |
| `--only demo-shop\|martian` | Tier 3 of `ranker`: run one source instead of both. |
| `--demo-shop <path>` | Tier 3 of `ranker`: the demo shop checkout. Else the `wachiman-demo-shop` folder next to this repository's checkout. |
| `--out <dir>` | Replaces `rerun/<suite>` as the root of `runs/` and `history.md`. For tests. |

## The engine at a tag

The tag is read from the local clone with `git archive` into `~/.cache/wachiman-rerun/engine/<tag>/` (or
`$WACHIMAN_RERUN_CACHE/engine/<tag>/`), installed once, and its own code is imported from there. A marker file
holds the commit; the extract is redone if the tag moves. The archive is taken by the verified commit, and the install
is `bun install --frozen-lockfile` when the tag ships a `bun.lock`. A tag without one (v1.25.0 has none; its
`package.json` pins exact versions) installs from `package.json` and says so on stderr. A tag before `src/ranker/` exists stops with exit 1.
Run `git fetch --tags` in the clone when a tag is missing.

## Output

A run writes, under `rerun/<suite>/`:

- `runs/<YYYY-MM-DD>-<tag>-t<N>/report.md` and `results.json` (suite, tier, tag, commit, date, the sha256 of every
  input file, and the figures). A rerun on the same day, tag and tier overwrites the directory.
- One row at the top of `history.md`, replacing the row of the same day, tag and tier.
- A summary of at most 20 lines on stdout. It holds no timestamp, so two runs on the same inputs print the same
  text. The path of the run directory goes to stderr.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Done. |
| 1 | The run could not be done: the tag or clone is missing, the tag has no ranker, the scores are stale, a re-score stopped. |
| 2 | Bad arguments, a tier not built yet, or paid work without `--cap-usd`. |

## Data rules

Committed data holds ids, labels and scores for any repository other than `niway-dev/wachiman`, never finding text
or code (`data.test.ts` scans for it). Rows of `niway-dev/wachiman` may also carry a path and a line. Tier 2 reads only
`niway-dev/wachiman`: every row of `labels.jsonl` must name it, and the fixtures may link to no other repository. Anything with
text stays outside the repository.

## Adding a suite

1. Create `rerun/<suite>/t<N>.ts` for each tier, exporting `plan(ctx, engine)` and `run(ctx, engine)` as in
   `lib/types.ts` (`TierModule`). `ctx` is a `TierContext`; `engine` for `plan` is a function returning
   `Promise<Engine>`, while `run` gets the `Engine` itself. `plan` returns a `Plan` (calls, estimated cost, whether it
   is paid, a note) and must not call `engine()` under `--dry-run`: read a file of the tag with `ctx.engineFile(path)`
   instead. `run` returns the inputs, figures,
   report, summary (20 lines at most) and a one-line headline.
2. Register the tier in `suites.ts`.
3. Import the engine's code from `engine.dir`; never copy a rule. `no-copy.test.ts` fails on a re-definition.
4. Keep frozen inputs under `rerun/<suite>/data/`, and write the suite's README.

Tests: `bun test rerun`. The acceptance tests need a clone of `niway-dev/wachiman` with the `v1.25.0` tag; they skip
with a printed reason when they do not find one, and fail instead when `RERUN_REQUIRE_ENGINE=1` is set.
