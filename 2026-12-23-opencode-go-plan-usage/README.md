# What 66 reviews took from one OpenCode Go Plus month

- **Date:** 2026-12-23. Usage counted up to 07:24 UTC that day.
- **Question:** how much of a $40 OpenCode Go Plus month do Wachiman reviews take, per model and effort?
- **Answer:** about 20%. The 66 complete reviews and 5 failed or cut ones took an estimated 19.5% of the month, or $7.79 of the $40, about $0.12 per complete review. MiniMax M4 took nine tenths of that.
- **Runs:** the ones already published in [the DeepSeek report](../2026-12-20-opencode-deepseek-validation/README.md) and [the MiniMax report](../2026-12-22-opencode-minimax-m4-validation/README.md), plus one review of the public Wachiman repository. 65 of the 66 are repeated runs over the same 15 public pull requests. This page adds no review and no quality claim.
- **Data:** [`results.json`](./results.json).

These are estimates from local token counts, not an invoice.

## How the share is computed

Every model on Go Plus draws on one shared allowance, and [each model has its own monthly limit](https://opencode.ai/go): $60 for MiniMax M4, $200 for DeepSeek V4.1 Flash, $80 for DeepSeek V4.1 Flash Fast. The share a review takes is its API price divided by that limit. The plan cost is that share of $40.

## Results

Prices from [models.dev](https://models.dev/), read on 2026-12-23.

| Model and effort | Complete reviews | API estimate | Share of the month | Plan cost per review | Mean time |
| --- | ---: | ---: | ---: | ---: | ---: |
| MiniMax M4, low | 15 | $2.85 | 4.75% | $0.127 | 4.4 min |
| MiniMax M4, medium | 13 | $3.93 | 6.55% | $0.201 | 7.3 min |
| MiniMax M4, high | 13 | $3.57 | 5.94% | $0.183 | 7.1 min |
| DeepSeek V4.1 Flash, low | 15 | $0.70 | 0.35% | $0.009 | 8.2 min |
| DeepSeek V4.1 Flash, high | 4 | $0.30 | 0.15% | $0.015 | 15.5 min |
| DeepSeek V4.1 Flash Fast, low | 3 | $0.30 | 0.36% | $0.048 | 3.7 min |
| DeepSeek V4.1 Flash Fast, high | 3 | $0.94 | 1.15% | $0.154 | 6.1 min |
| Failed or cut, all models | 5 | $0.16 | 0.21% | | |

On the same 15 pull requests at low effort, MiniMax M4 costs 4.1 times as much as DeepSeek V4.1 Flash at API prices, and 13.6 times as much of the plan.

## Which price list

Two public lists disagree on DeepSeek. [OpenCode's models page](https://opencode.ai/console/models) shows $0.12 / $0.48 / $0.0024 (input / output / cache read) for Flash and $0.60 / $2.40 / $0.012 for Fast. models.dev shows $0.15 / $0.60 / $0.003 and $0.30 / $1.20 / $0.006. The plan reported its own usage three times, so both can be checked:

| Reading | Plan says | models.dev | OpenCode page |
| --- | ---: | ---: | ---: |
| Five-hour limit reached, 2026-12-22 | 20% | 19.8% | 19.4% |
| Usage page, 2026-12-23 07:24 UTC | 37% | 33.5% | 33.2% |
| Weekly limit reached, 2026-12-23 18:07 UTC | 50% | 44.6% | 53.8% |

The third reading separates them, because it came after 63 more review attempts on Fast. The OpenCode page prices give more than the limit allows, so this page uses models.dev. Its estimate is about 10% low in the last two readings, and the reason is not known. With the OpenCode page prices the reviews would take 20.9% of the month instead of 19.5%.

## Correction to earlier reports

- The MiniMax report said DeepSeek `low` stretches the Go quota "roughly 3–4×" further. That compared API prices and ignored the monthly limits. By those limits it is about 14 times.
- The DeepSeek runs of 2026-12-20 were logged with a cache-read price of $0.012, five times the OpenCode page's $0.0024. Their published $0.050 per review is $0.046 at models.dev prices and $0.037 at the OpenCode page's. The published figure is unchanged in that report.

## Limits

- One plan, one month, one machine. OpenCode can change prices and limits.
- The same 15 pull requests, one run per configuration. Reviews of other sizes cost other amounts: a large one on MiniMax `low` took 3.7 times as much as a small one.
- DeepSeek `high` has 4 reviews and Fast has 3 per effort.
- MiniMax M4 has no price on the OpenCode pages read, so both columns use models.dev for it.
- The 14% of the month used for other work on the same plan is an estimate made the same way.
