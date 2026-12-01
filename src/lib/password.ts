/**
 * Password hashing — pure, no database, no environment.
 * ====================================================
 *
 * scrypt from `node:crypto`. Deliberately not bcrypt/argon2: both are native
 * addons that would add a second compiled dependency to a project that already
 * has one, and scrypt is memory-hard and in the Node standard library.
 *
 * Stored format (single string, self-describing so parameters can be raised
 * later without a migration):
 *
 *     scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>
 *
 * Every function here is total: a malformed or truncated stored hash returns
 * `false` rather than throwing, because a corrupt row must degrade to "wrong
 * password", never to a 500.
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/** Minimum accepted password length. Enforced at creation, not at sign-in. */
export const PASSWORD_MIN_LENGTH = 10;

/**
 * A real hash of a random throwaway password.
 *
 * Used to spend the same CPU time when an email does not exist as when it
 * does. Without it, "unknown email" returns in ~1ms and "wrong password" in
 * ~60ms, which is a user-enumeration oracle.
 */
const DUMMY_HASH = (() => {
  const salt = randomBytes(SALT_LENGTH);
  const derived = scryptSync(randomBytes(32).toString("hex"), salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
})();

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Buffer {
  // NFKC so a password typed with a composed vs decomposed accent hashes the
  // same way on every platform.
  return scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH, { N: n, r, p });
}

/** Hash a password for storage. */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LENGTH);
  const derived = derive(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Verify a password against a stored hash.
 *
 * Returns false for anything that is not a well-formed hash of this scheme.
 * Never throws.
 */
export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (typeof stored !== "string" || stored.length === 0) return false;

  const parts = stored.split("$");
  if (parts.length !== 6) return false;

  const [scheme, nRaw, rRaw, pRaw, saltHex, hashHex] = parts;
  if (scheme !== "scrypt") return false;

  const n = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  // Refuse absurd parameters: a hostile row must not be able to make the
  // server allocate gigabytes or spin for minutes.
  if (n < 1024 || n > 1_048_576 || r < 1 || r > 32 || p < 1 || p > 16) return false;

  if (!/^[a-f0-9]+$/i.test(saltHex) || !/^[a-f0-9]+$/i.test(hashHex)) return false;

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length === 0 || expected.length === 0) return false;

  let actual: Buffer;
  try {
    actual = derive(password, salt, n, r, p);
  } catch {
    return false;
  }

  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/**
 * Burn the same work as a real verification, for an email that does not exist.
 *
 * Call this on the "no such user" branch so the response time does not reveal
 * whether the account exists.
 */
export function verifyAgainstDummy(password: string): false {
  verifyPassword(password, DUMMY_HASH);
  return false;
}

/** True when a string is a hash this module produced. Used by the seed CLI. */
export function isPasswordHash(value: string): boolean {
  return /^scrypt\$\d+\$\d+\$\d+\$[a-f0-9]+\$[a-f0-9]+$/i.test(value);
}
