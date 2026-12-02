import { createFileRoute } from "@tanstack/react-router";
import { RadarMusicUniverseStage } from "@/components/rooms/RadarMusicUniverseStage";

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

/**
 * Room 02 — RADARMusic.
 *
 * The universe IS the room: the Parallel Universe is the extension of the app,
 * not a separate page, and it carries no DOM furniture over the sky. The room
 * DOM for RADARMusic is the universe itself, so this route mounts the stage
 * alone — deliberately.
 */
function RADARMusicEntry() {
  return <RadarMusicUniverseStage />;
}
