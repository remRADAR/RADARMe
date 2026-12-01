import * as THREE from "three";

export interface LunarTextureSet {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  starSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy);
  const b = hash2d(ix + 1, iy);
  const c = hash2d(ix, iy + 1);
  const d = hash2d(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 6): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

/**
 * Generates high-resolution geological lunar regolith textures (albedo, bump, roughness),
 * a subtle deep-space Milky Way dust band dome texture, and a crisp optical Airy PSF sprite
 * for real astronomical pinpoint stars.
 */
export function createLunarUniverseTextures(maxAnisotropy: number): LunarTextureSet {
  const w = 1024;
  const h = 512;

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d")!;

  const aImg = aCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);

  // Pre-build natural rocky craters in spherical/UV space for direct pixel sculpting (no bullseye airbrushing)
  interface CraterSeed {
    u: number;
    v: number;
    r: number;
    depth: number;
    brightEjecta: number;
  }
  const craters: CraterSeed[] = [];
  for (let i = 0; i < 340; i++) {
    const r = 0.004 + Math.pow(hash2d(i * 3.17, 7.9), 3.3) * 0.052;
    craters.push({
      u: hash2d(i * 1.43, 2.1),
      v: 0.1 + hash2d(i * 2.71, 5.3) * 0.8,
      r,
      depth: 0.45 + hash2d(i * 4.19, 8.2) * 0.55,
      brightEjecta: i < 24 ? 0.65 + hash2d(i, 19.3) * 0.35 : 0.18,
    });
  }

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const sinLat = Math.max(0.18, Math.sin(v * Math.PI));
    for (let x = 0; x < w; x++) {
      const u = x / w;

      // Seamless cylindrical folding so longitude wraps cleanly at u=0/1
      const cx = Math.cos(u * Math.PI * 2);
      const cz = Math.sin(u * Math.PI * 2);
      const cy = (v - 0.5) * 2.0;

      // Domain-warped orthogonal spherical fBM for isotropic lunar Maria basalt & highlands
      const warpX = fbm(cx * 2.1 + 5.1, cy * 2.1 + 1.3, 3);
      const warpY = fbm(cz * 2.3 + 9.7, cy * 2.3 + 4.1, 3);
      const macroA = fbm(cx * 1.9 + warpX * 1.1 + 3.2, cy * 2.2 + warpY * 1.1, 6);
      const macroB = fbm(cz * 2.0 - warpY * 0.9 + 7.4, cy * 2.1 + warpX * 0.9, 5);
      const macroField = macroA * 0.56 + macroB * 0.44;
      const midRegolith =
        fbm(cx * 9.5 + 1.7, cy * 10.5 + 3.1, 5) * 0.55 +
        fbm(cz * 9.5 + 6.3, cy * 10.5 + 8.9, 4) * 0.45;
      const fineDust = fbm(cx * 26.0 + 4.3, cy * 28.0 - cz * 4.0, 3);
      const microGrain = hash2d(x * 1.13, y * 1.79);

      // Natural near-side Mare basin bias (Oceanus Procellarum / Mare Imbrium / Tranquillitatis)
      const nearSideBias = Math.exp(
        -Math.pow((u - 0.5) / 0.24, 2) - Math.pow((v - 0.47) / 0.28, 2),
      );
      const mareVal = macroField + nearSideBias * 0.16;
      const mareMask = Math.max(0, Math.min(1, (mareVal - 0.54) * 4.2));

      // Subtle mineral shade: cool basaltic slate in maria, warm silver-ochre regolith in highlands
      let albedoLum =
        (172 + (midRegolith - 0.5) * 48 + (fineDust - 0.5) * 28 + (microGrain - 0.5) * 14) *
          (1 - mareMask) +
        (78 + (midRegolith - 0.5) * 26 + (fineDust - 0.5) * 16 + (microGrain - 0.5) * 10) *
          mareMask;

      let heightVal =
        134 * (1 - mareMask) +
        96 * mareMask +
        (midRegolith - 0.5) * 56 +
        (fineDust - 0.5) * 32 +
        (microGrain - 0.5) * 12;

      // Pixel-level irregular crater sculpting for crisp geological edges without airbrush circles
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c];
        let du = Math.abs(u - cr.u);
        if (du > 0.5) du = 1 - du;
        const dv = (v - cr.v) * 0.5;
        const dx = du * sinLat;
        // Roughness distortion makes crater rims slightly polygonal/geological instead of pure circles
        if (Math.abs(dx) > cr.r * 1.65 || Math.abs(dv) > cr.r * 1.65) continue;

        const baseDist = Math.hypot(dx, dv) / cr.r;
        const rimWarp = 1 + (fineDust - 0.5) * 0.16;
        const d = baseDist * rimWarp;
        if (d > 1.55) continue;

        if (d < 0.78) {
          // Flat-to-parabolic shadowed crater floor
          const bowl = Math.cos((d / 0.78) * Math.PI * 0.5);
          heightVal -= bowl * 52 * cr.depth;
          albedoLum -= bowl * 14 * cr.depth;
        } else if (d < 1.06) {
          // Crisp rocky crater rim ridge
          const ridge = 1 - Math.abs(d - 0.9) / 0.16;
          if (ridge > 0) {
            heightVal += ridge * 46 * cr.depth;
            albedoLum += ridge * (26 * cr.brightEjecta);
          }
        } else {
          // Faint outward rocky ejecta apron
          const apron = (1.55 - d) / 0.49;
          albedoLum += apron * 12 * cr.brightEjecta * fineDust;
        }
      }

      const clampedLum = Math.max(20, Math.min(238, albedoLum));
      const warmTint = (midRegolith - 0.5) * 6;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.max(18, Math.min(242, clampedLum + warmTint));
      aImg.data[idx + 1] = Math.max(18, Math.min(240, clampedLum + warmTint * 0.35));
      aImg.data[idx + 2] = Math.max(20, Math.min(244, clampedLum - warmTint * 0.3 + mareMask * 3));
      aImg.data[idx + 3] = 255;

      const clampedH = Math.max(6, Math.min(248, heightVal));
      bImg.data[idx] = clampedH;
      bImg.data[idx + 1] = clampedH;
      bImg.data[idx + 2] = clampedH;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Matte lunar regolith roughness map (ultra-matte 0.90..0.97)
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 256;
  roughCanvas.height = 128;
  const rCtx = roughCanvas.getContext("2d")!;
  rCtx.fillStyle = "rgb(238, 238, 238)";
  rCtx.fillRect(0, 0, 256, 128);

  // Subtle deep-space Milky Way dust band backdrop (512x256 equirectangular)
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext("2d")!;
  const skyImg = skyCtx.createImageData(512, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      // Tilted galactic band across sky
      const bandCenter = 0.5 + 0.24 * Math.sin(u * Math.PI * 2 + 0.6);
      const distFromPlane = Math.abs(v - bandCenter);
      const bandMask = Math.exp(-Math.pow(distFromPlane / 0.14, 2));
      const dustFbm = fbm(u * 8.5 + 1.2, v * 5.0 + 3.8, 4);
      const rift = fbm(u * 14.0 + 7.1, v * 8.0 + 2.4, 3);
      const intensity = bandMask * Math.max(0, dustFbm - rift * 0.38) * 28;
      const idx = (y * 512 + x) * 4;
      skyImg.data[idx] = Math.min(48, 2 + intensity * 0.72);
      skyImg.data[idx + 1] = Math.min(58, 4 + intensity * 0.88);
      skyImg.data[idx + 2] = Math.min(78, 10 + intensity * 1.28);
      skyImg.data[idx + 3] = 255;
    }
  }
  skyCtx.putImageData(skyImg, 0, 0);

  // Crisp optical Airy star point-spread sprite
  const starCanvas = document.createElement("canvas");
  starCanvas.width = 64;
  starCanvas.height = 64;
  const sCtx = starCanvas.getContext("2d")!;
  const sGrad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  sGrad.addColorStop(0, "rgba(255, 255, 255, 1)");
  sGrad.addColorStop(0.18, "rgba(255, 255, 255, 0.94)");
  sGrad.addColorStop(0.4, "rgba(220, 236, 255, 0.36)");
  sGrad.addColorStop(0.7, "rgba(180, 210, 255, 0.08)");
  sGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 64, 64);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.ClampToEdgeWrapping;

  const skyDome = new THREE.CanvasTexture(skyCanvas);
  skyDome.colorSpace = THREE.SRGBColorSpace;
  skyDome.wrapS = THREE.RepeatWrapping;
  skyDome.wrapT = THREE.ClampToEdgeWrapping;

  const starSprite = new THREE.CanvasTexture(starCanvas);
  starSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    albedo,
    bump,
    roughness,
    skyDome,
    starSprite,
    dispose: () => {
      albedo.dispose();
      bump.dispose();
      roughness.dispose();
      skyDome.dispose();
      starSprite.dispose();
    },
  };
}
