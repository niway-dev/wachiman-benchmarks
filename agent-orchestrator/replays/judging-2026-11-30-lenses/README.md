# Blind scoring of the lens experiments, 2026-11-30

The runs being scored are in `../runs-2026-11-30-experiments/`, with their settings in that folder's README.

## How scoring worked

1. `scripts/build_hold.py <name> arm=dir,dir ...` builds a blind package for one comparison. It renames the runs Q01..Q07 at random and removes the lens title prefixes, so the scorer cannot tell which arm produced a finding. It also writes `key.json`, which maps each Q label back to its arm and run.
2. A Sonnet scorer wrote `verdicts.tsv` with one row per event, defect, and run: event, defect, run, verdict (`yes`, `partial` or `no`), finding, and reason. The scorer applied the match rule in `../judging-2026-11-29-scoring/BRIEF.md` and did not open `key.json`.
3. Unblinding joins `key.json` with `coderabbit-severity.tsv` (columns: set, defect, severity, engine_catches_of_3, reason). The severity labels were given by GPT-6.1 Sol at high effort. A finding counts as "important" when its severity is blocker or should-fix.
4. `fixer-audit.tsv` is a GPT-6.1 Sol audit of every finding from a fixer's view. It labels our findings, not the reference defects.

## What each comparison holds

- `lens1`, `lens2`: the target set, one arm each.
- `hold`: held-out set, baseline vs lens v1.
- `hold2`: held-out set, baseline vs lens v1 vs lens v2.
- `hold3`: held-out set, baseline (3 runs) vs lens v1 (2 runs) vs lens v2 (2 runs).
- `hold4`: held-out set, baseline vs lens v1 vs combined lens.
- `hold5`: held-out set, baseline vs lens v1 vs medium effort vs Haiku (1 run).
- `hold6`: held-out set, baseline vs lens v1 vs Haiku (2 runs).

The top-level files `all-findings.json`, `gen.py`, `label-audit.py`, `labels-meta.json` and `code/` were copied from the same scratch folder and are not covered by the steps above.

The severity audit read source files of each event at its head commit; those copies are not kept here. Check out agent-orchestrator at the event head to read them.
