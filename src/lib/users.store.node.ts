/**
 * User store — Node (better-sqlite3).
 * ===================================
 *
 * The original driver. It remains the store for local development (`vite dev`
 * runs on the node-server preset), the contract tests and the seed CLI.
 *
 * It must never enter the Cloudflare worker bundle: better-sqlite3 is a native
 * addon that workerd cannot load. `users.server.ts` imports this module only
 * behind `import.meta.env.DEV`, which Vite compiles to `false` for production
 * builds and removes — along with this file and the native addon — entirely.
 *
 * Everything here is the previous implementation, unchanged except that the
 * public methods are now async to satisfy the shared `UserStore` contract.
 */

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

import Database from "better-sqlite3";

import {
  isValidEmail,
  isValidUsername,
  newUserRow,
  normaliseEmail,
  toPublic,
  USERS_TABLE_STATEMENTS,
  USERS_USERNAME_INDEX,
  type CreateUserInput,
  type CreateUserResult,
  type ProfilePatch,
  type PublicUser,
  type UpdateProfileResult,
  type UserRow,
  type UserStore,
} from "./users.core";

import { hashPassword, isPasswordHash, verifyPassword, verifyAgainstDummy } from "./password";

let db: Database.Database | undefined;

function databasePath(): string {
  const configured =
    typeof process !== "undefined" ? process.env?.RADARME_DB_PATH?.trim() : undefined;
  if (configured) return resolve(configured);
  // Default sits beside the build output, not inside it, so a rebuild does not
  // wipe accounts.
  return resolve(process.cwd(), ".data", "radarme.sqlite");
}

/**
 * Open (once) and migrate.
 *
 * The pragmas are the single-node tuning: WAL lets a read proceed while a
 * write is in flight, NORMAL is the right durability/speed point, and a
 * bounded busy timeout fails fast instead of hanging forever.
 */
export function getDb(): Database.Database {
  if (db) return db;

  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true });

  const opened = new Database(path);
  opened.pragma("journal_mode = WAL");
  opened.pragma("synchronous = NORMAL");
  opened.pragma("foreign_keys = ON");
  opened.pragma("busy_timeout = 5000");

  for (const statement of USERS_TABLE_STATEMENTS) {
    opened.exec(statement);
  }

  migrateLegacy(opened);

  // Only after the legacy migration: on a database from the previous release
  // the `username` column exists only once migrateLegacy has added it.
  opened.exec(USERS_USERNAME_INDEX);

  db = opened;
  return db;
}

/**
 * Bring a database created by the previous release up to the current schema.
 *
 * The `CREATE TABLE IF NOT EXISTS` statements above only help a *fresh* file.
 * A database created before the profile columns existed still has the old
 * `users` table, so those are added here. `user_version` makes this idempotent,
 * and each `ALTER TABLE` is guarded by a column check, so a half-migrated
 * database converges instead of failing on a duplicate column.
 */
function migrateLegacy(handle: Database.Database): void {
  const version = handle.pragma("user_version", { simple: true }) as number;
  if (version >= 1) return;

  const existing = new Set(
    (handle.pragma("table_info(users)") as Array<{ name: string }>).map((c) => c.name),
  );

  const additions: Array<[string, string]> = [
    ["username", "TEXT"],
    ["artist_role", "TEXT NOT NULL DEFAULT ''"],
    ["city", "TEXT NOT NULL DEFAULT ''"],
    ["genres", "TEXT NOT NULL DEFAULT '[]'"],
    ["onboarded_at", "INTEGER"],
    ["email_verified", "INTEGER NOT NULL DEFAULT 0"],
  ];

  for (const [name, definition] of additions) {
    if (!existing.has(name)) {
      handle.exec(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
    }
  }

  handle.pragma("user_version = 1");
}

/** Close the handle. Used by tests and by graceful shutdown. */
export function closeDb(): void {
  if (!db) return;
  db.close();
  db = undefined;
}

export function createNodeStore(): UserStore {
  /** Everything the account SQL binds: text, integers and NULL. */
  type SqlParam = string | number | bigint | Buffer | null;

  function prepare(sql: string) {
    return getDb().prepare(sql);
  }

  async function selectRow(sql: string, ...params: SqlParam[]): Promise<UserRow | undefined> {
    return prepare(sql).get(...params) as UserRow | undefined;
  }

  async function runDb(sql: string, ...params: SqlParam[]): Promise<number> {
    return prepare(sql).run(...params).changes;
  }

  async function insertRow(row: UserRow): Promise<void> {
    // The parameters are passed positionally here and in the D1 store; SQLite
    // itself accepts either style.
    await runDb(
      `INSERT INTO users (
         id, email, password_hash, display_name, role, created_at, updated_at,
         username, artist_role, city, genres, onboarded_at, email_verified
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      row.id,
      row.email,
      row.password_hash,
      row.display_name,
      row.role,
      row.created_at,
      row.updated_at,
      row.username,
      row.artist_role,
      row.city,
      row.genres,
      row.onboarded_at,
      row.email_verified,
    );
  }

  async function createFromRow(row: UserRow): Promise<CreateUserResult> {
    try {
      await insertRow(row);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (/UNIQUE constraint failed/i.test(message)) {
        return { ok: false, reason: "already-exists" };
      }
      throw cause;
    }
    return { ok: true, user: toPublic(row) };
  }

  async function findUserByEmail(email: string): Promise<PublicUser | null> {
    const row = await selectRow("SELECT * FROM users WHERE email = ?", normaliseEmail(email));
    return row ? toPublic(row) : null;
  }

  async function findUserById(id: string): Promise<PublicUser | null> {
    const row = await selectRow("SELECT * FROM users WHERE id = ?", id);
    return row ? toPublic(row) : null;
  }

  return {
    findUserByEmail,
    findUserById,

    async countUsers() {
      const row = (await selectRow("SELECT COUNT(*) AS n FROM users")) as { n: number } | undefined;
      return row?.n ?? 0;
    },

    async createUser(input: CreateUserInput): Promise<CreateUserResult> {
      const email = normaliseEmail(input.email);
      if (!isValidEmail(email)) return { ok: false, reason: "invalid-email" };
      if (input.password.length < 10) return { ok: false, reason: "weak-password" };
      return createFromRow(
        newUserRow({
          email,
          passwordHash: hashPassword(input.password),
          displayName: input.displayName,
          role: input.role,
        }),
      );
    },

    async createUserWithHash(input): Promise<CreateUserResult> {
      const email = normaliseEmail(input.email);
      if (!isValidEmail(email)) return { ok: false, reason: "invalid-email" };
      if (!isPasswordHash(input.passwordHash)) return { ok: false, reason: "weak-password" };
      return createFromRow(
        newUserRow({
          email,
          passwordHash: input.passwordHash,
          displayName: input.displayName,
          role: input.role,
        }),
      );
    },

    async authenticate(email, password) {
      const row = await selectRow("SELECT * FROM users WHERE email = ?", normaliseEmail(email));
      if (!row) {
        verifyAgainstDummy(password);
        return null;
      }
      if (!verifyPassword(password, row.password_hash)) return null;
      return toPublic(row);
    },

    async setPassword(userId, password) {
      if (password.length < 10) return false;
      const changed = await runDb(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
        hashPassword(password),
        Date.now(),
        userId,
      );
      return changed > 0;
    },

    async updateProfile(userId, patch: ProfilePatch): Promise<UpdateProfileResult> {
      const sets: string[] = [];
      const params: Array<string | number> = [];

      if (patch.displayName !== undefined) {
        const name = patch.displayName.trim();
        if (name.length < 2) return { ok: false, reason: "invalid-username" };
        sets.push("display_name = ?");
        params.push(name.slice(0, 80));
      }

      if (patch.username !== undefined) {
        const handle = patch.username.trim().toLowerCase();
        if (!isValidUsername(handle)) return { ok: false, reason: "invalid-username" };
        sets.push("username = ?");
        params.push(handle);
      }

      if (patch.artistRole !== undefined) {
        sets.push("artist_role = ?");
        params.push(patch.artistRole.trim().slice(0, 40));
      }

      if (patch.city !== undefined) {
        sets.push("city = ?");
        params.push(patch.city.trim().slice(0, 80));
      }

      if (patch.genres !== undefined) {
        sets.push("genres = ?");
        params.push(JSON.stringify(patch.genres.filter((g) => typeof g === "string").slice(0, 20)));
      }

      if (sets.length === 0) {
        const current = await findUserById(userId);
        return current ? { ok: true, user: current } : { ok: false, reason: "not-found" };
      }

      sets.push("updated_at = ?");
      params.push(Date.now());
      params.push(userId);

      try {
        const changed = await runDb(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, ...params);
        if (changed === 0) return { ok: false, reason: "not-found" };
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "";
        if (/UNIQUE constraint failed/i.test(message)) {
          return { ok: false, reason: "username-taken" };
        }
        throw cause;
      }

      const updated = await findUserById(userId);
      return updated ? { ok: true, user: updated } : { ok: false, reason: "not-found" };
    },

    async markEmailVerified(userId) {
      const changed = await runDb(
        "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?",
        Date.now(),
        userId,
      );
      return changed > 0;
    },

    async markOnboarded(userId) {
      const now = Date.now();
      const changed = await runDb(
        "UPDATE users SET onboarded_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        userId,
      );
      return changed > 0;
    },
  };
}
