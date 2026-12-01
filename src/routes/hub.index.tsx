import { createFileRoute } from "@tanstack/react-router";
import { RegistryRoomStage } from "@/components/rooms/RegistryRoomStage";

export const Route = createFileRoute("/hub/")({
  head: () => ({
    meta: [
      { title: "RADARHub — Services" },
      {
        name: "description",
        content:
          "The business engine of RADARMe. Career, business and growth services grouped in one place.",
      },
    ],
  }),
  component: RADARHubEntry,
});

function RADARHubEntry() {
  return <RegistryRoomStage roomId="radarhub" />;
}
