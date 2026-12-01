import { createFileRoute } from "@tanstack/react-router";
import { RadarRoomGLStage } from "@/components/rooms/RadarRoomGLStage";

export const Route = createFileRoute("/media")({
  head: () => ({
    meta: [
      { title: "The RADARRoom" },
      {
        name: "description",
        content:
          "The RADARRoom — a fully WebGL retro culture lounge you step into through the door.",
      },
    ],
  }),
  component: RADARRoomEntry,
});

function RADARRoomEntry() {
  return <RadarRoomGLStage />;
}
