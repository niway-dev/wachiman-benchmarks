# Review focus

I am about to ask a teammate to review this change. Before that, find what would break in
production. I care about real defects, not style.

Look hardest at:

- **Boundaries and comparisons.** Off-by-one, `<` vs `<=`, inclusive or exclusive limits, empty
  inputs, exactly-at-the-limit values, time zones and instants.
- **Concurrency and ordering.** Two requests or async steps interleaving, read-then-write outside a
  transaction or lock, a callback that fires after the thing it belongs to has ended, a timeout or
  cancel that leaves a resource held.
- **Failure paths.** What happens when a call in the middle fails: is the error swallowed, is state
  left half-written, is a process, lock, permit or subscription never released?
- **Trust and access.** Who can call this, which role it requires compared to its neighbours, input
  that comes from the client and is trusted, secrets in source or logs.
- **Contracts across files.** A caller in another file that relies on the old behaviour, a type or
  field renamed on one side only, an outside API used against its documented rules.

For each problem, say the concrete input or sequence that triggers it, what goes wrong, and where.
If a fact you need sits outside the changed lines, open the file and check it before you report.
Do not report formatting, naming or missing tests unless they hide a defect.
