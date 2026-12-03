import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RoomPage } from "@/components/rooms/RoomPage";

/**
 * Room 06 — MotherLand.
 *
 * The room IS the open space. The lakeside build already carries the room's
 * own header, its ways in (the perks), and its live stream — so it is the
 * room's DOM, not a layer stacked on top of one. Adding a second DOM sheet
 * here would put two interiors in the same viewport.
 *
 * So the shell wraps it in its `bare` variant: the shell owns the room (stage
 * slot, lazy boundary, registry identity), and the lakeside is the room's
 * body, unchanged. Its design is not restyled — the shell adds nothing over
 * it.
 *
 * The lakeside is lazy so its CSS scenery and content stay out of the entry
 * chunk, exactly like every other room's body.
 */
const MotherlandLakeside = lazy(() =>
  import("@/components/motherland/MotherlandLakeside").then((m) => ({
    default: m.MotherlandLakeside,
  })),
);

export const Route = createFileRoute("/motherland/")({
  head: () => ({
    meta: [
      { title: "MOTHERLand — RADARMe" },
      {
        name: "description",
        content: "MOTHERLand — a lakeside creative portal for women building culture together.",
      },
    ],
  }),
  component: MotherlandHome,
});

function MotherlandHome() {
  return (
    <RoomPage roomId="motherland" variant="bare" stageTone="dark" stage={<MotherlandLakeside />} />
  );
}
