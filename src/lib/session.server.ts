import "@tanstack/react-start/server-only";

import {
  buildPayload,
  SESSION_TTL_SECONDS,
  sha256Hex,
  signSession,
  timingSafeEqual,
  verifySession,
  type SessionPayload,
} from "./sessionToken";

/**
 * Server-only session issuance and verification.
 * ==============================================
 *
 * This module holds the signing secret. The `server-only` marker plus the
 * `*.server.ts` naming convention keep it out of the client bundle — nothing
 * reachable from the browser may import it directly; the only entry point is
 * `session.functions.ts`, through `createServerFn`.
 */

export const SESSION_COOKIE = "radarme_session";
export { SESSION_TTL_SECONDS };

/** What the browser is allowed to learn about its own session. */
export type PublicSession = {
  authenticated: boolean;
  email: string | null;
  /** Milliseconds since epoch, or null when signed out. */
  expiresAt: number | null;
  /** True when no stable secret is configured (documented gap, see below). */
  ephemeralSecret: boolean;
};

let cachedSecret: string | undefined;
let ephemeral = false;

/**
 * Resolve the signing secret.
 *
 * In production a real secret MUST be supplied. We do not fall back to a
 * constant committed in the repo — that would let anyone who can read GitHub
 * mint valid sessions. Without one we generate a random per-process value,
 * which fails *closed* against forgery but means sessions do not survive a
 * restart or span instances. That trade-off is recorded in the route map.
 */
export function sessionSecret(): string {
  if (cachedSecret) return cachedSecret;

  const configured =
    typeof process !== "undefined" ? process.env?.RADARME_SESSION_SECRET?.trim() : undefined;

  if (configured && configured.length >= 32) {
    cachedSecret = configured;
    return cachedSecret;
  }

  ephemeral = true;
  const random = crypto.getRandomValues(new Uint8Array(32));
  cachedSecret = Array.from(random)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  console.warn(
    "[RADARMe] RADARME_SESSION_SECRET is missing or shorter than 32 characters. " +
      "Using a random per-process secret: sessions will not survive a restart and " +
      "will not be shared between instances. Set RADARME_SESSION_SECRET before deploying.",
  );

  return cachedSecret;
}

export function isEphemeralSecret(): boolean {
  sessionSecret(); // ensure the decision has been made
  return ephemeral;
}

/**
 * The restricted-room access password, hashed.
 *
 * RADARME_STUDIO_ACCESS_SHA256 holds the lowercase hex SHA-256 of the studio
 * password. It is never sent to the browser; only the digest lives here.
 */
function studioAccessDigest(): string | undefined {
  const digest =
    typeof process !== "undefined" ? process.env?.RADARME_STUDIO_ACCESS_SHA256?.trim() : undefined;
  return digest && /^[a-f0-9]{64}$/i.test(digest) ? digest.toLowerCase() : undefined;
}

/** True when the operator has configured a studio password at all. */
export function hasStudioAccessPassword(): boolean {
  return studioAccessDigest() !== undefined;
}

/**
 * Check a submitted studio password against the configured digest.
 * Returns false when no password is configured — an unconfigured deployment
 * must not admit anyone.
 */
export async function checkStudioPassword(candidate: string): Promise<boolean> {
  const digest = studioAccessDigest();
  if (!digest) return false;
  const actual = await sha256Hex(candidate);
  return timingSafeEqual(actual, digest);
}

export async function issueSessionFor(email: string): Promise<string> {
  const payload = buildPayload(email);
  return signSession(payload, sessionSecret());
}

export async function readSession(token: string | undefined): Promise<SessionPayload | null> {
  return verifySession(token, sessionSecret());
}

export function toPublicSession(session: SessionPayload | null): PublicSession {
  return {
    authenticated: session !== null,
    email: session?.email ?? null,
    expiresAt: session ? session.exp * 1000 : null,
    ephemeralSecret: session === null ? false : isEphemeralSecret(),
  };
}
