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
  bgHex: 0xf4ede0,
  fogHex: 0xf4ede0,
  wallTint: 0xf7f1e5,
  pillarTint: 0xfaf5eb,
  floorTint: 0xe6d2b5,
  ceilingHex: 0xf6efe2,
  trimHex: 0xc8a364,
  drapeTint: 0xffffff,
  drapeEmissive: 0xfff7e6,
  drapeEmissiveIntensity: 0.28,
  hemiSky: 0xfff8ed,
  hemiGround: 0xcfb796,
  hemiIntensity: 1.15,
  sunColor: 0xffe8bf,
  sunIntensity: 1.75,
  sconceColor: 0xffd99e,
  sconceIntensity: 0.7,
  shaftColor: 0xfff2d6,
  shaftOpacity: 0.17,
  poolOpacity: 0.34,
};

export const NIGHT_PALETTE: StudioPalette = {
  bgHex: 0x090a0f,
  fogHex: 0x090a0f,
  wallTint: 0x3b3632,
  pillarTint: 0x2f2d36,
  floorTint: 0x453930,
  ceilingHex: 0x111218,
  trimHex: 0xc79e54,
  drapeTint: 0xe8ecf5,
  drapeEmissive: 0x1e2c4a,
  drapeEmissiveIntensity: 0.32,
  hemiSky: 0x2b3b5c,
  hemiGround: 0x181412,
  hemiIntensity: 0.65,
  sunColor: 0x8fb4ff,
  sunIntensity: 0.72,
  sconceColor: 0xffc67a,
  sconceIntensity: 2.3,
  shaftColor: 0x7ba7f7,
  shaftOpacity: 0.08,
  poolOpacity: 0.16,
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
  rCtx.fillStyle = "#6e6e6e";
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const toneShift = ((i * 37) % 24) - 12;
    const r = 176 + toneShift;
    const g = 142 + Math.round(toneShift * 0.8);
    const b = 104 + Math.round(toneShift * 0.6);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, plankH - 2);

    // Roughness variation per plank
    const rv = 92 + ((i * 19) % 36);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, plankH - 2);

    // Subtle wood grain streaks
    for (let s = 0; s < 14; s++) {
      const gy = y + 3 + ((s * 17 + i * 7) % (plankH - 6));
      ctx.fillStyle = s % 2 === 0 ? "rgba(65,42,22,0.09)" : "rgba(255,235,205,0.06)";
      ctx.fillRect(0, gy, size, 1.5);
    }

    // Plank seam
    ctx.fillStyle = "rgba(32,20,10,0.35)";
    ctx.fillRect(0, y + plankH - 2, size, 2);
    rCtx.fillStyle = "#d8d8d8";
    rCtx.fillRect(0, y + plankH - 2, size, 2);

    // Cross joint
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

  // Base architectural studio plaster + vertical acoustic flutes
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#d4cbbd");
  grad.addColorStop(0.18, "#efe8dc");
  grad.addColorStop(0.75, "#ece3d5");
  grad.addColorStop(0.92, "#ddd1bf");
  grad.addColorStop(1, "#baa990");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = "#909090";
  bCtx.fillRect(0, 0, w, h);

  // Fine vertical acoustic timber slats band
  const slats = 32;
  const slatW = w / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * slatW;
    ctx.fillStyle = "rgba(40, 28, 18, 0.08)";
    ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(x + 2, 0, 2, h);

    bCtx.fillStyle = "#525252";
    bCtx.fillRect(x, 0, 3, h);
    bCtx.fillStyle = "#b8b8b8";
    bCtx.fillRect(x + 3, 0, slatW - 4, h);
  }

  // Baseboard / wainscot line at bottom 14%
  ctx.fillStyle = "rgba(35, 28, 22, 0.28)";
  ctx.fillRect(0, h * 0.87, w, 4);
  ctx.fillStyle = "rgba(255, 248, 235, 0.14)";
  ctx.fillRect(0, h * 0.1, w, 3);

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

  ctx.fillStyle = "#f9f7f2";
  ctx.fillRect(0, 0, w, h);

  // Vertical pleated shadows and linen weave
  for (let x = 0; x < w; x++) {
    const phase = (x / w) * Math.PI * 12;
    const shade = 232 + Math.round(Math.sin(phase) * 20);
    ctx.fillStyle = `rgb(${shade},${shade - 1},${shade - 3})`;
    ctx.fillRect(x, 0, 1, h);
  }

  // Subtle horizontal linen threads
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
    // Daytime outside sky & sunlit architectural skyline
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#5da4e8");
    sky.addColorStop(0.45, "#a7d5f7");
    sky.addColorStop(0.72, "#f8e8c8");
    sky.addColorStop(1, "#e5d3b7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Soft sunlit clouds
    for (let i = 0; i < 24; i++) {
      const cx = (i * 173 + 60) % w;
      const cy = 95 + ((i * 47) % 140);
      const rx = 90 + ((i * 29) % 110);
      const ry = 22 + ((i * 13) % 24);
      const cloudGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cloudGrad.addColorStop(0, "rgba(255, 252, 245, 0.85)");
      cloudGrad.addColorStop(0.6, "rgba(255, 247, 232, 0.35)");
      cloudGrad.addColorStop(1, "rgba(255, 247, 232, 0)");
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sun glow
    const sunGrad = ctx.createRadialGradient(w * 0.32, h * 0.38, 12, w * 0.32, h * 0.38, 260);
    sunGrad.addColorStop(0, "rgba(255, 252, 230, 0.95)");
    sunGrad.addColorStop(0.3, "rgba(255, 232, 178, 0.45)");
    sunGrad.addColorStop(1, "rgba(255, 232, 178, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant hazy skyline & trees silhouette
    ctx.fillStyle = "rgba(136, 152, 168, 0.42)";
    for (let x = 0; x < w; x += 28) {
      const bh = 38 + ((x * 53) % 92);
      ctx.fillRect(x, h * 0.72 - bh, 24, bh + h * 0.3);
    }
    ctx.fillStyle = "rgba(92, 114, 96, 0.48)";
    ctx.fillRect(0, h * 0.73, w, h * 0.27);
  } else {
    // Nighttime outside sky & warm city skyline lights
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#04060d");
    sky.addColorStop(0.5, "#0d162c");
    sky.addColorStop(0.74, "#1e2038");
    sky.addColorStop(1, "#121018");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle stars
    for (let i = 0; i < 160; i++) {
      const sx = (i * 197 + 31) % w;
      const sy = (i * 89 + 19) % Math.floor(h * 0.58);
      const alpha = 0.25 + ((i * 17) % 65) / 100;
      ctx.fillStyle = `rgba(226, 236, 255, ${alpha})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1.2, i % 5 === 0 ? 2 : 1.2);
    }

    // Cool moon glow
    const moonGrad = ctx.createRadialGradient(w * 0.68, h * 0.28, 8, w * 0.68, h * 0.28, 170);
    moonGrad.addColorStop(0, "rgba(225, 238, 255, 0.9)");
    moonGrad.addColorStop(0.25, "rgba(145, 180, 255, 0.28)");
    moonGrad.addColorStop(1, "rgba(145, 180, 255, 0)");
    ctx.fillStyle = moonGrad;
    ctx.fillRect(0, 0, w, h);

    // City skyline silhouettes with warm studio/window lights
    for (let x = 0; x < w; x += 32) {
      const bh = 44 + ((x * 61) % 108);
      const topY = h * 0.72 - bh;
      ctx.fillStyle = "#0b0d16";
      ctx.fillRect(x, topY, 28, bh + h * 0.3);
      for (let wy = topY + 10; wy < h * 0.72 - 8; wy += 12) {
        if ((x + wy) % 3 !== 0) {
          ctx.fillStyle = (x + wy) % 5 === 0 ? "rgba(255, 206, 128, 0.75)" : "rgba(180, 210, 255, 0.35)";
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
  grad.addColorStop(0, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.28)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft lateral vignette
  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0, "rgba(0,0,0,1)");
  sideGrad.addColorStop(0.22, "rgba(0,0,0,0)");
  sideGrad.addColorStop(0.78, "rgba(0,0,0,0)");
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
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, "rgba(0,0,0,0.48)");
  grad.addColorStop(0.65, "rgba(0,0,0,0.18)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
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
  const h = 240;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isDark = theme === "dark";
  ctx.fillStyle = isDark ? "#13131a" : "#f7efe1";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = doorway.accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = doorway.accentHex;
  ctx.font = '500 26px "DM Mono", monospace';
  ctx.fillText(`ROOM ${doorway.number}`, 34, 58);

  ctx.fillStyle = isDark ? "#f7f4ec" : "#1f1b2b";
  ctx.font = '600 54px "Oswald", "Archivo", sans-serif';
  ctx.fillText(doorway.title.toUpperCase(), 34, 128);

  ctx.fillStyle = isDark ? "rgba(247,244,236,0.72)" : "rgba(31,27,43,0.72)";
  ctx.font = '400 24px "Newsreader", Georgia, serif';
  ctx.fillText(doorway.subtitle, 34, 180);

  ctx.fillStyle = doorway.accentHex;
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillText("TAP TO ENTER →", 34, 214);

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

  const ink = theme === "dark" ? "#f4f1ea" : "#221e30";
  const muted = theme === "dark" ? "rgba(244,241,234,0.68)" : "rgba(34,30,48,0.68)";

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.font = '500 42px "Newsreader", Georgia, serif';
  ctx.fillText(frame.title, 18, 66);

  ctx.fillStyle = muted;
  ctx.font = 'italic 400 34px "Newsreader", Georgia, serif';
  ctx.fillText(frame.artist, 18, 122);

  ctx.fillStyle = "#c8a364";
  ctx.font = '400 24px "DM Mono", monospace';
  ctx.fillText(`${frame.era} · #${frame.number}`, 18, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
