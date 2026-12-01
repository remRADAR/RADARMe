import { useEffect, useId, useRef, useState } from "react";
import type { MochiEyes, MochiMaterial, MochiShape } from "@/lib/mochiAppearance";

export interface LocalMochiProps {
  shape: MochiShape;
  eyes: MochiEyes;
  fill: string;
  material: MochiMaterial;
  eyeColor?: string;
  smiling?: boolean;
  outfit?: {
    season?: "off" | "auto" | "christmas";
    color?: string;
    accent?: string;
    snow?: boolean;
  };
  labels?: {
    altText?: string;
  };
}

/**
 * Local zero-network interactive Mochi AI character.
 * Supports seasonal silhouettes, eye styles, smooth cursor tracking,
 * gentle periodic blinking, winter hat/scarf attire, and happy tap smile.
 */
export function MochiFigure({
  shape,
  eyes,
  fill,
  material,
  eyeColor = "#16202B",
  smiling = false,
  outfit,
}: LocalMochiProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);

  const hasOutfit = outfit?.season === "auto" || outfit?.season === "christmas";
  const hatColor = outfit?.color ?? "#B5382F";
  const accentColor = outfit?.accent ?? "#F3ECDD";
  const showSnow = Boolean(outfit?.snow);

  // Subtle periodic natural blink
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let timer: ReturnType<typeof setTimeout>;
    let endTimer: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      const delay = 2800 + Math.round(Math.random() * 2600);
      timer = setTimeout(() => {
        setBlinking(true);
        endTimer = setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };
    scheduleBlink();
    return () => {
      clearTimeout(timer);
      clearTimeout(endTimer);
    };
  }, []);

  // Gentle cursor gaze tracking within a calm range
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const rect = svgRef.current?.getBoundingClientRect();
        if (!rect) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
        const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 220));
        setGaze({ x: dx * 3.6, y: dy * 2.6 });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const glossOpacity = material === "gloss" ? 0.42 : material === "satin" ? 0.24 : 0.1;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 112"
      className="mochi-figure__svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`body-${uid}`} cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={glossOpacity + 0.12} />
          <stop offset="28%" stopColor={fill} stopOpacity="1" />
          <stop offset="100%" stopColor={fill} stopOpacity="1" />
        </radialGradient>
        <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
          <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
        </linearGradient>
        <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.42)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      {/* Ambient ground contact shadow */}
      <ellipse cx="50" cy="100" rx="28" ry="6.5" fill={`url(#shadow-${uid})`} />

      {/* Subtle seasonal snow motes */}
      {showSnow && (
        <g opacity="0.82">
          <circle cx="16" cy="24" r="1.9" fill="#ffffff" />
          <circle cx="84" cy="30" r="1.6" fill="#ffffff" />
          <circle cx="19" cy="78" r="1.5" fill="#ffffff" />
          <circle cx="81" cy="74" r="2.0" fill="#ffffff" />
        </g>
      )}

      {/* Body silhouette */}
      <g>
        {shape === "sphere" ? (
          <circle
            cx="50"
            cy="58"
            r="34"
            fill={fill}
            stroke={`url(#rim-${uid})`}
            strokeWidth="2.2"
          />
        ) : shape === "pill" ? (
          <rect
            x="19"
            y="24"
            width="62"
            height="68"
            rx="31"
            fill={fill}
            stroke={`url(#rim-${uid})`}
            strokeWidth="2.2"
          />
        ) : shape === "hex" ? (
          <path
            d="M50 23 L78 36 Q84 40 84 47 L84 69 Q84 76 78 80 L50 93 L22 80 Q16 76 16 69 L16 47 Q16 40 22 36 Z"
            fill={fill}
            stroke={`url(#rim-${uid})`}
            strokeWidth="2.2"
          />
        ) : (
          <rect
            x="16"
            y="25"
            width="68"
            height="66"
            rx="22"
            fill={fill}
            stroke={`url(#rim-${uid})`}
            strokeWidth="2.2"
          />
        )}

        {/* Top specular highlight */}
        <ellipse
          cx="40"
          cy="41"
          rx="14"
          ry="7.5"
          transform="rotate(-18 40 41)"
          fill="#ffffff"
          opacity={glossOpacity}
        />
      </g>

      {/* Cozy knitted winter scarf around chin */}
      {hasOutfit && (
        <g>
          <rect
            x="21"
            y="77"
            width="58"
            height="12"
            rx="6"
            fill={hatColor}
            stroke="rgba(0,0,0,0.18)"
            strokeWidth="1"
          />
          <rect x="31" y="77" width="7" height="12" fill={accentColor} opacity="0.88" />
          <rect x="58" y="83" width="12" height="16" rx="4.5" fill={hatColor} />
          <rect x="58" y="92" width="12" height="3.5" fill={accentColor} opacity="0.88" />
        </g>
      )}

      {/* Knitted winter beanie + pompom */}
      {hasOutfit && (
        <g>
          <path
            d="M22 36 C24 14, 76 14, 78 36 Z"
            fill={hatColor}
            stroke="rgba(0,0,0,0.16)"
            strokeWidth="1"
          />
          <rect
            x="18"
            y="30"
            width="64"
            height="10.5"
            rx="5.25"
            fill={accentColor}
            stroke="rgba(0,0,0,0.12)"
            strokeWidth="1"
          />
          <circle cx="50" cy="14" r="6.8" fill={accentColor} />
        </g>
      )}

      {/* Expressive eyes with smooth gaze tracking, blink, & tap smile */}
      <g transform={`translate(${gaze.x.toFixed(2)}, ${gaze.y.toFixed(2)})`}>
        {smiling ? (
          <g stroke={eyeColor} strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d="M31 58 Q36 51 41 58" />
            <path d="M59 58 Q64 51 69 58" />
          </g>
        ) : blinking ? (
          <g stroke={eyeColor} strokeWidth="3" strokeLinecap="round">
            <line x1="31" y1="57" x2="41" y2="57" />
            <line x1="59" y1="57" x2="69" y2="57" />
          </g>
        ) : eyes === "dot" ? (
          <g fill={eyeColor}>
            <circle cx="36.5" cy="56.5" r="4.2" />
            <circle cx="63.5" cy="56.5" r="4.2" />
            <circle cx="35.1" cy="54.8" r="1.4" fill="#ffffff" opacity="0.85" />
            <circle cx="62.1" cy="54.8" r="1.4" fill="#ffffff" opacity="0.85" />
          </g>
        ) : eyes === "square" ? (
          <g fill={eyeColor}>
            <rect x="32" y="51" width="8.5" height="10.5" rx="2.5" />
            <rect x="59.5" y="51" width="8.5" height="10.5" rx="2.5" />
            <circle cx="34.5" cy="53.5" r="1.4" fill="#ffffff" opacity="0.8" />
            <circle cx="62" cy="53.5" r="1.4" fill="#ffffff" opacity="0.8" />
          </g>
        ) : eyes === "slant" ? (
          <g fill={eyeColor}>
            <rect x="31.5" y="51" width="8.5" height="11" rx="4" transform="rotate(8 35.75 56.5)" />
            <rect x="60" y="51" width="8.5" height="11" rx="4" transform="rotate(-8 64.25 56.5)" />
            <circle cx="34.5" cy="53.5" r="1.3" fill="#ffffff" opacity="0.85" />
            <circle cx="63" cy="53.5" r="1.3" fill="#ffffff" opacity="0.85" />
          </g>
        ) : (
          /* capsule default */
          <g fill={eyeColor}>
            <rect x="32" y="49.5" width="8.2" height="13.5" rx="4.1" />
            <rect x="59.8" y="49.5" width="8.2" height="13.5" rx="4.1" />
            <circle cx="34.5" cy="53" r="1.6" fill="#ffffff" opacity="0.9" />
            <circle cx="62.3" cy="53" r="1.6" fill="#ffffff" opacity="0.9" />
          </g>
        )}

        {/* Warm subtle cheeks */}
        <ellipse cx="26.5" cy="64" rx="4" ry="2.2" fill="#f48b8b" opacity={smiling ? 0.52 : 0.24} />
        <ellipse cx="73.5" cy="64" rx="4" ry="2.2" fill="#f48b8b" opacity={smiling ? 0.52 : 0.24} />
      </g>
    </svg>
  );
}
