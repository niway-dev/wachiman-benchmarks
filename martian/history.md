# History: Wachiman on Martian's 50 PRs

One row per run, newest first. Quality uses our judge route for every row, so rows compare with each
other and with the [reference tools](reference/README.md#same-judge-scores), not with Martian's
stored numbers. One exception: the 2026-11-26 v1.22.0 row's judge calls also carried about
65,000 tokens of claude.ai connector tool definitions, since removed from the judge (see that
run's README and [the pending refresh](reference/README.md)); that they did not move its scores
is not checked. Cost is the product's own cost (the reviews), at API list prices; the judge's cost
is in each run's `metrics.json`, under `judge_cost`.

## Quality and product cost

| Run | PRs | High+Critical | Recall | Precision | F1 (All) | F2 (Core) | False positives | Reviews total | $/PR median | $/PR p90 | $/1k changed lines | $/golden found | $/High+Critical found | Partial reviews |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [2026-12-18 · v2.0.0-beta.4 · Sonnet 5.5 · high](runs/2026-12-18-v2.0.0-beta.4-sonnet-5-5-high/) | 50 | 54/66 | 60.1% | 41.6% | 49.2% | 56.4% | 146 | $31.78 | $0.57 | $1.08 | $1.51 | $0.31 | $0.59 | 0 |
| [2026-11-26 · v1.22.0 · Sonnet 5.5 · high](runs/2026-11-26-v1.22.0-sonnet-5-5-high/) | 50 | 54/66 | 69.9% | 38.2% | 49.4% | 59.6% | 196 | $16.54 | $0.24 | $0.44 | $0.78 | $0.14 | $0.31 | 2 |
| [2026-11-12 · v1.9.0 · Opus 5.5 · high · repeat 3](runs/2026-11-12-v1.9.0-opus-5-5-high-r3/) | 50 | 48/66 | 64.7% | 39.9% | 49.3% | 57.9% | 169 | $25.59 | $0.49 | $0.63 | $1.21 | $0.23 | $0.53 | 0 |
| [2026-11-12 · v1.9.0 · Opus 5.5 · high · repeat 2](runs/2026-11-12-v1.9.0-opus-5-5-high-r2/) | 50 | 52/66 | 67.6% | 40.6% | 50.8% | 59.8% | 171 | $25.60 | $0.46 | $0.63 | $1.21 | $0.22 | $0.49 | 0 |
| [2026-11-12 · v1.9.0 · Sonnet 5.5 · high · repeat 3](runs/2026-11-12-v1.9.0-sonnet-5-5-high-r3/) | 50 | 54/66 | 71.1% | 36.2% | 48.0% | 59.2% | 217 | $16.95 | $0.27 | $0.54 | $0.80 | $0.14 | $0.31 | 1 |
| [2026-11-12 · v1.9.0 · Sonnet 5.5 · high · repeat 2](runs/2026-11-12-v1.9.0-sonnet-5-5-high-r2/) | 50 | 52/66 | 67.6% | 35.8% | 46.8% | 55.9% | 210 | $17.07 | $0.29 | $0.55 | $0.81 | $0.15 | $0.33 | 0 |
| [2026-11-11 · v1.9.0 · Opus 5.5 · medium](runs/2026-11-11-v1.9.0-opus-5-5-medium/) | 50 | 50/66 | 65.9% | 45.2% | 53.6% | 61.0% | 138 | $19.62 | $0.36 | $0.52 | $0.93 | $0.17 | $0.39 | 0 |
| [2026-11-11 · v1.9.0 · Sonnet 5.5 · medium](runs/2026-11-11-v1.9.0-sonnet-5-5-medium/) | 50 | 44/66 | 59.5% | 49.0% | 53.8% | 57.5% | 107 | $8.31 | $0.12 | $0.26 | $0.39 | $0.08 | $0.19 | 0 |
| [2026-11-11 · v1.9.0 · Sonnet 5.5 · high](runs/2026-11-11-v1.9.0-sonnet-5-5-high/) | 50 | 52/66 | 70.5% | 39.1% | 50.3% | 60.4% | 190 | $17.94 | $0.30 | $0.57 | $0.85 | $0.15 | $0.35 | 1 |
| [2026-11-10 · v1.10.0 · Haiku 5.5 high + Opus 5.5 verifier (default)](runs/2026-11-10-v1.10.0-haiku-5-5-high-opus-verifier/README.md) | 50 | 45/66 | 61.3% | 26.0% | 36.5% | 47.0% | 302 | $28.62 | $0.55 | $0.91 | $1.48 | $0.27 | $0.64 | 0 |
| [2026-11-07 · v1.9.0 · Haiku 5.5 · high · arm 1](runs/2026-11-07-v1.9.0-haiku-5-5-high/README.md) | 50 | 47/66 | 64.2% | 26.1% | 37.1% | 49.1% | 314 | $8.98 | $0.10 | $0.35 | $0.46 | $0.08 | $0.19 | 0 |
| [2026-11-07 · v1.9.0 · Opus 5.5 · high](runs/2026-11-07-v1.9.0-opus-5-5/README.md) | 50 | 47/66 | 63.6% | 38.7% | 48.1% | 55.7% | 174 | $25.01 | $0.48 | $0.61 | $1.29 | $0.23 | $0.53 | 0 |

The three runs of 2026-11-11 reviewed the corrected commits of Keycloak PRs 37634 and 36880; the rows
below them are the stored originals, where those two PRs matched 0 of 9 goldens. The corrected totals
and the side-by-side reading of all model arms are in [models.md](models.md).

Reference tools, same judge, same 50 PRs (do not change between runs unless the judge route does):

| Tool | High+Critical | Recall | Precision | F1 (All) | F2 (Core) |
| --- | --- | --- | --- | --- | --- |
| qodo-extended-v2 | 44/66 | 56.1% | 63.0% | 59.3% | 60.0% |
| augment | 46/66 | 59.0% | 57.0% | 58.0% | 60.2% |
| claude-code | 29/66 | 44.5% | 45.8% | 45.2% | 44.1% |

Arm 1 (Haiku 5.5 high alone) is done. Planned next rows, one at a time: arm 2 (Opus 5.5 + a findings
falsifier on `fix`/`consider`), arm 3 (Haiku 5.5 high + the same falsifier). Arm 4 (feature-guarantee
falsifier) is measured on kaipu-record. Details and decision rules: [PLAN.md](PLAN.md#planned-arms-test-measures).

## Questions each row answers

- **Did a change help?** Compare F1, F2 and High/Critical with the previous row of the same model.
  A difference of 1 to 3 High/Critical goldens is within one run's variance.
- **Did it get cheaper or dearer?** `$/PR median` and `$/1k changed lines` (the PRs do not change).
- **Is the money buying bugs?** `$/golden found` and `$/High+Critical found`.
- **Is anything cut short?** `Partial reviews` should stay 0; a partial review means the budget ran out.

## What it would cost a person to use Wachiman

An estimate built from two measurements, labelled as such:

| Input | Value | Source |
| --- | --- | --- |
| First review of a PR, typical size | about $0.48 (median), $0.61 at p90 | this bench, v1.9.0, Opus 5.5; PRs average 387 changed lines |
| Per 1,000 changed lines | about $1.29 | this bench |
| Share of a PR's cost spent on re-reviews after pushes | 49% (so about 2× the first review) | [field run](../2026-11-02-field/README.md), kaipu-record, mostly v1.3.0 |

So, at API list prices with Opus 5.5 (an estimate, not a bill):

| Who | Assumption | About |
| --- | --- | --- |
| One PR of ~400 lines, reviewed on every push | first review × 2 | **$1** |
| A developer, 20 such PRs a month | 20 × $1 | **$20 a month** |
| A large feature PR of ~3,500 lines | first review 3.5 × $1.29 | **$4.50** for the first review alone: above the default $3 budget per review (`budget_usd`), so it would end partial unless the budget is raised |
| `wachiman local` on the developer's own Claude subscription | | **$0 in cash**; it uses the subscription's quota |

Not measured yet: re-review cost with v1.9.0 (the 49% is from older versions), Sonnet 5.5 (the
engine's default model) on this bench, and the GitHub Action path.
