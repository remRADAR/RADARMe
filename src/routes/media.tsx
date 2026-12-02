import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RoomPage } from "@/components/rooms/RoomPage";

/**
 * Room 07 — The RADARRoom.
 *
 * The WebGL lounge is the room's body; the shell carries the room's works and
 * its actions (RADAR TV, Music Discovery, Listening, Speak to RADAR).
 */
const RadarRoomGLStage = lazy(() =>
  import("@/components/rooms/RadarRoomGLStage").then((m) => ({
    default: m.RadarRoomGLStage,
  })),
);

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
  return <RoomPage roomId="radarroom" roomKey="media" hideHeader stage={<RadarRoomGLStage />} />;
}
