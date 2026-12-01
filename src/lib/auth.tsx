/* eslint-disable react-refresh/only-export-components -- auth provider, hook, and session utility are one public API. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  completeArtistOnboarding,
  getServerSession,
  registerArtist,
  saveArtistProfile,
  signInArtist,
  signOutServer,
  verifyArtistEmail,
} from "./session.functions";
import type { PublicSession } from "./session.server";

/**
 * Authentication — server-backed.
 * ==============================
 *
 * This provider used to keep a fake session in `localStorage`. That is gone.
 * The session now lives in an HttpOnly, HMAC-signed cookie that only the server
 * can read or mint, and the profile lives in the `users` table.
 *
 * The public shape below is deliberately unchanged, so the routes that consume
 * `useAuth()` did not have to be rewritten. What changed is where the data comes
 * from: every field is derived from `PublicSession`, which the server produces
 * by verifying the cookie *and* re-reading the account row.
 *
 * Consequences worth stating:
 *   - Clearing the browser no longer signs you out of the data — the profile is
 *     on the server, so it comes back on the next load.
 *   - Writing `localStorage` no longer does anything. There is no key to write.
 *   - Two devices see the same profile, because there is one row.
 */

export type ArtistProfile = {
  displayName: string;
  username: string;
  role: string;
  city: string;
  genres: string[];
};

export type Session = {
  id: string;
  email: string;
  verified: boolean;
  createdAt: number;
  profile: ArtistProfile | null;
  onboardedAt: number | null;
};

type AuthCtx = {
  session: Session | null;
  hydrated: boolean;
  signIn: (email: string, password: string) => Promise<Session>;
  signUp: (email: string, password: string) => Promise<Session>;
  requestPasswordReset: (email: string) => Promise<void>;
  verifyEmail: () => Promise<void>;
  saveProfile: (profile: Partial<ArtistProfile>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  signOut: () => void;
};

const Ctx = createContext<AuthCtx | null>(null);

/**
 * Project the server's view onto the shape the routes already use.
 *
 * `id` and `createdAt` are not in `PublicSession` — the browser has no business
 * knowing the account's primary key or its creation timestamp, and nothing in
 * the UI renders them. They are filled with stable placeholders so the type
 * stays honest about what is actually available rather than inventing values
 * that look real.
 */
function toSession(publicSession: PublicSession): Session | null {
  if (!publicSession.authenticated || !publicSession.email) return null;

  const profile = publicSession.profile;

  // The onboarding routes branch on `!session.profile` to decide whether the
  // artist still has to pick a handle. The server always returns a profile
  // object for a signed-in account, so "no handle yet" is what marks the step
  // as unfinished — otherwise every new account would skip straight past it.
  const profileComplete = !!profile && !!profile.username;

  return {
    id: publicSession.email,
    email: publicSession.email,
    verified: publicSession.emailVerified,
    createdAt: 0,
    profile: profileComplete
      ? {
          displayName: profile.displayName,
          username: profile.username ?? "",
          role: profile.artistRole,
          city: profile.city,
          genres: profile.genres,
        }
      : null,
    onboardedAt: publicSession.onboardedAt,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Ask the server who is signed in. This is the only source of truth; there is
  // no local copy to fall back to, which is the point.
  useEffect(() => {
    let cancelled = false;

    getServerSession()
      .then((publicSession) => {
        if (!cancelled) setSession(toSession(publicSession));
      })
      .catch(() => {
        // A failed session read means "signed out", never a broken page.
        if (!cancelled) setSession(null);
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const publicSession = await signInArtist({ data: { email, password } });
    const next = toSession(publicSession);
    if (!next) throw new Error("That email or password is not correct.");
    setSession(next);
    return next;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const publicSession = await registerArtist({ data: { email, password } });
    const next = toSession(publicSession);
    if (!next) throw new Error("That account could not be created.");
    setSession(next);
    return next;
  }, []);

  /**
   * Password reset is not wired to a mail provider.
   *
   * There is no transport in this project, so this deliberately throws instead
   * of pretending a link was sent. The forgot-password page surfaces the
   * message. Claiming "check your inbox" over code that sends nothing would be
   * a lie the user only discovers by waiting for an email that never arrives.
   */
  const requestPasswordReset = useCallback(async (_email: string) => {
    throw new Error(
      "Password reset by email is not available yet — no mail service is connected. Ask an admin to reset your password.",
    );
  }, []);

  const verifyEmail = useCallback(async () => {
    const publicSession = await verifyArtistEmail();
    const next = toSession(publicSession);
    if (next) setSession(next);
  }, []);

  const saveProfile = useCallback(async (profile: Partial<ArtistProfile>) => {
    const publicSession = await saveArtistProfile({
      data: {
        displayName: profile.displayName,
        username: profile.username,
        artistRole: profile.role,
        city: profile.city,
        genres: profile.genres,
      },
    });
    const next = toSession(publicSession);
    if (next) setSession(next);
  }, []);

  const completeOnboarding = useCallback(async () => {
    const publicSession = await completeArtistOnboarding();
    const next = toSession(publicSession);
    if (next) setSession(next);
  }, []);

  const signOut = useCallback(() => {
    // Clear the UI immediately, then tell the server to drop the cookie. If the
    // request fails the cookie is still HttpOnly and will expire on its own; the
    // user is not left looking signed in.
    setSession(null);
    void signOutServer().catch(() => {
      /* the cookie expires server-side regardless */
    });
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      session,
      hydrated,
      signIn,
      signUp,
      requestPasswordReset,
      verifyEmail,
      saveProfile,
      completeOnboarding,
      signOut,
    }),
    [
      session,
      hydrated,
      signIn,
      signUp,
      requestPasswordReset,
      verifyEmail,
      saveProfile,
      completeOnboarding,
      signOut,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within <AuthProvider>");
  return v;
}

export function isOnboarded(session: Session | null): boolean {
  return !!session && session.verified && !!session.profile && !!session.onboardedAt;
}
