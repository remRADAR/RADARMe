/**
 * User store — Cloudflare D1.
 * ===========================
 *
 * Implements `UserStore` against a D1 binding. The SQL is the same SQLite the
 * Node store runs; the differences are mechanical:
 *
 * - D1 is async and positional-only (`prepare(sql).bind(a, b)`), so the named
 *   parameters the Node store uses become positional arrays here.
 * - There is no file and no migration pragma: the schema is ensured on first
 *   use with idempotent DDL (see `USERS_SCHEMA_STATEMENTS`), which is what
 *   makes a fresh production database, a miniflare dev database and the CI
 *   contract-test stub all converge without a provisioning step.
 *
 * The binding comes from a getter so the store can be handed either the live
 * Workers binding or a test double (the contract tests do exactly that).
 */

import {
  isBenignSchemaError,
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

/** The slice of the D1 API the store uses. Satisfied by the real binding. */
export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ success?: boolean; meta?: { changes?: number }; changes?: number }>;
  all<T = unknown>(): Promise<{ results: T[] }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch(statements: D1PreparedStatementLike[]): Promise<unknown>;
}

function changesOf(result: { meta?: { changes?: number }; changes?: number }): number {
  return result.meta?.changes ?? result.changes ?? 0;
}

export function createD1Store(getDb: () => Promise<D1DatabaseLike | null>): UserStore {
  /** DDL runs once per isolate; every public call awaits it first. */
  let schemaReady: Promise<void> | undefined;

  async function db(): Promise<D1DatabaseLike> {
    const handle = await getDb();
    if (!handle) {
      throw new Error(
        "[RADARMe] The D1 binding `DB` is not available. Add a d1_databases " +
          "binding to wrangler.json (the deploy workflow resolves the database " +
          "id at deploy time).",
      );
    }
    return handle;
  }

  async function ensureSchema(): Promise<void> {
    if (!schemaReady) {
      const run = (async () => {
        const handle = await db();
        for (const statement of [...USERS_TABLE_STATEMENTS, USERS_USERNAME_INDEX]) {
          try {
            await handle.prepare(statement).run();
          } catch (cause) {
            const message = cause instanceof Error ? cause.message : String(cause);
            // Two isolates cold-starting together can race on the guarded
            // DDL; the loser's failure is the winner's success.
            if (!isBenignSchemaError(message)) throw cause;
          }
        }
      })();
      schemaReady = run;
      run.catch(() => {
        // Allow a retry on the next call rather than caching a rejection.
        if (schemaReady === run) schemaReady = undefined;
      });
    }
    await schemaReady;
  }

  async function selectRow(sql: string, ...params: unknown[]): Promise<UserRow | undefined> {
    await ensureSchema();
    const row = await (
      await db()
    )
      .prepare(sql)
      .bind(...params)
      .first<UserRow>();
    return row ?? undefined;
  }

  async function runDb(sql: string, ...params: unknown[]): Promise<number> {
    await ensureSchema();
    const result = await (
      await db()
    )
      .prepare(sql)
      .bind(...params)
      .run();
    return changesOf(result);
  }

  async function insertRow(row: UserRow): Promise<void> {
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
      await ensureSchema();
      const row = await (
        await db()
      )
        .prepare("SELECT COUNT(*) AS n FROM users")
        .first<{ n: number }>();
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

    /**
     * Check an email/password pair.
     *
     * An unknown email still pays a full scrypt verification, so response time
     * does not reveal whether the account exists.
     */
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

    /**
     * Update the artist's own profile fields.
     *
     * Only the fields present in `patch` are written, so the two onboarding
     * steps can each save their own half without clobbering the other. The
     * UNIQUE index is the real guard on handles: a race for the same handle
     * produces a clean "taken" answer, not a 500.
     */
    async updateProfile(userId, patch: ProfilePatch): Promise<UpdateProfileResult> {
      const sets: string[] = [];
      const params: unknown[] = [];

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
