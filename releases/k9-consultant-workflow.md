# K9 as an internal consultant in v2

- **Status:** proposed, not implemented. It depends on `v2.0.0`, which is not tagged. Tracking:
  [wachiman-benchmarks#80](https://github.com/niway-dev/wachiman-benchmarks/issues/80) and
  [wachiman#423](https://github.com/niway-dev/wachiman/issues/423).
- **Conflict with the engine's current rule:** the [review-depth decision on `main`](https://github.com/niway-dev/wachiman/blob/main/docs/adr/0067-review-depth-is-one-mode-setting-and-patrol-stays-the-default.md)
  still makes `detective` a user-facing review mode, with K9 units on every batch. The v2 decision in #423 retires
  that mode. Until the v2 architecture decision is written and merged, `main` still exposes `detective`, and this
  workflow describes the target, not the current engine.

## In one minute

K9 used to be a review mode a user could pick. In v2 it becomes a tool for the team. When Patrol v2 misses a bug
that escaped to production, the team runs K9 units to find which question would have caught it. Then the pattern
is moved into Patrol v2 itself, and the probe is deleted. No user ever selects K9.

The point is that the engine gets better by absorbing what K9 finds, not by running K9 on every pull request. A K9
unit costs an extra call per batch: about $0.20 per review on Sonnet 5.5 for each unit, per the
[K9-unit decision on `main`](https://github.com/niway-dev/wachiman/blob/main/docs/adr/0068-a-k9-unit-joins-or-stays-in-detective-only-on-repeated-held-out-evidence-within-a-budget.md).
Keeping it as a permanent mode would pay that cost on every review for a question that only some bugs need.

## Vocabulary

- **Patrol v2:** the default review in v2. It is one call per batch, with a checked hunk ledger (each changed hunk
  must be accounted for) and a risk-based escalation (`light`, `standard`, `exhaustive`).
- **K9 unit:** one extra question per batch, aimed at one kind of defect. The units on `main` today are
  `between`, `outside` and `twice`. The `settle` unit is in an open engine pull request and is not on `main`.
- **`WACHIMAN_LENSES`:** an undocumented environment variable that replaces the list of K9 units for one run. Set
  it to a comma list of unit ids (`between,outside,twice`), `all`, or `none`. It stays undocumented for users; it is
  the consultant's hook. On `main` it works in patrol mode too: patrol runs no unit unless this variable names one.
- **Probe:** a K9 unit or a custom question used only to find out what catches a miss. A probe is temporary.

## The four steps

### 1. Reproduce the Patrol miss

Start from a real bug that escaped to production, in a pull request that Patrol v2 reviewed.

1. Write the defect down in one paragraph: the file, the line, and what goes wrong. Do this before any run, so the
   run cannot shape the description.
2. Build a two-commit fixture from the pull request's base and head, the same way as the
   [validation fixtures](v2.0.0-validation.md#step-1-build-the-fixtures). The fixture must not contain the fix or
   any later commit.
3. Run Patrol v2 once with no probe. Judge the result blind, as in the validation plan.
4. The miss is real only if the defect is absent from the findings after the judge reads them. Record it in the
   consultant's case list with an id, the base and head SHAs and the verdict. A miss seen in one run is a
   candidate, not yet a miss: repeat the run once more before going on.

Nothing is committed from a private repository. Case text and diffs stay in the local data folder. The committed
record holds ids, labels and scores only, as the [rerun data rules](../rerun/README.md#data-rules) require.

### 2. Isolate the question that catches it

Run the K9 units on the same fixture, one unit at a time, so each result has one cause.

```sh
# one unit at a time, with the engine tag under test
for unit in between outside twice; do
  WACHIMAN_LENSES="$unit" WACHIMAN_BUDGET_USD=1 bun "$ENGINE/bin/wachiman.js" local \
    --repo-dir "$FIXTURE" --base "$BASE" --mode patrol --result-version 2 --format json \
    --output "$OUT/probe-$unit.json"
done
```

`$ENGINE` is an install of the tag from `git archive`, as in the validation plan. The variable is set per run, so
nothing else in the environment changes. Check the run's stderr or the JSON for the units that ran before you
trust a result. A unit that did not run gives no evidence either way.

Then:

- If one unit catches the miss, that unit's question is the candidate pattern.
- If none does, try a custom probe: one question, written for this defect shape only. Keep it outside the engine
  until step 4.
- If two catch it, keep the cheaper one. Record why.

Each unit adds about $0.20 to a review, and each run also pays for the Patrol v2 call (about $0.37 per `fresh4` pull
request under the roadmap's figure for `patrol`). So one probe run costs roughly $0.60, and the three runs above
about $1.80. The `WACHIMAN_BUDGET_USD=1` cap holds each run.

### 3. Check that it repeats on held-out cases

A pattern that caught one bug is not yet a pattern. Before it moves into Patrol v2, it must catch the bug again and
must not add noise on cases it was not built for.

- **Held-out cases:** use escaped bugs and clean pull requests that were not used to choose the probe. Keep a list
  of them before step 2 starts, and do not add to it after.
- **Repeats:** run the probe at least three times on each held-out bug. Report how many runs caught it. A pattern
  that catches one bug in three runs is not yet proven.
- **Clean pull requests:** run the probe on clean controls. Count any finding the judge calls invalid.
- **Equal cost:** compare the probe against Patrol v2 run again with the same extra spend, and against the current
  units. The [K9-unit decision on `main`](https://github.com/niway-dev/wachiman/blob/main/docs/adr/0068-a-k9-unit-joins-or-stays-in-detective-only-on-repeated-held-out-evidence-within-a-budget.md)
  already requires this comparison for any K9 unit; the probe follows the same rule.

The pattern passes when it catches the held-out bugs in most repeats and adds no invalid finding on the clean
controls. Write the figures in `releases/` with the run date and the engine tag, so the next reader can check them.

### 4. Graduate the pattern and retire the probe

A pattern that passes step 3 moves into one of three places in Patrol v2:

| Home | Use it when the pattern is about | Example of the kind of change |
| --- | --- | --- |
| Hunk ledger invariant | A rule each changed hunk must satisfy | A hunk that changes an error path must say what the caller sees |
| Context Graph signal | A structural fact the graph already knows | A changed function has callers the diff does not show |
| Lead specialist playbook | A narrow check that one specialist call should run | The arithmetic in a price calculation is re-derived from its inputs |

The examples are illustrative, not decided. The home is chosen in the engine, where the change lives, under its own
review.

Then retire the probe:

1. Remove the unit from the K9 list in the engine, and remove any reference to it in the consultant's notes.
2. Keep the case as a regression row in the consultant's case list. A later release must still catch it.
3. Record the before and after figures in `releases/` with the engine tag where the pattern first shipped.

Retiring the probe is the step that stops the cost. A probe left running after it has graduated is a recurring cost
with no owner.

## What this workflow does not do

- It does not add a user-facing mode, flag or documentation page for K9. `WACHIMAN_LENSES` stays undocumented for
  users.
- It does not run K9 on pull requests by default. It runs only when someone on the team is chasing a miss.
- It does not replace the validation plan. Each v2 tag still goes through the [validation](v2.0.0-validation.md) first.

## Open questions

1. **Architecture decision:** the engine's v2 architecture decision (the ADR item in #423's checklist) must say that
   `detective` leaves the user-facing modes. Until it lands, the review-depth decision on `main` is still the rule.
   Its reopen condition, a repeat measurement showing detective does not catch more important defects than patrol,
   is the evidence that decision would rely on.
2. **Settle unit:** it is in an open engine pull request. Its status decides whether it is a probe candidate or a
   graduated unit.
3. **Cost of a probe:** the $0.20 figure is from Sonnet 5.5, per the K9-unit decision on `main`. A probe on Opus
   would cost more. Confirm the model before the first probe run.
