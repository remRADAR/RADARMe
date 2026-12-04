/**
 * RADARMe — Central Asset Manifest (Phase 0)
 * ==========================================
 *
 * Every environment asset is declared here once, with ownership and
 * attribution. Rooms reference assets by id; they never inline a URL.
 *
 * Cross-origin rule: radarcharts.net sends no `Access-Control-Allow-Origin`.
 * That means a RADARSite asset may only be hot-linked when it is used purely
 * as an `<img>`/`<a>` target. Anything loaded as a WebGL texture, or fetched
 * with `fetch()`, MUST be mirrored into `public/` and referenced same-origin —
 * otherwise the texture fails to upload (blank billboard) or the fetch is
 * blocked outright. Every mirrored path is asserted to exist on disk by
 * `environment.test.ts`, so a dead URL fails the contract tests instead of
 * silently rendering nothing.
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
    src: "/media/radarmusic/radar-moon-landing.png",
    kind: "image",
    owner: "RADARSite",
    attribution: "RADARMusic moon composition — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
  },
  "radarmusic-nebula": {
    id: "radarmusic-nebula",
    src: "/media/radarmusic/radar-moon-ticker.png",
    kind: "texture",
    owner: "RADARSite",
    attribution: "RADARMusic atmospheric layer",
    license: "Owned by RADARCharts by REM",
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
    src: "/media/motherland/forest-lagoon-aerial.webp",
    kind: "image",
    owner: "RADARSite",
    attribution: "Motherland banner — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
  },
};

/* ------------------------------------------------------------------ */
/* RADARRoom — retro lounge                                            */
/* ------------------------------------------------------------------ */

export const RADARROOM_ASSETS: Record<string, AssetRef> = {
  /** Owner-supplied retro music-room reference. Awaiting final artwork. */
  "radarroom-interior": {
    id: "radarroom-interior",
    src: "/media/radarroom/retro-music-room.webp",
    kind: "image",
    owner: "RADARSite",
    attribution: "RADARRoom living-sky scene — RADARCharts by REM",
    license: "Owned by RADARCharts by REM",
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

/**
 * Ticker collections are mirrored same-origin, exactly as RADARSite ships them.
 *
 * Two reasons, both measured against the live origin:
 *
 *  1. CORS. radarcharts.net sends no `Access-Control-Allow-Origin`, so a
 *     `fetch()` of ticker.json is blocked outright, and a logo loaded as a
 *     WebGL texture fails to upload (the billboard renders blank).
 *  2. The JSON's own `src` values are root-relative (`/assets/tickers/...`).
 *     Resolving them against RADARSITE_ORIGIN would need string surgery on
 *     every entry; mirroring the tree verbatim means they resolve as written.
 *
 * The whole `public/assets/tickers/` tree is copied from RADARSite's
 * `public/assets/tickers/` (20 files, 4.7 MB), so `assetBase` is the RADARMe
 * origin — the empty string, which keeps each `src` root-relative.
 */
const TICKER_BASE = "";

export const TICKER_COLLECTIONS: TickerCollection[] = [
  {
    id: "brands",
    label: "Brands",
    dataUrl: "/assets/tickers/brands/ticker.json",
    count: 8,
    assetBase: TICKER_BASE,
  },
  {
    id: "partners",
    label: "Partners",
    dataUrl: "/assets/tickers/partners/ticker.json",
    count: 5,
    assetBase: TICKER_BASE,
  },
  {
    id: "projects",
    label: "Projects",
    dataUrl: "/assets/tickers/projects/ticker.json",
    count: 4,
    assetBase: TICKER_BASE,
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
