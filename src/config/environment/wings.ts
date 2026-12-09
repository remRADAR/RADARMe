/**
 * RADARMe — Wing Definitions (Phase 0)
 * ====================================
 *
 * A wing is an enclosed cross-hallway with two or three doors. Wings exist so
 * that related destinations share one architectural moment instead of being
 * scattered as unrelated cards.
 *
 * Wing 01 — Store & Hub        : RADARStore (Door A) + RADAR Hub (Door B)
 * Wing 02 — RADARKit           : RADARKit (external) + The RADARRoom
 *
 * Every door declares access and status. A door that leaves the building
 * declares `externalUrl`; a door that opens a room declares `to`.
 */

import type { EnvironmentWing } from "./types";

export const WINGS: EnvironmentWing[] = [
  {
    id: "wing-store-hub",
    number: "W1",
    title: "Store & Hub",
    subtitle: "Commerce and participation",
    description:
      "Two doors under one plaque: RADARStore for services and products, RADAR Hub for submissions and opportunities.",
    side: "right",
    angle: Math.PI * 0.5,
    accentHex: "#E5E7EB",
    returnTo: "hallway",
    doors: [
      {
        id: "wing-door-store",
        tag: "Door A · Store",
        label: "RADARStore",
        subtitle: "Services, merchandise, events and passes",
        description:
          "The premium showroom. Browse the service catalogue, order history and wallet presentation.",
        accentHex: "#E5E7EB",
        roomId: "radarstore",
        to: "/market",
        access: "public",
        status: "foundation",
        subLinks: [
          { label: "Service Catalogue", to: "/hub" },
          { label: "Orders & Wallet", to: "/hub/orders" },
        ],
      },
      {
        id: "wing-door-hub",
        tag: "Door B · Submissions",
        label: "RADAR Hub",
        subtitle: "Submissions, pitching and opportunities",
        description:
          "The participation centre. Submit music, pitch playlists, request marketing, apply for opportunities.",
        accentHex: "#7FC8F8",
        roomId: "radarhub",
        to: "/hub",
        access: "public",
        status: "foundation",
        subLinks: [
          { label: "Music Submissions", to: "/hub/distribution" },
          { label: "Playlist Pitch", to: "/hub/playlist-pitch" },
          { label: "Opportunities", to: "/intelligence/opportunities" },
        ],
      },
    ],
  },
  {
    id: "wing-radarkit",
    number: "W2",
    title: "RADARKit & The RADARRoom",
    subtitle: "Creative operations, culture and community",
    description: "Two doors: one opens the RADARKit workspace, one opens The RADARRoom lounge.",
    side: "left",
    angle: Math.PI * 1.5,
    accentHex: "#F59E0B",
    returnTo: "hallway",
    doors: [
      {
        id: "wing-door-radarkit",
        tag: "Door A · RADARKit",
        label: "RADARKit",
        subtitle: "Creative operations workspace",
        description: "Enters the restricted RADARKit professional studio.",
        accentHex: "#FFFFFF",
        roomId: "distribution",
        to: "/distribution",
        access: "restricted",
        status: "foundation",
      },
      {
        id: "wing-door-radarroom",
        tag: "Door B · Studio Room",
        label: "The RADARRoom",
        subtitle: "Retro lounge · broadcast · ticker wall",
        description:
          "The warm music lounge: television, vinyl, boombox, rotary telephone and the glowing ticker wall.",
        accentHex: "#F59E0B",
        roomId: "radarroom",
        to: "/media",
        access: "public",
        status: "foundation",
        subLinks: [
          { label: "Community Channel", to: "/motherland/feed" },
          { label: "Intelligence", to: "/intelligence" },
        ],
      },
    ],
  },
];

export function getWing(id: string): EnvironmentWing | undefined {
  return WINGS.find((w) => w.id === id);
}
