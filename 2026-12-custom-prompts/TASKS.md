# Three-phase experiment: status

Done: candidates (41, 9 runs), Haiku 5.5 scorer (three-phase/scores.json), R1 cut (phase2.json), verifier harness
(scripts/three-phase/verify.ts, engine copy with verifyFindings exported), first gated verifier call passed ($0.30, limit $0.60).
Running: scripts/three-phase/run-verify.sh over 3P then V-all for the 9 runs (three-phase/verifier/*.json).
Left: scripts/three-phase/assemble.py (per-run json, summary.tsv, scoring tables), commit.
