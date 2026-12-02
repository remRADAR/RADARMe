/**
 * RADARMe — Configurable Interactive Room Elements System
 * =======================================================
 *
 * When a guest steps through any studio doorway or twin-door wing into a room,
 * they can choose which elements from the RADAR ecosystem and legacy design
 * populate that room (saved per room in localStorage).
 *
 * Pure state/catalog logic here; zero React/DOM in helpers so it is unit-tested.
 */

export type RoomElementId =
  | "signal-stage"
  | "announcements"
  | "playlists"
  | "spotlight"
  | "magazine"
  | "radar-tv"
  | "service-catalogue"
  | "orders-wallet"
  | "motherland-pulse"
  | "ticker-marquee";

export type CustomizableRoomKey =
  | "radarmusic"
  | "market"
  | "hub"
  | "motherland"
  | "media"
  | "reader"
  | "network"
  | "intelligence"
  | "distribution";

export interface RoomElementDefinition {
  id: RoomElementId;
  title: string;
  category: "Music" | "Culture" | "Commerce" | "Community";
  description: string;
}

export const ROOM_ELEMENT_CATALOG: RoomElementDefinition[] = [
  {
    id: "signal-stage",
    title: "Live Music Signal",
    category: "Music",
    description: "Lagos Hot 50 chart pulse & animated studio frequency stage.",
  },
  {
    id: "announcements",
    title: "Live on RADAR Ribbon",
    category: "Culture",
    description: "Interactive broadcast ribbon of releases, tours & spotlight updates.",
  },
  {
    id: "playlists",
    title: "Official Playlists Vault",
    category: "Music",
    description: "Curated listening routes including Afro RADAR & Lagos Live.",
  },
  {
    id: "spotlight",
    title: "Artist Spotlight Wall",
    category: "Culture",
    description: "Featured rising artists spotlighted across the RADAR network.",
  },
  {
    id: "magazine",
    title: "RADAR Magazine Feature",
    category: "Culture",
    description: "Cover feature Story & editorial print highlights.",
  },
  {
    id: "radar-tv",
    title: "RADAR TV Session Screen",
    category: "Culture",
    description: "Studio session film reel & live performance window.",
  },
  {
    id: "service-catalogue",
    title: "Creator Service Catalogue",
    category: "Commerce",
    description: "Distribution, playlist pitching, marketing & career planning shortcuts.",
  },
  {
    id: "orders-wallet",
    title: "Orders, Coins & Wallet",
    category: "Commerce",
    description: "Quick read on active studio orders, payouts & RADAR Coins.",
  },
  {
    id: "motherland-pulse",
    title: "MOTHERLand Community Pulse",
    category: "Community",
    description: "Live rooms, mentorship slots & collective showcases.",
  },
  {
    id: "ticker-marquee",
    title: "Partner & Chart Emblem Strip",
    category: "Culture",
    description: "Original RADAR emblem & showcase marquee brought over from the classic hall.",
  },
];

export const ROOM_DEFAULT_LOADOUTS: Record<CustomizableRoomKey, RoomElementId[]> = {
  radarmusic: ["signal-stage", "playlists", "spotlight"],
  market: ["service-catalogue", "orders-wallet", "ticker-marquee"],
  hub: ["service-catalogue", "orders-wallet", "announcements"],
  motherland: ["motherland-pulse", "spotlight", "announcements"],
  media: ["announcements", "magazine", "radar-tv", "ticker-marquee"],
  reader: ["magazine", "spotlight", "announcements"],
  network: ["spotlight", "playlists", "announcements"],
  intelligence: ["signal-stage", "service-catalogue", "announcements"],
  distribution: ["service-catalogue", "signal-stage", "orders-wallet"],
};

export type RoomPresetId = "default" | "media" | "creator" | "minimal";

export function getPresetLoadout(
  roomKey: CustomizableRoomKey,
  preset: RoomPresetId,
): RoomElementId[] {
  if (preset === "default") return [...ROOM_DEFAULT_LOADOUTS[roomKey]];
  if (preset === "media")
    return ["signal-stage", "playlists", "magazine", "radar-tv", "ticker-marquee"];
  if (preset === "creator")
    return ["service-catalogue", "orders-wallet", "spotlight", "announcements"];
  return [ROOM_DEFAULT_LOADOUTS[roomKey][0]];
}

export function toggleRoomElement(
  current: RoomElementId[],
  elementId: RoomElementId,
): RoomElementId[] {
  if (current.includes(elementId)) {
    return current.filter((id) => id !== elementId);
  }
  return [...current, elementId];
}

export function moveRoomElement(
  current: RoomElementId[],
  elementId: RoomElementId,
  direction: -1 | 1,
): RoomElementId[] {
  const idx = current.indexOf(elementId);
  if (idx === -1) return current;
  const target = idx + direction;
  if (target < 0 || target >= current.length) return current;
  const copy = [...current];
  const [item] = copy.splice(idx, 1);
  copy.splice(target, 0, item);
  return copy;
}

const STORAGE_PREFIX = "radarme.roomLoadout.v1.";
const VALID_ELEMENT_IDS = new Set<RoomElementId>(ROOM_ELEMENT_CATALOG.map((e) => e.id));

export function loadRoomLoadout(roomKey: CustomizableRoomKey): RoomElementId[] {
  if (typeof window === "undefined") return [...ROOM_DEFAULT_LOADOUTS[roomKey]];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${roomKey}`);
    if (!raw) return [...ROOM_DEFAULT_LOADOUTS[roomKey]];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...ROOM_DEFAULT_LOADOUTS[roomKey]];
    const filtered = parsed.filter(
      (id): id is RoomElementId =>
        typeof id === "string" && VALID_ELEMENT_IDS.has(id as RoomElementId),
    );
    return filtered;
  } catch {
    return [...ROOM_DEFAULT_LOADOUTS[roomKey]];
  }
}

export function saveRoomLoadout(roomKey: CustomizableRoomKey, items: RoomElementId[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${roomKey}`, JSON.stringify(items));
  } catch {
    /* ignore storage quota failures */
  }
}
