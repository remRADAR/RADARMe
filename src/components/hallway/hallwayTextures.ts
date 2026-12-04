/**
 * RADARMe — Hallway Textures (WS-1)
 * =================================
 *
 * Canvas-generated textures for the one-sided hallway. Everything here is
 * derived from the time-of-day engine, so the exterior genuinely changes with
 * the visitor's clock rather than flipping between two static images.
 *
 * All textures are generated once and cached by the caller. No network.
 */

import * as THREE from "three";
import type { SceneDoor, SceneFrame } from "@/config/hallwayScene";
import { skyGradient, type TimeOfDay } from "@/lib/timeOfDay";

/* ------------------------------------------------------------------ */
/* Exterior sky                                                        */
/* ------------------------------------------------------------------ */

/**
 * The view through the glass: sky gradient, sun/moon, layered clouds, a
 * distant skyline of other buildings, and — at night — lit windows.
 */
export function createSkyTexture(tod: TimeOfDay, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const g = skyGradient(tod);
  const d = tod.daylight;

  // Sky gradient. The horizon sits at 0.62 of the image; everything below it
  // is ground, and it must stay dark — a bright "ground" stop showed as a
  // white band between the floor edge and the skyline.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, g.top);
  sky.addColorStop(0.3, g.mid);
  sky.addColorStop(0.62, g.horizon);
  sky.addColorStop(0.64, g.ground);
  sky.addColorStop(1, "#0a0c12");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun or moon, positioned by the real sun elevation.
  const sunX = w * (0.12 + (tod.sunAzimuth / Math.PI) * 0.76);
  const sunY = h * (0.62 - Math.max(-0.1, Math.sin(tod.sunElevation)) * 0.5);
  if (d > 0.08) {
    const sunR = 26 + d * 22;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 9);
    glow.addColorStop(0, `rgba(255,252,240,${0.95 * d})`);
    glow.addColorStop(0.18, `rgba(255,238,205,${0.5 * d})`);
    glow.addColorStop(0.55, `rgba(255,225,180,${0.14 * d})`);
    glow.addColorStop(1, "rgba(255,225,180,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(255,255,250,${0.9 * d})`;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Moon.
    const moonX = w * 0.72;
    const moonY = h * 0.24;
    const glow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 190);
    glow.addColorStop(0, "rgba(226,238,255,0.55)");
    glow.addColorStop(0.4, "rgba(190,214,255,0.16)");
    glow.addColorStop(1, "rgba(190,214,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(240,246,255,0.95)";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
    ctx.fill();
    // Stars.
    for (let i = 0; i < 260; i++) {
      const sx = (i * 7919) % w;
      const sy = (i * 104729) % (h * 0.6);
      const a = 0.25 + ((i * 37) % 60) / 100;
      ctx.fillStyle = `rgba(255,255,255,${a * (1 - d)})`;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
  }

  // Layered clouds — denser and warmer at golden hour.
  const cloudCount = 26;
  for (let i = 0; i < cloudCount; i++) {
    const cx = (i * 173 + 60) % w;
    const cy = 90 + ((i * 61) % 260);
    const rx = 110 + ((i * 37) % 150);
    const ry = 22 + ((i * 19) % 30);
    const warm = tod.warmth;
    const r = Math.round(255 - warm * 10);
    const gg = Math.round(252 - warm * 40);
    const b = Math.round(248 - warm * 90);
    const cg = ctx.createRadialGradient(cx, cy - 4, 6, cx, cy, rx);
    cg.addColorStop(0, `rgba(${r},${gg},${b},${0.5 + d * 0.35})`);
    cg.addColorStop(0.55, `rgba(${r},${gg},${b},${0.18 + d * 0.16})`);
    cg.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant ridge line.
  ctx.fillStyle = `rgba(${Math.round(90 + d * 40)},${Math.round(104 + d * 40)},${Math.round(126 + d * 30)},0.42)`;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 48) {
    const y = h * 0.7 - Math.sin(x * 0.006) * 30 - Math.cos(x * 0.017) * 16;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // The city outside: other buildings, in three depth bands.
  drawSkyline(ctx, w, h, 0.78, 0.34, d, tod, 0);
  drawSkyline(ctx, w, h, 0.86, 0.5, d, tod, 1);
  drawSkyline(ctx, w, h, 0.95, 0.72, d, tod, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function drawSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  alpha: number,
  daylight: number,
  tod: TimeOfDay,
  band: number,
) {
  const seed = band * 977 + 13;
  const buildingW = 26 + band * 10;
  const litChance = 0.55 + band * 0.12;
  const night = 1 - daylight;

  for (let x = -20; x < w + 20; x += buildingW) {
    const n = Math.abs(Math.sin((x + seed) * 0.017) * 0.5 + Math.cos((x + seed) * 0.031) * 0.5);
    const bh = (40 + n * 150) * (0.6 + band * 0.35);
    const top = h * baseY - bh;

    // Building body — darker and cooler with distance.
    const shade = Math.round(58 + band * 26 + daylight * 60);
    ctx.fillStyle = `rgba(${shade},${shade + 6},${shade + 16},${alpha})`;
    ctx.fillRect(x, top, buildingW - 3, bh + h * 0.3);

    // Lit windows at night, glazed reflections by day.
    const cols = Math.max(2, Math.floor((buildingW - 8) / 7));
    const rows = Math.max(3, Math.floor(bh / 11));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const wx = x + 4 + c * 7;
        const wy = top + 6 + r * 11;
        const on = Math.abs(Math.sin((wx * 13 + wy * 7 + seed) * 0.7)) < litChance;
        if (!on) continue;
        if (night > 0.15) {
          const warm = 0.55 + Math.abs(Math.cos(wx * 0.3 + wy)) * 0.45;
          ctx.fillStyle = `rgba(255,${Math.round(196 + warm * 40)},${Math.round(120 + warm * 60)},${night * 0.85})`;
        } else {
          ctx.fillStyle = `rgba(255,255,255,${daylight * 0.22})`;
        }
        ctx.fillRect(wx, wy, 3.4, 4.6);
      }
    }
  }

  // A soft haze band between depth layers for atmospheric perspective.
  const haze = ctx.createLinearGradient(0, h * baseY - 120, 0, h * baseY + 40);
  haze.addColorStop(0, "rgba(0,0,0,0)");
  haze.addColorStop(
    1,
    `rgba(${Math.round(120 + daylight * 90)},${Math.round(140 + daylight * 80)},${Math.round(170 + daylight * 60)},${0.1 + band * 0.05})`,
  );
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * baseY - 120, w, 160);
}

/* ------------------------------------------------------------------ */
/* Bird sprite                                                         */
/* ------------------------------------------------------------------ */

/** A single bird silhouette, drawn as a soft V. Used on instanced quads. */
export function createBirdTexture(): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = "rgba(28,32,40,0.92)";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(8, 40);
  ctx.quadraticCurveTo(24, 20, 32, 32);
  ctx.quadraticCurveTo(40, 20, 56, 40);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Founder sigil                                                       */
/* ------------------------------------------------------------------ */

/**
 * The founder sigil — the mark carried on the keycard. Rendered as an engraved
 * brass plaque so it reads as architecture, not as a sticker.
 */
export function createSigilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d")!;

  // Plaque ground.
  const bg = ctx.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s * 0.62);
  bg.addColorStop(0, "#2a2620");
  bg.addColorStop(1, "#14120f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Engraved ring.
  ctx.strokeStyle = "rgba(214,178,110,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(214,178,110,0.22)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.355, 0, Math.PI * 2);
  ctx.stroke();

  // The mark: a radar sweep over a monogram R.
  const cx = s / 2;
  const cy = s / 2;
  const gold = "#d6b26e";

  ctx.save();
  ctx.translate(cx, cy);

  // Sweep arcs.
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(214,178,110,${0.5 - i * 0.13})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, s * (0.13 + i * 0.075), -Math.PI * 0.75, Math.PI * 0.05);
    ctx.stroke();
  }

  // Monogram.
  ctx.fillStyle = gold;
  ctx.font = `600 ${Math.round(s * 0.3)}px "Oswald", "Archivo", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("R", 0, s * 0.012);

  // Sweep needle.
  ctx.strokeStyle = "rgba(214,178,110,0.75)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(-Math.PI * 0.32) * s * 0.3, Math.sin(-Math.PI * 0.32) * s * 0.3);
  ctx.stroke();

  ctx.restore();

  // Caption.
  ctx.fillStyle = "rgba(214,178,110,0.72)";
  ctx.font = `500 ${Math.round(s * 0.036)}px "DM Mono", monospace`;
  ctx.textAlign = "center";
  ctx.fillText("R A D A R C H A R T S   B Y   R E M", cx, s * 0.855);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Door signage                                                        */
/* ------------------------------------------------------------------ */

/**
 * Door signage.
 *
 * BLACK AND WHITE — deliberately.
 * ------------------------------
 * The tags on the doors at the first passage (into the reader hall / reader
 * store especially) were colour-coded per room and read like buttons. A door
 * in this building is architecture, not a UI chip: the plaque is now a
 * monochrome enamel sign — hairline rules, wide-tracked mono for the index,
 * condensed display for the room name, and the room's subtitle in serif.
 * No hue anywhere, in either theme.
 */
export function createDoorSignTexture(
  door: SceneDoor,
  isDark: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 768;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Pure ink on pure paper (inverted at night). No accent, ever.
  const paper = isDark ? "#000000" : "#ffffff";
  const ink = isDark ? "#ffffff" : "#000000";
  const hairline = isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.55)";
  const muted = isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)";

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  // Outer rule + inner hairline: an enamel plate, not a rectangle.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Index line — wide tracking, small caps feel.
  ctx.fillStyle = ink;
  ctx.font = '500 17px "DM Mono", monospace';
  const tag = door.isExit
    ? "EXIT  ·  LEAVES RADARME"
    : door.isWing
      ? `WING  ${door.number}  ·  TWO DOORS`
      : `ROOM  ${door.number}  ·  DIRECT ENTRY`;
  ctx.fillText(tag, 34, 56);

  // Hairline under the index.
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(34, 70);
  ctx.lineTo(w - 34, 70);
  ctx.stroke();

  // Room name — condensed display, tight leading.
  const lines = door.signLabel.split("\n");
  ctx.fillStyle = ink;
  ctx.font = '600 46px "Oswald", "Archivo", sans-serif';
  ctx.fillText(lines[0].toUpperCase(), 34, 122, w - 68);
  if (lines[1]) {
    ctx.font = '500 28px "Oswald", "Archivo", sans-serif';
    ctx.fillText(lines[1].toUpperCase(), 34, 156, w - 68);
  }

  // Subtitle — serif, muted ink.
  ctx.fillStyle = muted;
  ctx.font = '400 19px "Newsreader", Georgia, serif';
  ctx.fillText(door.subtitle, 34, 192, w - 68);

  // Action — mono, aligned to the base rule.
  ctx.fillStyle = ink;
  ctx.font = '500 15px "DM Mono", monospace';
  ctx.fillText(door.isExit ? "PUSH TO LEAVE  →" : "PUSH TO ENTER  →", 34, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Frame label                                                         */
/* ------------------------------------------------------------------ */

export function createFrameLabelTexture(
  frame: SceneFrame,
  isDark: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 640;
  const h = 200;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, w, h);

  // Subtle architectural museum plaque card so titles read sharply in Day & Night
  ctx.fillStyle = isDark ? "rgba(12, 14, 20, 0.84)" : "rgba(255, 255, 255, 0.92)";
  ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.22)" : "rgba(24, 24, 27, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(6, 8, w - 12, h - 16, 14);
  ctx.fill();
  ctx.stroke();

  const ink = isDark ? "#f8fafc" : "#14151a";
  const muted = isDark ? "rgba(226, 232, 240, 0.78)" : "rgba(24, 24, 27, 0.72)";

  ctx.fillStyle = ink;
  ctx.font = '600 38px "Newsreader", Georgia, serif';
  ctx.fillText(frame.title, 26, 66, w - 52);

  ctx.fillStyle = muted;
  ctx.font = 'italic 400 28px "Newsreader", Georgia, serif';
  ctx.fillText(frame.artist, 26, 114, w - 52);

  ctx.fillStyle = isDark ? "rgba(255, 255, 255, 0.88)" : "#27272a";
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillText(`${frame.era} · #${frame.number}`, 26, 160, w - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
