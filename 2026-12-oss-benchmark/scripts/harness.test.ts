import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  detectBlindingLeaks,
  extractDisclosedModel,
  identifyRivalBot,
  normalizeWachimanFinding,
  sanitizeForBlindJudge,
} from "./bots.ts";
import {
  computeCostDistribution,
  evaluateReleaseGates,
  renderComparisonScorecard,
  runVersionComparison,
  scoreComparisonFromOutDir,
} from "./compare.ts";
import { parseJudgeJsonResponse, shouldRunCrossJudge, validateJudgePayload } from "./judge.ts";
import { formatManifestTsv, isEligibleRepresentativePr } from "./mine.ts";
import { buildAllPackets, buildPacketMarkdown, deterministicShuffle, parseManifestTsv } from "./packets.ts";
import {
  buildHardenedPullfrogWorkflowYaml,
  bucketFromNotes,
  cleanupPullfrogSecrets,
  defaultShell,
  extractPullfrogBodyFindings,
  extractWorkflowRunId,
  harvestPullfrogByok,
  materializeReplayTree,
  parsePullfrogActionsLog,
  planReplayRepos,
  setupPullfrogReplayRepos,
  triggerPullfrogReviews,
  type PullfrogMapEntry,
  type Shell,
} from "./pullfrog-byok.ts";
import { computeCrossJudgeAgreement, computeModeAnalytics, renderMarkdownReport } from "./report.ts";
import {
  buildWachimanReviewInput,
  buildZeroLeakFixture,
  formatFixtureHeadCommitMessage,
  parsePromptOnlyEnvelope,
  parseWachimanLogMetrics,
  resolvePrMetadata,
  runWachimanBenchmark,
  sanitizePrMetadata,
} from "./run.ts";
import type {
  BlindKeyEntry,
  CapturedBotReview,
  ExternalArmRunSummary,
  JudgePacketResult,
  ManifestRow,
  WachimanRunSummary,
} from "./types.ts";

describe("bots detection & strict blinding", () => {
  test("identifies all 4 rival bots across known login variants", () => {
    expect(identifyRivalBot("coderabbitai[bot]")).toBe("coderabbit");
    expect(identifyRivalBot("pullfrog[bot]")).toBe("pullfrog");
    expect(identifyRivalBot("greptile-apps[bot]")).toBe("greptile");
    expect(identifyRivalBot("cubic-dev-ai[bot]")).toBe("cubic");
    expect(identifyRivalBot("mrge-io[bot]")).toBe("cubic");
    expect(identifyRivalBot("octocat")).toBeNull();
  });

  test("extracts disclosed Pullfrog OSS model from footer", () => {
    const body = `Review body\n<sup>Pullfrog ｜ Using \`deepseek-v4.1-flash-1017\` ｜ 𝕏</sup>`;
    expect(extractDisclosedModel("pullfrog", body)).toBe("deepseek-v4.1-flash-1017");
    expect(extractDisclosedModel("pullfrog", "No footer")).toBe("unknown");
  });

  test("strips branding, badges, severity labels, AI prompts, Addressed markers, and costs", () => {
    const crComment = [
      "_⚠️ Potential issue_ | _🟠 Major_",
      "",
      "**Race condition on shared map delete.**",
      "",
      "The finally block deletes `inflight[key]` without ownership check.",
      "",
      "✅ Addressed in commit `abc1234`",
      "",
      "<details><summary>🤖 Prompt for AI Agents</summary>Fix the map delete</details>",
      "<!-- fingerprinting:phantom:poseidon:panther -->",
    ].join("\n");

    const cleanCr = sanitizeForBlindJudge(crComment);
    expect(cleanCr).toContain("Race condition on shared map delete.");
    expect(cleanCr).not.toContain("Potential issue");
    expect(cleanCr).not.toContain("Addressed in commit");
    expect(cleanCr).not.toContain("Prompt for AI");
    expect(detectBlindingLeaks(cleanCr)).toEqual([]);

    const pfComment = [
      `<a href="https://pullfrog.com/docs/pr-reviews#severity"><img alt="P1" src="https://pullfrog.com/badges/p1.svg"></a> Typing a URL with \`?\` loops endlessly.`,
      `<sup>Using \`deepseek-v4.1-flash-1017\`</sup>`,
    ].join("\n");
    const cleanPf = sanitizeForBlindJudge(pfComment);
    expect(cleanPf).toContain("Typing a URL with `?` loops endlessly.");
    expect(detectBlindingLeaks(cleanPf)).toEqual([]);

    const greptileComment = [
      `<a href=""><img alt="P1" src="https://greptile-static-assets.s3.amazonaws.com/badges/p1.svg?v=9"></a> **Stale session handle on reconnect**`,
      "",
      "**[High impact]** Reconnecting reuses the closed socket reference without resetting state.",
      "[Open in IDE](https://app.greptile.com/ide/claude-code?prompt=fix)",
      "**Rule Used:** https://github.com/org/repo/blob/main/rules.md",
      "<details><summary>Prompt To Fix With AI</summary>Fix the socket</details>",
      "<!-- greptile_confidence_score:4 -->",
    ].join("\n");
    const cleanGr = sanitizeForBlindJudge(greptileComment);
    expect(cleanGr).toContain("Reconnecting reuses the closed socket reference");
    expect(cleanGr).not.toContain("Rule Used");
    expect(cleanGr).not.toContain("Prompt To Fix With AI");
    expect(detectBlindingLeaks(cleanGr)).toEqual([]);

    const cubicComment = [
      "<!-- cubic:v=1234 -->",
      "<!-- cubic:review-run=5678 -->",
      '<!-- metadata:{"confidence":9} -->',
      "P1: Custom agent: **Flag Security Vulnerabilities**",
      "",
      "Unescaped SQL identifier allows injection via header.",
      "<details><summary>Prompt for AI agents</summary><comment>Fix SQL</comment></details>",
      "<sub>Shadow auto-approve · View guided diff | https://cubic.dev/pr/1</sub>",
    ].join("\n");
    const cleanCu = sanitizeForBlindJudge(cubicComment);
    expect(cleanCu).toContain("Unescaped SQL identifier allows injection via header.");
    expect(cleanCu).not.toContain("Custom agent");
    expect(cleanCu).not.toContain("Shadow auto-approve");
    expect(detectBlindingLeaks(cleanCu)).toEqual([]);

    const wachiFinding = normalizeWachimanFinding(
      {
        severity: "fix",
        path: "src/foo.ts",
        line: 42,
        title: "👮 **Wachiman** · 🟠🐛 **Fix · bug: Missing lock release (confidence high)**",
        body: "Cost $0.42 in patrol-v2: early return skips unlock.",
        sources: [{ call: "patrol-v2" }],
      },
      0,
    );
    expect(wachiFinding.text).toContain("Missing lock release");
    expect(wachiFinding.text).toContain("early return skips unlock");
    expect(detectBlindingLeaks(wachiFinding.text)).toEqual([]);
  });

  test("detectBlindingLeaks ignores bare 'exhaustive' and spaced tier assignments but flags real leaks", () => {
    expect(detectBlindingLeaks("AGENTS.md asks for exhaustive match")).toEqual([]);
    expect(detectBlindingLeaks("const tier = standard")).toEqual([]);
    expect(detectBlindingLeaks("tier=exhaustive").length).toBeGreaterThan(0);
    expect(detectBlindingLeaks("tier=light").length).toBeGreaterThan(0);
    expect(detectBlindingLeaks("patrol-v2").length).toBeGreaterThan(0);
    expect(detectBlindingLeaks("squad:specialist").length).toBeGreaterThan(0);
  });
});

describe("objective representative PR filter", () => {
  test("admits eligible production-code PRs and rejects docs/deps/oversized PRs without seeing comments", () => {
    const prodFiles = [
      { filename: "src/router.ts", additions: 85, deletions: 10, status: "modified" },
      { filename: "src/router.test.ts", additions: 30, deletions: 0, status: "modified" },
    ];
    expect(
      isEligibleRepresentativePr(
        { title: "feat: validate middleware order", merged_at: "2026-12-10T00:00:00Z", additions: 115, changed_files: 2 },
        prodFiles,
      ).ok,
    ).toBe(true);

    expect(
      isEligibleRepresentativePr(
        { title: "chore(deps): bump vitest", merged_at: "2026-12-10T00:00:00Z", additions: 115, changed_files: 2 },
        prodFiles,
      ).ok,
    ).toBe(false);

    expect(
      isEligibleRepresentativePr(
        { title: "docs: update readme", merged_at: "2026-12-10T00:00:00Z", additions: 120, changed_files: 1 },
        [{ filename: "README.md", additions: 120, deletions: 5, status: "modified" }],
      ).ok,
    ).toBe(false);

    expect(
      isEligibleRepresentativePr(
        { title: "feat: huge rewrite", merged_at: "2026-12-10T00:00:00Z", additions: 900, changed_files: 20 },
        prodFiles,
      ).ok,
    ).toBe(false);
  });
});

describe("packets, manifest roundtrip, and log parser", () => {
  test("deterministicShuffle is stable per seed and buildPacketMarkdown guarantees zero leaks", () => {
    const a = deterministicShuffle(["wachiman", "coderabbit", "pullfrog"], "seed-1:orpc-1");
    const b = deterministicShuffle(["wachiman", "coderabbit", "pullfrog"], "seed-1:orpc-1");
    expect(a).toEqual(b);

    const row: ManifestRow = {
      id: "orpc-2595",
      mode: "representative",
      target_kind: "",
      repo: "middleapi/orpc",
      pr: 2595,
      language: "ts",
      base_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      head_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      additions: 120,
      deletions: 15,
      changed_files: 4,
      rivals_present: "coderabbit,pullfrog",
      rival_models: "coderabbit:oss(undisclosed);pullfrog:deepseek-v4.1-flash-1017",
      fix_sha: "",
      pr_url: "https://github.com/middleapi/orpc/pull/2595",
      notes: "consecutive-eligible",
    };

    const { markdown, key } = buildPacketMarkdown(
      row,
      [
        {
          tool: "wachiman",
          model_disclosed: "wachiman@2.0.0-beta.3(claude-sonnet-5-5)",
          findings: [{ local_id: "f01", path: "src/a.ts", line: 12, text: "Null deref on missing header." }],
        },
        {
          tool: "coderabbit",
          model_disclosed: "oss(undisclosed)",
          findings: [{ local_id: "f01", path: "src/a.ts", line: 12, text: "Potential null pointer when header absent." }],
        },
      ],
      "2026-12-12",
    );

    expect(detectBlindingLeaks(markdown)).toEqual([]);
    expect(Object.keys(key.arms).sort()).toEqual(["Arm A", "Arm B"]);
    expect(new Set(Object.values(key.arms).map((v) => v.tool))).toEqual(new Set(["wachiman", "coderabbit"]));

    // Manifest TSV round-trip
    const dir = mkdtempSync(join(tmpdir(), "oss-bench-test-"));
    try {
      const p = join(dir, "manifest.tsv");
      writeFileSync(p, formatManifestTsv([row]), "utf8");
      const parsed = parseManifestTsv(p);
      expect(parsed).toHaveLength(1);
      expect(parsed[0]!.id).toBe("orpc-2595");
      expect(parsed[0]!.pr).toBe(2595);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("parseWachimanLogMetrics sums patrol, lead, specialist, and verifier stages accurately", () => {
    const log = [
      "verify: on (claude-sonnet-5-5, reserve $1.00)",
      'wachiman-cost {"label":"batch 1/1","model":"claude-sonnet-5-5","turns":12,"cost_usd":0.30}',
      'wachiman-cost {"label":"squad lead","model":"claude-sonnet-5-5","turns":5,"cost_usd":0.10}',
      'wachiman-cost {"label":"squad specialist 1","model":"claude-sonnet-5-5","turns":8,"cost_usd":0.22}',
      'wachiman-cost {"label":"verifier","model":"claude-sonnet-5-5","turns":4,"cost_usd":0.06}',
    ].join("\n");
    const m = parseWachimanLogMetrics(log);
    expect(m.calls).toBe(4);
    expect(m.turns).toBe(29);
    expect(m.verifierModel).toBe("claude-sonnet-5-5");
    expect(m.totalCost).toBeCloseTo(0.68, 4);
    expect(m.stageCosts.patrol_usd).toBeCloseTo(0.30, 4);
    expect(m.stageCosts.lead_usd).toBeCloseTo(0.10, 4);
    expect(m.stageCosts.specialists_usd).toBeCloseTo(0.22, 4);
    expect(m.stageCosts.verifier_usd).toBeCloseTo(0.06, 4);
  });
});

describe("judge parsing & strict mode-separated analytics", () => {
  test("parses fenced JSON judge output and clears cluster_id on false-positives", () => {
    const raw = `\`\`\`json
    {
      "case_id": "orpc-2595",
      "findings": [
        {
          "finding_id": "A-f01",
          "arm_label": "Arm A",
          "verdict": "real-important",
          "defect_class": "async-concurrency",
          "evidence_location": "cross-file",
          "difficulty": 4,
          "actionability": "must-fix-before-merge",
          "cluster_id": "c01",
          "rationale": "src/a.ts:12 races with src/b.ts:44"
        },
        {
          "finding_id": "B-f01",
          "arm_label": "Arm B",
          "verdict": "false-positive",
          "defect_class": "other",
          "evidence_location": "in-diff",
          "difficulty": 1,
          "actionability": "noise",
          "cluster_id": "c99",
          "rationale": "Guarded at line 8"
        }
      ]
    }
    \`\`\``;
    const out = parseJudgeJsonResponse(raw, "orpc-2595");
    expect(out).toHaveLength(2);
    expect(out[0]!.cluster_id).toBe("c01");
    expect(out[1]!.cluster_id).toBeNull();
  });

  test("parses bare JSON judge output whose rationale contains literal triple backticks", () => {
    const raw = JSON.stringify({
      case_id: "zeroclaw-13707",
      findings: [
        {
          finding_id: "A-f01",
          arm_label: "Arm A",
          verdict: "real-important",
          defect_class: "other",
          evidence_location: "in-diff",
          difficulty: 2,
          actionability: "should-fix",
          cluster_id: "c01",
          rationale: "Fence in prose: ```cargo build``` is rendered literally.",
        },
      ],
    });
    const out = parseJudgeJsonResponse(raw, "zeroclaw-13707");
    expect(out).toHaveLength(1);
    expect(out[0]!.rationale).toContain("```cargo build```");
  });

  test("parses fenced JSON with inner triple backticks and braces in surrounding prose", () => {
    const payload = {
      case_id: "zeroclaw-13707",
      findings: [
        {
          finding_id: "A-f01",
          arm_label: "Arm A",
          verdict: "real-minor",
          defect_class: "logic-edge-case",
          evidence_location: "in-diff",
          difficulty: 1,
          actionability: "nice-to-have",
          cluster_id: null,
          rationale: "Inline fence ```cargo build``` in rationale.",
        },
      ],
    };
    const rawWithBeforeAndAfter = [
      "Here is the verdict {note before}",
      "```json",
      JSON.stringify(payload, null, 2),
      "```",
      "Trailing prose {note after}",
    ].join("\n");
    const out = parseJudgeJsonResponse(rawWithBeforeAndAfter, "zeroclaw-13707");
    expect(out).toHaveLength(1);
    expect(out[0]!.rationale).toBe("Inline fence ```cargo build``` in rationale.");
    expect(out[0]!.cluster_id).toBe("solo-A-f01");
  });

  test("validates a structured_output object directly even when rationale contains triple backticks", () => {
    const out = validateJudgePayload(
      {
        case_id: "zeroclaw-13707",
        findings: [
          {
            finding_id: "B-f01",
            arm_label: "Arm B",
            verdict: "false-positive",
            defect_class: "other",
            evidence_location: "in-diff",
            difficulty: 1,
            actionability: "noise",
            cluster_id: "c01",
            rationale: "Quoted ```cargo build``` snippet is unrelated.",
          },
        ],
      },
      "zeroclaw-13707",
    );
    expect(out).toHaveLength(1);
    expect(out[0]!.rationale).toContain("```cargo build```");
    expect(out[0]!.cluster_id).toBeNull();
    expect(() => parseJudgeJsonResponse("not json at all", "zeroclaw-13707")).toThrow(
      "Judge output for zeroclaw-13707 contained no JSON object",
    );
    expect(() => parseJudgeJsonResponse('{"case_id":"zeroclaw-13707"}', "zeroclaw-13707")).toThrow(
      "Judge JSON for zeroclaw-13707 missing 'findings' array",
    );
  });

  test("computeModeAnalytics never blends representative and target, and computes head-to-head + clean PR 0-FP", () => {
    const keys: BlindKeyEntry[] = [
      {
        id: "rep-1",
        mode: "representative",
        target_kind: "",
        repo: "middleapi/orpc",
        pr: 1,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman", model_disclosed: "wachiman@2.0.0-beta.3" },
          "Arm B": { tool: "coderabbit", model_disclosed: "oss" },
        },
      },
      {
        id: "rep-2-clean",
        mode: "representative",
        target_kind: "",
        repo: "middleapi/orpc",
        pr: 2,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman", model_disclosed: "wachiman@2.0.0-beta.3" },
          "Arm B": { tool: "coderabbit", model_disclosed: "oss" },
        },
      },
      {
        id: "tgt-1",
        mode: "target",
        target_kind: "rival-challenge",
        repo: "middleapi/orpc",
        pr: 3,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman", model_disclosed: "wachiman@2.0.0-beta.3" },
          "Arm B": { tool: "coderabbit", model_disclosed: "oss" },
        },
      },
    ];

    const judged = new Map<string, JudgePacketResult>([
      [
        "rep-1",
        {
          case_id: "rep-1",
          judge_model: "claude-sonnet-5-5(high)",
          cost_usd: 0.2,
          duration_ms: 10_000,
          findings: [
            // Shared bug c01
            { finding_id: "A-f01", arm_label: "Arm A", verdict: "real-important", defect_class: "async-concurrency", evidence_location: "cross-file", difficulty: 4, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "race" },
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-important", defect_class: "async-concurrency", evidence_location: "cross-file", difficulty: 4, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "race" },
            // Wachiman-only bug c02
            { finding_id: "A-f02", arm_label: "Arm A", verdict: "real-critical", defect_class: "security-auth", evidence_location: "in-diff", difficulty: 3, actionability: "must-fix-before-merge", cluster_id: "c02", rationale: "auth bypass" },
          ],
        },
      ],
      [
        "rep-2-clean",
        {
          case_id: "rep-2-clean",
          judge_model: "claude-sonnet-5-5(high)",
          cost_usd: 0.1,
          duration_ms: 5_000,
          findings: [
            // Rival FP on clean PR; Wachiman stayed silent (0 findings)
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "false-positive", defect_class: "other", evidence_location: "in-diff", difficulty: 1, actionability: "noise", cluster_id: null, rationale: "guarded" },
          ],
        },
      ],
      [
        "tgt-1",
        {
          case_id: "tgt-1",
          judge_model: "claude-sonnet-5-5(high)",
          cost_usd: 0.25,
          duration_ms: 12_000,
          findings: [
            // Rival-only bug on target stress-test
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-important", defect_class: "cross-file-contract", evidence_location: "cross-file", difficulty: 5, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "caller mismatch" },
          ],
        },
      ],
    ]);

    const summaries: WachimanRunSummary[] = [
      { id: "rep-1", mode: "representative", repo: "middleapi/orpc", pr: 1, engine_version: "2.0.0-beta.3", model: "claude-sonnet-5-5", verifier_model: "claude-sonnet-5-5", tier: "exhaustive", cost_usd: 0.8, stage_costs: { patrol_usd: 0.3, lead_usd: 0.1, specialists_usd: 0.3, verifier_usd: 0.1, other_usd: 0 }, calls: 5, turns: 36, wall_seconds: 140, findings_count: 2, verifier_dropped: 0, partial: false, output_json: "", log_file: "" },
      { id: "rep-2-clean", mode: "representative", repo: "middleapi/orpc", pr: 2, engine_version: "2.0.0-beta.3", model: "claude-sonnet-5-5", verifier_model: "claude-sonnet-5-5", tier: "light", cost_usd: 0.2, stage_costs: { patrol_usd: 0.2, lead_usd: 0, specialists_usd: 0, verifier_usd: 0, other_usd: 0 }, calls: 1, turns: 10, wall_seconds: 40, findings_count: 0, verifier_dropped: 0, partial: false, output_json: "", log_file: "" },
      { id: "tgt-1", mode: "target", repo: "middleapi/orpc", pr: 3, engine_version: "2.0.0-beta.3", model: "claude-sonnet-5-5", verifier_model: "claude-sonnet-5-5", tier: "exhaustive", cost_usd: 1.0, stage_costs: { patrol_usd: 0.4, lead_usd: 0.1, specialists_usd: 0.4, verifier_usd: 0.1, other_usd: 0 }, calls: 6, turns: 44, wall_seconds: 180, findings_count: 0, verifier_dropped: 0, partial: false, output_json: "", log_file: "" },
    ];

    const rep = computeModeAnalytics("representative", keys, judged, summaries);
    const tgt = computeModeAnalytics("target", keys, judged, summaries);

    expect(rep.pr_count).toBe(2);
    expect(rep.clean_pr_count).toBe(1);
    expect(rep.tools.wachiman!.important_clusters).toBe(2);
    expect(rep.tools.wachiman!.exclusive_important_clusters).toBe(1);
    expect(rep.tools.wachiman!.clean_pr_zero_fp_rate).toBe(1);
    expect(rep.tools.coderabbit!.clean_pr_zero_fp_rate).toBe(0);
    expect(rep.head_to_head[0]!.wachiman_only_important).toBe(1);
    expect(rep.head_to_head[0]!.rival_only_important).toBe(0);
    expect(rep.wachiman_economics!.mean_cost_usd).toBe(0.5);
    expect(rep.wachiman_economics!.cost_per_important_bug_usd).toBe(0.5);

    // Target mode stays strictly isolated
    expect(tgt.pr_count).toBe(1);
    expect(tgt.missed_important).toHaveLength(1);
    expect(tgt.missed_important[0]!.defect_class).toBe("cross-file-contract");

    const md = renderMarkdownReport([rep, tgt]);
    expect(md).toContain("Mode 1: Representative Sample");
    expect(md).toContain("Mode 2: Target Stress-Tests");
    expect(md).toContain("cross-file-contract");
  });

  test("supports multi-arm Wachiman comparison, escaped vs rival-challenge split, and cross-family judge agreement", () => {
    const keys: BlindKeyEntry[] = [
      {
        id: "esc-1",
        mode: "target",
        target_kind: "escaped",
        repo: "gofiber/fiber",
        pr: 100,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman-beta3", model_disclosed: "wachiman@beta3" },
          "Arm B": { tool: "wachiman-wave1", model_disclosed: "wachiman@wave1" },
          "Arm C": { tool: "coderabbit", model_disclosed: "oss" },
        },
      },
      {
        id: "rc-1",
        mode: "target",
        target_kind: "rival-challenge",
        repo: "browser-use/browser-use",
        pr: 200,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman-beta3", model_disclosed: "wachiman@beta3" },
          "Arm B": { tool: "wachiman-wave1", model_disclosed: "wachiman@wave1" },
          "Arm C": { tool: "cubic", model_disclosed: "oss" },
        },
      },
    ];

    const primary = new Map<string, JudgePacketResult>([
      [
        "esc-1",
        {
          case_id: "esc-1",
          judge_model: "claude-sonnet-5-5(high)",
          cost_usd: 0.15,
          duration_ms: 8000,
          findings: [
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-critical", defect_class: "async-concurrency", evidence_location: "cross-file", difficulty: 4, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "race on map" },
          ],
        },
      ],
      [
        "rc-1",
        {
          case_id: "rc-1",
          judge_model: "claude-sonnet-5-5(high)",
          cost_usd: 0.12,
          duration_ms: 7000,
          findings: [
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-important", defect_class: "security-auth", evidence_location: "in-diff", difficulty: 3, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "leak" },
            { finding_id: "C-f01", arm_label: "Arm C", verdict: "real-important", defect_class: "security-auth", evidence_location: "in-diff", difficulty: 3, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "leak" },
          ],
        },
      ],
    ]);

    const cross = new Map<string, JudgePacketResult>([
      [
        "esc-1",
        {
          case_id: "esc-1",
          judge_model: "gpt-6.2-sol(high)",
          cost_usd: 0,
          duration_ms: 9000,
          findings: [
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-important", defect_class: "async-concurrency", evidence_location: "cross-file", difficulty: 4, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "confirmed race" },
          ],
        },
      ],
      [
        "rc-1",
        {
          case_id: "rc-1",
          judge_model: "gpt-6.2-sol(high)",
          cost_usd: 0,
          duration_ms: 9000,
          findings: [
            { finding_id: "B-f01", arm_label: "Arm B", verdict: "real-important", defect_class: "security-auth", evidence_location: "in-diff", difficulty: 3, actionability: "must-fix-before-merge", cluster_id: "c01", rationale: "confirmed leak" },
            { finding_id: "C-f01", arm_label: "Arm C", verdict: "real-minor", defect_class: "security-auth", evidence_location: "in-diff", difficulty: 3, actionability: "should-fix", cluster_id: "c01", rationale: "minor leak" },
          ],
        },
      ],
    ]);

    expect(shouldRunCrossJudge(primary.get("esc-1")!, "target", 3)).toBe(true);

    const esc = computeModeAnalytics("target", keys, primary, [], {
      targetKindFilter: "escaped",
      primaryWachimanArm: "wachiman-wave1",
    });
    const rc = computeModeAnalytics("target", keys, primary, [], {
      targetKindFilter: "rival-challenge",
      primaryWachimanArm: "wachiman-wave1",
    });

    expect(esc.pr_count).toBe(1);
    expect(esc.tools["wachiman-wave1"]!.important_clusters).toBe(1);
    expect(esc.tools["wachiman-beta3"]!.important_clusters).toBe(0);
    // Pairwise wave1 vs beta3 comparison exists
    expect(esc.head_to_head.some((h) => h.wachiman_arm === "wachiman-wave1" && h.rival === "wachiman-beta3" && h.wachiman_only_important === 1)).toBe(true);

    expect(rc.pr_count).toBe(1);
    expect(rc.tools["wachiman-wave1"]!.important_clusters).toBe(1);
    expect(rc.tools.cubic!.important_clusters).toBe(1);

    const xAgree = computeCrossJudgeAgreement(keys, primary, cross);
    expect(xAgree).not.toBeNull();
    expect(xAgree!.findings_compared).toBe(3);
    expect(xAgree!.high_binary_agreement).toBeCloseTo(2 / 3, 3);
    expect(xAgree!.real_vs_noise_agreement).toBe(1);

    const md = renderMarkdownReport([esc, rc], xAgree);
    expect(md).toContain("Mode 2a: Target — Post-Merge Escaped Bugs");
    expect(md).toContain("Mode 2b: Target — Rival-Challenge P0/P1 Stress Tests");
    expect(md).toContain("Cross-Family Judge Verification");
  });

  test("parsePromptOnlyEnvelope extracts structured_output and falls back to fenced JSON in result", () => {
    const structured = JSON.stringify({
      total_cost_usd: 0.19,
      duration_ms: 32000,
      num_turns: 6,
      is_error: false,
      structured_output: {
        findings: [
          {
            severity: "high",
            path: "./src/auth.ts",
            line: 42,
            title: "Bypass on empty token",
            body: "Passing an empty bearer header skips validation.",
          },
        ],
      },
    });
    const r1 = parsePromptOnlyEnvelope(structured);
    expect(r1.costUsd).toBeCloseTo(0.19, 4);
    expect(r1.turns).toBe(6);
    expect(r1.findings).toHaveLength(1);
    expect(r1.findings[0]!.path).toBe("src/auth.ts");
    expect(r1.findings[0]!.line).toBe(42);

    const fenced = JSON.stringify({
      total_cost_usd: 0.11,
      duration_ms: 15000,
      num_turns: 3,
      result: 'Here you go:\n```json\n{"findings": []}\n```',
    });
    const r2 = parsePromptOnlyEnvelope(fenced);
    expect(r2.findings).toHaveLength(0);
    expect(r2.costUsd).toBeCloseTo(0.11, 4);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Pullfrog BYOK arm
// ---------------------------------------------------------------------------------------------------------------------

const PULLFROG_LOG_FIXTURE = [
  "build\tRun agent\t2026-12-14T10:00:01.1234567Z ##[group]Run pullfrog/pullfrog@v0",
  "build\tRun agent\t2026-12-14T10:00:02.0000000Z \u001b[36mPullfrog\u001b[0m starting",
  "build\tRun agent\t2026-12-14T10:00:02.5000000Z » model:   anthropic/claude-opus-5-5 (resolved from anthropic/claude-opus)",
  "build\tRun agent\t2026-12-14T10:00:02.5100000Z » effort:  high",
  "build\tRun agent\t2026-12-14T10:00:02.5200000Z » routed:  standard (jev: stakes 54, workload 73)",
  "build\tRun agent\t2026-12-14T10:00:02.5300000Z   model: anthropic/claude-opus",
  "build\tRun agent\t2026-12-14T10:00:02.5400000Z   effort: 0.5",
  "build\tRun agent\t2026-12-14T10:03:33.0000000Z ╔═══════╤════════════╤═════════════╤════════╤═════════╤══════════╗",
  "build\tRun agent\t2026-12-14T10:03:33.0000001Z ║ Input │ Cache Read │ Cache Write │ Output │ Total   │ Cost ($) ║",
  "build\tRun agent\t2026-12-14T10:03:33.0000002Z ╟───────┼────────────┼─────────────┼────────┼─────────┼──────────╢",
  "build\tRun agent\t2026-12-14T10:03:33.0000003Z ║ 42    │ 2066815    │ 118224      │ 19922  │ 2205003 │ 1.4031   ║",
  "build\tRun agent\t2026-12-14T10:03:33.0000004Z ╚═══════╧════════════╧═════════════╧════════╧═════════╧══════════╝",
  "build\tRun agent\t2026-12-14T10:03:33.1000000Z Pullfrog result: subtype=success, turns=27",
  "build\tRun agent\t2026-12-14T10:03:33.2000000Z Pullfrog completed in 211408ms",
].join("\n");

const MAP_ENTRY: PullfrogMapEntry = {
  id: "widget-7",
  mode: "representative",
  bucket: "byok-small",
  source_repo: "acme/widget",
  source_pr: 7,
  language: "ts",
  additions: 10,
  deletions: 2,
  changed_files: 2,
  base_sha: "a".repeat(40),
  head_sha: "b".repeat(40),
  replay_repo: "csdev19/bench-pf-widget",
  replay_pr: 3,
  replay_pr_url: "https://github.com/csdev19/bench-pf-widget/pull/3",
};

describe("pullfrog byok log + review parsing", () => {
  test("parsePullfrogActionsLog reads the cost box, turns, wall time, model, effort and tier", () => {
    const m = parsePullfrogActionsLog(PULLFROG_LOG_FIXTURE);
    expect(m.cost_usd).toBeCloseTo(1.4031, 6);
    expect(m.input_tokens).toBe(42);
    expect(m.cache_read_tokens).toBe(2066815);
    expect(m.cache_write_tokens).toBe(118224);
    expect(m.output_tokens).toBe(19922);
    expect(m.total_tokens).toBe(2205003);
    expect(m.turns).toBe(27);
    expect(m.wall_seconds).toBeCloseTo(211.408, 6);
    expect(m.model).toBe("anthropic/claude-opus-5-5");
    expect(m.effort).toBe("high");
    expect(m.tier).toBe("standard");
  });

  test("parsePullfrogActionsLog returns nulls (never zeros) when the log has no usage table", () => {
    const m = parsePullfrogActionsLog("some unrelated output\nPullfrog completed in 1500ms");
    expect(m.cost_usd).toBeNull();
    expect(m.total_tokens).toBeNull();
    expect(m.turns).toBeNull();
    expect(m.wall_seconds).toBeCloseTo(1.5, 6);
    expect(m.model).toBe("unknown");
    expect(m.tier).toBe("unknown");
  });

  test("extractWorkflowRunId reads the run id from the View workflow run link", () => {
    const body = "Looks fine.\n\n[View workflow run](https://github.com/csdev19/bench-pf-widget/actions/runs/9876543210/attempts/1)";
    expect(extractWorkflowRunId(body)).toBe("9876543210");
    expect(extractWorkflowRunId("see https://github.com/o/r/actions/runs/42 for details")).toBe("42");
    expect(extractWorkflowRunId("no link here")).toBeNull();
  });

  test("extractPullfrogBodyFindings parses ### Non-blocking bullets and strips bench-pf replay links", () => {
    const body = [
      "> ℹ️ No blocking issues. Two non-blocking findings below.",
      "",
      "**Approach:** sound.",
      "",
      "### Non-blocking",
      "",
      "- **A late shutdown stops the next Listen.** [`App.beginDraining`](https://github.com/csdev19/bench-pf-fiber/blob/abcdef012345/listen.go#L827-L835) sets `shutdownPending` when empty.",
      "- **Missing test.** Cover the double shutdown in `listen_test.go:180`.",
      "",
      "<sup>Using `claude-opus-5-5`</sup>",
    ].join("\n");
    const items = extractPullfrogBodyFindings(body);
    expect(items).toHaveLength(2);
    expect(items[0]!.path).toBe("listen.go");
    expect(items[0]!.line).toBe(827);
    expect(items[0]!.raw_severity).toBe("non-blocking");
    expect(items[0]!.text).toContain("listen.go:827");
    expect(detectBlindingLeaks(items[0]!.text)).toEqual([]);
    expect(items[1]!.path).toBe("listen_test.go");
    expect(items[1]!.line).toBe(180);
  });

  test("bucketFromNotes takes the manifest size bucket", () => {
    expect(bucketFromNotes("byok-heavy|go|escaped; fixed post-merge by #1")).toBe("byok-heavy");
    expect(bucketFromNotes("routine; consecutive-eligible")).toBe("unbucketed");
  });

  test("sanitizeForBlindJudge strips Pullfrog BYOK boilerplate and detectBlindingLeaks finds nothing", () => {
    const raw = [
      `<a href="https://pullfrog.com/docs/pr-reviews#severity"><img alt="P1" src="https://pullfrog.com/badges/p1.svg"></a> **Non-blocking** \`parseJob\` swallows the abort error, so a cancelled run is recorded as success.`,
      "",
      "Using `Promise.allSettled` here would be safer because callers rely on the thrown value.",
      "",
      "[Fix all ✅](https://pullfrog.com/fix/abc) · [Fix 👍s](https://pullfrog.com/fix/def)",
      "Fix all",
      "[View workflow run](https://github.com/csdev19/bench-pf-widget/actions/runs/9876543210/attempts/1)",
      "<details><summary>Pullfrog review metadata</summary>",
      "model: anthropic/claude-opus-5-5",
      "</details>",
      "<sup>Pullfrog ｜ Using `anthropic/claude-opus-5-5` ｜ [𝕏](https://x.com/pullfrog)</sup>",
      "Using `anthropic/claude-opus-5-5`",
    ].join("\n");
    const clean = sanitizeForBlindJudge(raw);
    expect(clean).toContain("`parseJob` swallows the abort error");
    expect(clean).toContain("Using `Promise.allSettled` here would be safer");
    for (const forbidden of ["Fix all", "Fix 👍", "View workflow run", "review metadata", "Non-blocking", "actions/runs", "claude-opus", "pullfrog"]) {
      expect(clean.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
    expect(detectBlindingLeaks(clean)).toEqual([]);
    expect(detectBlindingLeaks("see [View workflow run](https://github.com/o/r/actions/runs/1)").length).toBeGreaterThan(0);
  });
});

describe("hardened Pullfrog workflow", () => {
  test("guards the actor and exposes only the Anthropic credentials", () => {
    const yml = buildHardenedPullfrogWorkflowYaml("csdev19");
    expect(yml).toContain("if: github.actor == 'csdev19' || github.actor == 'pullfrog[bot]'");
    expect(yml).toContain("actions/checkout@v6");
    expect(yml).toContain("fetch-depth: 1");
    expect(yml).toContain("pullfrog/pullfrog@v0");
    expect(yml).toContain("prompt: ${{ inputs.prompt }}");
    expect(yml).toContain("workflow_dispatch:");
    expect(yml).toContain("ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}");
    const secretRefs = [...yml.matchAll(/secrets\.([A-Z_]+)/g)].map((m) => m[1]);
    expect(new Set(secretRefs)).toEqual(new Set(["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"]));
    expect(yml).not.toContain("GITHUB_TOKEN");
    expect(yml).not.toContain("secrets: inherit");
  });

  test("rejects an owner that could break out of the expression", () => {
    expect(() => buildHardenedPullfrogWorkflowYaml("x' || true || '")).toThrow();
    expect(() => buildHardenedPullfrogWorkflowYaml("")).toThrow();
  });
});

describe("pullfrog replay repos (setup / trigger / harvest / cleanup)", () => {
  const sh = (cwd: string, ...args: string[]) => {
    const r = defaultShell(["git", "-c", "user.name=t", "-c", "user.email=t@invalid", ...args], { cwd });
    if (!r.ok) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };

  test("planReplayRepos isolates one repo per source repo and disambiguates name collisions", () => {
    const row = (repo: string, id: string) => ({ id, repo }) as ManifestRow;
    const groups = planReplayRepos([row("a/orpc", "o1"), row("a/orpc", "o2"), row("b/fiber", "f1"), row("c/fiber", "f2")], "csdev19", "bench-pf-");
    expect(groups.map((g) => g.replayRepo)).toEqual(["csdev19/bench-pf-orpc", "csdev19/bench-pf-b-fiber", "csdev19/bench-pf-c-fiber"]);
    expect(groups[0]!.rows.map((r) => r.id)).toEqual(["o1", "o2"]);
  });

  test("setup builds zero-leak, CI-free branches, opens Draft PRs, and is idempotent", () => {
    const root = mkdtempSync(join(tmpdir(), "pf-byok-setup-"));
    try {
      // Upstream fixture: base -> head -> post-head (must never reach the replay repo).
      const src = join(root, "src");
      mkdirSync(join(src, ".github", "workflows"), { recursive: true });
      writeFileSync(join(src, ".github", "workflows", "ci.yml"), "name: upstream-ci\n");
      writeFileSync(join(src, "LICENSE"), "MIT upstream\n");
      writeFileSync(join(src, "a.ts"), "export const a = 1;\n");
      sh(src, "init", "-q", "-b", "main");
      sh(src, "add", "-A");
      sh(src, "commit", "-qm", "base");
      const baseSha = sh(src, "rev-parse", "HEAD");
      writeFileSync(join(src, "a.ts"), "export const a = 2;\n");
      writeFileSync(join(src, ".github", "workflows", "ci.yml"), "name: upstream-ci-changed\n");
      sh(src, "commit", "-qam", "head");
      const headSha = sh(src, "rev-parse", "HEAD");
      writeFileSync(join(src, "later.ts"), "export const later = true;\n");
      sh(src, "add", "-A");
      sh(src, "commit", "-qm", "post-head fix");
      const cache = join(root, "cache");
      mkdirSync(join(cache, "clones"), { recursive: true });
      sh(root, "clone", "-q", "--bare", src, join(cache, "clones", "acme__widget.git"));

      const remote = join(root, "remote.git");
      sh(root, "init", "-q", "--bare", remote);

      const manifest = join(root, "manifest.tsv");
      const row: ManifestRow = {
        id: "widget-7", mode: "representative", target_kind: "", repo: "acme/widget", pr: 7, language: "ts",
        base_sha: baseSha, head_sha: headSha, additions: 1, deletions: 1, changed_files: 1,
        rivals_present: "", rival_models: "", fix_sha: "", pr_url: "", notes: "byok-small|ts|routine; fixed post-merge by #99",
      };
      writeFileSync(manifest, formatManifestTsv([row]), "utf8");

      const calls: string[][] = [];
      let repoExists = false;
      let prOpened = false;
      const shell: Shell = (cmd, o) => {
        calls.push(cmd);
        if (cmd[0] === "gh") {
          const sub = cmd.slice(1, 3).join(" ");
          if (sub === "repo view") return { ok: repoExists, stdout: "{}", stderr: "", code: repoExists ? 0 : 1 };
          if (sub === "repo create") {
            repoExists = true;
            return { ok: true, stdout: "", stderr: "", code: 0 };
          }
          if (sub === "pr list") return { ok: true, stdout: prOpened ? '[{"number":3,"url":"https://github.com/csdev19/bench-pf-widget/pull/3"}]' : "[]", stderr: "", code: 0 };
          if (sub === "pr create") {
            prOpened = true;
            return { ok: true, stdout: "https://github.com/csdev19/bench-pf-widget/pull/3\n", stderr: "", code: 0 };
          }
          if (cmd[1] === "api") return { ok: true, stdout: "Bump a to 2\n", stderr: "", code: 0 };
          return { ok: false, stdout: "", stderr: "unexpected gh call", code: 1 };
        }
        if (cmd[0] === "git" && cmd[1] === "ls-remote") return defaultShell(["git", "ls-remote", "--heads", remote]);
        if (cmd[0] === "git" && cmd[1] === "push") return defaultShell(["git", "push", remote, ...cmd.slice(3)], o);
        return defaultShell(cmd, o);
      };
      const out = join(root, "out");
      const common = { manifestPath: manifest, owner: "csdev19", prefix: "bench-pf-", outDir: out, isPublic: true, cacheRoot: cache, workRoot: join(root, "work"), shell, log: () => {} };

      // Dry run: plan only, zero mutation.
      const dry = setupPullfrogReplayRepos({ ...common, dryRun: true });
      expect(dry.map[0]!.replay_repo).toBe("csdev19/bench-pf-widget");
      expect(calls).toHaveLength(0);
      expect(existsSync(join(out, "pullfrog-byok-map.json"))).toBe(false);

      setupPullfrogReplayRepos(common);
      const created = calls.find((c) => c.slice(0, 3).join(" ") === "gh repo create")!;
      expect(created).toContain("--public");
      const prCreate = calls.find((c) => c.slice(0, 3).join(" ") === "gh pr create")!;
      expect(prCreate).toContain("--draft");
      expect(prCreate[prCreate.indexOf("--base") + 1]).toBe("base/widget-7");
      expect(prCreate[prCreate.indexOf("--head") + 1]).toBe("head/widget-7");
      expect(prCreate[prCreate.indexOf("--title") + 1]).toBe("Bump a to 2");
      expect(prCreate.join(" ")).not.toMatch(/post-merge|#99|fix/i);

      // Pure upstream diff between base and head; upstream CI and post-head commits are gone.
      expect(sh(remote, "diff", "--name-only", "base/widget-7", "head/widget-7")).toBe("a.ts");
      expect(sh(remote, "ls-tree", "-r", "--name-only", "head/widget-7").split("\n").sort()).toEqual([
        ".github/workflows/pullfrog.yml", "LICENSE", "README-BENCHMARK.md", "README.md", "a.ts",
      ]);
      expect(sh(remote, "ls-tree", "-r", "--name-only", "main").split("\n")).toContain(".github/workflows/pullfrog.yml");
      expect(sh(remote, "show", "base/widget-7:.github/workflows/pullfrog.yml")).toBe(sh(remote, "show", "head/widget-7:.github/workflows/pullfrog.yml"));
      expect(sh(remote, "show", "head/widget-7:LICENSE")).toBe("MIT upstream");
      expect(sh(remote, "rev-list", "--count", "head/widget-7")).toBe("2");

      const map = JSON.parse(readFileSync(join(out, "pullfrog-byok-map.json"), "utf8")) as PullfrogMapEntry[];
      expect(map).toHaveLength(1);
      expect(map[0]).toMatchObject({ id: "widget-7", bucket: "byok-small", source_repo: "acme/widget", source_pr: 7, base_sha: baseSha, head_sha: headSha, replay_repo: "csdev19/bench-pf-widget", replay_pr: 3 });

      // Re-run: nothing is created or pushed again.
      calls.length = 0;
      setupPullfrogReplayRepos(common);
      const mutating = calls.filter((c) => ["gh repo create", "gh pr create", "git push"].includes(c.slice(0, 3).join(" ").replace(/^git push .*/, "git push")) || c[1] === "push");
      expect(mutating).toHaveLength(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("trigger posts the review command once per PR and respects --limit and a recorded trigger", async () => {
    const root = mkdtempSync(join(tmpdir(), "pf-byok-trigger-"));
    try {
      const mapPath = join(root, "map.json");
      const second = { ...MAP_ENTRY, id: "widget-8", replay_pr: 4 };
      writeFileSync(mapPath, JSON.stringify([MAP_ENTRY, second]), "utf8");
      const calls: string[][] = [];
      const shell: Shell = (cmd) => {
        calls.push(cmd);
        return { ok: true, stdout: "", stderr: "", code: 0 };
      };
      const sleeps: number[] = [];
      const res = await triggerPullfrogReviews({ mapPath, mode: "comment", model: "anthropic/claude-opus-5-5", effort: "high", delaySec: 2, limit: 1, shell, sleep: async (ms) => void sleeps.push(ms), log: () => {} });
      expect(res.triggered).toEqual(["widget-7"]);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toContain("@pullfrog review this pull request --model=anthropic/claude-opus-5-5 --effort=high");
      expect(sleeps).toEqual([2000]);
      // Second pass skips the already triggered PR and takes the next one.
      const again = await triggerPullfrogReviews({ mapPath, mode: "comment", delaySec: 0, shell, sleep: async () => {}, log: () => {} });
      expect(again.triggered).toEqual(["widget-8"]);
      expect(again.skipped).toEqual(["widget-7"]);
      // Dry run touches nothing.
      calls.length = 0;
      await triggerPullfrogReviews({ mapPath, force: true, dryRun: true, shell, sleep: async () => {}, log: () => {} });
      expect(calls).toHaveLength(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("harvest writes blind-sanitized pullfrog-byok reviews and a cost summary from the Actions log", () => {
    const root = mkdtempSync(join(tmpdir(), "pf-byok-harvest-"));
    try {
      const mapPath = join(root, "map.json");
      writeFileSync(mapPath, JSON.stringify([MAP_ENTRY]), "utf8");
      const bot = { login: "pullfrog[bot]" };
      const pages: Record<string, unknown[]> = {
        "repos/csdev19/bench-pf-widget/pulls/3/reviews": [
          { id: 11, user: bot, commit_id: "c".repeat(40), submitted_at: "2026-12-14T10:03:00Z", html_url: "https://github.com/x/y/pull/3#r11", body: "Two issues.\n\n[View workflow run](https://github.com/csdev19/bench-pf-widget/actions/runs/9876543210/attempts/1)" },
        ],
        "repos/csdev19/bench-pf-widget/pulls/3/comments": [
          { id: 21, user: bot, pull_request_review_id: 11, path: "src/a.ts", line: 12, body: '<img alt="P1" src="https://pullfrog.com/badges/p1.svg"> **Non-blocking** Null deref when the header is missing.\n[Fix all ✅](https://pullfrog.com/fix/x)' },
          { id: 22, user: bot, pull_request_review_id: 11, path: "src/b.ts", line: null, original_line: 5, body: "Unclosed handle on the error path." },
          { id: 23, user: bot, pull_request_review_id: 11, in_reply_to_id: 21, path: "src/a.ts", line: 12, body: "reply, not a finding" },
          { id: 24, user: { login: "someone" }, path: "src/a.ts", line: 1, body: "human comment" },
        ],
        "repos/csdev19/bench-pf-widget/issues/3/comments": [],
      };
      const shell: Shell = (cmd) => {
        if (cmd[0] === "gh" && cmd[1] === "api") {
          const key = cmd[cmd.length - 1]!;
          return { ok: true, stdout: JSON.stringify([pages[key] ?? []]), stderr: "", code: 0 };
        }
        if (cmd[0] === "gh" && cmd[1] === "run") {
          expect(cmd).toContain("9876543210");
          return { ok: true, stdout: PULLFROG_LOG_FIXTURE, stderr: "", code: 0 };
        }
        return { ok: false, stdout: "", stderr: "unexpected", code: 1 };
      };
      const res = harvestPullfrogByok({ mapPath, outDir: root, shell, log: () => {} });
      expect(res.reviews).toBe(1);
      const review = (JSON.parse(readFileSync(join(root, "pullfrog-byok-reviews", "widget-7.json"), "utf8")) as CapturedBotReview[])[0]!;
      expect(review.bot).toBe("pullfrog-byok");
      expect(review.repo).toBe("acme/widget");
      expect(review.model_disclosed).toBe("anthropic/claude-opus-5-5");
      expect(review.findings.map((f) => [f.path, f.line])).toEqual([["src/a.ts", 12], ["src/b.ts", 5]]);
      expect(review.findings[0]!.raw_severity).toBe("P1");
      for (const f of review.findings) expect(detectBlindingLeaks(f.text)).toEqual([]);
      expect(review.findings[0]!.text).toContain("Null deref when the header is missing.");
      const summary = JSON.parse(readFileSync(join(root, "pullfrog-byok-runs", "summary.json"), "utf8")) as ExternalArmRunSummary[];
      expect(summary).toHaveLength(1);
      expect(summary[0]).toMatchObject({ id: "widget-7", tool: "pullfrog-byok", bucket: "byok-small", cost_usd: 1.4031, turns: 27, tier: "standard", effort: "high", findings_count: 2, run_id: "9876543210" });
      expect(summary[0]!.wall_seconds).toBeCloseTo(211.408, 6);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("cleanup deletes the secret from every distinct replay repo and tolerates already-absent secrets", () => {
    const root = mkdtempSync(join(tmpdir(), "pf-byok-cleanup-"));
    try {
      const mapPath = join(root, "map.json");
      writeFileSync(mapPath, JSON.stringify([MAP_ENTRY, { ...MAP_ENTRY, id: "widget-8" }, { ...MAP_ENTRY, id: "other-1", replay_repo: "csdev19/bench-pf-other" }]), "utf8");
      const calls: string[][] = [];
      const shell: Shell = (cmd) => {
        calls.push(cmd);
        const absent = cmd.includes("csdev19/bench-pf-other");
        return { ok: !absent, stdout: "", stderr: absent ? "HTTP 404: Not Found" : "", code: absent ? 1 : 0 };
      };
      const res = cleanupPullfrogSecrets({ mapPath, shell, log: () => {} });
      expect(calls.map((c) => c.slice(0, 4).join(" "))).toEqual(["gh secret delete ANTHROPIC_API_KEY", "gh secret delete ANTHROPIC_API_KEY"]);
      expect(res.deleted).toEqual(["csdev19/bench-pf-widget:ANTHROPIC_API_KEY"]);
      expect(res.failed).toEqual([]);
      calls.length = 0;
      cleanupPullfrogSecrets({ mapPath, dryRun: true, shell, log: () => {} });
      expect(calls).toHaveLength(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("pullfrog-byok as an anonymized arm: packets + report", () => {
  const row = (id: string, pr: number): ManifestRow => ({
    id, mode: "representative", target_kind: "", repo: "acme/widget", pr, language: "ts",
    base_sha: "a".repeat(40), head_sha: "b".repeat(40), additions: 10, deletions: 1, changed_files: 1,
    rivals_present: "pullfrog", rival_models: "pullfrog:deepseek-v4.1-flash-1017", fix_sha: "", pr_url: "", notes: "byok-small|ts|routine",
  });
  const captured = (bot: CapturedBotReview["bot"], id: string, text: string): CapturedBotReview[] => [
    { repo: "acme/widget", pr: 1, bot, bot_login: "pullfrog[bot]", commit_id: "c", review_id: 1, submitted_at: "", model_disclosed: bot === "pullfrog" ? "deepseek-v4.1-flash-1017" : "anthropic/claude-opus-5-5", url: "", findings: [{ local_id: "f01", path: `src/${id}.ts`, line: 3, text }], raw_body_excerpt: "" },
  ];

  test("buildAllPackets shuffles extra bot dirs in as a separate arm from live OSS pullfrog, with zero leaks", () => {
    const root = mkdtempSync(join(tmpdir(), "pf-byok-packets-"));
    try {
      for (const d of ["wachiman-runs", "bot-reviews", "pullfrog-byok-reviews"]) mkdirSync(join(root, d), { recursive: true });
      const manifest = join(root, "manifest.tsv");
      writeFileSync(manifest, formatManifestTsv([row("w-1", 1)]), "utf8");
      writeFileSync(join(root, "wachiman-runs", "w-1.json"), JSON.stringify({ findings: [{ title: "Race in cache", body: "Two writers interleave.", path: "src/w-1.ts", line: 9 }] }), "utf8");
      writeFileSync(join(root, "bot-reviews", "w-1.json"), JSON.stringify(captured("pullfrog", "w-1", "Typo in constant name.")), "utf8");
      writeFileSync(join(root, "pullfrog-byok-reviews", "w-1.json"), JSON.stringify(captured("pullfrog-byok", "w-1", "**Non-blocking** Null deref on `ctx`.\n[Fix all ✅](https://pullfrog.com/x)")), "utf8");

      const { written, keyPath } = buildAllPackets({
        manifestPath: manifest,
        wachimanRunsDir: join(root, "wachiman-runs"),
        botReviewsDir: join(root, "bot-reviews"),
        extraBotDirs: [join(root, "pullfrog-byok-reviews")],
        outDir: root,
        seed: "s",
      });
      expect(written).toBe(1);
      const key = JSON.parse(readFileSync(keyPath, "utf8")) as Record<string, BlindKeyEntry>;
      const tools = Object.values(key["w-1"]!.arms).map((a) => a.tool).sort();
      expect(tools).toEqual(["pullfrog", "pullfrog-byok", "wachiman"]);
      const md = readFileSync(join(root, "packets", "w-1.md"), "utf8");
      expect(detectBlindingLeaks(md)).toEqual([]);
      expect(md).toContain("Null deref on `ctx`.");
      expect(md).not.toMatch(/byok|non-blocking|fix all/i);

      // Without the extra dir the arm is absent.
      const plain = buildAllPackets({ manifestPath: manifest, wachimanRunsDir: join(root, "wachiman-runs"), botReviewsDir: join(root, "bot-reviews"), outDir: join(root, "plain"), seed: "s" });
      const plainKey = JSON.parse(readFileSync(plain.keyPath, "utf8")) as Record<string, BlindKeyEntry>;
      expect(Object.values(plainKey["w-1"]!.arms).map((a) => a.tool).sort()).toEqual(["pullfrog", "wachiman"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("report renders Wachiman vs Pullfrog BYOK economics overall and stratified by size bucket", () => {
    const keys: BlindKeyEntry[] = ["c1", "c2"].map((id, i) => ({
      id, mode: "representative", target_kind: "", repo: "acme/widget", pr: i + 1, seed: "s",
      arms: { "Arm A": { tool: "wachiman", model_disclosed: "wachiman@2" }, "Arm B": { tool: "pullfrog-byok", model_disclosed: "anthropic/claude-opus-5-5" } },
    }));
    const f = (finding_id: string, arm_label: string, verdict: JudgePacketResult["findings"][number]["verdict"], cluster_id: string | null): JudgePacketResult["findings"][number] => ({
      finding_id, arm_label, verdict, defect_class: "logic-edge-case", evidence_location: "in-diff", difficulty: 2, actionability: "should-fix", cluster_id, rationale: "r",
    });
    const judged = new Map<string, JudgePacketResult>([
      ["c1", { case_id: "c1", judge_model: "j", cost_usd: 0.1, duration_ms: 1, findings: [f("A-f01", "Arm A", "real-important", "c01"), f("B-f01", "Arm B", "real-important", "c01")] }],
      ["c2", { case_id: "c2", judge_model: "j", cost_usd: 0.1, duration_ms: 1, findings: [f("A-f01", "Arm A", "real-critical", "c01"), f("B-f01", "Arm B", "real-minor", "c02")] }],
    ]);
    const wRun = (id: string, cost: number): WachimanRunSummary => ({
      id, mode: "representative", repo: "acme/widget", pr: 1, engine_version: "2", model: "m", verifier_model: "m", tier: "standard", cost_usd: cost,
      stage_costs: { patrol_usd: cost, lead_usd: 0, specialists_usd: 0, verifier_usd: 0, other_usd: 0 }, calls: 1, turns: 10, wall_seconds: 100,
      findings_count: 1, verifier_dropped: 0, partial: false, output_json: "", log_file: "",
    });
    const bRun = (id: string, bucket: string, cost: number | null, turns: number | null, wall: number | null): ExternalArmRunSummary => ({
      id, mode: "representative", repo: "acme/widget", pr: 1, tool: "pullfrog-byok", bucket, model: "anthropic/claude-opus-5-5", effort: "high", tier: "standard",
      cost_usd: cost, input_tokens: null, cache_read_tokens: null, cache_write_tokens: null, output_tokens: null, total_tokens: null, turns, wall_seconds: wall,
      findings_count: 1, run_id: null, replay_repo: "o/r", replay_pr_url: "",
    });

    const a = computeModeAnalytics("representative", keys, judged, [wRun("c1", 0.5), wRun("c2", 1.5)], {
      pullfrogByokSummaries: [bRun("c1", "byok-small", 1.0, 20, 200), bRun("c2", "byok-medium", 3.0, 40, 400)],
    });
    const h = a.byok_head_to_head!;
    expect(h.shared_prs).toBe(2);
    expect(h.overall.wachiman).toMatchObject({ prs: 2, total_usd: 2, mean_usd: 1, median_usd: 1, high_bugs: 2, real_bugs: 2, usd_per_high_bug: 1, usd_per_real_bug: 1, mean_turns: 10, mean_wall_seconds: 100 });
    expect(h.overall.byok).toMatchObject({ prs: 2, total_usd: 4, mean_usd: 2, high_bugs: 1, real_bugs: 2, usd_per_high_bug: 4, usd_per_real_bug: 2, mean_turns: 30, mean_wall_seconds: 300 });
    expect(Object.keys(h.by_bucket)).toEqual(["byok-medium", "byok-small"]);
    expect(h.by_bucket["byok-small"]!.byok).toMatchObject({ prs: 1, total_usd: 1, usd_per_high_bug: 1 });
    expect(h.by_bucket["byok-small"]!.wachiman).toMatchObject({ total_usd: 0.5, usd_per_high_bug: 0.5 });
    expect(h.by_bucket["byok-medium"]!.byok).toMatchObject({ high_bugs: 0, real_bugs: 1, usd_per_high_bug: null, usd_per_real_bug: 3 });

    const md = renderMarkdownReport([a]);
    expect(md).toContain("### Cost & Efficiency Head-to-Head: Wachiman v2 vs Pullfrog BYOK");
    expect(md).toContain("| `byok-small` | pullfrog-byok | 1 | $1.00 |");
    expect(md).toContain("| `byok-medium` | wachiman | 1 | $1.50 |");
    expect(md).toContain("| **Overall** | pullfrog-byok | 2 | $2.00 | $2.00 | $4.00 | $4.00 | $2.00 | 1 / 2 | 30.0 | 300s |");

    // Unparseable cost stays n/a, never a fake zero.
    const unpriced = computeModeAnalytics("representative", keys, judged, [wRun("c1", 0.5), wRun("c2", 1.5)], {
      pullfrogByokSummaries: [bRun("c1", "byok-small", null, null, null)],
    });
    expect(unpriced.byok_head_to_head!.overall.byok).toMatchObject({ prs: 1, priced_prs: 0, total_usd: 0, mean_usd: null, usd_per_high_bug: null, mean_turns: null });

    // No BYOK summaries -> no section.
    expect(computeModeAnalytics("representative", keys, judged, [wRun("c1", 0.5)]).byok_head_to_head).toBeUndefined();
  });
});

describe("version comparison scorecard & release gates (compare.ts)", () => {
  const mkSummary = (id: string, cost: number, tier = "light", partial = false): WachimanRunSummary => ({
    id,
    mode: "representative",
    repo: "acme/widget",
    pr: 1,
    engine_version: "2.0.0",
    model: "claude-sonnet-5-5",
    verifier_model: "claude-sonnet-5-5",
    tier,
    cost_usd: cost,
    stage_costs: { patrol_usd: cost * 0.7, lead_usd: cost * 0.1, specialists_usd: cost * 0.1, verifier_usd: cost * 0.1, other_usd: 0 },
    calls: 2,
    turns: 15,
    wall_seconds: 60,
    findings_count: 1,
    verifier_dropped: 0,
    partial,
    output_json: "",
    log_file: "",
  });

  const mkFinding = (
    finding_id: string,
    arm_label: string,
    verdict: JudgePacketResult["findings"][number]["verdict"],
    cluster_id: string | null,
    rationale = "verified mechanism",
  ): JudgePacketResult["findings"][number] => ({
    finding_id,
    arm_label,
    verdict,
    defect_class: "cross-file-contract",
    evidence_location: "cross-file",
    difficulty: 4,
    actionability: "must-fix-before-merge",
    cluster_id,
    rationale,
  });

  test("computeCostDistribution calculates mean, median, p95, max, stage split, and tiers", () => {
    const dist = computeCostDistribution([
      mkSummary("p1", 0.10, "light"),
      mkSummary("p2", 0.20, "light"),
      mkSummary("p3", 0.30, "standard"),
      mkSummary("p4", 0.40, "standard"),
      mkSummary("p5", 1.00, "exhaustive", true),
    ])!;
    expect(dist.prs).toBe(5);
    expect(dist.total_usd).toBeCloseTo(2.0, 4);
    expect(dist.mean_usd).toBeCloseTo(0.4, 4);
    expect(dist.median_usd).toBeCloseTo(0.3, 4);
    expect(dist.p95_usd).toBeCloseTo(1.0, 4);
    expect(dist.max_usd).toBeCloseTo(1.0, 4);
    expect(dist.partial_runs).toBe(1);
    expect(dist.tiers).toEqual({ light: 2, standard: 2, exhaustive: 1 });
  });

  test("evaluateReleaseGates separates Mode 1 and Mode 2, passes when gates are met, and catches regressions/FPs/cost", () => {
    const keyMap: Record<string, BlindKeyEntry> = {
      "ctrl-1": {
        id: "ctrl-1",
        mode: "representative",
        target_kind: "",
        repo: "acme/a",
        pr: 1,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman-beta4", model_disclosed: "beta4" },
          "Arm B": { tool: "wachiman-w1w3", model_disclosed: "w1w3" },
        },
      },
      "rep-2": {
        id: "rep-2",
        mode: "representative",
        target_kind: "",
        repo: "acme/b",
        pr: 2,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman-beta4", model_disclosed: "beta4" },
          "Arm B": { tool: "wachiman-w1w3", model_disclosed: "w1w3" },
        },
      },
      "esc-3": {
        id: "esc-3",
        mode: "target",
        target_kind: "escaped",
        repo: "acme/c",
        pr: 3,
        seed: "s",
        arms: {
          "Arm A": { tool: "wachiman-beta4", model_disclosed: "beta4" },
          "Arm B": { tool: "wachiman-w1w3", model_disclosed: "w1w3" },
        },
      },
    };

    // PASS case: candidate retains ctrl-1, gains rep-2 (Mode 1) and esc-3 (Mode 2), 0 FP on both judges, $0.38/PR <= $0.45
    const primaryPass: JudgePacketResult[] = [
      { case_id: "ctrl-1", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("A-f01", "Arm A", "real-important", "c01"), mkFinding("B-f01", "Arm B", "real-important", "c01")] },
      { case_id: "rep-2", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("B-f01", "Arm B", "real-important", "c01", "gained regex bug")] },
      { case_id: "esc-3", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("B-f01", "Arm B", "real-critical", "c01", "gained escaped bug")] },
    ];
    const crossPass: JudgePacketResult[] = primaryPass.map((p) => ({ ...p, judge_model: "gpt-6.3-astra(medium)" }));

    const passSc = evaluateReleaseGates({
      keyMap,
      primaryJudged: primaryPass,
      crossJudged: crossPass,
      baselineTool: "wachiman-beta4",
      candidateTool: "wachiman-w1w3",
      baselineSummaries: [mkSummary("ctrl-1", 0.30), mkSummary("rep-2", 0.35), mkSummary("esc-3", 0.40)],
      candidateSummaries: [mkSummary("ctrl-1", 0.32), mkSummary("rep-2", 0.38), mkSummary("esc-3", 0.44)],
      thresholds: { maxMeanCostUsd: 0.45, maxFp: 0, requiredCases: ["ctrl-1"] },
    });
    expect(passSc.overall_status).toBe("PASS");
    expect(passSc.sections.map((s) => s.mode)).toEqual(["representative", "target"]);
    expect(passSc.sections[0]!.primary.high_delta).toBe(1);
    expect(passSc.sections[0]!.primary.gained_high.map((e) => e.case_id)).toEqual(["rep-2"]);
    expect(passSc.sections[0]!.primary.lost_high).toEqual([]);
    expect(passSc.sections[1]!.primary.high_delta).toBe(1);

    const md = renderComparisonScorecard(passSc);
    expect(md).toContain("Release Gate Verdict:** **PASS**");
    expect(md).toContain("## Mode 1: Representative (2 PRs)");
    expect(md).toContain("## Mode 2: Target Stress-Tests (1 PRs — diagnostic, not blended)");
    expect(md).toContain("gained regex bug");
    expect(md).toContain("2026-12-pub-heldout-51.tsv");

    // FAIL case: candidate drops ctrl-1, adds 1 FP on cross-judge, and exceeds $0.45/PR
    const primaryFail: JudgePacketResult[] = [
      { case_id: "ctrl-1", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("A-f01", "Arm A", "real-important", "c01")] },
      { case_id: "rep-2", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.1, duration_ms: 1, findings: [] },
    ];
    const crossFail: JudgePacketResult[] = [
      { case_id: "ctrl-1", judge_model: "gpt-6.3-astra(medium)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("A-f01", "Arm A", "real-important", "c01")] },
      { case_id: "rep-2", judge_model: "gpt-6.3-astra(medium)", cost_usd: 0.1, duration_ms: 1, findings: [mkFinding("B-f01", "Arm B", "false-positive", null)] },
    ];
    const failSc = evaluateReleaseGates({
      keyMap,
      primaryJudged: primaryFail,
      crossJudged: crossFail,
      baselineTool: "wachiman-beta4",
      candidateTool: "wachiman-w1w3",
      candidateSummaries: [mkSummary("ctrl-1", 0.60), mkSummary("rep-2", 0.50)],
      thresholds: { maxMeanCostUsd: 0.45, maxFp: 0, requiredCases: ["ctrl-1"] },
    });
    expect(failSc.overall_status).toBe("FAIL");
    const byId = Object.fromEntries(failSc.gates.map((g) => [g.id, g.status]));
    expect(byId.zero_fp_primary).toBe("PASS");
    expect(byId.zero_fp_cross).toBe("FAIL");
    expect(byId.cost_ceiling).toBe("FAIL");
    expect(byId.no_control_regression).toBe("FAIL");
    expect(byId.no_mode1_high_regression).toBe("FAIL");
  });

  test("scoreComparisonFromOutDir and runVersionComparison --dry-run operate cleanly on disk", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "compare-test-"));
    try {
      const baseDir = join(tmp, "base-runs");
      const outDir = join(tmp, "out");
      mkdirSync(baseDir, { recursive: true });
      mkdirSync(join(outDir, "key"), { recursive: true });
      mkdirSync(join(outDir, "judged"), { recursive: true });
      const manifestPath = join(tmp, "manifest.tsv");
      writeFileSync(
        manifestPath,
        formatManifestTsv([
          {
            id: "case-1", mode: "representative", target_kind: "", repo: "acme/r", pr: 1, language: "ts",
            base_sha: "aaa", head_sha: "bbb", additions: 50, deletions: 10, changed_files: 2,
            rivals_present: "coderabbit", rival_models: "coderabbit:oss", fix_sha: "", pr_url: "https://example.com/1", notes: "",
          },
        ]),
      );

      // Dry-run plans all 6 steps without creating candidate subdir
      const dry = await runVersionComparison({
        manifestPath,
        outDir: join(tmp, "dry-out"),
        baseline: { tool: "wachiman-beta4", runsDir: baseDir },
        candidateTool: "wachiman-vnext",
        wachimanBin: "/fake/wachiman.js",
        thresholds: { maxMeanCostUsd: 0.45, maxFp: 0, requiredCases: ["case-1"] },
        dryRun: true,
      });
      expect(dry.plannedSteps).toHaveLength(6);
      expect(dry.plannedSteps[4]).toContain("gpt-6.3-astra (medium)");
      expect(existsSync(join(tmp, "dry-out"))).toBe(false);

      // Re-score on disk writes scorecard.md and scorecard.json
      writeFileSync(
        join(outDir, "key", "key.json"),
        JSON.stringify({
          "case-1": {
            id: "case-1", mode: "representative", target_kind: "", repo: "acme/r", pr: 1, seed: "s",
            arms: {
              "Arm A": { tool: "wachiman-beta4", model_disclosed: "beta4" },
              "Arm B": { tool: "wachiman-vnext", model_disclosed: "vnext" },
            },
          },
        }),
      );
      writeFileSync(
        join(outDir, "judged", "case-1.json"),
        JSON.stringify({ case_id: "case-1", judge_model: "claude-sonnet-5-5(high)", cost_usd: 0.05, duration_ms: 10, findings: [] }),
      );
      writeFileSync(join(baseDir, "summary.json"), JSON.stringify([mkSummary("case-1", 0.30)]));

      const res = scoreComparisonFromOutDir({
        outDir,
        baselineTool: "wachiman-beta4",
        candidateTool: "wachiman-vnext",
        baselineRunsDir: baseDir,
      });
      expect(res.scorecard.overall_status).toBe("PASS");
      expect(existsSync(res.markdownPath)).toBe(true);
      expect(existsSync(res.jsonPath)).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("frozen publication manifests partition 66 PRs cleanly into 15 dev + 51 held-out with zero overlap", () => {
    const manDir = join(import.meta.dir, "..", "manifests");
    const master = parseManifestTsv(join(manDir, "2026-12-pub-master-66.tsv"));
    const dev15 = parseManifestTsv(join(manDir, "2026-12-pub-track3-pullfrog-byok.tsv"));
    const heldout51 = parseManifestTsv(join(manDir, "2026-12-pub-heldout-51.tsv"));

    expect(master).toHaveLength(66);
    expect(dev15).toHaveLength(15);
    expect(heldout51).toHaveLength(51);

    const devIds = new Set(dev15.map((r) => r.id));
    const heldoutIds = new Set(heldout51.map((r) => r.id));
    const masterIds = new Set(master.map((r) => r.id));
    for (const id of devIds) expect(heldoutIds.has(id)).toBe(false);
    expect(devIds.size + heldoutIds.size).toBe(masterIds.size);
    for (const id of masterIds) expect(devIds.has(id) || heldoutIds.has(id)).toBe(true);
  });
});

describe("snapshot regression fixes (export-subst + PR metadata propagation)", () => {
  const gitIn = (cwd: string, args: string[], env?: Record<string, string | undefined>): string => {
    const r = Bun.spawnSync(["git", "-c", "user.name=test", "-c", "user.email=test@invalid", ...args], {
      cwd,
      env: env ?? process.env,
      stdout: "pipe",
      stderr: "pipe",
    });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr.toString("utf8")}`);
    return r.stdout.toString("utf8").trim();
  };

  function makeExportSubstBareRepo(root: string): { bareDir: string; baseSha: string; headSha: string } {
    const src = join(root, "src");
    mkdirSync(join(src, "src", "deps", "src", "luajit"), { recursive: true });
    gitIn(src, ["init", "-q", "-b", "main"]);
    // Mirrors bunkerity/bunkerweb's `src/deps/src/luajit/.gitattributes` + `.relver` ($Format:%ct$)
    // plus an `export-ignore` file and a repo `AGENTS.md` instruction file.
    writeFileSync(join(src, "src", "deps", "src", "luajit", ".gitattributes"), "/.relver export-subst\n*.ign export-ignore\n");
    writeFileSync(join(src, "src", "deps", "src", "luajit", ".relver"), "$Format:%ct$\n");
    writeFileSync(join(src, "src", "deps", "src", "luajit", "keep.ign"), "must survive export\n");
    writeFileSync(join(src, "AGENTS.md"), "Follow strict error handling.\n");
    writeFileSync(join(src, "src", "app.ts"), "export const throttleMs = 5000;\n");
    gitIn(src, ["add", "-A"]);
    gitIn(src, ["commit", "-qm", "base commit"], {
      ...process.env,
      GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
      GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
    });
    const baseSha = gitIn(src, ["rev-parse", "HEAD"]);

    // Second commit at a DIFFERENT timestamp that does NOT touch `.relver`
    writeFileSync(join(src, "src", "app.ts"), "export const throttleMs = 0;\n");
    gitIn(src, ["add", "-A"]);
    gitIn(src, ["commit", "-qm", "head commit"], {
      ...process.env,
      GIT_AUTHOR_DATE: "2026-02-15T12:34:56Z",
      GIT_COMMITTER_DATE: "2026-02-15T12:34:56Z",
    });
    const headSha = gitIn(src, ["rev-parse", "HEAD"]);

    // Post-head commit that MUST NEVER leak into fixtures
    writeFileSync(join(src, "src", "post-merge-fix.ts"), "export const leaked = true;\n");
    gitIn(src, ["add", "-A"]);
    gitIn(src, ["commit", "-qm", "post-merge fix"]);

    const bareDir = join(root, "bare.git");
    gitIn(root, ["clone", "--bare", "-q", src, bareDir]);
    return { bareDir, baseSha, headSha };
  }

  test("buildZeroLeakFixture produces zero diff on export-subst $Format:%ct$ files and preserves export-ignore", () => {
    const root = mkdtempSync(join(tmpdir(), "harness-export-subst-"));
    try {
      const { bareDir, baseSha, headSha } = makeExportSubstBareRepo(root);
      const fixtureDir = join(root, "fixture");
      const fixtureBase = buildZeroLeakFixture(bareDir, baseSha, headSha, fixtureDir);

      // Only the genuine upstream change appears in the diff — zero synthetic `.relver` diff.
      const changed = gitIn(fixtureDir, ["diff", "--name-only", fixtureBase, "HEAD"]).split("\n").filter(Boolean);
      expect(changed).toEqual(["src/app.ts"]);

      // `.relver` kept literal `$Format:%ct$` in both commits (not expanded to timestamps).
      expect(gitIn(fixtureDir, ["show", `${fixtureBase}:src/deps/src/luajit/.relver`])).toBe("$Format:%ct$");
      expect(gitIn(fixtureDir, ["show", "HEAD:src/deps/src/luajit/.relver"])).toBe("$Format:%ct$");

      // `export-ignore` files are preserved; post-head commits never leak.
      expect(readFileSync(join(fixtureDir, "src", "deps", "src", "luajit", "keep.ign"), "utf8")).toBe(
        "must survive export\n",
      );
      expect(existsSync(join(fixtureDir, "src", "post-merge-fix.ts"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("materializeReplayTree (pullfrog-byok) avoids export-subst diffs and preserves export-ignore files", () => {
    const root = mkdtempSync(join(tmpdir(), "harness-pf-export-subst-"));
    try {
      const { bareDir, baseSha, headSha } = makeExportSubstBareRepo(root);
      const work = join(root, "replay");
      mkdirSync(work, { recursive: true });
      gitIn(work, ["init", "-q", "-b", "main"]);

      materializeReplayTree(defaultShell, bareDir, baseSha, work, { "README-BENCHMARK.md": "bench\n" });
      gitIn(work, ["add", "-A", "-f"]);
      gitIn(work, ["commit", "-qm", "base"]);
      const baseCommit = gitIn(work, ["rev-parse", "HEAD"]);

      materializeReplayTree(defaultShell, bareDir, headSha, work, { "README-BENCHMARK.md": "bench\n" });
      gitIn(work, ["add", "-A", "-f"]);
      gitIn(work, ["commit", "-qm", "head"]);

      const changed = gitIn(work, ["diff", "--name-only", baseCommit, "HEAD"]).split("\n").filter(Boolean);
      expect(changed).toEqual(["src/app.ts"]);
      expect(gitIn(work, ["show", "HEAD:src/deps/src/luajit/.relver"])).toBe("$Format:%ct$");
      expect(existsSync(join(work, "src", "deps", "src", "luajit", "keep.ign"))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("sanitizePrMetadata preserves author intent while stripping bot summaries, walkthroughs, HTML comments, and post-review markers", () => {
    const rawBody = [
      "## Summary",
      "Remove manager fetch throttling intentionally so workspace creation always reads the latest base ref.",
      "",
      "<!-- This is an auto-generated comment: summarize by coderabbit.ai -->",
      "## Walkthrough",
      "CodeRabbit generated summary that must not leak.",
      "<!-- end of auto-generated comment: summarize by coderabbit.ai -->",
      "",
      "<!-- walkthrough_start -->",
      "Hidden walkthrough block",
      "<!-- walkthrough_end -->",
      "",
      "<!-- wachiman:pr-confidence:start -->",
      "Confidence: A",
      "<!-- wachiman:pr-confidence:end -->",
      "",
      "<details><summary>CodeRabbit Review Summary</summary>Bot notes</details>",
      "✅ Addressed in commit abc1234",
      "<!-- PR template placeholder -->",
      "",
      "## Testing",
      "- Verified `go test ./...` passes.",
    ].join("\n");

    const clean = sanitizePrMetadata("fix(workspace): remove fetch throttling on create\n", rawBody);
    expect(clean.title).toBe("fix(workspace): remove fetch throttling on create");
    expect(clean.body).toContain("Remove manager fetch throttling intentionally");
    expect(clean.body).toContain("Verified `go test ./...` passes.");
    expect(clean.body).not.toMatch(/coderabbit|walkthrough|wachiman|addressed in commit|placeholder|bot notes/i);
    expect(formatFixtureHeadCommitMessage(clean)).toContain("fix(workspace): remove fetch throttling on create\n\n## Summary");
    expect(formatFixtureHeadCommitMessage(null)).toBe("head");
  });

  test("runWachimanBenchmark propagates sanitized PR metadata via --input (review-input/1) and falls back cleanly when absent", async () => {
    const root = mkdtempSync(join(tmpdir(), "harness-pr-meta-run-"));
    try {
      const { bareDir, baseSha, headSha } = makeExportSubstBareRepo(root);
      const cacheRoot = join(root, "cache");
      const clonesDir = join(cacheRoot, "clones");
      mkdirSync(clonesDir, { recursive: true });
      gitIn(root, ["clone", "--bare", "-q", bareDir, join(clonesDir, "acme__demo.git")]);

      const manifestPath = join(root, "manifest.tsv");
      const row: ManifestRow = {
        id: "demo-10731",
        mode: "representative",
        target_kind: "",
        repo: "acme/demo",
        pr: 10731,
        language: "ts",
        base_sha: baseSha,
        head_sha: headSha,
        additions: 1,
        deletions: 1,
        changed_files: 1,
        rivals_present: "",
        rival_models: "",
        fix_sha: "",
        pr_url: "https://github.com/acme/demo/pull/10731",
        notes: "consecutive-eligible",
      };
      writeFileSync(manifestPath, formatManifestTsv([row]), "utf8");

      // Stub Wachiman binary that records argv, the `--input` JSON payload (when passed), and `git log -1` of `--repo-dir`.
      const capturePath = join(root, "captured.json");
      const fakeWachiman = join(root, "fake-wachiman.ts");
      writeFileSync(
        fakeWachiman,
        `import { readFileSync, writeFileSync } from "node:fs";
const argv = process.argv.slice(2);
const flag = (k: string) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const repoDir = flag("--repo-dir")!;
const inputPath = flag("--input");
const outPath = flag("--output")!;
const logMsg = Bun.spawnSync(["git", "-C", repoDir, "log", "-1", "--format=%B"], { stdout: "pipe" }).stdout.toString("utf8").trim();
const payload = inputPath ? JSON.parse(readFileSync(inputPath, "utf8")) : null;
writeFileSync(${JSON.stringify(capturePath)}, JSON.stringify({ argv, logMsg, payload }, null, 2));
writeFileSync(outPath, JSON.stringify({ engine: { version: "2.0.0-test" }, execution: { model: "stub", costUsdEstimate: 0, durationMs: 10 }, findings: [] }));
`,
        "utf8",
      );

      // Case 1: Sidecar `pr-meta/<id>.json` present -> passes `--input` with sanitized PR title/body, base AGENTS.md, and zero `.relver` diff.
      const outWithMeta = join(root, "out-with-meta");
      mkdirSync(join(outWithMeta, "pr-meta"), { recursive: true });
      writeFileSync(
        join(outWithMeta, "pr-meta", "demo-10731.json"),
        JSON.stringify({
          repo: "acme/demo",
          pr: 10731,
          title: "feat(workspace): remove fetch throttling",
          body: "Intentional behavior change: drop 5s throttle.\n<!-- This is an auto-generated comment: summarize by coderabbit.ai -->leaked<!-- end of auto-generated comment: summarize by coderabbit.ai -->",
        }),
        "utf8",
      );

      const res1 = await runWachimanBenchmark({
        manifestPath,
        outDir: outWithMeta,
        wachimanBin: fakeWachiman,
        cacheRoot,
        fetchPrMeta: false,
      });
      expect(res1.summaries).toHaveLength(1);
      const cap1 = JSON.parse(readFileSync(capturePath, "utf8")) as {
        argv: string[];
        logMsg: string;
        payload: ReturnType<typeof buildWachimanReviewInput> | null;
      };
      expect(cap1.argv).toContain("--input");
      expect(cap1.argv).not.toContain("--base");
      expect(cap1.logMsg).toContain("feat(workspace): remove fetch throttling");
      expect(cap1.logMsg).toContain("Intentional behavior change: drop 5s throttle.");
      expect(cap1.logMsg).not.toMatch(/coderabbit|leaked/i);
      expect(cap1.payload?.format).toBe("wachiman.review-input/1");
      expect(cap1.payload?.change.kind).toBe("pull-request");
      expect(cap1.payload?.change.title).toBe("feat(workspace): remove fetch throttling");
      expect(cap1.payload?.change.description).toBe("Intentional behavior change: drop 5s throttle.");
      expect(cap1.payload?.change.identifier).toBe("#10731");
      expect(cap1.payload?.files.map((f) => f.filename)).toEqual(["src/app.ts"]);
      expect(cap1.payload?.instructions.files.map((f) => f.path)).toEqual(["AGENTS.md"]);

      // Case 2: Older manifest with NO `pr-meta` and offline (`fetchPrMeta: false`) -> graceful fallback to `--base` and `"head"`.
      const outNoMeta = join(root, "out-no-meta");
      const res2 = await runWachimanBenchmark({
        manifestPath,
        outDir: outNoMeta,
        wachimanBin: fakeWachiman,
        cacheRoot,
        fetchPrMeta: false,
      });
      expect(res2.summaries).toHaveLength(1);
      const cap2 = JSON.parse(readFileSync(capturePath, "utf8")) as {
        argv: string[];
        logMsg: string;
        payload: unknown;
      };
      expect(cap2.argv).toContain("--base");
      expect(cap2.argv).not.toContain("--input");
      expect(cap2.logMsg).toBe("head");
      expect(cap2.payload).toBeNull();

      // resolvePrMetadata priority & graceful offline fallback
      expect(resolvePrMetadata(row, { prMetaDirs: [join(outNoMeta, "pr-meta")], cacheRoot, fetchFromGitHub: false })).toBeNull();
      const fromInline = resolvePrMetadata({ ...row, pr_title: "Inline title", pr_body: "Inline body" }, { fetchFromGitHub: false });
      expect(fromInline).toEqual({ repo: "acme/demo", pr: 10731, title: "Inline title", body: "Inline body" });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
