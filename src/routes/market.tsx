import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";
import { RoomDomSpace } from "@/components/rooms/RoomDomSpace";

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

/**
 * Room 03 — RADARStore.
 *
 * The showroom stage is the room's body; the DOM space restores the store's
 * interior — its catalogue, orders and wallet furniture, and the element
 * workspace built for it. The sheet is docked, so the showroom stays visible.
 */
function RADARStoreEntry() {
  return (
    <>
      <RegistryRoomStage roomId="radarstore" />
      <RoomDomSpace roomId="radarstore" roomKey="market" hideHeader />
    </>
  );
}
