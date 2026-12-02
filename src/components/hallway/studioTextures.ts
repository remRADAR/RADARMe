import * as THREE from "three";
import type { StudioDoorway, StudioWallFramePlaceholder } from "@/config/hallwayRegistry";
import type { Theme } from "@/lib/theme";

export interface StudioPalette {
  bgHex: number;
  fogHex: number;
  wallTint: number;
  pillarTint: number;
  floorTint: number;
  ceilingHex: number;
  trimHex: number;
  drapeTint: number;
  drapeEmissive: number;
  drapeEmissiveIntensity: number;
  drapeSheenColor: number;
  coveEmissive: number;
  coveIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sconceColor: number;
  sconceIntensity: number;
  shaftColor: number;
  shaftOpacity: number;
  poolOpacity: number;
}

export const DAY_PALETTE: StudioPalette = {
  bgHex: 0xf4f4f2,
  fogHex: 0xf1f2f0,
  wallTint: 0xfbfbfa,
  pillarTint: 0xfdfdfc,
  floorTint: 0xe6d6c3,
  ceilingHex: 0xf5f5f3,
  trimHex: 0xffffff,
  drapeTint: 0xffffff,
  drapeEmissive: 0xffffff,
  drapeEmissiveIntensity: 0.36,
  drapeSheenColor: 0xffffff,
  coveEmissive: 0xffffff,
  coveIntensity: 0.48,
  hemiSky: 0xffffff,
  hemiGround: 0xd4c7b8,
  hemiIntensity: 1.3,
  sunColor: 0xffffff,
  sunIntensity: 2.05,
  sconceColor: 0xffffff,
  sconceIntensity: 0.9,
  shaftColor: 0xffffff,
  shaftOpacity: 0.22,
  poolOpacity: 0.38,
};

export const NIGHT_PALETTE: StudioPalette = {
  bgHex: 0x080a10,
  fogHex: 0x0a0d16,
  wallTint: 0x454248,
  pillarTint: 0x353742,
  floorTint: 0x52463d,
  ceilingHex: 0x12141c,
  trimHex: 0xf5f7fa,
  drapeTint: 0xf2f5fc,
  drapeEmissive: 0x243860,
  drapeEmissiveIntensity: 0.38,
  drapeSheenColor: 0xdbeafe,
  coveEmissive: 0xf8faff,
  coveIntensity: 0.82,
  hemiSky: 0x364d78,
  hemiGround: 0x1e1a18,
  hemiIntensity: 0.78,
  sunColor: 0x9ec5ff,
  sunIntensity: 0.92,
  sconceColor: 0xf4f7ff,
  sconceIntensity: 2.4,
  shaftColor: 0x8fb8ff,
  shaftOpacity: 0.11,
  poolOpacity: 0.2,
};

export function getStudioPalette(theme: Theme): StudioPalette {
  return theme === "light" ? DAY_PALETTE : NIGHT_PALETTE;
}

export function createFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  ctx.fillStyle = "#b8956a";
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#626262";
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const toneShift = ((i * 37) % 26) - 13;
    const r = 182 + toneShift;
    const g = 146 + Math.round(toneShift * 0.82);
    const b = 108 + Math.round(toneShift * 0.62);

    const plankGrad = ctx.createLinearGradient(0, y, size, y + plankH);
    plankGrad.addColorStop(0, `rgb(${r},${g},${b})`);
    plankGrad.addColorStop(0.5, `rgb(${r + 6},${g + 5},${b + 3})`);
    plankGrad.addColorStop(1, `rgb(${r - 4},${g - 3},${b - 2})`);
    ctx.fillStyle = plankGrad;
    ctx.fillRect(0, y, size, plankH - 2);

    // Satin roughness variation per plank
    const rv = 76 + ((i * 19) % 34);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, plankH - 2);

    // Organic wood grain streaks & subtle studio bevel highlight
    ctx.fillStyle = "rgba(255,244,225,0.12)";
    ctx.fillRect(0, y, size, 1.5);
    for (let s = 0; s < 16; s++) {
      const gy = y + 3 + ((s * 17 + i * 7) % (plankH - 6));
      ctx.fillStyle = s % 2 === 0 ? "rgba(62,38,18,0.1)" : "rgba(255,238,210,0.07)";
      ctx.fillRect(0, gy, size, 1.4);
    }

    // Subtle knot detail
    const kx = ((i * 139 + 88) % (size - 80)) + 40;
    const ky = y + plankH * 0.5;
    ctx.fillStyle = "rgba(72,46,24,0.14)";
    ctx.beginPath();
    ctx.ellipse(kx, ky, 7, 2.6, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Chamfered plank seam
    ctx.fillStyle = "rgba(28,16,8,0.42)";
    ctx.fillRect(0, y + plankH - 2, size, 2);
    rCtx.fillStyle = "#dadada";
    rCtx.fillRect(0, y + plankH - 2, size, 2);

    // Staggered cross joint
    const jointX = ((i * 173 + 64) % (size - 40)) + 20;
    ctx.fillRect(jointX, y, 2, plankH);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createAcousticWallTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const bump = document.createElement("canvas");
  bump.width = w;
  bump.height = h;
  const bCtx = bump.getContext("2d")!;

  // Smooth studio plaster gradient with ambient occlusion near ceiling & wainscot
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#cbc0b0");
  grad.addColorStop(0.14, "#efe8dc");
  grad.addColorStop(0.74, "#ece3d5");
  grad.addColorStop(0.88, "#d8cab6");
  grad.addColorStop(1, "#a7957b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = "#909090";
  bCtx.fillRect(0, 0, w, h);

  // Fine vertical acoustic flutes with realistic shadow/highlight bevels
  const slats = 32;
  const slatW = w / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * slatW;
    ctx.fillStyle = "rgba(38, 26, 16, 0.1)";
    ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = "rgba(255, 252, 246, 0.09)";
    ctx.fillRect(x + 2, 0, 2, h);

    bCtx.fillStyle = "#484848";
    bCtx.fillRect(x, 0, 3, h);
    bCtx.fillStyle = "#c0c0c0";
    bCtx.fillRect(x + 3, 0, slatW - 4, h);
  }

  // Architectural dado rail & ceiling reveal lines
  ctx.fillStyle = "rgba(35, 28, 22, 0.34)";
  ctx.fillRect(0, h * 0.86, w, 5);
  ctx.fillStyle = "rgba(255, 248, 235, 0.22)";
  ctx.fillRect(0, h * 0.86 - 2, w, 2);
  ctx.fillRect(0, h * 0.08, w, 3);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(8, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(8, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createDrapeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#faf8f4";
  ctx.fillRect(0, 0, w, h);

  // Soft vertical linen folds
  for (let x = 0; x < w; x++) {
    const phase = (x / w) * Math.PI * 14;
    const shade = 232 + Math.round(Math.sin(phase) * 21);
    ctx.fillStyle = `rgb(${shade},${shade - 1},${shade - 3})`;
    ctx.fillRect(x, 0, 1, h);
  }

  // Soft vertical ambient fade at top hem & bottom floor hem
  const hemGrad = ctx.createLinearGradient(0, 0, 0, h);
  hemGrad.addColorStop(0, "rgba(40,32,24,0.14)");
  hemGrad.addColorStop(0.08, "rgba(255,255,255,0)");
  hemGrad.addColorStop(0.92, "rgba(255,255,255,0)");
  hemGrad.addColorStop(1, "rgba(40,32,24,0.16)");
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, 0, w, h);

  // Fine woven linen cross-threads
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyBackdropTexture(theme: Theme, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 2048;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  if (theme === "light") {
    // Crisp clear sky & bright white sunlight daylight outside vista
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#3b82d6");
    sky.addColorStop(0.36, "#86c5f7");
    sky.addColorStop(0.68, "#dceeff");
    sky.addColorStop(0.86, "#eef6ff");
    sky.addColorStop(1, "#d8e6f2");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Pure bright white sun & crisp sky bloom
    const sunGrad = ctx.createRadialGradient(w * 0.28, h * 0.36, 12, w * 0.28, h * 0.36, 300);
    sunGrad.addColorStop(0, "rgba(255, 255, 255, 0.99)");
    sunGrad.addColorStop(0.26, "rgba(240, 248, 255, 0.62)");
    sunGrad.addColorStop(0.65, "rgba(220, 238, 255, 0.2)");
    sunGrad.addColorStop(1, "rgba(220, 238, 255, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // Volumetric layered clouds
    for (let i = 0; i < 28; i++) {
      const cx = (i * 167 + 42) % w;
      const cy = 78 + ((i * 53) % 150);
      const rx = 95 + ((i * 31) % 120);
      const ry = 24 + ((i * 15) % 26);
      const cloudGrad = ctx.createRadialGradient(cx, cy - 4, 6, cx, cy, rx);
      cloudGrad.addColorStop(0, "rgba(255, 253, 248, 0.92)");
      cloudGrad.addColorStop(0.55, "rgba(255, 246, 232, 0.42)");
      cloudGrad.addColorStop(1, "rgba(255, 246, 232, 0)");
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant blue-lavender ridge
    ctx.fillStyle = "rgba(130, 154, 176, 0.38)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 64) {
      const hillY = h * 0.68 - Math.sin(x * 0.008) * 26 - Math.cos(x * 0.021) * 14;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Sunlit architectural skyline silhouette + warm foliage canopy
    ctx.fillStyle = "rgba(116, 130, 144, 0.52)";
    for (let x = 0; x < w; x += 30) {
      const bh = 36 + ((x * 53) % 86);
      ctx.fillRect(x, h * 0.72 - bh, 24, bh + h * 0.3);
    }
    ctx.fillStyle = "rgba(74, 102, 78, 0.58)";
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.arc(x + 20, h * 0.75 + ((x * 11) % 12), 28 + ((x * 7) % 14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(0, h * 0.75, w, h * 0.25);
  } else {
    // Cinematic twilight-to-midnight city vista outside studio
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#040710");
    sky.addColorStop(0.46, "#0d1730");
    sky.addColorStop(0.74, "#1e2340");
    sky.addColorStop(1, "#12111a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Stars
    for (let i = 0; i < 180; i++) {
      const sx = (i * 197 + 31) % w;
      const sy = (i * 89 + 19) % Math.floor(h * 0.58);
      const alpha = 0.28 + ((i * 17) % 68) / 100;
      ctx.fillStyle = `rgba(226, 238, 255, ${alpha})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.2 : 1.3, i % 5 === 0 ? 2.2 : 1.3);
    }

    // Moonlit halo
    const moonGrad = ctx.createRadialGradient(w * 0.68, h * 0.28, 10, w * 0.68, h * 0.28, 210);
    moonGrad.addColorStop(0, "rgba(235, 244, 255, 0.96)");
    moonGrad.addColorStop(0.22, "rgba(145, 185, 255, 0.34)");
    moonGrad.addColorStop(1, "rgba(145, 185, 255, 0)");
    ctx.fillStyle = moonGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant city towers + crisp white/cool studio windows
    for (let x = 0; x < w; x += 32) {
      const bh = 46 + ((x * 61) % 112);
      const topY = h * 0.72 - bh;
      ctx.fillStyle = "#0b0e18";
      ctx.fillRect(x, topY, 28, bh + h * 0.3);
      for (let wy = topY + 10; wy < h * 0.72 - 8; wy += 12) {
        if ((x + wy) % 3 !== 0) {
          ctx.fillStyle =
            (x + wy) % 5 === 0 ? "rgba(255, 255, 255, 0.84)" : "rgba(176, 212, 255, 0.44)";
          ctx.fillRect(x + 5, wy, 4, 5);
          ctx.fillRect(x + 15, wy, 4, 5);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLightShaftTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(255,255,255,0.88)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.3)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0, "rgba(0,0,0,1)");
  sideGrad.addColorStop(0.24, "rgba(0,0,0,0)");
  sideGrad.addColorStop(0.76, "rgba(0,0,0,0)");
  sideGrad.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, "rgba(0,0,0,0.56)");
  grad.addColorStop(0.62, "rgba(0,0,0,0.2)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDoorFloorGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size * 0.18,
    6,
    size / 2,
    size * 0.45,
    size * 0.48,
  );
  grad.addColorStop(0, "rgba(255,255,255,0.92)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.34)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDoorwaySignTexture(
  doorway: StudioDoorway,
  theme: Theme,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 640;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isDark = theme === "dark";
  /*
   * DOOR TAGS ARE BLACK AND WHITE.
   * ------------------------------
   * The first passage into the reader hall / reader store must read as
   * institutional signage, not as a colour-coded room. Every accent is
   * collapsed to pure ink: white on the dark plate, black on the light plate.
   * No room accent, no hue, no tint — just black and white.
   */
  const signAccent = isDark ? "#ffffff" : "#000000";
  const plateInk = isDark ? "#ffffff" : "#000000";
  const plateMuted = isDark ? "rgba(255,255,255,0.72)" : "rgba(0,0,0,0.72)";

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, isDark ? "#0b0b0d" : "#ffffff");
  bgGrad.addColorStop(1, isDark ? "#000000" : "#f4f4f4");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = signAccent;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = signAccent;
  ctx.font = '500 22px "DM Mono", monospace';
  const topTag =
    doorway.entryKind === "wing"
      ? `WING ${doorway.number} · HALLWAY TO 2 DOORS`
      : `ROOM ${doorway.number} · DIRECT ENTRY`;
  ctx.fillText(topTag, 32, 48);

  const lines = doorway.signLabel.split("\n");
  ctx.fillStyle = plateInk;
  if (lines.length === 1) {
    ctx.font = '600 50px "Oswald", "Archivo", sans-serif';
    ctx.fillText(lines[0].toUpperCase(), 32, 118, w - 64);
  } else {
    ctx.font = '600 40px "Oswald", "Archivo", sans-serif';
    ctx.fillText(lines[0].toUpperCase(), 32, 102, w - 64);
    ctx.font = '600 32px "Oswald", "Archivo", sans-serif';
    ctx.fillText(lines[1].toUpperCase(), 32, 142, w - 64);
  }

  ctx.fillStyle = plateMuted;
  ctx.font = '400 22px "Newsreader", Georgia, serif';
  ctx.fillText(doorway.subtitle, 32, 188, w - 64);

  ctx.fillStyle = signAccent;
  ctx.font = '500 20px "DM Mono", monospace';
  ctx.fillText(
    doorway.entryKind === "wing" ? "CLICK TO ENTER 2-DOOR HALLWAY →" : "CLICK DOOR TO INSPECT →",
    32,
    226,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWallLabelTexture(
  frame: StudioWallFramePlaceholder,
  theme: Theme,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 640;
  const h = 220;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const ink = theme === "dark" ? "#ffffff" : "#18181b";
  const muted = theme === "dark" ? "rgba(255,255,255,0.7)" : "rgba(24,24,27,0.68)";

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.font = '500 42px "Newsreader", Georgia, serif';
  ctx.fillText(frame.title, 18, 66);

  ctx.fillStyle = muted;
  ctx.font = 'italic 400 34px "Newsreader", Georgia, serif';
  ctx.fillText(frame.artist, 18, 122);

  ctx.fillStyle = theme === "dark" ? "#ffffff" : "#27272a";
  ctx.font = '400 24px "DM Mono", monospace';
  ctx.fillText(`${frame.era} · #${frame.number}`, 18, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
