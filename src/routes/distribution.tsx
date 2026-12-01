import { createFileRoute, Link } from "@tanstack/react-router";
import { Disc3, Globe2, Lock, Radio, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import { Button } from "@/components/radar";
import { ReleaseCard } from "@/components/music/ReleaseCard";
import {
  ServicePage,
  SectionHeader,
  PricingTier,
  TierGrid,
  type PricingTierData,
} from "@/components/hub";
import { ROOMS } from "@/config/environment";
import { useAuth } from "@/lib/auth";

/**
 * Room 05 — RADARMusic Distribution Services (RESTRICTED)
 * ======================================================
 *
 * The professional studio. Deliberately separate from the public RADARMusic
 * celestial universe at /radarmusic, and separate from the RADARHub
 * submission station at /hub/distribution.
 *
 * The registry (`ROOMS.distribution`) is the source of truth for this room's
 * identity, access tier and destinations — nothing here is hardcoded that the
 * registry already declares.
 *
 * ACCESS: the registry marks this room `restricted`. The gate below is a
 * client-side presentation gate only. It is NOT a security boundary: the
 * session is a localStorage placeholder (see src/lib/auth.tsx) and there is no
 * server-side enforcement yet. Real enforcement must happen server-side before
 * this room carries anything sensitive. This is tracked as an open gap in
 * src/config/environment/routeMap.ts.
 */

const room = ROOMS.distribution;

export const Route = createFileRoute("/distribution")({
  head: () => ({
    meta: [
      { title: `${room.title} — RADARMe` },
      { name: "description", content: room.description },
    ],
  }),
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
  const { session, hydrated } = useAuth();

  // Avoid a flash of the locked state before the session is read from storage.
  if (!hydrated) {
    return (
      <div className="grid min-h-[60svh] place-items-center" aria-busy="true">
        <span className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
          Opening the studio…
        </span>
      </div>
    );
  }

  if (!session) return <RestrictedGate />;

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
 * Presentation only — see the ACCESS note at the top of this file. It states
 * plainly that the room is restricted and routes the visitor to sign in,
 * rather than pretending the content is protected.
 */
function RestrictedGate() {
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
          The professional studio is a restricted room. Sign in to manage releases, DSP delivery and
          the RADARKit workspace.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/auth/login"
            className="inline-flex min-h-10 items-center rounded-lg bg-gold px-4 text-sm font-semibold text-gold-foreground transition-transform active:scale-95"
          >
            Sign in
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-surface-2 px-4 text-sm font-medium text-foreground hairline transition-transform active:scale-95"
          >
            Back to the hallway
          </Link>
        </div>
        <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground/70">
          Access is currently gated in the interface only. Server-side enforcement is not yet in
          place.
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
