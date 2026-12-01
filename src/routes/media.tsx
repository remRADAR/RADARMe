import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, BrainCircuit, Play, Search } from "lucide-react";
import { RadarRoomLoungeStage } from "@/components/rooms/RadarRoomLoungeStage";

export const Route = createFileRoute("/media")({
  head: () => ({
    meta: [
      { title: "The RADARRoom" },
      { name: "description", content: "The RADARRoom editorial, broadcast, and discovery studio." },
    ],
  }),
  component: Media,
});

function Media() {
  return (
    <div className="space-y-8 py-4 sm:py-6">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-400">
          Room 07 · The RADARRoom · Retro Culture Lounge
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
          Stay close to the signal.
        </h1>
      </div>

      <RadarRoomLoungeStage />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MediaAction
          to="/network/magazine"
          icon={<BookOpen size={18} />}
          title="Magazine"
          detail="Long-form culture and ideas"
        />
        <MediaAction
          to="/network/tv"
          icon={<Play size={18} />}
          title="RADAR TV"
          detail="Video and visual stories"
        />
        <MediaAction
          to="/network/discovery"
          icon={<Search size={18} />}
          title="Discovery"
          detail="Artists, playlists, and more"
        />
        <MediaAction
          to="/intelligence"
          icon={<BrainCircuit size={18} />}
          title="RADARMatrix"
          detail="Strategy & opportunity room"
        />
      </div>
    </div>
  );
}

function MediaAction({
  to,
  icon,
  title,
  detail,
}: {
  to: "/network/magazine" | "/network/tv" | "/network/discovery" | "/intelligence";
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <Link
      to={to}
      className="glass group flex items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-white/10"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold text-gold-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
      </span>
      <ArrowUpRight
        size={16}
        className="text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      />
    </Link>
  );
}
