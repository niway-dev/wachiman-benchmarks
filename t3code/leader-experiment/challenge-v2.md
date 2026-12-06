# Challenge of leader prompt v2

Read: `leader-prompt-v2.md`, `agents-v2.json`, `output-schema-v2.json`, `design-notes-v2.md`,
`rubric.md`, `challenge-v1.md`. Also read, to check harness fit: `leader.py` (invocation flags only)
and `claude-code.settings.json`. Nothing was run. Scores are a reading of the prompt, not a
measurement.

## Verdict

**Ready to run**, after edits 1 and 2 below and a one-case smoke check. Edits 3 and 4 are cheap and
belong in the same revision. No third challenge round is needed: what is left can only be settled by
cost and recall numbers from cases.

v2 fixed the structural problem of v1. Escalation is now decided by what the change touches, the
brief carries code from both sides, a clearance needs a cited guard in either direction, and an
overruled `breaks` stays visible. What remains is the shape of the call budget: three second
opinions per review, chosen by the leader's ranking, with three more calls reserved for a case
(`cannot_tell`) that may not happen. On a large change this hands the sites the leader believes
safe back to the leader alone, which is the failure the design exists to cover.

## 1. Status of the v1 edits

| Edit | Status | Note |
| --- | --- | --- |
| E1 structural triggers, quiet rule | Resolved | Seven shapes, "apply this test even if the implementation looks safe", start-none class. The skip rule is compressed into "crosses the changed lines into other code and a wrong answer could cause material harm"; equivalent. |
| E2 brief carries the decisive code | Resolved | Hunk, prior behaviour, counterparts with excerpts, suspected guard. Representative consumer instead of enumeration is a fair adaptation. Residual: removed lines reach the worker only as the leader's paraphrase (edit 3). |
| E3 symmetric adjudication | Partly | `breaks` and `safe` are resolved. `cannot_tell` now forces a re-brief even when the missing fact is not in the repository, which buys a second `cannot_tell` (edit 2). |
| E4 batch, wait, bound | Partly | Batched and bounded. The bound is tighter than recall needs and the reserved follow-ups sit idle when answers are conclusive (edit 1). "Do not trace a question an investigator has" became "Review independent sites while calls run", which is ambiguous and assumes background calls (edit 2). |
| E5 model choice with a default | Resolved | Haiku for one direct comparison, Opus for interleavings or incompatible invariants, Sonnet otherwise. |
| E6 checkout path | Resolved | `leader.py` fills `{{CHECKOUT}}` and refuses a template without it. It also runs the leader from a scratch directory, so the absolute path is required, not optional. |
| E7 minor-finding door | Resolved | `consider` needs a demonstrated defect; findings ordered by impact; exclusions listed. |
| E8 investigator's own verdict | Resolved | `agent_verdict`, `override_reason`, `finding_index` in schema and prompt. |
| Noted: discovered counterparts | Resolved | In all three agent prompts. |
| Noted: finding link | Resolved | `finding_index`. `used` is now redundant with it. |
| Noted: deletion anchor | Resolved | Nearest surviving line or surviving caller. |
| Noted: duplicate-assignment wording | Resolved | Removed. |
| Noted: background default | Not resolved | The installed CLI (2.1.336) contains the Agent wording "Subagents run in the background by default" and a `run_in_background` parameter. Whether `-p` applies that default is untested, and `smoke.log` is empty. See edit 2 and the smoke check. |

## 2. Scores

| # | Criterion | Author | Mine | What still can be improved |
| --- | --- | --- | --- | --- |
| 1 | Bug-finding power | 9 | 8 | Every rubric shape is a structural trigger with a concrete probe. Sites ranked fourth and later get one opinion, the leader's. |
| 2 | Escalation judgment | 9 | 8 | Quiet rule and model default are checkable. Under the cap, selection falls back to the leader's ranking, and the ranking criteria are outcome types that most shared-state sites match equally. |
| 3 | Subagent briefs | 9 | 8 | Both sides travel with the question. Removed code is paraphrased, "changed hunk copied" is unbounded for a 400-line hunk, and "identify where the others branch" is vague. |
| 4 | Change contrast | 9 | 9 | States that the checkout shows head only and turns a missing promise into a trace. Nothing concrete to add. |
| 5 | Future issues | 9 | 9 | Three concrete next-operation cases, each feeding a trigger. |
| 6 | Non-redundancy | 9 | 8 | Answer forms appear in brief item 4 and in every agent prompt. `used` repeats `finding_index`. "Independent" names three things (question, site, sites not sent). |
| 7 | Precision guard | 9 | 9 | Numbered steps, diff anchor, same standard at every severity, guard citation to clear. |
| 8 | Operability | 8 | 7 | Wait mechanism unverified against a background default; nothing records qualifying sites that got no call, so the provisional limits cannot be tuned from the run; the leader's own reading is unbounded on the largest diffs; nullable schema types untested. |

## 3. Walkthroughs

### (a) 40-line copy change in a settings screen

1. The leader reads the diff. Line 7 applies: wording only, so no investigators, by rule this time.
2. "Select sites" iterates over changed behaviours and finds none. No Grep, no Read beyond the diff.
3. Output: empty `findings`, empty `escalations`, one or two paths in `files_reviewed`.
4. Residual, small: the only named exception is "a string used as a storage key". A label that code
   also compares or parses (a status matched in a switch, a route segment) is not named. One clause
   would cover it; see "Noted".

Result: quiet, one leader pass. The v1 risks (dialog-focus bullet, docs-promise bullet) are gone.

### (b) 400-line resume-after-restart path; `start` takes a lock and records ownership

1. The leader reads the diff, then greps for counterparts: `start`, the reaper or heartbeat that
   reads the ownership record, cancel, and the consumers of the job state.
2. Sites that qualify after combining shapes answered by one trace: (i) resume against `start`, lock
   and ownership; (ii) one job caught mid-step or cancelled before the restart; (iii) two instances
   restarting together; (iv) a new `resuming` state reaching an older switch. Four sites.
3. Dispatch: three calls. "Even if the implementation looks safe" sends the lock-shaped resume out
   with the suspected guard in the brief. This closes v1's failure mode two for the top three.
   Opus goes to the two-instance interleaving, Sonnet to the others.
4. The fourth site stays with the leader. If the three answers are conclusive, the three reserved
   follow-ups are never spent: the review ends with three calls out of six and one qualifying site
   holding a single opinion.
5. Briefs: "changed hunk copied" pushes the leader to paste most of a 400-line function three times.
   A deleted ownership check reaches the worker only as "prior behaviour in one sentence", written
   by the reviewer whose reading is being checked.
6. Adjudication: a `breaks` on double resume can be cleared only by a guard that covers that state
   before harm, and the overrule is recorded. Correct.
7. `cannot_tell` ("depends on whether the scheduler is single-instance"): the fact is not in the
   repository, yet line 34 still sends a re-brief "with the exact gap". Expected answer: the same
   `cannot_tell`. That call would have been better spent on site (iv).
8. If Agent calls run in the background, "Wait for every answer" names no way to wait. Under
   `--json-schema`, ending the turn may be the final answer.

Result: clearly better than v1. Three sites get a real second opinion; the fourth does not, while
budget sits unused.

### (c) 900 lines across 14 files, five parts touching shared state

1. Reading is fine: the diff is in the prompt and within the stated size range.
2. Locating both sides of five shared-state parts takes many search and read turns. Each turn
   re-reads the leader's whole context. The prompt gives no guidance here (ranges, searches sent
   together), and this is the part of the run with no bound.
3. Ranking: five sites qualify, three calls exist. The criteria (access, lost or duplicate work,
   wrong data, stuck state) are outcome types. Five shared-state parts all map to "wrong data" or
   "stuck state", so the tie is broken by how suspicious each looks to the leader.
4. Consequence: the three most suspicious sites go out. The two the leader believes safe stay with
   it. Those two are the population this design targets. The suspicion gate that E1 removed from the
   trigger comes back as the triage step.
5. A site the leader has already traced to a failure also takes a slot, because line 11 says to
   assign a question whenever a shape crosses the changed lines. That call can only confirm.
6. If all three answers are conclusive, three calls remain unspent while two qualifying sites have
   one opinion each.

Does the budget make the leader triage well? No: it triages by suspicion, the wrong key. Does it
starve recall? Partly: 60% of qualifying sites get a second opinion in this case, and the 40% left
out are selected for being the ones the leader would clear.

The fix does not need more spend. Keep the ceiling at six calls and one Opus, change the split to
"up to five first, the rest for re-briefs", send first the sites the leader would clear, and send
nothing for a site it has already proven broken. Worst-case call count is unchanged from v2.

On spend: I cannot price the models, so this is an estimate. Investigators have three read-only
tools and a brief that already contains the code, so each is small next to the leader, whose context
is re-read every turn at high effort. The fourth and fifth call are unlikely to be what reaches the
cap; the leader's turn count on an 89k-character diff is. The run's `model_usage` and
`total_cost_usd` per case will show it.

## 4. Edits, by expected effect on recall

### Edit 1. Same ceiling, better split, and triage by what the leader cannot settle

**Location:** "Dispatch", line 25, first three sentences ("Send up to three initial Agent calls
together … across both rounds.").

**Replace with:**

```
You have six Agent calls for this review, at most one of them investigator-opus. Send the first round in one message: one call per selected site, up to five. Calls left over are for re-briefs. A site you have already traced step by step to a failure needs no call: report it. When more sites qualify than calls, send first the ones you believe are safe or whose other side you could not read in full, and trace the rest yourself, clearing one only by citing the guard that covers its exact starting state.
```

Keep the rest of line 25 (model choice) unchanged.

### Edit 2. Make waiting real, and re-brief only with new evidence

**Location:** line 34, whole paragraph.

**Replace with:**

```
If the Agent tool offers run_in_background, set it to false on every call; calls sent in one message still run together. Do not return the schema object while any call is unanswered, and never record a verdict you did not receive. For each cannot_tell, look for the missing fact yourself. If you find it, send one fresh, self-contained brief that contains it, all re-briefs in one message, within the calls you have left. If the repository does not contain it, send nothing. Record unresolved questions as cannot_tell.
```

This removes "Review independent sites while calls run", which is impossible with foreground calls
and, with background calls, invites the leader to re-trace what it delegated.

### Edit 3. Give the investigator the removed code, and bound the pasted hunk

**Location:** brief item 2, line 30.

**Replace with:**

```
2. Starting path:line, the head line range that is new or changed, and the decisive changed lines copied with their head line numbers; the investigator can open the rest. Any removed line that carried a guard, write or call, copied verbatim and marked as removed: it exists nowhere in the checkout. Prior behavior in one sentence.
```

### Edit 4. Record the sites that got no call

**Location:** `output-schema-v2.json`, top level; and a new bullet after line 43.

**Problem:** The design notes call the limits provisional. The run cannot tune them, because a
review where nothing more qualified looks the same as one where two sites were left out.

**Schema:** add to `properties` and to `required`:

```json
"sites_not_sent": {
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "shape": { "type": "string", "minLength": 1 },
      "start": { "type": "string", "minLength": 1 },
      "verdict": { "type": "string", "enum": ["breaks", "safe", "cannot_tell"] }
    },
    "required": ["shape", "start", "verdict"],
    "additionalProperties": false
  }
}
```

**Add after line 43:**

```
- sites_not_sent. One entry per site that qualified under Select sites and got no call: its shape, its start as path:line, and your own verdict.
```

No fifth edit. The items below do not clearly earn another revision before a run.

## 5. Smoke check before the full run (one case, not a prompt change)

1. `escalations` is non-empty on a case with shared state, `model_usage` shows Haiku or Sonnet
   tokens, and the object came back after the answers. This settles the background question.
2. `--json-schema` accepts the nullable types (`["string","null"]`, `["integer","null"]`) and the
   new array.
3. An investigator's answer cites lines from the checkout path, which confirms subagents can read a
   directory granted with `--add-dir` while the session runs from the scratch directory.

## 6. Noted, to decide from the run's numbers

- Line 7: widen "a string used as a storage key" to "a string that code also stores, compares or
  parses".
- Line 11: if cost per case is high on the largest diffs, add "Grep first, then Read only the range
  around a hit, and send independent searches in one message".
- Brief item 4 repeats the answer forms that every agent prompt already enforces; one of the two
  can go.
- `used` duplicates `finding_index`. A `round` field (1 or 2) would show whether re-briefs pay.
- Nothing says which site gets the Opus slot when two qualify; the highest-ranked is implied.
- Line 38, "finish the trace and report a demonstrated failure" reads better as "finish the trace
  and report the failure if the trace demonstrates one".

## 7. Biggest remaining risk

**Under a call cap, the leader picks which sites get a second opinion, and it picks by suspicion.**
The sites it believes safe are the ones left to its own judgment. Edit 1 changes the selection key
and stops spending calls on what the leader has already proven. Edit 4 makes the residue countable,
so the next iteration can set the limits from data instead of from a guess.
