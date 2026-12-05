/** The contract between `run.ts`, the shared library and a tier module (`rerun/<suite>/t<N>.ts`). */

export type Env = Record<string, string | undefined>;
export type Tier = 1 | 2 | 3;

/** A failure that ends the run with a message and an exit code: 1 = the run could not be done, 2 = bad arguments or a refusal. */
export class ExitError extends Error {
  constructor(
    readonly code: 1 | 2,
    message: string,
  ) {
    super(message);
  }
}

export interface Flags {
  suite: string;
  tier: Tier;
  version: string;
  dryRun: boolean;
  capUsd?: number;
  rescore: boolean;
  /** Local clone of the engine repository. */
  wachiman?: string;
  /** Replaces the suite folder (`rerun/<suite>`) as the root of `runs/` and `history.md`. */
  out?: string;
  /** Tier 1 `--rescore`: a local JSON array of findings with their text, in the engine's `Exported` shape. */
  states?: string;
  /** Ranker tier 2: how many of the latest pull requests with a Wachiman review to read (default 20). */
  prs?: number;
  /** Ranker tier 2: these pull request numbers instead of the latest ones. */
  prList?: number[];
  /** Ranker tier 2: read the reviews from `<dir>/pr-<n>/` instead of GitHub. */
  fixtures?: string;
  /** Ranker tier 2: seed of the sample the second reader re-labels (default 1). */
  seed?: number;
  /** Tier 3 `--only`: run one source (`demo-shop` or `martian`) instead of both. */
  only?: string;
  /** Tier 3 `--demo-shop`: the demo shop checkout. Default: the `wachiman-demo-shop` sibling. */
  demoShop?: string;
}

/** The engine checked out at a tag. `dir` holds its files; modules are imported from there by absolute path. */
export interface Engine {
  tag: string;
  commit: string;
  dir: string;
}

/** What a Jev client call returns; a structural copy of the engine's `ScoreStep`, which cannot be imported statically. */
export interface ScoreStepLike {
  calls: number;
  errors: string[];
  inputTokens: number;
  usd: number;
  unscored: number;
  costEstimated: boolean;
  refused?: boolean;
  noKey?: boolean;
  scores: ({ behaves: number; importance: number } | undefined)[];
}

export interface SpawnResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Starts one external command (a project's own runner) and waits for it. Tier 3 starts every paid run through this. */
export type SpawnFn = (cmd: string[], opts: { cwd: string; env: Env }) => Promise<SpawnResult>;

/** Things a test can replace. Production leaves all of them out. */
export interface Deps {
  env?: Env;
  /** Replaces the Jev client (and so the network) in a paid path. */
  score?: (batch: string[]) => Promise<ScoreStepLike>;
  /** Use this already extracted engine instead of resolving the tag from a clone. */
  engineDir?: string;
  /** Ranker tier 2: replaces `claude -p`. Returns the model's text and what the call cost. */
  claude?: (model: "haiku" | "sonnet", prompt: string) => Promise<{ text: string; usd: number }>;
  now?: () => Date;
  /** Tier 3: runs the demo shop's and Martian's own scripts. A dry run never calls it. */
  spawn?: SpawnFn;
  /** Tier 3: the scenario ids on the demo shop's `scenarios` branch (ids only, never their keys). */
  scenarioIds?: (demoShop: string) => string[];
  /** Tier 3: `process.platform`. Martian's runner needs macOS (RAM disk, `hdiutil`). */
  platform?: string;
  out?: (line: string) => void;
  err?: (line: string) => void;
}

export interface TierContext {
  flags: Flags;
  env: Env;
  /** Root of the machine-local caches (engine extracts, Jev scores). */
  cacheRoot: string;
  deps: Deps;
  /** One file of the engine at the tag, read from git without extracting or installing it. Undefined when absent. */
  engineFile(path: string): string | undefined;
}

export interface Plan {
  /** Network calls this run would make. */
  calls: number;
  /** Estimated spend in USD. */
  usd: number;
  /** Set when the price could not be read, so `usd` is not a figure: the dry run prints this reason instead of a cost. */
  costUnknown?: string;
  /** True when the run may spend money, so `--cap-usd` is mandatory even if the estimate is 0. */
  paid: boolean;
  note: string;
  /** More lines for the dry run: what would run, and what could not. */
  lines?: string[];
}

export interface InputFile {
  file: string;
  sha256: string;
}

export interface TierResult {
  inputs: InputFile[];
  /** Everything the report is built from; goes to `results.json`. */
  figures: unknown;
  /** At most 20 lines. Deterministic for the same inputs. */
  summary: string[];
  /** Markdown. Deterministic for the same inputs: no timestamps. */
  report: string;
  /** One line for the `history.md` row. */
  headline: string;
  /** The exit code once the files are written. Absent means 0. Tier 3 sets 1 when a source was blocked, failed or stopped at the cap. */
  exitCode?: 0 | 1;
}

export interface TierModule {
  plan(ctx: TierContext, engine: () => Promise<Engine>): Promise<Plan>;
  run(ctx: TierContext, engine: Engine): Promise<TierResult>;
}
