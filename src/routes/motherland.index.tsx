import { createFileRoute } from "@tanstack/react-router";
import { MotherlandLakeside } from "@/components/motherland/MotherlandLakeside";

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

/**
 * Room 06 — MotherLand.
 *
 * The room IS the open space. The lakeside build already carries the room's
 * header, its ways in (the perks), and its live stream — so it is the room's
 * DOM, not a layer stacked on top of one. Adding a second DOM sheet here would
 * put two interiors in the same viewport.
 */
function MotherlandHome() {
  return <MotherlandLakeside />;
}
