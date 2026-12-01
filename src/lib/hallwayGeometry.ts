/**
 * RADARMe — Pure Hallway Architectural Geometry & Flyby Scheduling
 * ================================================================
 *
 * Pure functions only (zero THREE, zero DOM). Unit-tested via `node:test`.
 */

export interface ArcSpan {
  start: number;
  end: number;
  yBottom: number;
  yTop: number;
}

export interface ArcOpening {
  start: number;
  end: number;
  yBottom?: number;
  yTop?: number;
}

/**
 * Partition [0, 2*PI] into solid wall spans around rectangular openings
 * (doors on outer wall, windows on inner wall) with zero gaps or overlaps.
 */
export function computeWallArcSpans(
  wallHeight: number,
  openings: ArcOpening[],
  hasFloorHeader = true,
): ArcSpan[] {
  const sorted = [...openings].sort((a, b) => a.start - b.start);
  const spans: ArcSpan[] = [];
  let cursor = 0;

  for (const op of sorted) {
    const start = Math.max(0, Math.min(Math.PI * 2, op.start));
    const end = Math.max(start, Math.min(Math.PI * 2, op.end));
    if (start - cursor > 0.0015) {
      spans.push({ start: cursor, end: start, yBottom: 0, yTop: wallHeight });
    }
    const opBottom = op.yBottom ?? 0;
    const opTop = op.yTop ?? wallHeight;
    if (opBottom > 0.0015) {
      spans.push({ start, end, yBottom: 0, yTop: opBottom });
    }
    if (hasFloorHeader && wallHeight - opTop > 0.0015) {
      spans.push({ start, end, yBottom: opTop, yTop: wallHeight });
    }
    cursor = Math.max(cursor, end);
  }

  if (Math.PI * 2 - cursor > 0.0015) {
    spans.push({ start: cursor, end: Math.PI * 2, yBottom: 0, yTop: wallHeight });
  }

  return spans;
}

export interface BirdPassState {
  active: boolean;
  /** 0..1 progress across the pass */
  progress: number;
  /** Which flock pass index */
  passIndex: number;
}

/**
 * Birds are occasional, realistic background life visible only outside the
 * windows — never saturating every frame.
 *
 * Cycle length defaults to 26s: calm for the first 7.5s after mount, then a
 * 5.5s daylight flyby every 26s. Night (birdActivity <= 0.04) = off.
 */
export function computeBirdPassState(
  elapsedSec: number,
  birdActivity: number,
  cycleSec = 26,
  flyDurationSec = 5.5,
): BirdPassState {
  if (birdActivity <= 0.04 || elapsedSec < 0) {
    return { active: false, progress: 0, passIndex: 0 };
  }
  const passStart = 7.5;
  const passIndex = Math.floor(elapsedSec / cycleSec);
  const inCycle = elapsedSec - passIndex * cycleSec;
  if (inCycle >= passStart && inCycle <= passStart + flyDurationSec) {
    return {
      active: true,
      progress: Math.max(0, Math.min(1, (inCycle - passStart) / flyDurationSec)),
      passIndex,
    };
  }
  return { active: false, progress: 0, passIndex };
}

/**
 * Avoid 60Hz React state churn when projected focus-pill coordinates haven't
 * moved meaningfully on screen.
 */
export function shouldReportPillMove(
  prev: { x: number; y: number } | null,
  next: { x: number; y: number },
  thresholdPx = 2.5,
): boolean {
  if (!prev) return true;
  return Math.hypot(next.x - prev.x, next.y - prev.y) >= thresholdPx;
}
