/**
 * RADARMe — the destination presentation rule
 * ==========================================
 *
 * One rule, in one place, for how a room's destination may be presented.
 *
 * It lives here rather than inside `RoomPage` because two different renderers
 * need it: the Room Shell's action bar, and any room whose own body renders its
 * destinations as furniture (the RADARMusic universe's stars). If each kept its
 * own copy, the truthfulness contract would drift the first time one of them
 * was edited.
 *
 * The contract, from `config/environment/types.ts`: never present `foundation`
 * or `pending` as live.
 *
 *   pending (kind or status)  -> not a link at all
 *   requiresAuth, signed out  -> the honest destination is the sign-in
 *   foundation                -> a link, but labelled as foundation
 *   live                      -> a link
 */

import type { Destination } from "@/config/environment/types";

export type ActionState = "live" | "foundation" | "pending" | "auth";

export function actionState(dest: Destination, signedIn: boolean): ActionState {
  if (dest.kind === "pending" || dest.status === "pending") return "pending";
  if (dest.requiresAuth && !signedIn) return "auth";
  return dest.status === "foundation" ? "foundation" : "live";
}

/** The chip shown on an action, or null when it needs no qualifier. */
export const CHIP_LABEL: Record<ActionState, string | null> = {
  live: null,
  foundation: "Foundation",
  pending: "Not available",
  auth: "Sign in",
};

/** True when the destination may be rendered as a working link. */
export function isActionable(state: ActionState): boolean {
  return state === "live" || state === "foundation";
}
