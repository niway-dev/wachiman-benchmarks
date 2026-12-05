# Three-phase experiment: status

Done: 41 candidates (9 runs), Haiku 5.5 scorer, R1 cut, the engine's verifyFindings (Opus 5.5, effort high) on 3P (9 runs) and
V-all (8 of 9 runs), summary.tsv (17 rows), scoring.tsv.
Stopped by the cost gate: t3-detach-session r2 V-all cost $0.7467 (> $0.60 per call). The 9th V-all run
(t3-detach-session r3) was NOT run; V-all rows in scoring.tsv cover 8 runs. Job spend about $6.98 (limit $8).
Discarded: three-phase/discarded/ holds a first ao-9055 r3 3P call ($0.287) made before the base snapshot import was fixed.
Next (owner decision): raise the per-call gate and run the 9th V-all run (about $0.5): scripts/three-phase/run-verify.sh <engine-copy> <hard-work> V-all, then scripts/three-phase/assemble.py.

## Report status
README.md rewritten as the reusable report (one-minute block, results table, findings, limits, how to rerun). Done. Left: the 9th V-all run (see above), and an owner decision on the unexplained A versus E0 cost gap.

## One-command rerun (branch feat/rerun-custom-prompts)
Done: scripts/rerun.sh, calibrate-judge.sh, bench_lib/bench_io, prompts/judge.md, judging/keys, run-arm.sh env vars, README, unit tests, smoke run (runs/smoke-1.24.0, about $0.83 total).
Left: a full 8-case rerun with a newer engine and arms A and C-dev-isolated; calibration on the default 30 items across all cases (ao-9055 not smoke-tested); owner decision on whether smoke-1.24.0 stays in the repo.
