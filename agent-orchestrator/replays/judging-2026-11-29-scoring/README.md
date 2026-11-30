# Scoring Wachiman against CodeRabbit's real defects (2026-11-29)

Material for scoring new Wachiman versions on the 24 agent-orchestrator review events, one CodeRabbit
defect at a time. Design: the "close the CodeRabbit gap" design spec in niway-dev/wachiman
(`docs/specs/2026-11-29-close-the-coderabbit-gap-design.md`).

| File | What it holds |
| --- | --- |
| `key.tsv` | The answer key: the 55 distinct real defects CodeRabbit raised (47 only CodeRabbit raised, 8 shared with Wachiman), with event, location, severity, class, split and text. Built from [`../judging-2026-11-26/`](../judging-2026-11-26/) |
| `holdout.txt` | 10 CodeRabbit-only defects held out at random (seed 20261129). They were not read during the root-cause analysis; a gain counts only if it shows on them too |
| `root-causes-A.md`, `root-causes-B.md` | Why Wachiman missed each of the 37 analyzed CodeRabbit-only defects, in two halves |
| `build.py` | Builds blind packages: per PR, the reference defects and every run's findings under anonymous run codes |
| `BRIEF.md` | The judge's brief: match each reference defect in each run (caught, partial, missed), then judge every unmatched finding (real, false, style) |

## Runs to score

| Directory | Engine | Runs |
| --- | --- | --- |
| `../runs-2026-11-29-v1.20.1-r1/` | v1.20.1 (tag) | 1 |
| `../runs-2026-11-29-v1.22.2-r1/` to `-r3/` | v1.22.2 (tag) | 3 |
| `../runs-2026-11-29-integrated-r1/` to `-r3/` | v1.22.2 plus the four fixes merged locally (`595d5235`, not published) | 3 |

The integrated runs predate later review fixes on the four pull requests; in particular the
two-calls-in-flight question text changed after `595d5235`.

## Status

Not scored yet. Next step:

```bash
python3 build.py ../runs-2026-11-29-*/
```

Then one judge per two PRs, with `BRIEF.md`, writing `match-<group>.tsv` and `extra-<group>.tsv` here.
