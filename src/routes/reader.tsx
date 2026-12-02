import { createFileRoute } from "@tanstack/react-router";
import { ReaderRoomSpace } from "@/components/rooms/RoomDomSpace";

export const Route = createFileRoute("/reader")({
  head: () => ({
    meta: [
      { title: "The Reading Room — RADARMe" },
      {
        name: "description",
        content:
          "The Reading Room — the reader hall where the RADAR archive is read, and the reader store where it is taken away.",
      },
    ],
  }),
  component: ReaderRoomEntry,
});

/**
 * The Reading Room.
 *
 * The reader hall and the reader store are one room, entered from one door:
 * the hall keeps the long reads, the store keeps the collected editions. It is
 * a DOM space in its own right — shelves, a reading desk and a store counter —
 * not a redirect to the magazine.
 */
function ReaderRoomEntry() {
  return <ReaderRoomSpace />;
}
