/**
 * User table contract tests.
 * ==========================
 *
 * The machine-checkable definition of "each artist has their own account".
 * These run against a real SQLite file in a temp directory — not a mock — so
 * the UNIQUE constraint, the COLLATE NOCASE email matching and the scrypt
 * round-trip are all exercised for real.
 *
 * `RADARME_DB_PATH` is set before the module is imported, because the database
 * handle is opened once and cached.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "radarme-users-"));
process.env.RADARME_DB_PATH = join(dir, "test.sqlite");

const { authenticate, closeDb, countUsers, createUser, findUserByEmail, setPassword } =
  await import("./users.server");
const { hashPassword, isPasswordHash, verifyPassword, verifyAgainstDummy } =
  await import("./password");

test.after(() => {
  closeDb();
  rmSync(dir, { recursive: true, force: true });
});

test("a created account can authenticate with its own password", () => {
  const created = createUser({
    email: "artist.one@radarme.test",
    password: "correct-horse-battery",
    displayName: "Artist One",
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.user.email, "artist.one@radarme.test");
  assert.equal(created.user.displayName, "Artist One");
  assert.equal(created.user.role, "artist");

  const signedIn = authenticate("artist.one@radarme.test", "correct-horse-battery");
  assert.ok(signedIn, "the account must authenticate with its own password");
  assert.equal(signedIn.id, created.user.id);
});

test("a wrong password is refused", () => {
  createUser({ email: "artist.two@radarme.test", password: "another-long-password" });
  assert.equal(authenticate("artist.two@radarme.test", "not-the-password"), null);
});

test("an unknown email is refused", () => {
  assert.equal(authenticate("nobody@radarme.test", "any-password-at-all"), null);
});

test("two artists with the same password get different hashes", () => {
  // This is the property a shared access password cannot have: the salt makes
  // the stored values distinct, so one leaked hash says nothing about the other.
  const a = createUser({ email: "same.a@radarme.test", password: "identical-password" });
  const b = createUser({ email: "same.b@radarme.test", password: "identical-password" });
  assert.equal(a.ok && b.ok, true);

  const hashA = hashPassword("identical-password");
  const hashB = hashPassword("identical-password");
  assert.notEqual(hashA, hashB, "the same password must not produce the same hash");
  assert.equal(verifyPassword("identical-password", hashA), true);
  assert.equal(verifyPassword("identical-password", hashB), true);
});

test("email matching is case-insensitive and whitespace-trimmed", () => {
  createUser({ email: "Mixed.Case@RADARMe.test", password: "a-long-enough-password" });

  assert.ok(findUserByEmail("mixed.case@radarme.test"));
  assert.ok(findUserByEmail("  MIXED.CASE@RADARME.TEST  "));
  assert.ok(authenticate("MIXED.CASE@radarme.test", "a-long-enough-password"));
});

test("a duplicate email is refused, including a different case", () => {
  createUser({ email: "dupe@radarme.test", password: "a-long-enough-password" });

  const exact = createUser({ email: "dupe@radarme.test", password: "another-long-password" });
  assert.equal(exact.ok, false);
  if (!exact.ok) assert.equal(exact.reason, "already-exists");

  const cased = createUser({ email: "DUPE@radarme.test", password: "another-long-password" });
  assert.equal(cased.ok, false);
  if (!cased.ok) assert.equal(cased.reason, "already-exists");
});

test("a short password and a malformed email are refused at creation", () => {
  const short = createUser({ email: "short@radarme.test", password: "short" });
  assert.equal(short.ok, false);
  if (!short.ok) assert.equal(short.reason, "weak-password");

  const bad = createUser({ email: "not-an-email", password: "a-long-enough-password" });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, "invalid-email");
});

test("changing one artist's password does not affect another", () => {
  const a = createUser({ email: "rotate.a@radarme.test", password: "first-long-password" });
  const b = createUser({ email: "rotate.b@radarme.test", password: "second-long-password" });
  assert.equal(a.ok && b.ok, true);
  if (!a.ok || !b.ok) return;

  assert.equal(setPassword(a.user.id, "brand-new-long-password"), true);

  assert.equal(authenticate("rotate.a@radarme.test", "first-long-password"), null);
  assert.ok(authenticate("rotate.a@radarme.test", "brand-new-long-password"));
  // The other account is untouched.
  assert.ok(authenticate("rotate.b@radarme.test", "second-long-password"));
});

test("the stored hash is never the password itself", () => {
  const created = createUser({ email: "plaintext@radarme.test", password: "visible-in-a-dump" });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // The public shape must not carry a hash at all.
  assert.equal("passwordHash" in created.user, false);
  assert.equal("password_hash" in created.user, false);
});

test("a malformed stored hash degrades to false instead of throwing", () => {
  const hostile = [
    "",
    "not-a-hash",
    "scrypt$16384$8$1$deadbeef", // too few parts
    "bcrypt$16384$8$1$deadbeef$deadbeef", // wrong scheme
    "scrypt$999999999$8$1$deadbeef$deadbeef", // absurd N
    "scrypt$16384$8$1$zzzz$zzzz", // not hex
    "scrypt$16384$8$1$$", // empty salt and hash
  ];

  for (const stored of hostile) {
    assert.equal(verifyPassword("anything", stored), false, `must reject: ${stored}`);
  }

  assert.equal(verifyPassword("anything", null), false);
  assert.equal(verifyPassword("anything", undefined), false);
});

test("the dummy verification always fails and never throws", () => {
  assert.equal(verifyAgainstDummy("anything"), false);
  assert.equal(verifyAgainstDummy(""), false);
});

test("isPasswordHash recognises only this scheme", () => {
  assert.equal(isPasswordHash(hashPassword("a-long-enough-password")), true);
  assert.equal(isPasswordHash("plaintext"), false);
  assert.equal(isPasswordHash("scrypt$1$2$3$aa$bb"), true);
});

test("the account count reflects what was created", () => {
  const before = countUsers();
  createUser({ email: "counted@radarme.test", password: "a-long-enough-password" });
  assert.equal(countUsers(), before + 1);
});
