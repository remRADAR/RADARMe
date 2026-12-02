import { createFileRoute } from "@tanstack/react-router";
import { ReaderRoomSpace } from "@/components/rooms/RoomDomSpace";

export const Route = createFileRoute("/reader")({
  head: () => ({
    meta: [
      { title: "The Reading Room — RADARMe" },
      {
        name: "description",
        content:
          "The reader hall and reader store: the RADAR archive, read in the hall and taken away from the store.",
      },
    ],
  }),
  component: ReaderEntry,
});

/**
 * The reader room.
 *
 * The first passage into the reader hall / reader store. It is a room in its
 * own right — shelves, a reading desk, and the store counter — reached through
 * its own door in the hallway.
 */
function ReaderEntry() {
  return <ReaderRoomSpace />;
}
