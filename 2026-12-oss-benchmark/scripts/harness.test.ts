import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  detectBlindingLeaks,
  extractDisclosedModel,
  identifyRivalBot,
  normalizeWachimanFinding,
  sanitizeForBlindJudge,
} from "./bots.ts";
import { parseJudgeJsonResponse, shouldRunCrossJudge } from "./judge.ts";
import { formatManifestTsv, isEligibleRepresentativePr } from "./mine.ts";
import { buildPacketMarkdown, deterministicShuffle, parseManifestTsv } from "./packets.ts";
import { computeCrossJudgeAgreement, computeModeAnalytics, renderMarkdownReport } from "./report.ts";
import { parsePromptOnlyEnvelope, parseWachimanLogMetrics } from "./run.ts";
import type { BlindKeyEntry, JudgePacketResult, ManifestRow, WachimanRunSummary } from "./types.ts";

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
