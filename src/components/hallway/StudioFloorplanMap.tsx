import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Compass, Footprints, X } from "lucide-react";
import { useMemo } from "react";
import {
  STUDIO_DOORWAYS,
  STUDIO_WALL_FRAMES,
  STUDIO_WINDOWS,
  type StudioDoorway,
} from "@/config/hallwayRegistry";

interface StudioFloorplanMapProps {
  currentAngle: number;
  isDaylight: boolean;
  onWalkToDoorway: (doorway: StudioDoorway) => void;
  onEnterRoom: (doorway: StudioDoorway) => void;
  onClose: () => void;
}

export function StudioFloorplanMap({
  currentAngle,
  isDaylight,
  onWalkToDoorway,
  onEnterRoom,
  onClose,
}: StudioFloorplanMapProps) {
  const cx = 260;
  const cy = 260;
  const rOuter = 198;
  const rInner = 118;
  const rMid = (rOuter + rInner) / 2;

  const nearestDoorway = useMemo(() => {
    const norm = (a: number) => {
      let x = a % (Math.PI * 2);
      if (x < 0) x += Math.PI * 2;
      return x;
    };
    const u = norm(currentAngle);
    let best = STUDIO_DOORWAYS[0];
    let bestDist = Infinity;
    for (const d of STUDIO_DOORWAYS) {
      const diff = Math.abs(norm(d.angle) - u);
      const dist = Math.min(diff, Math.PI * 2 - diff);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }, [currentAngle]);

  const userX = cx + rMid * Math.cos(currentAngle);
  const userY = cy + rMid * Math.sin(currentAngle);
  // Look direction matches hallwayMath poseToPositionAndLookAt (tx = sinTh, tz = -cosTh)
  const tangentX = Math.sin(currentAngle);
  const tangentY = -Math.cos(currentAngle);
  const coneTip1X = userX + (tangentX * 36 - Math.cos(currentAngle) * 18);
  const coneTip1Y = userY + (tangentY * 36 - Math.sin(currentAngle) * 18);
  const coneTip2X = userX + (tangentX * 36 + Math.cos(currentAngle) * 18);
  const coneTip2Y = userY + (tangentY * 36 + Math.sin(currentAngle) * 18);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Studio Hallway Floorplan and Site Map"
      className="studio-hallway-overlay"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--studio-border)] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--studio-accent-text)]">
              Spatial Navigation · {isDaylight ? "Daylight Studio" : "Night Session"}
            </p>
            <h2
              className="mt-1 text-3xl font-semibold uppercase tracking-tight sm:text-4xl"
              style={{ fontFamily: "var(--font-hallway-display)" }}
            >
              Studio Hallway Map
            </h2>
            <p
              className="mt-1 text-sm text-[var(--studio-muted)]"
              style={{ fontFamily: "var(--font-hallway-serif)" }}
            >
              You are currently near{" "}
              <strong className="text-[var(--studio-ink)]">
                {nearestDoorway.number} · {nearestDoorway.title}
              </strong>
              . Click any wing on the ring to walk its doorway or enter directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="studio-hallway-icon-btn"
            aria-label="Return to 3D Studio Hallway"
          >
            <X size={16} aria-hidden />
            <span>Back to Hallway</span>
          </button>
        </header>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(300px,460px)_1fr]">
          {/* Interactive Architectural Ring Floorplan */}
          <div className="rounded-3xl border border-[var(--studio-border)] bg-[var(--studio-panel)] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--studio-muted)]">
              <span className="inline-flex items-center gap-1.5 text-[var(--studio-accent-text)]">
                <Compass size={13} aria-hidden />
                360° Ring Schematic
              </span>
              <span>{STUDIO_WINDOWS.length} Open Windows</span>
            </div>

            <svg
              viewBox="0 0 520 520"
              className="mx-auto block h-auto w-full max-w-[420px]"
              role="img"
              aria-label="Top-down architectural map of the 3D Music Studio Hallway showing your live position, 6 draped windows, and 4 studio doorways"
            >
              <defs>
                <radialGradient id="studio-ring-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="40%" stopColor="var(--studio-accent)" stopOpacity="0.06" />
                  <stop offset="85%" stopColor="var(--studio-accent)" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="var(--studio-accent)" stopOpacity="0" />
                </radialGradient>
              </defs>

              <circle cx={cx} cy={cy} r={rOuter + 24} fill="url(#studio-ring-glow)" />

              {/* Corridor floor band */}
              <circle
                cx={cx}
                cy={cy}
                r={rMid}
                fill="none"
                stroke="var(--studio-border)"
                strokeWidth={rOuter - rInner}
                opacity="0.32"
              />
              {/* Outer & Inner studio walls */}
              <circle
                cx={cx}
                cy={cy}
                r={rOuter}
                fill="none"
                stroke="var(--studio-ink)"
                strokeWidth="2"
                opacity="0.45"
              />
              <circle
                cx={cx}
                cy={cy}
                r={rInner}
                fill="none"
                stroke="var(--studio-ink)"
                strokeWidth="2"
                opacity="0.38"
              />

              {/* 6 Outside Window Bays */}
              {STUDIO_WINDOWS.map((win) => {
                const wx = cx + (rOuter + 2) * Math.cos(win.angle);
                const wy = cy + (rOuter + 2) * Math.sin(win.angle);
                const deg = (win.angle * 180) / Math.PI + 90;
                return (
                  <g key={win.id} transform={`translate(${wx}, ${wy}) rotate(${deg})`}>
                    <rect
                      x="-13"
                      y="-5"
                      width="26"
                      height="10"
                      rx="3"
                      fill={isDaylight ? "#7cc4fa" : "#5e85e8"}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}

              {/* Center core label */}
              <text
                x={cx}
                y={cy - 5}
                textAnchor="middle"
                fill="var(--studio-ink)"
                fontSize="12"
                fontWeight="600"
                letterSpacing="1.6"
                style={{ fontFamily: "var(--font-hallway-display)" }}
              >
                STAY AKTIV STUDIO
              </text>
              <text
                x={cx}
                y={cy + 12}
                textAnchor="middle"
                fill="var(--studio-muted)"
                fontSize="8.5"
                letterSpacing="1.2"
                style={{ fontFamily: "var(--font-hallway-mono)" }}
              >
                {STUDIO_WALL_FRAMES.length} FRAMES · 4 WINGS
              </text>

              {/* Interactive Doorway Nodes */}
              {STUDIO_DOORWAYS.map((door) => {
                const dr = door.side === "outer" ? rOuter : rInner;
                const lx =
                  cx + (door.side === "outer" ? rOuter + 26 : rInner - 18) * Math.cos(door.angle);
                const ly =
                  cy + (door.side === "outer" ? rOuter + 26 : rInner - 18) * Math.sin(door.angle);
                const dx = cx + dr * Math.cos(door.angle);
                const dy = cy + dr * Math.sin(door.angle);
                const isNearest = nearestDoorway.id === door.id;
                return (
                  <g key={door.id} className="cursor-pointer" onClick={() => onWalkToDoorway(door)}>
                    <title>{`${door.number} · ${door.title} — Click to walk to doorway`}</title>
                    <circle
                      cx={dx}
                      cy={dy}
                      r={isNearest ? 10 : 7.5}
                      fill={door.accentHex}
                      stroke={isDaylight ? "#18181b" : "var(--studio-bg)"}
                      strokeWidth="2.5"
                    />
                    <text
                      x={lx}
                      y={ly + 3.5}
                      textAnchor="middle"
                      fill={isNearest ? "var(--studio-accent-text)" : "var(--studio-ink)"}
                      fontSize="10"
                      fontWeight={isNearest ? "700" : "500"}
                      style={{ fontFamily: "var(--font-hallway-mono)" }}
                    >
                      {door.number}
                    </text>
                  </g>
                );
              })}

              {/* Live User Position Beacon + View Cone */}
              <polygon
                points={`${userX},${userY} ${coneTip1X},${coneTip1Y} ${coneTip2X},${coneTip2Y}`}
                fill="var(--studio-accent-text)"
                opacity="0.24"
              />
              <circle
                cx={userX}
                cy={userY}
                r="13"
                fill="var(--studio-accent-text)"
                opacity="0.24"
              />
              <circle
                cx={userX}
                cy={userY}
                r="6.5"
                fill="#ffffff"
                stroke="#18181b"
                strokeWidth="2.2"
              />
            </svg>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--studio-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full border border-zinc-800 bg-white" />
                You are here
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-4 rounded-sm border border-white bg-[#7cc4fa]" />
                Draped Window
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full bg-emerald-500" />
                MotherLand Green
              </span>
            </div>
          </div>

          {/* Connected Studio Rooms & Sub-Components */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            {STUDIO_DOORWAYS.map((door) => {
              const isNearest = nearestDoorway.id === door.id;
              return (
                <article
                  key={door.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                    isNearest
                      ? "border-[var(--studio-accent)] bg-[var(--studio-panel)]"
                      : "border-[var(--studio-border)] bg-[var(--studio-panel)]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono text-[11px] uppercase tracking-[0.16em]"
                        style={{
                          color:
                            door.accentHex.toUpperCase() === "#FFFFFF"
                              ? "var(--studio-accent-text)"
                              : isDaylight && door.accentHex === "#22C55E"
                                ? "#15803d"
                                : isDaylight && door.accentHex === "#7FC8F8"
                                  ? "#0369a1"
                                  : door.accentHex,
                        }}
                      >
                        {door.entryKind === "wing"
                          ? `Wing ${door.number} · 2 Doors`
                          : `Room ${door.number}`}{" "}
                        · {door.side === "outer" ? "Outer Ring" : "Inner Ring"}
                      </span>
                      {isNearest && (
                        <span className="rounded-full border border-[var(--studio-border)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-accent-text)]">
                          Nearby
                        </span>
                      )}
                    </div>
                    <h3
                      className="mt-1.5 text-2xl font-semibold uppercase tracking-tight"
                      style={{ fontFamily: "var(--font-hallway-display)" }}
                    >
                      {door.title}
                    </h3>
                    <p
                      className="mt-1 text-xs text-[var(--studio-muted)]"
                      style={{ fontFamily: "var(--font-hallway-serif)" }}
                    >
                      {door.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {door.subRooms.map((sub) =>
                        sub.externalUrl ? (
                          <a
                            key={sub.label}
                            href={sub.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
                          >
                            {sub.label} ↗
                          </a>
                        ) : (
                          <Link
                            key={`${door.id}-${sub.label}`}
                            to={sub.to}
                            onClick={onClose}
                            className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
                          >
                            {sub.label}
                          </Link>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[var(--studio-border)]">
                    <button
                      type="button"
                      onClick={() => onWalkToDoorway(door)}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--studio-border)] px-3 font-mono text-[10.5px] uppercase tracking-wider hover:border-[var(--studio-accent)]"
                    >
                      <Footprints size={13} aria-hidden />
                      Walk to Door
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnterRoom(door)}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--studio-border)] px-3 font-mono text-[10.5px] font-medium uppercase tracking-wider shadow-sm"
                      style={{
                        background: "var(--studio-accent)",
                        color: "var(--studio-accent-ink)",
                      }}
                    >
                      <span>{door.entryKind === "wing" ? "Open Hallway" : "Enter"}</span>
                      <ArrowUpRight size={13} aria-hidden />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
