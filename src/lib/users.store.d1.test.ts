/**
 * D1 store contract tests.
 * ========================
 *
 * The Cloudflare Workers account store is the same SQL as the Node store, but
 * through D1's async, positional-parameter API — a different enough surface
 * that the shared `UserStore` contract must be proven for it too, not assumed.
 *
 * CI has no workerd, so instead of mocking SQLite semantics away, these tests
 * back a minimal D1 double with real better-sqlite3: `prepare/bind/first/run`
 * and `bind(...).all()` run against the same engine production uses on Node.
 * What is exercised is the D1 driver's actual SQL, its positional-parameter
 * construction, its row mapping and its idempotent schema bootstrap.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { D1DatabaseLike } from "./users.store";

const dir = mkdtempSync(join(tmpdir(), "radarme-d1-"));
process.env.RADARME_DB_PATH = join(dir, "d1.sqlite");

const { createD1Store } = await import("./users.store");
const { getDb, closeDb } = await import("./users.store.node");

/** A D1 binding over the same SQLite engine, statement by statement. */
function makeD1Double(): D1DatabaseLike {
  const sqlite = getDb();
  type SqlParam = string | number | bigint | Buffer | null;
  return {
    prepare(sql: string) {
      const statement = sqlite.prepare(sql);
      let bound: SqlParam[] = [];
      return {
        bind(...values: unknown[]) {
          bound = values;
          return this;
        },
        async first<T>() {
          const row = statement.get(...bound);
          return (row as T) ?? null;
        },
        async run() {
          const info = statement.run(...bound);
          return { meta: { changes: info.changes } };
        },
        async all<T>() {
          return { results: statement.all(...bound) as T[] };
        },
      };
    },
    async batch(statements) {
      const results = [];
      for (const statement of statements) {
        results.push(await statement.run());
      }
      return results;
    },
  };
}

const store = createD1Store(async () => makeD1Double());

test.after(async () => {
  closeDb();
  rmSync(dir, { recursive: true, force: true });
});

test("the D1 store bootstraps its own schema on first use", async () => {
  const created = await store.createUser({
    email: "first@radarme.test",
    password: "a-long-enough-password",
  });
  assert.equal(created.ok, true, "the first insert must succeed after the DDL ran");
});

test("the full account contract runs through the D1 driver", async () => {
  const created = await store.createUser({
    email: "Artist.One@D1.test",
    password: "correct-horse-battery",
    displayName: "Artist One",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Authentication with case-insensitive email matching.
  const signedIn = await store.authenticate("artist.one@d1.test", "correct-horse-battery");
  assert.ok(signedIn);
  assert.equal(signedIn.id, created.user.id);
  assert.equal(await store.authenticate("artist.one@d1.test", "wrong-password"), null);

  // Duplicate email, different case, is refused by the UNIQUE constraint.
  const dupe = await store.createUser({
    email: "ARTIST.ONE@d1.test",
    password: "another-long-password",
  });
  assert.equal(dupe.ok, false);
  if (!dupe.ok) assert.equal(dupe.reason, "already-exists");

  // Profile updates persist and a partial patch does not clobber the rest.
  const updated = await store.updateProfile(created.user.id, {
    displayName: "Ada Sound",
    username: "ada.sound",
    city: "Lagos",
    genres: ["Afrobeats"],
  });
  assert.equal(updated.ok, true);

  const reread = await store.findUserById(created.user.id);
  assert.ok(reread);
  assert.equal(reread.displayName, "Ada Sound");
  assert.equal(reread.username, "ada.sound");
  assert.equal(reread.city, "Lagos");
  assert.deepEqual(reread.genres, ["Afrobeats"]);
  assert.equal(reread.email, "Artist.One@d1.test");

  // Handle uniqueness is enforced across the driver boundary too.
  const other = await store.createUser({
    email: "second@radarme.test",
    password: "another-long-password",
  });
  assert.equal(other.ok, true);
  if (!other.ok) return;
  const clash = await store.updateProfile(other.user.id, { username: "ada.sound" });
  assert.equal(clash.ok, false);
  if (!clash.ok) assert.equal(clash.reason, "username-taken");

  // Flags and counters round-trip.
  assert.equal(await store.markEmailVerified(created.user.id), true);
  assert.equal(await store.markOnboarded(created.user.id), true);
  const after = await store.findUserById(created.user.id);
  assert.ok(after);
  assert.equal(after.emailVerified, true);
  assert.ok(after.onboardedAt !== null);

  assert.equal(await store.setPassword(other.user.id, "brand-new-long-password"), true);
  assert.ok(await store.authenticate("second@radarme.test", "brand-new-long-password"));

  const before = await store.countUsers();
  await store.createUser({ email: "counted@d1.test", password: "a-long-enough-password" });
  assert.equal(await store.countUsers(), before + 1);
});

test("a missing binding produces an actionable error", async () => {
  const orphan = createD1Store(async () => null);
  await assert.rejects(
    () => orphan.findUserByEmail("nobody@radarme.test"),
    /D1 binding `DB`/,
  );
});
