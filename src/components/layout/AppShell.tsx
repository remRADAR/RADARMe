import { useCallback, useEffect, useState, type ReactNode } from "react";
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
import { RadarSitePreloader } from "@/components/loading/RadarSitePreloader";
import { StudioFloorplanMap } from "@/components/hallway/StudioFloorplanMap";
import { WingPassage3D } from "@/components/hallway/WingPassage3D";
import { StudioFrameProvider } from "@/components/layout/StudioFrameProvider";
import { useStudioFrame } from "@/components/layout/StudioFrameContext";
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
  const [wingEntering, setWingEntering] = useState(false);

  const isHallwayHome = pathname === "/";
  const isFullBleedRoute =
    isHallwayHome ||
    pathname === "/remradar" ||
    pathname === "/radarmusic" ||
    pathname === "/media" ||
    pathname === "/market";
  const isDaylight = theme === "light";

  useEffect(() => {
    const unsub = studioAudio.subscribe(setAudioSnap);
    studioAudio.initAutoPlay();
    return unsub;
  }, []);

  useEffect(() => {
    studioAudio.setLocation(isHallwayHome && !activeWing && !mapOpen);
  }, [isHallwayHome, activeWing, mapOpen]);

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
        setWingEntering(true);
        setActiveWing(doorway);
        window.setTimeout(() => setWingEntering(false), 560);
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
      className="app-shell studio-global-shell h-dvh w-full overflow-hidden bg-transparent text-foreground"
      data-theme-mode={mode}
      data-studio-lighting={isDaylight ? "day" : "night"}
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
          <div className="studio-hallway-audio-pill" data-testid="studio-audio-control">
            <button
              type="button"
              onClick={() => studioAudio.toggleMute()}
              aria-label={
                audioSnap.muted || !audioSnap.playing
                  ? `Play Top10RADAR hallway soundtrack`
                  : `Mute Top10RADAR hallway soundtrack`
              }
              className="studio-hallway-audio-btn"
              data-testid="studio-audio-mute"
            >
              {audioSnap.muted || !audioSnap.playing ? (
                <VolumeX size={14} aria-hidden />
              ) : (
                <Volume2 size={14} aria-hidden />
              )}
              <span className="studio-hallway-audio-title">
                {audioSnap.muted || !audioSnap.playing
                  ? "Sound Off"
                  : audioSnap.source === "top10radar"
                    ? audioSnap.ducked
                      ? "Top10RADAR · Soft"
                      : "Top10RADAR · YouTube"
                    : audioSnap.ducked
                      ? `${audioSnap.track.title} · Soft`
                      : `${audioSnap.track.title} · Fallback`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => studioAudio.nextTrack(1)}
              aria-label="Next studio playlist track"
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

      <RadarSitePreloader
        visible={wingEntering}
        label="Opening the passage…"
        detail={activeWing ? `Entering ${activeWing.title}` : undefined}
        minVisibleMs={420}
      />

      {/* Twin-Door Branch Passageway — enclosed GL corridor with two doors */}
      {activeWing && !mapOpen && (
        <WingPassage3D
          wing={activeWing}
          onEnterRoute={handleEnterRouteFromWing}
          onClose={() => setActiveWing(null)}
        />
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
    </div>
  );
}
