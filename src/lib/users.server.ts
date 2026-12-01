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
  /** Chosen handle. NULL until the artist completes the profile step. */
  username: string | null;
  /** Self-described craft ("Producer", "DJ"). Free text, not an auth role. */
  artist_role: string;
  city: string;
  /** JSON array of genre strings. */
  genres: string;
  onboarded_at: number | null;
  email_verified: number;
};

/** A user as the rest of the server may see it. No hash, no salt. */
export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: number;
  username: string | null;
  artistRole: string;
  city: string;
  genres: string[];
  onboardedAt: number | null;
  emailVerified: boolean;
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
      id             TEXT PRIMARY KEY,
      email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash  TEXT NOT NULL,
      display_name   TEXT NOT NULL,
      role           TEXT NOT NULL DEFAULT 'artist' CHECK (role IN ('artist','admin')),
      created_at     INTEGER NOT NULL,
      updated_at     INTEGER NOT NULL,
      username       TEXT,
      artist_role    TEXT NOT NULL DEFAULT '',
      city           TEXT NOT NULL DEFAULT '',
      genres         TEXT NOT NULL DEFAULT '[]',
      onboarded_at   INTEGER,
      email_verified INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);
  `);

  migrate(opened);

  db = opened;
  return db;
}

/**
 * Bring an existing database up to the current schema.
 *
 * `CREATE TABLE IF NOT EXISTS` above only helps a *fresh* file. A database
 * created by the previous release already has a `users` table without the
 * profile columns, so those are added here. `user_version` makes the migration
 * idempotent: it runs once, and a second process opening the same file sees the
 * bumped version and skips it.
 *
 * Each `ALTER TABLE ... ADD COLUMN` is also guarded by a column check, so a
 * database that was half-migrated by an interrupted deploy still converges
 * instead of failing on a duplicate column.
 */
function migrate(handle: Database.Database): void {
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

  // A handle must be unique when set. SQLite allows many NULLs in a UNIQUE
  // index, which is exactly the "not chosen yet" case.
  handle.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users (username)");
  handle.pragma("user_version = 1");
}

/** Close the handle. Used by tests and by graceful shutdown. */
export function closeDb(): void {
  if (!db) return;
  db.close();
  db = undefined;
}

/**
 * Parse the stored genre JSON.
 *
 * A corrupt or hand-edited value must degrade to "no genres", never throw: a
 * bad row should not be able to take down every page that reads the session.
 */
function parseGenres(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((g): g is string => typeof g === "string").slice(0, 20);
  } catch {
    return [];
  }
}

function toPublic(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at,
    username: row.username ?? null,
    artistRole: row.artist_role ?? "",
    city: row.city ?? "",
    genres: parseGenres(row.genres ?? "[]"),
    onboardedAt: row.onboarded_at ?? null,
    emailVerified: row.email_verified === 1,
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
    username: null,
    artist_role: "",
    city: "",
    genres: "[]",
    onboarded_at: null,
    email_verified: 0,
  };

  try {
    insertRow(row);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (/UNIQUE constraint failed/i.test(message)) return { ok: false, reason: "already-exists" };
    throw cause;
  }

  return { ok: true, user: toPublic(row) };
}

/**
 * Insert a full row.
 *
 * The parameter object is built explicitly rather than passing `row` straight
 * through: better-sqlite3 rejects named parameters the statement does not
 * mention, so a column added to `UserRow` later would break every insert until
 * this statement was updated too. Naming them here keeps the two in step.
 */
function insertRow(row: UserRow): void {
  getDb()
    .prepare(
      `INSERT INTO users (
         id, email, password_hash, display_name, role, created_at, updated_at,
         username, artist_role, city, genres, onboarded_at, email_verified
       ) VALUES (
         @id, @email, @password_hash, @display_name, @role, @created_at, @updated_at,
         @username, @artist_role, @city, @genres, @onboarded_at, @email_verified
       )`,
    )
    .run({
      id: row.id,
      email: row.email,
      password_hash: row.password_hash,
      display_name: row.display_name,
      role: row.role,
      created_at: row.created_at,
      updated_at: row.updated_at,
      username: row.username,
      artist_role: row.artist_role,
      city: row.city,
      genres: row.genres,
      onboarded_at: row.onboarded_at,
      email_verified: row.email_verified,
    });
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
    username: null,
    artist_role: "",
    city: "",
    genres: "[]",
    onboarded_at: null,
    email_verified: 0,
  };

  try {
    insertRow(row);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (/UNIQUE constraint failed/i.test(message)) return { ok: false, reason: "already-exists" };
    throw cause;
  }

  return { ok: true, user: toPublic(row) };
}

/**
 * Update the artist's own profile fields.
 *
 * Only the fields present in `patch` are written, so the two onboarding steps
 * can each save their own half without clobbering the other. Returns the fresh
 * row, or null when the account no longer exists — the caller must treat that
 * as "signed out", not as a silent no-op.
 *
 * `username` is validated here rather than in the route because the UNIQUE
 * index is the real guard: two artists racing for the same handle must produce
 * a clean "taken" answer, not a 500.
 */
export type ProfilePatch = {
  displayName?: string;
  username?: string;
  artistRole?: string;
  city?: string;
  genres?: string[];
};

export type UpdateProfileResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: "not-found" | "invalid-username" | "username-taken" };

export function updateProfile(userId: string, patch: ProfilePatch): UpdateProfileResult {
  const sets: string[] = [];
  const params: Record<string, unknown> = { id: userId, updated_at: Date.now() };

  if (patch.displayName !== undefined) {
    const name = patch.displayName.trim();
    if (name.length < 2) return { ok: false, reason: "invalid-username" };
    sets.push("display_name = @display_name");
    params.display_name = name.slice(0, 80);
  }

  if (patch.username !== undefined) {
    const handle = patch.username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,24}$/.test(handle)) return { ok: false, reason: "invalid-username" };
    sets.push("username = @username");
    params.username = handle;
  }

  if (patch.artistRole !== undefined) {
    sets.push("artist_role = @artist_role");
    params.artist_role = patch.artistRole.trim().slice(0, 40);
  }

  if (patch.city !== undefined) {
    sets.push("city = @city");
    params.city = patch.city.trim().slice(0, 80);
  }

  if (patch.genres !== undefined) {
    sets.push("genres = @genres");
    params.genres = JSON.stringify(patch.genres.filter((g) => typeof g === "string").slice(0, 20));
  }

  if (sets.length === 0) {
    const current = findUserById(userId);
    return current ? { ok: true, user: current } : { ok: false, reason: "not-found" };
  }

  sets.push("updated_at = @updated_at");

  try {
    const result = getDb()
      .prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = @id`)
      .run(params);
    if (result.changes === 0) return { ok: false, reason: "not-found" };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (/UNIQUE constraint failed/i.test(message)) return { ok: false, reason: "username-taken" };
    throw cause;
  }

  const updated = findUserById(userId);
  return updated ? { ok: true, user: updated } : { ok: false, reason: "not-found" };
}

/** Mark the account's email as verified. Returns false when it does not exist. */
export function markEmailVerified(userId: string): boolean {
  const result = getDb()
    .prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?")
    .run(Date.now(), userId);
  return result.changes > 0;
}

/** Record that onboarding finished. Returns false when the account is gone. */
export function markOnboarded(userId: string): boolean {
  const result = getDb()
    .prepare("UPDATE users SET onboarded_at = ?, updated_at = ? WHERE id = ?")
    .run(Date.now(), Date.now(), userId);
  return result.changes > 0;
}
