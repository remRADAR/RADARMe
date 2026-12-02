import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Compass, DoorOpen } from "lucide-react";

import { resolvePath } from "@/config/environment/routeResolution";

/**
 * The catch-all door.
 * ===================
 *
 * RADARMe is a building, not a website. A visitor who types a corridor that
 * does not exist should not be dropped on a blank 404 — they should be stood
 * back in the building, told which door they were looking for, and pointed at
 * the nearest real room.
 *
 * This file is what makes the routing exhaustive: because `$.tsx` exists, the
 * router always has a file to render. There is no URL that resolves to no
 * file. The contract suite asserts that this route exists and that it renders
 * a real destination for any input.
 */
export const Route = createFileRoute("/$")({
  // A known alternate spelling is not a dead end — it is the same door under
  // another name. Redirect before render so the address bar ends up canonical.
  beforeLoad: ({ location }) => {
    const resolution = resolvePath(location.pathname);
    if (resolution.kind === "alias" && resolution.path) {
      throw redirect({ to: resolution.path, replace: true });
    }
  },
  head: () => ({
    meta: [
      { title: "No such door — RADARMe" },
      {
        name: "description",
        content: "That corridor does not exist. The nearest room and the way back to the hallway.",
      },
    ],
  }),
  component: UnknownDoor,
});

function UnknownDoor() {
  const router = useRouter();
  const pathname = router.state.location.pathname;
  const resolution = resolvePath(pathname);
  const nearest = resolution.suggestion;

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-surface-2 text-muted-foreground hairline">
          <DoorOpen size={24} />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
            No such door
          </p>
          <h1 className="font-display text-2xl font-semibold leading-tight text-foreground">
            That corridor isn&apos;t in the building
          </h1>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono text-foreground/80">{resolution.requested}</span>{" "}
            doesn&apos;t lead anywhere yet. You&apos;re still inside — here&apos;s the nearest room.
          </p>
        </div>

        <div className="space-y-2">
          <Link
            to={nearest.path}
            className="flex w-full items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 text-left transition-colors hover:bg-accent hairline"
          >
            <span className="min-w-0">
              <span className="block text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Nearest room
              </span>
              <span className="block truncate text-sm font-medium text-foreground">
                {nearest.label}
              </span>
            </span>
            <Compass size={18} className="shrink-0 text-muted-foreground" />
          </Link>

          <Link
            to="/"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={16} />
            Back to the hallway
          </Link>
        </div>
      </div>
    </div>
  );
}
