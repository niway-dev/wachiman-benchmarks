# Audit brief — why Wachiman misses the defects CodeRabbit finds, and what was tried

**Branches** `exp/lens-hunters` (`be8e28b5`) and `exp/lens-hunters-v2` (`da67b180`), both local, never pushed, based on wachiman `ce82afd7` · **Generated** 2026-11-30
**Check** No unit test or type check exercises the lens code beyond `tsc` (no new errors over the existing baseline). The only evidence is the paid benchmark runs below, one run per lens version per set.

## Intent

The owner's request, verbatim (Spanish):

> la premisa es clara. tenemos un PR con codigo que esta en produccion que coderabbit encuentra y nosotros no encontramos continuamente corrimos nuestro engine y en nignun momento los encontro. necesito que hagas lo necesario para que lo encontremos no necesito tests de comparacion o de esfuerzo. necesitp que armes cambios en: - engine - prompt - o nuevos subagentes en paralelo - lo que sea que haga que encontremos esos errores no podemos estar detras de coderabbit no lo permito

Translation: on real merged pull requests, CodeRabbit finds defects that the Wachiman engine never finds, however many times it runs. Change the engine, the prompt, or add parallel subagents, whatever makes Wachiman find those defects. Being behind CodeRabbit is not acceptable.

The owner's verdict on the work so far, verbatim:

> donde esta la mejora? no veo ninguna mejora tus metricas no nos dan ninguna mejora. hey ahi tienes un PR con code reviews de code rabbit simple como eso. ellos lo encunetran nosotros no. y ellos solo usan su motor que no es asi ? o que otra opcion hay ? solo veo que hiciste mas caro nuestra tool y no encontramos mas.

Translation: there is no improvement; the tool is more expensive and does not find more. CodeRabbit finds them with just its engine, doesn't it? What other option is there?

What this is for: a reviewer with no stake in the current approach. Wachiman should find, on a given pull request, the serious defects CodeRabbit finds there, at a cost the product can carry. Fresh hypotheses and a concrete different approach are worth more than tuning the current one.

## The system

- **Wachiman engine:** `~/Documents/Workspace/Personal/wachiman-workspace/wachiman` (TypeScript, Bun).
  - It splits a PR diff into batches of about 1,000 lines.
  - For each batch it makes one agentic model call: Claude Sonnet 5.5, effort high, up to 40 turns, with read and grep tools on the checked-out head.
  - The prompt is built by `buildBatchPrompt` in `src/engine.ts`, from `RULES`, `FLOW_QUESTIONS`, `RISK_PARAGRAPH` and `EVIDENCE_PARAGRAPH`.
  - The output follows the JSON `SCHEMA`. Findings are deduplicated by `dedupeFindings`. An optional verifier exists and is off by default.
- **The benchmark:** `~/Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks/.claude/worktrees/ao-rerun/agent-orchestrator/`.
  - It covers CodeRabbit review events on merged PRs of the public repository OrchestratorInc/agent-orchestrator (Go backend, TypeScript frontend and mobile).
  - `replays/events.tsv`: each event's exact commit range.
  - `cases.tsv` and `replays/judging-2026-11-29-scoring/key.tsv`: the reference defects, which are CodeRabbit's comments judged real.
  - `replays/judging-2026-11-29-scoring/BRIEF.md`: the match rule.
  - `replays/runs-2026-11-29-v1.22.2-r{1,2,3}/<event>.json`: three baseline runs of the released engine.
  - `why-coderabbit-found-more.md` (read it): an earlier analysis of 47 defects found only by CodeRabbit. They fall into four patterns: the decisive fact is outside the diff, two async steps interleave, an outside API rule or a failure between steps, and Wachiman looking at the same code but saying something weaker.
- **Material for the seven target events:**
  - Exported source at each event head: `/tmp/probe/src/<event>/`.
  - Annotated diff: `/tmp/probe/diff/<event>.diff`.
  - The events are 8714-r1, 8720-r1, 9055-r1, 9076-r1, 9076-r3, 9086-r1 and 9095-r1.
  - A full clone of the repository is at `/tmp/ao-clone2`.

## What was tried, with results

Every catch count below comes from a blind scorer (Sonnet 5.5) using the match rule in `BRIEF.md`.

| Arm | Target set: 7 events, 21 defects | Held-out set: 7 events, 20 defects | Cost per review |
| --- | --- | --- | --- |
| Released engine v1.22.2 | 11/63 over 3 runs (about 3.7 per run) | 5, 6, 6 over 3 runs | $0.30–0.35 |
| 150-line batches | 12/63 (+2 partial) | not run | $0.61 |
| Opus 5.5 instead of Sonnet | 9/63 | not run | $0.51 |
| Effort xhigh | 11/63 | not run | $0.65 |
| Opus with 150-line batches | 11/63 (+2 partial) | not run | $1.19 |
| More repository text by name matching (impact lookups, evidence ranking, contracts as findings; earlier PRs) | no gain beyond run spread | — | — |
| **Lens calls v1:** 3 extra parallel calls per batch, each told to hunt one defect shape | 12/21 (1 run) | 9/20 (1 run) | $0.85–0.93 |
| **Lens calls v2:** 5 lenses, told to go through each changed function | 15/21 (1 run) | 10/20 (1 run) | $1.19–1.33 |

A fixer-view audit of the 426 findings from the compute arms gave this split:
- 10 worth blocking a merge;
- 207 true but minor;
- 167 about docs or tests;
- 42 that cannot be decided.

More compute mostly added findings about docs and tests.

The lens code is `src/lenses.ts`, plus about 50 lines in `reviewBatch` in `src/engine.ts`. Read it in `~/Documents/Workspace/Personal/wachiman-workspace/wachiman/.claude/worktrees/lens-hunters-v2/`. Each lens is a separate `runProvider` call. It gets the same diff and tools, with a prompt that asks for one shape only:
- `stop`: crash between two saved steps;
- `race`: another actor between a check and its use;
- `late`: a late or out-of-order result;
- `outside`: a valid outside answer that is not the expected one;
- `twice`: one rule in two places, or a silent empty state.

Its findings are appended to the batch's findings.

Defects of the target set still missed by v2:
- ao-8714-C3;
- ao-8720-C3;
- ao-9055-C4;
- ao-9076-C3;
- ao-9086-C4;
- 9076-r3-i02. For this one all five lenses and the main call returned zero findings in 4 to 8 turns, on a small diff.

## Decisions

| Decision | Alternative rejected | Why | Owner | Status |
| --- | --- | --- | --- | --- |
| Measure against CodeRabbit's real defects on merged PRs | Synthetic bugs | That is the claim the product competes on | user | settled |
| Merge none of the earlier experiment PRs | Merge the cheapest | None moved the figure | user | settled |
| Add lenses as extra calls instead of changing the main prompt | Rewriting `RULES` and `FLOW_QUESTIONS` | Keep the released behaviour as a control | agent | open |
| Score with one lens run per set | Three runs per arm | Cost and time | agent | open, and weak |
| Lens texts written after reading the target defects | Writing them blind | Speed | agent | open: overfitting risk, which is why the held-out set exists |

## Evidence and gaps

**Verified:**
- Scores in `/tmp/lens-score/lens1/verdicts.tsv`, `/tmp/lens-score/lens2/verdicts.tsv` and `/tmp/lens-score/hold2/verdicts.tsv`, unblinded with `/tmp/lens-score/hold2/key.json`.
- Run outputs in `/tmp/pr-checks/{lens1-r1,lens2-r1,holdlens-r1,hold2-r1}/<event>.json`.
- Costs come from each run's `execution.costUsdEstimate`.
- Five v2 catches on the target set were read by hand and match: ao-9076-C1, ao-9076-C2, ao-9086-C1, ao-9086-C2 and ao-9095-C2.

**Carried over, unchecked:**
- That CodeRabbit runs "just its engine". Its public material describes more: code graph context, linters and static analysers, learnings, and possibly several models. Nobody has checked what it actually does on these reviews.
- That the blind scorer is consistent. The baseline runs scored 5/20 in one scoring and 5 or 6 in another.

## Where to attack

1. **Is the lift real?** One lens run against three baseline runs, with a ±1–2 scorer spread. On the held-out set, 5–6 against 9–10 for about 3–4 times the cost may be noise plus more findings. The owner reads it as no improvement.
2. **What does CodeRabbit do that one agentic call per batch does not?** Examples: what context it gathers before the model sees the code, whether it reviews per file or per function, whether it runs several passes or models, whether it verifies.
3. **Take one concrete missed defect end to end.** Good candidates are 9076-r3-i02 (the boot-ID mark cleared in a different critical section than the stored boot ID) or ao-9086-C4. What information and what question would have made a model find it? What does Wachiman's prompt give the model instead?
4. **Is the batch-of-1,000-lines agentic design itself the limit?** Compare it with a per-hunk or per-function review that gets an explicit context pack: callers, callees, the types and state each changed function touches.
5. **Is the cost the issue or the approach?** Can the same catches come from a cheaper model per function, or from a structured pre-pass that finds state, locks, persistence and async boundaries without a model?

These are starting points, not the boundary.

## Reference material

- The living research document: `~/Documents/Workspace/Personal/wachiman-workspace/wachiman/.claude/worktrees/coderabbit-gap/docs/research/2026-11-29-what-the-reviewer-lacks.md`.
- `why-coderabbit-found-more.md` in the benchmark folder above.
