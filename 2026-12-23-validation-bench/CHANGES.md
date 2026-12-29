# Changes to try, in order

Written by `scripts/trial.py list` from `changes.json` and `results/`. Edit `changes.json`, not this file.

Within reach: how many of the 191 bugs pass 1 missed on Work are of the kinds the change aims at. It is a ceiling, not a forecast.

| Change | Idea | Aims at | Within reach | Work | Confirm |
| --- | --- | --- | --- | --- | --- |
| `repeat` | The same engine again, to measure how much a score moves by chance | none |  |  |  |
| `v1-27-0` | The last release of version 1 with its own defaults, to know what version 2 gained | none |  | [STOPS](results/v1-27-0-work.md), P0+P1 +0.0, all -3.3 |  |
| `cheap-v1` | The reader of 1.27.0 with the verifier and the new questions, without hunk ledger, lead or specialists, and told not to report a missing test on its own | `stale_state`, `concurrency`, `failure_path`, `external_contract`, `access` | 87 | [GOES ON](results/cheap-v1-work.md), P0+P1 -4.0, all -0.7 |  |
| `cheap-v2` | The current reader with the verifier and the new questions, without hunk ledger, lead or specialists | `stale_state`, `concurrency`, `failure_path`, `external_contract`, `access` | 87 |  |  |
| `one-reader-lean` | The one reader in four passes with the verifier, without lead or specialists: in the first trial of one-reader-questions the reader alone found 27 of its 28 severe bugs | `other_place`, `lost_behaviour` | 63 | [GOES ON](results/one-reader-lean-work.md), P0+P1 +10.0, all +2.2 |  |
| `finder-lean` | The one reader with five open questions in place of the four passes, with the verifier, without lead or specialists, and with files that have a finding counted as read | `other_place`, `lost_behaviour`, `external_contract`, `stale_state`, `failure_path` | 122 | [GOES ON](results/finder-lean-work.md), P0+P1 +18.0, all +9.3 | [ADOPT](results/finder-lean-confirm.md), P0+P1 +13.6, all +12.0 |
| `sonnet-5-5-v2` | The baseline engine on Sonnet 5.5, the default Claude model of the product | none |  | baseline of its model |  |
| `sonnet-5-5-finder` | finder-lean on Sonnet 5.5 | `other_place`, `lost_behaviour`, `external_contract`, `stale_state`, `failure_path` | 122 | [STOPS](results/sonnet-5-5-finder-work.md) against `sonnet-5-5-v2`, P0+P1 +10.0, all +7.1 |  |
| `contract-trace` | Follow a value from writer to reader, and list the sibling callers with the same defect | `other_place`, `lost_behaviour` | 63 |  |  |
| `verify-evidence` | Give the verifier the code behind each claim the first reader could not prove | `external_contract`, `stale_state` | 41 |  |  |
| `questions` | Ask about state, async, contracts, access and per-item work when the added lines show the pattern | `stale_state`, `concurrency`, `failure_path`, `external_contract`, `access` | 87 |  |  |
| `graph-plus` | Context graph: changed files first, type uses, Python | `other_place` | 46 |  |  |
| `preload` | Put the code around each change and its sibling test names in the prompt | `local_logic`, `lost_behaviour` | 22 |  |  |
| `verifier-pack` | An evidence pack per finding for the verifier | none |  |  |  |
| `second-look` | A second pass for severe bugs only: who else uses this, which unusual case, what if it fails | `other_place`, `unusual_case`, `failure_path` | 88 | not built | not built |
| `prove-safe` | Require a cited line before a risk is called safe (28 severe bugs were cleared this way in pass 1) | none |  | not built | not built |
| `report-unproven` | Report an unproven risk as a minor finding instead of dropping it (10 severe bugs in pass 1) | none |  | not built | not built |
| `code-first` | finder-lean, with the five questions asked over the code files only. Test and doc files do not split a change, a long diff of theirs leaves the prompt, and they get a short check: a weakened test, a false statement, a broken repository rule | `other_place`, `lost_behaviour`, `failure_path` | 81 |  |  |
| `sonnet-5-5-code-first` | code-first on Sonnet 5.5, against the baseline engine, because finder-lean did not pass on Sonnet | `other_place`, `lost_behaviour`, `failure_path` | 81 |  |  |
| `sonnet-5-5-finder-2` | sonnet-5-5-finder again, to measure how much a score on Sonnet moves by chance | none |  |  |  |
| `finder-lean-2` | finder-lean again, to measure how much its score moves by chance | none |  |  |  |
| `code-comments-only` | finder-lean, without the comments whose topic is tests, docs or cleanup. No change to the reading. `scripts/by_topic.py` gives its effect on finished runs | none |  | not built | not built |
| `while-it-waits` | finder-lean, with question 5 also asking what can change while the code waits for an answer | `concurrency`, `stale_state` | 43 | not built | not built |
| `read-dependency` | Let the reader open the source or the documentation of the dependency a changed line calls. The pull requests of this set come without installed packages, so today it answers from memory | `external_contract` | 18 | not built | not built |
| `sonnet-5-5-enclosing-code` | sonnet-5-5-finder, with the whole enclosing function of each changed production file next to the diff, so the reader does not have to open the file to see it | `local_logic`, `lost_behaviour` | 22 | [GOES ON](results/sonnet-5-5-enclosing-code-work.md) against `sonnet-5-5-finder`, P0+P1 +4.0, all +3.3 |  |
| `sonnet-5-5-enclosing-code-2` | sonnet-5-5-enclosing-code again, against the baseline engine, to see if the first result holds | `local_logic`, `lost_behaviour` | 22 | [STOPS](results/sonnet-5-5-enclosing-code-2-work.md) against `sonnet-5-5-v2`, P0+P1 +12.0, all +7.1 |  |
| `main-6flags` | Wachiman main 6f534aaf with its six improvement switches on: the five questions over the code only, the called functions and the whole changed function in the prompt, the code behind each unproven claim for the verifier, and a second look with the libraries when they are installed | none |  | [GOES ON](results/main-6flags-work.md), P0+P1 +16.0, all +7.4 | [ADOPT](results/main-6flags-confirm.md), P0+P1 +10.2, all +7.9 |
