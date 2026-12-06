# Brief: prepare per-site sweep cases (offline, no model calls)

## Goal
For each defect assigned to you, write a JSON case file that a script will use to make one
model call per "site". A site is a place in the code where a rule applies. You do NOT run any
model; you only find the commit, write the rule, enumerate sites deterministically, and record
each site's enclosing function range.

## For each defect
1. Find the code **as it was when the bug existed** (the PR head / reviewed commit, before the
   fix). Use the pointers given. Never check out or modify existing clones' working trees: read
   code with `git -C <repo> show <commit>:<path>`, `git grep <pattern> <commit> -- <paths>`, or
   `git archive <commit> | tar -x -C <dir>` into a fresh dir under
   `$HOME/.cache/wachiman-bench-tmp/sweep/trees/<id>/`. Set `TMPDIR=$HOME/.cache/wachiman-bench-tmp`
   (/tmp is nearly full). If you must clone, clone blobless (`--filter=blob:none`) under
   `$HOME/.cache/wachiman-bench-tmp/repos/`.
2. Find the fix (fix commit / fix PR) and read its diff, so you know what the decisive site is
   and what rule the fix implies.
3. Write **the rule** in one sentence: the general invariant the fix restores, phrased so it can
   be checked at any one site, e.g. "Every pointer-down handler that calls `startFileDrag(...)`
   must also call `markCopySeen(...)`." The rule must not name the buggy function or say where
   the bug is; it must be general enough that the correct sibling sites also fall under it.
4. Write **a deterministic enumeration**: one shell command (`git grep -n` on the commit,
   ripgrep on the archived tree, or ast-grep; ast-grep is at
   `$HOME/.cache/wachiman-bench-tools/node_modules/.bin/ast-grep` if installed there, else skip
   it) that lists every site where the rule applies: the buggy one AND its siblings (the other
   handlers/paths/branches doing the same job). Prefer the obvious search a tool could derive
   from the rule's key identifiers. Do not hand-tune it to exclude siblings. It MUST include the
   decisive site; if the natural search does not, say so in `notes` and widen it.
5. For each hit, record the **enclosing function** (the smallest named function, method,
   handler or arrow function assigned to a name/prop containing the hit; for a hit inside a
   JSX inline handler, the inline arrow function; if the enclosing function is longer than 250
   lines, take the 120 lines centred on the hit). Several hits inside the same function are one
   site. Record 1-based start and end lines in the file at that commit.
6. If more than 20 sites, keep all of them in `sites_all` and put a random sample of 20 in
   `sites` (use Python `random.Random(<id string>)`), always including the decisive site; say so
   in `notes`.

## Output: one file per defect
`$HOME/.cache/wachiman-bench-tmp/sweep/cases/<id>.json`:
```json
{
  "id": "<defect id>",
  "repo_dir": "<absolute path of a git repo that contains the commit>",
  "commit": "<full sha of the pre-fix tree>",
  "fix_ref": "<fix commit sha or PR url>",
  "rule": "<one sentence>",
  "enumeration": "<the exact command, runnable from repo_dir or the archived tree; say which>",
  "enumerated_count": <number of sites before sampling>,
  "decisive": {"file": "<path>", "line": <line inside the decisive function>, "expected_reason": "<one line: what a correct 'violated' verdict must say>"},
  "sites": [{"file": "<path>", "line": <hit line>, "start_line": <n>, "end_line": <n>, "function": "<name>"}],
  "notes": "<anything odd: weak rule, sampling, decisive site not in the natural search, defect not really a sibling-path one>"
}
```
Check before finishing: run
`python3 -c "import json,sys;d=json.load(open(sys.argv[1]));dec=d['decisive'];print(any(s['file']==dec['file'] and s['start_line']<=dec['line']<=s['end_line'] for s in d['sites']))" <file>`
and it must print True. Also check `git -C <repo_dir> cat-file -e <commit>` succeeds.

If a defect cannot be prepared (commit not found, defect not a "same job done in another path"
case), write the file with `"sites": []` and explain in `notes`. Do not spend more than ~25
minutes on one defect.

## Reply
One line per defect: `id | sites enumerated | sites kept | rule | notes`. Nothing else.
