/**
 * User store — In-memory Node store (replaces native better-sqlite3).
 * ===================================================================
 *
 * Implements the full `UserStore` contract in memory using Maps so the app
 * runs cleanly on Node.js without native C++ addons.
 */

import {
  isValidEmail,
  isValidUsername,
  newUserRow,
  normaliseEmail,
  toPublic,
  type CreateUserInput,
  type CreateUserResult,
  type ProfilePatch,
  type PublicUser,
  type UpdateProfileResult,
  type UserRow,
  type UserStore,
} from "./users.core";

import { hashPassword, isPasswordHash, verifyPassword, verifyAgainstDummy } from "./password";

const rowsById = new Map<string, UserRow>();
const idByEmail = new Map<string, string>();
const idByUsername = new Map<string, string>();

export function closeDb(): void {
  rowsById.clear();
  idByEmail.clear();
  idByUsername.clear();
}

/** Test-only helper to simulate a corrupt JSON field in storage. */
export function corruptUserGenresForTest(userId: string, rawGenres: string): void {
  const row = rowsById.get(userId);
  if (row) {
    row.genres = rawGenres;
  }
}

export function createNodeStore(): UserStore {
  async function createFromRow(row: UserRow): Promise<CreateUserResult> {
    const emailKey = normaliseEmail(row.email);
    if (idByEmail.has(emailKey)) {
      return { ok: false, reason: "already-exists" };
    }
    const stored: UserRow = { ...row };
    rowsById.set(stored.id, stored);
    idByEmail.set(emailKey, stored.id);
    if (stored.username) {
      idByUsername.set(stored.username, stored.id);
    }
    return { ok: true, user: toPublic(stored) };
  }

  async function findUserByEmail(email: string): Promise<PublicUser | null> {
    const id = idByEmail.get(normaliseEmail(email));
    if (!id) return null;
    const row = rowsById.get(id);
    return row ? toPublic(row) : null;
  }

  async function findUserById(id: string): Promise<PublicUser | null> {
    const row = rowsById.get(id);
    return row ? toPublic(row) : null;
  }

  return {
    findUserByEmail,
    findUserById,

    async countUsers() {
      return rowsById.size;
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
      const id = idByEmail.get(normaliseEmail(email));
      const row = id ? rowsById.get(id) : undefined;
      if (!row) {
        verifyAgainstDummy(password);
        return null;
      }
      if (!verifyPassword(password, row.password_hash)) return null;
      return toPublic(row);
    },

    async setPassword(userId, password) {
      if (password.length < 10) return false;
      const row = rowsById.get(userId);
      if (!row) return false;
      row.password_hash = hashPassword(password);
      row.updated_at = Date.now();
      return true;
    },

    async updateProfile(userId, patch: ProfilePatch): Promise<UpdateProfileResult> {
      const row = rowsById.get(userId);
      if (!row) return { ok: false, reason: "not-found" };

      let nextDisplayName = row.display_name;
      let nextUsername = row.username;
      let nextArtistRole = row.artist_role;
      let nextCity = row.city;
      let nextGenres = row.genres;
      let changed = false;

      if (patch.displayName !== undefined) {
        const name = patch.displayName.trim();
        if (name.length < 2) return { ok: false, reason: "invalid-username" };
        nextDisplayName = name.slice(0, 80);
        changed = true;
      }

      if (patch.username !== undefined) {
        const handle = patch.username.trim().toLowerCase();
        if (!isValidUsername(handle)) return { ok: false, reason: "invalid-username" };
        const existingOwner = idByUsername.get(handle);
        if (existingOwner && existingOwner !== userId) {
          return { ok: false, reason: "username-taken" };
        }
        nextUsername = handle;
        changed = true;
      }

      if (patch.artistRole !== undefined) {
        nextArtistRole = patch.artistRole.trim().slice(0, 40);
        changed = true;
      }

      if (patch.city !== undefined) {
        nextCity = patch.city.trim().slice(0, 80);
        changed = true;
      }

      if (patch.genres !== undefined) {
        nextGenres = JSON.stringify(patch.genres.filter((g) => typeof g === "string").slice(0, 20));
        changed = true;
      }

      if (changed) {
        if (row.username && row.username !== nextUsername) {
          idByUsername.delete(row.username);
        }
        if (nextUsername) {
          idByUsername.set(nextUsername, userId);
        }
        row.display_name = nextDisplayName;
        row.username = nextUsername;
        row.artist_role = nextArtistRole;
        row.city = nextCity;
        row.genres = nextGenres;
        row.updated_at = Date.now();
      }

      return { ok: true, user: toPublic(row) };
    },

    async markEmailVerified(userId) {
      const row = rowsById.get(userId);
      if (!row) return false;
      row.email_verified = 1;
      row.updated_at = Date.now();
      return true;
    },

    async markOnboarded(userId) {
      const row = rowsById.get(userId);
      if (!row) return false;
      const now = Date.now();
      row.onboarded_at = now;
      row.updated_at = now;
      return true;
    },
  };
}
