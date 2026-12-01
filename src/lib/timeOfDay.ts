/**
 * RADARMe — Time of Day Engine (WS-1)
 * ===================================
 *
 * The hallway is not a theme toggle. It is a place with a clock. The exterior
 * sky, the sun angle, the colour temperature of the light, the number of birds
 * in the air and the density of city lights all derive from the visitor's real
 * local time.
 *
 * Pure functions only — no DOM, no THREE. This is unit-testable and is the
 * single source of truth for "what time is it in the building".
 */

export type DayPhase = "dawn" | "morning" | "midday" | "afternoon" | "dusk" | "night";

export interface TimeOfDay {
  /** Local hour as a float, 0–24. */
  hour: number;
  phase: DayPhase;
  /** 0 = full night, 1 = full day. Drives every light in the scene. */
  daylight: number;
  /** Sun elevation in radians. Negative below the horizon. */
  sunElevation: number;
  /** Sun azimuth in radians, 0 = east, PI/2 = south. */
  sunAzimuth: number;
  /** 0–1. How many birds are in the air. */
  birdActivity: number;
  /** 0–1. How strongly the city lights read through the glass. */
  cityLightIntensity: number;
  /** 0–1. Warmth of the interior light (0 cool, 1 warm). */
  warmth: number;
  /** Human label, e.g. "18:42 · Dusk". */
  label: string;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Smooth 0→1 ramp between two edges. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function phaseForHour(hour: number): DayPhase {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5) return "night";
  if (h < 7) return "dawn";
  if (h < 11) return "morning";
  if (h < 15) return "midday";
  if (h < 18) return "afternoon";
  if (h < 20) return "dusk";
  return "night";
}

/**
 * Daylight curve. Sunrise ~06:00, sunset ~19:00, with a soft civil-twilight
 * shoulder on both sides so the transition never snaps.
 */
export function daylightForHour(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const rise = smoothstep(5.2, 7.4, h);
  const set = 1 - smoothstep(17.6, 19.8, h);
  return clamp01(Math.min(rise, set));
}

export function computeTimeOfDay(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const daylight = daylightForHour(hour);
  const phase = phaseForHour(hour);

  // Sun arc: rises in the east at 06:00, peaks at 13:00, sets in the west at 19:00.
  const dayProgress = clamp01((hour - 6) / 13);
  const sunElevation = Math.sin(dayProgress * Math.PI) * (Math.PI / 3) - (1 - daylight) * 0.35;
  const sunAzimuth = Math.PI * dayProgress;

  // Birds fly in daylight, most at dawn and late afternoon.
  const dawnPeak = Math.exp(-Math.pow((hour - 6.6) / 1.5, 2));
  const duskPeak = Math.exp(-Math.pow((hour - 17.8) / 1.8, 2));
  const middayBase = daylight * 0.45;
  const birdActivity = clamp01(middayBase + dawnPeak * 0.9 + duskPeak * 0.75) * (daylight > 0.05 ? 1 : 0);

  // City lights: strongest at night, a warm glow at dusk.
  const cityLightIntensity = clamp01(1 - daylight * 1.15) * 0.9 + smoothstep(17, 20, hour) * 0.1;

  // Interior warmth: golden at dawn/dusk, neutral at midday, cool at night.
  const goldenHour = Math.max(
    Math.exp(-Math.pow((hour - 6.8) / 1.4, 2)),
    Math.exp(-Math.pow((hour - 18.2) / 1.6, 2)),
  );
  const warmth = clamp01(goldenHour * 0.85 + (1 - daylight) * 0.15);

  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const phaseLabel = phase.charAt(0).toUpperCase() + phase.slice(1);

  return {
    hour,
    phase,
    daylight,
    sunElevation,
    sunAzimuth,
    birdActivity,
    cityLightIntensity,
    warmth,
    label: `${hh}:${mm} · ${phaseLabel}`,
  };
}

/** Sky gradient stops for the exterior backdrop at a given time of day. */
export function skyGradient(tod: TimeOfDay): { top: string; mid: string; horizon: string; ground: string } {
  const d = tod.daylight;
  const w = tod.warmth;

  // Night → dawn/dusk → day, interpolated in sRGB hex.
  const night = { top: "#05070f", mid: "#0b1224", horizon: "#1b2440", ground: "#0a0d16" };
  const golden = { top: "#2b3f6b", mid: "#8a6a8f", horizon: "#f0a06a", ground: "#3a2a2a" };
  const day = { top: "#2f6fc4", mid: "#7fb8ee", horizon: "#dceeff", ground: "#c9d8e4" };

  const mix = (a: string, b: string, t: number) => mixHex(a, b, t);

  const base = {
    top: mix(night.top, day.top, d),
    mid: mix(night.mid, day.mid, d),
    horizon: mix(night.horizon, day.horizon, d),
    ground: mix(night.ground, day.ground, d),
  };

  // Golden hour pushes the horizon warm without washing out the zenith.
  const gw = w * (1 - Math.abs(d - 0.5) * 1.2);
  return {
    top: mix(base.top, golden.top, gw * 0.5),
    mid: mix(base.mid, golden.mid, gw * 0.6),
    horizon: mix(base.horizon, golden.horizon, gw * 0.85),
    ground: mix(base.ground, golden.ground, gw * 0.5),
  };
}

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const k = clamp01(t);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * k);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * k);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * k);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
