import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronLeft, Compass, Lock, Sparkles } from "lucide-react";
import { ROOMS } from "@/config/environment/rooms";
import type { EnvironmentRoom, RoomId } from "@/config/environment/types";
import type { CustomizableRoomKey } from "@/lib/roomBuilder";
import { CHIP_LABEL, actionState } from "@/lib/roomActions";
import { useAuth } from "@/lib/auth";

/**
 * RoomPage — the Room Shell
 * =========================
 *
 * Every room in RADARMe is the same thing: a place you stand in, with works in
 * it and actions you can take from it. Before this shell, each room route was
 * hand-written, and the result was that only three of nine rooms rendered an
 * environment at all — `/hub` and `/motherland` were literally
 * `component: () => <Outlet />`.
 *
 * The shell is driven entirely by `src/config/environment/rooms.ts`. A room
 * declares its header, its destinations and its hotspots; the shell renders
 * them. Adding a destination to the registry adds a button here — no component
 * edit, and no way to forget one.
 *
 *   RoomHeader     — number, title, subtitle, purpose (from the registry)
 *   RoomStageSlot  — the room's 3D body, lazy, with a reserved canvas box
 *   RoomActionBar  — the room's actions, derived from `room.destinations`
 *   RoomWorks      — the room's element workspace (the restored dock), lazy
 *   RoomReturn     — the way back to the hallway, always present
 *
 * TRUTHFULNESS BY CONSTRUCTION
 * ----------------------------
 * `RoomActionBar` is the reason this shell exists. A destination's `status` and
 * `kind` decide how it renders, so a `pending` destination can never appear as
 * a live link:
 *
 *   internal + live        -> enabled Link
 *   internal + foundation  -> enabled Link, with a "Foundation" chip
 *   external + live        -> <a rel="noopener noreferrer">
 *   external + pending     -> DISABLED button, the `note` is the reason
 *   requiresAuth, signed out -> routes through /auth/login
 *
 * The contract in `types.ts` says "never present foundation or pending as
 * live". This enforces it in the renderer instead of in a reviewer's memory.
 */

const RoomCustomizerDock = lazy(() =>
  import("@/components/rooms/RoomCustomizerDock").then((m) => ({
    default: m.RoomCustomizerDock,
  })),
);

export interface RoomPageProps {
  roomId: RoomId;
  /** Which customizable loadout this room uses. Omit to hide the workspace. */
  roomKey?: CustomizableRoomKey;
  /** The room's 3D body. Pass a lazy component so three.js stays out of the entry chunk. */
  stage?: ReactNode;
  /** Room-specific content between the action bar and the workspace. */
  children?: ReactNode;
  /** Hide the registry header (when the stage or the content already introduces the room). */
  hideHeader?: boolean;
  /** Hide the element workspace. */
  hideWorkspace?: boolean;
  /**
   * Hide the action bar.
   *
   * Only for a room whose destinations are already rendered as real furniture
   * elsewhere on the page (the reader room's shelves). Everywhere else the
   * action bar is the room's actions and must be shown.
   */
  hideActions?: boolean;
  /**
   * `docked` (default): the stage fills the room and the sheet sits over its
   * lower half — a place you are standing in.
   * `page`: there is no 3D body, so the sheet fills the viewport — a room
   * whose own content is the space.
   * `bare`: the stage IS the whole room and there is no sheet at all. Only for
   * a room whose own body already renders its destinations as real furniture
   * (the RADARMusic universe's stars). The shell still wraps it — it supplies
   * the stage slot, the lazy boundary and the room identity — but it adds no
   * DOM over the room, because that room's design forbids it.
   */
  variant?: "docked" | "page" | "bare";
  /**
   * The tone of the room's body, used for the loading skeleton.
   *
   * The skeleton is what the user sees while the lazy stage chunk is in
   * flight. It must match the room it is standing in for, NOT the app theme:
   * the RADARMusic universe and the MotherLand lakeside are dark scenes in
   * both themes, so a light-theme skeleton flashed a full-screen white panel
   * for the whole chunk load and then snapped to a black sky. `dark` pins the
   * skeleton to the room's own tone regardless of theme.
   *
   * Defaults to `theme` (the old behaviour) for a room whose body follows the
   * app's colour scheme.
   */
  stageTone?: "theme" | "dark";
}

export function RoomPage({
  roomId,
  roomKey,
  stage,
  children,
  hideHeader = false,
  hideWorkspace = false,
  hideActions = false,
  variant = "docked",
  stageTone = "theme",
}: RoomPageProps) {
  const room = ROOMS[roomId];

  return (
    <div
      className={`room-page room-page--${variant}`}
      data-testid={`room-page-${roomId}`}
      data-room={roomId}
      data-stage-tone={stageTone}
    >
      {stage && (
        <RoomStageSlot decorative={variant !== "bare"} tone={stageTone}>
          {stage}
        </RoomStageSlot>
      )}

      {variant !== "bare" && (
        <div className="room-page__sheet">
          <div className="room-page__scroll">
            <div className="room-page__inner">
              {!hideHeader && <RoomHeader room={room} />}
              {!hideActions && <RoomActionBar room={room} />}
              {children}
              {!hideWorkspace && roomKey && <RoomWorks room={room} roomKey={roomKey} />}
              <RoomReturn room={room} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

export function RoomHeader({ room }: { room: EnvironmentRoom }) {
  return (
    <header className="room-page__head">
      <p className="room-page__eyebrow">
        <Compass size={12} aria-hidden />
        Room {room.number} · {room.access === "restricted" ? "Restricted" : "Public"}
      </p>
      <h1 className="room-page__title">{room.title}</h1>
      <p className="room-page__subtitle">{room.subtitle}</p>
      <p className="room-page__purpose">{room.purpose}</p>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Stage slot                                                          */
/* ------------------------------------------------------------------ */

/**
 * The stage is the room's body. It is lazy, and the slot reserves the canvas
 * box so the room does not jump when three.js finishes loading.
 *
 * `decorative` is true for a stage that is only scenery behind a sheet. A
 * `bare` room's stage IS the room and carries real controls (the universe's
 * star links, MotherLand's ways in), so it must stay in the accessibility
 * tree — hiding it would hide the room.
 */
function RoomStageSlot({
  children,
  decorative,
  tone,
}: {
  children: ReactNode;
  decorative: boolean;
  tone: "theme" | "dark";
}) {
  return (
    <div className="room-page__stage" aria-hidden={decorative || undefined}>
      <Suspense
        fallback={
          <div
            className="room-page__stage-skeleton"
            data-tone={tone}
            data-testid="room-stage-skeleton"
          />
        }
      >
        {children}
      </Suspense>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Action bar                                                          */
/* ------------------------------------------------------------------ */

/*
 * The presentation rule itself lives in `@/lib/roomActions`, because the
 * RADARMusic universe renders its own destinations (the stars) and must apply
 * the identical rule. One contract, one implementation.
 */

/**
 * The room's actions, derived from the registry.
 *
 * Nothing here is invented: every button is a `Destination` the room already
 * declares, and its state comes from that destination's own `status`,
 * `kind` and `requiresAuth`.
 */
export function RoomActionBar({ room }: { room: EnvironmentRoom }) {
  const { session } = useAuth();
  const signedIn = !!session;

  const actions = useMemo(
    () =>
      room.destinations.map((dest) => ({
        dest,
        state: actionState(dest, signedIn),
      })),
    [room.destinations, signedIn],
  );

  if (actions.length === 0) return null;

  return (
    <section className="room-action-bar" aria-label={`${room.title} actions`}>
      <p className="room-action-bar__label">
        <span>Actions</span>
        <span className="room-action-bar__count">
          {actions.filter((a) => a.state !== "pending").length} of {actions.length} available
        </span>
      </p>

      <div className="room-action-bar__grid">
        {actions.map(({ dest, state }) => {
          const chip = CHIP_LABEL[state];
          const body = (
            <>
              <span className="room-action-bar__btn-label">
                {dest.label}
                {state === "auth" && <Lock size={11} aria-hidden />}
              </span>
              <span className="room-action-bar__btn-desc">{dest.description}</span>
              {chip && <span className={`room-action-bar__chip is-${state}`}>{chip}</span>}
            </>
          );

          // A pending destination is never a link. The note is the reason.
          if (state === "pending") {
            return (
              <button
                key={dest.id}
                type="button"
                disabled
                aria-disabled="true"
                title={dest.note}
                className="room-action-bar__btn is-pending"
                data-testid={`room-action-${dest.id}`}
              >
                {body}
                {dest.note && <span className="room-action-bar__note">{dest.note}</span>}
              </button>
            );
          }

          // Signed out + requiresAuth: the honest destination is the sign-in.
          if (state === "auth") {
            return (
              <Link
                key={dest.id}
                to="/auth/login"
                className="room-action-bar__btn"
                data-testid={`room-action-${dest.id}`}
              >
                {body}
                <ArrowUpRight size={12} aria-hidden className="room-action-bar__arrow" />
              </Link>
            );
          }

          if (dest.kind === "external" && dest.externalUrl) {
            return (
              <a
                key={dest.id}
                href={dest.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="room-action-bar__btn"
                data-testid={`room-action-${dest.id}`}
              >
                {body}
                <ArrowUpRight size={12} aria-hidden className="room-action-bar__arrow" />
              </a>
            );
          }

          if (dest.to) {
            return (
              <Link
                key={dest.id}
                to={dest.to}
                className="room-action-bar__btn"
                data-testid={`room-action-${dest.id}`}
              >
                {body}
                <ArrowUpRight size={12} aria-hidden className="room-action-bar__arrow" />
              </Link>
            );
          }

          // A destination with no resolvable target is not a button.
          return (
            <button
              key={dest.id}
              type="button"
              disabled
              aria-disabled="true"
              className="room-action-bar__btn is-pending"
              data-testid={`room-action-${dest.id}`}
            >
              {body}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Works                                                               */
/* ------------------------------------------------------------------ */

function RoomWorks({ room, roomKey }: { room: EnvironmentRoom; roomKey: CustomizableRoomKey }) {
  return (
    <section className="room-page__works" aria-label={`${room.title} works`}>
      <div className="room-page__works-head">
        <span className="room-page__works-icon">
          <Sparkles size={14} aria-hidden />
        </span>
        <div>
          <h2>Works in this room</h2>
          <p>
            Choose which RADAR works live in {room.title}. Your arrangement is saved for this room.
          </p>
        </div>
      </div>
      <Suspense fallback={<div className="room-page__works-skeleton" />}>
        <RoomCustomizerDock roomKey={roomKey} roomLabel={room.title} />
      </Suspense>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Return                                                              */
/* ------------------------------------------------------------------ */

export function RoomReturn({ room }: { room: EnvironmentRoom }) {
  const back = ROOMS[room.returnTo];
  return (
    <nav className="room-page__return" aria-label="Leave this room">
      <Link to={back.route ?? "/"} className="room-page__return-btn">
        <ChevronLeft size={13} aria-hidden />
        Back to {back.title}
      </Link>
    </nav>
  );
}
