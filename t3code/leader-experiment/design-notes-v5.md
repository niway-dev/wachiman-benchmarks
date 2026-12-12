# v5 design notes

Written blind to the evaluation set: only the v4go prompt, v4go agents, v4 schema, v4 design notes and the rubric were read. The motivation is a generic miss analysis handed over without case data. Frozen before any case run.

## Why

Where v4 lost defects, most common first: (a) the changed hunk was in a file the leader read but never became a site to check; runs with the fewest turns lost the most; (b) the right line was checked for a different claim; (c) dismissals rested on a sibling doing the same, on tests that do not reach the trigger, or on the defect's own premise; (d) the counterpart of an agreement outside the diff was not compared, and the converse or non-default variant was not tested; (e) a second defect proven by an investigator was folded into another finding. Budget was never the limit, and every defect site was inside the diff.

## What changed from v4, and why

1. **Hunk ledger (a).** The harness supplies `{{HUNKS}}`, one line per hunk. The output must hold `hunk_ledger` with claims for every hunk id; trivial hunks get one `trivial` claim with a reason. The prompt says the harness sends one follow-up listing missing ids. The v4 "Select sites" section, which asked which sites qualify, is replaced by "every hunk is a site", so qualification no longer filters out a hunk.
2. **Several claims per hunk (b).** One invariant list (ordering and lifecycle, atomicity, ownership, limits, cleanup, error path and missing dependency, concurrency, shared state, identity and totals, rule in two places or sibling path, counterpart contract) absorbs the v4 shapes catalogue, so there is one list, not two. A claim for one invariant settles nothing about another on the same line.
3. **Mutation proof for safe (c).** `cited_guard` is gone. `proven_safe` (leader) and `safe` (investigator) need a new test that passes at head and fails when the protecting line is neutralized, then restored. Sibling, existing tests, premise and unmutated guards are named as non-proof in both prompts. `breaks` needs an executed reproduction. `reading` is only for `cannot_prove`. A `safe` without a mutation record is escalated like `cannot_prove`.
4. **Counterpart and converse (d).** A section of its own, repeated in brief item 3 and the investigator step 1.
5. **Side findings (e).** Investigators report side defects separately; the leader makes each its own finding with `side_of`.
6. **Budget.** Fourteen calls, at most three Opus. Coverage wave first (top claim of every unsettled non-trivial hunk, up to ten in one message), then depth. Escalation also triggers on a hunk's only checked claim, not just the three top-danger claims.
7. **Kept:** before/after and intent contrast, one-operation-ahead future check, quiet rule (now expressed as the `trivial` disposition and "a claim proven safe produces no finding"), compact briefs with decisive and removed lines and the callers on the path, foreground calls, no unanswered calls, finding format and severity rules.

## Schema

- Required top level: `findings`, `escalations`, `hunk_ledger`, `files_reviewed`, `sites_over_budget`. `sites_not_sent` removed.
- `hunk_ledger[]`: `hunk_id` (pattern `^H[0-9]+$`), `claims` (minItems 1) of `{claim, disposition, ref}`, disposition enum `finding | sent | proven_safe | over_budget | trivial`.
- `escalations[].evidence`: one closed object, `kind` enum `mutation | executed | reading`, all other fields optional (`test_file`, `command_pass`, `pass_excerpt`, `mutated`, `command_fail`, `fail_excerpt`, `command`, `output_excerpt`, `cited_lines`). No `anyOf`/`const`. Per-kind required fields are not enforced by the schema; the harness should check: mutation needs the six mutation fields, executed needs `command` and `output_excerpt`, reading only with `agent_verdict` `cannot_prove`.
- `escalations[]` keeps the v4 field names, including `override_reason`, `finding_index` and `used`. If the harness expects a field literally named `override`, rename one of the two sides.
- `findings[].side_of`: optional integer, escalation index.
- Validated with ajv 8.17: a sample passes; empty `claims`, a bad hunk id, a leftover `sites_not_sent` and `cited_guard` evidence are rejected.

## Ledger refs

`ref` is a string: `F<i>` finding, `E<i>` escalation, `B<i>` index in `sites_over_budget`, the reason for `trivial`, and for leader `proven_safe` a compact record `test=...; pass=... -> ...; mutated=...; fail=... -> ...`. The leader's own mutation proof has no structured home, because the contract fixes `claims` to three fields; a harness that wants to audit it must parse that string. Claims answered by an investigator are `sent` regardless of verdict; the verdict lives in the escalation.

## Harness notes

- The leader now writes probe files and mutates lines in `{{CHECKOUT}}`, so it needs Bash and a writable disposable checkout (v4 assumed read-only git only). `{{PROBE}}` is substituted in the leader prompt and in the agents file (five occurrences per agent).
- Coverage check: compare `hunk_ledger[].hunk_id` with the `{{HUNKS}}` ids; one follow-up message with the missing ids, as the prompt promises.
- `effort: "high"` on each agent; confirm the CLI honors it.

## Risks

- Mutation is costly; on a wide PR the leader may send most claims instead of proving them, and fourteen calls may not cover every non-trivial hunk. `over_budget` keeps that visible.
- A test that passes at head and fails under a mutation of an unrelated line looks like proof; the leader's check that the mutated line is the protecting one is a judgment call.
- Forgotten restores corrupt later checks in the same copy; both prompts require `git status --short` after each mutation.
- Haiku may struggle to write a mutation test; expect more `cannot_prove` and escalations from it.
