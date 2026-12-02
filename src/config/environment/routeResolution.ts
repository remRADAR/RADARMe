/**
 * RADARMe — Route Resolution
 * ==========================
 *
 * RADARMe is not a website with pages; it is a building you walk through. A
 * visitor never "hits a 404" — they walk into a door. So the routing has to be
 * exhaustive: every URL the app can be handed must resolve to *something* that
 * exists, and a URL that names no door must still put the visitor back in the
 * building rather than dropping them on a blank error page.
 *
 * This module is the single place that answers "where does this path go?".
 * It is deliberately pure — no React, no router, no DOM — so the contract
 * suite can exercise it on Node and prove the routing is total.
 *
 * Three outcomes, and only three:
 *
 *   exact   — the path is a declared route. Render it.
 *   alias   — a known alternate spelling of a declared route (legacy links,
 *             the names people actually type). Redirect to the canonical path.
 *   unknown — no door by that name. Never a dead end: the visitor is offered
 *             the nearest real room and the way back to the hallway.
 *
 * `unknown` is a *rendered room*, not a missing file. That is the whole point:
 * the catch-all route (`src/routes/$.tsx`) is a real file, so no URL can ever
 * resolve to no file at all.
 */

import { ALL_ROUTES, type RouteEntry } from "./routeMap";

export type ResolutionKind = "exact" | "alias" | "unknown";

export interface RouteResolution {
  kind: ResolutionKind;
  /** The path as requested, normalised. */
  requested: string;
  /** The canonical path this resolves to, or `null` when nothing matches. */
  path: string | null;
  /** The route entry for `path`, or `null` when nothing matches. */
  entry: RouteEntry | null;
  /**
   * Always a real route. For `exact`/`alias` it is the resolved entry; for
   * `unknown` it is the closest declared room, so the visitor is never
   * stranded without somewhere to go.
   */
  suggestion: RouteEntry;
  /** Why an alias redirected, for the transition copy. */
  aliasReason?: string;
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

/**
 * Reduce any incoming path to the canonical form the route map uses:
 * no query, no hash, one leading slash, no duplicate or trailing slashes.
 *
 * `/hub/?tab=2#top` -> `/hub`   ·   `hub` -> `/hub`   ·   `//` -> `/`
 */
export function normalizePath(raw: string): string {
  let path = (raw ?? "").split("?")[0].split("#")[0].trim();
  if (!path.startsWith("/")) path = "/" + path;
  path = path.replace(/\/{2,}/g, "/");
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path || "/";
}

/* ------------------------------------------------------------------ */
/* Aliases — the names people actually type                            */
/* ------------------------------------------------------------------ */

/**
 * Alternate spellings that must land on a real door. Every target here is
 * asserted to be a declared route by the contract suite, so an alias can
 * never point at nothing.
 */
export const ROUTE_ALIASES: Record<string, { to: string; reason: string }> = {
  "/home": { to: "/", reason: "The hallway is home." },
  "/hallway": { to: "/", reason: "The hallway is the front door." },
  "/index": { to: "/", reason: "The hallway is the front door." },
  "/store": { to: "/market", reason: "RADARStore lives at /market." },
  "/shop": { to: "/market", reason: "RADARStore lives at /market." },
  "/radarstore": { to: "/market", reason: "RADARStore lives at /market." },
  "/room": { to: "/media", reason: "The RADARRoom lives at /media." },
  "/radarroom": { to: "/media", reason: "The RADARRoom lives at /media." },
  "/lounge": { to: "/media", reason: "The RADARRoom lives at /media." },
  "/music": { to: "/radarmusic", reason: "RADARMusic is the celestial universe." },
  "/universe": { to: "/radarmusic", reason: "The Parallel Universe opens from RADARMusic." },
  "/parallel-universe": {
    to: "/radarmusic",
    reason: "The Parallel Universe opens from RADARMusic.",
  },
  "/reading-room": { to: "/reader", reason: "The Reading Room lives at /reader." },
  "/read": { to: "/reader", reason: "The Reading Room lives at /reader." },
  "/library": { to: "/reader", reason: "The Reading Room lives at /reader." },
  "/login": { to: "/auth/login", reason: "Sign in at /auth/login." },
  "/signin": { to: "/auth/login", reason: "Sign in at /auth/login." },
  "/signup": { to: "/auth/register", reason: "Create an account at /auth/register." },
  "/register": { to: "/auth/register", reason: "Create an account at /auth/register." },
  "/account": { to: "/profile", reason: "Your account lives at /profile." },
  "/me": { to: "/profile", reason: "Your account lives at /profile." },
  "/preferences": { to: "/settings", reason: "Preferences live at /settings." },
  "/hub/submit": { to: "/hub/distribution", reason: "Submissions start at /hub/distribution." },
  "/submit": { to: "/hub/distribution", reason: "Submissions start at /hub/distribution." },
  "/motherland/home": { to: "/motherland", reason: "MotherLand opens at /motherland." },
  "/intel": { to: "/intelligence", reason: "Intelligence lives at /intelligence." },
  "/assistant": { to: "/intelligence/chat", reason: "The assistant lives at /intelligence/chat." },
  "/tv": { to: "/network/tv", reason: "RADAR TV lives at /network/tv." },
  "/artists": { to: "/network/artists", reason: "The artist directory lives at /network/artists." },
};

/* ------------------------------------------------------------------ */
/* Lookups                                                             */
/* ------------------------------------------------------------------ */

/** Declared routes that are real in-app paths (external URLs excluded). */
export const INTERNAL_ROUTES: RouteEntry[] = ALL_ROUTES.filter((r) => r.path.startsWith("/"));

const ROUTE_BY_PATH = new Map<string, RouteEntry>(INTERNAL_ROUTES.map((r) => [r.path, r]));

/** Every declared in-app path, for exhaustive checks. */
export const ROUTE_PATHS: string[] = INTERNAL_ROUTES.map((r) => r.path);

/** Is this exact path a declared route? */
export function isDeclaredPath(path: string): boolean {
  return ROUTE_BY_PATH.has(normalizePath(path));
}

/** The route entry for an exact path, or `undefined`. */
export function routeEntry(path: string): RouteEntry | undefined {
  return ROUTE_BY_PATH.get(normalizePath(path));
}

/* ------------------------------------------------------------------ */
/* Nearest room — the visitor is never stranded                        */
/* ------------------------------------------------------------------ */

function segments(path: string): string[] {
  return path.split("/").filter(Boolean);
}

/**
 * Score how close `candidate` is to `requested`. Shared leading segments
 * dominate; then how much of the final segment matches character by character;
 * then a similar depth breaks ties. `/hub/walet` scores highest against
 * `/hub/wallet`, which is exactly the door the visitor meant.
 */
function proximity(requested: string, candidate: string): number {
  const a = segments(requested);
  const b = segments(candidate);
  let shared = 0;
  while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared += 1;

  const lastA = a[a.length - 1] ?? "";
  const lastB = b[b.length - 1] ?? "";
  let prefix = 0;
  while (prefix < lastA.length && prefix < lastB.length && lastA[prefix] === lastB[prefix]) {
    prefix += 1;
  }

  return shared * 1000 + prefix * 10 - Math.abs(a.length - b.length);
}

/**
 * The closest declared route to an arbitrary path. Always returns a real
 * route: the hallway (`/`) is the guaranteed fallback, so this function is
 * total by construction.
 */
export function nearestRoute(requested: string): RouteEntry {
  const path = normalizePath(requested);
  let best = ROUTE_BY_PATH.get("/");
  let bestScore = -Infinity;
  for (const entry of INTERNAL_ROUTES) {
    const score = proximity(path, entry.path);
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  // `best` is only undefined if the route map lost its hallway, which the
  // contract suite forbids. Fall back to the first declared route regardless.
  return best ?? INTERNAL_ROUTES[0];
}

/* ------------------------------------------------------------------ */
/* Resolution                                                          */
/* ------------------------------------------------------------------ */

/**
 * Resolve any path to a door. Total: every input returns a resolution, and
 * every resolution carries a real `suggestion`.
 */
export function resolvePath(raw: string): RouteResolution {
  const requested = normalizePath(raw);

  const exact = ROUTE_BY_PATH.get(requested);
  if (exact) {
    return { kind: "exact", requested, path: exact.path, entry: exact, suggestion: exact };
  }

  const alias = ROUTE_ALIASES[requested];
  if (alias) {
    const entry = ROUTE_BY_PATH.get(alias.to);
    if (entry) {
      return {
        kind: "alias",
        requested,
        path: entry.path,
        entry,
        suggestion: entry,
        aliasReason: alias.reason,
      };
    }
  }

  return {
    kind: "unknown",
    requested,
    path: null,
    entry: null,
    suggestion: nearestRoute(requested),
  };
}
