/**
 * Rival bot detection, model extraction, and STRICT blinding/sanitization.
 *
 * Every blinding function strips tool names, branding, HTML badges, severity/confidence labels,
 * "Addressed in commit" markers, cost footers, and tier tags so the blind judge evaluates claims
 * purely on technical merit against the code.
 */
import type { NormalizedFinding, RivalBot } from "./types.ts";

export const BOT_LOGINS: Record<RivalBot, readonly string[]> = {
  coderabbit: ["coderabbitai[bot]", "coderabbitai"],
  pullfrog: ["pullfrog[bot]", "pullfrog"],
  greptile: ["greptile-apps[bot]", "greptile[bot]", "greptile-apps"],
  cubic: ["cubic-dev-ai[bot]", "mrge-io[bot]", "cubic[bot]", "cubic-dev-ai"],
};

export function identifyRivalBot(login: string | undefined | null): RivalBot | null {
  if (!login) return null;
  const lower = login.toLowerCase();
  for (const [bot, logins] of Object.entries(BOT_LOGINS) as [RivalBot, readonly string[]][]) {
    if (logins.some((l) => l === lower)) return bot;
  }
  return null;
}

/**
 * Extracts disclosed model/plan metadata from a rival review body.
 * Crucial for Pullfrog OSS, which frequently runs subsidized models like `deepseek-v4.1-flash-1017`
 * instead of Claude Opus/Sonnet.
 */
export function extractDisclosedModel(bot: RivalBot, reviewBody: string): string {
  if (bot === "pullfrog") {
    const m = /Using\s+`([^`]+)`/i.exec(reviewBody) ?? /Using\s+([A-Za-z0-9._ -]+?)(?:\s*[｜|]|<\/sup>|$)/i.exec(reviewBody);
    if (m?.[1]) return m[1].trim();
    return "unknown";
  }
  if (bot === "coderabbit") {
    const profile = /profile[:\s]+`?([a-z0-9_-]+)`?/i.exec(reviewBody)?.[1];
    return profile ? `oss(${profile})` : "oss(undisclosed)";
  }
  if (bot === "greptile") {
    return "oss(undisclosed)";
  }
  if (bot === "cubic") {
    return "oss(undisclosed)";
  }
  return "unknown";
}

/** Patterns that MUST NOT survive into a blind judge packet. */
export const FORBIDDEN_LEAK_PATTERNS: readonly RegExp[] = [
  /\bwachiman\b/i,
  /\bpullfrog\b/i,
  /\bcoderabbit(?:ai)?\b/i,
  /\bgreptile(?:-static-assets)?\b/i,
  /\bcubic(?:-dev-ai|\.dev)?\b/i,
  /\bmrge-io\b/i,
  /addressed in commit/i,
  /pullfrog\.com\/badges/i,
  /app\.greptile\.com/i,
  /prompt\s+to\s+fix\s+with\s+ai/i,
  /prompt\s+for\s+ai\s+agents/i,
  /view\s+workflow\s+run/i,
  /github\.com\/\S+\/actions\/runs\/\d+/i,
  /bench-(?:pf|wm)-/i,
  /shadow\s+auto-approve/i,
  /<!--\s*(?:wachi|coderabbit|pullfrog|greptile|cubic|metadata:|summary by)/i,
  /\b(?:patrol-v2|squad:specialist|exhaustive|tier=)\b/i,
  /confidence\s+(?:high|medium|low|score)/i,
  /\$\d+\.\d{2,4}/,
];

/**
 * Strips tool branding, HTML metadata, severity tags, collapsible suggestion prompts for AI agents,
 * "Addressed in commit" markers, and footers from any finding body so all arms look uniform.
 */
export function sanitizeForBlindJudge(raw: string): string {
  let s = raw.replace(/\r\n/g, "\n");

  // Remove HTML comments (metadata blocks, fingerprint markers, dividers).
  s = s.replace(/<!--[\s\S]*?-->/g, "");

  // Remove Pullfrog / Greptile / Cubic / CodeRabbit badge images, <picture> tags, and footer <sup> blocks.
  s = s.replace(/<sup[\s\S]*?<\/sup>/gi, "");
  s = s.replace(/<picture[\s\S]*?<\/picture>/gi, "");
  s = s.replace(/<a[^>]*>\s*<img[^>]*>\s*<\/a>/gi, "");
  s = s.replace(/<img[^>]*>/gi, "");

  // Rewrite replay-repo GitHub blob links (`[label](https://github.com/.../bench-(pf|wm)-.../blob/<sha>/<path>#L<line>)`)
  // into plain code references so replay-repo names never leak into blind packets.
  s = s.replace(
    /\[([^\]]+)\]\(https?:\/\/github\.com\/[^/\s]+\/bench-(?:pf|wm)-[^/\s]+\/blob\/[0-9a-f]+\/([^#\s)]+)(?:#L(\d+)(?:-L\d+)?)?\)/gi,
    (_m, label: string, path: string, line?: string) => {
      const cleanLabel = label.trim();
      const loc = line ? `${path}:${line}` : path;
      return cleanLabel.includes(path) || cleanLabel.includes(":") ? cleanLabel : `${cleanLabel} (\`${loc}\`)`;
    },
  );
  s = s.replace(/https?:\/\/github\.com\/[^/\s]+\/bench-(?:pf|wm)-[^)\s]+/gi, "");

  // Remove Pullfrog boilerplate: `[Fix all ✅](url)` / `[Fix 👍s](url)` action links (and bare lines made only of them),
  // `[View workflow run](...)` footers and raw Actions run URLs, "Pullfrog review metadata" lines, and
  // `Using \`model\`` footer lines. Only whole-line forms are removed so prose like "Using `x` here" survives.
  s = s.replace(/\[\s*Fix\s+(?:all|👍s?)[^\]\n]*\]\([^)\n]*\)/gi, "");
  s = s.replace(/^[\s>*_|·\-–—✅✔\uFE0F]*(?:Fix\s+(?:all|👍s?)[\s>*_|·\-–—✅✔\uFE0F]*)+$/gim, "");
  s = s.replace(/^.*\[?\s*View workflow run\s*\]?.*$/gim, "");
  s = s.replace(/https?:\/\/github\.com\/\S+\/actions\/runs\/\d+\S*/gi, "");
  s = s.replace(/<details>\s*<summary>[^<]*Pullfrog review metadata[^<]*<\/summary>[\s\S]*?<\/details>/gi, "");
  s = s.replace(/^.*Pullfrog review metadata.*$/gim, "");
  s = s.replace(/^[\s>*_|｜·\-–—]*Using\s+`[^`\n]+`(?:\s*[｜|·][^\n]*)?\s*$/gim, "");
  // Pullfrog's `Non-blocking` label (line prefix or parenthetical) is a severity tag.
  s = s.replace(/^\s*(?:\*\*|_)?Non-blocking(?:\*\*|_)?\s*[:·\-–—]?\s*/gim, "");
  s = s.replace(/\(\s*non-blocking\s*\)\s*/gi, "");

  // Remove "Prompt for AI Agents" / "Prompt To Fix With AI" / "Supported by static analysis" / "Tools" boilerplate blocks
  // in both <details><summary>...</summary>...</details> and CodeRabbit's newer `<dl><dd>...</dd></dl>` format.
  s = s.replace(
    /<details>\s*<summary>[^<]*(?:Prompt\s+(?:for|to)\s+(?:AI|Fix)|AI Agents|Tools|Fingerprinting|Metadata|Fix With AI|Suggestion|Supported by static analysis|Analysis chain)[^<]*<\/summary>[\s\S]*?<\/details>/gi,
    "",
  );
  s = s.replace(
    /^[^\n]*(?:Prompt\s+(?:for|to)\s+(?:AI|Fix)|Supported by static analysis|Analysis chain)[^\n]*\n\s*<dl>[\s\S]*?<\/dl>/gim,
    "",
  );
  s = s.replace(/<\/?(?:details|summary|dl|dd|br\s*\/?)>/gi, "");

  // Remove newer CodeRabbit severity/category header lines like `**Minor** · **Functional Correctness** · **Quick win**`.
  s = s.replace(/^\s*\*\*\s*(?:Critical|Blocker|Major|High|Medium|Minor|Low|Trivial|Nitpick)\s*\*\*(?:\s*·\s*\*\*[^*\n]+\*\*)*\s*$/gim, "");

  // Remove Greptile `**Rule Used:** ...`, `app.greptile.com/...` links, and `**[Low/Medium/High impact]**` tags.
  s = s.replace(/^\*\*Rule Used:\*\*.*$/gim, "");
  s = s.replace(/\[[^\]]*\]\(https?:\/\/app\.greptile\.com[^)]*\)/gi, "");
  s = s.replace(/https?:\/\/(?:app\.greptile\.com|greptile-static-assets\.s3\.amazonaws\.com|cubic\.dev|pullfrog\.com)\S*/gi, "");
  s = s.replace(/\*\*\[(?:Low|Medium|High|Critical)\s+impact\]\*\*\s*/gi, "");

  // Remove Cubic `Custom agent: **...**` lines and billing/workflow footer boilerplate.
  s = s.replace(/^\s*(?:P[0-4]\s*:\s*)?Custom agent\s*:\s*\*\*[^*\n]+\*\*\s*/gim, "");
  s = s.replace(/^.*(?:Shadow auto-approve|View guided diff|Turn on auto-fix|Re-trigger cubic|flex budget).*$/gim, "");

  // Remove CodeRabbit severity/category header lines like `_⚠️ Potential issue_ | _🟠 Major_` or `_🛠️ Refactor suggestion_`.
  s = s.replace(/^_[^_\n]*(?:Potential issue|Refactor suggestion|Nitpick|Warning|Critical|Major|Minor|Trivial)[^_\n]*_(?:\s*\|\s*_[^_\n]*_)*\s*$/gim, "");

  // Remove "Addressed in commit ..." / "✅ Addressed in commit ..." markers.
  s = s.replace(/^.*Addressed in commit.*$/gim, "");

  // Remove Wachiman inline table header or brand prefix lines.
  s = s.replace(/^\|[^|\n]*Wachiman[^|\n]*\|\s*(.+?)\s*\|\s*$/gim, "$1");
  s = s.replace(/^\|[\s:-]+\|[\s:-]+\|\s*$/gm, "");
  s = s.replace(/^\|\s*\*\*(?:Severity|Area|Confidence|Verified)\*\*\s*\|[^\n]*$/gim, "");
  s = s.replace(/^.*?\*\*Wachiman\*\*\s*·\s*/gim, "");
  s = s.replace(
    /^\S*\s*\*\*(?:Blocker|Fix|Consider|Info)\s*·\s*(?:bug|security|rules|adr|docs|tests|perf|cleanup|question):\s*(.+?)(?:\s*\(confidence\s+(?:high|medium|low)\))?\*\*/gim,
    "**$1**",
  );

  // Remove Pullfrog / Cubic / Greptile severity prefixes like `[P1]`, `**P1**:`, `[High]`, `Severity: High`, `Confidence: 4/5`.
  s = s.replace(/^\s*(?:\*\*)?\[?(?:P[0-4]|Critical|Blocker|High|Major|Medium|Minor|Low|Fix|Consider|Info)\]?(?:\*\*)?\s*[:·-]\s*/gim, "");
  s = s.replace(/\(\s*confidence\s+(?:high|medium|low|\d+\/\d+)\s*\)/gi, "");
  s = s.replace(/^(?:Severity|Confidence|Priority|Category|Score)\s*:\s*[^\n]*$/gim, "");

  // Remove any stray mentions of tool names, cost lines, or tier labels.
  s = s.replace(/\b(?:Wachiman|Pullfrog|CodeRabbit(?:AI)?|Greptile(?:-static-assets)?|Cubic(?:-dev-ai|\.dev)?|mrge-io)\b/gi, "[reviewer]");
  s = s.replace(/\b(?:patrol-v2|squad:specialist|tier=\w+)\b/gi, "");
  s = s.replace(/Confidence\s+Score\s*:\s*\d+\/\d+/gi, "");
  s = s.replace(/\$\d+\.\d{2,4}/g, "[cost]");

  // Collapse excess whitespace.
  s = s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return s;
}

/**
 * Verifies that a sanitized string (or full blind packet) leaks zero forbidden identifiers.
 * Returns the list of matched patterns (empty means clean).
 */
export function detectBlindingLeaks(text: string): string[] {
  const leaks: string[] = [];
  for (const re of FORBIDDEN_LEAK_PATTERNS) {
    const m = re.exec(text);
    if (m) leaks.push(`${re.source} -> "${m[0]}"`);
  }
  return leaks;
}

/** Formats a Wachiman v2 JSON finding into a blinded `NormalizedFinding`. */
export function normalizeWachimanFinding(
  f: Record<string, unknown>,
  index: number,
): NormalizedFinding {
  const title = typeof f.title === "string" ? f.title.trim() : "";
  const body = typeof f.body === "string" ? f.body.trim() : typeof f.explanation === "string" ? f.explanation.trim() : "";
  const combined = title && body && !body.startsWith(title) ? `${title}\n\n${body}` : body || title;
  const path = typeof f.path === "string" ? f.path : typeof f.file === "string" ? f.file : "(unknown)";
  const line = typeof f.line === "number" ? f.line : typeof f.startLine === "number" ? f.startLine : 0;
  const sources = Array.isArray(f.sources)
    ? f.sources
        .map((s) => (typeof s === "object" && s !== null && "call" in s ? String((s as { call: unknown }).call) : ""))
        .filter(Boolean)
    : [];
  return {
    local_id: `f${String(index + 1).padStart(2, "0")}`,
    path,
    line,
    text: sanitizeForBlindJudge(combined),
    raw_severity: typeof f.severity === "string" ? f.severity : "",
    sources,
  };
}
