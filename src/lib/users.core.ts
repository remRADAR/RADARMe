/**
 * User domain — pure, shared by every store.
 * ==========================================
 *
 * Everything here is driver-free: no better-sqlite3, no D1, no environment.
 * Both the Node store and the Cloudflare D1 store import this module, so the
 * validation rules, the row shape and the JSON handling cannot drift between
 * the two runtimes.
 */

export type UserRole = "artist" | "admin";

/** A user as stored. Never leaves the server — `password_hash` stays here. */
export type UserRow = {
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

export type CreateUserInput = {
  email: string;
  password: string;
  displayName?: string;
  role?: UserRole;
};

export type CreateUserResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: "invalid-email" | "weak-password" | "already-exists" };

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

/**
 * The async store contract both drivers implement.
 *
 * The old API was synchronous because better-sqlite3 is. D1 is not, so every
 * call is async here and the callers (server functions, contract tests, the
 * seed CLI) await. The semantics of each call are identical across stores.
 */
export interface UserStore {
  findUserByEmail(email: string): Promise<PublicUser | null>;
  findUserById(id: string): Promise<PublicUser | null>;
  countUsers(): Promise<number>;
  createUser(input: CreateUserInput): Promise<CreateUserResult>;
  createUserWithHash(input: {
    email: string;
    passwordHash: string;
    displayName?: string;
    role?: UserRole;
  }): Promise<CreateUserResult>;
  authenticate(email: string, password: string): Promise<PublicUser | null>;
  setPassword(userId: string, password: string): Promise<boolean>;
  updateProfile(userId: string, patch: ProfilePatch): Promise<UpdateProfileResult>;
  markEmailVerified(userId: string): Promise<boolean>;
  markOnboarded(userId: string): Promise<boolean>;
}

/** Normalise an email so `A@B.com` and `a@b.com` are the same account. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidUsername(handle: string): boolean {
  return /^[a-z0-9_.]{3,24}$/.test(handle);
}

/**
 * Parse the stored genre JSON.
 *
 * A corrupt or hand-edited value must degrade to "no genres", never throw: a
 * bad row should not be able to take down every page that reads the session.
 */
export function parseGenres(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((g): g is string => typeof g === "string").slice(0, 20);
  } catch {
    return [];
  }
}

export function toPublic(row: UserRow): PublicUser {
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

/**
 * The base schema, as idempotent statements: a fresh table with every column
 * plus the email index.
 *
 * `CREATE ... IF NOT EXISTS` makes a fresh database converge, and both stores
 * tolerate the one race that remains (two isolates cold-starting at once) by
 * ignoring "duplicate column" / "already exists" failures per statement.
 */
export const USERS_TABLE_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS users (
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
   );`,
  `CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);`,
];

/**
 * The handle-uniqueness index, separate from the base statements on purpose:
 * the Node store must create it only *after* the legacy migration has added
 * the `username` column to databases from the previous release. SQLite allows
 * many NULLs in a UNIQUE index, which is exactly the "not chosen yet" case.
 */
export const USERS_USERNAME_INDEX = `CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users (username);`;

/** Schema statements whose failure is expected and safe to ignore. */
export function isBenignSchemaError(message: string): boolean {
  return /already exists|duplicate column/i.test(message);
}

/**
 * Build a full row for a new account, with the defaults both stores insert.
 *
 * Kept here so the "what does a fresh account look like" answer lives in one
 * place rather than once per driver.
 */
export function newUserRow(input: {
  email: string;
  passwordHash: string;
  displayName?: string;
  role?: UserRole;
}): UserRow {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    email: normaliseEmail(input.email),
    password_hash: input.passwordHash,
    display_name: input.displayName?.trim() || input.email.split("@")[0],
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
}
