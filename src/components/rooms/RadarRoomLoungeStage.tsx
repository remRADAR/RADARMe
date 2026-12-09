import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Disc3, MessageCircle, Radio, Tv } from "lucide-react";
import { studioAudio } from "@/lib/studioAudio";

type LoungePropId = "tv" | "vinyl" | "boombox" | "telephone" | "magazine";

interface LoungePropMeta {
  id: LoungePropId;
  title: string;
  tag: string;
  detail: string;
  ctaLabel: string;
  to?: "/motherland/feed" | "/network/playlists" | "/network/discovery" | "/network/magazine";
  externalUrl?: string;
  action?: "mochi" | "audio";
}

const LOUNGE_PROPS: Record<LoungePropId, LoungePropMeta> = {
  tv: {
    id: "tv",
    title: "Community Channel",
    tag: "CRT Television · Channel 01",
    detail: "Community updates, conversations, and RADAR programming inside The RADARRoom.",
    ctaLabel: "Open Community Channel",
    externalUrl: "https://www.instagram.com/channel/Abb6oZ2Ug1FKhWyh/",
  },
  vinyl: {
    id: "vinyl",
    title: "STAY AKTIV Vinyl",
    tag: "Crate & Playlists",
    detail:
      "Spin curated selections, releases, and editorial picks stamped with the STAY AKTIV seal.",
    ctaLabel: "Explore Playlists",
    to: "/network/playlists",
  },
  boombox: {
    id: "boombox",
    title: "Stereo Boombox",
    tag: "Listening Deck",
    detail: "Switch hallway soundtrack rotation or enter Listening Discovery across the network.",
    ctaLabel: "Open Discovery",
    to: "/network/discovery",
    action: "audio",
  },
  telephone: {
    id: "telephone",
    title: "Speak to RADAR",
    tag: "In-App Concierge",
    detail: "Opens Mochi in-app studio assistant to guide you through any room or release flow.",
    ctaLabel: "Ring Mochi Assistant",
    action: "mochi",
  },
  magazine: {
    id: "magazine",
    title: "Print & Portrait",
    tag: "RADAR Magazine",
    detail: "Long-form artist interviews, essays, and visual archival stories from the bookcase.",
    ctaLabel: "Read Magazine",
    to: "/network/magazine",
  },
};

const TICKER_LOGOS = [
  "/media/framer-home/ticker-logo-01.png",
  "/media/framer-home/ticker-logo-02.png",
  "/media/framer-home/ticker-logo-03.png",
  "/media/framer-home/ticker-logo-04.png",
  "/media/framer-home/ticker-logo-05.png",
  "/media/framer-home/ticker-logo-06.png",
  "/media/framer-home/ticker-logo-07.png",
  "/media/framer-home/ticker-logo-08.png",
];

export function RadarRoomLoungeStage() {
  const [selectedProp, setSelectedProp] = useState<LoungePropId>("tv");
  const activeMeta = LOUNGE_PROPS[selectedProp];

  const handleTelephoneClick = () => {
    setSelectedProp("telephone");
    window.dispatchEvent(new CustomEvent("radarme:open-mochi"));
  };

  return (
    <section
      aria-label="The RADARRoom Retro Lounge"
      className="relative overflow-hidden rounded-[2rem] border border-amber-500/25 bg-[#0e0c09] text-amber-50 shadow-2xl"
      data-testid="radarroom-lounge-stage"
    >
      {/* Top Official RADARSite Ticker Wall Strip */}
      <div className="flex items-center gap-4 overflow-x-auto border-b border-amber-500/20 bg-black/55 px-4 py-2.5">
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.24em] text-amber-400">
          Ticker Wall
        </span>
        <div className="flex items-center gap-5">
          {TICKER_LOGOS.map((src, idx) => (
            <img
              key={src}
              src={src}
              alt={`RADAR partner ${idx + 1}`}
              className="h-5 w-auto object-contain opacity-85 brightness-110 transition hover:opacity-100"
              loading="eager"
              decoding="sync"
            />
          ))}
        </div>
      </div>

      {/* Exact Enacted Retro Lounge Diorama (matching the reference photo) */}
      <div className="relative aspect-[16/9] min-h-[300px] w-full overflow-hidden bg-[#12110d]">
        <svg
          viewBox="0 0 1280 720"
          className="h-full w-full select-none"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Warm amber-lit retro RADARRoom studio featuring fringed lamp, lava lamp, silver boombox, STAY AKTIV vinyl, static CRT television, framed portrait, books, and beige rotary telephone"
        >
          <defs>
            {/* Room chiaroscuro amber lighting */}
            <radialGradient id="rr-lamp-halo" cx="27%" cy="32%" r="48%">
              <stop offset="0%" stopColor="#ffd77a" stopOpacity="0.95" />
              <stop offset="28%" stopColor="#d97706" stopOpacity="0.46" />
              <stop offset="68%" stopColor="#3a2710" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0e0e0b" stopOpacity="0.96" />
            </radialGradient>
            <linearGradient id="rr-wall-left" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#211f17" />
              <stop offset="65%" stopColor="#26241b" />
              <stop offset="100%" stopColor="#141410" />
            </linearGradient>
            <linearGradient id="rr-wall-right" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#131410" />
              <stop offset="60%" stopColor="#1c1d18" />
              <stop offset="100%" stopColor="#0d0d0a" />
            </linearGradient>
            <linearGradient id="rr-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="rr-lava" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="45%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
            <linearGradient id="rr-tv-static" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="45%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <pattern id="rr-static-grain" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#93c5fd" fillOpacity="0.18" />
              <rect x="0" y="0" width="4" height="2" fill="#f8fafc" fillOpacity="0.42" />
              <rect x="6" y="3" width="4" height="2" fill="#1e293b" fillOpacity="0.28" />
              <rect x="2" y="7" width="5" height="2" fill="#e2e8f0" fillOpacity="0.45" />
              <rect x="8" y="9" width="3" height="2" fill="#0f172a" fillOpacity="0.24" />
            </pattern>
            <linearGradient id="rr-rug" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#855f23" />
              <stop offset="50%" stopColor="#b08236" />
              <stop offset="100%" stopColor="#78531b" />
            </linearGradient>
          </defs>

          {/* Left & Right Corner Walls */}
          <polygon points="0,0 715,0 715,610 0,680" fill="url(#rr-wall-left)" />
          <polygon points="715,0 1280,0 1280,680 715,610" fill="url(#rr-wall-right)" />
          {/* Warm amber lamp wash */}
          <rect x="0" y="0" width="1280" height="720" fill="url(#rr-lamp-halo)" opacity="0.88" />
          {/* Wall corner seam & baseboard */}
          <line x1="715" y1="0" x2="715" y2="610" stroke="#090907" strokeWidth="4" opacity="0.65" />
          <polygon points="715,595 1280,635 1280,668 715,618" fill="#0b0c09" />

          {/* Wood floor & Gold Shag Rug */}
          <polygon points="0,635 715,610 1280,655 1280,720 0,720" fill="#18120c" />
          <polygon
            points="170,638 1120,632 1030,720 120,720"
            fill="url(#rr-rug)"
            stroke="#593e14"
            strokeWidth="3"
          />

          {/* Framed Portrait Art (Upper Right Wall) -> Magazine Hotspot */}
          <g onClick={() => setSelectedProp("magazine")} className="cursor-pointer">
            <rect
              x="928"
              y="0"
              width="210"
              height="152"
              rx="4"
              fill="#4a2815"
              stroke="#241309"
              strokeWidth="8"
            />
            <rect x="944" y="10" width="178" height="126" fill="#2e261f" />
            <ellipse cx="1015" cy="54" rx="34" ry="42" fill="#8b6248" opacity="0.85" />
            <path d="M956,136 Q1025,86 1110,136 Z" fill="#6b442a" opacity="0.72" />
            <rect x="944" y="108" width="178" height="28" fill="#a88c6f" opacity="0.45" />
          </g>

          {/* Founder icon on the RADARSite Playard wall card */}
          <g aria-label="RADARSite Playard founder card">
            <rect
              x="92"
              y="118"
              width="218"
              height="176"
              rx="6"
              fill="#090807"
              stroke="#b07b2a"
              strokeWidth="7"
            />
            <rect x="105" y="131" width="192" height="150" rx="3" fill="#f4ead8" />
            <image
              href="/icons/radarme-source.png"
              x="118"
              y="140"
              width="84"
              height="84"
              preserveAspectRatio="xMidYMid meet"
            />
            <text
              x="216"
              y="170"
              fill="#6f4517"
              fontSize="13"
              fontFamily="monospace"
              letterSpacing="2"
            >
              RADARSITE
            </text>
            <text
              x="216"
              y="194"
              fill="#1c1917"
              fontSize="16"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              PLAYARD
            </text>
            <text
              x="118"
              y="258"
              fill="#6f4517"
              fontSize="10"
              fontFamily="monospace"
              letterSpacing="1.5"
            >
              FOUNDER&apos;S CARD
            </text>
          </g>

          {/* Left Mid-Century Cabinet */}
          <g>
            <rect x="148" y="390" width="372" height="28" rx="3" fill="#4f2915" />
            <rect x="166" y="418" width="340" height="212" fill="#0c0907" />
            <rect x="166" y="418" width="14" height="215" fill="#3b1d0f" />
            <rect x="492" y="418" width="14" height="215" fill="#3b1d0f" />
            {/* Cassettes stack */}
            <rect x="406" y="346" width="52" height="14" rx="2" fill="#e5e7eb" />
            <circle cx="422" cy="353" r="3" fill="#18181b" />
            <circle cx="442" cy="353" r="3" fill="#18181b" />
            <rect x="398" y="362" width="64" height="13" rx="2" fill="#9a3412" />
            <rect x="402" y="376" width="60" height="14" rx="2" fill="#451a03" />
          </g>

          {/* Fringed Parchment Table Lamp */}
          <g>
            <path d="M276,68 L412,68 L472,226 L216,226 Z" fill="url(#rr-shade)" />
            <line x1="276" y1="68" x2="412" y2="68" stroke="#92400e" strokeWidth="6" />
            {/* Fringe tassels */}
            {Array.from({ length: 24 }, (_, idx) => (
              <line
                key={idx}
                x1={222 + idx * 10.6}
                y1="226"
                x2={222 + idx * 10.6}
                y2="252"
                stroke="#fde68a"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            ))}
            {/* Brass neck & ceramic base */}
            <rect x="336" y="226" width="16" height="44" fill="#d97706" />
            <path d="M322,270 Q306,312 326,356 L362,356 Q382,312 366,270 Z" fill="#2a160c" />
            <ellipse cx="344" cy="378" rx="44" ry="12" fill="#1b0e07" />
          </g>

          {/* Glowing Orange Lava Lamp */}
          <g>
            <polygon points="462,390 508,390 499,346 471,346" fill="#78716c" />
            <polygon points="471,346 499,346 492,222 478,222" fill="url(#rr-lava)" />
            <ellipse cx="485" cy="274" rx="7" ry="12" fill="#fef08a" opacity="0.92" />
            <ellipse cx="484" cy="322" rx="9" ry="10" fill="#fde047" opacity="0.88" />
            <polygon points="478,222 492,222 487,188 483,188" fill="#a8a29e" />
          </g>

          {/* Center Wood TV Console */}
          <g>
            <rect x="524" y="424" width="332" height="24" rx="2" fill="#5b2c15" />
            <rect x="546" y="448" width="286" height="184" fill="#170d08" />
            <rect x="556" y="454" width="266" height="16" fill="#3f1e0e" />
            <rect x="556" y="514" width="266" height="10" fill="#3f1e0e" />
            <rect x="556" y="576" width="266" height="10" fill="#3f1e0e" />
            <rect x="538" y="448" width="16" height="192" fill="#472210" />
            <rect x="826" y="448" width="16" height="192" fill="#472210" />
          </g>

          {/* Center Vintage CRT Television -> RADAR TV Hotspot */}
          <g onClick={() => setSelectedProp("tv")} className="cursor-pointer">
            <rect
              x="538"
              y="196"
              width="342"
              height="228"
              rx="14"
              fill="#57534e"
              stroke={selectedProp === "tv" ? "#fbbf24" : "#292524"}
              strokeWidth={selectedProp === "tv" ? "5" : "4"}
            />
            {/* CRT screen glass + static */}
            <rect x="558" y="218" width="242" height="184" rx="18" fill="url(#rr-tv-static)" />
            <rect x="558" y="218" width="242" height="184" rx="18" fill="url(#rr-static-grain)" />
            {/* Dial panel */}
            <rect x="812" y="218" width="54" height="184" rx="4" fill="#1c1917" />
            <circle cx="839" cy="260" r="18" fill="#44403c" stroke="#a8a29e" strokeWidth="2" />
            <circle cx="839" cy="306" r="12" fill="#44403c" stroke="#a8a29e" strokeWidth="2" />
            <rect x="822" y="346" width="34" height="44" fill="#09090b" />
          </g>

          {/* Chrome Stereo Boombox (Bottom-Left Rug) -> Audio / Discovery Hotspot */}
          <g
            onClick={() => {
              setSelectedProp("boombox");
              studioAudio.nextTrack(1);
            }}
            className="cursor-pointer"
          >
            <path
              d="M270,518 L270,486 L464,474 L464,506"
              fill="none"
              stroke="#d6d3d1"
              strokeWidth="10"
              strokeLinejoin="round"
            />
            <rect
              x="236"
              y="514"
              width="264"
              height="148"
              rx="8"
              fill="#a8a29e"
              stroke={selectedProp === "boombox" ? "#fbbf24" : "#44403c"}
              strokeWidth={selectedProp === "boombox" ? "5" : "3"}
            />
            <rect x="250" y="528" width="236" height="30" rx="3" fill="#292524" />
            {/* Speakers */}
            <circle cx="294" cy="608" r="40" fill="#1c1917" stroke="#e7e5e4" strokeWidth="4" />
            <circle cx="294" cy="608" r="15" fill="#44403c" />
            <circle cx="448" cy="608" r="40" fill="#1c1917" stroke="#e7e5e4" strokeWidth="4" />
            <circle cx="448" cy="608" r="15" fill="#44403c" />
            {/* Center cassette door */}
            <rect x="348" y="572" width="52" height="58" rx="3" fill="#292524" stroke="#78716c" />
          </g>

          {/* Leaning Black Vinyl LP with STAY AKTIV Label -> Playlists Hotspot */}
          <g onClick={() => setSelectedProp("vinyl")} className="cursor-pointer">
            <circle
              cx="584"
              cy="558"
              r="98"
              fill="#0a0a0c"
              stroke={selectedProp === "vinyl" ? "#fbbf24" : "#27272a"}
              strokeWidth={selectedProp === "vinyl" ? "5" : "3"}
            />
            <circle cx="584" cy="558" r="82" fill="none" stroke="#27272a" strokeWidth="1.5" />
            <circle cx="584" cy="558" r="66" fill="none" stroke="#18181b" strokeWidth="1.5" />
            <circle cx="584" cy="558" r="48" fill="none" stroke="#27272a" strokeWidth="1.5" />
            <circle cx="584" cy="558" r="34" fill="#f5f5f4" />
            <text
              x="584"
              y="553"
              textAnchor="middle"
              fill="#111827"
              fontSize="16"
              fontWeight="900"
              fontFamily="sans-serif"
              letterSpacing="-0.5"
            >
              STAY
            </text>
            <text
              x="584"
              y="572"
              textAnchor="middle"
              fill="#111827"
              fontSize="16"
              fontWeight="900"
              fontFamily="sans-serif"
              letterSpacing="-0.5"
            >
              AKTIV
            </text>
            <circle cx="584" cy="558" r="3.5" fill="#09090b" />
          </g>

          {/* Right Side Bookcase Table */}
          <g onClick={() => setSelectedProp("magazine")} className="cursor-pointer">
            <rect x="904" y="458" width="236" height="20" rx="2" fill="#29211b" />
            <rect x="916" y="478" width="12" height="175" fill="#171412" />
            <rect x="1114" y="478" width="12" height="175" fill="#171412" />
            {/* Upright vinyl/books on side table */}
            <rect x="916" y="362" width="16" height="96" fill="#dc2626" />
            <rect x="932" y="366" width="14" height="92" fill="#eab308" />
            <rect x="946" y="356" width="18" height="102" fill="#2563eb" />
            <rect x="964" y="360" width="16" height="98" fill="#16a34a" />
            <rect x="980" y="368" width="14" height="90" fill="#f5f5f4" />
            <rect x="998" y="350" width="98" height="108" fill="#1c1512" />
          </g>

          {/* Vintage Beige Rotary Telephone (Bottom-Right on Rug) -> Speak to RADAR Hotspot */}
          <g onClick={handleTelephoneClick} className="cursor-pointer">
            {/* Curled handset cord */}
            <path
              d="M780,670 Q810,695 836,668"
              fill="none"
              stroke="#a8a29e"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <polygon
              points="794,650 822,600 946,600 966,652 948,684 804,684"
              fill="#d6cebd"
              stroke={selectedProp === "telephone" ? "#fbbf24" : "#78716c"}
              strokeWidth={selectedProp === "telephone" ? "4" : "2"}
            />
            {/* Handset */}
            <path
              d="M806,586 Q876,568 958,588 Q974,598 962,616 L944,616 Q884,594 824,616 L802,616 Q790,598 806,586 Z"
              fill="#cfc6b4"
              stroke="#78716c"
              strokeWidth="2"
            />
            {/* Rotary dial */}
            <circle cx="876" cy="642" r="24" fill="#292524" stroke="#f5f5f4" strokeWidth="3" />
            <circle cx="876" cy="642" r="10" fill="#e7e5e4" />
          </g>
        </svg>

        {/* Interactive Hotspot Pins (keyboard-accessible DOM buttons layered cleanly over props) */}
        <button
          type="button"
          onClick={() => setSelectedProp("tv")}
          aria-label="Inspect RADAR TV television"
          style={{ left: "54%", top: "42%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] transition ${
            selectedProp === "tv"
              ? "border-amber-300 bg-amber-400 text-stone-950 shadow-[0_0_20px_rgba(245,158,11,0.75)]"
              : "border-white/25 bg-black/75 text-white hover:border-amber-300"
          }`}
          data-testid="radarroom-hotspot-tv"
        >
          TV · RADAR TV
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedProp("boombox");
            studioAudio.nextTrack(1);
          }}
          aria-label="Inspect Boombox listening deck"
          style={{ left: "29%", top: "78%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] transition ${
            selectedProp === "boombox"
              ? "border-amber-300 bg-amber-400 text-stone-950 shadow-[0_0_20px_rgba(245,158,11,0.75)]"
              : "border-white/25 bg-black/75 text-white hover:border-amber-300"
          }`}
          data-testid="radarroom-hotspot-boombox"
        >
          Boombox
        </button>

        <button
          type="button"
          onClick={() => setSelectedProp("vinyl")}
          aria-label="Inspect STAY AKTIV vinyl crate"
          style={{ left: "45.6%", top: "89%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] transition ${
            selectedProp === "vinyl"
              ? "border-amber-300 bg-amber-400 text-stone-950 shadow-[0_0_20px_rgba(245,158,11,0.75)]"
              : "border-white/25 bg-black/75 text-white hover:border-amber-300"
          }`}
          data-testid="radarroom-hotspot-vinyl"
        >
          Vinyl · Playlists
        </button>

        <button
          type="button"
          onClick={handleTelephoneClick}
          aria-label="Rotary Telephone — Speak to RADAR assistant"
          style={{ left: "70%", top: "86%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] transition ${
            selectedProp === "telephone"
              ? "border-amber-300 bg-amber-400 text-stone-950 shadow-[0_0_20px_rgba(245,158,11,0.75)]"
              : "border-white/25 bg-black/75 text-white hover:border-amber-300"
          }`}
          data-testid="radarroom-hotspot-phone"
        >
          Rotary Phone
        </button>
      </div>

      {/* Selected Lounge Prop Console */}
      <div className="flex flex-col gap-3 border-t border-amber-500/20 bg-black/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
            {selectedProp === "tv" ? (
              <Tv size={18} />
            ) : selectedProp === "vinyl" ? (
              <Disc3 size={18} />
            ) : selectedProp === "boombox" ? (
              <Radio size={18} />
            ) : (
              <MessageCircle size={18} />
            )}
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-400">
              {activeMeta.tag}
            </p>
            <h2 className="font-display text-lg font-semibold text-white">{activeMeta.title}</h2>
            <p className="text-xs text-amber-100/75">{activeMeta.detail}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeMeta.externalUrl ? (
            <a
              href={activeMeta.externalUrl}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-stone-950 transition hover:bg-amber-300"
            >
              {activeMeta.ctaLabel}
              <ArrowUpRight size={14} aria-hidden />
            </a>
          ) : activeMeta.to ? (
            <Link
              to={activeMeta.to}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-stone-950 transition hover:bg-amber-300"
            >
              {activeMeta.ctaLabel}
              <ArrowUpRight size={14} aria-hidden />
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleTelephoneClick}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-stone-950 transition hover:bg-amber-300"
            >
              {activeMeta.ctaLabel}
              <MessageCircle size={14} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
