import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";

export const Route = createFileRoute("/hub/")({
  head: () => ({
    meta: [
      { title: "RADAR Hub — Submissions & Opportunities" },
      {
        name: "description",
        content:
          "RADAR Hub: the professional reception and participation centre for submissions, requests, applications and opportunities.",
      },
    ],
  }),
  component: () => <RegistryRoomStage roomId="radarhub" />,
});
