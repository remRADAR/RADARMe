import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { KeyRound, Lock, Mail } from "lucide-react";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";
import { ROOMS } from "@/config/environment";
import { getServerSession, signInArtist } from "@/lib/session.functions";

/**
 * Room 05 — RADARMusic Distribution Services (RESTRICTED).
 *
 * The server session gate remains the boundary for entering the room. Once an
 * artist is authenticated, the registry-driven GL stage owns the environment;
 * the application workflow remains at the destinations declared in the room
 * registry (for example, /hub/distribution).
 */

const room = ROOMS.distribution;

export const Route = createFileRoute("/distribution")({
  head: () => ({
    meta: [
      { title: `${room.title} — RADARMe` },
      { name: "description", content: room.description },
    ],
  }),
  loader: async () => await getServerSession(),
  component: DistributionRoomEntry,
});

function DistributionRoomEntry() {
  const session = Route.useLoaderData();

  if (!session.authenticated) return <RestrictedGate />;

  return <RegistryRoomStage roomId="distribution" />;
}

/**
 * The restricted-room gate submits the artist's own credentials to the server.
 * The server decides and sets an HttpOnly cookie; this component cannot forge
 * or inspect the authenticated session.
 */
function RestrictedGate() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email.includes("@")) {
      setError("Enter the email address on your artist account.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    try {
      await signInArtist({ data: { email: email.trim(), password } });
      setPassword("");
      await router.invalidate();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-[70svh] place-items-center px-4">
      <div className="glass w-full max-w-md rounded-[2rem] p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-gold hairline">
          <Lock size={22} />
        </span>
        <p className="mt-5 text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
          Room {room.number} · Restricted
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold">{room.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The professional studio is a restricted room. Sign in with your artist account to manage
          releases, DSP delivery and the RADARKit workspace.
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-3 text-left">
          <label
            htmlFor="studio-email"
            className="block text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
          >
            Email
          </label>
          <div className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 hairline">
            <Mail size={14} className="shrink-0 text-muted-foreground" />
            <input
              id="studio-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              className="min-h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
              placeholder="you@artist.com"
            />
          </div>

          <label
            htmlFor="studio-password"
            className="block text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
          >
            Password
          </label>
          <div className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 hairline">
            <KeyRound size={14} className="shrink-0 text-muted-foreground" />
            <input
              id="studio-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
              className="min-h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
              placeholder="••••••••"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-gold px-4 text-sm font-semibold text-gold-foreground transition-transform active:scale-95 disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in to the studio"}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link
            to="/auth/register"
            className="inline-flex min-h-10 items-center rounded-lg bg-surface-2 px-4 text-sm font-medium text-foreground hairline transition-transform active:scale-95"
          >
            Create an artist account
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-surface-2 px-4 text-sm font-medium text-foreground hairline transition-transform active:scale-95"
          >
            Back to the hallway
          </Link>
        </div>

        <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground/70">
          Access is verified on the server against your own account. The studio content is not sent
          to a browser that has not signed in.
        </p>
      </div>
    </div>
  );
}
