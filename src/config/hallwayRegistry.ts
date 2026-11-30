import type { HallwayWallSide } from "@/lib/hallwayMath";

export type RoomRoutePath =
  | "/radarmusic"
  | "/market"
  | "/media"
  | "/motherland"
  | "/hub"
  | "/intelligence"
  | "/profile"
  | "/settings";

export interface StudioDoorway {
  id: string;
  kind: "doorway";
  number: string;
  title: string;
  subtitle: string;
  description: string;
  route: RoomRoutePath;
  subRooms: Array<{ label: string; to: string }>;
  side: HallwayWallSide;
  angle: number;
  accentHex: string;
}

export interface StudioWindowBay {
  id: string;
  kind: "window";
  slotIndex: number;
  angle: number;
  width: number;
  height: number;
  sillY: number;
  label: string;
}

export interface StudioWallFramePlaceholder {
  id: string;
  kind: "frame";
  number: string;
  title: string;
  artist: string;
  era: string;
  note: string;
  side: HallwayWallSide;
  angle: number;
  imageUrl?: string;
}

export type HallwayAnchor = StudioDoorway | StudioWallFramePlaceholder;

/**
 * Six evenly spaced open outside windows along the outer curved studio wall.
 * Each bay opens through the outer wall to expose the live day/night exterior sky,
 * distant horizon silhouette, white billowing drapes, and floor light shafts.
 */
export const STUDIO_WINDOWS: StudioWindowBay[] = Array.from({ length: 6 }, (_, index) => ({
  id: `window-${index + 1}`,
  kind: "window",
  slotIndex: index * 6 + 3,
  angle: ((index * 6 + 3) * (2 * Math.PI)) / 36,
  width: 2.55,
  height: 3.1,
  sillY: 0.9,
  label: `East Studio Bay 0${index + 1}`,
}));

/**
 * Architectural doorways placed along the inner & outer corridor walls.
 * Entering any doorway triggers the door-entry sequence and routes into
 * the corresponding RADARMe room (which connects further to its sub-rooms).
 */
export const STUDIO_DOORWAYS: StudioDoorway[] = [
  {
    id: "door-radarmusic",
    kind: "doorway",
    number: "01",
    title: "RADARMusic",
    subtitle: "Control Room · Releases & Live Signal",
    description:
      "Step inside the studio workspace for releases, live chart momentum, distribution, and playlist routing.",
    route: "/radarmusic",
    subRooms: [
      { label: "Submit Release", to: "/hub/distribution" },
      { label: "Artist Roster", to: "/network/artists" },
      { label: "Listening Routes", to: "/network/playlists" },
    ],
    side: "outer",
    angle: (0 * (2 * Math.PI)) / 36,
    accentHex: "#D8AE5E",
  },
  {
    id: "door-media",
    kind: "doorway",
    number: "02",
    title: "Media & Broadcast",
    subtitle: "Press Room · Magazine & RADAR TV",
    description:
      "Live ecosystem broadcasts, editorial features, artist spotlights, and long-form culture.",
    route: "/media",
    subRooms: [
      { label: "Magazine", to: "/network/magazine" },
      { label: "RADAR TV", to: "/network/tv" },
      { label: "Discovery", to: "/network/discovery" },
    ],
    side: "inner",
    angle: (3.5 * (2 * Math.PI)) / 24,
    accentHex: "#7FC8F8",
  },
  {
    id: "door-motherland",
    kind: "doorway",
    number: "03",
    title: "MOTHERLand",
    subtitle: "The Lounge · Community & Events",
    description:
      "A warmer room for mentorship circles, creative feeds, challenges, and live studio gatherings.",
    route: "/motherland",
    subRooms: [
      { label: "Community Feed", to: "/motherland/feed" },
      { label: "Events", to: "/motherland/events" },
      { label: "Mentorship", to: "/motherland/mentorship" },
    ],
    side: "outer",
    angle: (12 * (2 * Math.PI)) / 36,
    accentHex: "#E39B8D",
  },
  {
    id: "door-market",
    kind: "doorway",
    number: "04",
    title: "RADARStore",
    subtitle: "Gallery Annex · Services & Passes",
    description:
      "Browse artist services, release campaigns, order history, wallet activity, and event passes.",
    route: "/market",
    subRooms: [
      { label: "Service Catalogue", to: "/hub" },
      { label: "Orders & Wallet", to: "/hub/orders" },
      { label: "Free Events", to: "/motherland/events" },
    ],
    side: "inner",
    angle: (11.5 * (2 * Math.PI)) / 24,
    accentHex: "#E7C476",
  },
  {
    id: "door-hub",
    kind: "doorway",
    number: "05",
    title: "RADARHub",
    subtitle: "Executive Suite · Business Engine",
    description:
      "Distribution, playlist pitching, marketing campaigns, career planning, and creator support.",
    route: "/hub",
    subRooms: [
      { label: "Distribution", to: "/hub/distribution" },
      { label: "Playlist Pitch", to: "/hub/playlist-pitch" },
      { label: "Career Planner", to: "/hub/career-planner" },
    ],
    side: "outer",
    angle: (24 * (2 * Math.PI)) / 36,
    accentHex: "#D8AE5E",
  },
  {
    id: "door-intelligence",
    kind: "doorway",
    number: "06",
    title: "RADARMatrix",
    subtitle: "Acoustic Lab · AI Career Intelligence",
    description:
      "Immersive intelligence room for strategy chat, opportunity matching, goals, and release timelines.",
    route: "/intelligence",
    subRooms: [
      { label: "Ask RADAR Chat", to: "/intelligence/chat" },
      { label: "Opportunities", to: "/intelligence/opportunities" },
      { label: "Planner", to: "/intelligence/planner" },
    ],
    side: "inner",
    angle: (19.5 * (2 * Math.PI)) / 24,
    accentHex: "#6EE7B7",
  },
  {
    id: "door-profile",
    kind: "doorway",
    number: "07",
    title: "Artist Suite",
    subtitle: "Private Studio · Profile & Preferences",
    description:
      "Manage your artist identity, signal preferences, notifications, and device daylight sync.",
    route: "/profile",
    subRooms: [
      { label: "Preferences", to: "/settings" },
      { label: "Notifications", to: "/notifications" },
      { label: "Search", to: "/search" },
    ],
    side: "outer",
    angle: (30 * (2 * Math.PI)) / 36,
    accentHex: "#C4B5FD",
  },
];

/**
 * Wall frame slots reserved for the upcoming Hall of Music Icons redesign.
 * These render as clean architectural studio frames along the corridor walls
 * (skipping window bays and doorway slots) and can be swapped in the next build phase.
 */
const WINDOW_SLOTS = new Set(STUDIO_WINDOWS.map((w) => w.slotIndex));
const OUTER_DOOR_SLOTS = new Set([0, 12, 24, 30]);
const INNER_DOOR_SLOTS = new Set([3, 11, 19]);

const PLACEHOLDER_RELEASES = [
  {
    title: "Lagos Sessions · Vol. I",
    artist: "Hall of Icons (Slot Ready)",
    era: "STUDIO ARCHIVE · 01",
    imageUrl: "/media/radar-assets/artist-spotlight.jpg",
  },
  {
    title: "Tape Loop Study",
    artist: "Hall of Icons (Slot Ready)",
    era: "STUDIO ARCHIVE · 02",
    imageUrl: "/media/radar-assets/magazine-interview.jpg",
  },
  {
    title: "Live Room · Midnight",
    artist: "Hall of Icons (Slot Ready)",
    era: "STUDIO ARCHIVE · 03",
    imageUrl: "/media/radar-assets/playlist-lagos-live.jpg",
  },
  {
    title: "Master Pressing · 180g",
    artist: "Hall of Icons (Slot Ready)",
    era: "STUDIO ARCHIVE · 04",
    imageUrl: "/media/radar-assets/release-vinyl.jpg",
  },
];

export const STUDIO_WALL_FRAMES: StudioWallFramePlaceholder[] = (() => {
  const frames: StudioWallFramePlaceholder[] = [];
  let frameCounter = 1;

  for (let s = 0; s < 36; s += 2) {
    if (WINDOW_SLOTS.has(s) || WINDOW_SLOTS.has(s - 1) || WINDOW_SLOTS.has(s + 1)) continue;
    if (OUTER_DOOR_SLOTS.has(s)) continue;
    const sample = PLACEHOLDER_RELEASES[(frameCounter - 1) % PLACEHOLDER_RELEASES.length];
    frames.push({
      id: `frame-outer-${s}`,
      kind: "frame",
      number: String(frameCounter).padStart(2, "0"),
      title: sample.title,
      artist: sample.artist,
      era: sample.era,
      note: "Reserved architectural studio frame — scheduled for the Hall of Music Icons redesign.",
      side: "outer",
      angle: (s * (2 * Math.PI)) / 36,
      imageUrl: sample.imageUrl,
    });
    frameCounter++;
  }

  for (let k = 0; k < 24; k += 2) {
    if (INNER_DOOR_SLOTS.has(k)) continue;
    const sample = PLACEHOLDER_RELEASES[(frameCounter - 1) % PLACEHOLDER_RELEASES.length];
    frames.push({
      id: `frame-inner-${k}`,
      kind: "frame",
      number: String(frameCounter).padStart(2, "0"),
      title: sample.title,
      artist: sample.artist,
      era: sample.era,
      note: "Reserved architectural studio frame — scheduled for the Hall of Music Icons redesign.",
      side: "inner",
      angle: ((k + 0.5) * (2 * Math.PI)) / 24,
      imageUrl: sample.imageUrl,
    });
    frameCounter++;
  }

  return frames;
})();

export const ALL_HALLWAY_ANCHORS: HallwayAnchor[] = [...STUDIO_DOORWAYS, ...STUDIO_WALL_FRAMES];
