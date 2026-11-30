import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";

export function MusicFirstStage() {
  const tracks = [
    ["01", "TELMAN", "Moov Different", "+18%"],
    ["02", "Odenose", "Outside the Lines", "+12%"],
    ["03", "KEASUNGS", "New Signal", "+9%"],
  ];

  return (
    <section className="radar-visual-stage" aria-labelledby="visual-stage-title">
      <div className="radar-stage-glow" aria-hidden="true" />
      <header className="flex items-center justify-between border-b border-hairline px-4 py-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-gold">Music intelligence</p>
          <h2 id="visual-stage-title" className="mt-1 text-sm font-semibold">
            On The Radar · Lagos Hot 50
          </h2>
        </div>
        <span className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.12em] text-emerald-400">
          <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
          Live updates
        </span>
      </header>
      <div className="grid gap-3 p-4 sm:grid-cols-[1.1fr_.9fr]">
        <div className="rounded-xl border border-hairline bg-surface-2/80 p-4">
          <div className="flex items-end gap-1" aria-label="Waveform preview">
            <span className="text-xs font-mono text-muted-foreground">NOW PLAYING</span>
            {Array.from({ length: 32 }, (_, i) => (
              <motion.span
                key={i}
                className="w-1 rounded-full bg-gold/70"
                initial={{ height: `${12 + ((i * 17) % 28)}px` }}
                animate={{
                  height: [
                    `${10 + ((i * 13) % 20)}px`,
                    `${20 + ((i * 19) % 28)}px`,
                    `${12 + ((i * 17) % 28)}px`,
                  ],
                }}
                transition={{
                  duration: 1.1 + (i % 5) * 0.12,
                  repeat: Infinity,
                  repeatType: "mirror",
                  ease: "easeInOut",
                  delay: i * 0.018,
                }}
              />
            ))}
          </div>
          <p className="mt-5 text-lg font-semibold">Moov Different</p>
          <p className="text-xs text-muted-foreground">TELMAN · featured on RADARMe</p>
          <Link
            to="/network/playlists"
            className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-foreground px-3 text-xs font-semibold text-background"
          >
            Open listening route <ChevronRight size={14} />
          </Link>
        </div>
        <div className="divide-y divide-hairline rounded-xl border border-hairline bg-surface-2/60">
          {tracks.map(([rank, artist, title, change]) => (
            <Link
              key={rank}
              to="/network/spotlight"
              className="flex min-h-16 items-center gap-3 px-3 transition-colors hover:bg-surface-3/60"
            >
              <span className="w-5 text-[11px] font-mono text-muted-foreground">{rank}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">{title}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{artist}</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-400">{change}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
