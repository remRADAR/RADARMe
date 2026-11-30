export const HALLWAY_R_OUTER = 18;
export const HALLWAY_R_INNER = 12.2;
export const HALLWAY_WALL_HEIGHT = 6.2;
export const HALLWAY_SLOT_COUNT = 36;
export const HALLWAY_INNER_COUNT = 24;
export const HALLWAY_STEP_ANGLE = (2 * Math.PI) / HALLWAY_SLOT_COUNT;
export const HALLWAY_WALK_OFFSET_DESKTOP = 0.14;
export const HALLWAY_WALK_OFFSET_PORTRAIT = 0.14 + 0.9 * HALLWAY_STEP_ANGLE;
export const HALLWAY_FRAME_Y = 1.98;
export const HALLWAY_FRAME_W = 1.38;
export const HALLWAY_FRAME_H = 1.84;

export interface CameraPose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

export type HallwayWallSide = "outer" | "inner";

export function getWalkOffset(isPortraitSmall: boolean): number {
  return isPortraitSmall ? HALLWAY_WALK_OFFSET_PORTRAIT : HALLWAY_WALK_OFFSET_DESKTOP;
}

export function getWalkPose(th: number, isPortraitSmall: boolean): CameraPose {
  if (isPortraitSmall) {
    return {
      th,
      r: 15.4,
      yaw: -0.42,
      y: 1.9,
      pitch: -0.1,
    };
  }
  return {
    th,
    r: 15.6,
    yaw: -0.3,
    y: 1.92,
    pitch: -0.12,
  };
}

export function getFocusPose(
  targetTh: number,
  side: HallwayWallSide,
  isPortraitSmall: boolean,
  currentTh: number,
): CameraPose {
  const nearestTh = currentTh + shortestAngleDelta(currentTh, targetTh);
  const offsetDist = isPortraitSmall ? 5.15 : 4.26;
  const focusY = isPortraitSmall ? HALLWAY_FRAME_Y - 0.95 : HALLWAY_FRAME_Y - 0.48;

  if (side === "outer") {
    return {
      th: nearestTh,
      r: HALLWAY_R_OUTER - offsetDist,
      yaw: Math.PI / 2,
      y: focusY,
      pitch: 0,
    };
  }
  return {
    th: nearestTh,
    r: HALLWAY_R_INNER + offsetDist,
    yaw: -Math.PI / 2,
    y: focusY,
    pitch: 0,
  };
}

/** Shortest signed angular delta in [-PI, PI] from `from` to `to`. */
export function shortestAngleDelta(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let diff = (((to - from) % twoPi) + twoPi) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  return diff;
}

/** Snap target angle to the next discrete corridor slot along the passage. */
export function snapSlotAngle(
  currentTarget: number,
  direction: 1 | -1,
  walkOffset: number,
  step = HALLWAY_STEP_ANGLE,
): number {
  const slotIndex = Math.round((currentTarget - walkOffset) / step) - direction;
  return slotIndex * step + walkOffset;
}

/** Exponential follow damping with time constant `tau` (seconds). */
export function dampValue(current: number, target: number, dt: number, tau = 0.36): number {
  if (dt <= 0) return current;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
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
 * Per-component focus glide easing so tangential camera travel leads
 * while the yaw turn lags smoothly into alignment.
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
    th: from.th + (to.th - from.th) * kTh,
    yaw: from.yaw + shortestAngleDelta(from.yaw, to.yaw) * kYaw,
    r: from.r + (to.r - from.r) * kOther,
    y: from.y + (to.y - from.y) * kOther,
    pitch: from.pitch + (to.pitch - from.pitch) * kOther,
  };
}

/** Convert a cylindrical studio pose into world position and look-at target. */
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

  // Tangent forward (walking forward decreases th)
  const tx = sinTh;
  const tz = -cosTh;
  // Outward radial normal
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

export function isSmallScreenViewport(width: number, height: number): boolean {
  if (width <= 819) return true;
  if (height > width && width <= 1100) return true;
  if (width > height && height <= 500) return true;
  return false;
}
