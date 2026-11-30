# Consumer evidence in the prompt: paid A/B on 9 events (2026-11-30)

**Result: no gain.** Adding the consumers of what a part changes to the review prompt did not raise
the catch rate on defects whose decisive fact sits outside the changed lines. It repeats, with paid
runs, the verdict the engine's research log had already reached without them for the "impact
lookups" (see "Settled, do not rerun" in Wachiman's `docs/research/2026-11-29-what-the-reviewer-lacks.md`).
Read that log before starting a new experiment on this set.

## What was compared

| Arm | Engine | Setting | Runs |
| --- | --- | --- | --- |
| `base` | Wachiman `main` at `ce82afd` | `WACHIMAN_IMPACT_EVIDENCE=0` | 2 per event |
| `impact` | `ce82afd` plus a local branch (`feat/impact-evidence`, `730c293`, never published) | `WACHIMAN_IMPACT_EVIDENCE=1 WACHIMAN_IMPACT_MAX_SITES=20 WACHIMAN_IMPACT_SLICE_BYTES=24576` | 2 per event |

The branch added a prompt block after the call-site evidence: for each name a part defines or
changes, its uses in files that can import it (an import index over TypeScript workspaces, `@/`
and `~/` aliases, and Go modules), and "sibling places" that share a changed literal list. No model
call; about 400 ms per part.

Both arms: Sonnet 5.5, effort high, `wachiman local --profile personal`, verify off, the same nine
events: 8832-r1, 9086-r1, 9055-r1, 9055-r2, 9055-r5, 9148-r1, 8714-r1, 8764-r1, 9095-r1.

## How it was judged

- Answer key (`golden.md`, `items.tsv`): every CodeRabbit comment of those events, 29 items, fetched
  from the GitHub API. 13 are the targets: not in the hunk and needing repository context, per
  `../judging-2026-11-26/coderabbit-only-why.tsv`.
- Blinding (`scripts/blind.sh`): each run's findings went to `runs/<event>--<random id>.md`; the arm
  is only in `mapping.tsv`, which the judges were told not to open.
- Three judges, Sonnet 5.5 effort high, three events each, with `BRIEF.md`: yes, partial or no per
  item and run, plus findings and unmatched findings per run (`out/`).
- `scripts/score.sh` joins the verdicts with the mapping into `joined.tsv`.

## Results

| | `base` | `impact` |
| --- | --- | --- |
| Targets stated (13 items x 2 runs) | 7 of 26 | 5 of 26, 1 partial |
| Other CodeRabbit items stated (16 x 2) | 5 of 32 | 6 of 32, 2 partial |
| Findings, of which matching no item | 65, 54 | 62, 49 |
| Estimated cost, 18 runs | $6.78 | $6.30 |
| Mean turns per run | 21.5 | 18 |

Per target, `base` against `impact` (yes out of 2): 8764-r1-i05 2/2, 9086-r1-i03 2/1, 8764-r1-i09
1/0, 9055-r1-i04 1/1, 9055-r5-i01 1/1, 9095-r1-i05 0/0 (one partial for `impact`), the other seven
0/0. With two runs per event these differences are within run-to-run spread.

**Why it could not help:** `slices/` holds the block the `impact` arm received on five events. For
the four targets whose file name appeared in it, the decisive fact did not:

| Target | Decisive fact | What the block showed |
| --- | --- | --- |
| 8832-r1-i05 (held out in the 2026-11-29 scoring) | `scratchWorkspaceFiles`, which the new code calls, stops at 5,000 files | other call sites in `workspace_files.go` |
| 8764-r1-i09 | `_layout.tsx` declares `/conversation-actions` as a `formSheet`; the `TRANSIENT` list omits it | `<UpdatesManager />` and `<Shell />` lines of `_layout.tsx` |
| 9055-r5-i01 | `hasPendingReads()` reports pending reads, not staged files | 20 of 43 components using the hook |
| 9095-r1-i05 | Claude discovery prefers `.claude/skills` over `.agents/skills` | assignments in `skill_metadata.go` |

The block lists users of what changed. These defects need the definition of what the changed code
uses, a list declared elsewhere, or a rule outside the repository.

## Mistakes in this experiment

- It was started without reading the research log, so it repeated a settled lever.
- A first retrieval check reported "4 of 13 targets reached" by matching a file name in the block.
  Checked against the decisive lines, it was 0 of 4. Score retrieval by the decisive lines.
- 8832-r1-i05 and 9055-r2-i02 are in `../judging-2026-11-29-scoring/holdout.txt`. This experiment
  read 8832-r1-i05's text; an idea drawn from it is not validated on held-out cases.
- 9086-r1-i02's comment returned 404 when the key was built; its four "no" verdicts are not a judgment.

## Running it again

`scripts/ab-run.sh <engine-dir> <arm> <runs> [ENV=...]` runs `wachiman local` with `WACHIMAN_DIR`
pointing at an engine checkout, on worktrees `aowt-<event>` of a partial clone with the PR heads
fetched (`../scripts/fetch-heads.sh`). Paths in scripts and logs are replaced by `<scratch>`, `<tmp>` and `~`.
It uses profile `personal`, not `isolated:personal` as `../scripts/run-set.sh` does, because that
profile was not installed on the machine used. `scripts/retrieval2.ts` imports the unpublished
branch and does not run without it.

Pitfalls met: in zsh, `set -- $row` does not split words (run such loops with bash);
`--no-session-persistence` leaves no transcript, so a trace needs a replay with
`--output-format stream-json --verbose`.
