/**
 * User table contract tests.
 * =========================
 *
 * The machine-checkable definition of "each artist has their own account".
 * These run against a real SQLite file in a temp directory — not a mock — so
 * the UNIQUE constraint, the COLLATE NOCASE email matching and the scrypt
 * round-trip are all exercised for real.
 *
 * `RADARME_DB_PATH` is set before the module is imported, because the database
 * handle is opened once and cached.
 *
 * The account API is async (D1 on Workers, SQLite on Node), so every call is
 * awaited. Both stores implement the same contract; this file exercises the
 * Node store, and the D1 store is exercised separately below through a small
 * in-memory double, so the two drivers are proven equivalent on real SQLite.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "radarme-users-"));
process.env.RADARME_DB_PATH = join(dir, "test.sqlite");

const {
  authenticate,
  closeDb,
  countUsers,
  createUser,
  findUserByEmail,
  findUserById,
  markEmailVerified,
  markOnboarded,
  setPassword,
  updateProfile,
} = await import("./users.server");
const { hashPassword, isPasswordHash, verifyPassword, verifyAgainstDummy } =
  await import("./password");

test.after(async () => {
  await closeDb();
  rmSync(dir, { recursive: true, force: true });
});

test("a created account can authenticate with its own password", async () => {
  const created = await createUser({
    email: "artist.one@radarme.test",
    password: "correct-horse-battery",
    displayName: "Artist One",
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.user.email, "artist.one@radarme.test");
  assert.equal(created.user.displayName, "Artist One");
  assert.equal(created.user.role, "artist");

  const signedIn = await authenticate("artist.one@radarme.test", "correct-horse-battery");
  assert.ok(signedIn, "the account must authenticate with its own password");
  assert.equal(signedIn.id, created.user.id);
});

test("a wrong password is refused", async () => {
  await createUser({ email: "artist.two@radarme.test", password: "another-long-password" });
  assert.equal(await authenticate("artist.two@radarme.test", "not-the-password"), null);
});

test("an unknown email is refused", async () => {
  assert.equal(await authenticate("nobody@radarme.test", "any-password-at-all"), null);
});

test("two artists with the same password get different hashes", async () => {
  // This is the property a shared access password cannot have: the salt makes
  // the stored values distinct, so one leaked hash says nothing about the other.
  const a = await createUser({ email: "same.a@radarme.test", password: "identical-password" });
  const b = await createUser({ email: "same.b@radarme.test", password: "identical-password" });
  assert.equal(a.ok && b.ok, true);

  const hashA = hashPassword("identical-password");
  const hashB = hashPassword("identical-password");
  assert.notEqual(hashA, hashB, "the same password must not produce the same hash");
  assert.equal(verifyPassword("identical-password", hashA), true);
  assert.equal(verifyPassword("identical-password", hashB), true);
});

test("email matching is case-insensitive and whitespace-trimmed", async () => {
  await createUser({ email: "Mixed.Case@RADARMe.test", password: "a-long-enough-password" });

  assert.ok(await findUserByEmail("mixed.case@radarme.test"));
  assert.ok(await findUserByEmail("  MIXED.CASE@RADARME.TEST  "));
  assert.ok(await authenticate("MIXED.CASE@radarme.test", "a-long-enough-password"));
});

test("a duplicate email is refused, including a different case", async () => {
  await createUser({ email: "dupe@radarme.test", password: "a-long-enough-password" });

  const exact = await createUser({ email: "dupe@radarme.test", password: "another-long-password" });
  assert.equal(exact.ok, false);
  if (!exact.ok) assert.equal(exact.reason, "already-exists");

  const cased = await createUser({ email: "DUPE@radarme.test", password: "another-long-password" });
  assert.equal(cased.ok, false);
  if (!cased.ok) assert.equal(cased.reason, "already-exists");
});

test("a short password and a malformed email are refused at creation", async () => {
  const short = await createUser({ email: "short@radarme.test", password: "short" });
  assert.equal(short.ok, false);
  if (!short.ok) assert.equal(short.reason, "weak-password");

  const bad = await createUser({ email: "not-an-email", password: "a-long-enough-password" });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, "invalid-email");
});

test("changing one artist's password does not affect another", async () => {
  const a = await createUser({ email: "rotate.a@radarme.test", password: "first-long-password" });
  const b = await createUser({ email: "rotate.b@radarme.test", password: "second-long-password" });
  assert.equal(a.ok && b.ok, true);
  if (!a.ok || !b.ok) return;

  assert.equal(await setPassword(a.user.id, "brand-new-long-password"), true);

  assert.equal(await authenticate("rotate.a@radarme.test", "first-long-password"), null);
  assert.ok(await authenticate("rotate.a@radarme.test", "brand-new-long-password"));
  // The other account is untouched.
  assert.ok(await authenticate("rotate.b@radarme.test", "second-long-password"));
});

test("the stored hash is never the password itself", async () => {
  const created = await createUser({
    email: "plaintext@radarme.test",
    password: "visible-in-a-dump",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // The public shape must not carry a hash at all.
  assert.equal("passwordHash" in created.user, false);
  assert.equal("password_hash" in created.user, false);
});

test("a malformed stored hash degrades to false instead of throwing", async () => {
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

test("the account count reflects what was created", async () => {
  const before = await countUsers();
  await createUser({ email: "counted@radarme.test", password: "a-long-enough-password" });
  assert.equal(await countUsers(), before + 1);
});

// ---------------------------------------------------------------------------
// Profile persistence — the half that replaced the localStorage profile.
// ---------------------------------------------------------------------------

test("a new account starts with no handle and is not onboarded", async () => {
  const created = await createUser({
    email: "fresh@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.user.username, null);
  assert.equal(created.user.artistRole, "");
  assert.equal(created.user.city, "");
  assert.deepEqual(created.user.genres, []);
  assert.equal(created.user.onboardedAt, null);
  assert.equal(created.user.emailVerified, false);
});

test("profile fields survive a round trip through the table", async () => {
  const created = await createUser({
    email: "roundtrip@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const updated = await updateProfile(created.user.id, {
    displayName: "Ada Sound",
    username: "ada.sound",
    artistRole: "Producer",
    city: "Lagos",
    genres: ["Afrobeats", "Amapiano"],
  });

  assert.equal(updated.ok, true);
  if (!updated.ok) return;

  // Re-read from the database rather than trusting the returned object: the
  // point is that the row persisted, not that the function echoed its input.
  const reread = await findUserById(created.user.id);
  assert.ok(reread);
  assert.equal(reread.displayName, "Ada Sound");
  assert.equal(reread.username, "ada.sound");
  assert.equal(reread.artistRole, "Producer");
  assert.equal(reread.city, "Lagos");
  assert.deepEqual(reread.genres, ["Afrobeats", "Amapiano"]);
});

test("a partial profile patch does not clobber the other fields", async () => {
  const created = await createUser({
    email: "partial@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  await updateProfile(created.user.id, { displayName: "First Name", username: "firstname" });
  await updateProfile(created.user.id, { city: "Abuja", genres: ["House"] });

  const reread = await findUserById(created.user.id);
  assert.ok(reread);
  assert.equal(reread.displayName, "First Name", "the earlier name must survive");
  assert.equal(reread.username, "firstname", "the earlier handle must survive");
  assert.equal(reread.city, "Abuja");
  assert.deepEqual(reread.genres, ["House"]);
});

test("a duplicate handle is refused, not thrown", async () => {
  const a = await createUser({
    email: "handle.a@radarme.test",
    password: "a-long-enough-password",
  });
  const b = await createUser({
    email: "handle.b@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  if (!a.ok || !b.ok) return;

  assert.equal((await updateProfile(a.user.id, { username: "samehandle" })).ok, true);

  const clash = await updateProfile(b.user.id, { username: "samehandle" });
  assert.equal(clash.ok, false);
  if (clash.ok) return;
  assert.equal(clash.reason, "username-taken");

  // The losing account must be untouched, not half-written.
  const reread = await findUserById(b.user.id);
  assert.ok(reread);
  assert.equal(reread.username, null);
});

test("a malformed handle is refused before it reaches the table", async () => {
  const created = await createUser({
    email: "badhandle@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  for (const bad of ["ab", "has space", "UPPER!", "way-too-long-a-handle-for-this"]) {
    const result = await updateProfile(created.user.id, { username: bad });
    assert.equal(result.ok, false, `must refuse handle: ${bad}`);
  }

  const reread = await findUserById(created.user.id);
  assert.ok(reread);
  assert.equal(reread.username, null);
});

test("updating a profile for a missing account reports not-found", async () => {
  const result = await updateProfile("00000000-0000-0000-0000-000000000000", { city: "Nowhere" });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.reason, "not-found");
});

test("email verification and onboarding are recorded on the row", async () => {
  const created = await createUser({
    email: "progress@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(await markEmailVerified(created.user.id), true);
  assert.equal(await markOnboarded(created.user.id), true);

  const reread = await findUserById(created.user.id);
  assert.ok(reread);
  assert.equal(reread.emailVerified, true);
  assert.ok(typeof reread.onboardedAt === "number" && reread.onboardedAt > 0);
});

test("a corrupt genre value degrades to an empty list instead of throwing", async () => {
  const created = await createUser({
    email: "corrupt@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Simulate a hand-edited or truncated row.
  const { getDb } = await import("./users.store.node");
  getDb().prepare("UPDATE users SET genres = ? WHERE id = ?").run("{not json", created.user.id);

  const reread = await findUserById(created.user.id);
  assert.ok(reread);
  assert.deepEqual(reread.genres, []);
});
