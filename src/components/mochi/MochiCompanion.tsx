/**
 * RADARMe — Mochi Companion
 * =========================
 *
 * The app's AI presence. Lives in the top-left of the frame overlay at icon
 * size, grows a little on hover/focus/touch, and opens a chat panel when
 * tapped. Replaces the RADARMatrix call-matrix integration as the app's AI
 * system.
 *
 * The figure and its motion are local RADARMe code; everything around it — the
 * frame, the growth, the chat, the season/time dressing — is ours as well.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MochiFigure } from "@/components/mochi/MochiFigure";
import { askMochiServer } from "@/lib/mochi.functions";
import {
  appearanceForDate,
  msUntilNextChange,
  toMochiProps,
  type MochiAppearance,
} from "@/lib/mochiAppearance";

/* ------------------------------------------------------------------ */
/* Chat                                                                */
/* ------------------------------------------------------------------ */

export interface MochiMessage {
  id: string;
  role: "mochi" | "you";
  text: string;
  at: number;
}

/**
 * Local fallback for when the RADARMatrix server is unavailable or not
 * configured. It answers what it can from the app's own registry.
 */
function replyTo(input: string, appearance: MochiAppearance): string {
  const q = input.toLowerCase().trim();

  if (!q) return "Ask me anything about the building.";

  if (/\b(hi|hello|hey|yo|sup)\b/.test(q)) {
    return `${appearance.greeting} Where do you want to go?`;
  }
  if (/\b(time|clock|hour)\b/.test(q)) {
    return `It's ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — ${appearance.label.toLowerCase()}. The windows are showing it.`;
  }
  if (/\b(season|weather|winter|summer|spring|autumn|fall)\b/.test(q)) {
    return `We're in ${appearance.seasonKey}. That's why I'm dressed like this.`;
  }
  if (/\b(who are you|what are you|your name)\b/.test(q)) {
    return "I'm Mochi. I keep the hallway — I know where every door goes.";
  }
  if (/\b(door|room|hallway|corridor|where)\b/.test(q)) {
    return "Every door on the wall is a room. Walk up to one and it opens. The exit door at the end takes you out to the site — and you can come back.";
  }
  if (/\b(music|distribution|radarmusic)\b/.test(q)) {
    return "Music is the celestial room — public. Distribution is the professional studio, and it needs a key.";
  }
  if (/\b(radarkit|kit)\b/.test(q)) {
    return "RADARKit is still being built. When it's ready it'll live behind the professional door.";
  }
  if (/\b(help|what can you do)\b/.test(q)) {
    return "I can tell you where things are, what time it is, and what the building is doing. For anything deeper I'll need the real assistant online.";
  }

  return "I don't have that one yet — the full assistant isn't connected. Try asking me where a room is.";
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export interface MochiCompanionProps {
  /** Where the figure sits. Defaults to the frame overlay's top-left. */
  className?: string;
}

export function MochiCompanion({ className }: MochiCompanionProps) {
  const [appearance, setAppearance] = useState<MochiAppearance>(() =>
    appearanceForDate(new Date()),
  );
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<MochiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [smiling, setSmiling] = useState(false);
  const [touched, setTouched] = useState(false);
  const [matrixConnected, setMatrixConnected] = useState<boolean | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* Re-dress on the season/time boundary. */
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setAppearance(appearanceForDate(new Date()));
        schedule();
      }, msUntilNextChange(new Date()));
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  /* Seed the greeting the first time the panel opens. */
  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        {
          id: "greet",
          role: "mochi",
          text: appearance.greeting,
          at: Date.now(),
        },
      ]);
    }
  }, [open, messages.length, appearance.greeting]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  /* Escape closes. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /* Allow in-app props (e.g. RADARRoom rotary telephone) to open Mochi chatbox. */
  useEffect(() => {
    const onOpenEvent = () => {
      setOpen(true);
      setSmiling(true);
      setTimeout(() => setSmiling(false), 900);
    };
    window.addEventListener("radarme:open-mochi", onOpenEvent);
    return () => window.removeEventListener("radarme:open-mochi", onOpenEvent);
  }, []);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text) return;
    const now = Date.now();
    setMessages((prev) => [...prev, { id: `you-${now}`, role: "you", text, at: now }]);
    setDraft("");

    try {
      const result = await askMochiServer({ data: { input: text } });
      const radar = result.radarMatrix;
      setMatrixConnected(radar.connected);
      const assignments = radar.route?.assignments
        ?.map((assignment) => assignment.name || assignment.agentId)
        .filter(Boolean);
      const routeReply = radar.connected
        ? assignments && assignments.length > 0
          ? `RADARMatrix is online. I routed that through ${assignments.join(" and ")}. I can use the workspace context to help with the next step.`
          : `RADARMatrix is online for workspace ${radar.context?.workspaceId || "the current workspace"}. I have the building context, but that request needs a more specific route.`
        : replyTo(text, appearance);

      setMessages((prev) => [
        ...prev,
        { id: `mochi-${now}`, role: "mochi", text: routeReply, at: Date.now() },
      ]);
    } catch {
      setMatrixConnected(false);
      setMessages((prev) => [
        ...prev,
        { id: `mochi-${now}`, role: "mochi", text: replyTo(text, appearance), at: Date.now() },
      ]);
    }
  }, [draft, appearance]);

  const toggle = useCallback(() => {
    setOpen((v) => !v);
    setSmiling(true);
    setTimeout(() => setSmiling(false), 900);
  }, []);

  const mochiProps = useMemo(() => toMochiProps(appearance), [appearance]);

  return (
    <div
      className={`mochi-root${open ? " is-open" : ""}${smiling ? " is-smiling" : ""}${className ? ` ${className}` : ""}`}
      data-season={appearance.seasonKey}
      data-phase={appearance.phase}
    >
      <button
        type="button"
        className={`mochi-figure${touched ? " is-touched" : ""}`}
        onClick={toggle}
        onPointerDown={() => setTouched(true)}
        onPointerUp={() => setTouched(false)}
        onPointerCancel={() => setTouched(false)}
        onPointerLeave={() => setTouched(false)}
        aria-expanded={open}
        aria-label={`Mochi, the RADARMe assistant — ${appearance.label}. ${open ? "Close chat" : "Open chat"}`}
        title={appearance.label}
      >
        <span className="mochi-figure__canvas">
          <MochiFigure {...mochiProps} smiling={smiling} />
        </span>
      </button>

      {open && (
        <div className="mochi-panel" role="dialog" aria-label="Chat with Mochi">
          <header className="mochi-panel__head">
            <div className="mochi-panel__id">
              <span className="mochi-panel__dot" aria-hidden="true" />
              <div>
                <strong>Mochi</strong>
                <span className="mochi-panel__sub">
                  {appearance.label}
                  {matrixConnected === true ? " · RADARMatrix online" : ""}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="mochi-panel__close"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="mochi-panel__log" ref={scrollRef}>
            {messages.map((m) => (
              <div key={m.id} className={`mochi-msg mochi-msg--${m.role}`}>
                {m.text}
              </div>
            ))}
          </div>

          <form
            className="mochi-panel__compose"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask Mochi…"
              aria-label="Message Mochi"
              autoComplete="off"
            />
            <button type="submit" aria-label="Send" disabled={!draft.trim()}>
              ↑
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default MochiCompanion;
