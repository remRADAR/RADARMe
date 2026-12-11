import { createFileRoute } from "@tanstack/react-router";
import { RemRadarPortfolio } from "@/components/remradar/RemRadarPortfolio";

export const Route = createFileRoute("/remradar")({
  head: () => ({
    meta: [
      { title: "remRADAR — Official Media Signal" },
      {
        name: "description",
        content:
          "The official remRADAR media page for RADARCharts by REM: releases, official videos, and the Royal Empire Management catalog.",
      },
      { property: "og:title", content: "remRADAR — Official Media Signal" },
      {
        property: "og:description",
        content:
          "Official releases, official videos, and the living catalog behind RADARCharts by REM.",
      },
      { property: "og:url", content: "https://rem.radarcharts.net/" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/media/remradar/radar-reference.png" },
      { property: "og:image:alt", content: "Celestial RADARMusic moon reference" },
    ],
    links: [{ rel: "canonical", href: "https://rem.radarcharts.net/" }],
  }),
  component: RemRadarPortfolio,
});
