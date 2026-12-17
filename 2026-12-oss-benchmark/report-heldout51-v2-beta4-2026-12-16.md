# Wachiman `v2.0.0-beta.4` Held-Out 51-PR Benchmark vs Live OSS Bots (CodeRabbit, Greptile, Cubic, Pullfrog)

- **Date:** 2026-12-16
- **Release evaluated:** `niway-dev/wachiman` `v2.0.0-beta.4` (commit `9b9efcad`, [Apache-2.0](https://github.com/niway-dev/wachiman/blob/v2.0.0-beta.4/LICENSE))
- **Sample:** 51 held-out public OSS PRs ([`manifests/2026-12-pub-heldout-51.tsv`](./manifests/2026-12-pub-heldout-51.tsv)), `0` overlap with the 15-PR BYOK dev set, spanning 10 public repositories and 4 languages (30 TypeScript, 8 Python, 8 Go, 5 Rust):
  - **Mode 1 (`representative`):** 41 blind consecutive PRs selected before reading any bot comments.
  - **Mode 2a (`escaped`):** 6 post-merge fix/revert bugs proven in git history (zero bot bias).
  - **Mode 2b (`rival-challenge`):** 4 P0/P1 diagnostic stress-test PRs (diagnostic only).
- **Wachiman setup:** `wachiman local` (`v2.0.0-beta.4`) on Claude Max subscription (`$0` API billed; API list-price equivalent `$21.39` across 51 PRs = `$0.42/PR` mean, `$0.36/PR` median; `29.15M` total tokens = `571K` tokens/PR across uncached input, cache write, cache read, and output; `113.9s` mean wall time; `23.3` mean turns; tiers `light=22, standard=12, exhaustive=17`; `0` partial runs). Model: `claude-sonnet-5-5` (`effort: high`) + `claude-sonnet-5-5` verifier (`effort: medium`), managed `typescript-language-server` and `gopls` enabled where applicable.
- **Rivals compared (pre-captured live OSS GitHub reviews):** CodeRabbit OSS (21 Mode 1, 1 Mode 2a, 1 Mode 2b), Cubic OSS (9 Mode 1, 1 Mode 2a, 1 Mode 2b), Greptile OSS (9 Mode 1, 2 Mode 2a, 2 Mode 2b), and Pullfrog OSS (`deepseek-v4.1-flash` / `deepseek-v4.1-flash-1017`, 5 Mode 1, 1 Mode 2a).
- **Blind dual-family judging (51/51 PRs, 158 paired findings, `0` blinding leaks):**
  - **Primary judge:** `claude-sonnet-5-5(high)` (`$7.07` total judge spend across all 51 PRs)
  - **Cross-family second judge:** `gemini-4-neon(high)` (51/51 PRs, 158/158 paired findings)
  - **Inter-judge agreement:** **89%** Real-vs-Noise · **70%** High-vs-non-High · **54%** exact 6-way verdict.
- **Machine-readable results:** [`results-heldout51-v2-beta4-2026-12-16.json`](./results-heldout51-v2-beta4-2026-12-16.json).

> **Methodology rule:** Mode 1 (`representative`, 41 blind consecutive PRs), Mode 2a (`escaped`, 6 post-merge bugs), and Mode 2b (`rival-challenge`, 4 diagnostic PRs) are reported in separate sections and NEVER blended into a single headline score.

## Key Disclosures & Limits

1. **Cold snapshots vs live repository memory:** Live CodeRabbit, Greptile, and Cubic reviews ran in production on upstream repositories and may benefit from repository memory (`Learnings`), indexing, or custom repository rules. Wachiman ran cold on isolated two-commit snapshots with no memory from prior PRs.
2. **Undisclosed rival models and costs:** CodeRabbit OSS, Greptile OSS, and Cubic OSS do not disclose which model ran or what each PR review cost. Pullfrog OSS discloses `deepseek-v4.1-flash` / `deepseek-v4.1-flash-1017` (a subsidized OSS model, not Claude Sonnet or Opus). For a same-model BYOK comparison against Pullfrog on Claude Opus 5.5, see [`report-byok-4way-v2-beta4-2026-12-16.md`](./report-byok-4way-v2-beta4-2026-12-16.md).
3. **Judge calibration differences:** Both judges agreed **89%** on Real-vs-Noise across all 158 findings. On severity, `gemini-4-neon(high)` graded more verified defects as `real-important` (High) across every tool (both Wachiman and rivals) and graded speculative or harness-induced findings strictly as `false-positive` where `claude-sonnet-5-5(high)` graded them `style-nit` or `unverifiable`. Both judges are reported side by side below.
4. **Harness artifacts exposed by the cross-family judge (4 of 8 Neon FPs):**
   - **BunkerWeb `.relver` `export-subst` artifact (3 Neon FPs: `bunkerweb-4152`, `bunkerweb-4153`, `bunkerweb-4134`):** `src/deps/src/luajit/.gitattributes:1` declares `/.relver export-subst`, so `git archive` snapshots expanded `$Format:%ct$` into a synthetic timestamp diff absent from the real GitHub PR. Wachiman flagged the synthetic diff; live bots never saw it.
   - **Stubbed PR description artifact (1 Neon FP: `agent-orchestrator-10731` `B-f02`):** The benchmark harness passed placeholder PR metadata (`bench-pr` / `head`), causing Wachiman to question an intentional behavior change that the real PR body explained.
5. **Real engine improvements surfaced for `v2.0.0-beta.5` (4 of 8 Neon FPs):**
   - **Speculative external-runtime questions (3 Neon FPs / 3 Sonnet `unverifiable`):** `cline-15886` (Bun metafile path question) and `infisical-10116` (two duplicate CockroachDB startup `search_path` questions).
   - **Intentional design walkthrough (1 Neon FP / 1 Sonnet `style-nit`):** `infisical-10534` `B-f02` (per-root-org replay key scoping explicitly documented in the PR upgrade note).
6. **Public repository licensing note:** `Infisical/infisical` and `n8n-io/n8n` are included via upstream public PR URLs and aggregate verdict records only; no mirror repositories are published for non-OSI upstream projects.

## Executive Summary: Dual-Judge Paired Head-to-Head

### Mode 1: Representative Sample (41 Blind Consecutive PRs, Paired on Shared PRs)

| Rival (Live OSS) | Shared PRs | Judge 1: `claude-sonnet-5-5(high)` (Wachiman vs Rival) | Judge 2: `gemini-4-neon(high)` (Wachiman vs Rival) | Honest Read |
| --- | ---: | --- | --- | --- |
| **CodeRabbit OSS** (model/cost undisclosed) | 21 | High **4 vs 4** (3 shared, +1 W / -1 R) · Minor 23 vs 24 · Style 16 vs 6 · **0 vs 0 FP** | High **15 vs 18** · Minor 14 vs 13 · Style 10 vs 4 · FP **4* vs 0** | High tie on J1, CodeRabbit +3 High on J2; all 4 Wachiman J2 FPs are harness artifacts* |
| **Cubic OSS** (model/cost undisclosed) | 9 | High **0 vs 0** · Minor **11 vs 10** · Style **0 vs 4** · **0 vs 0 FP** | High **4 vs 5** · Minor 6 vs 9 · Style 0 vs 0 · FP **0 vs 1** | Near tie; Wachiman held 0 FP on both judges while Cubic had 1 FP on J2 |
| **Greptile OSS** (model/cost undisclosed) | 9 | High **0 vs 1** · Minor 3 vs 5 · Style 0 vs 0 · 0 vs 0 FP (3 W unv.) | High **0 vs 4** · Minor 3 vs 2 · Style 0 vs 0 · FP **3 vs 0** | **Greptile clearly beat cold Wachiman** on Infisical and Cline |
| **Pullfrog OSS** (`deepseek-v4.1-flash`) | 5 | High **0 vs 0** · Minor **8 vs 2** · Style 3 vs 0 · FP **0 vs 1** | High **0 vs 0** · Minor **8 vs 2** · Style 0 vs 1 · FP **3* vs 0** | Wachiman caught 4x more real Minor bugs; all 3 Wachiman J2 FPs are the BunkerWeb harness artifact* |

\* *Harness artifact note: all 3 Wachiman J2 FPs in the Pullfrog slice (`bunkerweb-4152`, `4153`, `4134`) and all 4 in the CodeRabbit slice (those 3 BunkerWeb PRs plus the stubbed PR description on `agent-orchestrator-10731`) were induced by benchmark snapshot construction rather than the upstream PR diff.*

### Mode 2a: Post-Merge Escaped Bugs (6 PRs, Zero Bot Bias)

| Rival (Live OSS) | Shared PRs | Judge 1: `claude-sonnet-5-5(high)` (Wachiman vs Rival) | Judge 2: `gemini-4-neon(high)` (Wachiman vs Rival) |
| --- | ---: | --- | --- |
| **Cubic OSS** (`browser-use#5541`) | 1 | High **1 vs 0** · Minor 1 vs 3 · **0 vs 0 FP** | High **1 vs 1** · Minor 1 vs 2 · **0 vs 0 FP** |
| **Greptile OSS** (`infisical#10534`, `cline#14986`) | 2 | High **1 vs 2** · Minor 2 vs 3 · **0 vs 0 FP** (W caught `cline#14986` root cause rated Minor) | High **3 vs 4** · Minor 1 vs 1 · FP **1 vs 0** |
| **CodeRabbit OSS** (`biome#12083`) | 1 | High **0 vs 0** · Minor 0 vs 1 · **0 vs 0 FP** | High **0 vs 0** · Minor 0 vs 1 · **0 vs 0 FP** |
| **Pullfrog OSS** (`orpc#1983`, DeepSeek Flash) | 1 | High **0 vs 0** · Minor 0 vs 0 · Style 0 vs 1 · **0 vs 0 FP** | High **0 vs 0** · Minor 0 vs 0 · Style 0 vs 1 · **0 vs 0 FP** |

### Mode 2b: Rival-Challenge Stress Tests (4 PRs, Diagnostic Only)

| Rival (Live OSS) | Shared PRs | Judge 1: `claude-sonnet-5-5(high)` (Wachiman vs Rival) | Judge 2: `gemini-4-neon(high)` (Wachiman vs Rival) |
| --- | ---: | --- | --- |
| **Cubic OSS** (`browser-use#6477`) | 1 | High **1 vs 1** · Minor 2 vs 3 · **0 vs 0 FP** | High **2 vs 1** · Minor 1 vs 3 · **0 vs 0 FP** |
| **Greptile OSS** (`infisical#10441`, `#10501`) | 2 | High **0 vs 1** · Minor 1 vs 5 · **0 vs 0 FP** | High **0 vs 4** · Minor 1 vs 3 · **0 vs 0 FP** |
| **CodeRabbit OSS** (`fiber#5013`) | 1 | High **0 vs 0** · Minor 0 vs 2 · **0 vs 0 FP** | High **0 vs 2** · Minor 0 vs 1 · **0 vs 0 FP** |

### Wachiman Economics & Speed (All 51 PRs, Claude Max Subscription)

| Scope | PRs | API Billed | API List-Price Equiv. | Mean Equiv./PR | Total Tokens | Mean Wall Time | Mean Turns |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **All 51 PRs** | 51 | **$0.00** | **$21.39** | **$0.42** (median $0.36) | 29.15M (571K/PR) | 113.9s (1.9 min) | 23.3 |
| Mode 1 (`representative`) | 41 | $0.00 | $17.49 | $0.43 | 24.75M | 117.1s | 23.8 |
| Mode 2a (`escaped`) | 6 | $0.00 | $2.35 | $0.39 | 2.95M | 101.0s | 26.8 |
| Mode 2b (`rival-challenge`) | 4 | $0.00 | $1.56 | $0.39 | 1.45M | 99.6s | 13.5 |

*Token total (29,146,037) = uncached input (1,478) + cache write (4,409,368) + cache read (23,937,994) + output (797,197). List-price equivalents are reported by Claude Code; actual subscription billing is governed by the user's Claude plan.*

---

## Primary Judge Full Ledger & Diagnostics (`claude-sonnet-5-5(high)`)

## Mode 1: Representative Sample (41 PRs, 36 clean)

- **Distinct Important+Critical bug clusters found by any reviewer:** 6
- **Blind judge spend:** $5.43

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 41 | 64 | **4** (4 clusters) | 41 | 16 (0 FP) | **7%** | 0.00 | 100% |
| pullfrog | deepseek-v4.1-flash-1017, deepseek-v4.1-flash | 5 | 3 | **0** (0 clusters) | 2 | 1 (1 FP) | **0%** | 0.20 | 80% |
| coderabbit | oss(undisclosed) | 21 | 35 | **4** (4 clusters) | 24 | 6 (0 FP) | **12%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 9 | 6 | **1** (1 clusters) | 5 | 0 (0 FP) | **17%** | 0.00 | 100% |
| cubic | oss(undisclosed) | 9 | 15 | **0** (0 clusters) | 10 | 4 (0 FP) | **0%** | 0.00 | 100% |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Rival | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | ---: | --- | --- | --- | --- |
| pullfrog | deepseek-v4.1-flash-1017, deepseek-v4.1-flash | 5 | 0 / **+0** / -0 | 2 / +6 / -0 | 11 vs 3 | 3 (0 FP) vs 1 (1 FP) |
| coderabbit | oss(undisclosed) | 21 | 3 / **+1** / -1 | 8 / +14 / -16 | 43 vs 35 | 16 (0 FP) vs 6 (0 FP) |
| greptile | oss(undisclosed) | 9 | 0 / **+0** / -1 | 0 / +3 / -5 | 6 vs 6 | 0 (0 FP) vs 0 (0 FP) |
| cubic | oss(undisclosed) | 9 | 0 / **+0** / -0 | 2 / +8 / -8 | 11 vs 15 | 0 (0 FP) vs 4 (0 FP) |

### Per-PR transparent ledger

#### `orpc-2590` (middleapi/orpc#2590)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] The claim is true. error.ts:33-34 `ExcludeORPCErrorCode` removes every ORPCError member with the handled code 
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `orpc-2567` (middleapi/orpc#2567)
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 3 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|data-integrity] procedure-client.ts:167-173 keeps all string/number/boolean fields, so a rejected primitive `input` (valibot) 
  - [real-minor:c02|d3|cross-file-contract] The shape of data.issues changes, because object and array fields are dropped. getIssueMessage in bracket-nota
  - [real-minor:c03|d2|test-gap] No test covers the getter `message` branch (procedure-client.ts:178), and removing that line would not fail a 

#### `bunkerweb-4152` (bunkerity/bunkerweb#4152)
- **coderabbit:** 3 total (**0 High**, 2 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] Spelling preference in the changelog (British vs American English). No functional defect.
  - [real-minor:c01|d3|error-handling] bouncer.lua:641 returns true,nil,err when ngx.timer.at fails. crowdsec.lua:290-291 logs ERR but line 299 still
  - [real-minor:c04|d2|test-gap] The new test only greps the raw files and never checks that order_plugins registers crowdsec for init_workers.
- **pullfrog:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d3|logic-edge-case] bouncer.lua:633-637: SetupStream returns nil without starting a timer for an empty API_URL, live mode, or an a
  - [real-minor:c03|d2|test-gap] The stub reads SETUP_STREAM_ERR (test_crowdsec_behaviour_lua.py:86) but no test sets it, so the error branch i
- **wachiman-v2-local:** 5 total (**0 High**, 3 Minor, 2 Noise / 0 FP)
  - [real-minor:c01|d3|error-handling] Same as A-f02. crowdsec.lua:299 returns success after a timer-creation failure. The finding cites bouncer.lua:
  - [real-minor:c02|d3|logic-edge-case] Same as B-f01. In live mode the message says '1 ... poller(s) initialized' although no timer exists, and the u
  - [real-minor:c03|d2|test-gap] Same as B-f02. SETUP_STREAM_ERR is never set, so the error branch is uncovered.
  - [style-nit|d2|test-gap] The source-grep tests are brittle and partly redundant with TestInitWorkers. This is a test-design preference,
  - [style-nit|d2|other] The .relver timestamp bump has no explanation in the PR. It looks like an automated bump and is not a function

#### `bunkerweb-4153` (bunkerity/bunkerweb#4153)
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The .relver bump from 1793978604 to 1794119265 is really in the diff and unrelated to the antibot/inject fix. 
- **pullfrog:** 1 total (**0 High**, 0 Minor, 1 Noise / 1 FP)
  - [false-positive|d1|other] The suggestion repeats the change already in the diff at antibot.conf:5-10: the same `sub_filter '</head>' '</
- **coderabbit:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d2|test-gap] The spec runs actions in order. `challenge_page_renders` sets the config and `restart_stack: false`, and `chal

#### `bunkerweb-4134` (bunkerity/bunkerweb#4134)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|other] The diff does change src/deps/src/luajit/.relver (1793352408 -> 1793687717), and Makefile:508 uses ../.relver 
- **pullfrog:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `fiber-4987` (gofiber/fiber#4987)
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] The claim holds. The cursor branch at paginate.go:71-78 builds a PageInfo with no config, and the PR sets conf
- **wachiman-v2-local:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] The claim holds. The cursor-mode PageInfo gets no config (paginate.go:71-78), and NextCursorURL hardcodes "cur
  - [real-minor:c02|d4|logic-edge-case] The trace is accurate. With OffsetKey == PageKey and DefaultPage>1, the previous-at-zero URL (page_info.go:127

#### `fiber-4854` (gofiber/fiber#4854)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] Valid observation that forEachMediaRange (helpers.go) uses a single bytes.IndexByte(header, '"') with no bound

#### `fiber-4859` (gofiber/fiber#4859)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `biome-13596` (biomejs/biome#13596)
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|logic-edge-case] The claim holds. In node.rs, copy() calls val.toJSON(key), then returns String/Number/Boolean wrappers unchang
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `ast-grep-3169` (ast-grep/ast-grep#3169)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `ast-grep-3152` (ast-grep/ast-grep#3152)
- **coderabbit:** 1 total (**1 High**, 0 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d5|state-transition] The claim holds at head. `with_popped_arg_export_env` (parameterized_util.rs:412-431) pops the innermost expor
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-15551` (cline/cline#15551)
- **greptile:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-16014` (cline/cline#16014)
- **wachiman-v2-local:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|cross-file-contract] Confirmed. user-instruction-config-loader.ts:198/213 puts realpath(skill.filePath) in the candidate, while the
  - [real-minor:c02|d2|resource-leak] The diff at definitions.ts:~814 adds every enabled skill's description to the tool description with only white
- **greptile:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-15886` (cline/cline#15886)
- **wachiman-v2-local:** 1 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
  - [unverifiable|d4|api-spec-misuse] This is a speculative question, not a concrete defect. It asks whether Bun's metafile paths are relative to cw
- **greptile:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `cline-15892` (cline/cline#15892)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **greptile:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `infisical-10536` (Infisical/infisical#10536)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **greptile:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d1|test-gap] The diff adds pagination, an off-origin and repeated-page rejection, and a page cap in bitbucket-sync-fns.ts:3

#### `infisical-9289` (Infisical/infisical#9289)
- **greptile:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|cross-file-contract] selectionKey now makes selection per-environment, but the bulk copy invocation still builds secretsByEnvironme
  - [real-minor:c02|d3|state-transition] The PR removes the single-env restriction on rotation selection (OverviewPage.tsx selectableOnPage), so multi-
  - [real-minor:c03|d3|logic-edge-case] bulk-tag-dialog.tsx:111 says 'in every environment' and :156 labels environments absent from the selected targ
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `infisical-10528` (Infisical/infisical#10528)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **greptile:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] OrgGeneralAuthSection.tsx:102-103 saves bypassOrgAuthEnabled:true in a separate request before the new OIDC br

#### `infisical-10405` (Infisical/infisical#10405)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] certificate-extension-fns.ts:634 now drops 'or set it as a default on the certificate profile' from the shared
- **greptile:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `infisical-10116` (Infisical/infisical#10116)
- **wachiman-v2-local:** 2 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
  - [unverifiable|d4|api-spec-misuse] The claim depends on how CockroachDB parses a startup `options` search_path with double-quoted identifiers. Th
  - [unverifiable|d4|api-spec-misuse] It restates the same unconfirmed CockroachDB quoted-search_path concern as A-f01, anchored on the schema-confi
- **greptile:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d2|other] PamSchemaFields.tsx:78-79 changes `<TooltipTrigger>` to `asChild` around a bare `<Info />`. The v3 TooltipTrig

#### `browser-use-6623` (browser-use/browser-use#6623)
- **wachiman-v2-local:** 3 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] browser.py:232 `host.count('.') == 3` makes zoned hosts (<id>.<zone>.cdp.browser-use.com, 4 dots) return None,
  - [real-minor:c01|d2|test-gap] The zoned-host assertion was removed in tests/ci/test_rotate_proxy.py:16 alongside the behavior change instead
  - [real-minor:c02|d3|data-integrity] stats.py:175 whsec_ body class `[A-Za-z0-9+/=_-]{32,}` doesn't match URL-encoded %2B/%2F/%3D. A base64 secret 
- **cubic:** 4 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [unverifiable|d3|logic-edge-case] The claim that real bu_ keys have 40 characters after the prefix can't be proven from the repo. The only bu_ k
  - [real-minor:c03|d2|security-auth] stats.py:185 scrub_secrets keeps dict keys unscrubbed (`{k: scrub_secrets(v) ...}`). A secret used as a nested
  - [real-minor:c04|d2|test-gap] The new test only embeds secrets after `key%3D`. It has no case with a letter or digit directly before the pre
  - [real-minor:c05|d3|resource-leak] In the JWT alternative `(eyJ)[A-Za-z0-9_-]{8,}\.eyJ...` with no left boundary, a long run like 'eyJeyJ...' wit

#### `browser-use-6546` (browser-use/browser-use#6546)
- **wachiman-v2-local:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] llm/__init__.py:331 routes on hostname 'openrouter.ai' only, then builds OpenRouterProvider(api_key=...) witho
  - [real-minor:c02|d3|logic-edge-case] loop.py _wants_cache requires 'claude' in the model name for openrouter and bedrock. A Bedrock application-inf
- **cubic:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c03|d2|data-integrity] llm/__init__.py:339 reads os.environ.get('OPENROUTER_API_KEY') directly. The sibling path uses _env_key/_plain
  - [style-nit|d1|test-gap] The test deliberately ignores the run result. Its own comment says the local chat server's reply is not OpenRo

#### `browser-use-6537` (browser-use/browser-use#6537)
- **cubic:** 7 total (**0 High**, 4 Minor, 3 Noise / 0 FP)
  - [style-nit|d2|cross-file-contract] Repl is an internal class; every caller in the repo (service.py:537 and the tests) passes these options by key
  - [real-minor:c01|d3|error-handling] browser.py:1307 matches 'unavailable' as well as ' 409'. _cloud formats errors as 'HTTP {status} {detail}' (au
  - [real-minor:c02|d2|logic-edge-case] When the poll loop in browser.py exits on the deadline, it returns the old or missing exitIp as a normal resul
  - [real-minor:c03|d3|logic-edge-case] In worker._cdp_rotate an empty country '' is falsy, so the call rotates with no country. Browser.rotate_proxy 
  - [style-nit|d1|logic-edge-case] The BLOCK_PAGE regex is a heuristic that triggers an advisory hint. The case-sensitivity and missing-403 point
  - [style-nit|d2|test-gap] The test passes the callback directly to Repl, so it does not cover the Agent's has_rotate_key wiring. It is a
  - [real-minor:c04|d2|cross-file-contract] README.md:268 says a cdp_url cloud browser needs BROWSER_USE_API_KEY. The code sets CDP_ROTATE_SHIPPED=True (b
- **wachiman-v2-local:** 6 total (**0 High**, 6 Minor, 0 Noise / 0 FP)
  - [real-minor:c05|d3|error-handling] session.py _rotate_proxy catches Exception from asyncio.wait_for and formats 'rotate_proxy() failed: {e}'. A T
  - [real-minor:c01|d3|error-handling] The 'unavailable' substring match turns an HTTP 503 'Service Unavailable' (formatted at auth.py:252) into the 
  - [real-minor:c04|d2|cross-file-contract] README.md:268 says a key is required, but CDP_ROTATE_SHIPPED=True makes the keyless CDP path active. Tests ass
  - [real-minor:c06|d4|other] service.py:547 calls has_rotate_key() on every Repl build for a cdp_url cloud browser. That calls browser_use_
  - [real-minor:c07|d3|error-handling] In the wait loop of browser.py rotate_proxy, the GET poll has no error handling. After the PATCH has succeeded
  - [real-minor:c08|d4|other] worker.py:1066 calls ns['page_info'], which is the _counted wrapper (worker.py:353-376). The hint check theref

#### `n8n-47238` (n8n-io/n8n#47238)
- **cubic:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] ToolsManagerModal.vue:199 still sends the query to filterAndSearchNodes, which uses sublimeSearch with only to
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `n8n-47576` (n8n-io/n8n#47576)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **cubic:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `n8n-47572` (n8n-io/n8n#47572)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **cubic:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `n8n-47098` (n8n-io/n8n#47098)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **cubic:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `n8n-45512` (n8n-io/n8n#45512)
- **cubic:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|test-gap] Valid. In the test with limit 5, six copies of id-1 followed by distinct ids, the old parser aborts at the six
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `n8n-47543` (n8n-io/n8n#47543)
- **cubic:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `agent-orchestrator-10731` (OrchestratorInc/agent-orchestrator#10731)
- **coderabbit:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] workspace.go:366-371 Create ignores cfg.BaseRef and re-resolves with fetch=true (fetchConfiguredBaseBestEffort
  - [real-important:c02|d4|logic-edge-case] fetchConfiguredBaseBestEffort treats 'release/main' with no 'release' remote as origin + branch and fetches re
- **wachiman-v2-local:** 4 total (**1 High**, 2 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d3|cross-file-contract] resolveWorkspaceRootRefs now calls fetchConfiguredBaseBestEffort (workspace.go:685) after the manager has alre
  - [style-nit|d1|test-gap] This asks the author to confirm that removing the manager's fetch throttling was intended. The removal is the 
  - [real-minor:c01|d3|cross-file-contract] This is the same double fetch (manager 5s, then adapter 5s) on Create and the workspace root. Create ignores c
  - [real-important:c02|d4|logic-edge-case] This is the same mismatch between the fetched tracking ref and the resolver's candidate list. For release/2026

#### `agent-orchestrator-11140` (OrchestratorInc/agent-orchestrator#11140)
- **wachiman-v2-local:** 4 total (**0 High**, 1 Minor, 3 Noise / 0 FP)
  - [style-nit|d1|other] Comment-length convention complaint (service.go:2334-2340, background.go:115-116, errors.go:164-166). No funct
  - [style-nit|d1|test-gap] Complains about a new test file instead of extending service_test.go. This is a test organization preference a
  - [style-nit|d2|test-gap] The new background test overlaps the edited assertion in TestAsyncErrorChainAndRecordedStack (sentryobs_test.g
  - [real-minor:c01|d4|cross-file-contract] Verified. withAPICause now sets Cause. apierr.Error.Unwrap returns Cause (apierr.go:69-74), and ErrorType retu
- **coderabbit:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d4|logic-edge-case] Verified. RestoreWithSettings passes the mapped error to recordRestored (service.go:1332), and actionErrorText
  - [real-minor:c01|d4|data-integrity] Verified. A mapped SPAWN_* error returned to the tracker intake now carries a Cause (service.go:2630). Capture

#### `agent-orchestrator-10855` (OrchestratorInc/agent-orchestrator#10855)
- **coderabbit:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] The edit handler (CloudSessionChatSurface.tsx:1244-1251) replaces text and deletes content and fromAside but n
  - [real-minor:c02|d4|logic-edge-case] orderedTurns is the Map insertion order (1633, with turns set at 1256-1271). On a partial window that begins a
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d4|state-transition] The ref at 3176-3177 resets only when the stopped turn id changes, and clientMessageId feeds sendSessionMessag

#### `agent-orchestrator-10494` (OrchestratorInc/agent-orchestrator#10494)
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|async-concurrency] BotSessionList.tsx:35-40 `open` only compares `click === latestClick.current`. Nothing bumps the counter on un
- **wachiman-v2-local:** 3 total (**0 High**, 1 Minor, 2 Noise / 0 FP)
  - [real-minor:c01|d3|async-concurrency] Same root cause as A-f01. The delayed `.then` navigate in BotSessionList.tsx has no unmount cancellation, so a
  - [style-nit|d1|other] The diff does leave the original useBotLastMessage docblock directly above the new botLastMessageQueryOptions 
  - [style-nit|d1|other] AGENTS.md:100 says not to add code comments and to keep any essential one to a single short line. The PR adds 

#### `agent-orchestrator-11142` (OrchestratorInc/agent-orchestrator#11142)
- **wachiman-v2-local:** 5 total (**0 High**, 2 Minor, 3 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] SessionFileExplorer.tsx:304 filterShown = !toolbarRow || filterOpen || filter !== ""; onBlur sets filterOpen=f
  - [real-minor:c02|d2|logic-edge-case] WorkspaceReviewPane.tsx:1103-1104 use fixed w-11/w-9 at text-xs. Counts of about 6+ digits for additions or 5+
  - [style-nit|d1|other] Stale comment wording only; no behavioral defect.
  - [style-nit|d2|other] Design-system and convention preference (raw buttons, height override on Input). It causes no functional defec
  - [style-nit|d1|other] The misplaced comment and the no-op fragment are visible in the diff. Cosmetic only.
- **coderabbit:** 3 total (**0 High**, 2 Minor, 1 Noise / 0 FP)
  - [style-nit|d2|other] The fallback header at line ~897 shows only the status, and it did so before this PR. Adding stats for visual 
  - [real-minor:c02|d2|logic-edge-case] Same fixed-width overflow mechanism as A-f02: w-9 deletions and w-11 additions columns do not grow with large 
  - [real-minor:c03|d2|state-transition] The onKeyDown Escape handler clears the filter and sets filterOpen=false, so the focused input unmounts and th

#### `agent-orchestrator-11242` (OrchestratorInc/agent-orchestrator#11242)
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|state-transition] worker-search-bar.tsx `end` only sets open=false and the bar is removed from the header without `bar.current?.
- **coderabbit:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c02|d4|logic-edge-case] Mechanism is real: useArchivedSessions.ts:227 marks a stream done at ARCHIVE_SEARCH_LIMIT=1000, and worker-boa
  - [style-nit|d1|other] Asks to remove explanatory comments. This is a style preference with no functional defect, and the surrounding

#### `agent-orchestrator-11089` (OrchestratorInc/agent-orchestrator#11089)
- **coderabbit:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d2|other] The size-icon-* rule covers icon components. design-system-guard.test.ts:67-70 only flags icons imported from 
- **wachiman-v2-local:** 2 total (**0 High**, 1 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] WorkerUpdates.tsx:413-414 renders a 16px AgentAvatar, or a 14px Bot (size-icon-sm) before the provider is know
  - [style-nit|d1|other] This is a comment-verbosity complaint with no functional defect. The claimed mid-sentence break in the JSDoc i

#### `agent-orchestrator-10130` (OrchestratorInc/agent-orchestrator#10130)
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] This is a bundle of two claims in one finding. (1) The Unicode claim has a real root cause but a wrong example

#### `agent-orchestrator-11230` (OrchestratorInc/agent-orchestrator#11230)
- **coderabbit:** 7 total (**1 High**, 4 Minor, 1 Noise / 0 FP)
  - [real-minor:c01|d3|state-transition] _layout.tsx:126-144: ready depends only on themeSettings, so when theme is in sync storage but sections key is
  - [unverifiable|d3|api-spec-misuse] Whether expo-image's disk cache serves stale avatars depends on library cache behavior that is not in the repo
  - [real-minor:c02|d4|async-concurrency] boardSectionsStore.ts:64-66 calls setSyncItem(raw) after the await without checking changedSinceLoad (line 70)
  - [real-important:c03|d4|error-handling] boardSnapshot.ts:113 discards removeSyncItem's boolean. syncStorage.ts:60-69 returns false on a thrown delete,
  - [real-minor:c04|d4|data-integrity] The saver's write (boardSnapshot.ts:146-150) ignores setSyncItem's false result and then writes AsyncStorage. 
  - [real-minor:c05|d4|logic-edge-case] themeStore.ts:79-86: if only one key reached sync storage (the other AsyncStorage read threw, so no backfill),
  - [style-nit|d1|other] This only asks for a shorter comment, which is a style preference with no defect.
- **wachiman-v2-local:** 5 total (**2 High**, 2 Minor, 1 Noise / 0 FP)
  - [real-important:c06|d4|data-integrity] ArtifactPoster.tsx now uses cachePolicy="memory-disk" for authenticated artifact thumbnails. A grep of package
  - [real-minor:c07|d4|async-concurrency] boardSnapshot.ts:131-132: loadBoard writes the sync copy after an await with no check against a forget that ra
  - [real-minor:c08|d3|logic-edge-case] Backfill only runs when raw != null (themeStore.ts:28,51) and readThemeSettingsSync returns null when both key
  - [style-nit|d1|other] loadBoardSync and hasSyncStorage are indeed unused (grep finds only their definitions), but dead exports are n
  - [real-important:c03|d4|error-handling] Same mechanism as A-f04: forgetBoard ignores removeSyncItem's false (boardSnapshot.ts:113). forgetAll sees no 

#### `agent-orchestrator-11015` (OrchestratorInc/agent-orchestrator#11015)
- **wachiman-v2-local:** 5 total (**1 High**, 3 Minor, 1 Noise / 0 FP)
  - [real-important:c01|d3|error-handling] useCloudConversation.ts cancelQueuedTurn only throws when awaitQueuedOutcome returns "delivered"; after the 90
  - [style-nit|d2|other] The diff removes the steer button and its tests, and the new tests assert its absence, so the removal is delib
  - [real-minor:c02|d3|resource-leak] awaitQueuedOutcome has no abort or unmount check, so it keeps polling loadEvents for up to 90 s after navigati
  - [real-minor:c05|d3|logic-edge-case] conversation.ts compares Date.parse(event.createdAt), the server clock, with Date.now(), the device clock. Clo
  - [real-minor:c03|d4|state-transition] The diff removes a steering turn from queuedConversationMessages (timelineModel.ts:62), but queuedTurnIds stil
- **coderabbit:** 4 total (**1 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d4|state-transition] The snapshot memo in useCloudConversation has no time dependency and `now` is never passed, so steering expiry
  - [real-minor:c02|d3|resource-leak] The polling loop is not cancelled on teardown. A late failure can also reach the screen's Alert.alert in the p
  - [real-minor:c06|d2|logic-edge-case] On timeout, promoteQueuedTurn throws couldNotSteer("The agent didn't answer in time"), which appends "It's bac
  - [real-important:c01|d3|error-handling] Same root cause as A-f01. After a pending delete times out, undefined falls through and the action resolves as

#### `agent-orchestrator-9539` (OrchestratorInc/agent-orchestrator#9539)
- **wachiman-v2-local:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|test-gap] timestamps/representation.go:57 runs `DELETE FROM change_log WHERE seq>?` for rows added during the rewrite an
  - [real-minor:c02|d3|resource-leak] The review and comment insert/delete triggers are row-level, and the payload comes only from the pr row. pr_st
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c03|d4|logic-edge-case] pr_comment_cdc_update omits `resolved`, and pr.sql:259 does count unresolved comments in the summary. However,

#### `agent-orchestrator-9406` (OrchestratorInc/agent-orchestrator#9406)
- **coderabbit:** 2 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|data-integrity] refStamp (pr_conflicts.go ~L172-182) watches only packed-refs, common and own-worktree FETCH_HEAD, and the tar
  - [real-minor:c02|d4|error-handling] gitCommitExists (workspace_files.go:986-989) turns any error into false. headExists then caches the result as 
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|data-integrity] Same root cause as A-f01. The negative head cache is keyed on a stamp that omits refs/remotes/origin/<pr-branc

### Wachiman cost, turns, and latency

- **Mean / Median cost per PR:** $0.43 / $0.36 (Patrol $0.27 · Squad $0.13 · Verifier $0.03)
- **Cost per Important+Critical bug caught:** $4.37
- **Mean turns / wall time:** 25.9 turns/PR · 117s/PR (1.9 min/PR)
- **Tiers:** light=19, standard=9, exhaustive=13 · **Verifier drops:** 6 · **Partial runs:** 0

### Where wachiman-v2-local catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `error-handling` | 2 | 2 | 0 | 100% |
| Defect class | `state-transition` | 1 | 0 | 1 | 0% |
| Defect class | `cross-file-contract` | 1 | 0 | 1 | 0% |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Defect class | `data-integrity` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 5 | 3 | 2 | 60% |
| Evidence location | `same-file-outside-diff` | 1 | 1 | 0 | 100% |
| Difficulty | `d4` | 4 | 3 | 1 | 75% |
| Difficulty | `d5` | 1 | 0 | 1 | 0% |
| Difficulty | `d3` | 1 | 1 | 0 | 100% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `ast-grep-3152` | real-important | 5/5 | `state-transition` | `cross-file` | coderabbit | The claim holds at head. `with_popped_arg_export_env` (parameterized_util.rs:412-431) pops the innermost export env, so a forwarded param like `matches X` inside `inner`'s bound `Y` resolves to the OUTER call's export env E0. `match_bound_rule` (l.306) then writes `A=1` into E0 via `export_vars`. When `inner`'s `regex ^g` fails afterwards, the `All`/`Any` Cow-env restore does not touch E0, because it lives on the thread-local stack. The `A=1` leak survives, so the second `Any` branch `matches X2` clones E0 (l.304) and conflicts on `A`, producing a false negative. Before the change, the forwarded export went to the inner env (the last on the stack), and that env was discarded on failure. The leak already existed for non-nested `any(all(matches X, regex), matches X2)`, but this PR extends it to nested forwarding. Impact is a wrong match result in a narrow, contrived scenario. |
| `infisical-9289` | real-important | 4/5 | `cross-file-contract` | `cross-file` | greptile | selectionKey now makes selection per-environment, but the bulk copy invocation still builds secretsByEnvironment/names (OverviewPage.tsx:1955-1964), and getInvocationCopySelection (copySecrets.utils.ts:249-266) selects by name only (names.has(secret.name)) across the chosen source environment. Selecting FOO@dev and BAR@prod and copying from dev also checks BAR@dev, which was never selected, so unselected secrets can be copied to the destination. Before this PR, selection was by name for all environments, so the mismatch is new. |

## Mode 2a: Target - Post-Merge Escaped Bugs (6 PRs, zero bot bias)

- **Distinct Important+Critical bug clusters found by any reviewer:** 3
- **Blind judge spend:** $0.85

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 6 | 7 | **2** (2 clusters) | 3 | 2 (0 FP) | **29%** | 0.00 | 100% |
| pullfrog | DeepSeek Flash | 1 | 1 | **0** (0 clusters) | 0 | 1 (0 FP) | **0%** | 0.00 | 100% |
| cubic | oss(undisclosed) | 1 | 3 | **0** (0 clusters) | 3 | 0 (0 FP) | **0%** | 0.00 | n/a |
| greptile | oss(undisclosed) | 2 | 5 | **2** (2 clusters) | 3 | 0 (0 FP) | **40%** | 0.00 | n/a |
| coderabbit | oss(undisclosed) | 1 | 1 | **0** (0 clusters) | 1 | 0 (0 FP) | **0%** | 0.00 | 100% |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Rival | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | ---: | --- | --- | --- | --- |
| pullfrog | DeepSeek Flash | 1 | 0 / **+0** / -0 | 0 / +0 / -0 | 0 vs 1 | 0 (0 FP) vs 1 (0 FP) |
| cubic | oss(undisclosed) | 1 | 0 / **+1** / -0 | 1 / +0 / -2 | 2 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| greptile | oss(undisclosed) | 2 | 1 / **+0** / -1 | 0 / +1 / -3 | 5 vs 5 | 2 (0 FP) vs 0 (0 FP) |
| coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +0 / -1 | 0 vs 1 | 0 (0 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `biome-11524` (biomejs/biome#11524) [escaped]
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

#### `orpc-1983` (middleapi/orpc#1983) [escaped]
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **pullfrog:** 1 total (**0 High**, 0 Minor, 1 Noise / 0 FP)
  - [style-nit|d1|other] The finding asks for a docs sentence and does not point to a defect. The PR deliberately stops rejecting optio

#### `browser-use-5541` (browser-use/browser-use#5541) [escaped]
- **wachiman-v2-local:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|logic-edge-case] serializer.py:1038 runs for every node.is_interactive, not only image-only parents. The image_* string is appe
  - [real-minor:c02|d1|test-gap] The single test only asserts that the src filename appears. It does not cover the alt/title/aria-label branche
- **cubic:** 3 total (**0 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c02|d1|test-gap] Same test-coverage gap as A-f02. The test covers only a plain URL and its filename, and none of the query stri
  - [real-minor:c03|d2|data-integrity] In normalize_src, a src like '?token=abc' gives path_without_query == ''. rsplit then returns '', so the `or c
  - [real-minor:c04|d3|logic-edge-case] collect() stops early only after 3 contexts are found. When there are fewer, it walks the whole subtree, inclu

#### `infisical-10534` (Infisical/infisical#10534) [escaped]
- **greptile:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|async-concurrency] fns.ts:28 uses Math.max(1, ceil(exp - now)), so a token past exp gets a fresh 1s key. The jwt verify happens b
  - [real-important:c02|d3|state-transition] service.ts:515 claims the replay key, then recordIdentityLastLoginDebounced (534) and issueIdentityAccessToken
  - [real-minor:c03|d2|test-gap] The new tests call only claimOidcTokenUse. Nothing exercises the login wiring (claim placement after the polic
- **wachiman-v2-local:** 2 total (**1 High**, 0 Minor, 1 Noise / 0 FP)
  - [real-important:c02|d3|state-transition] Same root cause as A-f02. The claim at service.ts:515 is not released if recordIdentityLastLoginDebounced or i
  - [style-nit|d3|other] This is mostly a design walkthrough that concludes the per-root-org key is intended (the upgrade note says so)

#### `cline-14986` (cline/cline#14986) [escaped]
- **greptile:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d4|async-concurrency] sdk-interaction-coordinator.ts:250-260 leaves pendingAskResolve set across `await deliverAttachments`. SdkCont
  - [real-minor:c02|d4|data-integrity] sdk-followup-coordinator.ts:93-99 sends resolvedPrompt, which has the @mention expansion. Core echoes that pro
- **wachiman-v2-local:** 3 total (**0 High**, 2 Minor, 1 Noise / 0 FP)
  - [real-minor:c03|d4|state-transition] Confirmed. SdkController.ts:1567-1576 sets the phase to streaming and posts state before `followups.askRespons
  - [real-minor:c01|d3|async-concurrency] Same root cause as A-f01: the resolver is not claimed before the await at sdk-interaction-coordinator.ts:253. 
  - [style-nit|d3|other] The answer text appears both as the ask_question tool result and in the steered message. This is a deliberate,

#### `biome-12083` (biomejs/biome#12083) [escaped]
- **coderabbit:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d3|logic-edge-case] The claim is true. The static branch in no_iterator_property.rs compares `token.text_trimmed()` with `__iterat
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)

### Wachiman cost, turns, and latency

- **Mean / Median cost per PR:** $0.39 / $0.28 (Patrol $0.20 · Squad $0.17 · Verifier $0.02)
- **Cost per Important+Critical bug caught:** $1.17
- **Mean turns / wall time:** 28.3 turns/PR · 101s/PR (1.7 min/PR)
- **Tiers:** light=3, exhaustive=3 · **Verifier drops:** 0 · **Partial runs:** 0

### Where wachiman-v2-local catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `logic-edge-case` | 1 | 1 | 0 | 100% |
| Defect class | `state-transition` | 1 | 1 | 0 | 100% |
| Defect class | `async-concurrency` | 1 | 0 | 1 | 0% |
| Evidence location | `same-file-outside-diff` | 2 | 2 | 0 | 100% |
| Evidence location | `cross-file` | 1 | 0 | 1 | 0% |
| Difficulty | `d3` | 2 | 2 | 0 | 100% |
| Difficulty | `d4` | 1 | 0 | 1 | 0% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `cline-14986` | real-important | 4/5 | `async-concurrency` | `cross-file` | greptile | sdk-interaction-coordinator.ts:250-260 leaves pendingAskResolve set across `await deliverAttachments`. SdkController.askResponse (1567-1576) has already set phase to streaming, so a second text-only submit finds the same resolver and resolves the question at once. The first submission then fails isCurrent() (followup-coordinator:84), returns without sending, and the line-256 check returns true, so its attachments are silently dropped. |

## Mode 2b: Target - Rival-Challenge P0/P1 Stress Tests (4 PRs, diagnostic only)

- **Distinct Important+Critical bug clusters found by any reviewer:** 2
- **Blind judge spend:** $0.79

### Signal vs Noise breakdown (never compare raw finding counts)

| Tool | Disclosed Model / Plan | PRs | Total Findings | **High (Crit+Imp)** | Mid-Low (Minor) | Noise (Style+FP) | High Signal % | FP / PR | Clean-PR 0-FP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wachiman-v2-local | wachiman@2.0.0-beta.4(sonnet-5-5,local-lsp) | 4 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | 100% |
| coderabbit | oss(undisclosed) | 1 | 3 | **0** (0 clusters) | 2 | 0 (0 FP) | **0%** | 0.00 | 100% |
| greptile | oss(undisclosed) | 2 | 7 | **1** (1 clusters) | 5 | 1 (0 FP) | **14%** | 0.00 | 100% |
| cubic | oss(undisclosed) | 1 | 4 | **1** (1 clusters) | 3 | 0 (0 FP) | **25%** | 0.00 | n/a |

### Head-to-head: High vs Mid-Low vs Noise (paired on shared PRs)

| Rival | Rival Model / Plan | Shared PRs | High (Shared / W-Only / R-Only) | Mid-Low (Shared / W-Only / R-Only) | Total Findings (W vs R) | Noise: Style+FP (W vs R) |
| --- | --- | ---: | --- | --- | --- | --- |
| coderabbit | oss(undisclosed) | 1 | 0 / **+0** / -0 | 0 / +0 / -2 | 0 vs 3 | 0 (0 FP) vs 0 (0 FP) |
| greptile | oss(undisclosed) | 2 | 0 / **+0** / -1 | 0 / +1 / -5 | 1 vs 7 | 0 (0 FP) vs 1 (0 FP) |
| cubic | oss(undisclosed) | 1 | 1 / **+0** / -0 | 1 / +1 / -2 | 3 vs 4 | 0 (0 FP) vs 0 (0 FP) |

### Per-PR transparent ledger

#### `fiber-5013` (gofiber/fiber#5013) [rival-challenge]
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **coderabbit:** 3 total (**0 High**, 2 Minor, 0 Noise / 0 FP)
  - [unverifiable|d5|api-spec-misuse] Depends on fasthttp v1.82.0 internals (header bytes flushed before the stream body is read when headers exceed
  - [real-minor:c01|d5|async-concurrency] hooks.go:455-462 snapshots the pre-shutdown hooks before running them, so a hook that shutdown.go:96 registers
  - [real-minor:c02|d5|async-concurrency] OnPreShutdown and OnPostShutdown are registered by two separate calls. A full shutdown would have to start and

#### `infisical-10441` (Infisical/infisical#10441) [rival-challenge]
- **wachiman-v2-local:** 1 total (**0 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-minor:c01|d4|async-concurrency] token-provider.ts:110-113 invalidate() clears only cachedToken/expiresAtSeconds, not `pending` (line 91-93). A
- **greptile:** 2 total (**1 High**, 1 Minor, 0 Noise / 0 FP)
  - [real-important:c02|d4|state-transition] organization-store.ts:76-91 findOldestRootOrgId derives the binding ID from the oldest existing root org on ev
  - [real-minor:c03|d2|other] The Homelab branch in UpgradeGate.tsx returns before the gates that capture PaywallViewed and PaywallUpgradeCl

#### `infisical-10501` (Infisical/infisical#10501) [rival-challenge]
- **wachiman-v2-local:** 0 total (**0 High**, 0 Minor, 0 Noise / 0 FP)
- **greptile:** 5 total (**0 High**, 4 Minor, 1 Noise / 0 FP)
  - [style-nit|d2|security-auth] organization-router.ts:380-389 logs VIEW_AUDIT_LOGS only for the list route at offset 0, so a page view is alr
  - [real-minor:c01|d3|data-integrity] audit-log-clickhouse-dal.ts countMatches (about line 324) reads `FROM ${tableName}` without FINAL. The same fi
  - [real-minor:c02|d3|logic-edge-case] withinAuditLogDateRange (organization-router.ts) only validates when both startDate and endDate are present. T
  - [real-minor:c03|d2|security-auth] auditLogFilterFields has unbounded z.string() for projectId, environment, secretKey, actor and eventMetadata. 
  - [real-minor:c04|d3|cross-file-contract] $prepareAuditLogRead checks PlanFeature.AuditLogs for the new count read path. CODE_QUALITY.md (~lines 300-350

#### `browser-use-6477` (browser-use/browser-use#6477) [rival-challenge]
- **wachiman-v2-local:** 3 total (**1 High**, 2 Minor, 0 Noise / 0 FP)
  - [real-important:c01|d3|cross-file-contract] tests/ci/test_compat.py:1224 stubs `mcp._execute = lambda code: ...` with no `buffer` kwarg, but _run_cell (cl
  - [real-minor:c02|d2|test-gap] The PR adds the 50 s reply, wait-with-'' path, BUSY path and new telemetry kinds, and adds no tests for them. 
  - [real-minor:c03|d4|async-concurrency] _exec_reply reads cell.new_output() (line 676) before checking cell.done.is_set() (677). A cell that finishes 
- **cubic:** 4 total (**1 High**, 3 Minor, 0 Noise / 0 FP)
  - [real-minor:c04|d3|resource-leak] The cell's StringIO buffer keeps all output for the life of the cell, and new_output() only advances an offset
  - [real-minor:c05|d3|async-concurrency] A new non-empty call starts a second exec thread while the earlier cell still uses the shared namespace and br
  - [real-minor:c02|d2|test-gap] test_telemetry.py:730 replaces the code:'' case with code:5. Empty code is now a valid 'wait' call, so it is n
  - [real-important:c01|d3|cross-file-contract] Same root cause as A-f01: the test_compat.py _execute stub takes only `code`, but cli_mcp.py:706 passes `buffe

### Wachiman cost, turns, and latency

- **Mean / Median cost per PR:** $0.39 / $0.39 (Patrol $0.27 · Squad $0.09 · Verifier $0.03)
- **Cost per Important+Critical bug caught:** $1.56
- **Mean turns / wall time:** 16 turns/PR · 100s/PR (1.7 min/PR)
- **Tiers:** exhaustive=1, standard=3 · **Verifier drops:** 1 · **Partial runs:** 0

### Where wachiman-v2-local catches vs misses (Important+Critical clusters)

| Dimension | Bucket | Total | Wachiman Caught | Wachiman Missed | Catch Rate |
| --- | --- | ---: | ---: | ---: | ---: |
| Defect class | `state-transition` | 1 | 0 | 1 | 0% |
| Defect class | `cross-file-contract` | 1 | 1 | 0 | 100% |
| Evidence location | `cross-file` | 2 | 1 | 1 | 50% |
| Difficulty | `d4` | 1 | 0 | 1 | 0% |
| Difficulty | `d3` | 1 | 1 | 0 | 100% |

### Top missed Important+Critical bugs (actionable backlog)

| Case | Verdict | Diff | Class | Evidence | Caught By | Mechanism |
| --- | --- | ---: | --- | --- | --- | --- |
| `infisical-10441` | real-important | 4/5 | `state-transition` | `cross-file` | greptile | organization-store.ts:76-91 findOldestRootOrgId derives the binding ID from the oldest existing root org on every exchange. Deleting that org makes the next exchange send a different org ID, so a license already locked to the old ID is refused (license_instance_mismatch). The binding is not stable across org deletion; this is plausible on multi-org instances. |

## Cross-Family Judge Verification

- **Primary judge:** `claude-sonnet-5-5(high)` · **Second judge:** `gemini-4-neon(high)`
- **Coverage:** 51 cases, 158 paired findings
- **Agreement:** High-vs-non-High **70%** · Real-vs-Noise **89%** · Exact verdict **54%**

| Case | Finding | Tool | Primary | Second Judge | Agreement | Primary vs Second Rationale |
| --- | --- | --- | --- | --- | --- | --- |
| `bunkerweb-4152` | `C-f04` | wachiman-v2-local | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The source-grep tests are brittle and partly redundant with TestInitWorkers. Thi // tests/unit/common/test_crowdsec_stream_reload.py:41-48 greps raw Lua text for th |
| `bunkerweb-4152` | `C-f05` | wachiman-v2-local | `style-nit` | `false-positive` | `both-noise` | The .relver timestamp bump has no explanation in the PR. It looks like an automa // False positive caused by a git archive export-subst artifact rather than a PR ch |
| `bunkerweb-4153` | `A-f01` | wachiman-v2-local | `style-nit` | `false-positive` | `both-noise` | The .relver bump from 1793978604 to 1794119265 is really in the diff and unrelat // src/deps/src/luajit/.gitattributes:1 sets '/.relver export-subst', which causes  |
| `bunkerweb-4153` | `B-f01` | pullfrog | `false-positive` | `style-nit` | `both-noise` | The suggestion repeats the change already in the diff at antibot.conf:5-10: the  // src/common/gen/Templator.py:556-560 and 809-813 render templates with lstrip_blo |
| `bunkerweb-4153` | `C-f01` | coderabbit | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The spec runs actions in order. `challenge_page_renders` sets the config and `re // tests/core/inject.yml:33-40 omits config on challenge_page_not_injected, relying |
| `bunkerweb-4134` | `A-f01` | wachiman-v2-local | `real-minor` | `false-positive` | `disagree-real-vs-noise` | The diff does change src/deps/src/luajit/.relver (1793352408 -> 1793687717), and // src/deps/src/luajit/.gitattributes:1 configures `/.relver export-subst`, so `git |
| `fiber-4987` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | The claim holds. The cursor-mode PageInfo gets no config (paginate.go:71-78), an // middleware/paginate/page_info.go:157-159 still hardcodes "cursor" and "limit" in |
| `ast-grep-3152` | `A-f01` | coderabbit | `real-important` | `real-important` | `exact` | The claim holds at head. `with_popped_arg_export_env` (parameterized_util.rs:412 // Verified in code: in crates/config/src/rule/parameterized_util.rs:295-307 and 41 |
| `cline-15886` | `A-f01` | wachiman-v2-local | `unverifiable` | `false-positive` | `both-noise` | This is a speculative question, not a concrete defect. It asks whether Bun's met // Speculative question with a factually false premise. Running Bun.build({ entrypo |
| `infisical-9289` | `A-f01` | greptile | `real-important` | `real-important` | `exact` | selectionKey now makes selection per-environment, but the bulk copy invocation s // OverviewPage.tsx:732 now builds selectedEntries per (kind, name, environment) vi |
| `infisical-9289` | `A-f02` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | The PR removes the single-env restriction on rotation selection (OverviewPage.ts // OverviewPage.tsx:729-731 removes the (single \|\| entries[0].kind !== "rotation")  |
| `infisical-10528` | `B-f01` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | OrgGeneralAuthSection.tsx:102-103 saves bypassOrgAuthEnabled:true in a separate  // OrgGeneralAuthSection.tsx:102-104,151-152,224-229 and enforcement.tsx:174-176,20 |
| `infisical-10116` | `A-f01` | wachiman-v2-local | `unverifiable` | `false-positive` | `both-noise` | The claim depends on how CockroachDB parses a startup `options` search_path with // Speculative question rather than a proven defect, and factually refuted by Cockr |
| `infisical-10116` | `A-f02` | wachiman-v2-local | `unverifiable` | `false-positive` | `both-noise` | It restates the same unconfirmed CockroachDB quoted-search_path concern as A-f01 // Duplicate of A-f01's speculative concern attached to pam-account-schemas.ts:246  |
| `infisical-10116` | `B-f01` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | PamSchemaFields.tsx:78-79 changes `<TooltipTrigger>` to `asChild` around a bare  // PamSchemaFields.tsx:78-80 changes <TooltipTrigger> to <TooltipTrigger asChild><I |
| `browser-use-6623` | `A-f01` | wachiman-v2-local | `real-minor` | `unverifiable` | `disagree-real-vs-noise` | browser.py:232 `host.count('.') == 3` makes zoned hosts (<id>.<zone>.cdp.browser // browser_use/browser/browser.py:232 adds host.count('.') == 3 alongside updating  |
| `browser-use-6623` | `A-f03` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | stats.py:175 whsec_ body class `[A-Za-z0-9+/=_-]{32,}` doesn't match URL-encoded // browser_use/telemetry/stats.py:173 explicitly targets URL-encoded contexts (test |
| `browser-use-6623` | `B-f01` | cubic | `unverifiable` | `real-minor` | `disagree-real-vs-noise` | The claim that real bu_ keys have 40 characters after the prefix can't be proven // browser_use/telemetry/stats.py:175 requires `{43,}` characters after `bu_` or `b |
| `browser-use-6623` | `B-f02` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | stats.py:185 scrub_secrets keeps dict keys unscrubbed (`{k: scrub_secrets(v) ... // browser_use/telemetry/stats.py:185 returns `{k: scrub_secrets(v) for k, v in val |
| `browser-use-6623` | `B-f03` | cubic | `real-minor` | `false-positive` | `disagree-real-vs-noise` | The new test only embeds secrets after `key%3D`. It has no case with a letter or // Factually incorrect. tests/ci/test_telemetry.py:2661 wraps every secret in `f'ke |
| `browser-use-6623` | `B-f04` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | In the JWT alternative `(eyJ)[A-Za-z0-9_-]{8,}\.eyJ...` with no left boundary, a // The new JWT alternative `(eyJ)[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0- |
| `browser-use-6546` | `B-f01` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | llm/__init__.py:339 reads os.environ.get('OPENROUTER_API_KEY') directly. The sib // browser_use/llm/__init__.py:339 uses os.environ.get('OPENROUTER_API_KEY') direct |
| `browser-use-6546` | `B-f02` | cubic | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The test deliberately ignores the run result. Its own comment says the local cha // tests/ci/test_llm.py:1281 discards the return value of await run(build_agent(rou |
| `browser-use-6537` | `A-f01` | cubic | `style-nit` | `real-minor` | `disagree-real-vs-noise` | Repl is an internal class; every caller in the repo (service.py:537 and the test // browser_use/repl/session.py:325-328 inserts rotate_proxy and rotate_proxy_cdp be |
| `browser-use-6537` | `A-f02` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | browser.py:1307 matches 'unavailable' as well as ' 409'. _cloud formats errors a // browser_use/browser/browser.py:1307 checks `' 409' in str(e) or 'unavailable' in |
| `browser-use-6537` | `A-f05` | cubic | `style-nit` | `real-important` | `disagree-high-vs-other` | The BLOCK_PAGE regex is a heuristic that triggers an advisory hint. The case-sen // browser_use/repl/worker.py:1050-1054 defines BLOCK_PAGE without re.I (matching o |
| `browser-use-6537` | `A-f06` | cubic | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The test passes the callback directly to Repl, so it does not cover the Agent's  // tests/ci/test_rotate_proxy.py:114-127 says 'with a key the parent's API call ans |
| `browser-use-6537` | `B-f02` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | The 'unavailable' substring match turns an HTTP 503 'Service Unavailable' (forma // browser_use/browser/browser.py:1307 matches `' 409' in str(e) or 'unavailable' i |
| `browser-use-6537` | `B-f04` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | service.py:547 calls has_rotate_key() on every Repl build for a cdp_url cloud br // browser_use/agent/service.py:547 calls self.browser.has_rotate_key() on every Re |
| `browser-use-6537` | `B-f06` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | worker.py:1066 calls ns['page_info'], which is the _counted wrapper (worker.py:3 // browser_use/repl/worker.py:1066 calls ns['page_info']() inside _rotate_hint() at |
| `browser-use-5541` | `A-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | serializer.py:1038 runs for every node.is_interactive, not only image-only paren // serializer.py:1038-1044 attaches _get_child_image_context() to every node.is_int |
| `browser-use-5541` | `B-f02` | cubic | `real-minor` | `real-important` | `disagree-high-vs-other` | In normalize_src, a src like '?token=abc' gives path_without_query == ''. rsplit // In serializer.py:931-932, normalize_src computes path_without_query = clean_src. |
| `infisical-10534` | `A-f01` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | fns.ts:28 uses Math.max(1, ceil(exp - now)), so a token past exp gets a fresh 1s // JWT exp is verified in identity-oidc-auth-service.ts:255,348 before awaited DB l |
| `infisical-10534` | `A-f02` | greptile | `real-important` | `real-important` | `exact` | service.ts:515 claims the replay key, then recordIdentityLastLoginDebounced (534 // identity-oidc-auth-service.ts:515-520 claims the OIDC replay key before awaiting |
| `infisical-10534` | `B-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Same root cause as A-f02. The claim at service.ts:515 is not released if recordI // Same root cause as A-f02: identity-oidc-auth-service.ts:515 writes the replay ke |
| `infisical-10534` | `B-f02` | wachiman-v2-local | `style-nit` | `false-positive` | `both-noise` | This is mostly a design walkthrough that concludes the per-root-org key is inten // Org-wide (rootOrgId) scoping of the replay key without identityId is explicitly  |
| `cline-14986` | `A-f01` | greptile | `real-important` | `real-important` | `exact` | sdk-interaction-coordinator.ts:250-260 leaves pendingAskResolve set across `awai // SdkController.ts:1567-1575 sets turn phase to "streaming" and posts state before |
| `cline-14986` | `A-f02` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | sdk-followup-coordinator.ts:93-99 sends resolvedPrompt, which has the @mention e // sdk-followup-coordinator.ts:83,93-99 resolves context mentions (parseMentions in |
| `cline-14986` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | Confirmed. SdkController.ts:1567-1576 sets the phase to streaming and posts stat // SdkController.ts:1567-1576 sets turnStateTracker to "streaming" and posts state  |
| `cline-14986` | `B-f02` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | Same root cause as A-f01: the resolver is not claimed before the await at sdk-in // Same root cause as A-f01: sdk-interaction-coordinator.ts:250-260 leaves pendingA |
| `cline-14986` | `B-f03` | wachiman-v2-local | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The answer text appears both as the ask_question tool result and in the steered  // Verified in code: sdk-interaction-coordinator.ts:261,284 resolves ask_question w |
| `fiber-5013` | `B-f01` | coderabbit | `unverifiable` | `real-minor` | `disagree-real-vs-noise` | Depends on fasthttp v1.82.0 internals (header bytes flushed before the stream bo // docs/middleware/sse.md:205 newly promises that SSE WriteTimeout covers the respo |
| `fiber-5013` | `B-f02` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | hooks.go:455-462 snapshots the pre-shutdown hooks before running them, so a hook // hooks.go:433-441,455-463 snapshots onPreShutdown under app.mutex before running  |
| `fiber-5013` | `B-f03` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | OnPreShutdown and OnPostShutdown are registered by two separate calls. A full sh // middleware/sse/shutdown.go:96-103 registers OnPreShutdown and OnPostShutdown in  |
| `infisical-10441` | `B-f01` | greptile | `real-important` | `real-important` | `exact` | organization-store.ts:76-91 findOldestRootOrgId derives the binding ID from the  // OrganizationStore.findOldestRootOrgId (backend/src/domains/platform/organization |
| `infisical-10501` | `B-f01` | greptile | `style-nit` | `real-minor` | `disagree-real-vs-noise` | organization-router.ts:380-389 logs VIEW_AUDIT_LOGS only for the list route at o // organization-router.ts:380-389 records EventType.VIEW_AUDIT_LOGS on GET /audit-l |
| `infisical-10501` | `B-f02` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | audit-log-clickhouse-dal.ts countMatches (about line 324) reads `FROM ${tableNam // ClickHouse audit_logs defaults to ReplacingMergeTree (run-clickhouse-migrations. |
| `infisical-10501` | `B-f03` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | withinAuditLogDateRange (organization-router.ts) only validates when both startD // withinAuditLogDateRange (organization-router.ts:128-147) only checks date orderi |
| `infisical-10501` | `B-f05` | greptile | `real-minor` | `real-important` | `disagree-high-vs-other` | $prepareAuditLogRead checks PlanFeature.AuditLogs for the new count read path. C // countAuditLogs (audit-log-service.ts:263-268) delegates to $prepareAuditLogRead  |
| `browser-use-6477` | `A-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | tests/ci/test_compat.py:1224 stubs `mcp._execute = lambda code: ...` with no `bu // browser_use/mcp/cli_mcp.py:706 calls self._execute(code, buffer=cell.buffer) and |
| `browser-use-6477` | `A-f03` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | _exec_reply reads cell.new_output() (line 676) before checking cell.done.is_set( // In browser_use/mcp/cli_mcp.py:676-679, the new-cell branch calls _clipped(cell.n |
| `browser-use-6477` | `B-f04` | cubic | `real-important` | `real-important` | `exact` | Same root cause as A-f01: the test_compat.py _execute stub takes only `code`, bu // Same root cause as A-f01: browser_use/mcp/cli_mcp.py:706 passes buffer=cell.buff |
| `agent-orchestrator-10731` | `A-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | workspace.go:366-371 Create ignores cfg.BaseRef and re-resolves with fetch=true  // manager.go:2530,2570 already fetches the configured base synchronously under a 5 |
| `agent-orchestrator-10731` | `A-f02` | coderabbit | `real-important` | `real-important` | `exact` | fetchConfiguredBaseBestEffort treats 'release/main' with no 'release' remote as  // For a slash-containing configured base like 'release/main' when no remote named  |
| `agent-orchestrator-10731` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | resolveWorkspaceRootRefs now calls fetchConfiguredBaseBestEffort (workspace.go:6 // manager.go:2530,2570 fetches root and child bases under a 5s fetchCtx and passes |
| `agent-orchestrator-10731` | `B-f02` | wachiman-v2-local | `style-nit` | `false-positive` | `both-noise` | This asks the author to confirm that removing the manager's fetch throttling was // This flags the PR's explicit, intentional behavior change as an undocumented tes |
| `agent-orchestrator-10731` | `B-f03` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | This is the same double fetch (manager 5s, then adapter 5s) on Create and the wo // Accurately traces the full spawn and restore fetch paths: manager.go:2530,2570 ( |
| `agent-orchestrator-10731` | `B-f04` | wachiman-v2-local | `real-important` | `real-important` | `exact` | This is the same mismatch between the fetched tracking ref and the resolver's ca // ResolveDefaultBranchWithin (workspace.go:218-255, tested at workspace_integratio |
| `agent-orchestrator-11140` | `B-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | Verified. RestoreWithSettings passes the mapped error to recordRestored (service // Verified in code: RestoreWithSettings (backend/internal/service/session/service. |
| `agent-orchestrator-11140` | `B-f02` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | Verified. A mapped SPAWN_* error returned to the tracker intake now carries a Ca // Verified end-to-end: when s.isFirstSession fails during spawn (backend/internal/ |
| `agent-orchestrator-10855` | `A-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | The edit handler (CloudSessionChatSurface.tsx:1244-1251) replaces text and delet // CloudSessionChatSurface.tsx:1556 sets continuation: true on chat.user_message, a |
| `agent-orchestrator-10855` | `A-f02` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | orderedTurns is the Map insertion order (1633, with turns set at 1256-1271). On  // In toSnapshot, turns are inserted into the turns Map on first appearance in the  |
| `agent-orchestrator-10855` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | The ref at 3176-3177 resets only when the stopped turn id changes, and clientMes // CloudSessionChatSurface.tsx:2674,3175-3185 caches continueIntent per `${session. |
| `agent-orchestrator-10494` | `A-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | BotSessionList.tsx:35-40 `open` only compares `click === latestClick.current`. N // BotSessionList.tsx:32-40 guards delayed navigation after readBotSessionAhead (ca |
| `agent-orchestrator-10494` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | Same root cause as A-f01. The delayed `.then` navigate in BotSessionList.tsx has // Same root cause as A-f01: BotSessionList.tsx:35-40 awaits readBotSessionAhead (u |
| `agent-orchestrator-11142` | `A-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | SessionFileExplorer.tsx:304 filterShown = !toolbarRow \|\| filterOpen \|\| filter != // SessionFileExplorer.tsx:304 computes filterShown = !toolbarRow \|\| filterOpen \|\|  |
| `agent-orchestrator-11142` | `A-f04` | wachiman-v2-local | `style-nit` | `real-minor` | `disagree-real-vs-noise` | Design-system and convention preference (raw buttons, height override on Input). // AGENTS.md:134 and DESIGN.md:311-312 establish as explicit repo rules to build co |
| `agent-orchestrator-11142` | `B-f01` | coderabbit | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The fallback header at line ~897 shows only the status, and it did so before thi // WorkspaceReviewPane.tsx:886-887 updates renderFallbackFiles to use the new round |
| `agent-orchestrator-11142` | `B-f03` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | The onKeyDown Escape handler clears the filter and sets filterOpen=false, so the // SessionFileExplorer.tsx:314-319 handles Escape in the toolbar-row Input by clear |
| `agent-orchestrator-11242` | `B-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | Mechanism is real: useArchivedSessions.ts:227 marks a stream done at ARCHIVE_SEA // Passing query={search.query} at packages/mobile/app/(tabs)/(workers)/index.tsx:3 |
| `agent-orchestrator-10130` | `B-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | This is a bundle of two claims in one finding. (1) The Unicode claim has a real  // Both claims are confirmed in packages/shared/chat/ansi.ts (re-exported by fronte |
| `agent-orchestrator-11230` | `A-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | _layout.tsx:126-144: ready depends only on themeSettings, so when theme is in sy // packages/mobile/app/_layout.tsx:126-148 initializes themeSettings from readTheme |
| `agent-orchestrator-11230` | `A-f02` | coderabbit | `unverifiable` | `real-minor` | `disagree-real-vs-noise` | Whether expo-image's disk cache serves stale avatars depends on library cache be // packages/mobile/lib/AccountAvatar.tsx:35 enables expo-image cachePolicy="memory- |
| `agent-orchestrator-11230` | `A-f03` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | boardSectionsStore.ts:64-66 calls setSyncItem(raw) after the await without check // packages/mobile/lib/boardSectionsStore.ts:66 executes setSyncItem(BOARD_SECTIONS |
| `agent-orchestrator-11230` | `A-f04` | coderabbit | `real-important` | `real-important` | `exact` | boardSnapshot.ts:113 discards removeSyncItem's boolean. syncStorage.ts:60-69 ret // packages/mobile/lib/boardSnapshot.ts:113 ignores the boolean returned by removeS |
| `agent-orchestrator-11230` | `B-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | ArtifactPoster.tsx now uses cachePolicy="memory-disk" for authenticated artifact // packages/mobile/lib/ArtifactPoster.tsx:66-75 loads authenticated artifact thumbn |
| `agent-orchestrator-11230` | `B-f02` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | boardSnapshot.ts:131-132: loadBoard writes the sync copy after an await with no  // packages/mobile/lib/boardSnapshot.ts:131-132 awaits AsyncStorage.getItem(boardKe |
| `agent-orchestrator-11230` | `B-f03` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | Backfill only runs when raw != null (themeStore.ts:28,51) and readThemeSettingsS // packages/mobile/lib/themeStore.ts:28 and :51 backfill sync storage only when Asy |
| `agent-orchestrator-11230` | `B-f05` | wachiman-v2-local | `real-important` | `real-important` | `exact` | Same mechanism as A-f04: forgetBoard ignores removeSyncItem's false (boardSnapsh // Same underlying defect as A-f04: boardSnapshot.ts:113 discards removeSyncItem()' |
| `agent-orchestrator-11015` | `A-f01` | wachiman-v2-local | `real-important` | `real-important` | `exact` | useCloudConversation.ts cancelQueuedTurn only throws when awaitQueuedOutcome ret // useCloudConversation.ts:785 only throws when awaitQueuedOutcome(...) === "delive |
| `agent-orchestrator-11015` | `A-f02` | wachiman-v2-local | `style-nit` | `real-minor` | `disagree-real-vs-noise` | The diff removes the steer button and its tests, and the new tests assert its ab // While removing the composer's touch steerAction button (ChatComposer.tsx, compos |
| `agent-orchestrator-11015` | `A-f03` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | awaitQueuedOutcome has no abort or unmount check, so it keeps polling loadEvents // awaitQueuedOutcome (useCloudConversation.ts:743-755) has no AbortSignal, unmount |
| `agent-orchestrator-11015` | `A-f05` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | The diff removes a steering turn from queuedConversationMessages (timelineModel. // When a queued turn has steering: true (conversation.ts:575, state remains "queue |
| `agent-orchestrator-11015` | `B-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | The snapshot memo in useCloudConversation has no time dependency and `now` is ne // useCloudConversation.ts:634-641 memoizes cloudConversationSnapshot without passi |
| `agent-orchestrator-11015` | `B-f02` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | The polling loop is not cancelled on teardown. A late failure can also reach the // awaitQueuedOutcome (useCloudConversation.ts:743-755) is not bound to the hook li |
| `agent-orchestrator-11015` | `B-f04` | coderabbit | `real-important` | `real-important` | `exact` | Same root cause as A-f01. After a pending delete times out, undefined falls thro // In cancelQueuedTurn (useCloudConversation.ts:785), when deleteQueuedMessage retu |
| `agent-orchestrator-9406` | `A-f01` | coderabbit | `real-minor` | `real-important` | `disagree-high-vs-other` | refStamp (pr_conflicts.go ~L172-182) watches only packed-refs, common and own-wo // pr_conflicts.go:84 and 102-109 cache missing head commits in probedBase.missingS |
| `agent-orchestrator-9406` | `B-f01` | wachiman-v2-local | `real-minor` | `real-important` | `disagree-high-vs-other` | Same root cause as A-f01. The negative head cache is keyed on a stamp that omits // Identifies the same negative-cache invalidation flaw as A-f01: headExists (pr_co |
