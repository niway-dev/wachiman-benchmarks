# Leader reviewer: one Opus 5.5 call that dispatches Haiku, Sonnet and Opus investigators, v3 to v5

Result in one line: **a leader reviewer (Opus 5.5 high) with a per-hunk ledger caught 21 of 33 CodeRabbit-found bugs that our reviewer had missed on agent-orchestrator (v5, from 10 in v4), while on the 13 escaped t3code bugs it stayed at 3 of 13 strict from v3 to v4 and v5 scored the same 2 hits on the 8 cases it finished. The AO gain came mostly from the ledger and the rewritten prompt, not from mutation proof, which flipped no verdict and drove most of a 2.4 to 3 times cost rise.**

One run per version, one scorer per case set. This is a signal, not a measurement. The agent-orchestrator half of the experiment is in [`../../agent-orchestrator/leader-experiment/`](../../agent-orchestrator/leader-experiment/README.md); this directory holds the kit both halves use.

## Question

Can one leader call that reads a pull request, picks the risky sites, sends narrow investigator calls to prove or refute each one by running code, and then decides what to report, catch bugs that a single-pass reviewer missed, without flooding the author with wrong alarms?

This follows the [architect experiment](../architect-experiment/README.md), where a lead call read the first reviewer's output. Here the leader reads the diff itself and owns the whole review.

## Setup

- **Models:** leader `claude-opus-5-5` at `high`, run through a nested `claude -p`. Investigators are subagents the leader dispatches: Haiku, Sonnet or Opus, chosen per site. Definitions are in `agents-v*.json`; the leader's instructions are `leader-prompt-v*.md`; the final answer is checked against `output-schema*.json`.
- **Sandbox:** bubblewrap, no network. Writes are limited to the probe directory (`.probe/` for TypeScript cases; Go cases allowed the whole probe tree). Git is read-only. Tools available: `rg`, `ast-grep`, `bun`/`node` and `go`. Settings are in `claude-code.settings*.json`.
- **Precomputed callers:** for each diff the harness resolves callers of changed declarations and puts them in the prompt before the diff. TypeScript uses the TS LanguageService (`callers.ts`, `hunks_decls.ts`); Go uses gopls (`callers_go.py`, `callers_go/decls.go`).
- **Cases, t3code:** the 13 escaped bugs and 5 clean pull requests in [`cases-escaped.json`](cases-escaped.json) and [`cases-clean.json`](cases-clean.json), with diffs in `diffs/`. The 13 are the same as in the [judge experiment](../judge-experiment/README.md#cases). The clean ones are #26743, #27387, #29825, #30834, #33985 (picked by `pick_clean.py`, prepared by `prep_cases.py`).
- **Cases, agent-orchestrator:** 13 pull requests whose bugs CodeRabbit found. See the [agent-orchestrator README](../../agent-orchestrator/leader-experiment/README.md).
- **Prompts were written by fresh models** that saw the previous prompt, schema and design notes and the rubric, but never the goldens or any output. The experimenter saw the goldens when scoring.
- **Scoring:** [`rubric.md`](rubric.md). Hit = a `breaks` finding naming the golden's cause; lenient also accepts the same cause and code through a different caller; partial = same area, different cause; golden-judged-safe = the run called the golden's mechanism safe. Row labels are in `scores-v*.tsv`, the scorer's reading in `summary-v*.md`.
- **Cost** is the CLI's API-price estimate on a subscription, not a bill.

## What changed per version

| version | change |
| --- | --- |
| v3 | Leader plus investigators, six calls with at most one Opus. Sites the leader judged safe are listed with a reason. |
| v4 | No dismissal without proof: a risky site cannot be cleared by reading alone. Ten calls, at most two Opus. Investigators are told to break the claim by running code (real module import, an existing test, a git experiment in a scratch repo). A doubtful or reading-only `safe` on a top-ranked site is re-asked once one model up. Evidence is typed: `executed`, `cited_guard` or `reading`. Callers are precomputed. See [`design-notes-v4.md`](design-notes-v4.md). |
| v5 | A hunk ledger: one line per changed hunk, every hunk must be covered, with one resume follow-up if any is missing. Mutation proof required to call something safe: a test passes at head and fails with the guard removed, validated by the harness. A rewritten prompt with several claims per hunk, an invariant checklist and a ban on weak dismissals. See [`design-notes-v5.md`](design-notes-v5.md). |

`leader.py` drives v3, `leader4.py` and `leader4ao.py` drive v4 (t3code and agent-orchestrator), `leader5.py` drives v5, and `leader5_selftest.py` checks the v5 harness validation. The v1 and v2 prompts, agents and schemas are kept as history; they were design iterations and were not scored.

## Results

### t3code, 13 escaped bugs

| | v3 | v4 | v5 (8 of 13 finished) |
| --- | --- | --- | --- |
| hits, strict | 3 (#14892, #21046, #29838) | 3 (same) | 2 (#21046, #29838) |
| hits, lenient | 3 | 4 (+#16926) | 2 |
| partial cases | 5 | 5 | 4 |
| cost per escaped case | $1.70 | $3.25 | $7.43 |
| wall time per escaped case | 286 s | 534 s | about 962 s mean over all v5 cases |

On the 8 cases v5 finished, v4 also had 2 hits (#21046, #29838), so v5 is the same there. v5 is incomplete: 8 escaped and 5 clean were scored. #24760, #25239, #16926 and #33511 were not run because of an $80 stop. #14892 failed on a JSON write bug (a `UnicodeEncodeError` in `runs/v5/failures.log`, not copied) that has since been fixed, so v5's result on it is unknown.

### t3code, 5 clean pull requests

| | v3 | v4 | v5 |
| --- | --- | --- | --- |
| cost per clean PR | $0.66 | $1.53 | $4.69 |
| wall time per clean PR | 112 s | 288 s | about 962 s mean over all v5 cases |
| findings on clean PRs | see `summary-v3.md` | 3 findings on 2 PRs: 1 likely-real, 1 unclear, 1 minor | see `summary-v5.md` |

v4 total cost on t3code was $49.88 for the 18 cases. v5 total was $82.90.

### v4 evidence quality

25 checks were executed (22 on escaped cases, 3 on clean). 23 of the 25 were genuine experiments on the real module or harness; 2 were weak (a stubbed copy of the code under question). Every one of v4's hits came from executed evidence, none from reading or a cited guard. Details in `summary-v4.md`.

### agent-orchestrator (summary, full tables in its own README)

| | v4 | v5 |
| --- | --- | --- |
| Block A: 33 CodeRabbit rows our reviewer missed | 10 found + 1 partial | 21 found |
| Block A mediums | 2 of 4 | 3 of 4 |
| Block B: 8 important defects | 5 of 8 | 5 of 8 |
| Other findings | 19 (10 likely-real, 6 minor, 3 unclear, 0 likely-wrong) | 30 outside the goldens (17 likely-real, 13 minor, 0 likely-wrong) |
| cost per PR | $2.45 | $5.75 |
| total | $31.85 | $74.79 |

For reference, the production patrol reviewer scores 0 of 33 on Block A by construction (these are the rows it missed).

### Which part of v5 mattered

[`attribution-v5.md`](attribution-v5.md) was written by an independent analyst model that read the v4 and v5 outputs and the prompt diffs. On agent-orchestrator it credits the AO gain to:

| change | rows gained |
| --- | --- |
| hunk ledger | 4 |
| several claims per hunk, invariant checklist, no folding of hunks | 4 |
| ban on weak dismissals | 3 |
| deeper Opus dispatch | 1 (low confidence) |

The resume follow-up fired 0 of 26 times. Mutation proof flipped no verdict, certified two real bugs as safe, and drove most of the 2.4 to 3 times cost rise. On t3code no missed bug was a hunk the leader never looked at, so the ledger had little to add there. The t3code sandbox only allowed writes under `.probe/` (the Go cases allowed the whole probe tree), so mutating a file in place was impossible on t3code. That is a confound: mutation proof was not given a fair chance there.

## Limits

- One run per version and one scorer per case set. No repetitions, so run-to-run noise is unknown.
- The experimenter saw the goldens. The prompts were written by fresh models that never saw goldens or outputs, but the choice of what to change between versions was informed by earlier scores.
- v5 on t3code is incomplete (8 escaped and 5 clean scored; 4 cases not run, 1 failed on a harness bug).
- The v4 to v5 comparison changes several things at once; the attribution is one analyst's reading, not an ablation.
- The t3code sandbox confound above. Go and TypeScript cases ran with different write scopes.
- Hits and alarms were judged by reading the finding and its evidence; alarms were not re-run.
- Cost and wall time rose with each version (v5 per case is 2.4 to 3 times v4), and the numbers are API-price estimates.
- No product decision is made here.

## Files

- Prompts and design: `leader-prompt-v1.md` to `leader-prompt-v5.md` (plus `leader-prompt-v4go.md`), `agents-v*.json`, `output-schema*.json`, `design-notes-v1.md` to `design-notes-v5.md`, `challenge-v1.md`, `challenge-v2.md`, [`rubric.md`](rubric.md).
- Harness: `leader.py`, `leader4.py`, `leader4ao.py`, `leader5.py`, `leader5_selftest.py`, `callers.ts`, `callers_go.py`, `callers_go/decls.go`, `hunks_decls.ts`, `prep_cases.py`, `pick_clean.py`, `claude-code.settings.json`, `claude-code.settings.v4.json`, `claude-code.settings.v4go.json`.
- Cases: `cases-escaped.json`, `cases-clean.json`, `diffs/`.
- Scores and summaries: `scores-v3.tsv`, `scores-v4.tsv`, `scores-v5.tsv`, `summary-v3.md`, `summary-v4.md`, `summary-v5.md`, [`miss-analysis-v4.md`](miss-analysis-v4.md), [`attribution-v5.md`](attribution-v5.md).
- Logs and outputs: `run-v3.log`, `run-v4.log`, `run-v5.log`, `runs/v3/`, `runs/v4/`, `runs/v5/` (top-level result JSON only; the v5 per-run artifact trees, about 743 MB, are not published).
