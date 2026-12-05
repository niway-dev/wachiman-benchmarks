# ranker

Measures the finding ranker (the rule that moves likely minor Consider findings to "Probably minor") on an engine
tag. Command: `bun rerun/run.ts ranker --tier N --version vX.Y.Z`. Contract, flags and exit codes: [../README.md](../README.md).

| Tier | What it measures | Cost |
| --- | --- | --- |
| 1 | Replays frozen, labelled and already scored findings through the tag's rule | $0, a few seconds. No network once the engine is installed; the first run of a tag extracts it and runs `bun install`, which may download dependencies |
| 2 | Coming in the next layers: our own production reviews, labelled by a model | a few dollars |
| 3 | Coming in the next layers: full reviews on the demo shop and Martian held-out runs | $10 or more, capped |

## Tier 1

The data in `data/` is frozen: four sets listed in `data/sets.json`. Three come from the Martian benchmark work:
`martian-heldout`, `martian-first` and `agent-orchestrator-second-set`. The fourth, `wachiman-real`, holds 201
findings of `niway-dev/wachiman` reviews that were labelled by hand. Each row has Jev's scores (`behaves`, `importance`), computed with the prompt
and model written in `data/sets.json`.

For each set it replays these rules and prints, per set, the findings moved to "Probably minor", the goldens
hidden, and the High or Critical goldens hidden:

- the shipped rule, `s < MINOR_THRESHOLD` of the tag, where `s = behaves + importance`;
- candidates `s < 4.1` and `s < 5.1`, except the one equal to the shipped threshold, which is not repeated;
- importance only, `imp < T` for T in 0.5, 1.0, 1.5, 2.0, 2.5.

For the real-review set it also gives the eligible Consider count and how many moved per hand label (real-bug,
real-minor, style, false, unsure).

The rule, the threshold, the eligibility test and the replay come from the tag (`src/ranker/rule.ts`,
`src/ranker/eligible.ts`, `scripts/ranker-replay.ts`). Nothing is copied here.

### Stale scores

If the tag's `PROMPT_VERSION` or `RANKER_MODEL` differs from `data/sets.json`, tier 1 exits 1 ("scores are
stale"). To measure that tag anyway, re-score:

```
TYPESAFE_API_KEY=... bun rerun/run.ts ranker --tier 1 --version vX.Y.Z --rescore --cap-usd 1 --states <file>
```

`<file>` is a local JSON array in the `Exported` shape of the engine's `scripts/ranker-agreement.ts`; it holds finding
text and code, so it stays outside this repository. Scores go through the engine's `scoreWithCache` and are cached in
`~/.cache/wachiman-rerun/jev/<model>-<prompt>.json`, so a second run makes no call. Only the exported findings are
replayed in a re-scored run; the rest are left out, and the report says how many. A set none of whose findings
was exported prints `n/a (not rescored)` instead of figures. `--dry-run` shows the planned calls and cost first,
without installing the engine; with `--rescore` the figure is an upper bound (it counts every exported finding).
The Jev cache is shared between runs; each save merges what is on disk, but run one re-score at a time.

### Reading the figures

- A set with no High or Critical golden prints `n/a` in the HC column, not 0 (the agent-orchestrator second set has
  `hc: false` on every row by construction).
- The wachiman-real line says how many findings of each label were eligible. All real-bug findings in that set are
  Fix severity, so none is eligible and "0 real-bug moved" says nothing about the rule on real bugs.

### Data notes

- `wachiman-real` carries no `topic`, so eligibility treats every Consider finding as topic `bug`, as the engine's
  replay does.
- `wachiman-real` repeats some findings across review rounds, and one pull request supplies a large share of the rows.
- The `source` paths in `data/sets.json` for the three Martian and agent-orchestrator sets are relative to the root of
  this repository.

## Files

- `history.md`: one row per run, newest first.
- `runs/<date>-<tag>-t<N>/`: `report.md` and `results.json` of each run.
- `data/`: the frozen sets and `sets.json` (their score provenance).
