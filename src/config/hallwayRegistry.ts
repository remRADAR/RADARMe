/**
 * RADARMe — Hallway Registry (compatibility adapter)
 * ==================================================
 *
 * WS-1 moved the hallway's source of truth to `@/config/hallwayScene`, which
 * derives every door and wall image from the environment registry (`ROOMS`,
 * `WINGS`). Nothing in the hallway is hardcoded any more.
 *
 * This module is a thin adapter for the components that still speak the older
 * `StudioDoorway` / `StudioWallFramePlaceholder` vocabulary (the floorplan map,
 * the Matrix HUD, the twin-door wing overlay, the app shell). It contains no
 * data of its own — every value is projected from the scene model.
 *
 * New code should import from `@/config/hallwayScene` directly.
 */

import { buildHallwayScene, type SceneDoor, type SceneFrame } from "@/config/hallwayScene";
import { WINGS } from "@/config/environment/wings";
import type { HallwayWallSide } from "@/lib/hallwayMath";

export type RoomRoutePath = string;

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
  route?: string;
  subRooms: Array<{ label: string; to: string; externalUrl?: string }>;
  branchDoors?: [BranchDoorDestination, BranchDoorDestination];
  side: HallwayWallSide;
  angle: number;
  accentHex: string;
  isExit: boolean;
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

const scene = buildHallwayScene();

function toDoorway(door: SceneDoor): StudioDoorway {
  const wing = door.wingId ? WINGS.find((w) => w.id === door.wingId) : undefined;

  const branchDoors = wing
    ? (wing.doors.slice(0, 2).map((d) => ({
        id: d.id,
        tag: d.tag,
        label: d.label,
        subtitle: d.subtitle,
        description: d.description,
        accentHex: d.accentHex,
        to: d.to,
        externalUrl: d.externalUrl,
        subLinks: d.subLinks,
      })) as [BranchDoorDestination, BranchDoorDestination])
    : undefined;

  return {
    id: door.id,
    kind: "doorway",
    entryKind: door.entryKind,
    number: door.number,
    title: door.title,
    signLabel: door.signLabel,
    subtitle: door.subtitle,
    description: door.description,
    route: door.route,
    subRooms: door.subRooms,
    branchDoors,
    side: door.side,
    angle: door.angle,
    accentHex: door.accentHex,
    isExit: door.isExit,
  };
}

function toFrame(frame: SceneFrame): StudioWallFramePlaceholder {
  return {
    id: frame.id,
    kind: "frame",
    number: frame.number,
    title: frame.title,
    artist: frame.artist,
    era: frame.era,
    note: frame.note,
    side: frame.side,
    angle: frame.angle,
    imageUrl: frame.imageUrl,
  };
}

/** Every door in the hallway, derived from the registry. */
export const STUDIO_DOORWAYS: StudioDoorway[] = scene.doors.map(toDoorway);

/** Every wall image in the hallway, derived from the registry. */
export const STUDIO_WALL_FRAMES: StudioWallFramePlaceholder[] = scene.frames.map(toFrame);

/** The glazed face opposite the gallery wall. */
export const STUDIO_WINDOWS = scene.windows.map((w) => ({
  id: w.id,
  kind: "window" as const,
  slotIndex: 0,
  angle: w.angle,
  width: w.width,
  height: w.height,
  sillY: w.sillY,
  label: w.label,
}));

export const ALL_HALLWAY_ANCHORS: HallwayAnchor[] = [...STUDIO_DOORWAYS, ...STUDIO_WALL_FRAMES];

/** The founder sigil placement, derived from the scene. */
export const HALLWAY_SIGIL = scene.sigil;
