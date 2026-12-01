/**
 * Resolve the D1 database id at deploy time.
 * ==========================================
 *
 *   node scripts/resolve-d1.mjs <path-to-generated-wrangler.json>
 *
 * The repository cannot commit a real D1 `database_id`: it does not exist
 * until the database is created in the Cloudflare account, and the id is
 * account-specific. Nitro generates `dist/server/wrangler.json` at build time
 * (merging this repo's root wrangler.json), so this script runs in CI right
 * before `wrangler deploy` and:
 *
 *   1. finds the database named in the config, or creates it on first deploy;
 *   2. writes its real `database_id` into the generated config in place.
 *
 * Requires CLOUDFLARE_API_TOKEN (and CLOUDFLARE_ACCOUNT_ID) in the
 * environment — the same secrets the deploy job already gates on. The schema
 * itself is NOT applied here: the store runs idempotent DDL on first use, so
 * a fresh database self-provisions on the first request.
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const configPath = process.argv[2] || "dist/server/wrangler.json";

function fail(message) {
  console.error(`resolve-d1: ${message}`);
  process.exit(1);
}

let config;
try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch (cause) {
  fail(`cannot read ${configPath}: ${cause.message ?? cause}`);
}

const entry = config.d1_databases?.[0];
if (!entry?.database_name) {
  fail(`no d1_databases binding with a database_name in ${configPath}`);
}

const PLACEHOLDER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isPlaceholder = entry.database_id === "00000000-0000-0000-0000-000000000000";
if (!isPlaceholder && !PLACEHOLDER.test(entry.database_id)) {
  fail(`database_id in ${configPath} is not a UUID: ${entry.database_id}`);
}

/** Run wrangler and return stdout. CI mode suppresses interactive prompts. */
function wrangler(args) {
  return execFileSync("npx", ["wrangler", ...args], {
    encoding: "utf8",
    env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** Pull the first JSON array or object out of wrangler output. */
function parseJson(output) {
  const start = output.search(/[[{]/);
  if (start === -1) return null;
  const candidate = output.slice(start);
  try {
    return JSON.parse(candidate);
  } catch {
    // Wrangler can print progress lines around the JSON; retry line by line.
    for (let i = start; i < output.length; i++) {
      if (output[i] === "\n") {
        try {
          return JSON.parse(output.slice(start, i));
        } catch {
          /* keep looking */
        }
      }
    }
    return null;
  }
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let databaseId;

if (!isPlaceholder) {
  databaseId = entry.database_id;
  console.log(`resolve-d1: using database_id from the generated config (${databaseId})`);
} else {
  console.log(`resolve-d1: looking up D1 database "${entry.database_name}"...`);
  let listed = null;
  try {
    listed = parseJson(wrangler(["d1", "list", "--json"]));
  } catch (cause) {
    fail(`wrangler d1 list failed: ${cause.message ?? cause}`);
  }
  if (!Array.isArray(listed)) {
    fail("could not parse `wrangler d1 list --json` output");
  }

  const existing = listed.find((db) => db.name === entry.database_name);
  if (existing?.uuid) {
    databaseId = existing.uuid;
    console.log(`resolve-d1: found existing database (${databaseId})`);
  } else {
    console.log(`resolve-d1: not found; creating D1 database "${entry.database_name}"...`);
    let created;
    try {
      created = parseJson(wrangler(["d1", "create", entry.database_name, "--json"]));
    } catch (cause) {
      fail(`wrangler d1 create failed: ${cause.message ?? cause}`);
    }
    databaseId = created?.uuid;
    if (!databaseId) fail("could not read the uuid from `wrangler d1 create --json` output");
    console.log(`resolve-d1: created database (${databaseId})`);
  }
}

if (!uuid.test(databaseId)) fail(`resolved database id is not a UUID: ${databaseId}`);

config.d1_databases[0].database_id = databaseId;
writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n");
console.log(`resolve-d1: wrote database_id into ${configPath}`);
