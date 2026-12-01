/**
 * Create an artist account — CLI.
 * ==============================
 *
 *   node scripts/create-artist.mjs <email> [display name]
 *
 * The password is read from stdin, never from argv: an argument would land in
 * shell history and in the process list, where any other user on the box can
 * read it.
 *
 *   printf 'a-long-password' | node scripts/create-artist.mjs artist@example.com "Artist Name"
 *
 * This is the provisioning path until there is an admin UI. It writes to the
 * same `users` table the server reads, using the same scrypt hashing, so an
 * account created here signs in exactly like one created through the form.
 *
 * Note this targets the Node store: on Cloudflare Workers the table lives in
 * D1, so provision accounts there with
 * `npx wrangler d1 execute radarme-users --remote --command ...` plus the
 * scrypt hash from `hashPassword` (see src/lib/password.ts), or run this CLI
 * against a database you then import.
 */

import { createInterface } from "node:readline";
import { build } from "esbuild";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [email, displayName] = process.argv.slice(2);

if (!email) {
  console.error("Usage: node scripts/create-artist.mjs <email> [display name]");
  process.exit(1);
}

/** Read one line from stdin without echoing it to the terminal. */
function readPassword() {
  return new Promise((resolve, reject) => {
    if (process.stdin.isTTY) {
      process.stdout.write("Password (min 10 chars): ");
      const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
      // Suppress echo by writing the prompt ourselves and muting the output.
      rl._writeToOutput = () => {};
      rl.question("", (answer) => {
        rl.close();
        process.stdout.write("\n");
        resolve(answer);
      });
      rl.on("error", reject);
    } else {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => (data += chunk));
      process.stdin.on("end", () => resolve(data.replace(/\r?\n$/, "")));
      process.stdin.on("error", reject);
    }
  });
}

const password = await readPassword();

if (typeof password !== "string" || password.length < 10) {
  console.error("Refusing: the password must be at least 10 characters.");
  process.exit(1);
}

// Bundle the server module so the CLI uses the exact same hashing and schema
// as the running server, rather than a copy that can drift.
// Inside the project tree, not the OS temp dir: better-sqlite3 stays external
// (it is a native addon) and Node resolves it by walking up from this file.
// mkdtemp needs its parent to exist, so create it first.
const cacheDir = join(process.cwd(), "node_modules", ".cache");
await mkdir(cacheDir, { recursive: true });
const outDir = await mkdtemp(join(cacheDir, "radarme-seed-"));

try {
  const outFile = join(outDir, "users.mjs");
  await build({
    entryPoints: [join(process.cwd(), "src/lib/users.server.ts")],
    outfile: outFile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    alias: { "@": join(process.cwd(), "src") },
    // The CLI runs on Node, so keep the dev-only Node store branch.
    define: { "import.meta.env.DEV": "true" },
    // `server-only` throws when imported outside a server bundle; stub it.
    external: ["better-sqlite3"],
    logLevel: "warning",
  });

  const { createUser, closeDb } = await import(pathToFileURL(outFile).href);

  const result = await createUser({ email, password, displayName });

  if (!result.ok) {
    const messages = {
      "invalid-email": "That is not a valid email address.",
      "weak-password": "The password must be at least 10 characters.",
      "already-exists": "An account with that email already exists.",
    };
    console.error(`Refusing: ${messages[result.reason] ?? result.reason}`);
    await closeDb();
    process.exit(1);
  }

  console.log(`Created artist account: ${result.user.email} (${result.user.id})`);
  await closeDb();
} finally {
  await rm(outDir, { recursive: true, force: true });
}
