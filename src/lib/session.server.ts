import "@tanstack/react-start/server-only";

import {
  buildPayload,
  SESSION_TTL_SECONDS,
  signSession,
  verifySession,
  type SessionPayload,
} from "./sessionToken";
import { findUserById, type PublicUser } from "./users.server";

/**
 * Server-only session issuance and verification.
 * ==============================================
 *
 * This module holds the signing secret. The `server-only` marker plus the
 * `*.server.ts` naming convention keep it out of the client bundle — nothing
 * reachable from the browser may import it directly; the only entry point is
 * `session.functions.ts`, through `createServerFn`.
 *
 * A session is a signed claim about *which account* is signed in. It is not a
 * claim about what that account may do: `readSession` re-reads the user row on
 * every call, so deleting an account or changing its role takes effect on the
 * next request rather than at token expiry.
 */

export const SESSION_COOKIE = "radarme_session";
export { SESSION_TTL_SECONDS };

/** What the browser is allowed to learn about its own session. */
export type PublicSession = {
  authenticated: boolean;
  email: string | null;
  displayName: string | null;
  role: "artist" | "admin" | null;
  /** Milliseconds since epoch, or null when signed out. */
  expiresAt: number | null;
  /** True when no stable secret is configured (documented gap, see below). */
  ephemeralSecret: boolean;
  /**
   * The artist's own profile, read from the `users` row on every call.
   *
   * This is what replaced the localStorage profile: the onboarding steps write
   * to the table, and every page reads it back from the server, so two devices
   * see the same profile and a cleared browser does not lose it.
   */
  profile: {
    displayName: string;
    username: string | null;
    artistRole: string;
    city: string;
    genres: string[];
  } | null;
  emailVerified: boolean;
  onboardedAt: number | null;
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
 *
 * The secret is read from `process.env` and, on Cloudflare Workers, from the
 * request environment Nitro exposes (a `wrangler secret put` value), so the
 * same code works on both runtimes.
 */
function configuredSecret(): string | undefined {
  const fromProcess =
    typeof process !== "undefined" ? process.env?.RADARME_SESSION_SECRET?.trim() : undefined;
  if (fromProcess) return fromProcess;

  const env = (globalThis as { __env__?: Record<string, unknown> }).__env__;
  const fromBinding = env?.RADARME_SESSION_SECRET;
  if (typeof fromBinding === "string" && fromBinding.trim().length > 0) {
    return fromBinding.trim();
  }

  return undefined;
}

export function sessionSecret(): string {
  if (cachedSecret) return cachedSecret;

  const configured = configuredSecret();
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

/** Mint a session for a real account. */
export async function issueSessionFor(user: PublicUser): Promise<string> {
  const payload = buildPayload(user.email, undefined, user.id, user.displayName, user.role);
  return signSession(payload, sessionSecret());
}

/**
 * Verify a token *and* confirm the account still exists.
 *
 * The signature check alone would keep a deleted account signed in until the
 * token expired. Re-reading the row makes revocation immediate, and it is the
 * only place the role is trusted — the role inside the token is a hint for
 * rendering, never an authorisation decision.
 */
export async function readSession(
  token: string | undefined,
): Promise<{ session: SessionPayload; user: PublicUser } | null> {
  const session = await verifySession(token, sessionSecret());
  if (!session) return null;

  const user = await findUserById(session.sub);
  if (!user) return null;

  return { session, user };
}

export function toPublicSession(
  verified: { session: SessionPayload; user: PublicUser } | null,
): PublicSession {
  if (!verified) {
    return {
      authenticated: false,
      email: null,
      displayName: null,
      role: null,
      expiresAt: null,
      ephemeralSecret: false,
      profile: null,
      emailVerified: false,
      onboardedAt: null,
    };
  }

  return {
    authenticated: true,
    email: verified.user.email,
    displayName: verified.user.displayName,
    role: verified.user.role,
    expiresAt: verified.session.exp * 1000,
    ephemeralSecret: isEphemeralSecret(),
    profile: {
      displayName: verified.user.displayName,
      username: verified.user.username,
      artistRole: verified.user.artistRole,
      city: verified.user.city,
      genres: verified.user.genres,
    },
    emailVerified: verified.user.emailVerified,
    onboardedAt: verified.user.onboardedAt,
  };
}
