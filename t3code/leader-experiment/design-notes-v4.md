# v4 design notes

Written blind to the evaluation set: only the v3 prompt, agents, schema, design notes, the rubric and challenge-v2 were read. Frozen before any case run.

## What changed from v3, and why

1. **No dismissal without proof.** New section. A risky site (removed or changed guard, state transition, ordering, lifecycle, cache or invalidation, shell/command/path construction) leaves dispatch only with `executed` or `cited_guard` proof. v3's "send first the sites you believe safe, trace the rest yourself" and its budget-driven triage are gone; selection by suspicion, the risk challenge-v2 named, no longer decides which sites get a second opinion. A traced break may still be reported without a call, unless a decisive step rests on unopened code.
2. **Budget.** Ten investigator calls, at most two Opus (v3: six, one). First wave up to seven unproven sites in one message, top-danger first; three kept for escalation and re-briefs. When unproven sites outnumber calls, merge same-shape same-counterpart sites before dropping any, and record the rest in `sites_over_budget`.
3. **Investigators prove.** Shared prompt rewritten around a break-the-claim stance: construct the input, run it (script importing the real module, one existing test file, git experiment in a temp repo under the probe dir), stop when one run settles it. Four reading turns without a command is named as the failure to avoid. A script that re-implements the code counts as reading. Verdicts: `breaks`, `safe`, `cannot_prove`, each with an evidence kind. Tools add Bash; `effort: "high"` on each.
4. **Escalate on doubt.** Haiku/Sonnet `cannot_prove` or reading-only `safe` on a top-danger site (the leader's three highest-ranked) is re-asked once one model up, with the prior answer in the brief. `cannot_prove` after that is listed in `escalations`, never reported.
5. **Callers.** `{{CALLERS}}` sits in the prompt before the diff. The leader copies only the callers on the path to each site into the brief; investigators find dynamic callers with rg/ast-grep.
6. **Kept:** quiet rule (widened to strings code stores, compares or parses, from challenge-v2 "Noted"), the K9 shapes catalogue (cache entry added to shared state), compact briefs with decisive changed lines and verbatim removed guard lines, foreground calls, no unanswered calls, finding format and severity rules. Also from "Noted": grep-then-range reading; answer forms now live only in the agent prompt; brief item 4 asks for the cheapest settling check instead.

## Schema

- `escalations[].evidence`: `anyOf` of three closed variants. `executed` requires `command` and `output_excerpt`; `cited_guard` requires `cited_lines`; `reading` requires only `kind`. `escalated_from`: agent enum or null.
- Verdict enums are now `breaks | safe | cannot_prove` (v3 `cannot_tell` renamed to match the investigator vocabulary). Scorers that match `cannot_tell` need updating.
- `sites_not_sent[].verdict` is `const: "safe"`; `evidence` is `executed | cited_guard` only.
- **Deviation from the owner's spec, flag for decision:** a new required `sites_over_budget` array (`shape`, `start`, `risk`). Without it, an unproven site left over when calls run out has nowhere legal to go (`sites_not_sent` may only hold proven-safe sites), and the run could not show whether ten calls is enough. Drop it if the owner prefers a hard rule that every unproven site must be sent.
- Validated with ajv 8: a well-formed sample passes; `reading` evidence in `sites_not_sent`, `executed` without output, and a non-safe verdict in `sites_not_sent` are rejected. Not yet checked: whether `--json-schema` accepts `anyOf` with `const`.

## Harness notes

- `{{PROBE}}` appears as a literal placeholder in the shared investigator prompt (six times); the harness must substitute it in `agents-v4.json` before passing the definitions. `{{CALLERS}}` is substituted in the leader prompt.
- The leader brief carries `{{CHECKOUT}}`'s absolute path; the investigator runs in a sandboxed copy. The investigator prompt says to resolve the same repository-relative paths in the copy that contains `{{PROBE}}`. If the harness makes the sandbox copy's path equal `{{CHECKOUT}}`, that sentence is harmless.
- The leader has no Bash beyond read-only git, so its own `executed` proof is limited to git output; in practice it clears sites with `cited_guard` or sends them.
- `effort: "high"` in agent definitions: the harness must check the CLI honors it.
