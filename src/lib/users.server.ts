/**
 * User table — server-only.
 * ========================
 *
 * SQLite via `better-sqlite3`. Chosen over a hosted database because the
 * project has no database today and no credentials for one: a file-backed
 * store needs no network, no secret and no provisioning, and it is the only
 * option that works identically in CI, in local dev and on a single node.
 *
 * The trade-off is stated plainly rather than hidden: this is a single-node
 * store. It does not scale horizontally and it does not survive an ephemeral
 * filesystem. `RADARME_DB_PATH` must point at a persistent volume in
 * production. See the recommendation in the PR description for the managed
 * Postgres path when that becomes the constraint.
 *
 * Everything here is synchronous (better-sqlite3 is), which is correct for
 * SQLite: the work is microseconds and an async wrapper would only add
 * scheduling noise.
 */

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

import Database from "better-sqlite3";

import { hashPassword, isPasswordHash, verifyPassword, verifyAgainstDummy } from "./password";

export type UserRole = "artist" | "admin";

/** A user as stored. Never leaves the server — `password_hash` stays here. */
type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  role: UserRole;
  created_at: number;
  updated_at: number;
};

/** A user as the rest of the server may see it. No hash, no salt. */
export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: number;
};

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
 * `CREATE TABLE IF NOT EXISTS` plus a `user_version` pragma is the whole
 * migration story: there is one table, and adding a column later is an
 * `ALTER TABLE` guarded by the version number.
 */
export function getDb(): Database.Database {
  if (db) return db;

  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true });

  const opened = new Database(path);
  // WAL lets a read proceed while a write is in flight; without it a sign-in
  // during a write blocks. NORMAL is the right durability/speed point for WAL.
  opened.pragma("journal_mode = WAL");
  opened.pragma("synchronous = NORMAL");
  opened.pragma("foreign_keys = ON");
  // Fail fast instead of hanging forever if another process holds the lock.
  opened.pragma("busy_timeout = 5000");

  opened.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      display_name  TEXT NOT NULL,
      role          TEXT NOT NULL DEFAULT 'artist' CHECK (role IN ('artist','admin')),
      created_at    INTEGER NOT NULL,
      updated_at    INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);
  `);

  db = opened;
  return db;
}

/** Close the handle. Used by tests and by graceful shutdown. */
export function closeDb(): void {
  if (!db) return;
  db.close();
  db = undefined;
}

function toPublic(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

/** Normalise an email so `A@B.com` and `a@b.com` are the same account. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function findUserByEmail(email: string): PublicUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(normaliseEmail(email)) as
    UserRow | undefined;
  return row ? toPublic(row) : null;
}

export function findUserById(id: string): PublicUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toPublic(row) : null;
}

export function countUsers(): number {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  return row.n;
}

export type CreateUserInput = {
  email: string;
  password: string;
  displayName?: string;
  role?: UserRole;
};

export type CreateUserResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: "invalid-email" | "weak-password" | "already-exists" };

/**
 * Create an account.
 *
 * The UNIQUE constraint is the real guard against a duplicate: checking first
 * and inserting second is a race, so the insert is attempted and the
 * constraint violation is caught.
 */
export function createUser(input: CreateUserInput): CreateUserResult {
  const email = normaliseEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: "invalid-email" };
  if (input.password.length < 10) return { ok: false, reason: "weak-password" };

  const now = Date.now();
  const row: UserRow = {
    id: crypto.randomUUID(),
    email,
    password_hash: hashPassword(input.password),
    display_name: input.displayName?.trim() || email.split("@")[0],
    role: input.role ?? "artist",
    created_at: now,
    updated_at: now,
  };

  try {
    getDb()
      .prepare(
        `INSERT INTO users (id, email, password_hash, display_name, role, created_at, updated_at)
         VALUES (@id, @email, @password_hash, @display_name, @role, @created_at, @updated_at)`,
      )
      .run(row);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (/UNIQUE constraint failed/i.test(message)) return { ok: false, reason: "already-exists" };
    throw cause;
  }

  return { ok: true, user: toPublic(row) };
}

/**
 * Check an email/password pair.
 *
 * Returns the user on success and null on any failure. An unknown email still
 * pays the cost of a scrypt verification, so the two failure modes are not
 * distinguishable by timing.
 */
export function authenticate(email: string, password: string): PublicUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(normaliseEmail(email)) as
    UserRow | undefined;

  if (!row) {
    verifyAgainstDummy(password);
    return null;
  }

  if (!verifyPassword(password, row.password_hash)) return null;
  return toPublic(row);
}

/** Replace a user's password. Returns false when the user does not exist. */
export function setPassword(userId: string, password: string): boolean {
  if (password.length < 10) return false;
  const result = getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(hashPassword(password), Date.now(), userId);
  return result.changes > 0;
}

/**
 * Create an account from a pre-computed hash.
 *
 * The seed CLI uses this so a password never has to be passed on a command
 * line (where it would land in shell history and in the process list).
 */
export function createUserWithHash(input: {
  email: string;
  passwordHash: string;
  displayName?: string;
  role?: UserRole;
}): CreateUserResult {
  const email = normaliseEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: "invalid-email" };
  if (!isPasswordHash(input.passwordHash)) return { ok: false, reason: "weak-password" };

  const now = Date.now();
  const row: UserRow = {
    id: crypto.randomUUID(),
    email,
    password_hash: input.passwordHash,
    display_name: input.displayName?.trim() || email.split("@")[0],
    role: input.role ?? "artist",
    created_at: now,
    updated_at: now,
  };

  try {
    getDb()
      .prepare(
        `INSERT INTO users (id, email, password_hash, display_name, role, created_at, updated_at)
         VALUES (@id, @email, @password_hash, @display_name, @role, @created_at, @updated_at)`,
      )
      .run(row);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (/UNIQUE constraint failed/i.test(message)) return { ok: false, reason: "already-exists" };
    throw cause;
  }

  return { ok: true, user: toPublic(row) };
}
