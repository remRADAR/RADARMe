import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Compass, DoorOpen, ExternalLink } from "lucide-react";
import type { BranchDoorDestination, StudioDoorway } from "@/config/hallwayRegistry";

interface TwinDoorHallwayProps {
  wing: StudioDoorway;
  onEnterRoute: (route: string) => void;
  onClose: () => void;
}

/**
 * Spatial Twin-Door Wing Hallway ("<hallway pointing to 2 doors>") rendered inside
 * the Studio Hallway stage when entering RADARStore and Hub or The RADAR.
 */
export function TwinDoorHallway({ wing, onEnterRoute, onClose }: TwinDoorHallwayProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const doors = wing.branchDoors ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${wing.title} — 2-Door Hallway`}
      data-testid="twin-door-hallway"
      className="studio-wing-overlay"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-2 pb-24">
        {/* Architectural Corridor Header (Top-left stays clean/empty) */}
        <div className="text-center">
          <p
            className="inline-flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em]"
            style={{
              color:
                wing.accentHex.toUpperCase() === "#FFFFFF"
                  ? "var(--studio-accent-text)"
                  : wing.accentHex,
            }}
          >
            <Compass size={13} aria-hidden />
            <span>
              Wing {wing.number} · {wing.subtitle}
            </span>
          </p>
          <h1
            className="mt-1.5 text-3xl font-semibold uppercase tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-hallway-display)" }}
          >
            {wing.title}
          </h1>
          <p
            className="mx-auto mt-2 max-w-xl text-sm text-[var(--studio-muted)] sm:text-base"
            style={{ fontFamily: "var(--font-hallway-serif)" }}
          >
            {wing.description}
          </p>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--studio-border)] bg-[var(--studio-panel)] px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--studio-ink)] transition-colors hover:border-[var(--studio-accent)]"
            >
              <ArrowLeft size={14} aria-hidden />
              <span>Return to Main Hallway</span>
            </button>
          </div>
        </div>

        {/* Perspective Corridor Floor Guide pointing Left & Right to 2 Doors */}
        <div className="studio-wing-corridor">
          <div className="studio-wing-corridor__runner" aria-hidden="true">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--studio-accent-text)]">
              ← {doors[0]?.label}
            </span>
            <span className="h-px flex-1 bg-gradient-to-r from-[var(--studio-accent-text)]/50 via-[var(--studio-accent-text)]/20 to-[var(--studio-accent-text)]/50" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--studio-accent-text)]">
              {doors[1]?.label} →
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {doors.map((door, idx) => (
              <BranchDoorCard
                key={door.id}
                door={door}
                side={idx === 0 ? "left" : "right"}
                onEnterRoute={onEnterRoute}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function BranchDoorCard({
  door,
  side,
  onEnterRoute,
}: {
  door: BranchDoorDestination;
  side: "left" | "right";
  onEnterRoute: (route: string) => void;
}) {
  const isExternal = Boolean(door.externalUrl);

  return (
    <article
      className={`studio-wing-door group ${side === "left" ? "is-left" : "is-right"}`}
      style={{ "--door-accent": door.accentHex } as React.CSSProperties}
    >
      {/* Overhead Illuminated Door Tag */}
      <div className="studio-wing-door__plaque">
        <span
          className="font-mono text-[10.5px] uppercase tracking-[0.18em]"
          style={{ color: door.accentHex }}
        >
          {door.tag}
        </span>
      </div>

      {/* Physical Studio Door Leaf + Brass Cornice + Spill Glow (High-contrast warm ink inside dark oak recess) */}
      <div className="studio-wing-door__portal">
        <div className="studio-wing-door__cornice" />
        <div className="studio-wing-door__interior">
          <div className="studio-wing-door__leaf">
            <span className="studio-wing-door__glass" />
            <span className="studio-wing-door__handle" />
            <span className="studio-wing-door__kickplate" />
          </div>
          <div className="relative z-10 flex flex-col items-center px-5 text-center">
            <h2
              className="text-3xl font-semibold uppercase tracking-tight text-[#FAF6EE] sm:text-4xl"
              style={{ fontFamily: "var(--font-hallway-display)" }}
            >
              {door.label}
            </h2>
            <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#DDD5C7]">
              {door.subtitle}
            </p>
            <p
              className="mt-3 max-w-xs text-xs leading-relaxed text-[#E7E0D4] sm:text-sm"
              style={{ fontFamily: "var(--font-hallway-serif)" }}
            >
              {door.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {isExternal && door.externalUrl ? (
                <a
                  href={door.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 rounded-full px-5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] transition-transform group-hover:scale-[1.03]"
                  style={{
                    background: door.accentHex,
                    color: "#17140d",
                  }}
                >
                  <ExternalLink size={14} aria-hidden />
                  <span>Open {door.label}</span>
                  <ArrowUpRight size={14} aria-hidden />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => door.to && onEnterRoute(door.to)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full px-5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] transition-transform group-hover:scale-[1.03]"
                  style={{
                    background: door.accentHex,
                    color: "#17140d",
                  }}
                >
                  <DoorOpen size={14} aria-hidden />
                  <span>Enter {door.label}</span>
                  <ArrowUpRight size={14} aria-hidden />
                </button>
              )}
            </div>

            {door.subLinks && door.subLinks.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {door.subLinks.map((sub) => (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#EDE6D8] hover:border-[var(--door-accent)] hover:text-white"
                  >
                    {sub.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
