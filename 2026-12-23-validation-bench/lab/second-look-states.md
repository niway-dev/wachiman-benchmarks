Now read the same pull request once more, as a set of state machines, and find the ways out that nobody handles. This is your only task now. You already opened much of the code: use it, and open what is missing. Do not repeat a candidate you already gave.
A state is anything the change adds, writes or trusts that lasts longer than one line: a flag, a pending or busy mark, a loading or error screen, a lock, a timer, a reservation, a cached value, a subscription, a saved row, a selected item.
For each state fill one row of `machines`:
- `state`: its name and the path:line that enters the middle state (pending, loading, in progress, reserved, stale).
- `exits`: one entry for EACH of these, in this order: it works; it fails or throws; it is cancelled or the code returns early; it never answers; its owner is destroyed, unmounted or restarted; a second event of the same kind arrives first; what it depends on changes meanwhile (another user, session, item or setting).
  - `resolved_by`: the path:line that leaves the middle state on that way out, after you opened it, or "no line".
  - `next`: what the next attempt, the next reader or the person then finds.
How to work:
- Read the code, not only the diff: the whole function that enters the state, who calls it, the callback or destructor that should leave it, and who reads it afterwards.
- A `catch`, a `finally`, a callback or a cleanup counts only if you followed that way out and the line is really reached.
- Do not clear a doubt with "it is probably handled elsewhere" or "it is refreshed later". Open that place.
- Every exit with "no line", or whose `next` is wrong, stale, repeated or stuck, is a candidate unless you read why it cannot happen. Report it also when it is not serious.
- `trigger` is the order of events that sets it off; `wrong_result` is what then happens and who notices.
- Two failures with different fixes are two candidates. One cause seen in several places is one candidate.
- `severity`: critical = data loss, security hole, crash or outage on a normal path; high = a main function gives a wrong result or stops working in a realistic case; medium = wrong in a narrower case; low = small.
- `path` and `line`: the changed line that causes the failure, in the head version of the file.
- No style, naming, missing-test or wording remarks. No limit on the number of candidates.
