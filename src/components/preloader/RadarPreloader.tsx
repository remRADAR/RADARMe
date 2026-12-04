import { useEffect, useRef, useState } from "react";

/**
 * RadarPreloader — the remRADAR / RADARSite logo preloader.
 * =======================================================
 *
 * Ported from the marketing site's `LogoPreloader` (PageTransition) so the
 * RADARMe app and the RADARSite open with the exact same beat: the mark rises
 * in from below, holds for a breath, then lifts out while the field fades.
 *
 * It is the same component in two places:
 *
 *   - `variant="app"`   — the application boot screen (replaces the old moon
 *                         welcome animation).
 *   - `variant="room"`  — the threshold preloader that carries the visitor
 *                         from the hallway through a door into a room, so the
 *                         corridor is never flashed back into view.
 *
 * Both are `pointer-events-none` from the first paint (a preloader must never
 * trap input) and both have a hard fail-safe so a stalled asset can never
 * leave the app covered.
 */

export interface RadarPreloaderProps {
  /** `app` covers the whole boot; `room` is the door threshold. */
  variant?: "app" | "room";
  /** Fired once the overlay has fully exited. */
  onComplete?: () => void;
  /** How long the mark holds before lifting out. */
  holdMs?: number;
  /** Optional destination label, e.g. the room name being entered. */
  label?: string;
}

const EXIT_MS = 700;
const EASE = "cubic-bezier(.7,.2,.2,1)";

export function RadarPreloader({
  variant = "app",
  onComplete,
  holdMs,
  label,
}: RadarPreloaderProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  const hold = holdMs ?? (variant === "app" ? 1600 : 620);
  const isRoom = variant === "room";

  useEffect(() => {
    const overlay = overlayRef.current;
    const mark = markRef.current;
    if (!overlay || !mark) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      // Still honour the beat, just without the travel.
      overlay.style.opacity = "1";
      const done = window.setTimeout(
        () => {
          overlay.style.opacity = "0";
          setGone(true);
          onComplete?.();
        },
        Math.min(hold, 420),
      );
      return () => window.clearTimeout(done);
    }

    // Start closed, then rise in on the next frame.
    const raf = requestAnimationFrame(() => {
      mark.style.transform = "translateY(0)";
      mark.style.opacity = "1";
    });

    const exit = window.setTimeout(() => {
      mark.style.transform = isRoom ? "translateY(-40px)" : "translateY(-80px)";
      mark.style.opacity = "0";
      overlay.style.opacity = "0";
    }, hold);

    const done = window.setTimeout(() => {
      setGone(true);
      onComplete?.();
    }, hold + EXIT_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(exit);
      window.clearTimeout(done);
    };
  }, [hold, isRoom, onComplete]);

  if (gone) return null;

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-label="Loading"
      aria-live="polite"
      data-testid={isRoom ? "radar-room-preloader" : "radar-app-preloader"}
      className={`radar-preloader radar-preloader--${variant}`}
      style={{ transition: `opacity ${EXIT_MS}ms ${EASE}` }}
    >
      <div
        ref={markRef}
        className="radar-preloader__mark"
        style={{
          transform: `translateY(${isRoom ? "40px" : "80px"})`,
          opacity: 0,
          transition: `transform 700ms ${EASE}, opacity 700ms ${EASE}`,
          willChange: "transform, opacity",
        }}
      >
        <picture>
          <source srcSet="/media/brand/stay-aktiv-mark.webp" type="image/webp" />
          <img
            src="/media/brand/app-icon-512.png"
            alt=""
            aria-hidden="true"
            width={418}
            height={445}
            decoding="sync"
            loading="eager"
            fetchPriority="high"
            draggable={false}
            className="radar-preloader__logo"
          />
        </picture>
        <span className="radar-preloader__caption">{label ? label : "Loading"}</span>
        <span className="radar-preloader__bar" aria-hidden="true">
          <span className="radar-preloader__bar-fill" />
        </span>
      </div>
    </div>
  );
}

export default RadarPreloader;
