/**
 * Free-Tier Local Review Benchmark runner (`WACHIMAN_PROVIDER=opencode-free`).
 *
 * Runs interleaved Small / Medium / Large (+ XL) public OSS PRs using zero-leak 2-commit fixtures
 * against Wachiman's specialized `opencode-free` adapter, tracking per-PR quality outputs, latency,
 * tokens, effective throughput, context pressure (vs 200K free-tier cap), and exact quota-exhaustion
 * + recovery windows.
 */
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { buildZeroLeakFixture, ensureRepoCommits } from "../2026-12-oss-benchmark/scripts/run.ts";

interface ManifestRow {
  size_bucket: "S" | "M" | "L" | "XL";
  phase: string;
  id: string;
  mode: string;
  target_kind: string;
  repo: string;
  pr: string;
  language: string;
  base_sha: string;
  head_sha: string;
  additions: number;
  deletions: number;
  changed_files: number;
  notes: string;
}

function parseTsv(path: string): ManifestRow[] {
  const lines = readFileSync(path, "utf8").trim().split(/\r?\n/);
  const headers = lines[0]!.split("\t");
  return lines.slice(1).map((line) => {
    const cols = line.split("\t");
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => (rec[h] = cols[i] ?? ""));
    return {
      size_bucket: rec.size_bucket as ManifestRow["size_bucket"],
      phase: rec.phase!,
      id: rec.id!,
      mode: rec.mode!,
      target_kind: rec.target_kind!,
      repo: rec.repo!,
      pr: rec.pr!,
      language: rec.language!,
      base_sha: rec.base_sha!,
      head_sha: rec.head_sha!,
      additions: Number(rec.additions ?? 0),
      deletions: Number(rec.deletions ?? 0),
      changed_files: Number(rec.changed_files ?? 0),
      notes: rec.notes ?? "",
    };
  });
}

interface CallTelemetry {
  label: string;
  turns: number;
  durationMs: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  terminalReason?: string;
  error?: string;
}

function parseLogTelemetry(logText: string): {
  calls: CallTelemetry[];
  errors: string[];
  quotaSignals: string[];
  compactionMentions: number;
} {
  const calls: CallTelemetry[] = [];
  const errors: string[] = [];
  const quotaSignals: string[] = [];
  let compactionMentions = 0;

  for (const line of logText.split(/\r?\n/)) {
    if (/compact|context.?limit|context.?window|token.?limit/i.test(line)) {
      compactionMentions++;
    }
    if (/free[\s_-]?usage[\s_-]?limit|rate[\s_-]?limit|too many requests|\b429\b|quota/i.test(line)) {
      if (!line.includes("WACHIMAN_") && !line.includes("stop: complete")) {
        quotaSignals.push(line.trim().slice(0, 300));
      }
    }
    if (line.startsWith("wachiman-cost ")) {
      try {
        const j = JSON.parse(line.slice("wachiman-cost ".length)) as Record<string, unknown>;
        const usage = (j.usage ?? {}) as Record<string, unknown>;
        calls.push({
          label: String(j.label ?? "unknown"),
          turns: Number(j.turns ?? 0),
          durationMs: Number(j.duration_ms ?? 0),
          input: Number(usage.input ?? j.input_tokens ?? 0),
          output: Number(usage.output ?? j.output_tokens ?? 0),
          cacheRead: Number(usage.cacheRead ?? j.cache_read_tokens ?? 0),
          cacheWrite: Number(usage.cacheWrite ?? j.cache_write_tokens ?? 0),
          terminalReason: typeof j.terminal_reason === "string" ? j.terminal_reason : undefined,
          error: typeof j.error === "string" ? j.error : undefined,
        });
        if (typeof j.error === "string" && j.error) errors.push(j.error);
      } catch {
        // ignore malformed line
      }
    }
  }
  return { calls, errors, quotaSignals, compactionMentions };
}

function probeFreeEndpoint(model: string): { ok: boolean; durationMs: number; detail: string; tokens?: unknown } {
  const scratch = mkdtempSync(join(tmpdir(), "opencode-free-probe-"));
  const home = join(scratch, "home");
  const cfg = join(scratch, "cfg");
  const data = join(scratch, "data");
  const state = join(scratch, "state");
  const cache = join(scratch, "cache");
  for (const d of [home, cfg, data, state, cache]) mkdirSync(d, { recursive: true });
  const t0 = Date.now();
  try {
    const proc = Bun.spawnSync(
      ["opencode", "run", "--standalone", "--archived", "--format", "json", "-m", model],
      {
        cwd: scratch,
        stdin: new TextEncoder().encode("Reply with only the word OK."),
        stdout: "pipe",
        stderr: "pipe",
        env: {
          PATH: process.env.PATH,
          HOME: home,
          XDG_CONFIG_HOME: cfg,
          XDG_DATA_HOME: data,
          XDG_STATE_HOME: state,
          XDG_CACHE_HOME: cache,
          OPENCODE_DISABLE_AUTOUPDATE: "1",
          OPENCODE_DISABLE_PROJECT_CONFIG: "1",
        },
        timeout: 60_000,
      },
    );
    const durationMs = Date.now() - t0;
    const out = proc.stdout.toString("utf8");
    const err = proc.stderr.toString("utf8");
    let tokens: unknown;
    let errText = "";
    let sawFinish = false;
    for (const line of out.split("\n")) {
      if (!line.trim().startsWith("{")) continue;
      try {
        const ev = JSON.parse(line) as { type?: string; part?: { tokens?: unknown }; error?: unknown };
        if (ev.type === "step_finish") {
          sawFinish = true;
          tokens = ev.part?.tokens;
        } else if (ev.type === "error") {
          errText += JSON.stringify(ev.error);
        }
      } catch {
        // ignore
      }
    }
    const ok = proc.exitCode === 0 && sawFinish && !errText;
    return {
      ok,
      durationMs,
      detail: ok ? "OK" : `${errText} ${err}`.trim().slice(0, 500) || `exit=${proc.exitCode}`,
      tokens,
    };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function argVal(name: string, fallback?: string): string | undefined {
  const idx = process.argv.indexOf(name);
  return idx >= 0 ? process.argv[idx + 1] : fallback;
}
const hasFlag = (name: string) => process.argv.includes(name);

async function main() {
  const manifestPath = resolve(argVal("--manifest", join(import.meta.dir, "manifest-sml.tsv"))!);
  const outDir = resolve(argVal("--out", process.env.OUT_DIR ?? join(import.meta.dir, "out"))!);
  const wachimanBin = argVal("--wachiman-bin", process.env.WACHIMAN_BIN ?? "wachiman")!;
  const cacheRoot = resolve(argVal("--cache-root", process.env.CACHE_ROOT ?? join(tmpdir(), "wachiman-oss-bench-cache"))!);
  const effort = argVal("--effort", "low")!;
  const model = argVal("--model", "opencode/deepseek-v4.1-flash-free")!;
  const maxPrs = Number(argVal("--max-prs", "31"));
  const startAt = Number(argVal("--start-at", "1"));
  const stopOnQuota = !hasFlag("--continue-on-quota");
  const keepExisting = !hasFlag("--rerun");

  mkdirSync(outDir, { recursive: true });
  const runsDir = join(outDir, "runs");
  mkdirSync(runsDir, { recursive: true });
  const ledgerPath = join(outDir, "ledger.jsonl");
  const summaryPath = join(outDir, "summary.json");
  const quotaEventsPath = join(outDir, "quota-events.jsonl");

  const rows = parseTsv(manifestPath);
  const entries: Array<Record<string, unknown>> = [];

  if (existsSync(ledgerPath)) {
    for (const line of readFileSync(ledgerPath, "utf8").trim().split("\n").filter(Boolean)) {
      try {
        entries.push(JSON.parse(line));
      } catch {
        // ignore
      }
    }
  }

  let cumPrs = 0;
  const cumByBucket = { S: 0, M: 0, L: 0, XL: 0 };
  let cumCalls = 0;
  let cumTurns = 0;
  let cumInputTok = 0;
  let cumCacheReadTok = 0;
  let cumOutputTok = 0;

  for (const e of entries) {
    if (e.ok && !e.partial) {
      cumPrs++;
      const b = e.sizeBucket as keyof typeof cumByBucket;
      if (b in cumByBucket) cumByBucket[b]++;
    }
    cumCalls += Number(e.calls ?? 0);
    cumTurns += Number(e.turns ?? 0);
    cumInputTok += Number(e.inputTok ?? 0);
    cumCacheReadTok += Number(e.cacheReadTok ?? 0);
    cumOutputTok += Number(e.outputTok ?? 0);
  }

  const targetRows = rows.slice(startAt - 1, startAt - 1 + maxPrs);
  console.log(
    `[start] opencode-free benchmark: ${targetRows.length} PRs (seq ${startAt}..${startAt + targetRows.length - 1}), model=${model}, effort=${effort}, out=${outDir}`,
  );

  for (let i = 0; i < targetRows.length; i++) {
    const row = targetRows[i]!;
    const seq = startAt + i;
    const outJson = join(runsDir, `${row.id}.json`);
    const logFile = join(runsDir, `${row.id}.log`);

    const existing = entries.find((e) => e.prId === row.id && e.ok && !e.partial);
    if (keepExisting && existing && existsSync(outJson)) {
      console.log(`[kept] #${seq} [${row.size_bucket}] ${row.id} (${existing.wallSec}s, findings=${existing.findingsCount})`);
      continue;
    }

    const bareDir = ensureRepoCommits(cacheRoot, row.repo, row.base_sha, row.head_sha);
    const fixtureDir = join(tmpdir(), `wachiman-of-fix-${row.id}-${Date.now()}`);
    const startedAt = new Date().toISOString();
    const t0 = Date.now();
    try {
      const fixtureBase = buildZeroLeakFixture(bareDir, row.base_sha, row.head_sha, fixtureDir);
      const childEnv: Record<string, string | undefined> = {
        ...process.env,
        WACHIMAN_PROVIDER: "opencode-free",
        WACHIMAN_MODEL: model,
        WACHIMAN_VERIFIER_MODEL: model,
        WACHIMAN_EFFORT: effort,
        WACHIMAN_CALL_TIMEOUT_S: "1800",
        WACHIMAN_BUDGET_USD: "10",
        WACHIMAN_TELEMETRY: "0",
      };
      delete childEnv.ANTHROPIC_API_KEY;
      delete childEnv.OPENCODE_API_KEY;
      delete childEnv.WACHIMAN_PRICE_PER_MTOK;

      console.log(
        `[run ] #${seq} [${row.size_bucket}] ${row.id} (${row.additions + row.deletions}L, ${row.changed_files}f, ${row.language}) started ${startedAt}`,
      );
      const proc = Bun.spawnSync(
        [
          "bun",
          wachimanBin,
          "local",
          "--repo-dir",
          fixtureDir,
          "--base",
          fixtureBase,
          "--format",
          "json",
          "--result-version",
          "2",
          "--output",
          outJson,
        ],
        { env: childEnv, stdout: "pipe", stderr: "pipe" },
      );
      const wallSec = Math.round((Date.now() - t0) / 1000);
      const finishedAt = new Date().toISOString();
      const logText = `${proc.stdout.toString("utf8")}\n${proc.stderr.toString("utf8")}`;
      writeFileSync(logFile, logText, "utf8");

      const tel = parseLogTelemetry(logText);
      let result: Record<string, unknown> | undefined;
      if (existsSync(outJson)) {
        try {
          result = JSON.parse(readFileSync(outJson, "utf8")) as Record<string, unknown>;
        } catch {
          // ignore
        }
      }

      const exec = (result?.execution ?? {}) as Record<string, unknown>;
      const cov = (result?.coverage ?? {}) as Record<string, unknown>;
      const verif = (result?.verification ?? {}) as Record<string, unknown>;
      const findings = Array.isArray(result?.findings) ? (result.findings as Array<Record<string, unknown>>) : [];
      const squad = (result?.squad ?? {}) as Record<string, unknown>;
      const ledger = (result?.hunkLedger ?? {}) as Record<string, unknown>;

      const sevCounts: Record<string, number> = {};
      for (const f of findings) {
        const s = String(f.severity ?? "unknown");
        sevCounts[s] = (sevCounts[s] ?? 0) + 1;
      }

      const inputTok = tel.calls.reduce((a, c) => a + c.input, 0);
      const cacheReadTok = tel.calls.reduce((a, c) => a + c.cacheRead, 0);
      const cacheWriteTok = tel.calls.reduce((a, c) => a + c.cacheWrite, 0);
      const outputTok = tel.calls.reduce((a, c) => a + c.output, 0);
      const totalDurationMs = tel.calls.reduce((a, c) => a + c.durationMs, 0);
      const turns = tel.calls.reduce((a, c) => a + c.turns, 0);
      const callsCount = Number(exec.calls ?? tel.calls.length);
      const stop = String(exec.stop ?? (proc.exitCode === 0 ? "complete" : "error"));
      const partial = Boolean(cov.partial);
      const rejection = exec.rejection as { kind?: string; detail?: string } | undefined;
      const ok = proc.exitCode === 0 && existsSync(outJson) && stop !== "error";

      const quotaHit =
        stop === "quota" ||
        rejection?.kind === "rate_limit" ||
        rejection?.kind === "billing" ||
        tel.quotaSignals.length > 0;

      if (ok && !partial) {
        cumPrs++;
        cumByBucket[row.size_bucket]++;
      }
      cumCalls += callsCount;
      cumTurns += turns;
      cumInputTok += inputTok;
      cumCacheReadTok += cacheReadTok;
      cumOutputTok += outputTok;

      const entry = {
        seq,
        prId: row.id,
        sizeBucket: row.size_bucket,
        phase: row.phase,
        repo: row.repo,
        pr: row.pr,
        language: row.language,
        mode: row.mode,
        additions: row.additions,
        deletions: row.deletions,
        totalLines: row.additions + row.deletions,
        changedFiles: row.changed_files,
        startedAt,
        finishedAt,
        wallSec,
        exitCode: proc.exitCode,
        ok,
        stop,
        partial,
        rejection: rejection ?? null,
        quotaHit,
        quotaSignals: tel.quotaSignals,
        calls: callsCount,
        callsWithOutput: Number(exec.callsWithOutput ?? 0),
        turns,
        inputTok,
        cacheReadTok,
        cacheWriteTok,
        outputTok,
        totalTok: inputTok + cacheReadTok + cacheWriteTok + outputTok,
        avgCtxPerTurn: turns > 0 ? Math.round((inputTok + cacheReadTok) / turns) : 0,
        effectiveTokPerSec: totalDurationMs > 0 ? Number(((outputTok * 1000) / totalDurationMs).toFixed(1)) : 0,
        compactionMentions: tel.compactionMentions,
        errors: tel.errors,
        tier: String(squad.tier ?? "light"),
        findingsCount: findings.length,
        findingsBySeverity: sevCounts,
        hunksCovered: ledger.total ? `${ledger.covered ?? 0}/${ledger.total}` : null,
        verifierStatus: verif.status ?? null,
        verifierChecked: Array.isArray(verif.entries) ? verif.entries.length : 0,
        verifierDropped: Number(verif.dropped ?? 0),
        callBreakdown: tel.calls,
        cumulative: {
          completedPrs: cumPrs,
          byBucket: { ...cumByBucket },
          calls: cumCalls,
          turns: cumTurns,
          inputTok: cumInputTok,
          cacheReadTok: cumCacheReadTok,
          outputTok: cumOutputTok,
        },
      };

      entries.push(entry);
      appendFileSync(ledgerPath, JSON.stringify(entry) + "\n", "utf8");
      writeFileSync(summaryPath, JSON.stringify({ model, effort, updatedAt: finishedAt, entries }, null, 2) + "\n", "utf8");

      console.log(
        `[${ok && !partial ? "ok  " : quotaHit ? "QUOT" : "warn"}] #${seq} [${row.size_bucket}] ${row.id} stop=${stop} partial=${partial} wall=${wallSec}s calls=${callsCount} turns=${turns} outTok=${outputTok} (${entry.effectiveTokPerSec} tok/s) avgCtx=${entry.avgCtxPerTurn} findings=${findings.length} cumPRs=${cumPrs}`,
      );

      if (quotaHit) {
        const probe = probeFreeEndpoint(model);
        const quotaEvent = {
          event: "quota_hit",
          at: new Date().toISOString(),
          triggeredOnPr: row.id,
          sizeBucket: row.size_bucket,
          stop,
          rejection: rejection ?? null,
          quotaSignals: tel.quotaSignals,
          confirmProbe: probe,
          cumulative: entry.cumulative,
        };
        appendFileSync(quotaEventsPath, JSON.stringify(quotaEvent) + "\n", "utf8");
        console.log(`[QUOTA HIT] confirmed=${!probe.ok} detail=${probe.detail}`);
        if (stopOnQuota && !probe.ok) {
          console.log(`[stop] Free quota exhausted after ${cumPrs} completed PRs (${JSON.stringify(cumByBucket)}), ${cumTurns} turns. Exiting cleanly.`);
          break;
        }
      }
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true });
    }
  }
}

await main();
