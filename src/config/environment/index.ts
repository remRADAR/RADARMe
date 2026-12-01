/**
 * RADARMe — Environment Registry (Phase 0)
 * ========================================
 *
 * The single import surface for the whole building. Specialist agents import
 * from "@/config/environment" and never reach into individual files.
 *
 *   import { ROOMS, WINGS, ROUTE_MAP, ASSISTANT, getRoom } from "@/config/environment";
 */

export * from "./types";
export * from "./assets";
export * from "./rooms";
export * from "./wings";
export * from "./routeMap";
export * from "./assistant";

import { ROOMS, ROOM_ORDER } from "./rooms";
import { WINGS } from "./wings";
import { ALL_ROUTES, ENVIRONMENT_ROUTES, APPLICATION_ROUTES } from "./routeMap";
import { ASSISTANT } from "./assistant";
import { ASSET_MANIFEST } from "./assets";
import type { RoomId } from "./types";

/** The complete registry, as one object. Used by the QA gate and the assistant. */
export const ENVIRONMENT_REGISTRY = {
  rooms: ROOMS,
  roomOrder: ROOM_ORDER,
  wings: WINGS,
  routes: ALL_ROUTES,
  environmentRoutes: ENVIRONMENT_ROUTES,
  applicationRoutes: APPLICATION_ROUTES,
  assistant: ASSISTANT,
  assets: ASSET_MANIFEST,
} as const;

/** Counts used in the architecture report and by tests. */
export function registrySummary() {
  return {
    rooms: ROOM_ORDER.length,
    wings: WINGS.length,
    doors: WINGS.reduce((n, w) => n + w.doors.length, 0),
    routes: ALL_ROUTES.length,
    environmentRoutes: ENVIRONMENT_ROUTES.length,
    applicationRoutes: APPLICATION_ROUTES.length,
    assets: Object.keys(ASSET_MANIFEST).length,
    placeholders: Object.values(ASSET_MANIFEST).filter((a) => a.placeholder).length,
    hotspots: ROOM_ORDER.reduce((n, id) => n + ROOMS[id].hotspots.length, 0),
    destinations: ROOM_ORDER.reduce((n, id) => n + ROOMS[id].destinations.length, 0),
  };
}

/** Resolve a pathname to the room that owns it. Used by the assistant. */
export function roomForPath(pathname: string): RoomId | undefined {
  const exact = ALL_ROUTES.find((r) => r.path === pathname);
  if (exact) return exact.roomId;
  const prefix = ALL_ROUTES.filter((r) => r.path !== "/" && pathname.startsWith(r.path)).sort(
    (a, b) => b.path.length - a.path.length,
  )[0];
  return prefix?.roomId;
}
