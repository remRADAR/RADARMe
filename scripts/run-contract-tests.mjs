/**
 * RADARMe — Architecture Contract Runner (Phase 0)
 * ================================================
 *
 * Runs the environment contract suite with zero new dependencies.
 *
 * The repository has no unit-test runner (only Playwright e2e), and adding one
 * would churn the lockfile. Instead this script bundles the suite with the
 * esbuild that already ships with Vite, then executes it on Node.
 *
 * Usage:  node scripts/run-contract-tests.mjs
 * CI:     wired into .github/workflows/build-deploy.yml
 */

import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ENTRY = "src/config/environment/environment.test.ts";

const outDir = await mkdtemp(join(tmpdir(), "radarme-contract-"));
const outFile = join(outDir, "contract.mjs");

try {
  await build({
    entryPoints: [ENTRY],
    outfile: outFile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    // Resolve the "@/" alias used across the codebase.
    alias: { "@": join(process.cwd(), "src") },
    logLevel: "warning",
  });

  await import(pathToFileURL(outFile).href);
} finally {
  await rm(outDir, { recursive: true, force: true });
}
