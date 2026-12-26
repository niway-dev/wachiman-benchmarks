# OpenCode free tier, re-run on the engine of 2026-12-25

**Date:** 2026-12-25 (07:53Z to 08:29Z)
**Question:** before the [free-tier report](../2026-12-22-opencode-free-tier/README.md) is published, did the engine changes merged since that run make DeepSeek on the free tier worse?
**Engine:** `niway-dev/wachiman` `main` at `e04fb86b`. Every `WACHIMAN_EXP_*` switch was left at its default, which is off, so the one reader and the code around each change added in `e04fb86b` were not measured.
**Model and effort:** `opencode/deepseek-v4.1-flash-free`, `effort=low`, the same model as verifier, `opencode v2.6.6`, `$0` billed.
**Runner:** the baseline's [`run-free-tier.ts`](../2026-12-22-opencode-free-tier/run-free-tier.ts) with `--manifest` [`manifest.tsv`](./manifest.tsv): six of the baseline's pull requests, the four the report's story rests on first.
**Judge:** `gemini-4-neon` (high), blind, with the baseline's verdict set. It read the code at the head and base commits and did not know which engine produced the findings.
**Data:** [`results.json`](./results.json), with every finding, its verdict and the judge's reason.

## Result

**No regression. Three High findings out of six pull requests in both runs, with one false positive in place of two.** Gemini graded both runs: the baseline in the original report, this one here.

| | Baseline (2026-12-22/23) | Re-run (2026-12-25) |
| --- | --- | --- |
| Findings | 9 | 7 |
| High (critical or important) | 3 | 3 |
| Minor | 4 | 3 |
| Noise (false positive, style, unverifiable) | 2 | 1 |
| Minutes, all six | 50.3 | 35.4 |
| Tokens, all six | 10.5M | 6.7M |
| HTTP 429 | not comparable: the baseline windows mixed other PRs | 0 in six reviews |

Per pull request:

| PR | Baseline | Re-run |
| --- | --- | --- |
| [orpc-2570](https://github.com/middleapi/orpc/pull/2570) | 5 findings: 1 High, 2 Minor, 2 false positives | 1 Minor: the new fallback swallows the encoding error, so neither the trace nor Pino logs it. The baseline's High, graded lower |
| [browser-use-6624](https://github.com/browser-use/browser-use/pull/6624) | 1 High (URL-encoded `whsec_` secrets escape the scrubber), 2 Minor | The same High, 1 Minor (dictionary keys are not scrubbed) |
| [cline-15644](https://github.com/cline/cline/pull/15644) | 1 High (one-shot `/team` runs lose agent teams) | The same High, graded critical; a new High: a one-shot prompt on a terminal with no credentials no longer asks for the OAuth login and runs with an empty key; 1 Minor (the README still promises teams in one-shot runs); 1 false positive (empty piped stdin cannot reach the TUI, which exits on a non-terminal stdin) |
| [fiber-5004](https://github.com/gofiber/fiber/pull/5004) | 0: missed the rate-limiter High | 0: missed it again |
| [ast-grep-3172](https://github.com/ast-grep/ast-grep/pull/3172) | 0 | 0 |
| [biome-13614](https://github.com/biomejs/biome/pull/13614) | 0 | 0 |

The three Highs are not the same three. The re-run gained the cline OAuth one. The orpc bug Gemini graded important in the baseline was found again, on the same line (`packages/server/src/adapters/standard/handler.ts:257`, an encoding failure that is never recorded), but this time Gemini graded it minor. So the re-run missed none of the three baseline Highs; the grade changed, not the finding. In the baseline the other judge, `claude-sonnet-5-5`, had already graded it minor.

*Corrected on 2026-12-25: this paragraph first said the orpc finding was lost and could not be checked because the baseline's text was not kept. The text had been kept outside this repository.*

## Limits

- **One run per pull request.** With three High findings at stake, one finding moves the table. This shows that nothing broke; it does not show an improvement.
- **One judge.** The baseline also had `claude-sonnet-5-5`. A non-blind read by a Claude model agreed on real versus noise for every finding except cline F2, which it called doubtful rather than false.
- **Different sessions.** Gemini judged the baseline and the re-run on different days, from different packets, not side by side.
