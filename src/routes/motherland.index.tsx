import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";

export const Route = createFileRoute("/motherland/")({
  head: () => ({
    meta: [
      { title: "MOTHERLand — RADARMe" },
      {
        name: "description",
        content: "MOTHERLand — a premium ecosystem dedicated to empowering female creatives.",
      },
    ],
  }),
  component: MotherlandEntry,
});

function MotherlandEntry() {
  return <RegistryRoomStage roomId="motherland" />;
}
