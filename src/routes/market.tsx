import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BriefcaseBusiness, CalendarHeart, WalletCards } from "lucide-react";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Market — RADARMe" },
      { name: "description", content: "Services and opportunities across the RADARMe ecosystem." },
    ],
  }),
  component: Market,
});

function Market() {
  return (
    <div className="min-h-[calc(100svh-1rem)] space-y-8 py-6 sm:py-10">
      <section className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-10 lg:p-12">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.95fr] lg:items-end">
          <div className="relative">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              <BriefcaseBusiness size={13} aria-hidden />
              Room 03 · RADARStore Showroom
            </div>
            <h1 className="max-w-xl text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">
              Build the career around the work.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground sm:text-base">
              A physical-style showroom for RADAR services, events, and merchandise plinths.
              Commerce remains demo state until a verified backend is connected.
            </p>
          </div>

          {/* Architectural Showroom Billboard & Plinth Preview */}
          <div className="rounded-2xl border border-white/12 bg-black/45 p-5 shadow-inner">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
              RADAR Billboard · Plinth Showcase
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
              <Link
                to="/hub"
                className="rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-gold/50"
              >
                <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Plinth 01
                </span>
                <span className="mt-1 block text-xs font-semibold">Services</span>
              </Link>
              <Link
                to="/hub/orders"
                className="rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-gold/50"
              >
                <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Plinth 02
                </span>
                <span className="mt-1 block text-xs font-semibold">Orders</span>
              </Link>
              <Link
                to="/motherland/events"
                className="rounded-xl border border-white/10 bg-white/5 p-3 transition hover:border-gold/50"
              >
                <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Plinth 03
                </span>
                <span className="mt-1 block text-xs font-semibold">Events</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        <MarketAction
          to="/hub"
          icon={<BriefcaseBusiness size={18} />}
          title="Service catalogue"
          detail="Growth, business, and career"
        />
        <MarketAction
          to="/hub/orders"
          icon={<WalletCards size={18} />}
          title="Orders & wallet"
          detail="Review mock activity"
        />
        <MarketAction
          to="/motherland/events"
          icon={<CalendarHeart size={18} />}
          title="Free events"
          detail="Discover community rooms"
        />
      </div>
    </div>
  );
}

function MarketAction({
  to,
  icon,
  title,
  detail,
}: {
  to: "/hub" | "/hub/orders" | "/motherland/events";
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
