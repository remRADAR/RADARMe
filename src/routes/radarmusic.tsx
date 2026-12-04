import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RoomPage } from "@/components/rooms/RoomPage";

/**
 * Room 02 — RADARMusic: the Celestial Universe.
 *
 * The universe IS the room. The Parallel Universe is the extension of the app,
 * not a separate page, and its design forbids DOM furniture over the sky: the
 * only text on it is the four destination titles, sitting on their stars as
 * coordinates.
 *
 * So the shell wraps it in its `bare` variant. The shell still owns the room —
 * it supplies the stage slot, the lazy boundary that keeps three.js out of the
 * entry chunk, and the room identity from the registry — but it adds no sheet,
 * no header and no action bar over the universe. The room's destinations are
 * already rendered, as the stars, by the stage itself.
 *
 * The stage is lazy for the same reason as every other room: it is three.js.
 */
const RadarMusicUniverseStage = lazy(() =>
  import("@/components/rooms/RadarMusicUniverseStage").then((m) => ({
    default: m.RadarMusicUniverseStage,
  })),
);

export const Route = createFileRoute("/radarmusic")({
  head: () => ({
    meta: [
      { title: "RADARMusic — The Celestial Universe" },
      {
        name: "description",
        content:
          "Public music discovery parallel universe anchored by the RADAR moon and celestial star waypoints.",
      },
    ],
  }),
  component: RADARMusicEntry,
});

function RADARMusicEntry() {
  return (
    <RoomPage
      roomId="radarmusic"
      variant="bare"
      stageTone="dark"
      stage={<RadarMusicUniverseStage />}
    />
  );
}
