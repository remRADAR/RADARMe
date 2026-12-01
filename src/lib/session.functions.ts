import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import {
  checkStudioPassword,
  hasStudioAccessPassword,
  issueSessionFor,
  readSession,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  toPublicSession,
  type PublicSession,
} from "./session.server";

/**
 * Server-side session functions.
 * ==============================
 *
 * Every call runs on the server. The browser never sees the signing key and
 * never sees the raw token — only the derived `PublicSession`.
 *
 * `createServerFn` is the only route into `session.server.ts`, which is what
 * keeps the secret out of the client bundle.
 */

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  /** Secure everywhere except a plain-HTTP local dev server. */
  secure: process.env.NODE_ENV === "production",
};

export const getServerSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicSession> => {
    const token = getCookie(SESSION_COOKIE);
    const session = await readSession(token);
    return toPublicSession(session);
  },
);

/**
 * Unlock the restricted studio.
 *
 * This is the real gate. The password is checked against a SHA-256 digest held
 * in the server environment (`RADARME_STUDIO_ACCESS_SHA256`) using a
 * constant-time comparison, and only a correct answer mints a signed,
 * HttpOnly session cookie. The browser cannot produce that cookie itself.
 *
 * When no digest is configured the function refuses everyone — an
 * unconfigured deployment must not silently become public.
 */
export const unlockStudio = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (typeof data !== "object" || data === null) throw new Error("Missing access password");
    const { password } = data as { password?: unknown };
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Enter the studio access password.");
    }
    if (password.length > 512) throw new Error("Access password is too long.");
    return { password };
  })
  .handler(async ({ data }): Promise<PublicSession> => {
    if (!hasStudioAccessPassword()) {
      throw new Error(
        "The studio is not open yet: no access password is configured on this server.",
      );
    }

    const ok = await checkStudioPassword(data.password);
    if (!ok) {
      // Deliberately vague: do not confirm whether a password exists or how
      // close a guess was.
      throw new Error("That access password is not correct.");
    }

    const token = await issueSessionFor("studio@radarme.local");
    setCookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_SECONDS });

    const session = await readSession(token);
    return toPublicSession(session);
  });

export const signOutServer = createServerFn({ method: "POST" }).handler(async (): Promise<void> => {
  deleteCookie(SESSION_COOKIE, { path: "/" });
});
