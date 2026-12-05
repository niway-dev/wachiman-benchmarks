- **Status:** proposed (2026-12-05). Tracker: [NIW2-952](https://linear.app/niway/issue/NIW2-952).
- **ADRs:** none. The placement of `rerun/` is a family decision, recorded in the workspace allow list.
## Summary (one minute)

Every Wachiman release that touches the finding ranker should be measured again, and today that means redoing by
hand what was done once: collect findings, label them, score them with Jev, and build the tables. That costs agent
tokens and gives numbers nobody can reproduce. `rerun/` is one place in this repository with one command per
experiment, pinned to an engine tag, that writes the same report every time. Experiments are split into tiers by
cost and run only on demand: tier 1 replays frozen labelled data for free, tier 2 reads our own production reviews
for a few dollars, tier 3 re-runs full reviews and is used only to confirm a change before it becomes the default.
The ranker is the first suite; other benchmarks can add theirs later under the same contract.

```mermaid
flowchart LR
  T1["Tier 1: replay frozen data<br/>$0, minutes"] -->|"a rule or threshold looks better"| T2["Tier 2: our production reviews<br/>about $1-3"]
  T2 -->|"still better on real reviews"| T3["Tier 3: full reviews (demo-shop, Martian)<br/>$10+, capped"]
  T3 --> D["Owner changes the default rule or T"]
```

## What changes

| Thing | Today | After |
| --- | --- | --- |
| Rerunning the ranker experiments | By hand in a session, scripts in scratchpads that get deleted | `bun rerun/run.ts ranker --tier N --version vX.Y.Z` |
| The engine version measured | Whatever the checkout had | An exact tag, read with `git archive`, recorded in every result |
| The ranker rule in a replay | Copied into analysis scripts | Imported from the engine tag (`src/ranker/rule.ts`, `scripts/ranker-replay.ts`) |
| Labels of real review findings | One-off Haiku pass, kept in `/tmp` | Cached per finding in `rerun/ranker/labels.jsonl`, never paid twice |
| Output | Free-form notes | `report.md`, `results.json`, one row in `history.md`, a summary of at most 20 lines |
| Cost control | Ad hoc | `--dry-run` prints planned calls and cost; paid tiers refuse to run without `--cap-usd` |

## Decisions

| # | Decision | Why | ADR |
| --- | --- | --- | --- |
| 1 | A new top-level `rerun/`, one folder per suite (`rerun/ranker/` first) | The owner asked for one place in benchmarks to reproduce benchmarks on new versions; dated folders are one-off reports, not runners | — (workspace allow list) |
| 2 | Tiers by cost, each a separate command, never chained automatically | The owner wants the cheap check first and the expensive one only to rule out false improvements | — |
| 3 | The engine is pinned by tag and its own code is imported, never copied | A replay must measure the rule that shipped, and a copy drifts | — |
| 4 | Tier 2 reads only `niway-dev/wachiman` reviews | Its reviews are public; private repositories' findings never enter this public repository | — |
| 5 | One output contract for every suite | Agents read a 20-line summary instead of re-deriving tables, which is where the tokens went | — |

## Layers

| # | What it builds | Criteria | Risk | Depends on |
| --- | --- | --- | --- | --- |
| 0 | Workspace: allow `rerun` at the top level of wachiman-benchmarks in `family.json` | AC10 | 🟢 Low | — |
| 1 | `rerun/` contract and shared library, ranker tier 1, frozen datasets imported | AC1, AC2, AC3, AC4, AC8, AC9 | 🟡 Medium | 0 |
| 2 | Ranker tier 2: production reviews of `niway-dev/wachiman` | AC5, AC6, AC8, AC9 | 🟡 Medium | 1 |
| 3 | Ranker tier 3: demo-shop scenarios and Martian held-out runs through their existing runners | AC7, AC8, AC9 | 🟡 Medium | 1 |

## Open questions

- None blocking. Tier 2's default window (the last 20 pull requests with a Wachiman review) can be changed by a flag.

## Out of scope

- Changing the ranker's rule or threshold. The suites measure; the owner decides.
- Suites for other benchmarks (Martian quality, t3code, agent-orchestrator). They keep their runners; they may adopt the contract later.
- Running anything in CI or on a schedule.
- Reviews of private repositories, and anything from the private member of the family.

## Failures this must protect against

- A replay that silently measures a copy of the rule instead of the tag's rule.
- Scores computed with an older Jev prompt or model being mixed with a newer engine (stale scores).
- Paying twice for the same Jev score or the same label.
- A paid tier running without a cap, or running past it.
- Finding text or code from a private repository being committed.
- A summary that differs between two runs on the same inputs.
- An engine tag that does not exist, or that has no ranker (before v1.25.0).

## Acceptance criteria

- [ ] **AC1** `bun rerun/run.ts ranker --tier 1 --version v1.25.0` exits 0 with no network call to TypeSafe or a model, prints a summary of at most 20 lines, and writes `rerun/ranker/runs/<date>-v1.25.0-t1/report.md`, `results.json` and one new row in `rerun/ranker/history.md`.
- [ ] **AC2** Tier 1 on v1.25.0 reproduces the published figures: on the Martian held-out set, s < 5.1 moves 732 findings and hides 110 goldens (16 High or Critical), s < 4.1 moves 541 and hides 68 (12); on the real-review set, s < 5.1 collapses 152 of 170 Consider findings and hides 0 real bugs.
- [ ] **AC3** Tier 1 takes the rule and `MINOR_THRESHOLD` from the engine tag: a test with a fixture engine whose threshold differs changes the output, and no rule code is duplicated under `rerun/`.
- [ ] **AC4** When the tag's `PROMPT_VERSION` or `RANKER_MODEL` differs from the frozen scores', tier 1 stops with exit 1 and says the scores are stale; with `--rescore`, `TYPESAFE_API_KEY` and `--cap-usd` it re-scores through the engine's `scripts/ranker-agreement.ts` cache, and a second run makes 0 TypeSafe calls.
- [ ] **AC5** Tier 2 reads the Wachiman reviews on the last N pull requests of `niway-dev/wachiman`, records the engine version of each review, places every finding in the main list or "Probably minor", labels uncached findings with Haiku (real-bug, real-minor, style, false, unsure) and has Sonnet re-read a seeded 10% sample; a second run on the same pull requests makes 0 model calls.
- [ ] **AC6** Tier 2's report gives, per section, the count of each label, the real bugs hidden, and the Sonnet disagreement rate.
- [ ] **AC7** Tier 3 refuses to start without `--cap-usd`, runs the demo-shop scenarios and the Martian held-out runs through those projects' own scripts, stops at the cap, and reports planted bugs and goldens that landed in "Probably minor".
- [ ] **AC8** Committed data under `rerun/` holds ids, labels and scores for any repository other than `niway-dev/wachiman`, never finding text or code; a test scans the committed files for it.
- [ ] **AC9** Every tier's `--dry-run` prints the planned calls and estimated cost and makes none.
- [ ] **AC10** `family.json` on the workspace's main lists `rerun` for wachiman-benchmarks, and the pre-push hook accepts a branch that adds `rerun/`.

---

## Detail

### Layout

```
rerun/
  README.md            the contract: tiers, flags, outputs, how to add a suite
  run.ts               entry point: bun rerun/run.ts <suite> --tier N --version vX.Y.Z [--dry-run] [--cap-usd N]
  lib/                 engine at a tag, cost cap, caches, report writer, history row
  ranker/
    README.md          what each tier measures and what it costs
    history.md         one row per run, newest first
    data/              frozen labelled sets (ids, labels, scores)
    labels.jsonl       tier 2 label cache
    t1.ts t2.ts t3.ts
    runs/<date>-<version>-t<N>/report.md, results.json
```

### The engine at a tag

`lib/` extracts the tag with `git archive` from a local clone of `niway-dev/wachiman` into
`~/.cache/wachiman-rerun/engine/<tag>/`, runs `bun install` there once, and imports from it. The tag and its
commit go into `results.json`. A tag without `src/ranker/` stops with a clear message.

### Tier 1: replay frozen data

Inputs, all frozen and committed under `rerun/ranker/data/`:

- the Martian held-out set: `2026-12-04-jev-router/noise-filter/engine-replay/heldout.jsonl` (2,670 findings,
  939 goldens, 423 High or Critical), plus `first.jsonl` and `second-set.jsonl`;
- the real-review set: 201 findings from 20 `niway-dev/wachiman` pull requests, labelled real-bug, real-minor,
  style, false or unsure, with their cached Jev scores. Its source is kept outside any repository; the build
  exports ids, labels and scores only (finding text from this public repository may also be kept, per AC8).

It runs the tag's `scripts/ranker-replay.ts` for the shipped rule and a set of candidate rules (s < T for T in
4.1, 5.1; importance < T for T in 0.5 to 2.5), and prints, per set and rule: findings moved, goldens and High or
Critical goldens hidden, and real bugs, real-minor and style hidden.

### Tier 2: production reviews

Reads review comments with `gh api` (as `scripts/pair.ts` does, including the engine version from the workflow
run), parses the main findings and the "Probably minor" section, and labels new findings with one Haiku reader
call per batch through `claude -p`. Labels are keyed by a hash of the finding's path, line, title and body.

### Tier 3: full reviews

Wraps the demo-shop's `scripts/report.ts` and the Martian runner (`martian/scripts/`) with the ranker turned on,
then feeds the results to tier 1's analysis. Each wrapped run keeps its own outputs where its project expects
them; `rerun/` keeps the summary and links.

### When to run which tier

- Tier 1: on every release that changes `src/ranker/`, and before proposing a rule or threshold change.
- Tier 2: once about 20 new pull requests carry ranker reviews, and after any rule change ships.
- Tier 3: only when tiers 1 and 2 both favour a change, before the owner makes it the default.

### Evidence these numbers come from

- Martian held-out figures and the importance-only comparison: this thread's measurement on `heldout.jsonl`
  (wachiman-benchmarks PR 67), reported to the owner on 2026-12-05.
- Real-review figures: the Jev experiments thread's labelled set of 201 findings, reported on 2026-12-04.
