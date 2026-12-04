import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  Disc3,
  Globe2,
  KeyRound,
  Lock,
  Mail,
  Radio,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/radar";
import { ReleaseCard } from "@/components/music/ReleaseCard";
import { RoomPage } from "@/components/rooms/RoomPage";
import {
  ServicePage,
  SectionHeader,
  PricingTier,
  TierGrid,
  type PricingTierData,
} from "@/components/hub";
import { ROOMS } from "@/config/environment";
import { getServerSession, signInArtist } from "@/lib/session.functions";
import type { PublicSession } from "@/lib/session.server";

/**
 * Room 05 — RADARMusic Distribution Services (RESTRICTED)
 * ======================================================
 *
 * The professional studio. Deliberately separate from the public RADARMusic
 * celestial universe at /radarmusic, and separate from the RADARHub
 * submission station at /hub/distribution.
 *
 * ACCESS — SERVER-ENFORCED, PER ARTIST
 * ------------------------------------
 * The loader below runs on the server and reads an HttpOnly, HMAC-signed
 * session cookie. The studio markup is only produced when that cookie verifies
 * *and* the account it names still exists in the `users` table.
 *
 * Each artist signs in with their own email and password. The password is
 * verified against that account's own scrypt hash — there is no shared secret,
 * so revoking one artist does not affect another, and two artists who happen to
 * choose the same password still get different hashes.
 *
 * A visitor cannot reach the studio by writing localStorage, by editing the
 * DOM, or by forging a cookie: the signature is checked with a key that never
 * leaves the server, and the account is re-read from the table on every load.
 */

const room = ROOMS.distribution;

export const Route = createFileRoute("/distribution")({
  head: () => ({
    meta: [
      { title: `${room.title} — RADARMe` },
      { name: "description", content: room.description },
    ],
  }),
  // Runs on the server for the initial request and on the client for
  // subsequent navigations. Either way the answer comes from the signed cookie.
  loader: async () => await getServerSession(),
  component: DistributionStudio,
});

const TIERS: PricingTierData[] = [
  {
    name: "Single",
    price: "$9",
    cadence: "release",
    tagline: "One track, unlimited stores.",
    features: [
      "Distribution to 150+ DSPs",
      "Keep 100% royalties",
      "Basic analytics",
      "ISRC included",
    ],
  },
  {
    name: "Album",
    price: "$29",
    cadence: "release",
    tagline: "Up to 15 tracks, priority delivery.",
    features: [
      "Everything in Single",
      "Pre-save campaigns",
      "Editorial pitch tool",
      "Priority DSP delivery",
    ],
    featured: true,
  },
];

const DSPS = [
  "Spotify",
  "Apple Music",
  "Amazon Music",
  "Tidal",
  "YouTube Music",
  "Deezer",
  "Boomplay",
  "Audiomack",
];

function DistributionStudio() {
  const session = Route.useLoaderData();

  if (!session.authenticated) return <RestrictedGate />;

  /*
   * The studio is a room, so it renders through the Room Shell.
   *
   * The shell supplies the room's header-derived actions — the three
   * destinations the registry declares for Room 05, including RADARKit, which
   * is `pending` and therefore renders as a disabled button carrying its
   * integration note rather than a live link. The studio's own body below is
   * unchanged: same ServicePage, same tiers, same DSP grid, same design.
   */
  return (
    <RoomPage roomId="distribution" roomKey="distribution" hideHeader variant="page">
      <StudioBody session={session} />
    </RoomPage>
  );
}

function StudioBody({ session }: { session: PublicSession }) {
  return (
    <ServicePage
      eyebrow={`Room ${room.number} · ${room.signLabel.replace("\n", " · ")}`}
      title="Ship your music everywhere."
      description={room.description}
      icon={<UploadCloud size={22} />}
      actions={
        <>
          <Button variant="gold" size="sm">
            <UploadCloud size={14} /> Start release
          </Button>
          <Button variant="secondary" size="sm">
            View my releases
          </Button>
        </>
      }
    >
      <section className="grid grid-cols-3 gap-2">
        <Stat icon={<Disc3 size={14} />} label="Releases" value="0" />
        <Stat icon={<Radio size={14} />} label="Streams" value="—" />
        <Stat icon={<Globe2 size={14} />} label="Territories" value="200+" />
      </section>

      <section className="flex items-center gap-3 rounded-2xl bg-surface p-3 hairline elev-1">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-gold">
          <Mail size={15} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{session.displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{session.email}</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {session.role}
        </span>
      </section>

      <section className="space-y-3">
        <SectionHeader title="Release workspace" hint="Artwork preview · replace anytime" />
        <ReleaseCard title="Untitled release" artist="Your artist profile" />
      </section>

      <section className="space-y-3">
        <SectionHeader title="Plans" hint="Transparent pricing. Keep 100% of your royalties." />
        <TierGrid>
          {TIERS.map((t) => (
            <PricingTier key={t.name} tier={t} />
          ))}
        </TierGrid>
      </section>

      <section className="space-y-3">
        <SectionHeader title="Delivered to" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DSPS.map((d) => (
            <div key={d} className="flex items-center gap-2 rounded-xl bg-surface p-3 hairline">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-2 text-gold">
                <Disc3 size={12} />
              </span>
              <span className="truncate text-xs font-medium">{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeader title="RADARKit" hint="The professional creative operations workspace." />
        <div className="rounded-2xl bg-surface p-4 hairline elev-1">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-gold">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">RADARKit — in progress</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Media Lab, Playlist Studio, Social Studio, Converter Lab, Research Desk and Asset
                Desk. The handoff is not enabled yet: hosting, auth and entitlement are still being
                established, and only Social Studio is verified.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-surface p-4 hairline elev-1">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-gold">
            <ShieldCheck size={16} />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Rights protection included</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Content ID enrollment, takedown support and split-royalty automation ship with every
              plan.
            </p>
          </div>
        </div>
      </section>
    </ServicePage>
  );
}

/**
 * The restricted-room gate.
 *
 * Submits the artist's own email and password to the server. The server
 * decides; this component only renders the outcome. A wrong password never
 * reveals whether an account exists, and a correct one sets an HttpOnly cookie
 * this component cannot read or forge.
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
      // Re-run the loader so the server re-evaluates the new cookie.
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

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface p-3 text-center hairline elev-1">
      <div className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-surface-2 text-gold">
        {icon}
      </div>
      <div className="mt-2 font-display text-lg font-semibold">{value}</div>
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
    </div>
  );
}
