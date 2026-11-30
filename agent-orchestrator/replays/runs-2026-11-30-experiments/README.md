# Experiment runs, 2026-11-30

These are experiment arms run on 2026-11-30 with `wachiman local`, against the target set (events 8714-r1 8720-r1 9055-r1 9076-r1 9076-r3 9086-r1 9095-r1) and the held-out set (8764-r1 8764-r2 8832-r1 8832-r2 9036-r1 9148-r1 9148-r2).

| Directory | Arm | Engine branch and setting | Set |
| --- | --- | --- | --- |
| `lens1-r1` | lens v1 | `exp/lens-hunters`, `WACHIMAN_LENSES=all` | target |
| `lens2-r1` | lens v2 | `exp/lens-hunters-v2`, `WACHIMAN_LENSES=all` | target |
| `holdlens-r1` | lens v1 | `exp/lens-hunters`, `WACHIMAN_LENSES=all` | held-out |
| `hold1b-r1` | lens v1 | `exp/lens-hunters`, `WACHIMAN_LENSES=all` | held-out |
| `hold2-r1` | lens v2 | `exp/lens-hunters-v2`, `WACHIMAN_LENSES=all` | held-out |
| `hold2b-r1` | lens v2 | `exp/lens-hunters-v2`, `WACHIMAN_LENSES=all` | held-out |
| `comboa-r1` | combined lens | `exp/lens-combo`, `WACHIMAN_LENSES=combo` | held-out |
| `combob-r1` | combined lens | `exp/lens-combo`, `WACHIMAN_LENSES=combo` | held-out |
| `lensmed-r1` | lens v1 at effort medium | `exp/lens-cheap`, `WACHIMAN_LENSES=all WACHIMAN_LENS_EFFORT=medium` | held-out |
| `lenshaiku-r1` | lens v1 on Haiku | `exp/lens-cheap`, `WACHIMAN_LENSES=all WACHIMAN_LENS_MODEL=claude-haiku-5-5` | held-out |
| `lenshaikub-r1` | lens v1 on Haiku | `exp/lens-cheap`, `WACHIMAN_LENSES=all WACHIMAN_LENS_MODEL=claude-haiku-5-5` | held-out |
| `state1-r1` | state pass | `exp/state-pass`, `WACHIMAN_STATEPASS=4` | target (9055-r1, 9076-r3) |
| `codexprobe-r1` | GPT-6.1 Sol as engine (most events failed on the account usage limit) | `exp/codex-local`, `WACHIMAN_EXP_LOCAL_CODEX=1 WACHIMAN_PROVIDER=codex WACHIMAN_MODEL=gpt-6.1-sol WACHIMAN_EFFORT=high` | target (9076-r3) |
| `gpttarget-r1` | GPT-6.1 Sol as engine (most events failed on the account usage limit) | `exp/codex-local`, `WACHIMAN_EXP_LOCAL_CODEX=1 WACHIMAN_PROVIDER=codex WACHIMAN_MODEL=gpt-6.1-sol WACHIMAN_EFFORT=high` | target |
| `gpthold-r1` | GPT-6.1 Sol as engine (most events failed on the account usage limit) | `exp/codex-local`, `WACHIMAN_EXP_LOCAL_CODEX=1 WACHIMAN_PROVIDER=codex WACHIMAN_MODEL=gpt-6.1-sol WACHIMAN_EFFORT=high` | held-out |
| `batch150-r1`, `-r2`, `-r3` | batch of 150 lines | not recorded, `WACHIMAN_BATCH_LINES=150` | target |
| `opus-r1`, `-r2`, `-r3` | Opus 5.5 engine | not recorded, `WACHIMAN_MODEL=claude-opus-5-5` | target |
| `opusbatch-r1`, `-r2`, `-r3` | Opus 5.5 engine, batch of 150 lines | not recorded, `WACHIMAN_MODEL=claude-opus-5-5 WACHIMAN_BATCH_LINES=150` | target |
| `xhigh-r1`, `-r2`, `-r3` | xhigh effort | not recorded, `WACHIMAN_EFFORT=xhigh` | target |
| `contracts-r1`, `-r2`, `-r3` | not named in the log | not recorded, no settings in the log header | target |
| `concurrency-r1`, `-r2`, `-r3` | not named in the log | not recorded, no settings in the log header | target |
| `evidence-r1`, `-r2`, `-r3` | not named in the log | not recorded, no log file for this arm | target |

The engine branches are local and not pushed; results and conclusions are in Wachiman's `docs/research/2026-11-29-what-the-reviewer-lacks.md`.
