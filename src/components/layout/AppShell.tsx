import { useCallback, useEffect, useRef, useState, lazy, Suspense, type ReactNode } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Compass,
  LayoutGrid,
  Map as MapIcon,
  MonitorSmartphone,
  Moon,
  Search,
  Settings,
  SkipForward,
  Sun,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { MochiCompanion } from "@/components/mochi/MochiCompanion";
import { RadarPreloader } from "@/components/preloader/RadarPreloader";
import { StudioFloorplanMap } from "@/components/hallway/StudioFloorplanMap";
/*
 * The twin-door passageway is three.js, and it only exists while a wing is
 * open. Importing it statically put the whole of three.js in the entry chunk
 * (1.1 MB) for every visitor, including the ones who never open a wing.
 */
const WingPassage3D = lazy(() =>
  import("@/components/hallway/WingPassage3D").then((m) => ({ default: m.WingPassage3D })),
);
import { StudioFrameProvider, useStudioFrame } from "@/components/layout/StudioFrameContext";
import { type StudioDoorway } from "@/config/hallwayRegistry";
import { studioAudio, type StudioAudioSnapshot } from "@/lib/studioAudio";
import { useTheme, type ThemeMode } from "@/lib/theme";

/**
 * Unified Global Studio Frame wrapping every route in the project.
 * Old footer nav bars and legacy top/side headers are removed project-wide so
 * all opened rooms and twin-door wings share the exact Studio Hallway viewport,
 * empty top-left, top-right expandable controls, bottom-left floating STAY AKTIV
 * logo, and bottom-right HALLWAY | MAP switch.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <StudioFrameProvider>
      <StudioAppFrame>{children}</StudioAppFrame>
    </StudioFrameProvider>
  );
}

function StudioAppFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { theme, mode, setMode } = useTheme();
  const {
    menuOpen,
    setMenuOpen,
    mapOpen,
    setMapOpen,
    activeWing,
    setActiveWing,
    currentAngle,
    requestWalkToDoorway,
  } = useStudioFrame();

  const [audioSnap, setAudioSnap] = useState<StudioAudioSnapshot>(() => studioAudio.getSnapshot());
  const ytHostRef = useRef<HTMLDivElement>(null);
  const [roomVeil, setRoomVeil] = useState<string | null>(null);
  const previousPath = useRef(pathname);

  const isHallwayHome = pathname === "/";
  /*
   * Full-bleed routes own the viewport.
   *
   * A room is a place, not a page in a scroll container: the RoomShell supplies
   * its own sheet and its own scroll viewport, and it must be able to sit
   * *under* the frame's fixed controls at a known offset. Wrapping a room in
   * `studio-room-scroll` would nest two scroll containers and put the HUD band
   * back on top of the room's content.
   */
  const FULL_BLEED_ROUTES = [
    "/",
    "/radarmusic",
    "/media",
    "/market",
    "/reader",
    "/hub",
    "/motherland",
    "/distribution",
  ];
  /*
   * Trailing-slash safe. `/motherland/` and `/motherland` are the same room,
   * and a room that fell out of this list would be wrapped in the page scroll
   * container — which nests a second scroll viewport inside the room's own and
   * puts the HUD band back on top of its content.
   */
  const normalisedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const isFullBleedRoute = FULL_BLEED_ROUTES.includes(normalisedPath);
  const isDaylight = theme === "light";

  useEffect(() => {
    const unsub = studioAudio.subscribe(setAudioSnap);
    studioAudio.initAutoPlay();
    return unsub;
  }, []);

  /* Mount the hallway playlist player once, hidden behind the frame. */
  useEffect(() => {
    if (ytHostRef.current) studioAudio.mountYouTube(ytHostRef.current);
  }, []);

  useEffect(() => {
    studioAudio.setLocation(isHallwayHome && !activeWing && !mapOpen);
  }, [isHallwayHome, activeWing, mapOpen]);

  /*
   * Room arrival veil.
   *
   * The hallway already covers the door swing with its own threshold
   * preloader. This is the other half: when a room route mounts, the room
   * paints underneath a short veil and then reveals — so the swap is never a
   * hard cut, and the corridor is never glimpsed between the two.
   */
  useEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    if (from === pathname) return;
    const enteringRoom = from === "/" && pathname !== "/";
    if (!enteringRoom) return;
    setRoomVeil(pathname);
    const timer = window.setTimeout(() => setRoomVeil(null), 520);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const cycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(mode) + 1) % order.length];
    setMode(next);
  }, [mode, setMode]);

  const modeBadge =
    mode === "system" ? (isDaylight ? "Auto · Day" : "Auto · Night") : isDaylight ? "Day" : "Night";

  const handleWalkToDoorway = useCallback(
    (doorway: StudioDoorway) => {
      requestWalkToDoorway(doorway.id);
      if (pathname !== "/") {
        void router.navigate({ to: "/" });
      }
    },
    [pathname, requestWalkToDoorway, router],
  );

  const handleEnterDoorway = useCallback(
    (doorway: StudioDoorway) => {
      setMapOpen(false);
      setMenuOpen(false);
      if (doorway.entryKind === "wing") {
        setActiveWing(doorway);
        return;
      }
      setActiveWing(null);
      if (doorway.route) {
        void router.navigate({ to: doorway.route });
      }
    },
    [router, setActiveWing, setMapOpen, setMenuOpen],
  );

  const handleEnterRouteFromWing = useCallback(
    (route: string) => {
      setActiveWing(null);
      setMapOpen(false);
      setMenuOpen(false);
      void router.navigate({ to: route });
    },
    [router, setActiveWing, setMapOpen, setMenuOpen],
  );

  const handleSwitchToHallway = useCallback(() => {
    setMapOpen(false);
    setActiveWing(null);
    if (pathname !== "/") {
      void router.navigate({ to: "/" });
    }
  }, [pathname, router, setActiveWing, setMapOpen]);

  return (
    <div
      className="app-shell studio-global-shell h-dvh w-screen overflow-hidden bg-transparent text-foreground"
      data-theme-mode={mode}
      data-studio-lighting={isDaylight ? "day" : "night"}
      data-route={isHallwayHome ? "hallway" : "room"}
    >
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[60] rounded-md bg-foreground px-4 py-2 text-sm font-semibold text-background focus:not-sr-only"
      >
        Skip to content
      </a>

      {/* Room / Page Content */}
      <main
        id="main-content"
        className={isFullBleedRoute ? "h-full w-full" : "studio-room-viewport"}
      >
        {isFullBleedRoute ? (
          children
        ) : (
          <div className="studio-room-scroll">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </div>
        )}
      </main>

      {/* Global Unified Spatial HUD (Zero Top-Left Header, No Footer Nav Bar) */}
      <div className="studio-hallway-hud studio-global-hud">
        {/*
          Mochi — the app's AI presence, top-left of the frame overlay.
          Replaces the RADARMatrix call-matrix integration.
        */}
        <div className="studio-hallway-mochi-slot">
          <MochiCompanion />
        </div>

        {/* Top-Right Expandable Studio Menu + Hallway Audio Control */}
        <header className="studio-hallway-topbar" aria-label="Studio Controls">
          {/*
            Hallway music control. The track title is deliberately NOT shown
            here — the hallway is the soundtrack, not a media player. Only the
            mute affordance and the skip control remain.
          */}
          <div className="studio-hallway-audio-pill" data-testid="studio-audio-control">
            <button
              type="button"
              onClick={() => studioAudio.toggleMute()}
              aria-label={
                audioSnap.muted || !audioSnap.playing
                  ? "Unmute hallway music"
                  : "Mute hallway music"
              }
              aria-pressed={audioSnap.muted || !audioSnap.playing}
              className="studio-hallway-audio-btn"
              data-testid="studio-audio-mute"
            >
              {audioSnap.muted || !audioSnap.playing ? (
                <VolumeX size={14} aria-hidden />
              ) : (
                <Volume2 size={14} aria-hidden />
              )}
            </button>
            <button
              type="button"
              onClick={() => studioAudio.nextTrack(1)}
              aria-label="Next hallway track"
              className="studio-hallway-audio-next"
              data-testid="studio-audio-next"
            >
              <SkipForward size={13} aria-hidden />
            </button>
          </div>

          <div className="studio-hallway-menu-wrap">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="studio-expand-menu"
              aria-label={menuOpen ? "Collapse studio menu" : "Expand studio menu"}
              className={`studio-hallway-icon-btn ${menuOpen ? "is-active" : ""}`}
              data-testid="studio-menu-toggle"
            >
              {menuOpen ? <X size={16} aria-hidden /> : <LayoutGrid size={16} aria-hidden />}
              <span>{menuOpen ? "Close" : "Menu"}</span>
            </button>

            {menuOpen && (
              <nav
                id="studio-expand-menu"
                aria-label="Expanded studio menu"
                className="studio-hallway-menu-tray"
              >
                <button
                  type="button"
                  onClick={cycleThemeMode}
                  aria-label={`Studio lighting: ${modeBadge}. Click to switch between Auto device sync, Day, and Night.`}
                  className="studio-hallway-icon-btn"
                  data-testid="theme-cycle-button"
                >
                  {mode === "system" ? (
                    <MonitorSmartphone size={15} aria-hidden />
                  ) : isDaylight ? (
                    <Sun size={15} aria-hidden />
                  ) : (
                    <Moon size={15} aria-hidden />
                  )}
                  <span>{modeBadge}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMapOpen(true);
                    setMenuOpen(false);
                  }}
                  aria-label="Open Studio Floorplan Map"
                  className="studio-hallway-icon-btn"
                >
                  <Compass size={15} aria-hidden />
                  <span className="studio-hallway-icon-label">Floorplan</span>
                </button>

                <Link
                  to="/search"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Search studio"
                  className="studio-hallway-icon-btn"
                >
                  <Search size={15} aria-hidden />
                  <span className="studio-hallway-icon-label">Search</span>
                </Link>

                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Artist profile"
                  className="studio-hallway-icon-btn"
                >
                  <UserRound size={15} aria-hidden />
                  <span className="studio-hallway-icon-label">Profile</span>
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Studio settings"
                  className="studio-hallway-icon-btn"
                >
                  <Settings size={15} aria-hidden />
                  <span className="studio-hallway-icon-label">Settings</span>
                </Link>
              </nav>
            )}
          </div>
        </header>

        {/* Global Bottom-Left Floating STAY AKTIV Emblem & Bottom-Right HALLWAY | MAP Switch */}
        <div className="studio-hallway-bottom">
          <Link
            to="/"
            onClick={() => {
              setMapOpen(false);
              setActiveWing(null);
            }}
            aria-label="STAY AKTIV Studio Hallway Home"
            className="studio-hallway-floating-logo pointer-events-auto"
            data-testid="studio-floating-logo"
          >
            <picture className="studio-hallway-mark">
              <source srcSet="/media/brand/stay-aktiv-mark.webp" type="image/webp" />
              <img
                src="/media/brand/app-icon-512.png"
                alt="STAY AKTIV"
                width={384}
                height={384}
                decoding="sync"
                loading="eager"
                fetchPriority="high"
                draggable={false}
              />
            </picture>
          </Link>

          <div className="studio-hallway-mode-switch" role="tablist" aria-label="Studio view mode">
            <button
              type="button"
              role="tab"
              aria-selected={isHallwayHome && !mapOpen && !activeWing}
              onClick={handleSwitchToHallway}
              className={`studio-hallway-mode-btn ${isHallwayHome && !mapOpen && !activeWing ? "is-active" : ""}`}
              data-testid="hallway-home-tab"
            >
              Hallway
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mapOpen}
              onClick={() => {
                setActiveWing(null);
                setMapOpen(true);
              }}
              className={`studio-hallway-mode-btn ${mapOpen ? "is-active" : ""}`}
              data-testid="hallway-map-tab"
            >
              <MapIcon size={13} aria-hidden />
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Twin-Door Branch Passageway — enclosed GL corridor with two doors */}
      {activeWing && !mapOpen && (
        <Suspense fallback={null}>
          <WingPassage3D
            wing={activeWing}
            onEnterRoute={handleEnterRouteFromWing}
            onClose={() => setActiveWing(null)}
          />
        </Suspense>
      )}

      {/* Architectural Studio Floorplan Map */}
      {mapOpen && (
        <StudioFloorplanMap
          currentAngle={currentAngle}
          isDaylight={isDaylight}
          onWalkToDoorway={handleWalkToDoorway}
          onEnterRoom={handleEnterDoorway}
          onClose={() => setMapOpen(false)}
        />
      )}

      {/*
        Hallway playlist player.
        The YouTube IFrame API needs a real element in the document; it is
        parked off-screen at 1px so it never paints, never takes a tap, and
        never shows YouTube chrome. The audio is the point.
      */}
      <div
        ref={ytHostRef}
        aria-hidden="true"
        data-testid="hallway-music-host"
        className="studio-hallway-music-host"
      />

      {/* Room arrival veil — the second half of the door threshold. */}
      {roomVeil && (
        <RadarPreloader variant="room" holdMs={180} onComplete={() => setRoomVeil(null)} />
      )}
    </div>
  );
}
