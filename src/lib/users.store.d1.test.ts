/**
 * D1 store contract tests.
 * ========================
 *
 * Exercises `createD1Store` against an in-memory `D1DatabaseLike` double so
 * the D1 driver's positional-parameter queries, row mapping, and schema
 * bootstrap are verified without native SQLite dependencies.
 */

import test from "node:test";
import assert from "node:assert/strict";

import type { D1DatabaseLike } from "./users.store";
import type { UserRow } from "./users.core";

const { createD1Store } = await import("./users.store");

function makeD1Double(): D1DatabaseLike {
  const rows = new Map<string, UserRow>();

  return {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const normalized = sql.replace(/\s+/g, " ").trim();

      return {
        bind(...values: unknown[]) {
          bound = values;
          return this;
        },
        async first<T>() {
          if (/^SELECT COUNT\(\*\) AS n FROM users$/i.test(normalized)) {
            return { n: rows.size } as T;
          }
          if (/^SELECT \* FROM users WHERE email = \?$/i.test(normalized)) {
            const email = String(bound[0] ?? "").toLowerCase();
            for (const row of rows.values()) {
              if (row.email.toLowerCase() === email) return { ...row } as T;
            }
            return null;
          }
          if (/^SELECT \* FROM users WHERE id = \?$/i.test(normalized)) {
            const id = String(bound[0] ?? "");
            const row = rows.get(id);
            return row ? ({ ...row } as T) : null;
          }
          return null;
        },
        async run() {
          if (/^CREATE /i.test(normalized)) {
            return { meta: { changes: 0 } };
          }
          if (/^INSERT INTO users /i.test(normalized)) {
            const [
              id,
              email,
              password_hash,
              display_name,
              role,
              created_at,
              updated_at,
              username,
              artist_role,
              city,
              genres,
              onboarded_at,
              email_verified,
            ] = bound as [
              string,
              string,
              string,
              string,
              "artist" | "admin",
              number,
              number,
              string | null,
              string,
              string,
              string,
              number | null,
              number,
            ];
            for (const existing of rows.values()) {
              if (existing.email.toLowerCase() === email.toLowerCase()) {
                throw new Error("UNIQUE constraint failed: users.email");
              }
            }
            rows.set(id, {
              id,
              email,
              password_hash,
              display_name,
              role,
              created_at,
              updated_at,
              username,
              artist_role,
              city,
              genres,
              onboarded_at,
              email_verified,
            });
            return { meta: { changes: 1 } };
          }
          if (/^UPDATE users SET /i.test(normalized)) {
            const match = normalized.match(/^UPDATE users SET (.+) WHERE id = \?$/i);
            if (!match) return { meta: { changes: 0 } };
            const id = String(bound[bound.length - 1] ?? "");
            const row = rows.get(id);
            if (!row) return { meta: { changes: 0 } };

            const assignments = match[1].split(",").map((s) => s.trim());
            const updated: UserRow = { ...row };
            assignments.forEach((assign, idx) => {
              const val = bound[idx];
              if (assign === "password_hash = ?") updated.password_hash = String(val);
              else if (assign === "updated_at = ?") updated.updated_at = Number(val);
              else if (assign === "display_name = ?") updated.display_name = String(val);
              else if (assign === "username = ?") {
                const handle = val === null ? null : String(val);
                if (handle) {
                  for (const existing of rows.values()) {
                    if (existing.id !== id && existing.username === handle) {
                      throw new Error("UNIQUE constraint failed: users.username");
                    }
                  }
                }
                updated.username = handle;
              } else if (assign === "artist_role = ?") updated.artist_role = String(val);
              else if (assign === "city = ?") updated.city = String(val);
              else if (assign === "genres = ?") updated.genres = String(val);
              else if (assign === "email_verified = 1") updated.email_verified = 1;
              else if (assign === "onboarded_at = ?") updated.onboarded_at = Number(val);
            });
            rows.set(id, updated);
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 0 } };
        },
        async all<T>() {
          return { results: Array.from(rows.values()) as T[] };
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

const d1Double = makeD1Double();
const store = createD1Store(async () => d1Double);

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
  assert.equal(reread.email, "artist.one@d1.test");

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
  await assert.rejects(() => orphan.findUserByEmail("nobody@radarme.test"), /D1 binding `DB`/);
});
