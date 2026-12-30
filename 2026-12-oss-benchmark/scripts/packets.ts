/**
 * Builds strictly blinded, deterministic judge packets from Wachiman results + captured rival reviews.
 *
 * Guarantees:
 * - Deterministic per-case arm shuffle (using FNV-1a + Mulberry32 from `--seed` + `case_id`).
 * - Arm names are anonymized (`Arm A`, `Arm B`, ...).
 * - Unblind mapping is written to a separate `key.json` that the judge NEVER receives.
 * - Fails hard if any blinding leak pattern is detected in a generated packet.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { detectBlindingLeaks, normalizeWachimanFinding, sanitizeForBlindJudge } from "./bots.ts";
import type { ArmTool, BlindArm, BlindKeyEntry, CapturedBotReview, ManifestRow, NormalizedFinding } from "./types.ts";

function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deterministicShuffle<T>(items: readonly T[], seedKey: string): T[] {
  const out = [...items];
  const rand = mulberry32(fnv1a32(seedKey));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export interface ArmInput {
  tool: ArmTool;
  model_disclosed: string;
  findings: NormalizedFinding[];
}

export function buildPacketMarkdown(
  row: ManifestRow,
  arms: ArmInput[],
  seed: string,
): { markdown: string; key: BlindKeyEntry; blindArms: BlindArm[] } {
  const shuffled = deterministicShuffle(arms, `${seed}:${row.id}`);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const keyArms: BlindKeyEntry["arms"] = {};
  const blindArms: BlindArm[] = [];

  const sections: string[] = [
    `# Blind Review Packet: ${row.id}`,
    "",
    `- **Case ID:** \`${row.id}\``,
    `- **Repository:** \`${row.repo}\` (PR #${row.pr})`,
    `- **Reviewed Range:** \`${row.base_sha.slice(0, 10)}..${row.head_sha.slice(0, 10)}\``,
    `- **Diff Size:** ${row.changed_files} files, +${row.additions} / -${row.deletions}`,
    "",
    "Review the diff and cited files at the checked-out `head` commit. Evaluate every finding below",
    "independently according to the judge rubric, and cluster findings across arms that identify the",
    "same underlying root cause.",
    "",
  ];

  for (let i = 0; i < shuffled.length; i++) {
    const arm = shuffled[i]!;
    const letter = letters[i] ?? `X${i}`;
    const label = `Arm ${letter}`;
    keyArms[label] = { tool: arm.tool, model_disclosed: arm.model_disclosed };

    const blindFindings: BlindArm["findings"] = [];
    sections.push(`## ${label}`);
    sections.push("");
    if (arm.findings.length === 0) {
      sections.push("*(No findings raised by this reviewer.)*");
      sections.push("");
    } else {
      for (let fi = 0; fi < arm.findings.length; fi++) {
        const f = arm.findings[fi]!;
        const fid = `${letter}-f${String(fi + 1).padStart(2, "0")}`;
        const cleanText = sanitizeForBlindJudge(f.text);
        blindFindings.push({ finding_id: fid, path: f.path, line: f.line, text: cleanText });
        const loc = f.line > 0 ? `${f.path}:${f.line}` : f.path;
        sections.push(`### ${fid} — \`${loc}\``);
        sections.push("");
        sections.push(cleanText || "*(empty finding text)*");
        sections.push("");
      }
    }
    blindArms.push({ label, findings: blindFindings });
  }

  const markdown = sections.join("\n").trimEnd() + "\n";
  const leaks = detectBlindingLeaks(markdown);
  if (leaks.length > 0) {
    throw new Error(`Blinding leak detected in packet ${row.id}: ${leaks.join("; ")}`);
  }

  return {
    markdown,
    blindArms,
    key: {
      id: row.id,
      mode: row.mode,
      target_kind: row.target_kind,
      repo: row.repo,
      pr: row.pr,
      seed,
      arms: keyArms,
    },
  };
}

export function parseManifestTsv(tsvPath: string): ManifestRow[] {
  const lines = readFileSync(tsvPath, "utf8").trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0]!.split("\t");
  const idx = (name: string) => header.indexOf(name);
  return lines.slice(1).map((line) => {
    const cols = line.split("\t");
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 ? (cols[i] ?? "") : "";
    };
    const prTitle = get("pr_title");
    const prBody = get("pr_body");
    return {
      id: get("id"),
      mode: (get("mode") as ManifestRow["mode"]) || "representative",
      target_kind: (get("target_kind") as ManifestRow["target_kind"]) || "",
      repo: get("repo"),
      pr: Number(get("pr")),
      language: get("language"),
      base_sha: get("base_sha"),
      head_sha: get("head_sha"),
      additions: Number(get("additions") || 0),
      deletions: Number(get("deletions") || 0),
      changed_files: Number(get("changed_files") || 0),
      rivals_present: get("rivals_present"),
      rival_models: get("rival_models"),
      fix_sha: get("fix_sha"),
      pr_url: get("pr_url"),
      notes: get("notes"),
      ...(prTitle ? { pr_title: prTitle } : {}),
      ...(prBody ? { pr_body: prBody } : {}),
    };
  });
}

export interface WachimanArmSpec {
  tool: ArmTool;
  runsDir: string;
  label?: string;
}

export function buildAllPackets(opts: {
  manifestPath: string;
  wachimanRunsDir?: string;
  wachimanArms?: WachimanArmSpec[];
  botReviewsDir: string;
  /** Extra directories of `<id>.json` captured reviews (e.g. `pullfrog-byok-reviews`), shuffled as anonymized arms. */
  extraBotDirs?: string[];
  outDir: string;
  seed: string;
}): { written: number; keyPath: string } {
  const rows = parseManifestTsv(opts.manifestPath);
  const packetsDir = join(opts.outDir, "packets");
  const keyDir = join(opts.outDir, "key");
  mkdirSync(packetsDir, { recursive: true });
  mkdirSync(keyDir, { recursive: true });

  const wSpecs: WachimanArmSpec[] =
    opts.wachimanArms && opts.wachimanArms.length > 0
      ? opts.wachimanArms
      : [{ tool: "wachiman", runsDir: opts.wachimanRunsDir ?? join(opts.outDir, "wachiman-runs") }];

  const keys: Record<string, BlindKeyEntry> = {};
  let written = 0;

  for (const row of rows) {
    const arms: ArmInput[] = [];
    let hasAnyWachiman = false;

    for (const spec of wSpecs) {
      const wJsonPath = join(spec.runsDir, `${row.id}.json`);
      if (!existsSync(wJsonPath)) continue;
      hasAnyWachiman = true;
      const wRaw = JSON.parse(readFileSync(wJsonPath, "utf8")) as {
        findings?: Record<string, unknown>[];
        engine?: { version?: string };
        execution?: { model?: string };
      };
      const wFindings = (wRaw.findings ?? []).map((f, i) => normalizeWachimanFinding(f, i));
      const modelLabel =
        spec.label ?? `${spec.tool}@${wRaw.engine?.version ?? "local"}(${wRaw.execution?.model ?? "sonnet"})`;
      arms.push({
        tool: spec.tool,
        model_disclosed: modelLabel,
        findings: wFindings,
      });
    }
    if (!hasAnyWachiman) continue;

    if (opts.botReviewsDir) {
      const botReviewPath = join(opts.botReviewsDir, `${row.id}.json`);
      if (existsSync(botReviewPath)) {
        const reviews = JSON.parse(readFileSync(botReviewPath, "utf8")) as CapturedBotReview[];
        for (const rev of reviews) {
          arms.push({
            tool: rev.bot,
            model_disclosed: rev.model_disclosed,
            findings: rev.findings,
          });
        }
      }
    }

    for (const dir of opts.extraBotDirs ?? []) {
      const extraPath = join(dir, `${row.id}.json`);
      if (!existsSync(extraPath)) continue;
      const reviews = JSON.parse(readFileSync(extraPath, "utf8")) as CapturedBotReview[];
      for (const rev of reviews) {
        arms.push({ tool: rev.bot, model_disclosed: rev.model_disclosed, findings: rev.findings });
      }
    }

    const { markdown, key } = buildPacketMarkdown(row, arms, opts.seed);
    writeFileSync(join(packetsDir, `${row.id}.md`), markdown, "utf8");
    keys[row.id] = key;
    written++;
  }

  const keyPath = join(keyDir, "key.json");
  writeFileSync(keyPath, JSON.stringify(keys, null, 2) + "\n", "utf8");
  return { written, keyPath };
}
