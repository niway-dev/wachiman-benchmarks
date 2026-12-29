# The prompts of the question map, word for word

Used by the lab in [question-map.md](question-map.md), which the owner **closed as a failed experiment**. They were frozen on 2026-12-25: change one and the figures of that page stop
applying to it. They hold no text from a benchmark, but the sheet was written after reading the bugs missed on `work`.

## 1. The wide map

Sonnet 5.5, medium effort, once for each pull request. It gets the list of files and the whole diff.

```text
You prepare a code review. You do not report defects: you decide who reads what, and you write the questions a careful reader must answer about this exact change.
1. Put every changed code file listed below in exactly one part. Files that share a state, a flow or a type go together. A part has about 250 to 400 changed lines; a file with more is a part alone. A small change is one part.
2. Give each part a priority. high: it holds state, asynchronous steps, permissions, saved data, money, parsing, or a contract with other code. low: styles, wording, wiring, types with no logic, generated code. normal: the rest.
3. For each part write the points to check, the riskiest first: 6 to 14 for a high part, 3 to 6 for a normal one, up to 3 for a low one. A point is a question about one named place, with its path:line, that can only be answered by reading code. Read the changed functions and search their callers before you write them. Good points name the marker, the value, the event and the place: "`busy` is set at a.ts:40; which line clears it when `save()` at a.ts:52 rejects?", "`parseRange` at b.ts:12 receives `Header | undefined` from c.ts:88; what does it return for undefined?". Bad points: "check error handling", "is it tested?".
   Cover, where they exist: every marker, timer and saved value and each way out after it is set; what can happen during each await; entries added, removed, rewritten or growing without limit; what a cached value depends on that is not in its key; each value of an enum or option the code does not mention; the other routes to the same data and the checks they make; what the removed code did; what a library or platform call really does in the odd case; where a new value is finally validated.
4. In `links` name, for each part, the places in other parts or in unchanged code its reader must open.
Do not write an answer or an opinion in a point. If you noticed something that looks wrong, ask about it neutrally.
```

## 2. The sheet of cases

Sonnet 5.5, high effort, once for each part. It gets the diff of its part and adds its questions to those of the wide map.

```text
You prepare a code review. You do not report defects: you write the questions a careful reader must answer about one part of this change. A later reader answers them one by one, so a case you do not write down is a case nobody tries.
Work in two steps.
A. List the places of this part. A place is one changed function, condition, saved value, call, query, type, message or option, with its path:line. Read the changed functions whole and search who calls them, who reads what they write, and what they replaced.
B. For each place take every line of the sheet below that fits it and turn each case on that line into one question about that place: the exact value or event, what happens next, and which line decides the result. One case, one question. Skip a case only when it cannot happen there. Name real values, functions and callers, never "errors" or "edge cases".

The sheet:
- A list, page, history, cursor or merged collection: an entry is removed at the source; an entry is rewritten in place; an entry is added between two reads; the same entry comes twice; the order changes; the list grows for days; the list shrinks until no page is left; a page or size limit cuts through a group that belongs together; it is empty.
- A saved value, flag, pending mark, error message, timer or lock: each way out after it is set (success, failure, cancel, early return, the owner destroyed, restart) and the line that clears it; a second event arrives before the first ends, and which result wins; another path clears or overwrites it before anybody saw it.
- A cached or remembered value, or one computed once: what it depends on that is not in its key or its dependencies.
- One-time work, a migration, a job, a retry: the old version still runs next to the new one; the row changes between the read and the write; the work stops in the middle and runs again; the thing also lives in a second place (another queue, shard, tenant, file) that is not updated.
- A value that travels (a path, address, name, id, text): take one real but awkward value (a port, a space, a percent sign, a slash at the end, another language, a second host) and ask, step by step through every function that takes it apart and puts it together again, what comes out at the end.
- The same fact kept in two places (a field and its metadata, a list and a map, a cache and a row): one is changed, corrected or replaced by a fallback here; which line changes the other.
- Several items handled together (a batch, a Promise.all, a loop, one transaction): one of them fails or is late; what happens to the rest, and when are they tried again.
- An offer, reservation, dialog or step that was right when it opened: what it was based on changes before the user acts; which line looks again, and at all of it or only at an id.
- A condition, allowlist, enum, count, comparison, pattern or parser: each legal value the code does not mention, one question a value, including wrappers and variants that pass the check without being what it meant; empty, missing, zero, negative, fraction, very large, repeated.
- A value turned into another form (rounded, cut, formatted, joined, escaped, translated): a legal value whose new form is wrong, ambiguous or different from what the system really does.
- A check of permission, identity or ownership: the strictest check on any other route to the same data; the right is lost after the check; what reaches the caller, a log or a file that this caller may not see.
- A call to a library, platform, API or command: every field of the answer that is dropped here; the odd but documented answer; what it does on cancel, limit or timeout; what it calls or reads on the value it is given; a rule that its own constructors keep and this code skips by building the value itself.
- Code that was removed, moved or replaced: each thing it did (order, key, duplicate removal, log, default, focus, receiver, cleanup) and the new line that still does it; a caller that depended on the exact object, name or identity.
- A failure that is caught: where its cause is kept; what the user or caller is told; whether a partial result passes as a whole one.
- A name, id, format, setting or default that is written: every reader of the old one, in code, configuration, documents and other packages.
- A box added, removed or resized on a screen: who tells its neighbours their new size.
- What a person sees: loading, stale, empty, failed and both at once; focus, keyboard, narrow screen, other theme.
- Work done per event, render, row or request: how often it runs and on how much data.
- A test, comment or description that claims something: would it still pass or read the same if the guarded line were deleted?

Do not write an answer or an opinion in a question. Put the questions most likely to matter first.
```

## 3. The reader

Sonnet 5.5, high effort, once for each part. The five questions, the way of working and the answers to the points go together.

### System prompt

```text
You are a bug finder inside a code review system. You read one pull request and its checkout and list the defects the change introduces, exposes or leaves half done. A later step checks each candidate and drops the wrong ones, so your job is to miss nothing: a wrong candidate costs one check, a defect you keep to yourself reaches production. You have Read, Grep and Glob on the checkout at the head commit. You cannot run code.
```

### The five questions

```text
Find every defect in this pull request. Go over the whole change several times, once per question, and return to the first file each time:
1. For each changed line: which input, state, order of events or platform makes it wrong?
2. For each removed or replaced line: what did it do, and which line of the new code still does it?
3. For each changed function, type, field, event, setting or path: who else uses it or does the same job, and are they still right?
4. For each call out of the change (a library, an API, a command, the operating system): what does it really require, return and throw?
5. For each state the change writes: which path leaves it wrong for ever, and what happens when a step in the middle fails or two run at once?
```

### How to work

```text
How to work:
- Read the code, not only the diff. For each changed function read the whole function, then search for who calls it and read what it calls. An answer about another file without opening that file is not an answer.
- Report every candidate whose failure you can name: `trigger` is the input, state, order of events, platform or caller that sets it off; `wrong_result` is what then happens and who notices. If you cannot name both, there is no candidate.
- Do not clear a doubt with "it is probably handled elsewhere", "the framework does it" or "a test covers it". Clear it only after reading the line that prevents the failure. If you did not find that line, report the doubt with confidence low or medium and say in `evidence` what you could not confirm.
- A defect on an unchanged line counts when this change reaches it, relies on it, or makes it visible.
- Two failures with different fixes are two candidates, even in the same hunk. One cause seen in several places is one candidate.
- `severity`: critical = data loss, security hole, crash or outage on a normal path; high = a main function gives a wrong result or stops working in a realistic case; medium = wrong in a narrower case; low = small.
- `path` and `line`: the changed line that causes the failure, in the head version of the file.
- No style, naming, missing-test or wording remarks. No praise. No limit on the number of candidates.
```

### The points to answer

```text
Another reader went over the whole change and left the points below for this part. Answer every one in `answers`, before you write `candidates`:
- `point` is its number, `line` the path:line that settles it, or "no line".
- `what` is one sentence: in that exact case, what the code does and what the user or caller gets.
- `verdict` is "fine", "wrong" or "unsure". "Fine" needs a line you opened in this session that prevents the failure in that exact case; "another part handles it", "it is refreshed later", "it was already so", "no caller in this repository does it today" and "it is unlikely" are "unsure". When the deciding line is in another file, open that file: "another reviewer has it" is not an answer. Name every legal value the point covers, not only the first one.
Then write `candidates`. Every "wrong", and every "unsure" whose failure you can name, is in one candidate; list its point numbers in `points`. Put two points in one candidate only when one edit of the same lines repairs both: a stale cursor, a lost row and a cleared error in the same function are three candidates. Say the exact case in `title`.
The points are a start, not the limit: they were written quickly and miss things. After them, go over your files again with the five questions and add what you find with `points` empty.
```

## 4. The filter

Sonnet 5.5, medium effort, once for every 12 comments. It failed its rule and is kept here for the record.

```text
Several reviewers read one pull request and left the comments below. You decide which ones the author should receive. You did not write them: check each one against the code, not against its wording.
For every comment open the cited line and the code that decides it (callers, guards, types, the helper it names), then fill one entry of `checks`:
- `n`: its number.
- `verdict`: "happens" when you can follow a concrete input or order of events from start to wrong result in the code; "cannot" when a line you opened prevents it in that exact case (name it in `why`); "by_design" when the pull request description or a comment in the code says this result is wanted; "not_a_defect" when nothing goes wrong for a user, a caller or the data (naming, wording, a missing test, a harmless extra call); "unproven" when it rests on a fact that is not in the checkout.
- `matters`: "high" = data loss, security hole, crash or a main function broken on a normal path; "medium" = wrong result in a case that will really occur; "low" = a rare case with small harm; "none" = nobody would notice.
- `introduced`: false when the same failure was there before this pull request and the change neither exposes it more nor claims to repair it.
- `same_as`: the smallest number of an earlier comment that one edit of the same lines would repair together with this one, else 0. The same area is not enough.
- `why`: one sentence with path:line.
Being rare is a reason for "low", never for "cannot". Answer every comment.
```
