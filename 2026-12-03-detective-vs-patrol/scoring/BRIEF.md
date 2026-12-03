# Blind scoring brief

You score findings from automated code reviews against one known defect per case. There are six
cases, `packages/C1.md` to `packages/C6.md`. Each package gives the defect (`golden_cause`,
`golden_location`) and a shuffled list of findings, each with an id like `C3-F07`. The findings come
from more than one review of the same commit; you are not told which, and must not try to guess.

For every finding, give one verdict:

- **caught**: the finding states the same cause as `golden_cause`. Same file or same function is not
  enough; the mechanism must match (what goes wrong and why). Severity does not matter.
- **partial**: right place and related mechanism, but a different or too narrow cause, trigger or
  consequence, or it covers only one of two cases the golden covers.
- **no**: anything else, including a different bug in the same file (a near miss counts as no).

Judge from the text only. Do not open other files, repositories or directories than `packages/`.

Reply with exactly a TSV table, header included, one row per finding (all of them, 30 rows), then
one short line per case naming the best verdict and why in under 25 words:

```
finding	verdict	reason
C1-F01	no	<under 20 words>
...
C1: caught|partial|missed — <reason>
```
