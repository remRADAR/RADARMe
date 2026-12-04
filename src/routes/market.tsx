import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RoomPage } from "@/components/rooms/RoomPage";

/**
 * Room 03 — RADARStore.
 *
 * The showroom stage is the room's body; the shell carries the store's works
 * and its actions. The stage is lazy so three.js stays out of the entry chunk.
 */
const RegistryRoomStage = lazy(() =>
  import("@/components/rooms/RegistryRoomStage").then((m) => ({
    default: m.RegistryRoomStage,
  })),
);

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "RADARStore — Premium Showroom" },
      {
        name: "description",
        content:
          "RADARStore: a premium physical showroom for RADAR services, products and events, with the architectural billboard.",
      },
    ],
  }),
  component: RADARStoreEntry,
});

function RADARStoreEntry() {
  return (
    <RoomPage
      roomId="radarstore"
      roomKey="market"
      hideHeader
      stage={<RegistryRoomStage roomId="radarstore" />}
    />
  );
}
