/**
 * RADARMe — GitHub push planner
 * =============================
 *
 * The sandbox has no git credentials, so pushes go through the GitHub API
 * (blob → tree → commit → ref). This script turns a local commit into the
 * exact payloads those four calls need, and writes them to a JSON file the
 * caller reads.
 *
 * Usage:
 *   node scripts/gh-push-plan.mjs <base-commit-sha> <out.json>
 *
 * It emits, for every file changed between <base-commit-sha> and HEAD:
 *   { path, content }   for added/modified files
 *   { path, delete: true } for removed files
 * plus the commit message and the parent SHA.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const [baseSha, outPath] = process.argv.slice(2);

if (!baseSha || !outPath) {
  console.error("usage: node scripts/gh-push-plan.mjs <base-commit-sha> <out.json>");
  process.exit(1);
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

const head = git("rev-parse", "HEAD").trim();
const message = git("log", "-1", "--pretty=%B").trim();

// --name-status gives us A/M/D/R per path.
const status = git("diff", "--name-status", baseSha, head)
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [code, ...rest] = line.split("\t");
    return { code: code[0], path: rest[rest.length - 1] };
  });

const files = [];
for (const entry of status) {
  if (entry.code === "D") {
    files.push({ path: entry.path, delete: true });
    continue;
  }
  // Read the blob exactly as committed, not the working tree.
  const content = git("show", `${head}:${entry.path}`);
  files.push({ path: entry.path, content });
}

const plan = {
  baseSha,
  headSha: head,
  message,
  files,
};

writeFileSync(outPath, JSON.stringify(plan, null, 2));
console.log(
  `plan: ${files.length} file(s), ${files.filter((f) => f.delete).length} deletion(s) → ${outPath}`,
);
