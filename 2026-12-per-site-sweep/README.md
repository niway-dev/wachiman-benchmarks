# Per-site sweep: one tool-less model call per place a rule applies

Result in one line: **with a hand-written rule and a deterministic search for every site it covers, one Haiku-sized call per site flagged the decisive site in 11 of 13 escaped bugs for $1.05 in total, but also flagged 18 of 84 correct sibling sites. When a model wrote the rules from the pull request alone (step 2), the decisive site landed in the sample for 10 defects and was flagged for 4 (#122, #80, 467-E1, t3code #27951), with 33 of 318 correct sites flagged.**

One run, no repetition. This is a signal, not a measurement.

## Question

Many escaped bugs are a sibling path that misses a guard its neighbours have. If a rule is stated once and every site it applies to is checked separately, with only the rule and the enclosing function in view, does the buggy site stand out?

## Setup

- **Cases:** 13 escaped defects from kaipu-record, agent-orchestrator and t3code (`data/cases/`). Each case holds the reviewed commit, one rule (the invariant the fix restores, phrased without naming the buggy site), and every site found by a deterministic search (`git grep`, ripgrep or ast-grep). How cases were prepared is in [`data/BRIEF.md`](data/BRIEF.md).
- **Step 1, [`sweep.py`](sweep.py):** one `claude -p` call per site, no tools; the model sees the rule, the path and the enclosing function ([`enclosing.cjs`](enclosing.cjs)) read with `git show`. Verdict `holds`, `violated` or `cannot_tell`. Output: [`data/results.tsv`](data/results.tsv).
- **Step 2, [`rules.py`](rules.py):** a model reads only the pull request at its head and writes up to 3 rules with a search pattern each; the patterns are run and sampled (at most 15 sites per rule), then swept as in step 1. Output: `data/step2/` (`rules_summary.tsv` records whether the decisive site was enumerated and sampled).

## Results

| | cases | decisive site flagged | correct sites flagged | cost |
| --- | --- | --- | --- | --- |
| step 1, rule written with knowledge of the fix | 13 | 11 | 18 of 84 | $1.05 |
| step 2, rule written from the PR alone | 10 defects with the decisive site sampled (30 rule cases, 8 diffs) | 4 | 33 of 318 | $4.14 + rule-writer calls |

## Limits

- Step 1's rules were written by someone who had read the fix, so its 11 of 13 is an upper bound: it shows the sweep can see the bug once the right rule exists, not that a reviewer would find the rule.
- Step 2 shows that finding the rule is the hard part: the writer's rules covered the decisive site in 21 of 33 rules' enumerations, and sampling to 15 sites dropped some of those.
- `enclosing.cjs` attributes a hit on a handler's registration line to the outer function, which can skew the sites shown.

Moved here from a local experiment branch of the engine; the engine itself is unchanged.
