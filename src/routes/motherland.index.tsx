import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Heart,
  MessageCircle,
  Play,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";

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
  component: MotherlandPortal,
});

const STREAM = [
  {
    kind: "Listening room",
    title: "Soft launch: songs for the water",
    author: "Isla Moreno",
    detail: "Songwriter · Madrid",
    to: "/motherland/events" as const,
    accent: "from-[#e7b99e] to-[#b76d66]",
    icon: Play,
  },
  {
    kind: "Mentorship",
    title: "Make room for the work",
    author: "Amara Okonkwo",
    detail: "Producer · Lagos",
    to: "/motherland/mentorship" as const,
    accent: "from-[#c2d6c3] to-[#719e88]",
    icon: Sparkles,
  },
  {
    kind: "Community note",
    title: "What are you making this season?",
    author: "MOTHERLand circle",
    detail: "184 women are sharing today",
    to: "/motherland/feed" as const,
    accent: "from-[#e8d8a9] to-[#bd9b56]",
    icon: MessageCircle,
  },
] as const;

const PERKS = [
  { label: "Creative feed", to: "/motherland/feed" as const },
  { label: "Mentorship", to: "/motherland/mentorship" as const },
  { label: "Learning centre", to: "/motherland/learning" as const },
  { label: "Events by the water", to: "/motherland/events" as const },
];

function MotherlandPortal() {
  return (
    <section
      className="motherland-outside-view relative min-h-full overflow-y-auto bg-[#102c32] text-[#f4f0e6]"
      data-testid="motherland-outside-view"
    >
      <div className="motherland-lakeside absolute inset-0 overflow-hidden" aria-hidden>
        <div className="motherland-sky absolute inset-0" />
        <div className="motherland-sun absolute right-[13%] top-[13%] h-24 w-24 rounded-full bg-[#f7dfad]/70 blur-[2px] sm:h-32 sm:w-32" />
        <div className="motherland-hills absolute inset-x-0 bottom-[35%] h-[28%] bg-[linear-gradient(165deg,transparent_0_22%,#274f4a_23%_42%,transparent_43%),linear-gradient(200deg,transparent_0_28%,#1f4645_29%_55%,transparent_56%)] opacity-90" />
        <div className="motherland-forest absolute inset-x-[-5%] bottom-[30%] h-[25%] rounded-[50%_50%_0_0] bg-[radial-gradient(ellipse_at_12%_70%,#173b3a_0_14%,transparent_15%),radial-gradient(ellipse_at_28%_56%,#1b4540_0_17%,transparent_18%),radial-gradient(ellipse_at_45%_75%,#123632_0_15%,transparent_16%),radial-gradient(ellipse_at_67%_58%,#1d4b42_0_18%,transparent_19%),radial-gradient(ellipse_at_89%_74%,#123531_0_17%,transparent_18%)]" />
        <div className="motherland-water absolute inset-x-0 bottom-0 h-[45%] bg-[linear-gradient(180deg,#5a908b_0%,#2c696e_34%,#164953_100%)] opacity-95" />
        <div className="absolute inset-x-0 bottom-[22%] h-16 bg-[repeating-linear-gradient(175deg,transparent_0_10px,rgba(232,220,177,.16)_11px_12px,transparent_13px_22px)] opacity-70" />
        <div className="motherland-reed absolute bottom-0 left-[8%] h-[28%] w-20 rotate-[-7deg] border-l-2 border-[#a9bd87]/50" />
        <div className="motherland-reed absolute bottom-0 right-[11%] h-[24%] w-16 rotate-[9deg] border-l-2 border-[#a9bd87]/40" />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-[1500px] flex-col px-5 pb-10 pt-5 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-white/70 transition-colors hover:text-white"
          >
            <Compass size={15} /> MOTHERLand
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/auth/login"
              className="hidden rounded-full border border-white/25 bg-black/10 px-4 py-2 text-xs font-medium text-white/85 backdrop-blur-md transition-colors hover:bg-white/15 sm:inline-flex"
            >
              Log in
            </Link>
            <Link
              to="/auth/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#f1d8ae] px-4 py-2 text-xs font-semibold text-[#234344] shadow-lg shadow-black/10 transition-transform hover:-translate-y-0.5 active:scale-95"
            >
              Enter the circle <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        <div className="mt-10 grid flex-1 gap-8 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.62fr)] lg:items-end">
          <div className="max-w-2xl self-end pb-4 lg:pb-12">
            <p className="mb-4 flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-[#e5d4a9]">
              <Waves size={14} /> outside the noise
            </p>
            <h1 className="max-w-xl font-display text-[clamp(3.25rem,10vw,8rem)] font-semibold leading-[0.82] tracking-[-0.07em] text-[#fbf5e8]">
              Come as you are.
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
              MOTHERLand is a slower place to find your people, gather new ideas, and make the next
              thing. Step out to the lake, then follow the signal that feels like yours.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {PERKS.map((perk) => (
                <Link
                  key={perk.to}
                  to={perk.to}
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/10 px-3 py-2 text-xs text-white/80 backdrop-blur-md transition-colors hover:border-[#f1d8ae]/70 hover:bg-white/15"
                >
                  {perk.label} <ArrowRight size={13} />
                </Link>
              ))}
            </div>
          </div>

          <aside className="rounded-[2rem] border border-white/20 bg-[#12383d]/65 p-3 shadow-2xl shadow-[#071c20]/30 backdrop-blur-xl lg:mb-8">
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-[#e5d4a9]">The stream</p>
                <p className="mt-1 text-sm font-medium text-white/85">
                  Signals from the sisterhood
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6e4c8]/15 px-2.5 py-1 text-[10px] text-[#d6e4c8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c9e5ad] shadow-[0_0_10px_#c9e5ad]" />{" "}
                Live
              </span>
            </div>
            <div className="space-y-2">
              {STREAM.map((item) => (
                <Link
                  key={item.title}
                  to={item.to}
                  className="group grid grid-cols-[76px_minmax(0,1fr)] gap-3 rounded-[1.35rem] border border-white/10 bg-white/[0.07] p-2 transition-colors hover:bg-white/[0.14]"
                >
                  <div
                    className={`grid min-h-24 place-items-center rounded-[1rem] bg-gradient-to-br ${item.accent}`}
                  >
                    <item.icon size={19} className="text-white/85" />
                  </div>
                  <div className="min-w-0 py-1 pr-1">
                    <p className="text-[9px] uppercase tracking-[0.18em] text-[#e5d4a9]">
                      {item.kind}
                    </p>
                    <h2 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white/95 group-hover:text-[#f1d8ae]">
                      {item.title}
                    </h2>
                    <p className="mt-2 truncate text-[11px] text-white/55">
                      {item.author} · {item.detail}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
            <Link
              to="/motherland/feed"
              className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-[#f1d8ae]/35 px-3 py-2.5 text-xs font-medium text-[#f1d8ae] transition-colors hover:bg-[#f1d8ae]/10"
            >
              Open the full stream <ArrowRight size={14} />
            </Link>
          </aside>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-4 text-[11px] text-white/55">
          <span className="inline-flex items-center gap-2">
            <Users size={14} /> 2,418 women creating this week
          </span>
          <span className="inline-flex items-center gap-2">
            <Heart size={13} /> a portal for generous ambition
          </span>
          <Link
            to="/motherland/discovery"
            className="inline-flex items-center gap-1 text-[#f1d8ae] hover:underline"
          >
            Find your people <ArrowRight size={12} />
          </Link>
        </footer>
      </div>
    </section>
  );
}
