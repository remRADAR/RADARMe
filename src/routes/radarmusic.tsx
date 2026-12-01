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

function RADARMusicEntry() {
  return <RadarMusicUniverseStage />;
}
