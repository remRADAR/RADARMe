/**
 * RADARMe — Central Asset Manifest (Phase 0)
 * ==========================================
 *
 * Every environment asset is declared here once, with ownership and
 * attribution. Rooms reference assets by id; they never inline a URL.
 *
 * Cross-origin rule: RADARSite assets are served from https://radarcharts.net.
 * A bare "/assets/..." path resolves against the RADARMe origin and will 404.
 * Always use the absolute RADARSITE_ORIGIN prefix for RADARSite-owned assets.
 *
 * Placeholder rule: anything with `placeholder: true` is a clearly-labelled
 * stand-in. The owner will supply the founder image, final room imagery and
 * the final assistant icon. Do not present placeholders as final brand art.
 */

import type { AssetRef } from "./types";

/** Canonical origin for RADARSite-owned public assets. */
export const RADARSITE_ORIGIN = "https://radarcharts.net";

/** Canonical origin for the RADARKit professional application. */
export const RADARKIT_ORIGIN = "https://radarkit.radarcharts.net";

/** Canonical brand destination. */
export const RADARCHARTS_ORIGIN = "https://radarcharts.net";

const site = (path: string) => `${RADARSITE_ORIGIN}${path}`;

/**
 * Brand marks are served from RADARMe's own origin.
 *
 * They are loaded as WebGL textures (RegistryRoomStage billboards), and a
 * cross-origin texture needs CORS headers on the image response. radarcharts.net
 * does not send `Access-Control-Allow-Origin`, so hot-linking them made the
 * texture load fail and the billboard fell back to a blank face. The files are
 * copied from RADARSite's `public/assets/tickers/brands/logos/` into
 * `public/media/brand/tickers/` so they are same-origin and need no CORS.
 */
const brandMark = (file: string) => `/media/brand/tickers/${file}`;

/* ------------------------------------------------------------------ */
/* Brand                                                               */
/* ------------------------------------------------------------------ */

export const BRAND_ASSETS: Record<string, AssetRef> = {
  "logo-stayaktiv": {
    id: "logo-stayaktiv",
    src: brandMark("stayaktiv.png"),
    kind: "logo",
    owner: "RADARSite",
    attribution: "STAY AKTIV — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
  },
  "logo-remradar": {
    id: "logo-remradar",
    src: brandMark("remradar.png"),
    kind: "logo",
    owner: "RADARSite",
    attribution: "remRADAR — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
  },
  "logo-rem": {
    id: "logo-rem",
    src: brandMark("rem.png"),
    kind: "logo",
    owner: "RADARSite",
    attribution: "REM — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
  },
};

/* ------------------------------------------------------------------ */
/* RADARMusic — celestial                                              */
/* ------------------------------------------------------------------ */

export const RADARMUSIC_ASSETS: Record<string, AssetRef> = {
  /**
   * The moon composition is the central visual anchor of Room 02.
   * Source of truth: RADARSite RadarMusicSky / MoonLanding.
   * The exact moon plate must be lifted from the RADARSite build; until it is
   * extracted this entry is a labelled placeholder so the room can be built.
   */
  "radarmusic-moon": {
    id: "radarmusic-moon",
    src: site("/assets/radarmusic/moon-plate.png"),
    kind: "image",
    owner: "RADARSite",
    attribution: "RADARMusic moon composition — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
    placeholder: true,
  },
  "radarmusic-nebula": {
    id: "radarmusic-nebula",
    src: site("/assets/radarmusic/nebula-layer.png"),
    kind: "texture",
    owner: "RADARSite",
    attribution: "RADARMusic atmospheric layer",
    license: "Owned by RADARCharts by REM",
    placeholder: true,
  },
};

/* ------------------------------------------------------------------ */
/* MotherLand — tropical community                                     */
/* ------------------------------------------------------------------ */

export const MOTHERLAND_ASSETS: Record<string, AssetRef> = {
  /**
   * Governing composition: the owner-supplied aerial forest + turquoise lagoon.
   * Awaiting final artwork — placeholder keeps the architecture unblocked.
   */
  "motherland-lagoon": {
    id: "motherland-lagoon",
    src: site("/assets/motherland/forest-lagoon-aerial.jpg"),
    kind: "image",
    owner: "owner-supplied",
    attribution: "Aerial forest and turquoise lagoon — supplied by owner",
    placeholder: true,
  },
};

/* ------------------------------------------------------------------ */
/* RADARRoom — retro lounge                                            */
/* ------------------------------------------------------------------ */

export const RADARROOM_ASSETS: Record<string, AssetRef> = {
  /** Owner-supplied retro music-room reference. Awaiting final artwork. */
  "radarroom-interior": {
    id: "radarroom-interior",
    src: site("/assets/radarroom/retro-music-room.jpg"),
    kind: "image",
    owner: "owner-supplied",
    attribution: "Retro music room reference — supplied by owner",
    placeholder: true,
  },
};

/* ------------------------------------------------------------------ */
/* Tickers — three official RADARSite collections                      */
/* ------------------------------------------------------------------ */

export interface TickerCollection {
  id: "brands" | "partners" | "projects";
  label: string;
  /** JSON data source. */
  dataUrl: string;
  /** Number of identities in the collection, verified against the source. */
  count: number;
  /** Base path that each entry's `src` is relative to. */
  assetBase: string;
}

export const TICKER_COLLECTIONS: TickerCollection[] = [
  {
    id: "brands",
    label: "Brands",
    dataUrl: site("/assets/tickers/brands/ticker.json"),
    count: 8,
    assetBase: RADARSITE_ORIGIN,
  },
  {
    id: "partners",
    label: "Partners",
    dataUrl: site("/assets/tickers/partners/ticker.json"),
    count: 5,
    assetBase: RADARSITE_ORIGIN,
  },
  {
    id: "projects",
    label: "Projects",
    dataUrl: site("/assets/tickers/projects/ticker.json"),
    count: 4,
    assetBase: RADARSITE_ORIGIN,
  },
];

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

export const ASSISTANT_ASSETS: Record<string, AssetRef> = {
  /**
   * Temporary neutral placeholder. The owner supplies the final icon later;
   * the architecture must not depend on it.
   */
  "assistant-icon": {
    id: "assistant-icon",
    src: "/icons/assistant-placeholder.svg",
    kind: "logo",
    owner: "RADARMe",
    attribution: "Temporary assistant placeholder",
    placeholder: true,
  },
};

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export const ASSET_MANIFEST: Record<string, AssetRef> = {
  ...BRAND_ASSETS,
  ...RADARMUSIC_ASSETS,
  ...MOTHERLAND_ASSETS,
  ...RADARROOM_ASSETS,
  ...ASSISTANT_ASSETS,
};

/** Look up an asset by id. Throws in development on an unknown id. */
export function getAsset(id: string): AssetRef {
  const asset = ASSET_MANIFEST[id];
  if (!asset) throw new Error(`[asset-manifest] Unknown asset id: ${id}`);
  return asset;
}

/** All assets still awaiting final artwork. Used by the QA gate. */
export function listPlaceholderAssets(): AssetRef[] {
  return Object.values(ASSET_MANIFEST).filter((a) => a.placeholder);
}
