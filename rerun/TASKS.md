# Layer 1 tasks (NIW2-952)

Working notes for the build of layer 1; delete before the pull request merges (git keeps it).

## Done

- `lib/` (types, engine, output, cost) with tests.
- `ranker/t1.ts`, `run.ts`, `suites.ts`; tests for AC1, AC2, AC3 (fixture engine), AC4 (stale, rescore, second run 0 calls), AC9.

## Left

- Tests for `run.ts` arguments, tiers not built, AC3 grep, AC8 scan; `package.json` test script runs `scripts` and `rerun`.

- Docs: `rerun/README.md`, `rerun/ranker/README.md`; real run, `history.md`, committed `runs/` dir.

## Next step

Docs, then the real run.
