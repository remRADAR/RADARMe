/**
 * RADARMe — Hallway Camera Math (WS-1)
 * ====================================
 *
 * The hallway is one-sided: every door and every wall image lives on the outer
 * wall. The camera therefore walks a lane biased toward the inner wall and
 * looks forward-and-outward, so the gallery wall fills the frame.
 *
 * Three camera behaviours are defined here:
 *
 *   walk      — travelling down the corridor, gallery wall on the right
 *   focus     — stopped in front of a door or frame, square to the wall
 *   lookBack  — turned around, facing the wall behind the visitor
 *
 * All pure functions. No THREE, no DOM.
 */

export const HALLWAY_R_OUTER = 18;
export const HALLWAY_R_INNER = 12.2;
export const HALLWAY_WALL_HEIGHT = 6.2;

/** Radius the camera walks at — balanced so both walls & multiple doors read ahead. */
export const HALLWAY_WALK_RADIUS = 13.75;

/** Eye height. */
export const HALLWAY_EYE_Y = 1.72;

/** Portrait phones sit slightly inward so the arched wall and doors stay framed. */
export const HALLWAY_WALK_RADIUS_MOBILE = 14.3;

export const HALLWAY_FRAME_Y = 2.05;
export const HALLWAY_FRAME_W = 1.42;
export const HALLWAY_FRAME_H = 2.12;

/** Yaw offset from tangent: gentle neutral forward angle down the curved gallery. */
export const HALLWAY_WALK_YAW = 0.34;
export const HALLWAY_WALK_YAW_MOBILE = 0.32;

export interface CameraPose {
  /** Angle around the ring. */
  th: number;
  /** Radius from the centre. */
  r: number;
  /** Yaw relative to the tangent: + toward the outer wall. */
  yaw: number;
  /** Eye height. */
  y: number;
  /** Pitch, radians. */
  pitch: number;
}

export type HallwayWallSide = "outer" | "inner";

export function isSmallScreenViewport(width: number, height: number): boolean {
  if (width <= 819) return true;
  if (height > width && width <= 1100) return true;
  if (width > height && height <= 500) return true;
  return false;
}

/** True when the viewport is a portrait phone — the tightest case. */
export function isPortraitPhone(width: number, height: number): boolean {
  return height > width && width <= 819;
}

export function getWalkRadius(isPortraitSmall: boolean): number {
  return isPortraitSmall ? HALLWAY_WALK_RADIUS_MOBILE : HALLWAY_WALK_RADIUS;
}

export function getWalkPose(th: number, isPortraitSmall: boolean): CameraPose {
  return {
    th,
    r: getWalkRadius(isPortraitSmall),
    yaw: isPortraitSmall ? HALLWAY_WALK_YAW_MOBILE : HALLWAY_WALK_YAW,
    y: HALLWAY_EYE_Y,
    pitch: -0.02,
  };
}

/**
 * Pose for standing square in front of an anchor on the outer wall.
 *
 * The camera backs off to a distance that frames the whole door or frame at
 * the current field of view, then looks straight at the wall.
 */
export function getFocusPose(
  targetTh: number,
  _side: HallwayWallSide,
  isPortraitSmall: boolean,
  currentTh: number,
): CameraPose {
  const nearestTh = currentTh + shortestAngleDelta(currentTh, targetTh);
  // Portrait needs more stand-off: narrower horizontal FOV.
  const standOff = isPortraitSmall ? 4.4 : 3.9;
  return {
    th: nearestTh,
    r: HALLWAY_R_OUTER - standOff,
    yaw: Math.PI / 2,
    y: isPortraitSmall ? 1.62 : 1.68,
    pitch: 0.02,
  };
}

/**
 * Pose for turning around to face the wall behind the visitor.
 *
 * This is the "look behind" face. It is a pure yaw rotation of the walk pose —
 * no translation, no new geometry — which is why it cannot crash: the camera
 * never leaves the corridor lane.
 */
export function getLookBackPose(th: number, isPortraitSmall: boolean): CameraPose {
  const walk = getWalkPose(th, isPortraitSmall);
  return {
    ...walk,
    yaw: walk.yaw - Math.PI,
    pitch: 0.0,
  };
}

/**
 * Wrap an angle into (-π, π].
 *
 * The hallway is a closed ring: walking past the last door must continue into
 * the first, not unwind a growing multiple of 2π. Every angle that leaves this
 * module is wrapped, so `currentTh` can never drift far from the ring and the
 * character can never "break" at the seam.
 */
export function wrapAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  let a = ((((angle + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  // Map -π to +π so the seam is single-valued.
  if (a <= -Math.PI + 1e-9) a = Math.PI;
  return a;
}

/** Shortest signed delta from `from` to `to`, in (-π, π]. */
export function shortestAngleDelta(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let diff = (((to - from) % twoPi) + twoPi) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  return diff;
}

/** Snap a target angle to the nearest anchor angle. */
export function snapToNearestAngle(target: number, angles: number[]): number {
  if (angles.length === 0) return target;
  let best = angles[0];
  let bestDist = Infinity;
  for (const a of angles) {
    const d = Math.abs(shortestAngleDelta(target, a));
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

/** Step to the next anchor angle in a direction. */
export function stepToAdjacentAngle(current: number, angles: number[], direction: 1 | -1): number {
  if (angles.length === 0) return current;
  const sorted = [...angles].sort((a, b) => a - b);
  const eps = 1e-4;

  if (direction === 1) {
    // Forward = increasing angle.
    for (const a of sorted) {
      if (shortestAngleDelta(current, a) > eps) return wrapAngle(a);
    }
    // Wrap around the ring to the first door — wrapped, never 2π past it.
    return wrapAngle(sorted[0]);
  }
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (shortestAngleDelta(current, sorted[i]) < -eps) return wrapAngle(sorted[i]);
  }
  // Wrap backwards around the ring to the last door.
  return wrapAngle(sorted[sorted.length - 1]);
}

/** Exponential follow damping with time constant `tau` (seconds). */
export function dampValue(current: number, target: number, dt: number, tau = 0.28): number {
  if (dt <= 0) return current;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
}

/**
 * Angle-aware damping.
 *
 * Damping `current` toward `target` as plain numbers is the hallway's worst
 * "break": across the ±π seam the shortest way round is through the seam, not
 * through zero. Walking from the last door to the first would spin the
 * character the long way round the entire hall. This damps along the SHORTEST
 * arc and re-wraps, so the turn is always the one the visitor asked for.
 */
export function dampAngle(current: number, target: number, dt: number, tau = 0.14): number {
  if (dt <= 0) return current;
  const alpha = 1 - Math.exp(-dt / tau);
  return wrapAngle(current + shortestAngleDelta(current, target) * alpha);
}

export function easeQuadOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c);
}

export function easeCubicOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

export function easeQuartOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv * inv;
}

export function easeExpoOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

/**
 * Per-component focus glide easing so tangential travel leads while the yaw
 * turn lags smoothly into alignment.
 */
export function interpolateFocusPose(
  from: CameraPose,
  to: CameraPose,
  progress: number,
): CameraPose {
  const t = Math.max(0, Math.min(1, progress));
  const kTh = easeQuartOut(t);
  const kYaw = easeQuadOut(t);
  const kOther = easeCubicOut(t);

  return {
    th: from.th + shortestAngleDelta(from.th, to.th) * kTh,
    yaw: from.yaw + shortestAngleDelta(from.yaw, to.yaw) * kYaw,
    r: from.r + (to.r - from.r) * kOther,
    y: from.y + (to.y - from.y) * kOther,
    pitch: from.pitch + (to.pitch - from.pitch) * kOther,
  };
}

/** Convert a cylindrical pose into world position and look-at target. */
export function poseToPositionAndLookAt(pose: CameraPose): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
} {
  const cosTh = Math.cos(pose.th);
  const sinTh = Math.sin(pose.th);
  const px = pose.r * cosTh;
  const py = pose.y;
  const pz = pose.r * sinTh;

  // Tangent forward (walking forward increases th).
  const tx = -sinTh;
  const tz = cosTh;
  // Outward radial normal.
  const nx = cosTh;
  const nz = sinTh;

  const cosYaw = Math.cos(pose.yaw);
  const sinYaw = Math.sin(pose.yaw);

  const dx = cosYaw * tx + sinYaw * nx;
  const dz = cosYaw * tz + sinYaw * nz;

  return {
    px,
    py,
    pz,
    lx: px + dx,
    ly: py + pose.pitch,
    lz: pz + dz,
  };
}

/**
 * Field of view for a viewport. Portrait phones get a wider vertical FOV so the
 * door still fits horizontally.
 */
export function fovForViewport(width: number, height: number): number {
  if (height > width) {
    const ratio = width / height;
    // 0.46 (very tall) → 78°, 0.75 → 66°
    return Math.round(62 + (0.75 - Math.min(0.75, ratio)) * 56);
  }
  return 62;
}
