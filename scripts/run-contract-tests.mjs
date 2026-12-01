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
import { mkdtemp, rm, readdir, stat, mkdir } from "node:fs/promises";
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

// The bundle must live inside the project tree, not in the OS temp dir: a
// native addon left external (better-sqlite3) is resolved by Node at runtime,
// and Node walks up from the importing file. From /tmp it would find no
// node_modules at all.
// mkdtemp needs its parent to exist, and node_modules/.cache does not on a
// fresh CI checkout, so create it first.
const cacheDir = join(ROOT, "node_modules", ".cache");
await mkdir(cacheDir, { recursive: true });
const outDir = await mkdtemp(join(cacheDir, "radarme-contract-"));

// The suites run on Node, so the account API must pick the Node (SQLite)
// store. In a Vite build `import.meta.env.DEV` is a compile-time constant;
// here we define it the same way so `users.server.ts` keeps its dev branch.
const NODE_DEV_DEFINES = { "import.meta.env.DEV": "true" };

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
      // Resolve the "@" alias used across the codebase.
      alias: { "@": SRC },
      define: NODE_DEV_DEFINES,
      // better-sqlite3 is a native addon: esbuild cannot bundle the .node
      // binary, so leave it as a runtime require. The suite imports it through
      // users.store.node.ts, which is why this is needed here.
      external: ["better-sqlite3"],
      logLevel: "warning",
    });

    console.log(`\n── ${relative(ROOT, suite)} ──`);
    await import(pathToFileURL(outFile).href);
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
