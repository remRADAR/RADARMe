import type { HallwayWallSide } from "@/lib/hallwayMath";

export type RoomRoutePath =
  | "/radarmusic"
  | "/market"
  | "/media"
  | "/motherland"
  | "/hub"
  | "/hub/distribution"
  | "/intelligence"
  | "/profile"
  | "/settings";

export interface BranchDoorDestination {
  id: string;
  tag: string;
  label: string;
  subtitle: string;
  description: string;
  accentHex: string;
  to?: string;
  externalUrl?: string;
  subLinks?: Array<{ label: string; to: string }>;
}

export interface StudioDoorway {
  id: string;
  kind: "doorway";
  entryKind: "room" | "wing";
  number: string;
  title: string;
  signLabel: string;
  subtitle: string;
  description: string;
  route?: RoomRoutePath;
  subRooms: Array<{ label: string; to: string; externalUrl?: string }>;
  branchDoors?: [BranchDoorDestination, BranchDoorDestination];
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
 * Four primary architectural Doorways/Wings along the curved Music Studio Hallway:
 * 01. RADARMusic Distribution Services (opens directly to /radarmusic room)
 * 02. RADARStore and Hub (opens a twin-door hallway -> Store, Submissions)
 * 03. The MotherLand Hall (opens directly to /motherland room)
 * 04. The RADAR (opens a twin-door hallway -> On The RADAR [radarcharts.net], The RADARRoom [room])
 */
export const STUDIO_DOORWAYS: StudioDoorway[] = [
  {
    id: "door-radarmusic-distribution",
    kind: "doorway",
    entryKind: "room",
    number: "01",
    title: "RADARMusic Distribution Services",
    signLabel: "RADARMusic\nDistribution Services",
    subtitle: "Studio Room · Releases & Distribution",
    description:
      "Step inside RADARMusic Distribution Services for global DSP release delivery, live signal momentum, and playlist routing.",
    route: "/radarmusic",
    subRooms: [
      { label: "Submit Release", to: "/hub/distribution" },
      { label: "Artist Roster", to: "/network/artists" },
      { label: "Listening Routes", to: "/network/playlists" },
    ],
    side: "outer",
    angle: (0 * (2 * Math.PI)) / 36,
    accentHex: "#FFFFFF",
  },
  {
    id: "door-store-and-hub",
    kind: "doorway",
    entryKind: "wing",
    number: "02",
    title: "RADARStore and Hub",
    signLabel: "RADARStore & Hub\n2-Door Hallway",
    subtitle: "Hallway → Store · Submissions",
    description:
      "Enter this wing hallway pointing directly to two dedicated studio doors: Store and Submissions.",
    subRooms: [
      { label: "Door A · Store", to: "/market" },
      { label: "Door B · Submissions", to: "/hub/distribution" },
    ],
    branchDoors: [
      {
        id: "wing-store",
        tag: "Door A · Store",
        label: "Store",
        subtitle: "RADARStore · Services, Merch & Passes",
        description:
          "Browse official artist growth campaigns, studio services, orders, wallet balance, and live event passes.",
        accentHex: "#FFFFFF",
        to: "/market",
        subLinks: [
          { label: "Service Catalogue", to: "/hub" },
          { label: "Orders & Wallet", to: "/hub/orders" },
        ],
      },
      {
        id: "wing-submissions",
        tag: "Door B · Submissions",
        label: "Submissions",
        subtitle: "RADARHub · Distribution & Playlist Pitching",
        description:
          "Submit new releases for global distribution, pitch tracks to curated playlists, and launch promotional briefs.",
        accentHex: "#7FC8F8",
        to: "/hub/distribution",
        subLinks: [
          { label: "Playlist Pitch", to: "/hub/playlist-pitch" },
          { label: "Marketing Hub", to: "/hub" },
        ],
      },
    ],
    side: "inner",
    angle: (4.5 * (2 * Math.PI)) / 24,
    accentHex: "#FFFFFF",
  },
  {
    id: "door-motherland-hall",
    kind: "doorway",
    entryKind: "room",
    number: "03",
    title: "The MotherLand Hall",
    signLabel: "The MotherLand\nHall",
    subtitle: "Community Hall · Gatherings & Mentorship",
    description:
      "Enter The MotherLand Hall for community conversations, live gatherings, challenges, and creator mentorship circles.",
    route: "/motherland",
    subRooms: [
      { label: "Community Feed", to: "/motherland/feed" },
      { label: "Events", to: "/motherland/events" },
      { label: "Mentorship", to: "/motherland/mentorship" },
    ],
    side: "outer",
    angle: (12 * (2 * Math.PI)) / 36,
    accentHex: "#22C55E",
  },
  {
    id: "door-the-radar",
    kind: "doorway",
    entryKind: "wing",
    number: "04",
    title: "The RADAR",
    signLabel: "The RADAR\n2-Door Hallway",
    subtitle: "Hallway → On The RADAR · The RADARRoom",
    description:
      "Step down The RADAR corridor pointing to two doors: On The RADAR (radarcharts.net) and The RADARRoom.",
    subRooms: [
      { label: "On The RADAR", to: "/media", externalUrl: "https://www.radarcharts.net" },
      { label: "The RADARRoom", to: "/media" },
    ],
    branchDoors: [
      {
        id: "wing-on-the-radar",
        tag: "Door A · External Network",
        label: "On The RADAR",
        subtitle: "RADARCharts · www.radarcharts.net",
        description:
          "Cross through to the official On The RADAR charts and global independent music rankings portal at www.radarcharts.net.",
        accentHex: "#7FC8F8",
        externalUrl: "https://www.radarcharts.net",
      },
      {
        id: "wing-radarroom",
        tag: "Door B · Studio Room",
        label: "The RADARRoom",
        subtitle: "Editorial Studio · Broadcasts & Intelligence",
        description:
          "Enter The RADARRoom for live editorial broadcasts, RADAR Magazine, RADAR TV sessions, and artist discovery.",
        accentHex: "#6EE7B7",
        to: "/media",
        subLinks: [
          { label: "RADAR TV", to: "/network/tv" },
          { label: "Intelligence", to: "/intelligence" },
        ],
      },
    ],
    side: "inner",
    angle: (16.5 * (2 * Math.PI)) / 24,
    accentHex: "#7FC8F8",
  },
];

/**
 * Wall frame slots reserved for the upcoming Hall of Music Icons redesign.
 * Skips every window bay and doorway slot cleanly.
 */
const WINDOW_SLOTS = new Set(STUDIO_WINDOWS.map((w) => w.slotIndex));
const OUTER_DOOR_SLOTS = new Set([0, 12]);
const INNER_DOOR_SLOTS = new Set([4, 16]);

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
