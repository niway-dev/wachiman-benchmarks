# Bun 1.4.5 vs 1.5.0 on the Wachiman engine

Raw data and scripts for an efficiency benchmark: what the upgrade from Bun 1.4.5 to Bun 1.5.0 changes
for a TypeScript monorepo, measured on the public [Wachiman](https://github.com/niway-dev/wachiman)
engine. This is a tooling and runtime benchmark, not a review-quality one.

## What was measured

All arms ran on the same engine tree, commit `b74664ad` (the last commit on Bun 1.4.5), with both Bun
binaries side by side on each machine. Lint and format used `cd9bf348` (the Bun 1.5 migration commit)
because it carries the Bun 1.5 config.

| Phase | What runs | Rounds |
| --- | --- | --- |
| `install` | `bun install --frozen-lockfile`: cold cache, warm cache, no-op | 3 per version |
| `tests` | the engine suite (7,411 tests): `bun test`, `bun test --parallel`, and on 1.5.0 `--parallel --isolate=modules` | 1 warm-up + 3 |
| `tools` | `bun check --all`, `bun lint`, `bun fmt --check`, and `tsc` 7.1.2 `--noEmit` for comparison | 5 (plus round 0) |
| `micro` | runtime micro-benchmarks of cases the Bun 1.5 release notes claim got faster (`scripts/micro.js`) | 3 per version |
| `idle` | a `Bun.serve` app: 20 s of requests, then CPU and memory over 120 s idle | 2 per version |

## Machines

| Label | Hardware (from `*-hw.txt`) |
| --- | --- |
| `linux-desktop` | 12th Gen Intel Core i5-12600K, 16 cpus, 31 GB, Fedora Linux 45 |
| `macbook-pro` | Apple M5, 10 cpus, 24 GB, macOS 26.6.2 |
| `mac-mini` | Apple M4, 10 cpus, 16 GB, macOS 27.0.1 |

## Method

- Phases run one after another, never two at once, and the two Bun versions alternate inside each round.
- Each test arm gets one warm-up round that is discarded, then 3 measured rounds. Tables use medians.
- Wall time, CPU time (user + sys), peak RSS and, for parallel runs, the summed RSS of the worker tree
  come from `scripts/measure.py`. CPU is reported net of the sampler's own cost, a per-machine constant
  (CPU seconds per wall second) set in `scripts/tables.py` and `scripts/analyze.py`.
- `load1_before` records the load average before each command so noisy rounds can be spotted.

## Caveats

- The two Macs fail 10 tests on both versions, from a path issue in the tests, so their test timings
  include those failures. The Linux desktop fails 4 to 6 tests on both versions in this data. A parallel
  run can also fail a test or two that passes serially.
- In the `tools` phase of every file here, `bun check --all`, `bun lint` and `tsc` exit with a non-zero
  status (see the `exit` column) after about 0.1 to 0.5 s. Read those timings as time to exit, not as
  validated full runs, until the exit codes are explained. The `install`, `tests`, `micro` and `idle`
  phases exit 0 (test failures aside).
- `bun lint` exits 2 on 1.4.5 and 1 on 1.5.0, so it is not a like-for-like comparison.
- Three machines, three rounds: small differences (a few percent) are inside the run-to-run spread.

## Files

| File | Content |
| --- | --- |
| `<machine>-hw.txt` | One line of hardware and OS |
| `<machine>-results.tsv` | One row per command run: machine, phase, round, label, wall, CPU, peak RSS, worker-tree RSS, exit code, tests passed and failed, load, UTC start |
| `<machine>-micro.tsv` | Micro-benchmark rows: machine, round, binary (`bin145` or `bin150`), case, ns per operation |
| `<machine>-idle.tsv` | Idle server rows: machine, round, binary, requests in 20 s, idle CPU ms over 120 s, RSS MB |
| `scripts/run.sh` | The whole benchmark, phase by phase |
| `scripts/measure.py`, `idle.py`, `server.js`, `load.js`, `micro.js` | Helpers used by `run.sh` |
| `scripts/analyze.py` | Prints medians per machine from the TSV files |
| `scripts/tables.py` | Builds the comparison tables across the three machines |

The machine column holds a neutral label; `run.sh` writes `hostname -s`, so a fresh run uses your own
hostname.

## Rerun

On macOS arm64 or Linux x64, with `git`, `python3`, `curl` and `unzip`:

```sh
git clone https://github.com/niway-dev/wachiman
REPO=$PWD/wachiman S=$PWD/scratch CLEAN="$PATH_WITHOUT_BUN_SHIMS" \
  PHASES="micro idle install tools tests" ROUNDS=3 \
  bash scripts/run.sh
```

`CLEAN` is a `PATH` with no Bun version-manager shims, so the downloaded binaries are the only Bun.
`run.sh` downloads both Bun releases and writes `results.tsv`, `micro.tsv`, `idle.tsv` and `hw.txt`
into `S`. To build the tables, rename those files with a `<machine>-` prefix (as here) in one folder and run
`python3 scripts/tables.py` there, or `python3 scripts/analyze.py <folder>` for medians.
