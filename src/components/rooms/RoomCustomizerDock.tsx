import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Briefcase,
  Check,
  Coins,
  Compass,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { AnnouncementRibbon } from "@/components/home/AnnouncementRibbon";
import { ArticleHeroBanner } from "@/components/magazine/ArticleHeroBanner";
import { MusicFirstStage } from "@/components/music/MusicFirstStage";
import { ArtistSpotlightCard } from "@/components/network/ArtistSpotlightCard";
import { PlaylistCard } from "@/components/playlists/PlaylistCard";
import {
  ROOM_DEFAULT_LOADOUTS,
  ROOM_ELEMENT_CATALOG,
  getPresetLoadout,
  loadRoomLoadout,
  moveRoomElement,
  saveRoomLoadout,
  toggleRoomElement,
  type CustomizableRoomKey,
  type RoomElementId,
  type RoomPresetId,
} from "@/lib/roomBuilder";
import { SEED_ORDERS, SEED_REFERRALS, SEED_TRANSACTIONS } from "@/services/mocks/seed";

interface RoomCustomizerDockProps {
  roomKey: CustomizableRoomKey;
  roomLabel?: string;
}

const TICKER_LOGOS = [
  "/media/framer-home/ticker-logo-01.png",
  "/media/framer-home/ticker-logo-02.png",
  "/media/framer-home/ticker-logo-03.png",
  "/media/framer-home/ticker-logo-04.png",
  "/media/framer-home/ticker-logo-05.png",
  "/media/framer-home/ticker-logo-06.png",
  "/media/framer-home/ticker-logo-07.png",
  "/media/framer-home/ticker-logo-08.png",
];

/**
 * Interactive "Populate Your Room" Workspace.
 * Every doorway opens a room where visitors can toggle, reorder, and compose
 * elements from the classic RADAR & ecosystem design library.
 */
export function RoomCustomizerDock({ roomKey, roomLabel }: RoomCustomizerDockProps) {
  const [elements, setElements] = useState<RoomElementId[]>(() => [
    ...ROOM_DEFAULT_LOADOUTS[roomKey],
  ]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setElements(loadRoomLoadout(roomKey));
  }, [roomKey]);

  const commit = (next: RoomElementId[]) => {
    setElements(next);
    saveRoomLoadout(roomKey, next);
  };

  const applyPreset = (preset: RoomPresetId) => {
    commit(getPresetLoadout(roomKey, preset));
  };

  return (
    <section
      className="space-y-5"
      aria-label="Room element workspace"
      data-testid="room-customizer-dock"
    >
      {/* Sleek Studio Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color:var(--border)] bg-surface/90 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-surface-2 text-gold">
            <SlidersHorizontal size={15} aria-hidden />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {roomLabel ? `${roomLabel} · Room Studio` : "Room Studio"}
            </p>
            <p className="text-xs font-medium">
              {elements.length} {elements.length === 1 ? "element" : "elements"} placed inside this
              room
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="hidden items-center gap-1.5 sm:flex"
            role="group"
            aria-label="Room presets"
          >
            <button
              type="button"
              onClick={() => applyPreset("default")}
              className="rounded-full border border-[color:var(--border)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Room Default
            </button>
            <button
              type="button"
              onClick={() => applyPreset("media")}
              className="rounded-full border border-[color:var(--border)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Media Lounge
            </button>
            <button
              type="button"
              onClick={() => applyPreset("creator")}
              className="rounded-full border border-[color:var(--border)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Creator Desk
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            data-testid="room-customizer-toggle"
            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] transition-colors ${
              drawerOpen
                ? "border-foreground bg-foreground text-background"
                : "border-[color:var(--border)] bg-surface-2 text-foreground hover:border-foreground"
            }`}
          >
            <Sparkles size={13} aria-hidden />
            <span>{drawerOpen ? "Done Curating" : "Select Room Elements"}</span>
          </button>
        </div>
      </div>

      {/* Interactive Element Picker Palette */}
      {drawerOpen && (
        <div
          className="space-y-4 rounded-3xl border border-[color:var(--border)] bg-surface p-4 sm:p-5"
          data-testid="room-customizer-palette"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--hairline)] pb-3">
            <div>
              <h2 className="font-display text-base font-semibold">
                Populate this room with RADAR elements
              </h2>
              <p className="text-xs text-muted-foreground">
                Pick modules from the classic design & studio suite. Changes save automatically per
                room.
              </p>
            </div>
            <button
              type="button"
              onClick={() => commit([...ROOM_DEFAULT_LOADOUTS[roomKey]])}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[color:var(--border)] px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              <RotateCcw size={12} aria-hidden />
              <span>Reset Room</span>
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {ROOM_ELEMENT_CATALOG.map((item) => {
              const active = elements.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => commit(toggleRoomElement(elements, item.id))}
                  data-testid={`room-element-option-${item.id}`}
                  aria-pressed={active}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? "border-foreground/50 bg-surface-2 text-foreground"
                      : "border-[color:var(--hairline)] bg-background/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-gold">
                      {item.category}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold leading-tight text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                  <span
                    className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-[color:var(--border)] text-muted-foreground"
                    }`}
                  >
                    {active ? <Check size={13} aria-hidden /> : <Plus size={13} aria-hidden />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Rendered Curated Room Elements */}
      {elements.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[color:var(--border)] p-8 text-center">
          <p className="font-display text-lg font-semibold">This room is cleared.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Open &ldquo;Select Room Elements&rdquo; above to place music players, editorial stories,
            or creator tools inside.
          </p>
        </div>
      ) : (
        <div className="space-y-6" data-testid="room-active-elements">
          {elements.map((elementId, idx) => {
            const meta = ROOM_ELEMENT_CATALOG.find((e) => e.id === elementId);
            return (
              <div key={elementId} className="space-y-2" data-testid={`room-block-${elementId}`}>
                {drawerOpen && meta && (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {String(idx + 1).padStart(2, "0")} · {meta.title}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => commit(moveRoomElement(elements, elementId, -1))}
                        aria-label={`Move ${meta.title} up`}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-[color:var(--border)] text-muted-foreground hover:text-foreground disabled:opacity-35"
                      >
                        <ArrowUp size={12} aria-hidden />
                      </button>
                      <button
                        type="button"
                        disabled={idx === elements.length - 1}
                        onClick={() => commit(moveRoomElement(elements, elementId, 1))}
                        aria-label={`Move ${meta.title} down`}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-[color:var(--border)] text-muted-foreground hover:text-foreground disabled:opacity-35"
                      >
                        <ArrowDown size={12} aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => commit(toggleRoomElement(elements, elementId))}
                        aria-label={`Remove ${meta.title} from room`}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-[color:var(--border)] text-muted-foreground hover:border-destructive hover:text-destructive"
                      >
                        <Trash2 size={12} aria-hidden />
                      </button>
                    </div>
                  </div>
                )}
                <RoomElementRenderer id={elementId} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function RoomElementRenderer({ id }: { id: RoomElementId }) {
  switch (id) {
    case "signal-stage":
      return <MusicFirstStage />;
    case "announcements":
      return <AnnouncementRibbon />;
    case "playlists":
      return (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Official Playlists Vault</h3>
            <Link
              to="/network/playlists"
              className="inline-flex items-center gap-1 text-xs text-gold hover:underline"
            >
              All playlists <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <PlaylistCard name="Afro RADAR" tracks={42} curator="REM Editorial" />
            <PlaylistCard name="Lagos Night Shift" tracks={28} curator="Amara Okafor" />
            <PlaylistCard name="MOTHERLand Voices" tracks={35} curator="Yuki Tanabe" />
          </div>
        </section>
      );
    case "spotlight":
      return (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Artist Spotlight Wall</h3>
            <Link
              to="/network/spotlight"
              className="inline-flex items-center gap-1 text-xs text-gold hover:underline"
            >
              View roster <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <ArtistSpotlightCard name="TELMAN" city="Lagos" followers="48.2K" />
            <ArtistSpotlightCard name="Amaarae" city="Accra · London" followers="1.4M" />
            <ArtistSpotlightCard name="Yuki Tanabe" city="Tokyo" followers="72.9K" />
          </div>
        </section>
      );
    case "magazine":
      return (
        <Link to="/network/magazine" className="block">
          <ArticleHeroBanner
            eyebrow="RADAR Magazine · Issue 12"
            title="The artists rewriting the sound of the diaspora"
            byline="By Amara Okafor · 14 min feature"
          />
        </Link>
      );
    case "radar-tv":
      return (
        <section className="overflow-hidden rounded-3xl border border-[color:var(--border)] bg-surface">
          <div className="grid sm:grid-cols-[1.2fr_.8fr]">
            <div className="relative aspect-video sm:aspect-auto">
              <img
                src="/media/framer-home/shutter-hero.webp"
                alt="RADAR TV live studio session"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <Link
                to="/network/tv"
                className="absolute bottom-4 left-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-black"
              >
                <Play size={13} fill="currentColor" aria-hidden /> Watch RADAR TV
              </Link>
            </div>
            <div className="flex flex-col justify-between p-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
                  On The RADAR · Broadcast
                </p>
                <h3 className="mt-1.5 font-display text-xl font-semibold">
                  Studio Sessions &amp; Live Reels
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Unedited one-take performances and behind-the-glass documentary reels recorded
                  inside RADAR Studios.
                </p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <img
                  src="/media/framer-home/shutter-hero-02.webp"
                  alt="Session frame 2"
                  className="h-16 w-full rounded-xl object-cover"
                />
                <img
                  src="/media/framer-home/shutter-hero-03.webp"
                  alt="Session frame 3"
                  className="h-16 w-full rounded-xl object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      );
    case "service-catalogue":
      return (
        <section className="rounded-3xl border border-[color:var(--border)] bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase size={16} className="text-gold" aria-hidden />
              <h3 className="font-display text-base font-semibold">Creator Service Catalogue</h3>
            </div>
            <Link
              to="/hub"
              className="text-xs font-semibold text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Open Hub →
            </Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            {[
              {
                title: "Distribution",
                hint: "150+ DSPs worldwide",
                to: "/hub/distribution" as const,
              },
              {
                title: "Playlist Pitch",
                hint: "Editorial & curators",
                to: "/hub/playlist-pitch" as const,
              },
              { title: "Marketing", hint: "Campaign boost", to: "/hub/marketing" as const },
              {
                title: "Career Planner",
                hint: "Quarterly roadmap",
                to: "/hub/career-planner" as const,
              },
            ].map((srv) => (
              <Link
                key={srv.to}
                to={srv.to}
                className="rounded-2xl border border-[color:var(--hairline)] bg-surface-2 p-3.5 transition-colors hover:border-foreground/30"
              >
                <p className="text-sm font-semibold">{srv.title}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{srv.hint}</p>
              </Link>
            ))}
          </div>
        </section>
      );
    case "orders-wallet": {
      /*
       * SAMPLE DATA — labelled as such.
       *
       * These figures come from `services/mocks/seed`, not from a database:
       * there is no orders table, no wallet ledger and no payment provider in
       * this build. Presenting them as a real balance and a real order count
       * was a truthfulness defect, so the block now says what it is.
       */
      const balance = SEED_TRANSACTIONS.reduce(
        (sum, tx) => (tx.type === "credit" ? sum + tx.amount : sum - tx.amount),
        0,
      );
      return (
        <section className="space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Sample data · no live orders or wallet ledger is connected
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Link
              to="/hub/wallet"
              className="rounded-2xl border border-[color:var(--border)] bg-surface p-4 transition-colors hover:bg-surface-2"
            >
              <div className="flex items-center justify-between text-gold">
                <Wallet size={16} aria-hidden />
                <span className="font-mono text-[10px] uppercase tracking-wider">Wallet</span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold">${balance.toFixed(2)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Sample payout balance</p>
            </Link>
            <Link
              to="/hub/orders"
              className="rounded-2xl border border-[color:var(--border)] bg-surface p-4 transition-colors hover:bg-surface-2"
            >
              <div className="flex items-center justify-between text-gold">
                <Briefcase size={16} aria-hidden />
                <span className="font-mono text-[10px] uppercase tracking-wider">Orders</span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold">
                {SEED_ORDERS.length} Sample
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {SEED_ORDERS[0].service} · {SEED_ORDERS[0].status}
              </p>
            </Link>
            <Link
              to="/hub/referrals"
              className="rounded-2xl border border-[color:var(--border)] bg-surface p-4 transition-colors hover:bg-surface-2"
            >
              <div className="flex items-center justify-between text-gold">
                <Coins size={16} aria-hidden />
                <span className="font-mono text-[10px] uppercase tracking-wider">RADAR Coins</span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold">
                {SEED_REFERRALS.reduce((a, r) => a + r.reward, 0)} Coins
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Sample referral rewards</p>
            </Link>
          </div>
        </section>
      );
    }
    case "motherland-pulse":
      return (
        <section className="rounded-3xl border border-[color:var(--border)] bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass size={16} className="text-emerald-400" aria-hidden />
              <h3 className="font-display text-base font-semibold">MOTHERLand Collective Pulse</h3>
            </div>
            <Link to="/motherland" className="text-xs font-medium text-emerald-400 hover:underline">
              Open MOTHERLand →
            </Link>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl bg-surface-2 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Listening Room
              </p>
              <p className="mt-1 text-sm font-semibold">Songwriter Circle · Thu 19:00</p>
            </div>
            <div className="rounded-2xl bg-surface-2 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Mentorship
              </p>
              <p className="mt-1 text-sm font-semibold">23 Industry Mentors Online</p>
            </div>
            <div className="rounded-2xl bg-surface-2 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Showcase
              </p>
              <p className="mt-1 text-sm font-semibold">Lagos · Accra · London</p>
            </div>
          </div>
        </section>
      );
    case "ticker-marquee":
      return (
        <section className="rounded-2xl border border-[color:var(--border)] bg-surface px-4 py-4">
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            RADARCharts &amp; Ecosystem Partners
          </p>
          <div className="grid grid-cols-4 items-center gap-4 sm:grid-cols-8">
            {TICKER_LOGOS.map((src, idx) => (
              <div
                key={src}
                className="flex h-10 items-center justify-center rounded-xl bg-surface-2/80 p-2"
              >
                <img
                  src={src}
                  alt={`RADAR partner emblem ${idx + 1}`}
                  className="max-h-6 w-auto object-contain opacity-85"
                />
              </div>
            ))}
          </div>
        </section>
      );
    /*
     * Every element id in the catalog is handled above. This default exists so
     * an id added to the catalog without a renderer shows the room's own "not
     * built yet" state instead of silently rendering `undefined` — which is
     * what a missing default did before: nothing appeared at all and the room
     * looked broken with no explanation.
     */
    default: {
      const meta = ROOM_ELEMENT_CATALOG.find((entry) => entry.id === (id as string));
      return (
        <div
          className="rounded-2xl border border-dashed border-[color:var(--border)] p-4"
          role="status"
          data-testid={`room-block-unbuilt-${String(id)}`}
        >
          <p className="text-sm font-semibold">
            {meta ? meta.title : "This element"} is not built yet.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            It is listed in the room catalogue but has no renderer, so it is shown as a placeholder
            rather than silently omitted.
          </p>
        </div>
      );
    }
  }
}
