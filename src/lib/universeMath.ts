export interface CelestialWaypoint {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  tag: string;
  /** Spherical coordinates around the lunar origin (world space units) */
  azimuthDeg: number;
  elevationDeg: number;
  radius: number;
  spectralHex: string;
  magnitude: number;
}

export const CELESTIAL_WAYPOINTS: CelestialWaypoint[] = [
  {
    id: "dest-charts",
    label: "Charts",
    subtitle: "Music charts & global rankings on RADARSite",
    href: "https://radarcharts.net/radarmusic/charts",
    tag: "STAR 01",
    azimuthDeg: -36,
    elevationDeg: 17,
    radius: 5.0,
    spectralHex: "#dbeafe",
    magnitude: 1.0,
  },
  {
    id: "dest-podcasts",
    label: "Podcast",
    subtitle: "Audio & video programming from remRADAR",
    href: "https://radarcharts.net/radarmusic/podcast",
    tag: "STAR 02",
    azimuthDeg: 36,
    elevationDeg: 18,
    radius: 5.0,
    spectralHex: "#fde68a",
    magnitude: 1.15,
  },
  {
    id: "dest-editorials",
    label: "Editorials",
    subtitle: "Spotlights, Press & Magazine stories",
    href: "https://radarcharts.net/ontheradar/articles",
    tag: "STAR 03",
    azimuthDeg: -45,
    elevationDeg: -6,
    radius: 5.4,
    spectralHex: "#bfdbfe",
    magnitude: 1.35,
  },
  {
    id: "dest-playlists",
    label: "Curated / Playlists",
    subtitle: "Curated discovery & artist rotations",
    href: "https://radarcharts.net/radarmusic/artists",
    tag: "STAR 04",
    azimuthDeg: 45,
    elevationDeg: -5,
    radius: 5.4,
    spectralHex: "#e0f2fe",
    magnitude: 1.1,
  },
  {
    id: "dest-legacies",
    label: "Legacies",
    subtitle: "Established catalogues & musical heritage",
    href: "https://radarcharts.net/radarmusic/legacies",
    tag: "STAR 05",
    azimuthDeg: 0,
    elevationDeg: -16.5,
    radius: 4.5,
    spectralHex: "#fef3c7",
    magnitude: 0.95,
  },
];

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Converts spherical orbital coordinates (degrees from camera-facing +Z axis)
 * into right-handed 3D Cartesian coordinates around the lunar origin.
 */
export function sphericalWaypointToCartesian(
  azimuthDeg: number,
  elevationDeg: number,
  radius: number,
): Vec3 {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const cosEl = Math.cos(el);
  return {
    x: radius * cosEl * Math.sin(az),
    y: radius * Math.sin(el),
    z: radius * cosEl * Math.cos(az),
  };
}

export interface ScreenProjection {
  xPx: number;
  yPx: number;
  visible: boolean;
}

/**
 * Projects Normalized Device Coordinates [-1, 1] into safe HUD viewport coordinates
 * that keep clickable star waypoints clear of corners (Mochi, Menu, STAY AKTIV, HALLWAY|MAP).
 */
export function ndcToSafeScreen(
  ndcX: number,
  ndcY: number,
  ndcZ: number,
  viewportW: number,
  viewportH: number,
): ScreenProjection {
  if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY) || ndcZ > 1 || ndcZ < -1) {
    return { xPx: viewportW * 0.5, yPx: viewportH * 0.5, visible: false };
  }
  const rawX = (ndcX * 0.5 + 0.5) * viewportW;
  const rawY = (-ndcY * 0.5 + 0.5) * viewportH;
  const isNarrow = viewportW < 640;
  const padX = isNarrow ? Math.max(66, viewportW * 0.14) : Math.max(84, viewportW * 0.08);
  const padTop = isNarrow ? Math.max(132, viewportH * 0.16) : Math.max(92, viewportH * 0.14);
  const padBottom = isNarrow ? Math.max(256, viewportH * 0.3) : Math.max(150, viewportH * 0.2);

  const clampedX = Math.min(Math.max(rawX, padX), Math.max(padX, viewportW - padX));
  const clampedY = Math.min(Math.max(rawY, padTop), Math.max(padTop, viewportH - padBottom));
  return {
    xPx: clampedX,
    yPx: clampedY,
    visible: ndcZ < 0.995,
  };
}

export interface StarCatalogBuffers {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an astronomical multi-magnitude star catalog with realistic Planckian
 * spectral temperatures (O/B blue-white, A/F crisp white, G solar yellow, K warm amber)
 * and galactic plane concentration for Milky Way depth without cartoon uniformity.
 */
export function generateStarCatalog(count: number, seed = 19690720): StarCatalogBuffers {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  // Tilt galactic plane ~28 degrees for realistic night sky diagonal sweep
  const tilt = 0.49;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < count; i++) {
    const u = rand();
    const lon = rand() * Math.PI * 2;
    // Concentrate ~58% of stars toward the galactic band; scatter 42% isotropically
    let lat: number;
    if (u < 0.58) {
      const g = (rand() + rand() + rand() - 1.5) * 0.34;
      lat = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, g));
    } else {
      lat = Math.asin(2 * rand() - 1);
    }

    const r = 44 + rand() * 52;
    const x0 = r * Math.cos(lat) * Math.cos(lon);
    const y0 = r * Math.sin(lat);
    const z0 = r * Math.cos(lat) * Math.sin(lon);

    // Rotate galactic plane
    const x = x0;
    const y = y0 * cosT - z0 * sinT;
    const z = y0 * sinT + z0 * cosT;

    const i3 = i * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    // Spectral class weighting
    const temp = rand();
    let cr = 0.94;
    let cg = 0.96;
    let cb = 1.0;
    if (temp < 0.16) {
      // Blue-white B/A stars
      cr = 0.72;
      cg = 0.84;
      cb = 1.0;
    } else if (temp < 0.58) {
      // White F/A stars
      cr = 0.95;
      cg = 0.96;
      cb = 0.99;
    } else if (temp < 0.84) {
      // Warm solar G stars
      cr = 1.0;
      cg = 0.93;
      cb = 0.82;
    } else {
      // K-type pale amber stars
      cr = 1.0;
      cg = 0.81;
      cb = 0.64;
    }

    // Power-law luminosity: many faint pinpoint stars, few bright navigational stars
    const lum = 0.28 + Math.pow(rand(), 2.2) * 0.72;
    colors[i3] = cr * lum;
    colors[i3 + 1] = cg * lum;
    colors[i3 + 2] = cb * lum;

    sizes[i] = 0.65 + Math.pow(rand(), 3.1) * 2.4;
  }

  return { positions, colors, sizes };
}
