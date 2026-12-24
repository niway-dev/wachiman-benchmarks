// DeepSeek V4.1 Flash Free, one session per pull request and prompt. No bug text is read or sent.
// usage: ENGINE=<wachiman checkout at 4d17d040 or later> bun --no-env-file deepseek.ts [how many pull requests]
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
await import(`${process.env.ENGINE}/src/providers/index`);
const { OpencodeFreeProvider } = await import(`${process.env.ENGINE}/src/providers/opencode-free`);
const C = `${process.env.HOME}/.cache/wachiman-validation-bench`;
const tasks = readFileSync(`${import.meta.dir}/tasks.txt`, "utf8").trim().split("\n");
const only = process.argv[2] ? Number(process.argv[2]) : tasks.length;
const schema = { type: "object", additionalProperties: false, required: ["findings"], properties: { findings: { type: "array", items: { type: "object", additionalProperties: false, required: ["path", "line", "severity", "title", "body"], properties: { path: { type: "string" }, line: { type: "integer" }, severity: { type: "string", enum: ["blocker", "fix", "consider"] }, title: { type: "string" }, body: { type: "string" } } } } } };
const END = `Report each defect once: the path relative to the repository root, the line in the head version, a severity ("blocker" fails for users if merged, "fix" wrong but does not block, "consider" minor), a title, and a body that names the input or state and the wrong result. No style, no praise.`;
const ARMS: Record<string, string> = {
  "deepseek-plain": `Review this pull request and report the bugs it introduces. The repository is checked out at the head commit; read whatever you need with your tools.\n${END}`,
  "deepseek-angles": `You are the finder in a review of this pull request. Another agent will check every candidate afterwards, so a candidate that turns out wrong is cheap and a defect you leave out is lost for good. If you half believe something, report it and say what you could not confirm.
The repository is checked out at the head commit. Make three separate passes, each over every changed hunk, and use your tools in each:
1. Lines: read the whole function around the hunk, not only the changed lines. Which input, state, timing or platform makes a line wrong?
2. Removed behaviour: for each deleted or replaced line, what did it guarantee, and where is that guaranteed now? If nowhere, that is a candidate.
3. Callers and callees: open the callers of each changed function, type, default or stored value, and the code it calls. Which of them still assumes the old behaviour, or does not behave as the change assumes?
When you notice that behaviour changes, do not stop at describing it: follow it to who receives the new behaviour and what happens to them. That a sibling does the same is not proof that it is right.
${END}`,
};
const provider = new OpencodeFreeProvider({ model: "opencode/deepseek-v4.1-flash-free", effort: "high" });
provider.preflight();
let stop = false;
const jobs = ["deepseek-angles", "deepseek-plain"].flatMap((a) => tasks.slice(0, only).map((t) => ({ t, a })));
async function work() {
  while (jobs.length && !stop) {
    const { t, a } = jobs.shift()!;
    const out = `${C}/runs/${a}/pass-1/${t}.json`;
    if (existsSync(out)) continue;
    const cwd = `${C}/snap/${t}`;
    const ch = JSON.parse(readFileSync(`${C}/inputs/${t}.json`, "utf8")).change;
    const diff = spawnSync("git", ["-C", cwd, "diff", "greptile-base", "HEAD"], { encoding: "utf8", maxBuffer: 1e8 }).stdout;
    if (!diff) throw new Error(`no diff ${t}`);
    const r = await provider.run({ cwd, addDirs: [], allowedTools: ["read", "glob", "grep"], maxBudgetUsd: 5, maxTurns: 25, timeoutMs: 1_500_000, outputSchema: schema, promptViaStdin: true, prompt: `${ARMS[a]}\n\n# ${ch.title}\n\n${ch.description ?? ""}\n\n# Diff\n\n${diff}` } as any);
    const f = (r.structuredOutput as any)?.findings;
    appendFileSync(`${import.meta.dir}/log.jsonl`, JSON.stringify({ t, a, turns: r.turns, s: Math.round(r.durationMs / 1000), n: f?.length, reason: r.terminalReason, err: r.errorText?.slice(-300), cls: r.providerError, usage: r.usage }) + "\n");
    console.log(a, t, r.turns, "turns", Math.round(r.durationMs / 1000), "s", f?.length, r.terminalReason, r.errorText?.slice(-200) ?? "");
    if (f) { mkdirSync(`${C}/runs/${a}/pass-1`, { recursive: true }); writeFileSync(out, JSON.stringify({ findings: f, execution: { costUsdEstimate: 0, turns: r.turns } })); }
    else if (r.providerError === "rate_limit") {
      jobs.unshift({ t, a });
      const m = Number(/retry after (\d+)m/.exec(r.errorText ?? "")?.[1] ?? 30);
      console.log("quota: waiting", m, "min", new Date().toISOString());
      await Bun.sleep((m + 1) * 60_000);
    }
  }
}
await Promise.all([work(), work()]);
