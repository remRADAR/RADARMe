/**
 * RADARMe — Architecture Contract Runner
 * ======================================
 *
 * Runs every architecture contract suite with zero new dependencies.
 *
 * The repository has no unit-test runner (only Playwright e2e), and adding one
 * would churn the lockfile. Instead this script bundles each suite with the
 * esbuild that already ships with Vite, then executes it on Node.
 *
 * Suites are discovered by convention: any `*.test.ts` under `src/` is a
 * contract suite. Adding a suite requires no change to this file or to CI.
 *
 * Usage:  node scripts/run-contract-tests.mjs
 * CI:     wired into .github/workflows/build-deploy.yml
 */

import { build } from "esbuild";
import { mkdtemp, rm, readdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

/** Recursively collect every `*.test.ts` under src/. */
async function findSuites(dir) {
  const found = [];
  for (const entry of await readdir(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) {
      found.push(...(await findSuites(full)));
    } else if (entry.endsWith(".test.ts")) {
      found.push(full);
    }
  }
  return found;
}

const suites = (await findSuites(SRC)).sort();

if (suites.length === 0) {
  console.error("No contract suites found under src/");
  process.exit(1);
}

const outDir = await mkdtemp(join(tmpdir(), "radarme-contract-"));

try {
  for (const suite of suites) {
    const name = relative(SRC, suite)
      .split(sep)
      .join("-")
      .replace(/\.test\.ts$/, "");
    const outFile = join(outDir, `${name}.mjs`);

    await build({
      entryPoints: [suite],
      outfile: outFile,
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node20",
      // Resolve the "@/"" alias used across the codebase.
      alias: { "@": SRC },
      logLevel: "warning",
    });

    console.log(`\n── ${relative(ROOT, suite)} ──`);
    await import(pathToFileURL(outFile).href);
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
