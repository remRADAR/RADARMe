import { useEffect, useRef, useState } from "react";

export interface RadarSitePreloaderProps {
  /** Exact loader copy from RADARSite, or a room-specific continuation of it. */
  label?: string;
  /** Optional room/page context shown below the approved site loader copy. */
  detail?: string;
  /** Controls whether the loader covers the app. */
  visible: boolean;
  /** Keeps the overlay mounted briefly while the exit transition completes. */
  minVisibleMs?: number;
}

/**
 * RADARMe port of RADARSite's route loading UI.
 *
 * RADARSite deliberately uses a restrained, centered paper/ink loader rather
 * than the retired brand-opening video. Keeping this as a small shared React
 * component lets the same signal appear for route loads and 3D room entry.
 */
export function RadarSitePreloader({
  label = "Loading RADAR Studio…",
  detail,
  visible,
  minVisibleMs = 0,
}: RadarSitePreloaderProps) {
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(visible);
  const [exiting, setExiting] = useState(false);
  const shownAt = useRef<number | null>(visible ? Date.now() : null);
  const hideTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (hideTimer.current !== undefined) window.clearTimeout(hideTimer.current);

    if (visible) {
      shownAt.current ??= Date.now();
      setPresent(true);
      setExiting(false);
      return;
    }

    const elapsed = shownAt.current === null ? 0 : Date.now() - shownAt.current;
    const wait = Math.max(0, minVisibleMs - elapsed);
    setExiting(true);
    hideTimer.current = window.setTimeout(() => {
      setPresent(false);
      setExiting(false);
      shownAt.current = null;
    }, wait + 180);

    return () => {
      if (hideTimer.current !== undefined) window.clearTimeout(hideTimer.current);
    };
  }, [minVisibleMs, visible]);

  useEffect(
    () => () => {
      if (hideTimer.current !== undefined) window.clearTimeout(hideTimer.current);
    },
    [],
  );

  // Keep the SSR document usable when the client bundle is unavailable
  // offline. The loader appears immediately after hydration in normal use.
  if (!mounted || !present) return null;

  return (
    <div
      className={`radar-site-preloader${exiting ? " is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="radar-site-preloader"
    >
      <div className="radar-site-preloader__brand" aria-hidden="true">
        <img
          src="/media/brand/stay-aktiv-wordmark.svg"
          alt=""
          width={280}
          height={96}
          decoding="async"
        />
        <span className="radar-site-preloader__pulse" />
      </div>
      <div className="radar-site-preloader__copy">
        <p>{label}</p>
        {detail ? <span>{detail}</span> : null}
      </div>
    </div>
  );
}

export default RadarSitePreloader;
