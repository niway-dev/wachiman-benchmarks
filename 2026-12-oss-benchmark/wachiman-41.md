# wachiman-41

Our own benchmark: 41 public pull requests that other review tools had already reviewed on GitHub. We use it to compare
Wachiman with CodeRabbit, Greptile, Cubic and Pullfrog on the same code.

- **List:** [`manifests/wachiman-41.tsv`](manifests/wachiman-41.tsv), with the exact base and head commit of each one.
- **Older names:** "Mode 1" or "representative" inside [the held-out 51](manifests/2026-12-pub-heldout-51.tsv). The rows are
  unchanged. The other 10 of the 51 hold bugs chosen on purpose and are never added to these.

## Where it comes from

We built it from GitHub between 2026-12-12 and 2026-12-14, with [`scripts/mine.ts`](scripts/mine.ts). The code belongs to the projects below; the
selection is ours. No other benchmark was copied.

| Repository | PRs | Language | Reviewed by |
| --- | ---: | --- | --- |
| OrchestratorInc/agent-orchestrator | 12 | TypeScript, Go | CodeRabbit |
| n8n-io/n8n | 6 | TypeScript | Cubic |
| Infisical/infisical | 5 | TypeScript | Greptile |
| cline/cline | 4 | TypeScript | Greptile |
| browser-use/browser-use | 3 | Python | Cubic |
| bunkerity/bunkerweb | 3 | Python | CodeRabbit and Pullfrog |
| gofiber/fiber | 3 | Go | CodeRabbit |
| ast-grep/ast-grep | 2 | Rust | CodeRabbit |
| middleapi/orpc | 2 | TypeScript | Pullfrog |
| biomejs/biome | 1 | Rust | CodeRabbit |

That gives 21 pull requests to compare with CodeRabbit, 9 with Greptile, 9 with Cubic and 5 with Pullfrog.

**How they were chosen**

1. We picked repositories where one of those tools reviews pull requests.
2. The script walked their recently merged pull requests and kept those that pass a filter on the diff: 40 to 500 added
   lines, 15 files at most, and no documentation, dependency or generated changes. For agent-orchestrator the limits were
   50 to 600 lines and 20 files.
3. It then saved the first review each tool had posted. A pull request with no such review was left out.
4. We removed the 15 pull requests of the development set.

39 of the 41 came in this way. **The other two were added by hand** to have more Go code: agent-orchestrator
[9406](https://github.com/OrchestratorInc/agent-orchestrator/pull/9406) and
[9539](https://github.com/OrchestratorInc/agent-orchestrator/pull/9539). For them we looked at the size, the language and
whether CodeRabbit had reviewed them, not at what it said. The second one has 736 added lines, above the limit.

They merged between 2026-11-06 and 2026-12-14, after the October 2026 training cutoff of Claude 5.6.

## How to use it

- **Use it for** comparing with other tools, and for models that may have seen Validation Bench in training.
- **Do not use it for** writing a prompt. A prompt designed from its bugs cannot then be scored on it. Ideas are tried on the
  Validation Bench sample ([which benchmark to use](../README.md#which-benchmark-to-use)).
- **Run it** with the `compare` command of the [playbook](BENCHMARK-PLAYBOOK.md), passing
  `--manifest 2026-12-oss-benchmark/manifests/wachiman-41.tsv`. Start with `--dry-run`. A real run spends money and needs the
  owner's yes.
- **Judges:** there is no answer key. Two blind judges from different model families read the code and rate every finding.
- **What decides:** the number of distinct High bugs, meaning those rated `real-critical` or `real-important`. Two findings
  about the same bug count once. Count them with
  `python3 -I 2026-12-oss-benchmark/scripts/high_overlap.py <eval dir>`.
- **Compare** only on the pull requests both tools reviewed, and give each judge its own row.
- **Never change the list.** A new selection gets a new name.

## Results

- [Wachiman `main`, 2026-12-28](report-wachiman41-main-2026-12-28.md), on Sonnet 5.6 and 5.5.
- [Beta 4, 2026-12-16](report-heldout51-v2-beta4-2026-12-16.md), as "Mode 1".

## Limits

- It is small, above all against Greptile (9), Cubic (9) and Pullfrog (5). A result from one run is a signal, not proof.
- 12 of the 41 come from one repository, and other pull requests of that repository were used to develop the engine.
- 8 of the 41 were already in the pilot of 2026-12-12, whose misses shaped later engine work: orpc 2590, bunkerweb 4152 and
  4153, cline 15551 and 16014, browser-use 6623, fiber 4987 and biome 13596.
- The other tools reviewed live and may know the repository. Wachiman starts cold.
- Most of those tools do not say which model they use, so this compares products and not models.
- Every run so far carries two defects in how the code was prepared: a timestamp file that is not in the real change, and
  placeholder descriptions. Their [fix](https://github.com/niway-dev/wachiman-benchmarks/pull/94) is still open. A run made
  with it needs a new baseline.
