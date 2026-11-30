import { useState, type FormEvent } from "react";
import { Send, Sparkles, X } from "lucide-react";
import { STUDIO_DOORWAYS, type StudioDoorway } from "@/config/hallwayRegistry";
import type { MatrixScreenAnchor } from "./StudioHallway3D";

interface MatrixCompanionHUDProps {
  visible: boolean;
  anchorPos: MatrixScreenAnchor | null;
  isRoomMode?: boolean;
  onDismiss: () => void;
  onWalkToDoorway: (doorway: StudioDoorway) => void;
  onOpenMap: () => void;
  onSwitchLighting: (mode: "light" | "dark" | "system") => void;
}

interface MatrixReply {
  prompt: string;
  answer: string;
  suggestedDoor?: StudioDoorway;
}

function resolveMatrixRequest(
  raw: string,
  onWalkToDoorway: (doorway: StudioDoorway) => void,
  onOpenMap: () => void,
  onSwitchLighting: (mode: "light" | "dark" | "system") => void,
): MatrixReply {
  const q = raw.toLowerCase();

  if (q.includes("day") || q.includes("sun") || q.includes("light mode")) {
    onSwitchLighting("light");
    return {
      prompt: raw,
      answer: "Shifted the studio windows and floor ambience to Daylight mode.",
    };
  }
  if (q.includes("night") || q.includes("dark") || q.includes("moon")) {
    onSwitchLighting("dark");
    return {
      prompt: raw,
      answer: "Switched the corridor and skyline windows to Night Session mode.",
    };
  }
  if (q.includes("auto") || q.includes("device") || q.includes("system")) {
    onSwitchLighting("system");
    return {
      prompt: raw,
      answer: "Synced studio lighting live with your device screen mode.",
    };
  }
  if (q.includes("map") || q.includes("where") || q.includes("floor")) {
    onOpenMap();
    return {
      prompt: raw,
      answer: "Opening the Studio Hallway floorplan with your live corridor location.",
    };
  }

  const matchDoor = STUDIO_DOORWAYS.find(
    (d) =>
      q.includes(d.title.toLowerCase()) ||
      (d.id === "door-radarmusic-distribution" &&
        (q.includes("music") || q.includes("distribut") || q.includes("release"))) ||
      (d.id === "door-store-and-hub" &&
        (q.includes("store") ||
          q.includes("hub") ||
          q.includes("submission") ||
          q.includes("pitch"))) ||
      (d.id === "door-motherland-hall" &&
        (q.includes("motherland") ||
          q.includes("hall") ||
          q.includes("community") ||
          q.includes("event"))) ||
      (d.id === "door-the-radar" &&
        (q.includes("radar") ||
          q.includes("radarroom") ||
          q.includes("chart") ||
          q.includes("media"))),
  );

  if (matchDoor) {
    onWalkToDoorway(matchDoor);
    return {
      prompt: raw,
      answer:
        matchDoor.entryKind === "wing"
          ? `Walking with you to ${matchDoor.title}. Step inside to choose between its 2 doors.`
          : `Walking beside you to ${matchDoor.title}. Click the doorway again to enter.`,
      suggestedDoor: matchDoor,
    };
  }

  return {
    prompt: raw,
    answer:
      "Matrix online. Ask me to walk to RADARMusic Distribution, RADARStore & Hub, The MotherLand Hall, The RADAR, or switch Day/Night mode.",
  };
}

export function MatrixCompanionHUD({
  visible,
  anchorPos,
  isRoomMode = false,
  onDismiss,
  onWalkToDoorway,
  onOpenMap,
  onSwitchLighting,
}: MatrixCompanionHUDProps) {
  const [input, setInput] = useState("");
  const [reply, setReply] = useState<MatrixReply>({
    prompt: "Signal Active",
    answer:
      "I’m walking beside you along the studio. Tell me which doorway, twin hall, or lighting mode you want.",
  });

  if (!visible) return null;

  const hasPos =
    !isRoomMode && anchorPos && Number.isFinite(anchorPos.x) && Number.isFinite(anchorPos.y);
  const placeLeftOfBot =
    typeof window !== "undefined" && hasPos ? anchorPos.x > window.innerWidth * 0.54 : false;
  const posStyle = hasPos
    ? {
        left: `clamp(16px, ${Math.round(placeLeftOfBot ? anchorPos.x - 365 : anchorPos.x + 88)}px, calc(100vw - min(340px, calc(100vw - 32px))))`,
        top: `clamp(76px, ${Math.round(anchorPos.y - 95)}px, calc(100dvh - 340px))`,
      }
    : undefined;

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setReply(resolveMatrixRequest(trimmed, onWalkToDoorway, onOpenMap, onSwitchLighting));
    setInput("");
  };

  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(input);
  };

  return (
    <aside
      role="region"
      aria-label="Matrix AI Companion Request Console"
      className="studio-hallway-matrix-card"
      style={posStyle}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--studio-border)] pb-2">
        <div className="flex items-center gap-2">
          <span className="inline-block size-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-cyan-300">
            RADAR Matrix · Companion
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex size-7 items-center justify-center rounded-full border border-[var(--studio-border)] text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
          aria-label="Dismiss Matrix Companion"
          title="Float away"
        >
          <X size={13} aria-hidden />
        </button>
      </div>

      <p
        className="mt-2.5 text-[13px] leading-snug text-[var(--studio-ink)]"
        style={{ fontFamily: "var(--font-hallway-serif)" }}
      >
        {reply.answer}
      </p>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => submit("RADARMusic Distribution")}
          className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
        >
          Distribution
        </button>
        <button
          type="button"
          onClick={() => submit("RADARStore and Hub")}
          className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
        >
          Store &amp; Hub
        </button>
        <button
          type="button"
          onClick={() => submit("The RADAR")}
          className="rounded-full border border-[var(--studio-border)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--studio-muted)] hover:border-[var(--studio-accent)] hover:text-[var(--studio-ink)]"
        >
          The RADAR
        </button>
      </div>

      <form onSubmit={onFormSubmit} className="mt-3 flex items-center gap-1.5">
        <label htmlFor="matrix-companion-input" className="sr-only">
          Ask Matrix Companion
        </label>
        <input
          id="matrix-companion-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Matrix or name a door..."
          className="min-w-0 flex-1 rounded-full border border-[var(--studio-border)] bg-transparent px-3 py-1.5 text-xs text-[var(--studio-ink)] placeholder:text-[var(--studio-muted)] focus:border-[var(--studio-accent)] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send request to Matrix"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--studio-accent)] text-[var(--studio-accent-ink)]"
        >
          <Send size={13} aria-hidden />
        </button>
      </form>

      <div className="mt-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--studio-muted)]">
        <span className="inline-flex items-center gap-1">
          <Sparkles size={10} aria-hidden /> Walks alongside you
        </span>
        <button
          type="button"
          onClick={onDismiss}
          className="underline decoration-[var(--studio-accent)] underline-offset-2 hover:text-[var(--studio-ink)]"
        >
          Float away
        </button>
      </div>
    </aside>
  );
}
