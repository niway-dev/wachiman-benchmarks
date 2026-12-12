# Leader reviewer on agent-orchestrator: v5 with a hunk ledger finds 21 of 33 bugs our reviewer missed

Result in one line: **on 13 agent-orchestrator pull requests, the v5 leader reviewer found 21 of the 33 CodeRabbit-found bugs our reviewer had missed (v4: 10 plus 1 partial; the production patrol reviewer: 0), and 5 of 8 important defects in Block B, at $5.75 per pull request.**

The kit (prompts, agents, schemas, harness, sandbox, rubric, design notes) and the full method are in the [t3code leader experiment README](../../t3code/leader-experiment/README.md). This directory holds the agent-orchestrator cases, scores and runs. One run per version, one scorer.

## Cases and key

- [`cases-ao.json`](cases-ao.json): 13 pull requests, with diffs in `diffs-ao/`.
- [`ao-key.json`](ao-key.json): the goldens. Block A is 33 rows of bugs CodeRabbit found that our reviewer missed. Block B is 8 important defects. The experimenter saw the key; the prompts were written by fresh models that did not.
- The harness for v4 on this set is `leader4ao.py` and for v5 `leader5.py`, both in the kit.

## Results

| | v4 | v5 |
| --- | --- | --- |
| Block A (33 rows) | 10 found, 1 partial, 22 missed | **21 found, 0 partial, 12 missed** |
| Block A mediums (4) | 2 found | 3 found |
| Block B (8) | 5 of 8 | 5 of 8 (same five) |
| Findings outside the goldens | 19: 10 likely-real, 6 minor, 3 unclear, 0 likely-wrong | 30 of 55 findings: 17 likely-real, 13 minor, 0 likely-wrong |
| cost per PR | $2.45 | $5.75 |
| wall time per PR | 422 s | about 1009 s mean |
| total | $31.85 | $74.79 |

v5 gained 9086-C2, 8720-C2, 8720-C3, 9076-C1, 8832-C2, 9095-C2, 9095-C3, 9036-C2, 9036-C4, 9055-C3, 8764-C2 and 8764-C3 (a partial turned found), and lost 9076-C3 (an escalation asked exactly that and returned `cannot_prove` on reading, so it was never reported).

Per PR in Block A for v5: 9086 4/4, 8764 4/5, 8720 2/3, 9076 2/3, 8832 2/2, 9095 2/3, 9036 2/4, 9055 2/4, 8714 1/5. Block B: 9265 2/2, 9298 1/1, 9309 2/3, 9194 0/2.

### Where the gain came from

From the independent analysis in [`attribution-v5.md`](../../t3code/leader-experiment/attribution-v5.md): the hunk ledger 4 rows; several claims per hunk, the invariant checklist and no folding 4; the ban on weak dismissals 3; deeper Opus dispatch 1 (low confidence). The resume follow-up fired 0 of 26 times. Mutation proof flipped no verdict, certified two real bugs as safe, and drove most of the 2.4 to 3 times cost rise.

## Limits

- One run per version, one scorer, goldens known to the experimenter.
- v5 changed several things at once; the attribution is one analyst's reading, not an ablation.
- v5 findings often cite the leader's own probe in the report body without a matching escalation row, so the evidence bookkeeping is looser than v4's.
- Block A holds only bugs our reviewer missed, so the comparison with the production reviewer (0 of 33) is by construction, not a head-to-head on the same sampling.
- Cost and time are API-price estimates on a subscription.

## Files

`cases-ao.json`, `ao-key.json`, `diffs-ao/`, `scores-v4-ao.tsv`, `scores-v5-ao.tsv`, `summary-v4-ao.md`, `summary-v5-ao.md`, `run-v4-ao.log`, `run-v5-ao.log`, `runs/v4-ao/`, `runs/v5-ao/` (top-level result JSON only; the v5 artifact tree is not published).
