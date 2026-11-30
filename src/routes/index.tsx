import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ArrowUpRight, DoorOpen, Settings, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StudioHallway3D,
  type ScreenRect,
  type StudioHallwayHandle,
} from "@/components/hallway/StudioHallway3D";
import { useStudioFrame } from "@/components/layout/StudioFrameContext";
import {
  ALL_HALLWAY_ANCHORS,
  type HallwayAnchor,
  type StudioDoorway,
  type StudioWallFramePlaceholder,
} from "@/config/hallwayRegistry";
import { loadHallwayMemory, saveHallwayMemory } from "@/lib/hallwayState";
import { useTheme } from "@/lib/theme";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "STAY AKTIV — Music Studio Hallway" },
      {
        name: "description",
        content:
          "Walk the 3D Music Studio Hallway with open draped windows, day/night device lighting, twin-door wings, and room doorways.",
      },
    ],
  }),
  component: StudioHallwayPage,
});

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return reduced;
}

function StudioHallwayPage() {
  const navigate = useNavigate();
  const { theme, mode } = useTheme();
  const reducedMotion = useReducedMotion();
  const {
    mapOpen,
    setMapOpen,
    setMenuOpen,
    matrixActive,
    activeWing,
    setActiveWing,
    setMatrixScreenPos,
    currentAngle,
    setCurrentAngle,
    registerWalkHandler,
  } = useStudioFrame();

  const hallwayRef = useRef<StudioHallwayHandle>(null);
  const initialMemory = useMemo(() => loadHallwayMemory(), []);

  const [ready, setReady] = useState(false);
  const [veilGone, setVeilGone] = useState(false);

  const [focusedAnchor, setFocusedAnchor] = useState<HallwayAnchor | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<HallwayAnchor | null>(null);
  const [pillPos, setPillPos] = useState<{ x: number; y: number } | null>(null);
  const [activeFrame, setActiveFrame] = useState<StudioWallFramePlaceholder | null>(null);
  const [enteringDoor, setEnteringDoor] = useState<StudioDoorway | null>(null);

  useEffect(() => {
    const failsafe = window.setTimeout(() => setReady(true), 4000);
    return () => window.clearTimeout(failsafe);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setVeilGone(true), reducedMotion ? 10 : 900);
    return () => window.clearTimeout(timer);
  }, [ready, reducedMotion]);

  // Register hallway walk handler for Floorplan Map / Matrix navigation from any route
  useEffect(() => {
    registerWalkHandler((doorwayId: string) => {
      const target = ALL_HALLWAY_ANCHORS.find((a) => a.id === doorwayId);
      if (target) {
        setActiveFrame(null);
        hallwayRef.current?.focusById(target.id);
      }
    });
    return () => registerWalkHandler(null);
  }, [registerWalkHandler]);

  const handleReady = useCallback(() => setReady(true), []);

  const handleAngleChange = useCallback(
    (th: number) => {
      setCurrentAngle(th);
      saveHallwayMemory(th);
    },
    [setCurrentAngle],
  );

  const handleFocusChange = useCallback(
    (anchor: HallwayAnchor | null, pos: { x: number; y: number } | null) => {
      setFocusedAnchor(anchor);
      setPillPos(pos);
      if (anchor) {
        const thNow = hallwayRef.current?.getCurrentAngle() ?? anchor.angle;
        saveHallwayMemory(thNow, anchor.id);
      }
    },
    [],
  );

  const enterDoorwayOrWing = useCallback(
    (doorway: StudioDoorway) => {
      const thNow = hallwayRef.current?.getCurrentAngle() ?? currentAngle;
      saveHallwayMemory(thNow, doorway.id);
      setMenuOpen(false);
      setMapOpen(false);

      if (doorway.entryKind === "wing") {
        setActiveWing(doorway);
        return;
      }

      if (!doorway.route) return;
      setEnteringDoor(doorway);
      void navigate({ to: doorway.route });
    },
    [currentAngle, navigate, setActiveWing, setMapOpen, setMenuOpen],
  );

  const handleActivateAnchor = useCallback(
    (anchor: HallwayAnchor, _rect: ScreenRect) => {
      if (anchor.kind === "doorway") {
        enterDoorwayOrWing(anchor);
      } else {
        setActiveFrame(anchor);
      }
    },
    [enterDoorwayOrWing],
  );

  const isOverlayOpen =
    mapOpen || activeWing !== null || activeFrame !== null || enteringDoor !== null;
  const isDaylight = theme === "light";

  const focusedDoorway = focusedAnchor?.kind === "doorway" ? focusedAnchor : null;
  const focusedFrame = focusedAnchor?.kind === "frame" ? focusedAnchor : null;

  return (
    <div
      className="studio-hallway-stage"
      data-theme-mode={mode}
      data-studio-lighting={isDaylight ? "day" : "night"}
    >
      <StudioHallway3D
        ref={hallwayRef}
        theme={theme}
        initialAngle={initialMemory.th}
        reducedMotion={reducedMotion}
        isOverlayOpen={isOverlayOpen}
        matrixActive={matrixActive}
        onFocusChange={handleFocusChange}
        onActivateAnchor={handleActivateAnchor}
        onAngleChange={handleAngleChange}
        onHoverChange={setHoveredAnchor}
        onMatrixScreenPos={setMatrixScreenPos}
        onReady={handleReady}
      />

      {/* Load transition veil */}
      {!veilGone && (
        <div aria-hidden="true" className={`studio-hallway-veil ${ready ? "is-gone" : ""}`} />
      )}

      {/* Hallway-Specific Spatial Controls (Walk Arrows, Contextual Hint, Two-Step Door Reveal) */}
      <div className="studio-hallway-hud">
        {/* Left Corridor Walk Stepper */}
        <div className="studio-hallway-arrows" role="group" aria-label="Walk hallway">
          <button
            type="button"
            onClick={() => hallwayRef.current?.stepSlot(-1)}
            aria-label="Step backward along hallway"
            className="studio-hallway-arrow"
          >
            <ArrowLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => hallwayRef.current?.stepSlot(1)}
            aria-label="Step forward along hallway"
            className="studio-hallway-arrow"
          >
            <ArrowRight size={16} aria-hidden />
          </button>
        </div>

        {/* Contextual Spatial Hint */}
        <div className="studio-hallway-hint" aria-live="polite">
          {focusedDoorway ? (
            <>
              <p className="studio-hallway-hint__primary">
                {focusedDoorway.title} revealed — click again to{" "}
                {focusedDoorway.entryKind === "wing" ? "enter 2-door hallway" : "step inside"}.
              </p>
              <p className="studio-hallway-hint__secondary">Esc or tap away to step back</p>
            </>
          ) : focusedFrame ? (
            <>
              <p className="studio-hallway-hint__primary">
                Slot #{focusedFrame.number} focused — click again to inspect archive frame.
              </p>
              <p className="studio-hallway-hint__secondary">Esc or tap away to step back</p>
            </>
          ) : hoveredAnchor ? (
            <>
              <p className="studio-hallway-hint__primary">
                {hoveredAnchor.kind === "doorway"
                  ? `${hoveredAnchor.entryKind === "wing" ? "Wing" : "Door"} ${hoveredAnchor.number} · ${hoveredAnchor.title}`
                  : `Archive Frame #${hoveredAnchor.number}`}
              </p>
              <p className="studio-hallway-hint__secondary">Click to preview door</p>
            </>
          ) : (
            <>
              <p className="studio-hallway-hint__primary">Scroll or drag along the studio curve</p>
              <p className="studio-hallway-hint__secondary">
                {isDaylight ? "Daylight · Device Sync" : "Night Session · Device Sync"}
              </p>
            </>
          )}
        </div>

        {/* Two-Step Door Reveal Card (Floats cleanly above the STAY AKTIV logo when a door is clicked once) */}
        {focusedDoorway && !isOverlayOpen && (
          <section
            className="studio-hallway-door-reveal studio-hallway-door-reveal--floating pointer-events-auto"
            aria-label={`Doorway ${focusedDoorway.number} details`}
            data-testid="door-reveal-panel"
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className="font-mono text-[11px] uppercase tracking-[0.16em]"
                style={{
                  color:
                    focusedDoorway.accentHex.toUpperCase() === "#FFFFFF"
                      ? "var(--studio-accent-text)"
                      : !isDaylight
                        ? focusedDoorway.accentHex
                        : focusedDoorway.accentHex === "#22C55E"
                          ? "#15803d"
                          : "#0369a1",
                }}
              >
                {focusedDoorway.entryKind === "wing"
                  ? `Wing ${focusedDoorway.number} · Hallway to 2 Doors`
                  : `Door ${focusedDoorway.number} · Studio Room`}
              </span>
              <button
                type="button"
                onClick={() => hallwayRef.current?.stepBack()}
                className="shrink-0 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-wider text-[var(--studio-muted)] hover:text-[var(--studio-ink)]"
              >
                Step back
              </button>
            </div>
            <h1
              className="mt-1.5 text-2xl font-semibold uppercase tracking-tight sm:text-3xl"
              style={{ fontFamily: "var(--font-hallway-display)" }}
            >
              {focusedDoorway.title}
            </h1>
            <p
              className="mt-1.5 text-sm leading-snug text-[var(--studio-muted)]"
              style={{ fontFamily: "var(--font-hallway-serif)" }}
            >
              {focusedDoorway.description}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => enterDoorwayOrWing(focusedDoorway)}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--studio-border)] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] shadow-sm"
                style={{
                  background: "var(--studio-accent)",
                  color: "var(--studio-accent-ink)",
                }}
              >
                <DoorOpen size={14} aria-hidden />
                <span>
                  {focusedDoorway.entryKind === "wing"
                    ? "Enter 2-Door Hallway"
                    : `Enter ${focusedDoorway.title}`}
                </span>
                <ArrowUpRight size={14} aria-hidden />
              </button>
              {focusedDoorway.subRooms.map((sub) =>
                sub.externalUrl ? (
                  <a
                    key={sub.label}
                    href={sub.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--studio-border)] px-3 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
                  >
                    {sub.label} ↗
                  </a>
                ) : (
                  <Link
                    key={`${focusedDoorway.id}-${sub.label}`}
                    to={sub.to}
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--studio-border)] px-3 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
                  >
                    {sub.label}
                  </Link>
                ),
              )}
            </div>
          </section>
        )}
      </div>

      {/* Projected Focus Pill over the Doorway / Frame */}
      {focusedAnchor && pillPos && !isOverlayOpen && (
        <button
          type="button"
          className="studio-hallway-focus-pill"
          style={{
            left: `clamp(96px, ${Math.round(pillPos.x)}px, calc(100vw - 96px))`,
            top: `clamp(84px, ${Math.round(pillPos.y)}px, calc(100dvh - 170px))`,
          }}
          onClick={() =>
            handleActivateAnchor(focusedAnchor, { left: 0, top: 0, width: 0, height: 0 })
          }
          data-testid="studio-focus-pill"
        >
          <span>
            {focusedAnchor.kind === "doorway"
              ? focusedAnchor.entryKind === "wing"
                ? "Open Wing →"
                : "Step Inside →"
              : `Inspect Slot #${focusedAnchor.number} →`}
          </span>
        </button>
      )}

      {/* Wall Frame Placeholder Detail Sheet (Reserved for Hall of Music Icons) */}
      {activeFrame && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label={`Archive frame ${activeFrame.number}`}
          className="studio-hallway-overlay"
        >
          <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--studio-accent-text)]">
                  {activeFrame.era} · Slot #{activeFrame.number}
                </p>
                <h2
                  className="mt-1 text-3xl font-semibold uppercase"
                  style={{ fontFamily: "var(--font-hallway-display)" }}
                >
                  {activeFrame.title}
                </h2>
                <p
                  className="mt-1 italic text-[var(--studio-muted)]"
                  style={{ fontFamily: "var(--font-hallway-serif)" }}
                >
                  {activeFrame.artist}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFrame(null)}
                className="studio-hallway-icon-btn"
                aria-label="Close archive frame sheet"
              >
                <X size={16} aria-hidden />
                <span>Close</span>
              </button>
            </div>

            {activeFrame.imageUrl && (
              <div className="overflow-hidden rounded-2xl border border-[var(--studio-border)]">
                <img
                  src={activeFrame.imageUrl}
                  alt={activeFrame.title}
                  className="h-72 w-full object-cover"
                />
              </div>
            )}

            <p
              className="text-sm leading-relaxed text-[var(--studio-muted)]"
              style={{ fontFamily: "var(--font-hallway-serif)" }}
            >
              {activeFrame.note}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--studio-border)] pt-4">
              <button
                type="button"
                onClick={() => {
                  setActiveFrame(null);
                  hallwayRef.current?.stepBack();
                }}
                className="studio-hallway-icon-btn"
              >
                <ArrowLeft size={15} aria-hidden />
                <span>Back to Hallway</span>
              </button>
              <Link to="/settings" className="studio-hallway-icon-btn">
                <Settings size={15} aria-hidden />
                <span>Studio Preferences</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Doorway Entry Sequence Overlay */}
      {enteringDoor && (
        <div role="status" aria-live="polite" className="studio-hallway-transition">
          <div className="space-y-2">
            <p
              className="font-mono text-xs uppercase tracking-[0.24em]"
              style={{ color: enteringDoor.accentHex }}
            >
              Entering Room {enteringDoor.number}
            </p>
            <h2
              className="text-4xl font-semibold uppercase sm:text-5xl"
              style={{ fontFamily: "var(--font-hallway-display)" }}
            >
              {enteringDoor.title}
            </h2>
            <p
              className="text-sm text-[var(--studio-muted)]"
              style={{ fontFamily: "var(--font-hallway-serif)" }}
            >
              {enteringDoor.subtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
