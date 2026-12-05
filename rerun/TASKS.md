# Layer 1 tasks (NIW2-952)

Working notes for the build of layer 1; delete before the pull request merges (git keeps it).

## Done

- `lib/` (types, engine, output, cost) with tests.
- `ranker/t1.ts`, `run.ts`, `suites.ts`; tests for AC1, AC2, AC3 (fixture engine), AC4 (stale, rescore, second run 0 calls), AC9.

## Left

- Tests: `run.ts` argument errors and tier 2/3 "not built yet" (exit 2), a subprocess run for the real exit code, AC3 grep for duplicated rule code, AC8 data scan.
- `package.json` test script: `bun test scripts rerun`.
- Docs: `rerun/README.md`, `rerun/ranker/README.md`; real run, `history.md`, committed `runs/` dir.

## Next step

`rerun/run.test.ts`.
