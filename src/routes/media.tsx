import { createFileRoute } from "@tanstack/react-router";
import { RadarRoomGLStage } from "@/components/rooms/RadarRoomGLStage";
import { RoomDomSpace } from "@/components/rooms/RoomDomSpace";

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

/**
 * Room 07 — The RADARRoom.
 *
 * The WebGL lounge is the room's body; the DOM space is its interior — the
 * room's own header, its destinations, and the element workspace that was
 * built for it. The sheet is docked, so the lounge stays visible above it.
 */
function RADARRoomEntry() {
  return (
    <>
      <RadarRoomGLStage />
      <RoomDomSpace roomId="radarroom" roomKey="media" hideHeader />
    </>
  );
}
