# Layer 1 tasks (NIW2-952)

Working notes for the build of layer 1; delete before the pull request merges (git keeps it).

## Done

- `lib/types.ts`, `lib/engine.ts`, `lib/output.ts`, `lib/cost.ts`, each with tests.

## Left


- `ranker/t1.ts`, `run.ts`, `suites.ts`.
- Tests: AC1/AC2 on v1.25.0, no network, AC3 fixture engine and grep, AC4 stale and rescore, AC8 data scan, AC9 dry run.
- Docs: `rerun/README.md`, `rerun/ranker/README.md`; real run and `history.md`.

## Next step

`ranker/t1.ts` with its tests (stale, rescore, AC3), then `run.ts` and `suites.ts`.
