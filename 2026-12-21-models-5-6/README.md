# Claude 5.6 against 5.5 as the reviewer model

- **Question:** with the same Wachiman engine, the same pull requests and the same effort, what changes when only the model goes from Claude 5.5 to 5.6?
- **Answer:** Sonnet 5.6 finds more real defects and costs more per review at the same price per token. On 51 public pull requests, two blind judges count more High defects (rule below), the cost rises 60% ($21.39 to $34.30) and the mean time 52% (114 s to 173 s). On Martian's fixed list of known bugs it finds one High/Critical bug fewer (53 against 54 of 66), so the gain is in defects outside that list.
- **Opus 5.6** is not worth its price here: on 15 pull requests it is close to Sonnet 5.6 for about twice the cost.
- **Date:** 2026-12-21, one 5.6 run per set. No run was repeated, so run-to-run spread on 5.6 is unknown.

"High" is a finding a judge called `real-critical` or `real-important` after reading the code.

## What was held fixed

Engine, pull requests, effort `high`, prompts and judges are those of each 5.5 baseline. The model changed, and so did the verifier's model where the engine has the verifier on (Sonnet 5.5 to Sonnet 5.6). Reviews ran with `wachiman local` on a Claude subscription through Claude Code 2.1.336, so **every dollar figure is an API list-price estimate, not a bill**. Sonnet lists at $2/$10 and Opus at $4/$20 per million input/output tokens in both versions.

## Sonnet: cost, time and volume

From [costs.json](costs.json), matched review by review.

| Set | Reviews | Engine | Cost 5.5 | Cost 5.6 | Change | Dearer on 5.6 | Mean time | Findings |
| --- | ---: | --- | ---: | ---: | ---: | ---: | --- | --- |
| OSS held-out | 51 | v2.0.0-beta.4 | $21.39 | $34.30 | +60% | 46 | 114 s to 173 s | 75 to 124 |
| OSS dev | 15 | v2.0.0-beta.4 | $5.73 | $9.19 | +60% | 14 | 95 s to 151 s | 20 to 30 |
| Martian | 50 | v2.0.0-beta.4 | $31.78 | $46.82 | +47% | 47 | 159 s to 243 s | 263 to 376 |
| ReviewBench | 25 | `c9edc4a3` | $24.91 | $36.36 | +46% | 23 | 157 s to 246 s | 256 to 384 |
| t3code, detective | 6 | v1.23.0 | $5.87 | $8.84 | +51% | 6 | 118 s to 103 s | 16 to 20 |
| t3code, patrol | 6 | v1.23.0 | $2.30 | $2.68 | +16% | 5 | 137 s to 105 s | 14 to 14 |
| agent-orchestrator, fresh | 4 | v2.0.0-beta.3 | $4.33 | $9.58 | +121% | 4 | 228 s to 431 s | 10 to 25 |

- **The extra cost is extra tokens.** On the 51 pull requests output tokens rose 62%, cache writes 61% and cache reads 52%.
- **The verifier grew faster than the reviewer.** Its share went from $1.50 to $4.67 on the 51, and from $3.27 to $10.12 on Martian: it checks more findings, with a model that also spends more.
- The smallest rise (+16%) is the only set with one model call per review and no verifier.
- The last row uses round 1 of three 5.5 rounds ($4.33, $4.85, $4.66). Rounds 2 and 3 on 5.6 were cancelled, so it is four reviews and not an average.
- Times come from three machines. The OSS dev, Martian Opus and other sets did not all run on the machine of their baseline; read time as a direction. The 51 and Martian Sonnet ran on the same desktop as their baselines.

## Sonnet: are the extra findings real?

**51 held-out pull requests, blind judges** ([verdicts-oss51.json](verdicts-oss51.json)). The two samples answer different questions and are never added together.

| Sample | Judge | High 5.5 | High 5.6 | Minor 5.5 | Minor 5.6 | False 5.5 | False 5.6 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Representative (41) | Claude Sonnet 5.5 | 9 | 16 | 41 | 70 | 0 | 0 |
| Representative (41) | GPT-6.3 Astra | 22 | 52 | 26 | 30 | 1 | 0 |
| Hard targets (10) | Claude Sonnet 5.5 | 4 | 6 | 6 | 19 | 0 | 0 |
| Hard targets (10) | GPT-6.3 Astra | 5 | 16 | 5 | 10 | 1 | 0 |

The judges agree on the direction and disagree on the size: GPT-6.3 Astra calls far more findings High. Its folder holds 45 of the 51; five of the others have no finding to judge and one 5.5 finding (`fiber-4854`) was not judged by it. By distinct defect, the Sonnet judge has 5.6 gaining 12 High ones and losing 3 that 5.5 found.

**Martian, 50 pull requests, 173 known bugs.**

| Measure | Sonnet 5.5 | Sonnet 5.6 |
| --- | ---: | ---: |
| Known bugs found | 104 | 113 |
| High/Critical found (of 66) | 54 | 53 |
| Findings that match no known bug | 146 | 241 |
| Precision | 41.6% | 31.9% |
| F1 | 49.2% | 42.9% |
| F2 Core | 56.4 | 55.5 |

Precision here counts a real bug missing from the list as an error. To see how often that happens, we drew 60 unmatched findings at random per model, mixed them without model or severity, and had Gemini 4 Neon check each against the code ([packets](packets/), [verdicts](martian-extras.tsv)):

| Verdict | Sonnet 5.5 (60) | Sonnet 5.6 (60) |
| --- | ---: | ---: |
| Real, important | 21 | 31 |
| Real, minor | 29 | 28 |
| Not a defect | 8 | 0 |
| False | 1 | 1 |
| Cannot be checked | 1 | 0 |
| **Real** | **83%** | **98%** |

95% intervals for the real share are 72 to 91% and 91 to 100%. The gap in important ones (35% against 52%) is inside what 60 per model can produce by chance. Before unblinding, 12 of the findings Neon called real were reread against the code and none was false; some of its "important" calls look generous.

## Opus

- **OSS dev, 15 pull requests** ([verdicts-oss15.json](verdicts-oss15.json)): $11.13 to $17.58 (+58%). High, representative and hard: Sonnet 5.5 judge 3 and 2 to 4 and 5; GPT-6.3 Astra 5 and 3 to 12 and 5. Sonnet 5.6 on the same set: 4 and 4, 12 and 4, for $9.19. The 5.5 baseline ran in CI on an API key and 5.6 locally; six squad specialists stopped on their budget on 5.6.
- **Martian, v1.9.0:** 56 of 66 High/Critical against 48 to 52 in the three 5.5 runs, 315 unmatched findings against 169 to 177, $66.95 against about $25.60. **Not a like-for-like cost:** 5.6 hit v1.9.0's $0.75 batch limit, so its limit was raised to $2, and the git timeout from 60 to 300 seconds. The unmatched Opus findings were not reviewed.

## Limits

- **One run per set on 5.6.**
- **Judges are models, not people.** One is from the same family as the reviewer.
- **Effort `high` on both sides.** Claude Code itself starts both 5.5 and 5.6 at `medium`; [Anthropic says](https://www.anthropic.com/news/claude-sonnet-5-6) Sonnet 5.6 "costs around 10% more at default levels in Claude Code". Nothing here measures `medium` or `low`.
- **Claude Code 2.1.336 on both sides,** to keep the baseline's version. Anthropic's documentation asks for 2.1.354 or later with 5.6, so a current install may behave differently.
- **Not scored:** ReviewBench, t3code and agent-orchestrator give cost, time and volume only.

## Files

[`costs.json`](costs.json), [`verdicts-oss51.json`](verdicts-oss51.json), [`verdicts-oss15.json`](verdicts-oss15.json), [`martian-extras.tsv`](martian-extras.tsv) and [`scripts/`](scripts/). Runs: [Martian Sonnet](../martian/runs/2026-12-21-v2.0.0-beta.4-sonnet-5-6-high/), [Martian Opus](../martian/runs/2026-12-21-v1.9.0-opus-5-6-high/), [t3code](../2026-12-21-detective-vs-patrol-sonnet-5-6/). In `verdicts-oss15.json`, `sonnet55local` is the local baseline used above and `sonnet55` the CI one.
