/**
 * RADARMe — Canonical Route Map (Phase 0)
 * =======================================
 *
 * The single authoritative mapping between architectural destinations and
 * application routes. Every specialist agent reads this; nobody invents a
 * route that is not declared here.
 *
 * `exists` reflects the real route tree in src/routes as audited on 2026-12-01.
 * A destination pointing at a route with `exists: false` is a Phase 1 build
 * obligation, not a working link. The QA gate fails on any such link being
 * rendered as live.
 */

import type { RoomId } from "./types";

export type RouteStatus = "live" | "foundation" | "pending" | "missing";

export interface RouteEntry {
  /** Canonical path. */
  path: string;
  /** Human label. */
  label: string;
  /** Room this route belongs to. */
  roomId: RoomId;
  /** Does a route file exist in src/routes today? */
  exists: boolean;
  status: RouteStatus;
  /** Access tier enforced by the route. */
  access: "public" | "restricted";
  /** True when the route renders the 3D environment rather than a flat page. */
  environment: boolean;
  /** What the route is responsible for. */
  responsibility: string;
  /** Known gap, when status is not "live". */
  gap?: string;
}

/* ------------------------------------------------------------------ */
/* Environment routes (the building itself)                            */
/* ------------------------------------------------------------------ */

export const ENVIRONMENT_ROUTES: RouteEntry[] = [
  {
    path: "/",
    label: "Main RADAR Hallway",
    roomId: "hallway",
    exists: true,
    status: "live",
    access: "public",
    environment: true,
    responsibility:
      "The 3D hallway: geometry, lighting, doorways, windows, frames, STAY AKTIV installation, assistant mount.",
  },
  {
    path: "/radarmusic",
    label: "RADARMusic — The Celestial Universe",
    roomId: "radarmusic",
    exists: true,
    status: "foundation",
    access: "public",
    environment: true,
    responsibility:
      "Public celestial room: moon composition, five star signals, deep-space atmosphere.",
    gap: "Currently renders the distribution page. Must be rebuilt as the public celestial room; the distribution content moves to /distribution.",
  },
  {
    path: "/market",
    label: "RADARStore — Premium Showroom",
    roomId: "radarstore",
    exists: true,
    status: "foundation",
    access: "public",
    environment: true,
    responsibility: "Showroom environment: service displays, billboard, orders and wallet counter.",
    gap: "Commerce is mock-backed. No verified payment or fulfilment.",
  },
  {
    path: "/hub",
    label: "RADAR Hub — Submissions & Opportunities",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: true,
    responsibility: "Reception environment: ballot box, opportunity wall, submission routing.",
    gap: "Submission forms have no verified backend, reference number or status tracking.",
  },
  {
    path: "/distribution",
    label: "RADARMusic Distribution Services",
    roomId: "distribution",
    exists: true,
    status: "foundation",
    access: "restricted",
    environment: true,
    responsibility:
      "Restricted professional studio: release operations, DSP delivery, RADARKit entrance.",
    gap: "Access is enforced on the server: the loader reads an HttpOnly HMAC-signed session cookie and the studio markup is only produced when it verifies. The unlock password is compared against a SHA-256 digest in the server environment, in constant time. Remaining gap: there is no user table, so the studio is unlocked by one shared access password rather than per-artist accounts, and RADARME_SESSION_SECRET must be set in production or sessions will not survive a restart.",
  },
  {
    path: "/motherland",
    label: "MotherLand",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: true,
    responsibility:
      "Tropical community world: membership pavilion, community clearing, events, mentorship.",
    gap: "Membership onboarding and community persistence are not verified.",
  },
  {
    path: "/media",
    label: "The RADARRoom",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: true,
    responsibility: "Retro lounge: television, vinyl, boombox, rotary telephone, ticker wall.",
    gap: "Interactive props are not yet wired to real content sources.",
  },
  {
    path: "https://radarcharts.net",
    label: "Final Exit — RADARCharts",
    roomId: "exit",
    exists: true,
    status: "live",
    access: "public",
    environment: false,
    responsibility: "External brand destination. Opens in a new tab with rel=noopener.",
  },
];

/* ------------------------------------------------------------------ */
/* Application routes (reused, never duplicated)                       */
/* ------------------------------------------------------------------ */

export const APPLICATION_ROUTES: RouteEntry[] = [
  // Auth shell — `/auth` is a layout route; its index child redirects to sign-in
  // so the URL is never a blank page.
  {
    path: "/auth",
    label: "Account Access",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Auth layout shell. Its index redirects to /auth/login.",
  },

  // Network shell — `/network` is the editorial ecosystem's landing surface.
  {
    path: "/network",
    label: "RADARNetwork",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Editorial media ecosystem landing: magazine, spotlights, playlists, RADAR TV.",
  },

  // Hub
  {
    path: "/hub/distribution",
    label: "Music Submissions",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Release submission form.",
    gap: "No verified submission backend.",
  },
  {
    path: "/hub/playlist-pitch",
    label: "Playlist Pitching",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Playlist pitch form.",
  },
  {
    path: "/hub/marketing",
    label: "Marketing Requests",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Marketing enquiry form.",
  },
  {
    path: "/hub/editorial",
    label: "Editorial Submissions",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Editorial pitch form.",
  },
  {
    path: "/hub/support",
    label: "Support",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Support and escalation.",
  },
  {
    path: "/hub/orders",
    label: "Orders",
    roomId: "radarstore",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Order history.",
    gap: "Mock-backed.",
  },
  {
    path: "/hub/wallet",
    label: "Wallet",
    roomId: "radarstore",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Wallet presentation.",
    gap: "No real balance or transaction system.",
  },
  {
    path: "/hub/career-planner",
    label: "Career Planner",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Career planning tool.",
  },
  {
    path: "/hub/consultation",
    label: "Consultation",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Consultation booking.",
  },
  {
    path: "/hub/referrals",
    label: "Referrals",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Referral programme.",
  },

  // Network
  {
    path: "/network/artists",
    label: "Artists",
    roomId: "distribution",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Artist directory.",
  },
  {
    path: "/network/playlists",
    label: "Playlists",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Playlist discovery.",
  },
  {
    path: "/network/tv",
    label: "RADAR TV",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Broadcast and video.",
  },
  {
    path: "/network/discovery",
    label: "Discovery",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Music discovery.",
  },
  {
    path: "/network/articles",
    label: "Articles",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Editorial archive.",
  },
  {
    path: "/network/magazine",
    label: "Magazine",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Magazine issues.",
  },
  {
    path: "/network/interviews",
    label: "Interviews",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Interview archive.",
  },
  {
    path: "/network/spotlight",
    label: "Spotlight",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Spotlight features.",
  },
  {
    path: "/network/videos",
    label: "Videos",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Video library.",
  },
  {
    path: "/network/bookmarks",
    label: "Bookmarks",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Saved items.",
  },
  {
    path: "/network/search",
    label: "Search",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Network search.",
  },
  {
    path: "/reader",
    label: "The Reading Room",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Reader hall and reader store: the archive, read and taken away.",
  },

  // MotherLand
  {
    path: "/motherland/feed",
    label: "Community Feed",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Member feed.",
  },
  {
    path: "/motherland/events",
    label: "Events",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Events and passes.",
  },
  {
    path: "/motherland/mentorship",
    label: "Mentorship",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Mentorship programmes.",
  },
  {
    path: "/motherland/challenges",
    label: "Challenges",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Community challenges.",
  },
  {
    path: "/motherland/learning",
    label: "Learning",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Learning resources.",
  },
  {
    path: "/motherland/discovery",
    label: "Discovery",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Member discovery.",
  },
  {
    path: "/motherland/messages",
    label: "Messages",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Member messaging.",
  },
  {
    path: "/motherland/notifications",
    label: "Notifications",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Member notifications.",
  },
  {
    path: "/motherland/recognition",
    label: "Recognition",
    roomId: "motherland",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Member recognition.",
  },

  // Intelligence
  {
    path: "/intelligence",
    label: "Intelligence",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Intelligence hub.",
  },
  {
    path: "/intelligence/chat",
    label: "Assistant Chat",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Full-page assistant conversation.",
  },
  {
    path: "/intelligence/opportunities",
    label: "Opportunities",
    roomId: "radarhub",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Opportunity discovery and applications.",
  },
  {
    path: "/intelligence/insights",
    label: "Insights",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Insights.",
  },
  {
    path: "/intelligence/knowledge",
    label: "Knowledge",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Knowledge base.",
  },
  {
    path: "/intelligence/planner",
    label: "Planner",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Planning.",
  },
  {
    path: "/intelligence/goals",
    label: "Goals",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Goals.",
  },
  {
    path: "/intelligence/timeline",
    label: "Timeline",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Timeline.",
  },
  {
    path: "/intelligence/recommendations",
    label: "Recommendations",
    roomId: "radarroom",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Recommendations.",
  },

  // Account
  {
    path: "/profile",
    label: "Profile",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "User profile.",
  },
  {
    path: "/settings",
    label: "Settings",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "User settings.",
  },
  {
    path: "/notifications",
    label: "Notifications",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Global notifications.",
  },
  {
    path: "/search",
    label: "Search",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Global search.",
  },
  {
    path: "/auth/login",
    label: "Sign In",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Authentication.",
  },
  {
    path: "/auth/register",
    label: "Create Account",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Registration.",
  },
  {
    path: "/auth/forgot",
    label: "Reset Password",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Password reset.",
  },
  {
    path: "/auth/verify",
    label: "Verify",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Verification.",
  },
  {
    path: "/onboarding",
    label: "Onboarding",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Onboarding.",
  },
  {
    path: "/onboarding/artist",
    label: "Artist Onboarding",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Artist onboarding.",
  },
  {
    path: "/onboarding/profile",
    label: "Profile Onboarding",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Profile onboarding.",
  },
  {
    path: "/welcome",
    label: "Welcome",
    roomId: "hallway",
    exists: true,
    status: "foundation",
    access: "public",
    environment: false,
    responsibility: "Welcome.",
  },
];

/* ------------------------------------------------------------------ */
/* External destinations                                               */
/* ------------------------------------------------------------------ */

export const EXTERNAL_DESTINATIONS = [
  { id: "ext-radarcharts", label: "RADARCharts", url: "https://radarcharts.net", verified: true },
  {
    id: "ext-ontheradar",
    label: "On The RADAR",
    url: "https://radarcharts.net/ontheradar",
    verified: true,
  },
  {
    id: "ext-articles",
    label: "Editorials",
    url: "https://radarcharts.net/ontheradar/articles",
    verified: true,
  },
  {
    id: "ext-charts",
    label: "Charts",
    url: "https://radarcharts.net/radarmusic/charts",
    verified: true,
  },
  {
    id: "ext-podcast",
    label: "Podcasts",
    url: "https://radarcharts.net/radarmusic/podcast",
    verified: true,
  },
  {
    id: "ext-artists",
    label: "Curated / Playlists",
    url: "https://radarcharts.net/radarmusic/artists",
    verified: true,
  },
  {
    id: "ext-legacies",
    label: "Legacies",
    url: "https://radarcharts.net/radarmusic/legacies",
    verified: true,
  },
  {
    id: "ext-radarkit",
    label: "RADARKit",
    url: "https://radarkit.radarcharts.net",
    verified: false,
  },
] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const ALL_ROUTES: RouteEntry[] = [...ENVIRONMENT_ROUTES, ...APPLICATION_ROUTES];

export function routesForRoom(roomId: RoomId): RouteEntry[] {
  return ALL_ROUTES.filter((r) => r.roomId === roomId);
}

/** Routes declared but not yet implemented. Phase 1 build obligations. */
export function missingRoutes(): RouteEntry[] {
  return ALL_ROUTES.filter((r) => !r.exists);
}

/** Routes that must be access-controlled. */
export function restrictedRoutes(): RouteEntry[] {
  return ALL_ROUTES.filter((r) => r.access === "restricted");
}
