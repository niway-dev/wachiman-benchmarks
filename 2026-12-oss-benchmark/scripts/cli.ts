#!/usr/bin/env bun
/**
 * Unified one-command CLI for the Two-Mode OSS Benchmark (`2026-12-oss-benchmark`).
 *
 * Usage:
 *   bun 2026-12-oss-benchmark/scripts/cli.ts mine --repos middleapi/orpc:ts,bunkerity/bunkerweb:py --per-repo 4 --out <dir>
 *   bun 2026-12-oss-benchmark/scripts/cli.ts mine-target --repo middleapi/orpc --pr 2595 --lang ts --kind rival-challenge --out <dir>
 *   bun 2026-12-oss-benchmark/scripts/cli.ts run --manifest <dir>/manifest.tsv --out <dir> --wachiman-bin <path> --max-spend-usd 15
 *   bun 2026-12-oss-benchmark/scripts/cli.ts packets --manifest <dir>/manifest.tsv --out <dir> --seed 2026-12-12
 *   bun 2026-12-oss-benchmark/scripts/cli.ts judge --manifest <dir>/manifest.tsv --out <dir> --max-spend-usd 10
 *   bun 2026-12-oss-benchmark/scripts/cli.ts report --out <dir>
 *   bun 2026-12-oss-benchmark/scripts/cli.ts pullfrog-setup --manifest <tsv> --owner <gh-owner> --prefix bench-pf- --out <dir> [--public] [--dry-run]
 *   bun 2026-12-oss-benchmark/scripts/cli.ts pullfrog-trigger --map <dir>/pullfrog-byok-map.json [--mode ready|comment] [--dry-run]
 *   bun 2026-12-oss-benchmark/scripts/cli.ts pullfrog-harvest --map <dir>/pullfrog-byok-map.json --out <dir>
 *   bun 2026-12-oss-benchmark/scripts/cli.ts compare --manifest <tsv> --out <dir> --baseline beta4=<runsDir> --candidate-name vnext --wachiman-bin <path> [--dry-run]
 *   bun 2026-12-oss-benchmark/scripts/cli.ts scorecard --out <dir> --baseline beta4=<runsDir> --candidate vnext=<runsDir>
 *   bun 2026-12-oss-benchmark/scripts/cli.ts all --manifest <dir>/manifest.tsv --out <dir> --wachiman-bin <path> --max-spend-usd 20
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runVersionComparison, scoreComparisonFromOutDir } from "./compare.ts";
import {
  BENCHMARK_JUDGE_DEFAULTS,
  runBlindJudge,
  runCrossFamilyJudge,
  type CrossJudgeProvider,
} from "./judge.ts";
import { formatManifestTsv, mineRepresentativeRepo, mineTargetPr } from "./mine.ts";
import {
  cleanupPullfrogSecrets,
  harvestPullfrogByok,
  setupPullfrogReplayRepos,
  triggerPullfrogReviews,
} from "./pullfrog-byok.ts";
import { buildAllPackets, parseManifestTsv, type WachimanArmSpec } from "./packets.ts";
import { generateReport } from "./report.ts";
import { runPromptOnlyBenchmark, runWachimanBenchmark } from "./run.ts";
import type { BenchmarkMode, ManifestRow, TargetKind } from "./types.ts";

function parseArgs(argv: string[]): {
  cmd: string;
  flags: Map<string, string>;
  multi: Map<string, string[]>;
  bools: Set<string>;
} {
  const cmd = argv[0] ?? "help";
  const flags = new Map<string, string>();
  const multi = new Map<string, string[]>();
  const bools = new Set<string>();
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      flags.set(key, next);
      const list = multi.get(key) ?? [];
      list.push(next);
      multi.set(key, list);
      i++;
    } else {
      bools.add(key);
    }
  }
  return { cmd, flags, multi, bools };
}

function parseWachimanArms(rawSpecs: string[] | undefined, outDir: string): WachimanArmSpec[] | undefined {
  if (!rawSpecs || rawSpecs.length === 0) return undefined;
  return rawSpecs.map((spec) => {
    const parts = spec.split("=");
    const tool = parts[0]?.trim();
    const dir = parts[1]?.trim();
    const label = parts[2]?.trim();
    if (!tool || !dir) throw new Error(`Invalid --wachiman-arm "${spec}". Expected tool=runsDir[=label]`);
    const runsDir = dir.startsWith("/") ? dir : join(outDir, dir);
    return { tool, runsDir, ...(label ? { label } : {}) };
  });
}

function need(flags: Map<string, string>, key: string): string {
  const v = flags.get(key);
  if (!v) throw new Error(`Missing required flag --${key}`);
  return v;
}

const HELP = `OSS Benchmark Harness (2026-12-oss-benchmark)

Commands:
  mine         Mine consecutive eligible PRs (--repos owner/repo:lang,... --per-repo 5 --out <dir>)
  mine-target  Append one target PR (--repo owner/repo --pr <n> --lang <l> --kind escaped|rival-challenge [--fix-sha <sha>] --out <dir>)
  run          Run Wachiman locally in zero-leak fixtures (--manifest <tsv> --out <dir> --wachiman-bin <bin> [--runs-subdir wachiman-runs] [--prompt <file> --prompt-runs beside|instead] [--max-spend-usd 20] [--verifier-model claude-sonnet-5-5] [--dry-run])
  run-prompt   Run a standalone prompt in isolated claude -p (--manifest <tsv> --out <dir> --prompt <file> [--runs-subdir prompt-only-runs] [--max-spend-usd 15] [--dry-run])
  packets      Build strictly blinded judge packets + key.json (--manifest <tsv> --out <dir> [--wachiman-arm tool=dir[=label]]... [--bots-dir <dir>] [--extra-bot-dir <dir>]... [--no-bots] [--seed 2026-12-12])
  judge        Run automated structured blind judge (--manifest <tsv> --out <dir> [--model claude-sonnet-5-5] [--effort high] [--max-spend-usd 15] [--dry-run])
  judge-cross  Run cross-family blind second judge (--manifest <tsv> --out <dir> [--provider codex|antigravity] [--model gpt-6.1-sol] [--effort medium] [--max-cases 20 (antigravity default)] [--filter high-and-disagreements|all] [--dry-run])
  report       Unblind and generate report.md + analytics.json (--out <dir> [--wachiman-arm tool=dir]... [--primary-arm <tool>] [--pullfrog-byok-summary <path>])
  compare      One-command vNext vs vPrev regression/ablation run + Release Gate scorecard (--manifest <tsv> --out <dir> --baseline tool=dir[=label] --candidate-name <name> [--wachiman-bin <bin> | --candidate-dir <dir>] [--extra-arm tool=dir]... [--bots-dir <dir>] [--extra-bot-dir <dir>]... [--cross-judge-provider codex|antigravity] [--cross-judge-model gpt-6.1-sol] [--cross-judge-effort medium] [--cross-judge-max-cases N] [--max-mean-cost-usd 0.45] [--max-fp 0] [--required-case <id>]... [--skip-cross-judge] [--dry-run])
  scorecard    Re-score an already-judged outDir into scorecard.md + scorecard.json at $0 (--out <dir> --baseline tool=dir --candidate tool=dir [--max-mean-cost-usd 0.45] [--max-fp 0] [--required-case <id>]...)
  pullfrog-setup            One isolated replay repo per source repo + Draft PRs (--manifest <tsv> --owner <gh-owner> --out <dir> [--prefix bench-pf-] [--public] [--ssh-host <alias>] [--set-secret <ENV_VAR>] [--cache-root <dir>] [--dry-run])
  pullfrog-trigger          Start Pullfrog reviews sequentially (--map <json> [--model anthropic/claude-opus-5-5] [--effort high] [--mode ready|comment] [--delay-sec 10] [--limit N] [--force] [--dry-run])
  pullfrog-harvest          Capture reviews + per-PR cost/turns/wall time (--map <json> --out <dir> [--dry-run])
  pullfrog-cleanup-secrets  Delete the API key secret from every replay repo (--map <json> [--secret ANTHROPIC_API_KEY]... [--dry-run])
  all          Run -> Packets -> Judge -> Report in one command
`;

async function main() {
  const { cmd, flags, multi, bools } = parseArgs(process.argv.slice(2));
  if (cmd === "help" || cmd === "--help" || cmd === "-h" || bools.has("help")) {
    console.log(HELP);
    return;
  }

  if (cmd === "mine") {
    const outDir = need(flags, "out");
    mkdirSync(outDir, { recursive: true });
    const repoSpecs = need(flags, "repos").split(",").map((s) => s.trim()).filter(Boolean);
    const perRepo = Number(flags.get("per-repo") ?? 5);
    const minAdd = Number(flags.get("min-additions") ?? 40);
    const maxAdd = Number(flags.get("max-additions") ?? 500);
    const maxFiles = Number(flags.get("max-files") ?? 15);

    const manifestPath = join(outDir, "manifest.tsv");
    const existing: ManifestRow[] = existsSync(manifestPath) ? parseManifestTsv(manifestPath) : [];
    const seen = new Set(existing.map((r) => r.id));

    for (const spec of repoSpecs) {
      const [repo, language = "unknown"] = spec.split(":");
      if (!repo) continue;
      console.log(`Mining representative PRs from ${repo} (${language}), max ${perRepo}...`);
      const rows = await mineRepresentativeRepo({
        repo,
        language,
        outDir,
        filter: { maxPrsPerRepo: perRepo, minAdditions: minAdd, maxAdditions: maxAdd, maxFiles },
      });
      for (const r of rows) {
        if (!seen.has(r.id)) {
          existing.push(r);
          seen.add(r.id);
        }
      }
      console.log(`  captured ${rows.length} eligible PR(s) with rival reviews`);
    }

    writeFileSync(manifestPath, formatManifestTsv(existing), "utf8");
    console.log(`Wrote ${existing.length} row(s) to ${manifestPath}`);
    return;
  }

  if (cmd === "mine-target") {
    const outDir = need(flags, "out");
    mkdirSync(outDir, { recursive: true });
    const repo = need(flags, "repo");
    const pr = Number(need(flags, "pr"));
    const language = flags.get("lang") ?? "unknown";
    const kind = (flags.get("kind") ?? "rival-challenge") as TargetKind;
    const fixSha = flags.get("fix-sha") ?? "";
    const notes = flags.get("notes") ?? kind;

    const row = await mineTargetPr({ repo, pr, language, targetKind: kind, fixSha, notes, outDir });
    const manifestPath = join(outDir, "manifest.tsv");
    const existing = existsSync(manifestPath) ? parseManifestTsv(manifestPath).filter((r) => r.id !== row.id) : [];
    existing.push(row);
    writeFileSync(manifestPath, formatManifestTsv(existing), "utf8");
    console.log(`Added target PR ${row.id} (${kind}) to ${manifestPath}`);
    return;
  }

  if (cmd === "run") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const wachimanBin = need(flags, "wachiman-bin");
    const extraArgs: string[] = [];
    const promptFile = flags.get("prompt");
    const promptRuns = flags.get("prompt-runs");
    if (promptFile) extraArgs.push("--prompt", promptFile);
    if (promptRuns) extraArgs.push("--prompt-runs", promptRuns);
    const res = await runWachimanBenchmark({
      manifestPath,
      outDir,
      wachimanBin,
      runsSubdir: flags.get("runs-subdir"),
      modeFilter: flags.get("mode") as BenchmarkMode | undefined,
      profile: flags.get("profile") ?? "isolated:personal",
      perPrBudgetUsd: Number(flags.get("per-pr-budget-usd") ?? 3.0),
      maxSpendUsd: Number(flags.get("max-spend-usd") ?? 25.0),
      verifierModel: flags.get("verifier-model"),
      extraArgs: extraArgs.length > 0 ? extraArgs : undefined,
      allowApiKey: bools.has("allow-api-key"),
      dryRun: bools.has("dry-run"),
      keepExisting: !bools.has("rerun"),
    });
    console.log(`Done: ${res.summaries.length} PRs, total=$${res.totalSpentUsd.toFixed(2)}, capped=${res.stoppedByCap}`);
    return;
  }

  if (cmd === "run-prompt") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const promptPath = need(flags, "prompt");
    const res = await runPromptOnlyBenchmark({
      manifestPath,
      outDir,
      promptPath,
      runsSubdir: flags.get("runs-subdir"),
      modeFilter: flags.get("mode") as BenchmarkMode | undefined,
      model: flags.get("model") ?? "claude-sonnet-5-5",
      effort: flags.get("effort") ?? "high",
      perPrBudgetUsd: Number(flags.get("per-pr-budget-usd") ?? 3.0),
      maxSpendUsd: Number(flags.get("max-spend-usd") ?? 15.0),
      allowApiKey: bools.has("allow-api-key"),
      dryRun: bools.has("dry-run"),
      keepExisting: !bools.has("rerun"),
    });
    console.log(`Done: ${res.summaries.length} PRs, total=$${res.totalSpentUsd.toFixed(2)}, capped=${res.stoppedByCap}`);
    return;
  }

  if (cmd === "packets") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const seed = flags.get("seed") ?? "2026-12-12";
    const wachimanArms = parseWachimanArms(multi.get("wachiman-arm"), outDir);
    const rawBotsDir = flags.get("bots-dir");
    const botsDir = bools.has("no-bots")
      ? ""
      : rawBotsDir
        ? rawBotsDir.startsWith("/")
          ? rawBotsDir
          : join(outDir, rawBotsDir)
        : join(outDir, "bot-reviews");
    const res = buildAllPackets({
      manifestPath,
      wachimanRunsDir: join(outDir, "wachiman-runs"),
      wachimanArms,
      botReviewsDir: botsDir,
      extraBotDirs: (multi.get("extra-bot-dir") ?? []).map((d) => (d.startsWith("/") ? d : join(outDir, d))),
      outDir,
      seed,
    });
    console.log(`Built ${res.written} blind packet(s). Unblind key saved to ${res.keyPath}`);
    return;
  }

  if (cmd === "judge") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const res = await runBlindJudge({
      manifestPath,
      outDir,
      model: flags.get("model") ?? "claude-sonnet-5-5",
      effort: flags.get("effort") ?? "high",
      maxSpendUsd: Number(flags.get("max-spend-usd") ?? 15.0),
      perCaseBudgetUsd: Number(flags.get("per-case-budget-usd") ?? 1.5),
      allowApiKey: bools.has("allow-api-key"),
      dryRun: bools.has("dry-run"),
      keepExisting: !bools.has("rerun"),
    });
    console.log(`Judged ${res.judged} packet(s), spend=$${res.totalCostUsd.toFixed(2)}, capped=${res.stoppedByCap}`);
    return;
  }

  if (cmd === "judge-cross") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const res = await runCrossFamilyJudge({
      manifestPath,
      outDir,
      provider: flags.get("provider") as CrossJudgeProvider | undefined,
      model: flags.get("model"),
      effort: flags.get("effort"),
      maxCases: flags.has("max-cases") ? Number(flags.get("max-cases")) : undefined,
      caseFilter: (flags.get("filter") as "high-and-disagreements" | "all") ?? "high-and-disagreements",
      dryRun: bools.has("dry-run"),
      keepExisting: !bools.has("rerun"),
    });
    console.log(`Cross-judged ${res.judged} packet(s), skipped=${res.skipped}`);
    return;
  }

  if (cmd === "report") {
    const outDir = need(flags, "out");
    const wachimanArms = parseWachimanArms(multi.get("wachiman-arm"), outDir);
    const res = generateReport({
      outDir,
      wachimanArms,
      primaryWachimanArm: flags.get("primary-arm"),
      pullfrogByokSummaryPath: flags.get("pullfrog-byok-summary"),
    });
    console.log(`Report generated:\n  Markdown: ${res.markdownPath}\n  JSON:     ${res.jsonPath}`);
    return;
  }

  if (cmd === "compare") {
    const outDir = need(flags, "out");
    const manifestPath = need(flags, "manifest");
    const baselineSpec = parseWachimanArms([need(flags, "baseline")], outDir)![0]!;
    const candidateTool = need(flags, "candidate-name");
    const extraArms = parseWachimanArms(multi.get("extra-arm"), outDir);
    const extraWachimanArgs: string[] = [];
    if (flags.has("model")) extraWachimanArgs.push("--model", flags.get("model")!);
    if (flags.has("effort")) extraWachimanArgs.push("--effort", flags.get("effort")!);
    const rawBots = flags.get("bots-dir");
    const res = await runVersionComparison({
      manifestPath,
      outDir,
      baseline: baselineSpec,
      candidateTool,
      candidateLabel: flags.get("candidate-label"),
      wachimanBin: flags.get("wachiman-bin"),
      candidateRunsDir: flags.get("candidate-dir"),
      extraArms,
      botsDir: rawBots ? (rawBots.startsWith("/") ? rawBots : join(outDir, rawBots)) : undefined,
      noBots: bools.has("no-bots"),
      extraBotDirs: (multi.get("extra-bot-dir") ?? []).map((d) => (d.startsWith("/") ? d : join(outDir, d))),
      pullfrogByokSummaryPath: flags.get("pullfrog-byok-summary"),
      profile: flags.get("profile") ?? "isolated:personal",
      verifierModel: flags.get("verifier-model"),
      perPrBudgetUsd: flags.has("per-pr-budget-usd") ? Number(flags.get("per-pr-budget-usd")) : undefined,
      maxSpendUsd: flags.has("max-spend-usd") ? Number(flags.get("max-spend-usd")) : undefined,
      allowApiKey: bools.has("allow-api-key"),
      extraWachimanArgs: extraWachimanArgs.length > 0 ? extraWachimanArgs : undefined,
      judgeModel: flags.get("judge-model") ?? BENCHMARK_JUDGE_DEFAULTS.primary.model,
      judgeEffort: flags.get("judge-effort") ?? BENCHMARK_JUDGE_DEFAULTS.primary.effort,
      judgeMaxSpendUsd: flags.has("judge-max-spend-usd") ? Number(flags.get("judge-max-spend-usd")) : undefined,
      crossJudgeProvider: flags.get("cross-judge-provider") as CrossJudgeProvider | undefined,
      crossJudgeModel: flags.get("cross-judge-model"),
      crossJudgeEffort: flags.get("cross-judge-effort"),
      crossJudgeMaxCases: flags.has("cross-judge-max-cases") ? Number(flags.get("cross-judge-max-cases")) : undefined,
      crossJudgeFilter: flags.get("cross-judge-filter") as "high-and-disagreements" | "all" | undefined,
      skipCrossJudge: bools.has("skip-cross-judge"),
      seed: flags.get("seed"),
      thresholds: {
        maxMeanCostUsd: Number(flags.get("max-mean-cost-usd") ?? 0.45),
        maxFp: Number(flags.get("max-fp") ?? 0),
        requiredCases: multi.get("required-case") ?? [],
      },
      dryRun: bools.has("dry-run"),
      keepExisting: !bools.has("rerun"),
    });
    if (res.scorecard) {
      console.log(`\nRelease Gate Verdict: ${res.scorecard.overall_status}`);
      for (const g of res.scorecard.gates) {
        console.log(`  [${g.status}] ${g.name}: ${g.detail}`);
      }
      console.log(`\nArtifacts:\n  Scorecard: ${res.markdownPath}\n  JSON:      ${res.jsonPath}\n  Report:    ${res.reportPath}`);
      if (res.scorecard.overall_status === "FAIL") process.exitCode = 1;
    }
    return;
  }

  if (cmd === "scorecard") {
    const outDir = need(flags, "out");
    const baseSpec = parseWachimanArms([need(flags, "baseline")], outDir)![0]!;
    const candSpec = parseWachimanArms([need(flags, "candidate")], outDir)![0]!;
    const res = scoreComparisonFromOutDir({
      outDir,
      baselineTool: baseSpec.tool,
      candidateTool: candSpec.tool,
      baselineRunsDir: baseSpec.runsDir,
      candidateRunsDir: candSpec.runsDir,
      thresholds: {
        maxMeanCostUsd: Number(flags.get("max-mean-cost-usd") ?? 0.45),
        maxFp: Number(flags.get("max-fp") ?? 0),
        requiredCases: multi.get("required-case") ?? [],
      },
    });
    console.log(`Release Gate Verdict: ${res.scorecard.overall_status}`);
    for (const g of res.scorecard.gates) {
      console.log(`  [${g.status}] ${g.name}: ${g.detail}`);
    }
    console.log(`Scorecard written:\n  Markdown: ${res.markdownPath}\n  JSON:     ${res.jsonPath}`);
    if (res.scorecard.overall_status === "FAIL") process.exitCode = 1;
    return;
  }

  if (cmd === "pullfrog-setup") {
    setupPullfrogReplayRepos({
      manifestPath: need(flags, "manifest"),
      owner: need(flags, "owner"),
      prefix: flags.get("prefix") ?? "bench-pf-",
      outDir: need(flags, "out"),
      isPublic: bools.has("public"),
      sshHost: flags.get("ssh-host"),
      setSecretFromEnv: flags.get("set-secret"),
      cacheRoot: flags.get("cache-root"),
      dryRun: bools.has("dry-run"),
    });
    return;
  }

  if (cmd === "pullfrog-trigger") {
    const mode = flags.get("mode") ?? "ready";
    if (mode !== "ready" && mode !== "comment") throw new Error(`--mode must be ready or comment, got "${mode}"`);
    const res = await triggerPullfrogReviews({
      mapPath: need(flags, "map"),
      model: flags.get("model"),
      effort: flags.get("effort"),
      mode,
      delaySec: flags.has("delay-sec") ? Number(flags.get("delay-sec")) : undefined,
      limit: flags.has("limit") ? Number(flags.get("limit")) : undefined,
      force: bools.has("force"),
      dryRun: bools.has("dry-run"),
    });
    console.log(`Triggered ${res.triggered.length}, skipped ${res.skipped.length}`);
    return;
  }

  if (cmd === "pullfrog-harvest") {
    const res = harvestPullfrogByok({
      mapPath: need(flags, "map"),
      outDir: need(flags, "out"),
      dryRun: bools.has("dry-run"),
    });
    console.log(`Harvested ${res.reviews} review(s); no Pullfrog output yet for ${res.missing.length}${res.missing.length ? `: ${res.missing.join(", ")}` : ""}`);
    return;
  }

  if (cmd === "pullfrog-cleanup-secrets") {
    const res = cleanupPullfrogSecrets({
      mapPath: need(flags, "map"),
      secrets: multi.get("secret"),
      dryRun: bools.has("dry-run"),
    });
    console.log(`Deleted ${res.deleted.length} secret(s), failed ${res.failed.length}`);
    if (res.failed.length > 0) process.exitCode = 1;
    return;
  }

  if (cmd === "all") {
    const outDir = need(flags, "out");
    const manifestPath = flags.get("manifest") ?? join(outDir, "manifest.tsv");
    const wachimanBin = need(flags, "wachiman-bin");
    const seed = flags.get("seed") ?? "2026-12-12";
    const dryRun = bools.has("dry-run");

    await runWachimanBenchmark({
      manifestPath,
      outDir,
      wachimanBin,
      profile: flags.get("profile") ?? "isolated:personal",
      maxSpendUsd: Number(flags.get("max-spend-usd") ?? 20.0),
      verifierModel: flags.get("verifier-model"),
      allowApiKey: bools.has("allow-api-key"),
      dryRun,
    });
    if (dryRun) {
      console.log("[dry-run] Stopping after run preview (no outputs to packet/judge).");
      return;
    }
    buildAllPackets({
      manifestPath,
      wachimanRunsDir: join(outDir, "wachiman-runs"),
      botReviewsDir: join(outDir, "bot-reviews"),
      outDir,
      seed,
    });
    await runBlindJudge({
      manifestPath,
      outDir,
      model: flags.get("judge-model") ?? "claude-sonnet-5-5",
      maxSpendUsd: Number(flags.get("judge-max-spend-usd") ?? 15.0),
      allowApiKey: bools.has("allow-api-key"),
    });
    const res = generateReport({ outDir });
    console.log(`Full pipeline complete:\n  Markdown: ${res.markdownPath}\n  JSON:     ${res.jsonPath}`);
    return;
  }

  throw new Error(`Unknown command "${cmd}". Run with --help.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
