# Engine replay export

Per-finding data for replaying the noise filter inside the engine. One finding per line:

```
{"run", "pr", "id", "severity", "confidence", "behaves", "importance", "label", "hc", "preExisting", "topic"}
```

- `label` is `golden` (matched a known bug), `fp` (judged a false positive) or `neither`.
- `hc` is true when the finding matched a High or Critical golden. It is false on every line of the second set.
- `behaves` and `importance` are the cached Jev scores. `confidence` is null when the finding has none (65 lines of the second set); `check.py` ranks it as high, as the experiment did.
- `preExisting` is null on every line: the stored reviews of these runs do not carry it. `topic` is the stored one.

Files:

| File | Lines | Content |
| --- | --- | --- |
| `heldout.jsonl` | 2670 | The nine held-out runs of `../heldout/` (failed Jev calls left out, as there) |
| `first.jsonl` | 730 | The two arms of the first experiment, as `opus-high` and `haiku-high` |
| `second-set.jsonl` | 189 | agent-orchestrator, three Wachiman versions. Judge verdict real is `golden`, style and false are `fp`, unsure is `neither` |

They hold ids, labels, severities and scores only: no code and no finding text.

## How they were made

`export.py` reads the cached Jev answers in `~/.cache/jev-noise-filter/` and joins them to the labelled findings with
the same loaders the experiments use (`martian/analysis/2026-11-11-scorer/scripts/data.py`, `../states.json`, the
second-set judge keys). It makes no Jev call. Re-running it needs that cache.

## Check

`check.py` recomputes golden-vs-fp AUC from `heldout.jsonl` and `second-set.jsonl`: baseline (severity, then
confidence), R1 = rank(behaves) + rank(baseline), R2 = rank(behaves + importance) + rank(baseline). Ranks are computed
once per run, ties averaged. Pooled is the mean of per-run AUCs. It exits 1 if a number is off by more than 0.002.
Output (also in `check-output.txt`):

```
case                       rule      computed expected  ok
heldout, golden            baseline     0.680    0.680  yes
heldout, golden            R1           0.746    0.746  yes
heldout, golden            R2           0.727    0.727  yes
heldout, High/Critical     baseline     0.724    0.724  yes
heldout, High/Critical     R1           0.802    0.802  yes
heldout, High/Critical     R2           0.810    0.810  yes
second set, real           baseline     0.657    0.657  yes
second set, real           R1           0.827    0.827  yes
second set, real           R2           0.898    0.898  yes
```
