/**
 * The text tier 2 sends to the label readers, in one place. Changing a word here changes what a label means: bump
 * `PROMPT_VERSION` (the report names it) and treat older rows of `labels.jsonl` as labelled by the older prompt.
 */
export const LABELS = ["real-bug", "real-minor", "style", "false", "unsure"] as const;
export type Label = (typeof LABELS)[number];

export const PROMPT_VERSION = "t2-1";
/** Lines of the file shown on each side of the finding's line. */
export const CODE_RADIUS = 30;
/** Findings per model call. */
export const BATCH_SIZE = 10;
/** Cut per finding so a long inline comment cannot dominate a batch. */
export const MAX_BODY_CHARS = 1_500;

/** Replaces Claude Code's own system prompt, which would add thousands of tokens to every call. */
export const SYSTEM_PROMPT = "You label code review findings. Follow the instructions in the message and answer with the JSON array only.";

export const INSTRUCTIONS = `You label code review findings written by an automated reviewer on a pull request.
For each finding decide what it is worth to the author of the change.

Labels:
- real-bug: the code does or will do something wrong (a defect, a security or data risk, a broken contract) and a maintainer should act on it.
- real-minor: true and worth knowing, but small: a missed edge case, a stale comment or doc line, a weak test, a cleanup that matters little.
- style: a preference about naming, wording, formatting or structure; nothing is wrong without it.
- false: wrong, already handled in the code shown, or about something that is not in the change.
- unsure: you cannot tell from what is shown. Use it rather than guessing.

Judge only the finding and the code around it. Do not use tools and do not ask questions.
Answer with a JSON array and nothing else, one object per finding, in the same order:
[{"n": 1, "label": "real-bug", "reason": "one short sentence"}]
"label" is one of: ${LABELS.join(", ")}.`;

export interface PromptItem {
  /** Position in the batch, from 1. */
  n: number;
  path: string;
  line: number;
  title: string;
  body: string;
  /** The lines around `line` at the review's commit, or null when the file could not be read. */
  code: { from: number; text: string } | null;
}

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max)}...` : s);

export function renderItem(i: PromptItem): string {
  const code = i.code
    ? `Code around the line (lines ${i.code.from} and after, at the commit that was reviewed):\n\`\`\`\n${i.code.text}\n\`\`\``
    : "Code around the line: not available (the file could not be read at that commit); judge from the finding alone.";
  return [`### Finding ${i.n}`, `Where: ${i.path}:${i.line}`, `Title: ${i.title}`, `Text:\n${cut(i.body, MAX_BODY_CHARS) || "(none)"}`, code].join("\n");
}

export const buildPrompt = (items: PromptItem[]): string => `${INSTRUCTIONS}\n\n${items.map(renderItem).join("\n\n")}\n`;
