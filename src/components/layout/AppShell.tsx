import { useCallback, type ReactNode } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Compass,
  LayoutGrid,
  Map as MapIcon,
  MonitorSmartphone,
  Moon,
  PhoneCall,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { MatrixCompanionHUD } from "@/components/hallway/MatrixCompanionHUD";
import { StudioFloorplanMap } from "@/components/hallway/StudioFloorplanMap";
import { TwinDoorHallway } from "@/components/hallway/TwinDoorHallway";
import { StudioFrameProvider, useStudioFrame } from "@/components/layout/StudioFrameContext";
import { type StudioDoorway } from "@/config/hallwayRegistry";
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
    matrixActive,
    setMatrixActive,
    activeWing,
    setActiveWing,
    matrixScreenPos,
    currentAngle,
    requestWalkToDoorway,
  } = useStudioFrame();

  const isHallwayHome = pathname === "/";
  const isDaylight = theme === "light";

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
    >
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[60] rounded-md bg-foreground px-4 py-2 text-sm font-semibold text-background focus:not-sr-only"
      >
        Skip to content
      </a>

      {/* Room / Page Content */}
      <main id="main-content" className={isHallwayHome ? "h-full w-full" : "studio-room-viewport"}>
        {isHallwayHome ? (
          children
        ) : (
          <div className="studio-room-scroll">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </div>
        )}
      </main>

      {/* Global Unified Spatial HUD (Zero Top-Left Header, No Footer Nav Bar) */}
      <div className="studio-hallway-hud studio-global-hud">
        {/* Top-Right Expandable Studio Menu + Call Matrix */}
        <header className="studio-hallway-topbar" aria-label="Studio Controls">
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

            <button
              type="button"
              onClick={() => setMatrixActive((prev) => !prev)}
              aria-pressed={matrixActive}
              aria-label={
                matrixActive ? "Dismiss Matrix AI Companion" : "Call The Matrix AI Companion"
              }
              className={`studio-hallway-call-btn ${matrixActive ? "is-active" : ""}`}
              data-testid="call-matrix-button"
            >
              <PhoneCall size={15} aria-hidden />
              <span>{matrixActive ? "Matrix Live" : "Call Matrix"}</span>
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
            <Logo size={204} animated />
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

        {/* Spatial Matrix AI Companion Request Console (Active across Hallway & Rooms) */}
        <MatrixCompanionHUD
          visible={matrixActive && !mapOpen && !activeWing}
          anchorPos={matrixScreenPos}
          isRoomMode={!isHallwayHome}
          onDismiss={() => setMatrixActive(false)}
          onWalkToDoorway={handleWalkToDoorway}
          onOpenMap={() => setMapOpen(true)}
          onSwitchLighting={(next) => setMode(next)}
        />
      </div>

      {/* Twin-Door Branch Hallway Overlay (<hallway pointing to 2 doors>) */}
      {activeWing && !mapOpen && (
        <TwinDoorHallway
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
