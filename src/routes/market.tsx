import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";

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
  return <RegistryRoomStage roomId="radarstore" />;
}
