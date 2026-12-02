import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";
import { ROOMS } from "@/config/environment";

const room = ROOMS.distribution;

export const Route = createFileRoute("/distribution")({
  head: () => ({
    meta: [
      { title: `${room.title} — RADARMe` },
      { name: "description", content: room.description },
    ],
  }),
  component: () => <RegistryRoomStage roomId="distribution" />,
});
