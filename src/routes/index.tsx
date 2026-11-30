import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  DoorOpen,
  Frame,
  MonitorSmartphone,
  Moon,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AIBot } from "@/components/AIBot/AIBot";
import { Logo } from "@/components/brand/Logo";
import { StudioHallway3D, type StudioHallwayHandle } from "@/components/hallway/StudioHallway3D";
import {
  STUDIO_DOORWAYS,
  STUDIO_WALL_FRAMES,
  STUDIO_WINDOWS,
  type HallwayAnchor,
  type StudioDoorway,
  type StudioWallFramePlaceholder,
} from "@/config/hallwayRegistry";
import { loadHallwayMemory, saveHallwayMemory } from "@/lib/hallwayState";
import { useTheme, type ThemeMode } from "@/lib/theme";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RADARMe — Music Studio Hallway" },
      {
        name: "description",
        content:
          "First-person 3D curved music studio hallway with open draped windows, daylight device sync, and interactive studio doorways.",
      },
    ],
  }),
  component: StudioHallwayPage,
});

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

function StudioHallwayPage() {
  const navigate = useNavigate();
  const { theme, mode, setMode } = useTheme();
  const reducedMotion = usePrefersReducedMotion();

  const hallwayRef = useRef<StudioHallwayHandle>(null);
  const memoryRef = useRef(loadHallwayMemory());

  const [isReady, setIsReady] = useState(false);
  const [focusedAnchor, setFocusedAnchor] = useState<HallwayAnchor | null>(null);
  const [pillPos, setPillPos] = useState<{ x: number; y: number } | null>(null);
  const [viewMode, setViewMode] = useState<"hallway" | "directory">("hallway");
  const [inspectedFrame, setInspectedFrame] = useState<StudioWallFramePlaceholder | null>(null);
  const [enteringDoor, setEnteringDoor] = useState<StudioDoorway | null>(null);
  const [viewport, setViewport] = useState({ width: 1440, height: 900 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncSize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    syncSize();
    window.addEventListener("resize", syncSize);
    return () => window.removeEventListener("resize", syncSize);
  }, []);

  // Failsafe load veil release in case WebGL setup takes longer on software renderers
  useEffect(() => {
    const timer = window.setTimeout(() => setIsReady(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  const isOverlayOpen = viewMode === "directory" || inspectedFrame !== null || enteringDoor !== null;

  useEffect(() => {
    if (!isOverlayOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (inspectedFrame) setInspectedFrame(null);
      else if (viewMode === "directory") setViewMode("hallway");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectedFrame, isOverlayOpen, viewMode]);

  const handleReady = useCallback(() => {
    setIsReady(true);
  }, []);

  const handleFocusChange = useCallback(
    (anchor: HallwayAnchor | null, pos: { x: number; y: number } | null) => {
      setFocusedAnchor(anchor);
      setPillPos(pos);
    },
    [],
  );

  const handleAngleChange = useCallback((th: number) => {
    saveHallwayMemory(th, null);
  }, []);

  const enterDoorway = useCallback(
    (doorway: StudioDoorway) => {
      const currentTh = hallwayRef.current?.getCurrentAngle() ?? doorway.angle;
      saveHallwayMemory(currentTh, doorway.id);

      if (reducedMotion) {
        void navigate({ to: doorway.route });
        return;
      }

      setEnteringDoor(doorway);
      window.setTimeout(() => {
        void navigate({ to: doorway.route });
      }, 320);
    },
    [navigate, reducedMotion],
  );

  const handleActivateAnchor = useCallback(
    (anchor: HallwayAnchor) => {
      if (anchor.kind === "doorway") {
        enterDoorway(anchor);
      } else {
        setInspectedFrame(anchor);
      }
    },
    [enterDoorway],
  );

  const cycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(mode) + 1) % order.length];
    setMode(next);
  }, [mode, setMode]);

  const clampedPillPos = useMemo(() => {
    if (!pillPos) return null;
    const padX = Math.min(130, viewport.width * 0.28);
    const padTop = 84;
    const padBottom = 180;
    return {
      x: Math.max(padX, Math.min(viewport.width - padX, pillPos.x)),
      y: Math.max(padTop, Math.min(viewport.height - padBottom, pillPos.y)),
    };
  }, [pillPos, viewport]);

  const lightingLabel =
    theme === "light"
      ? mode === "system"
        ? "DAYLIGHT STUDIO · DEVICE SYNC"
        : "DAYLIGHT STUDIO"
      : mode === "system"
        ? "NIGHT SESSION · DEVICE SYNC"
        : "NIGHT SESSION";

  const modeBadgeLabel =
    mode === "system" ? `Auto · ${theme === "light" ? "Day" : "Night"}` : theme === "light" ? "Day" : "Night";

  const walkToAnchor = useCallback((anchorId: string) => {
    setViewMode("hallway");
    setInspectedFrame(null);
    window.requestAnimationFrame(() => {
      hallwayRef.current?.focusById(anchorId);
    });
  }, []);

  return (
    <div className="studio-hallway-stage" data-studio-theme={theme} data-theme-mode={mode}>
      <StudioHallway3D
        ref={hallwayRef}
        theme={theme}
        initialAngle={memoryRef.current.th}
        reducedMotion={reducedMotion}
        isOverlayOpen={isOverlayOpen}
        onFocusChange={handleFocusChange}
        onActivateAnchor={handleActivateAnchor}
        onAngleChange={handleAngleChange}
        onReady={handleReady}
      />

      <div className={`studio-hallway-veil ${isReady ? "is-gone" : ""}`} aria-hidden="true" />

      {/* Interactive HUD */}
      <div className="studio-hallway-hud">
        <header className="studio-hallway-topbar">
          <div className="studio-hallway-brand-pill">
            <Link to="/" aria-label="RADARMe Studio Hallway" className="flex items-center">
              <Logo size={26} />
            </Link>
            <AIBot />
          </div>

          <div className="studio-hallway-top-actions">
            <button
              type="button"
              onClick={cycleThemeMode}
              data-testid="hallway-theme-toggle"
              aria-label={`Studio lighting mode: ${modeBadgeLabel}. Click to switch between Auto, Day, and Night.`}
              className="studio-hallway-icon-btn"
              title="Sync daylight/night with device or toggle manually"
            >
              {mode === "system" ? (
                <MonitorSmartphone size={15} aria-hidden />
              ) : theme === "light" ? (
                <Sun size={15} aria-hidden />
              ) : (
                <Moon size={15} aria-hidden />
              )}
              <span className="studio-hallway-icon-label">{modeBadgeLabel}</span>
            </button>

            <Link
              to="/search"
              aria-label="Search RADARMe"
              className="studio-hallway-icon-btn"
            >
              <Search size={15} aria-hidden />
            </Link>
            <Link
              to="/profile"
              aria-label="Artist profile"
              className="studio-hallway-icon-btn"
            >
              <UserRound size={15} aria-hidden />
            </Link>
            <Link
              to="/settings"
              aria-label="Studio settings"
              className="studio-hallway-icon-btn"
            >
              <Settings size={15} aria-hidden />
            </Link>
          </div>
        </header>

        {/* Left corridor step arrows */}
        {viewMode === "hallway" && (
          <div className="studio-hallway-arrows" role="group" aria-label="Walk studio corridor">
            <button
              type="button"
              className="studio-hallway-arrow"
              data-testid="hallway-step-prev"
              aria-label="Step backward along hallway"
              onClick={() => hallwayRef.current?.stepSlot(-1)}
            >
              <ArrowLeft size={18} aria-hidden />
            </button>
            <button
              type="button"
              className="studio-hallway-arrow"
              data-testid="hallway-step-next"
              aria-label="Step forward along hallway"
              onClick={() => hallwayRef.current?.stepSlot(1)}
            >
              <ArrowRight size={18} aria-hidden />
            </button>
          </div>
        )}

        {/* Right contextual guidance */}
        {viewMode === "hallway" && (
          <aside className="studio-hallway-hint" aria-live="polite">
            {focusedAnchor ? (
              <>
                <p className="studio-hallway-hint__primary">
                  {focusedAnchor.kind === "doorway"
                    ? `Tap again to enter ${focusedAnchor.title}`
                    : "Tap frame to inspect placeholder"}
                </p>
                <p className="studio-hallway-hint__secondary">Esc or tap away to step back</p>
              </>
            ) : (
              <>
                <p className="studio-hallway-hint__primary">
                  Scroll or drag to walk past open draped windows &amp; studio doorways
                </p>
                <p className="studio-hallway-hint__secondary">Tap any doorway or frame to focus</p>
              </>
            )}
          </aside>
        )}

        {/* Bottom Caption + Gallery/Directory Switch */}
        <div className="studio-hallway-bottom">
          <div className="studio-hallway-caption">
            <p className="studio-hallway-caption__kicker" data-testid="hallway-lighting-kicker">
              {focusedAnchor
                ? focusedAnchor.kind === "doorway"
                  ? `DOOR ${focusedAnchor.number} · ${focusedAnchor.subtitle}`
                  : `WALL SLOT ${focusedAnchor.number} · RESERVED FOR HALL OF ICONS`
                : `MUSIC STUDIO HALLWAY · ${lightingLabel}`}
            </p>
            <h1 className="studio-hallway-caption__title">
              {focusedAnchor ? focusedAnchor.title : "STUDIO HALLWAY"}
            </h1>
            <p className="studio-hallway-caption__sub">
              {focusedAnchor
                ? focusedAnchor.kind === "doorway"
                  ? focusedAnchor.description
                  : focusedAnchor.note
                : "Walk the curved corridor past open draped windows and step into each RADARMe studio room."}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {focusedAnchor ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleActivateAnchor(focusedAnchor)}
                    className="studio-hallway-caption__link"
                  >
                    {focusedAnchor.kind === "doorway" ? "Enter Room →" : "Inspect Frame →"}
                  </button>
                  <button
                    type="button"
                    onClick={() => hallwayRef.current?.stepBack()}
                    className="studio-hallway-caption__link"
                  >
                    Step Back
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  data-testid="hallway-explore-rooms"
                  onClick={() => setViewMode("directory")}
                  className="studio-hallway-caption__link"
                >
                  Explore Rooms &amp; Windows →
                </button>
              )}
            </div>
          </div>

          <div
            className="studio-hallway-mode-switch"
            role="tablist"
            aria-label="Hallway view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "hallway"}
              data-testid="view-mode-hallway"
              onClick={() => setViewMode("hallway")}
              className={`studio-hallway-mode-btn ${viewMode === "hallway" ? "is-active" : ""}`}
            >
              Hallway
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "directory"}
              data-testid="view-mode-directory"
              onClick={() => setViewMode("directory")}
              className={`studio-hallway-mode-btn ${viewMode === "directory" ? "is-active" : ""}`}
            >
              Directory
            </button>
          </div>
        </div>
      </div>

      {/* Focused Doorway / Wall Frame Action Pill */}
      {viewMode === "hallway" && focusedAnchor && clampedPillPos && !inspectedFrame && (
        <button
          type="button"
          data-testid="hallway-focus-pill"
          className="studio-hallway-focus-pill"
          style={{ left: `${clampedPillPos.x}px`, top: `${clampedPillPos.y}px` }}
          onClick={() => handleActivateAnchor(focusedAnchor)}
        >
          {focusedAnchor.kind === "doorway" ? (
            <>
              <DoorOpen size={15} aria-hidden />
              <span>Enter {focusedAnchor.title} →</span>
            </>
          ) : (
            <>
              <Frame size={15} aria-hidden />
              <span>Inspect Frame →</span>
            </>
          )}
        </button>
      )}

      {/* Directory Overlay: All Studio Rooms, Outside Windows & Placeholder Wall Frames */}
      {viewMode === "directory" && (
        <section
          className="studio-hallway-overlay"
          aria-label="Studio Hallway Directory"
          data-testid="studio-directory-overlay"
        >
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--studio-border)] pb-5">
              <div>
                <p className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.18em] text-[var(--studio-accent)]">
                  {lightingLabel}
                </p>
                <h2 className="mt-1 font-[family-name:var(--font-hallway-display)] text-3xl uppercase tracking-tight sm:text-5xl">
                  Studio Rooms &amp; Architecture
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewMode("hallway")}
                data-testid="directory-close-btn"
                className="studio-hallway-icon-btn px-4"
              >
                <X size={16} aria-hidden />
                <span>Return to Hallway</span>
              </button>
            </div>

            {/* 7 Interactive Studio Doorways */}
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.16em] text-[var(--studio-muted)]">
                  01–07 · Interactive Room Doorways
                </h3>
                <span className="font-[family-name:var(--font-hallway-mono)] text-[11px] text-[var(--studio-muted)]">
                  Walk to door or enter directly
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {STUDIO_DOORWAYS.map((door) => (
                  <article
                    key={door.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.14em]"
                          style={{ color: door.accentHex }}
                        >
                          DOOR {door.number} · {door.side.toUpperCase()} WALL
                        </span>
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: door.accentHex }}
                          aria-hidden="true"
                        />
                      </div>
                      <h4 className="mt-2 font-[family-name:var(--font-hallway-display)] text-2xl uppercase tracking-tight">
                        {door.title}
                      </h4>
                      <p className="mt-0.5 font-[family-name:var(--font-hallway-mono)] text-[11px] uppercase tracking-[0.08em] text-[var(--studio-muted)]">
                        {door.subtitle}
                      </p>
                      <p className="mt-3 font-[family-name:var(--font-hallway-serif)] text-sm leading-relaxed text-[var(--studio-muted)]">
                        {door.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {door.subRooms.map((sub) => (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-[family-name:var(--font-hallway-mono)] text-[10px] uppercase tracking-[0.08em] text-[var(--studio-ink)] transition-colors hover:border-[var(--studio-accent)]"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--studio-border)] pt-4">
                      <button
                        type="button"
                        onClick={() => enterDoorway(door)}
                        data-testid={`enter-door-${door.id}`}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--studio-accent)] px-4 font-[family-name:var(--font-hallway-mono)] text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--studio-accent-ink)]"
                      >
                        <DoorOpen size={14} aria-hidden />
                        Enter Room
                      </button>
                      <button
                        type="button"
                        onClick={() => walkToAnchor(door.id)}
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--studio-border)] px-3.5 font-[family-name:var(--font-hallway-mono)] text-[11px] uppercase tracking-[0.08em] text-[var(--studio-ink)] hover:border-[var(--studio-accent)]"
                      >
                        <Compass size={14} aria-hidden />
                        Walk Here
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Outside Draped Window Bays & Reserved Wall Frame Slots */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-5">
                <h3 className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.16em] text-[var(--studio-accent)]">
                  Outside Window Bays ({STUDIO_WINDOWS.length}) · White Drapes
                </h3>
                <p className="mt-2 font-[family-name:var(--font-hallway-serif)] text-sm text-[var(--studio-muted)]">
                  Six open outer-wall studio windows framed in pleated white drapes that shift sky,
                  ambient floor shafts, and moonlight/daylight automatically with your screen mode.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {STUDIO_WINDOWS.map((win) => (
                    <div
                      key={win.id}
                      className="rounded-xl border border-[var(--studio-border)] px-3 py-2.5"
                    >
                      <p className="font-[family-name:var(--font-hallway-mono)] text-[11px] uppercase tracking-[0.08em]">
                        {win.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--studio-muted)]">
                        {Math.round((win.angle * 180) / Math.PI)}° East Curve
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-5">
                <h3 className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.16em] text-[var(--studio-accent)]">
                  Wall Frames ({STUDIO_WALL_FRAMES.length} Architectural Slots)
                </h3>
                <p className="mt-2 font-[family-name:var(--font-hallway-serif)] text-sm text-[var(--studio-muted)]">
                  Clean studio placeholder frames mounted along the inner and outer corridor walls,
                  prepared for the Hall of Music Icons redesign in the next build pass.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {STUDIO_WALL_FRAMES.slice(0, 8).map((frame) => (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => walkToAnchor(frame.id)}
                      className="rounded-full border border-[var(--studio-border)] px-3 py-1.5 font-[family-name:var(--font-hallway-mono)] text-[10px] uppercase tracking-[0.08em] hover:border-[var(--studio-accent)]"
                    >
                      #{frame.number} · {frame.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Wall Frame Placeholder Detail Sheet */}
      {inspectedFrame && (
        <section
          className="studio-hallway-overlay"
          aria-label="Studio Wall Frame Placeholder"
          data-testid="wall-frame-sheet"
        >
          <div className="mx-auto grid max-w-4xl gap-8 pt-6 md:grid-cols-[1.05fr_0.95fr] md:items-center">
            <div className="overflow-hidden rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-3">
              {inspectedFrame.imageUrl ? (
                <img
                  src={inspectedFrame.imageUrl}
                  alt={inspectedFrame.title}
                  className="aspect-[3/4] w-full rounded-xl object-cover"
                />
              ) : null}
            </div>

            <div className="space-y-4">
              <p className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.16em] text-[var(--studio-accent)]">
                Slot {inspectedFrame.number} · {inspectedFrame.era}
              </p>
              <h2 className="font-[family-name:var(--font-hallway-display)] text-4xl uppercase tracking-tight sm:text-5xl">
                {inspectedFrame.title}
              </h2>
              <p className="font-[family-name:var(--font-hallway-serif)] text-lg text-[var(--studio-muted)]">
                {inspectedFrame.artist}
              </p>
              <p className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 text-sm leading-relaxed text-[var(--studio-muted)]">
                {inspectedFrame.note}
              </p>
              <button
                type="button"
                onClick={() => setInspectedFrame(null)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--studio-accent)] px-6 font-[family-name:var(--font-hallway-mono)] text-xs font-medium uppercase tracking-[0.12em] text-[var(--studio-accent-ink)]"
              >
                <ArrowLeft size={15} aria-hidden />
                Back to Hallway
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Doorway Entry Threshold Sequence */}
      {enteringDoor && (
        <div
          className="studio-hallway-transition"
          role="status"
          aria-live="assertive"
          data-testid="door-entry-transition"
        >
          <div className="space-y-3">
            <p className="font-[family-name:var(--font-hallway-mono)] text-xs uppercase tracking-[0.2em] text-[var(--studio-accent)]">
              Door {enteringDoor.number} · Entering Studio Room
            </p>
            <p className="font-[family-name:var(--font-hallway-display)] text-4xl uppercase tracking-tight sm:text-6xl">
              {enteringDoor.title}
            </p>
            <p className="font-[family-name:var(--font-hallway-serif)] text-base text-[var(--studio-muted)]">
              {enteringDoor.subtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
