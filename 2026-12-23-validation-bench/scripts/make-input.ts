// Write the wachiman.review-input file of one Validation Bench pull request: the change as `wachiman local` reads it
// from git, with the pull request's title and description, which every other reviewer of the benchmark was given.
// The labelled bugs are never read.
//
// usage: bun make-input.ts <engine dir> <pr.json> <snapshot dir> <out.json>
//   pr.json: { repo, pr, title, description }
import { readFileSync, rmSync, writeFileSync } from "node:fs";

const [engine, prFile, repoDir, out] = process.argv.slice(2) as [string, string, string, string];
const { buildLocalInput } = await import(`${engine}/src/connectors/local-git.ts`);
const pr = JSON.parse(readFileSync(prFile, "utf8"));
const { input, snapshotDir } = buildLocalInput({
  repoDir,
  base: "greptile-base",
  maxDepth: 100_000,
  paths: [],
  log: () => {},
  warn: (line: string) => console.error(line),
  quietMissingSettings: true,
});
rmSync(snapshotDir, { recursive: true, force: true });
const { headDir: _, ...file } = input;
file.change = {
  ...file.change,
  kind: "pull-request",
  describe: `pull request #${pr.pr} in ${pr.repo}`, // the sentence the GitHub review uses
  repository: { name: pr.repo },
  title: pr.title,
  description: pr.description,
};
writeFileSync(out, JSON.stringify(file));
console.log(`${file.files.length} files`);
