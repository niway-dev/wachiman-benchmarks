# Rubric for the patrol-leader prompt (score each 1-10)

Scored by reading the prompt, before any run. It is an opinion of the prompt, not a measurement of
results; the run on cases measures results.

1. **Bug-finding power.** It points attention at the shapes that escape a single review: the other
   reader or writer of shared state, a sibling path doing the same job, lifecycle and ordering
   (in flight, restarted, cancelled, archived, replaced), identity and totals, one rule enforced in
   two places, an absent dependency that yields a silent empty state.
2. **Escalation judgment.** Clear, checkable criteria for when to start a subagent and which model
   (Haiku, Sonnet, Opus) to give it; it stays quiet on a simple change.
3. **Subagent briefs.** The leader gives each subagent only what it needs: the shape, the exact
   place, the other side to open, one falsifiable question, the expected answer form.
4. **Change contrast.** It compares behaviour before and after, and the stated intent (title,
   description) with what the code does, treating the description as a claim to check.
5. **Future issues.** It asks what the change makes likely to break later (callers not updated, an
   invariant that is now implicit, a new state other code does not know) without inviting
   speculation.
6. **Non-redundancy.** No instruction repeated, no section the model would follow anyway, no list
   the model will skim; every line earns its place.
7. **Precision guard.** A finding needs evidence a reader can check (file:line, steps from a
   realistic state to the wrong outcome); it says what not to report.
8. **Operability.** The output contract is exact and machine-checkable, and the prompt fits the
   harness (tools, subagent definitions, a spend cap it cannot see).
