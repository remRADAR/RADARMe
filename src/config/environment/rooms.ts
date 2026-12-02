/**
 * RADARMe — Room Definitions (Phase 0)
 * ====================================
 *
 * The eight architectural destinations, as data. Each room declares its
 * purpose, access tier, truthfulness status, lighting, assets, hotspots and
 * destinations. The 3D layer renders whatever is declared here.
 *
 * ROUTE CORRECTION (the single most important architectural fix in Phase 0):
 *
 *   BEFORE: hallwayRegistry door 01 "RADARMusic Distribution Services" -> /radarmusic
 *           /radarmusic rendered a *distribution* page. Public music and the
 *           restricted professional room shared one route and one identity.
 *
 *   AFTER:  /radarmusic        -> Room 02, PUBLIC celestial universe
 *           /distribution      -> Room 05, RESTRICTED professional studio
 *           /hub/distribution  -> Room 04 Hub *submission station* (unchanged)
 *
 * Verified against the live route tree and radarcharts.net on 2026-12-01.
 */

import type { EnvironmentRoom, RoomId } from "./types";
import { MOTHERLAND_ASSETS, RADARMUSIC_ASSETS, RADARROOM_ASSETS, BRAND_ASSETS } from "./assets";

/* ------------------------------------------------------------------ */
/* Shared lighting presets                                             */
/* ------------------------------------------------------------------ */

const INSTITUTIONAL_LIGHTING = {
  ambient: 0.34,
  key: 0.72,
  accentHex: "#FFFFFF",
  atmosphere: 0.18,
  followsDeviceTheme: true,
} as const;

/* ------------------------------------------------------------------ */
/* Room 01 — Main RADAR Hallway                                        */
/* ------------------------------------------------------------------ */

const HALLWAY: EnvironmentRoom = {
  id: "hallway",
  number: "01",
  title: "Main RADAR Hallway",
  signLabel: "RADARMe\nMain Hallway",
  subtitle: "Central navigation · STAY AKTIV identity",
  description:
    "The enclosed architectural spine of RADARMe. Every destination is reached from here, and every destination returns here.",
  purpose:
    "Orientation and discovery. The visitor must always know where they are, what is reachable, and how to get back.",
  access: "public",
  status: "live",
  accentHex: "#FFFFFF",
  lighting: INSTITUTIONAL_LIGHTING,
  assets: {
    logos: [BRAND_ASSETS["logo-stayaktiv"], BRAND_ASSETS["logo-remradar"]],
  },
  hotspots: [
    {
      id: "hs-stayaktiv-installation",
      label: "STAY AKTIV",
      ariaLabel: "STAY AKTIV illuminated logo installation",
      position: { x: 0, y: 2.4, z: -6 },
      interaction: "hover",
      reducedMotionSafe: true,
    },
  ],
  destinations: [],
  returnTo: "hallway",
  route: "/",
};

/* ------------------------------------------------------------------ */
/* Room 02 — RADARMusic: The Celestial Universe                        */
/* ------------------------------------------------------------------ */

const RADARMUSIC: EnvironmentRoom = {
  id: "radarmusic",
  number: "02",
  title: "RADARMusic",
  signLabel: "RADARMusic\nThe Celestial Universe",
  subtitle: "Public music discovery · editorial · culture",
  description:
    "A deep celestial environment built around the existing RADARSite moon composition, with five navigational star signals.",
  purpose:
    "Public-facing music discovery. The environment is the navigation layer; RADARSite supplies the actual content.",
  access: "public",
  status: "foundation",
  accentHex: "#7FC8F8",
  lighting: {
    ambient: 0.12,
    key: 0.4,
    accentHex: "#7FC8F8",
    atmosphere: 0.62,
    followsDeviceTheme: false,
  },
  assets: {
    hero: RADARMUSIC_ASSETS["radarmusic-moon"],
    textures: [RADARMUSIC_ASSETS["radarmusic-nebula"]],
  },
  hotspots: [
    {
      id: "hs-signal-charts",
      label: "Charts",
      ariaLabel: "Charts signal — music charts and rankings",
      position: { x: -4.2, y: 1.6, z: -8 },
      interaction: "proximity",
      destinationId: "dest-charts",
      reducedMotionSafe: true,
    },
    {
      id: "hs-signal-podcasts",
      label: "Podcasts",
      ariaLabel: "Podcasts signal — audio and video programming",
      position: { x: -1.6, y: 2.2, z: -9 },
      interaction: "proximity",
      destinationId: "dest-podcasts",
      reducedMotionSafe: true,
    },
    {
      id: "hs-signal-editorials",
      label: "Editorials",
      ariaLabel: "Editorials signal — music journalism and stories",
      position: { x: 1.6, y: 2.2, z: -9 },
      interaction: "proximity",
      destinationId: "dest-editorials",
      reducedMotionSafe: true,
    },
    {
      id: "hs-signal-playlists",
      label: "Curated / Playlists",
      ariaLabel: "Curated playlists signal — music discovery and curation",
      position: { x: 4.2, y: 1.6, z: -8 },
      interaction: "proximity",
      destinationId: "dest-playlists",
      reducedMotionSafe: true,
    },
    {
      id: "hs-signal-legacies",
      label: "Legacies",
      ariaLabel: "Legacies signal — artist history and musical legacy",
      position: { x: 0, y: 3.1, z: -10 },
      interaction: "proximity",
      destinationId: "dest-legacies",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-charts",
      label: "Charts",
      description: "Music charts and rankings.",
      kind: "external",
      externalUrl: "https://radarcharts.net/radarmusic/charts",
      status: "live",
    },
    {
      id: "dest-podcasts",
      label: "Podcasts",
      description: "Audio and video programming.",
      kind: "external",
      externalUrl: "https://radarcharts.net/radarmusic/podcast",
      status: "live",
    },
    {
      id: "dest-editorials",
      label: "Editorials",
      description: "Music journalism — Spotlights, Press and Magazine episodes.",
      kind: "external",
      // /radarmusic/editorials returns 404. The real editorial surface is the
      // On The RADAR article archive, which carries spotlight/press/magazine.
      externalUrl: "https://radarcharts.net/ontheradar/articles",
      status: "live",
      note: "Mapped to /ontheradar/articles because /radarmusic/editorials does not exist.",
    },
    {
      id: "dest-playlists",
      label: "Curated / Playlists",
      description: "Music discovery and curation.",
      kind: "external",
      // Product decision: the artists destination carries the Playlists identity.
      // The URL is preserved; the label is Playlists.
      externalUrl: "https://radarcharts.net/radarmusic/artists",
      status: "live",
      note: "Preserves the /radarmusic/artists URL under the agreed Playlists identity.",
    },
    {
      id: "dest-legacies",
      label: "Legacies",
      description: "Artist stories, established catalogues and musical legacy.",
      kind: "external",
      // Verified live on 2026-12-01 — the master prompt assumed this was pending.
      externalUrl: "https://radarcharts.net/radarmusic/legacies",
      status: "live",
    },
  ],
  returnTo: "hallway",
  route: "/radarmusic",
};

/* ------------------------------------------------------------------ */
/* Room 03 — RADARStore: The Premium Showroom                          */
/* ------------------------------------------------------------------ */

const RADARSTORE: EnvironmentRoom = {
  id: "radarstore",
  number: "03",
  title: "RADARStore",
  signLabel: "RADARStore\nPremium Showroom",
  subtitle: "Services · merchandise · events · orders · wallet",
  description:
    "A premium physical showroom for RADAR services, products and events, with an integrated architectural advertising billboard.",
  purpose:
    "Public discovery and purchase of services. Reuses the existing catalogue, orders and wallet application layer.",
  access: "public",
  status: "foundation",
  accentHex: "#E5E7EB",
  lighting: {
    ambient: 0.28,
    key: 0.86,
    accentHex: "#E5E7EB",
    atmosphere: 0.1,
    followsDeviceTheme: true,
  },
  assets: {
    logos: [BRAND_ASSETS["logo-rem"]],
  },
  hotspots: [
    {
      id: "hs-store-services",
      label: "Service Catalogue",
      ariaLabel: "Service catalogue display — career, business and growth services",
      position: { x: -3, y: 1.4, z: -5 },
      interaction: "select",
      destinationId: "dest-store-catalogue",
      reducedMotionSafe: true,
    },
    {
      id: "hs-store-billboard",
      label: "RADAR Billboard",
      ariaLabel: "Architectural advertising billboard",
      position: { x: 0, y: 3.2, z: -9 },
      interaction: "hover",
      reducedMotionSafe: true,
    },
    {
      id: "hs-store-orders",
      label: "Orders & Wallet",
      ariaLabel: "Orders and wallet counter",
      position: { x: 3, y: 1.4, z: -5 },
      interaction: "select",
      destinationId: "dest-store-orders",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-store-catalogue",
      label: "Service Catalogue",
      description: "Career, business and growth services.",
      kind: "internal",
      to: "/hub",
      status: "foundation",
      note: "Catalogue UI exists; commerce is mock-backed until a verified backend is connected.",
    },
    {
      id: "dest-store-orders",
      label: "Orders & Wallet",
      description: "Order history and wallet presentation.",
      kind: "internal",
      to: "/hub/orders",
      status: "foundation",
      note: "Mock-backed. No real payment, balance or transaction system is verified.",
    },
    {
      id: "dest-store-events",
      label: "Events & Passes",
      description: "Community events and available passes.",
      kind: "internal",
      to: "/motherland/events",
      status: "foundation",
      note: "Capacity and registration must come from an authoritative backend.",
    },
  ],
  returnTo: "hallway",
  route: "/market",
};

/* ------------------------------------------------------------------ */
/* Room 04 — RADAR Hub: Submissions and Opportunities                  */
/* ------------------------------------------------------------------ */

const RADARHUB: EnvironmentRoom = {
  id: "radarhub",
  number: "04",
  title: "RADAR Hub",
  signLabel: "RADAR Hub\nSubmissions & Opportunities",
  subtitle: "Reception · submission stations · opportunities",
  description:
    "The professional reception and participation centre. Where visitors submit, request, apply and participate.",
  purpose:
    "Participation. Distinct from RADARStore, which is where visitors discover and purchase.",
  access: "public",
  status: "foundation",
  accentHex: "#7FC8F8",
  lighting: {
    ambient: 0.3,
    key: 0.7,
    accentHex: "#7FC8F8",
    atmosphere: 0.14,
    followsDeviceTheme: true,
  },
  assets: {},
  hotspots: [
    {
      id: "hs-hub-ballot",
      label: "Ballot Box",
      ariaLabel: "Digital ballot box — select a submission type",
      position: { x: 0, y: 1.2, z: -4 },
      interaction: "select",
      destinationId: "dest-hub-music",
      reducedMotionSafe: true,
    },
    {
      id: "hs-hub-opportunities",
      label: "Opportunity Wall",
      ariaLabel: "Opportunity wall — available opportunities",
      position: { x: 3.4, y: 1.8, z: -6 },
      interaction: "select",
      destinationId: "dest-hub-opportunities",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-hub-music",
      label: "Music Submissions",
      description: "Release and music-related submissions.",
      kind: "internal",
      to: "/hub/distribution",
      status: "foundation",
      note: "Form UI exists; no verified submission backend, reference number or status tracking.",
    },
    {
      id: "dest-hub-playlist",
      label: "Playlist Pitching",
      description: "Submit tracks for playlist consideration.",
      kind: "internal",
      to: "/hub/playlist-pitch",
      status: "foundation",
    },
    {
      id: "dest-hub-marketing",
      label: "Marketing Requests",
      description: "Campaign and promotional enquiries.",
      kind: "internal",
      to: "/hub/marketing",
      status: "foundation",
    },
    {
      id: "dest-hub-editorial",
      label: "Editorial Submissions",
      description: "Press, interviews and artist stories.",
      kind: "internal",
      to: "/hub/editorial",
      status: "foundation",
    },
    {
      id: "dest-hub-opportunities",
      label: "Opportunities",
      description: "Discover and apply for available opportunities.",
      kind: "internal",
      to: "/intelligence/opportunities",
      status: "foundation",
    },
    {
      id: "dest-hub-support",
      label: "Support",
      description: "Help and escalation.",
      kind: "internal",
      to: "/hub/support",
      status: "foundation",
    },
  ],
  returnTo: "hallway",
  route: "/hub",
};

/* ------------------------------------------------------------------ */
/* Room 05 — RADARMusic Distribution Services (RESTRICTED)             */
/* ------------------------------------------------------------------ */

const DISTRIBUTION: EnvironmentRoom = {
  id: "distribution",
  number: "05",
  title: "RADARMusic Distribution Services",
  signLabel: "Distribution Services\nProfessional Studio",
  subtitle: "Restricted · releases · DSP delivery · RADARKit",
  description:
    "A premium professional music operations studio for release management, DSP delivery and the RADARKit professional workspace.",
  purpose:
    "Restricted professional operations. Deliberately separate from the public RADARMusic celestial universe.",
  access: "restricted",
  status: "foundation",
  accentHex: "#6EE7B7",
  lighting: {
    ambient: 0.18,
    key: 0.55,
    accentHex: "#6EE7B7",
    atmosphere: 0.24,
    followsDeviceTheme: false,
  },
  assets: {},
  hotspots: [
    {
      id: "hs-dist-new-release",
      label: "New Release",
      ariaLabel: "New release submission station",
      position: { x: -3.2, y: 1.5, z: -5 },
      interaction: "select",
      destinationId: "dest-dist-new-release",
      reducedMotionSafe: true,
    },
    {
      id: "hs-dist-radarkit",
      label: "RADARKit",
      ariaLabel: "RADARKit professional workspace entrance",
      position: { x: 3.2, y: 1.9, z: -7 },
      interaction: "select",
      destinationId: "dest-dist-radarkit",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-dist-new-release",
      label: "New Release Submission",
      description: "Single and album release workflows.",
      kind: "internal",
      to: "/hub/distribution",
      status: "foundation",
      requiresAuth: true,
      note: "Reuses the existing submission surface. No verified DSP delivery backend.",
    },
    {
      id: "dest-dist-catalogue",
      label: "Artist & Catalogue",
      description: "Artist and catalogue management.",
      kind: "internal",
      to: "/network/artists",
      status: "foundation",
      requiresAuth: true,
    },
    {
      id: "dest-dist-radarkit",
      label: "RADARKit",
      description:
        "The professional creative operations workspace: Media Lab, Playlist Studio, Social Studio, Converter Lab, Research Desk, Asset Desk.",
      kind: "external",
      externalUrl: "https://radarkit.radarcharts.net",
      status: "pending",
      requiresAuth: true,
      note:
        "Hosting URL, auth provider, session-sharing model and entitlement source are NOT established. " +
        "Only Social Studio (article-to-story + 1080x1920 PNG export) is verified. " +
        "Do not enable this handoff until the integration contract in docs/integrations/RADARKIT_INTEGRATION.md is signed off.",
    },
  ],
  returnTo: "hallway",
  route: "/distribution",
};

/* ------------------------------------------------------------------ */
/* Room 06 — MotherLand                                                */
/* ------------------------------------------------------------------ */

const MOTHERLAND: EnvironmentRoom = {
  id: "motherland",
  number: "06",
  title: "MotherLand",
  signLabel: "MotherLand\nCommunity & Membership",
  subtitle: "Tropical community · membership · mentorship",
  description:
    "An open natural world — tropical forest and turquoise lagoon — holding the community and membership environment.",
  purpose:
    "Belonging. A dedicated community and membership destination, initially centred on female artists and creators.",
  access: "public",
  status: "foundation",
  accentHex: "#22C55E",
  lighting: {
    ambient: 0.55,
    key: 0.9,
    accentHex: "#22C55E",
    atmosphere: 0.3,
    followsDeviceTheme: false,
  },
  assets: {
    hero: MOTHERLAND_ASSETS["motherland-lagoon"],
  },
  hotspots: [
    {
      id: "hs-motherland-pavilion",
      label: "Become a Member",
      ariaLabel: "Membership pavilion — become a member",
      position: { x: 0, y: 0.8, z: -6 },
      interaction: "select",
      destinationId: "dest-motherland-membership",
      reducedMotionSafe: true,
    },
    {
      id: "hs-motherland-clearing",
      label: "Community",
      ariaLabel: "Community clearing — feed and announcements",
      position: { x: -4, y: 0.6, z: -8 },
      interaction: "select",
      destinationId: "dest-motherland-feed",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-motherland-membership",
      label: "Become a Member",
      description: "Join the MotherLand community.",
      kind: "internal",
      to: "/motherland",
      status: "foundation",
      note: "Membership onboarding is not verified. Do not present future benefits as available.",
    },
    {
      id: "dest-motherland-feed",
      label: "Community Feed",
      description: "Member conversations and updates.",
      kind: "internal",
      to: "/motherland/feed",
      status: "foundation",
    },
    {
      id: "dest-motherland-events",
      label: "Events",
      description: "Discover available gatherings.",
      kind: "internal",
      to: "/motherland/events",
      status: "foundation",
    },
    {
      id: "dest-motherland-mentorship",
      label: "Mentorship",
      description: "Explore mentorship programmes.",
      kind: "internal",
      to: "/motherland/mentorship",
      status: "foundation",
    },
  ],
  returnTo: "hallway",
  route: "/motherland",
};

/* ------------------------------------------------------------------ */
/* Room 07 — RADARRoom                                                 */
/* ------------------------------------------------------------------ */

const RADARROOM: EnvironmentRoom = {
  id: "radarroom",
  number: "07",
  title: "The RADARRoom",
  signLabel: "The RADARRoom\nMusic · Culture · Community",
  subtitle: "Retro lounge · broadcast · ticker wall",
  description:
    "A warm, nostalgic music lounge with an interactive television, vinyl collection, boombox, rotary telephone and a glowing ticker wall.",
  purpose: "Culture and participation. Where music, conversation, discovery and community meet.",
  access: "public",
  status: "foundation",
  accentHex: "#F59E0B",
  lighting: {
    ambient: 0.42,
    key: 0.62,
    accentHex: "#F59E0B",
    atmosphere: 0.22,
    followsDeviceTheme: false,
  },
  assets: {
    hero: RADARROOM_ASSETS["radarroom-interior"],
  },
  hotspots: [
    {
      id: "hs-room-tv",
      label: "Television",
      ariaLabel: "Television — announcements and programming",
      position: { x: -2.4, y: 1.6, z: -5 },
      interaction: "select",
      destinationId: "dest-room-tv",
      reducedMotionSafe: true,
    },
    {
      id: "hs-room-vinyl",
      label: "Vinyl",
      ariaLabel: "Vinyl collection — music discovery",
      position: { x: 2.6, y: 1.2, z: -5 },
      interaction: "select",
      destinationId: "dest-room-vinyl",
      reducedMotionSafe: true,
    },
    {
      id: "hs-room-boombox",
      label: "Boombox",
      ariaLabel: "Boombox — listening experiences",
      position: { x: 0, y: 0.9, z: -3.4 },
      interaction: "select",
      destinationId: "dest-room-boombox",
      reducedMotionSafe: true,
    },
    {
      id: "hs-room-telephone",
      label: "Speak to RADAR",
      ariaLabel: "Rotary telephone — speak to RADAR",
      position: { x: 3.6, y: 1.0, z: -3 },
      interaction: "select",
      destinationId: "dest-room-speak",
      reducedMotionSafe: true,
    },
    {
      id: "hs-room-ticker",
      label: "Ticker Wall",
      ariaLabel: "Glowing ticker wall — brands, partners and projects",
      position: { x: 0, y: 2.8, z: -8 },
      interaction: "hover",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-room-tv",
      label: "RADAR TV",
      description: "Broadcast, announcements and artist features.",
      kind: "internal",
      to: "/network/tv",
      status: "foundation",
    },
    {
      id: "dest-room-vinyl",
      label: "Music Discovery",
      description: "Selected releases and artist stories.",
      kind: "internal",
      to: "/network/playlists",
      status: "foundation",
    },
    {
      id: "dest-room-boombox",
      label: "Listening",
      description: "Available audio experiences.",
      kind: "internal",
      to: "/network/discovery",
      status: "foundation",
    },
    {
      id: "dest-room-speak",
      label: "Speak to RADAR",
      description: "Open a conversation with the RADAR assistant.",
      kind: "internal",
      to: "/intelligence/chat",
      status: "foundation",
      note: "No telephony integration exists. This opens the in-app assistant, not a phone call.",
    },
  ],
  returnTo: "hallway",
  route: "/media",
};

/* ------------------------------------------------------------------ */
/* Room 08 — Final Exit                                                */
/* ------------------------------------------------------------------ */

const EXIT: EnvironmentRoom = {
  id: "exit",
  number: "08",
  title: "Final Exit",
  signLabel: "RADARCharts\nExit",
  subtitle: "Leave RADARMe · enter radarcharts.net",
  description:
    "A distinct architectural door at the end of the building, carrying RADARCharts identity and a controlled opening transition.",
  purpose:
    "A proper ending. The visitor understands they are leaving RADARMe for the wider RADARCharts ecosystem.",
  access: "public",
  status: "foundation",
  accentHex: "#FFFFFF",
  lighting: {
    ambient: 0.2,
    key: 0.8,
    accentHex: "#FFFFFF",
    atmosphere: 0.2,
    followsDeviceTheme: true,
  },
  assets: {
    logos: [BRAND_ASSETS["logo-remradar"]],
  },
  hotspots: [
    {
      id: "hs-exit-door",
      label: "Exit to RADARCharts",
      ariaLabel: "Exit door — leave RADARMe and open radarcharts.net",
      position: { x: 0, y: 1.6, z: -2 },
      interaction: "select",
      destinationId: "dest-exit-radarcharts",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-exit-radarcharts",
      label: "RADARCharts",
      description: "The RADARCharts by REM brand destination.",
      kind: "external",
      externalUrl: "https://radarcharts.net",
      status: "live",
    },
  ],
  returnTo: "hallway",
};

/* ------------------------------------------------------------------ */
/* Room 09 — The Reader Hall / Reader Store                            */
/* ------------------------------------------------------------------ */

const READER: EnvironmentRoom = {
  id: "reader",
  number: "09",
  title: "The Reading Room",
  signLabel: "Reader Hall\nReader Store",
  subtitle: "Archive · magazine · interviews · collected editions",
  description:
    "The reading room of the building: the hall where the RADAR archive is read, and the store where the collected editions are taken away.",
  purpose:
    "Reading. The long-form counterpart to the broadcast rooms — where the archive is the content, not a menu to it.",
  access: "public",
  status: "live",
  // Black and white signage: this room is deliberately uncoloured on the wall.
  accentHex: "#000000",
  lighting: {
    ambient: 0.3,
    key: 0.5,
    accentHex: "#FFFFFF",
    atmosphere: 0.2,
    followsDeviceTheme: true,
  },
  assets: {},
  hotspots: [
    {
      id: "hs-reader-shelves",
      label: "The Shelves",
      ariaLabel: "Reader shelves — magazine, interviews, articles, archive",
      position: { x: -2.6, y: 1.5, z: -5 },
      interaction: "select",
      destinationId: "dest-reader-magazine",
      reducedMotionSafe: true,
    },
    {
      id: "hs-reader-desk",
      label: "The Reading Desk",
      ariaLabel: "Reading desk — the current issue",
      position: { x: 2.6, y: 1.1, z: -5 },
      interaction: "select",
      destinationId: "dest-reader-archive",
      reducedMotionSafe: true,
    },
  ],
  destinations: [
    {
      id: "dest-reader-magazine",
      label: "RADAR Magazine",
      description: "Long-form culture, cover features and the current issue.",
      kind: "internal",
      to: "/network/magazine",
      status: "live",
    },
    {
      id: "dest-reader-interviews",
      label: "Interviews",
      description: "Artist conversations and studio sessions.",
      kind: "internal",
      to: "/network/interviews",
      status: "live",
    },
    {
      id: "dest-reader-articles",
      label: "Articles",
      description: "Reporting and analysis across the RADAR network.",
      kind: "internal",
      to: "/network/articles",
      status: "live",
    },
    {
      id: "dest-reader-archive",
      label: "The Archive",
      description: "Everything published, kept and readable.",
      kind: "external",
      externalUrl: "https://radarcharts.net/ontheradar/articles",
      status: "live",
    },
  ],
  returnTo: "hallway",
  route: "/reader",
};

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const ROOMS: Record<RoomId, EnvironmentRoom> = {
  hallway: HALLWAY,
  radarmusic: RADARMUSIC,
  radarstore: RADARSTORE,
  radarhub: RADARHUB,
  distribution: DISTRIBUTION,
  motherland: MOTHERLAND,
  radarroom: RADARROOM,
  reader: READER,
  exit: EXIT,
};

/** Ordered list — the canonical build order and the floorplan order. */
export const ROOM_ORDER: RoomId[] = [
  "hallway",
  "radarmusic",
  "radarstore",
  "radarhub",
  "distribution",
  "motherland",
  "radarroom",
  "reader",
  "exit",
];

export function getRoom(id: RoomId): EnvironmentRoom {
  return ROOMS[id];
}

/** Every destination across the building, flattened. Used by route tests. */
export function allDestinations() {
  return ROOM_ORDER.flatMap((id) => ROOMS[id].destinations.map((d) => ({ roomId: id, ...d })));
}
