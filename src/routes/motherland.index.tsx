import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";

export const Route = createFileRoute("/motherland/")({
  head: () => ({
    meta: [
      { title: "MotherLand — RADARMe" },
      {
        name: "description",
        content:
          "MotherLand: an open natural world for RADARMe community and membership, initially centred on female artists and creators.",
      },
    ],
  }),
  component: () => <RegistryRoomStage roomId="motherland" />,
});
