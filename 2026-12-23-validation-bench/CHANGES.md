# Changes to try, in order

Written by `scripts/trial.py list` from `changes.json` and `results/`. Edit `changes.json`, not this file.

Within reach: how many of the 191 bugs pass 1 missed on Work are of the kinds the change aims at. It is a ceiling, not a forecast.

| Change | Idea | Aims at | Within reach | Work | Confirm |
| --- | --- | --- | --- | --- | --- |
| `repeat` | The same engine again, to measure how much a score moves by chance | none |  |  |  |
| `contract-trace` | Follow a value from writer to reader, and list the sibling callers with the same defect | `other_place`, `lost_behaviour` | 63 |  |  |
| `verify-evidence` | Give the verifier the code behind each claim the first reader could not prove | `external_contract`, `stale_state` | 41 |  |  |
| `questions` | Ask about state, async, contracts, access and per-item work when the added lines show the pattern | `stale_state`, `concurrency`, `failure_path`, `external_contract`, `access` | 87 |  |  |
| `graph-plus` | Context graph: changed files first, type uses, Python | `other_place` | 46 |  |  |
| `preload` | Put the code around each change and its sibling test names in the prompt | `local_logic`, `lost_behaviour` | 22 |  |  |
| `verifier-pack` | An evidence pack per finding for the verifier | none |  |  |  |
| `second-look` | A second pass for severe bugs only: who else uses this, which unusual case, what if it fails | `other_place`, `unusual_case`, `failure_path` | 88 | not built | not built |
| `prove-safe` | Require a cited line before a risk is called safe (28 severe bugs were cleared this way in pass 1) | none |  | not built | not built |
| `report-unproven` | Report an unproven risk as a minor finding instead of dropping it (10 severe bugs in pass 1) | none |  | not built | not built |
