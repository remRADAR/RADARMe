/**
 * Session token contract tests.
 * =============================
 *
 * These are the machine-checkable definition of "the restricted room is
 * actually protected". They exercise the codec directly — no server, no
 * browser — so they run in the existing contract runner.
 *
 * The point of every test below is the same: a token that was not minted by
 * this server with this secret must never verify.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  buildPayload,
  SESSION_TTL_SECONDS,
  sha256Hex,
  signSession,
  timingSafeEqual,
  verifySession,
} from "./sessionToken";

const SECRET = "test-secret-that-is-definitely-long-enough-32";
const OTHER_SECRET = "a-completely-different-secret-also-32-chars";

test("a freshly signed token verifies and round-trips its payload", async () => {
  const payload = buildPayload("artist@radarme.test");
  const token = await signSession(payload, SECRET);

  const verified = await verifySession(token, SECRET);
  assert.ok(verified, "a token we just signed must verify");
  assert.equal(verified.email, "artist@radarme.test");
  assert.equal(verified.sub, payload.sub);
  assert.equal(verified.exp, payload.exp);
});

test("a token signed with a different secret is rejected", async () => {
  const token = await signSession(buildPayload("artist@radarme.test"), OTHER_SECRET);
  assert.equal(await verifySession(token, SECRET), null);
});

test("tampering with the payload invalidates the signature", async () => {
  const token = await signSession(buildPayload("artist@radarme.test"), SECRET);
  const [body, signature] = token.split(".");

  // Re-encode the payload with a different email, keeping the old signature.
  const forgedBody = Buffer.from(
    JSON.stringify({ ...buildPayload("attacker@evil.test"), sub: "forged" }),
  )
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  assert.notEqual(forgedBody, body, "the forged body must actually differ");
  assert.equal(await verifySession(`${forgedBody}.${signature}`, SECRET), null);
});

test("an expired token is rejected even though its signature is valid", async () => {
  const now = Math.floor(Date.now() / 1000);
  const payload = { ...buildPayload("artist@radarme.test", now), exp: now - 1 };
  const token = await signSession(payload, SECRET);

  assert.equal(await verifySession(token, SECRET, now), null);
});

test("a token is valid right up to its expiry boundary", async () => {
  const now = Math.floor(Date.now() / 1000);
  const payload = buildPayload("artist@radarme.test", now);
  const token = await signSession(payload, SECRET);

  assert.ok(await verifySession(token, SECRET, now + SESSION_TTL_SECONDS - 1));
  assert.equal(await verifySession(token, SECRET, now + SESSION_TTL_SECONDS), null);
});

test("malformed tokens degrade to signed-out instead of throwing", async () => {
  const hostile = [
    "",
    ".",
    "no-dot-at-all",
    "a.b.c",
    "....",
    "eyJzdWIiOiJ4In0", // valid base64, no signature
    "eyJzdWIiOiJ4In0.", // empty signature
    ".deadbeef",
    "%%%.%%%",
  ];

  for (const token of hostile) {
    assert.equal(await verifySession(token, SECRET), null, `must reject: ${JSON.stringify(token)}`);
  }

  assert.equal(await verifySession(undefined, SECRET), null);
  assert.equal(await verifySession(null, SECRET), null);
});

test("a payload missing required claims is rejected", async () => {
  const partial = Buffer.from(JSON.stringify({ email: "x@y.z" }))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  // Sign the partial body properly, so only the claim check can reject it.
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(partial));
  const signature = Buffer.from(new Uint8Array(sig))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  assert.equal(await verifySession(`${partial}.${signature}`, SECRET), null);
});

test("timingSafeEqual compares correctly and rejects length mismatches", () => {
  assert.equal(timingSafeEqual("abc", "abc"), true);
  assert.equal(timingSafeEqual("abc", "abd"), false);
  assert.equal(timingSafeEqual("abc", "abcd"), false);
  assert.equal(timingSafeEqual("", ""), true);
});

test("sha256Hex produces the documented digest", async () => {
  // Known vector: SHA-256("abc")
  assert.equal(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
