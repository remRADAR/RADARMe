/**
 * RADARMe — Mochi Appearance Engine
 * =================================
 *
 * Mochi is the app's AI companion. It should look like it lives in the same
 * world as the hallway: dressed for the season, lit for the hour.
 *
 * The vendored Framer component only knows one outfit (Christmas, in December).
 * This module is the extra script the brief asks for: it derives a full
 * appearance — body fill, material, eye colour, outfit colours, snow, mood and
 * a greeting — from the visitor's real date and clock, and hands it to the
 * component as props.
 *
 * Pure functions only. No DOM, no React. Unit-testable.
 */

import { computeTimeOfDay, type DayPhase, type TimeOfDay } from "./timeOfDay";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Season = "spring" | "summer" | "autumn" | "winter";

export type MochiShape = "cube" | "pill" | "hex" | "sphere";
export type MochiEyes = "capsule" | "slant" | "dot" | "square";
export type MochiMaterial = "matte" | "satin" | "gloss";
export type MochiMood = "auto" | "watching" | "asleep" | "happy" | "wobbling";

export interface MochiAppearance {
  /** Body colour. */
  fill: string;
  /** Surface finish. */
  material: MochiMaterial;
  /** Eye colour; undefined lets the component pick light/dark automatically. */
  eyeColor?: string;
  /** Silhouette. */
  shape: MochiShape;
  /** Eye style. */
  eyes: MochiEyes;
  /** Outfit switch understood by the component. */
  season: "off" | "auto" | "christmas";
  /** Hat and scarf colour. */
  outfitColor: string;
  /** Pompom and scarf stripes. */
  outfitAccent: string;
  /** Snow particles. */
  snow: boolean;
  /** Starting mood. */
  mood: MochiMood;
  /** Seconds without input before it dozes off. */
  sleepAfter: number;
  /** Human label for the current look, e.g. "Winter · Night". */
  label: string;
  /** A short line Mochi says when it wakes. */
  greeting: string;
  /** The season and phase this appearance was derived from. */
  seasonKey: Season;
  phase: DayPhase;
}

/* ------------------------------------------------------------------ */
/* Season                                                              */
/* ------------------------------------------------------------------ */

/**
 * Meteorological seasons, northern hemisphere, by month.
 * December–February winter, March–May spring, June–August summer,
 * September–November autumn.
 */
export function seasonForDate(date: Date): Season {
  const m = date.getMonth(); // 0 = January
  if (m === 11 || m <= 1) return "winter";
  if (m <= 4) return "spring";
  if (m <= 7) return "summer";
  return "autumn";
}

export function seasonLabel(season: Season): string {
  return season.charAt(0).toUpperCase() + season.slice(1);
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

interface SeasonPalette {
  /** Body fill by phase band: night, dawn/dusk, day. */
  night: string;
  twilight: string;
  day: string;
  material: MochiMaterial;
  eye: string;
  outfit: string;
  accent: string;
  shape: MochiShape;
  eyes: MochiEyes;
  snow: boolean;
}

const PALETTES: Record<Season, SeasonPalette> = {
  spring: {
    night: "#2E3A46",
    twilight: "#C9B7D8",
    day: "#EAF3E4",
    material: "satin",
    eye: "#1F2A33",
    outfit: "#7FB069",
    accent: "#F6E7C1",
    shape: "pill",
    eyes: "capsule",
    snow: false,
  },
  summer: {
    night: "#1F2E3D",
    twilight: "#F2C48D",
    day: "#FDF3DC",
    material: "gloss",
    eye: "#1A2430",
    outfit: "#F2A65A",
    accent: "#FFF6E5",
    shape: "sphere",
    eyes: "dot",
    snow: false,
  },
  autumn: {
    night: "#2A211C",
    twilight: "#D98E5A",
    day: "#F3E3D0",
    material: "matte",
    eye: "#241A14",
    outfit: "#B5502F",
    accent: "#F0D9B5",
    shape: "hex",
    eyes: "slant",
    snow: false,
  },
  winter: {
    night: "#1B2430",
    twilight: "#9FB6CE",
    day: "#EDF2F7",
    material: "satin",
    eye: "#16202B",
    outfit: "#B5382F",
    accent: "#F3ECDD",
    shape: "cube",
    eyes: "capsule",
    snow: true,
  },
};

/* ------------------------------------------------------------------ */
/* Derivation                                                          */
/* ------------------------------------------------------------------ */

/** Which palette band a phase belongs to. */
function bandForPhase(phase: DayPhase): "night" | "twilight" | "day" {
  if (phase === "night") return "night";
  if (phase === "dawn" || phase === "dusk") return "twilight";
  return "day";
}

const GREETINGS: Record<Season, Record<"night" | "twilight" | "day", string>> = {
  spring: {
    night: "Still up? The hallway is quiet this late.",
    twilight: "Golden hour. Good time to walk the gallery.",
    day: "Morning light suits the corridor.",
  },
  summer: {
    night: "Warm night. The city lights are on outside.",
    twilight: "Long evening light — the windows are worth a look.",
    day: "Bright one today. The glass is doing its work.",
  },
  autumn: {
    night: "Late. The gallery keeps the lights low for you.",
    twilight: "Amber hour. The wall images read warmer now.",
    day: "Cool light today — good for looking closely.",
  },
  winter: {
    night: "Cold outside. The corridor is warm.",
    twilight: "Blue hour. Watch the windows.",
    day: "Low winter sun through the glass.",
  },
};

/**
 * Derive Mochi's full appearance from a date.
 *
 * The body colour follows the season and the light; the material follows the
 * season's mood; the outfit is worn in winter and at the year's turn; the
 * sleep timer shortens at night so the figure settles down with the building.
 */
export function appearanceForDate(date: Date = new Date()): MochiAppearance {
  const season = seasonForDate(date);
  const palette = PALETTES[season];
  const tod: TimeOfDay = computeTimeOfDay(date);
  const band = bandForPhase(tod.phase);

  const fill = palette[band];

  // Winter wears the outfit; so does the last week of November (the turn).
  const month = date.getMonth();
  const day = date.getDate();
  const wearsOutfit = season === "winter" || (month === 10 && day >= 24);

  // At night Mochi settles faster; by day it stays alert.
  const sleepAfter = band === "night" ? 45 : band === "twilight" ? 90 : 150;

  return {
    fill,
    material: palette.material,
    eyeColor: palette.eye,
    shape: palette.shape,
    eyes: palette.eyes,
    season: wearsOutfit ? "auto" : "off",
    outfitColor: palette.outfit,
    outfitAccent: palette.accent,
    snow: wearsOutfit && palette.snow,
    mood: "auto",
    sleepAfter,
    label: `${seasonLabel(season)} · ${tod.phase.charAt(0).toUpperCase()}${tod.phase.slice(1)}`,
    greeting: GREETINGS[season][band],
    seasonKey: season,
    phase: tod.phase,
  };
}

/**
 * The props object the vendored Mochi component expects.
 *
 * Kept separate from `MochiAppearance` so the appearance stays a plain data
 * description that other surfaces (the chat header, the settings panel) can
 * read without knowing the component's prop shape.
 */
export function toMochiProps(appearance: MochiAppearance) {
  return {
    shape: appearance.shape,
    eyes: appearance.eyes,
    fill: appearance.fill,
    material: appearance.material,
    mood: appearance.mood,
    motion: {
      follow: 60,
      range: 45,
      bounce: 40,
      glances: true,
      blink: true,
      sleep: appearance.sleepAfter,
      tap: true,
      scroll: true,
      entrance: "wake" as const,
    },
    styling: {
      eyeColor: appearance.eyeColor,
      shadow: true,
      align: "center" as const,
    },
    outfit: {
      season: appearance.season,
      color: appearance.outfitColor,
      accent: appearance.outfitAccent,
      snow: appearance.snow,
    },
    labels: {
      altText: `Mochi, the RADARMe assistant — ${appearance.label}`,
    },
  };
}

/** Milliseconds until the next appearance change (season or phase boundary). */
export function msUntilNextChange(date: Date = new Date()): number {
  const now = date.getTime();
  const next = new Date(date);
  // Re-evaluate on the next quarter hour; cheap and always correct.
  next.setMinutes(next.getMinutes() + (15 - (next.getMinutes() % 15)), 0, 0);
  return Math.max(60_000, next.getTime() - now);
}
