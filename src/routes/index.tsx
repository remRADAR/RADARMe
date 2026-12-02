import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  DoorOpen,
  Eye,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StudioHallway3D,
  type ScreenRect,
  type StudioHallwayHandle,
} from "@/components/hallway/StudioHallway3D";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { RadarPreloader } from "@/components/preloader/RadarPreloader";
import { useStudioFrame } from "@/components/layout/StudioFrameContext";
import {
  sceneAnchors,
  buildHallwayScene,
  type SceneAnchor,
  type SceneDoor,
  type SceneFrame,
} from "@/config/hallwayScene";
import { warmRoomResources } from "@/lib/appCache";
import { loadHallwayMemory, saveHallwayMemory } from "@/lib/hallwayState";
import { STUDIO_DOORWAYS } from "@/config/hallwayRegistry";
import { useTheme } from "@/lib/theme";
import type { TimeOfDay } from "@/lib/timeOfDay";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "STAY AKTIV — RADARMe Hallway" },
      {
        name: "description",
        content:
          "Walk the RADARMe hallway: a one-sided gallery of remRADAR hero art, live day/night exterior, and doors to every room.",
      },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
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

  const [focusedAnchor, setFocusedAnchor] = useState<SceneAnchor | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<SceneAnchor | null>(null);
  const [pillPos, setPillPos] = useState<{ x: number; y: number } | null>(null);
  const [activeFrame, setActiveFrame] = useState<SceneFrame | null>(null);
  const [enteringDoor, setEnteringDoor] = useState<SceneDoor | null>(null);
  const [roomPreloading, setRoomPreloading] = useState<SceneDoor | null>(null);
  const [lookingBack, setLookingBack] = useState(false);
  const [tod, setTod] = useState<TimeOfDay | null>(null);

  useEffect(() => {
    const failsafe = window.setTimeout(() => setReady(true), 4000);
    return () => window.clearTimeout(failsafe);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setVeilGone(true), reducedMotion ? 10 : 900);
    return () => window.clearTimeout(timer);
  }, [ready, reducedMotion]);

  const allAnchors = useMemo(() => sceneAnchors(buildHallwayScene()), []);

  useEffect(() => {
    registerWalkHandler((doorwayId: string) => {
      const target = allAnchors.find((a) => a.id === doorwayId);
      if (target) {
        setActiveFrame(null);
        hallwayRef.current?.focusById(target.id);
      }
    });
    return () => registerWalkHandler(null);
  }, [registerWalkHandler, allAnchors]);

  const handleReady = useCallback(() => {
    setReady(true);
    warmRoomResources();
  }, []);

  const handleAngleChange = useCallback(
    (th: number) => {
      setCurrentAngle(th);
      saveHallwayMemory(th);
    },
    [setCurrentAngle],
  );

  const handleFocusChange = useCallback(
    (anchor: SceneAnchor | null, pos: { x: number; y: number } | null) => {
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
    (doorway: SceneDoor) => {
      const thNow = hallwayRef.current?.getCurrentAngle() ?? currentAngle;
      saveHallwayMemory(thNow, doorway.id);
      setMenuOpen(false);
      setMapOpen(false);

      if (doorway.entryKind === "wing") {
        // The wing overlay speaks the adapter vocabulary; project the scene door.
        const wingDoorway = STUDIO_DOORWAYS.find((d) => d.id === doorway.id);
        if (wingDoorway) setActiveWing(wingDoorway);
        return;
      }

      // Trigger physical 3D door leaf swing & threshold camera glide
      warmRoomResources(doorway.route);
      hallwayRef.current?.openDoorAndEnter(doorway.id);

      // The exit door is a closing door: it swings shut behind the visitor and
      // can be reopened to come back. The transition overlay carries that beat.
      setEnteringDoor(doorway);

      if (doorway.isExit) {
        const delay = reducedMotion ? 0 : 900;
        window.setTimeout(() => {
          const external = doorway.subRooms.find((s) => s.externalUrl)?.externalUrl;
          if (external) {
            window.open(external, "_blank", "noopener,noreferrer");
          }
          setEnteringDoor(null);
        }, delay);
        return;
      }

      if (!doorway.route) {
        setEnteringDoor(null);
        return;
      }

      /*
       * THE DOOR THRESHOLD
       * ------------------
       * The old flow navigated while the hallway was still on screen, so the
       * corridor flashed back into view for a frame before the room mounted.
       * Now the door swing is covered by the room preloader: it fades in over
       * the corridor, the route swaps underneath it, and it lifts away once the
       * room has painted. Same beat as RADARHub → hallway, just in reverse.
       */
      const coverDelay = reducedMotion ? 0 : 260;
      window.setTimeout(() => {
        setRoomPreloading(doorway);
        // Let the preloader paint one frame before the route swaps.
        window.setTimeout(
          () => {
            void navigate({ to: doorway.route as string });
          },
          reducedMotion ? 0 : 90,
        );
      }, coverDelay);
    },
    [currentAngle, navigate, reducedMotion, setActiveWing, setMapOpen, setMenuOpen],
  );

  const handleActivateAnchor = useCallback(
    (anchor: SceneAnchor, _rect: ScreenRect) => {
      if (anchor.kind === "door") {
        enterDoorwayOrWing(anchor);
      } else {
        setActiveFrame(anchor);
      }
    },
    [enterDoorwayOrWing],
  );

  const toggleLookBack = useCallback(() => {
    hallwayRef.current?.toggleLookBack();
  }, []);

  const isOverlayOpen =
    mapOpen ||
    activeWing !== null ||
    activeFrame !== null ||
    enteringDoor !== null ||
    roomPreloading !== null;
  const isDaylight = theme === "light";

  const focusedDoorway = focusedAnchor?.kind === "door" ? focusedAnchor : null;
  const focusedFrame = focusedAnchor?.kind === "frame" ? focusedAnchor : null;

  return (
    <div
      className="studio-hallway-stage"
      data-theme-mode={mode}
      data-studio-lighting={isDaylight ? "day" : "night"}
      data-looking-back={lookingBack ? "true" : "false"}
    >
      <ErrorBoundary
        fallback={
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[var(--studio-bg)] px-6 text-center text-[var(--studio-ink)]">
            <h1
              className="text-2xl font-semibold uppercase tracking-wide"
              style={{ fontFamily: "var(--font-hallway-display)" }}
            >
              Studio Hallway Paused
            </h1>
            <p className="max-w-md text-sm text-[var(--studio-muted)]">
              The 3D corridor paused to protect browser memory. You can reload the gallery or jump
              to any room from the floorplan map.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="studio-hallway-icon-btn"
              >
                <RotateCcw size={15} aria-hidden />
                <span>Reload Hallway</span>
              </button>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="studio-hallway-icon-btn"
              >
                <span>Open Floorplan Map</span>
              </button>
            </div>
          </div>
        }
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
          onLookBackChange={setLookingBack}
          onTimeOfDay={setTod}
          onReady={handleReady}
        />
      </ErrorBoundary>

      {/* Load transition veil */}
      {!veilGone && (
        <div aria-hidden="true" className={`studio-hallway-veil ${ready ? "is-gone" : ""}`} />
      )}

      {/*
        Door threshold preloader — covers the corridor while the room route
        mounts, so the hallway never flashes back into view mid-transition.
      */}
      {roomPreloading && (
        <RadarPreloader
          variant="room"
          label={roomPreloading.title}
          holdMs={reducedMotion ? 120 : 620}
          onComplete={() => {
            setRoomPreloading(null);
            setEnteringDoor(null);
          }}
        />
      )}

      <div className="studio-hallway-hud">
        {/* Corridor walk stepper + look-behind */}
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
          <button
            type="button"
            onClick={toggleLookBack}
            aria-label={lookingBack ? "Turn back to the hallway" : "Turn around and look behind"}
            aria-pressed={lookingBack}
            className={`studio-hallway-arrow studio-hallway-arrow--look ${lookingBack ? "is-active" : ""}`}
            data-testid="hallway-look-back"
          >
            {lookingBack ? <RotateCcw size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
          </button>
        </div>

        {/* Contextual spatial hint */}
        <div className="studio-hallway-hint" aria-live="polite">
          {lookingBack ? (
            <>
              <p className="studio-hallway-hint__primary">The wall behind you</p>
              <p className="studio-hallway-hint__secondary">Tap the eye to turn back</p>
            </>
          ) : focusedDoorway ? (
            <>
              <p className="studio-hallway-hint__primary">
                {focusedDoorway.title} revealed — click again to{" "}
                {focusedDoorway.entryKind === "wing"
                  ? "enter the two-door hallway"
                  : focusedDoorway.isExit
                    ? "step through and leave"
                    : "step inside"}
                .
              </p>
              <p className="studio-hallway-hint__secondary">Esc or tap away to step back</p>
            </>
          ) : focusedFrame ? (
            <>
              <p className="studio-hallway-hint__primary">
                Wall image #{focusedFrame.number} focused — click again to view it full.
              </p>
              <p className="studio-hallway-hint__secondary">Esc or tap away to step back</p>
            </>
          ) : hoveredAnchor ? (
            <>
              <p className="studio-hallway-hint__primary">
                {hoveredAnchor.kind === "door"
                  ? `${hoveredAnchor.entryKind === "wing" ? "Wing" : "Door"} ${hoveredAnchor.number} · ${hoveredAnchor.title}`
                  : `Wall image #${hoveredAnchor.number}`}
              </p>
              <p className="studio-hallway-hint__secondary">Click to preview</p>
            </>
          ) : (
            <>
              <p className="studio-hallway-hint__primary">Scroll or drag along the gallery</p>
              <p className="studio-hallway-hint__secondary">
                {tod ? tod.label : isDaylight ? "Daylight" : "Night session"}
              </p>
            </>
          )}
        </div>

        {/* Door reveal card */}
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
                {focusedDoorway.isExit
                  ? `Exit ${focusedDoorway.number} · Leaves RADARMe`
                  : focusedDoorway.entryKind === "wing"
                    ? `Wing ${focusedDoorway.number} · Two Doors`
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
                  {focusedDoorway.isExit
                    ? "Step Through & Leave"
                    : focusedDoorway.entryKind === "wing"
                      ? "Enter Two-Door Hallway"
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

      {/* Projected focus pill */}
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
            {focusedAnchor.kind === "door"
              ? focusedAnchor.isExit
                ? "Step Through →"
                : focusedAnchor.entryKind === "wing"
                  ? "Open Wing →"
                  : "Step Inside →"
              : `View Image #${focusedAnchor.number} →`}
          </span>
        </button>
      )}

      {/* Wall image detail sheet */}
      {activeFrame && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label={`Wall image ${activeFrame.number}`}
          className="studio-hallway-overlay"
        >
          <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--studio-accent-text)]">
                  {activeFrame.era} · #{activeFrame.number}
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
                aria-label="Close wall image"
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

      {/* Doorway entry sequence — the closing-door beat for the exit */}
      {enteringDoor && (
        <div
          role="status"
          aria-live="polite"
          className={`studio-hallway-transition ${
            enteringDoor.isExit ? "is-exit" : enteringDoor.route === "/radarmusic" ? "is-beam" : ""
          }`}
        >
          <div className="space-y-2">
            <p
              className="font-mono text-xs uppercase tracking-[0.24em]"
              style={{ color: enteringDoor.accentHex }}
            >
              {enteringDoor.isExit
                ? "The door closes behind you"
                : `Entering Room ${enteringDoor.number}`}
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
