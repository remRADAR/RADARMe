# RADARSite → RADARMe Integration Contract

**Phase 0 · Architect/Orchestrator**
**Verified:** 2026-12-01

---

## 1. Relationship

RADARSite (`remRADAR/RADARSite`, Next.js, `radarcharts.net`) is the **content
and brand source of truth**. RADARMe is the **environment and navigation layer**.

RADARMe does **not** re-implement RADARSite content. It links to it, and it
reuses its public assets.

---

## 2. The cross-origin rule

RADARSite public assets live at `https://radarcharts.net/assets/...`.

```
WRONG   src="/assets/tickers/brands/logos/remRADAR.PNG"
        → resolves against the RADARMe origin → 404

RIGHT   src="https://radarcharts.net/assets/tickers/brands/logos/remRADAR.PNG"
```

This is enforced by a contract test:
`RADARSite assets use the absolute origin, never a bare path`.

All RADARSite assets are declared once in `src/config/environment/assets.ts`
with `owner: "RADARSite"` and an `attribution` string.

---

## 3. Verified destination map

| RADARMe label       | URL                                           | Verified |
| ------------------- | --------------------------------------------- | -------- |
| Charts              | `https://radarcharts.net/radarmusic/charts`   | 200      |
| Podcasts            | `https://radarcharts.net/radarmusic/podcast`  | 200      |
| Editorials          | `https://radarcharts.net/ontheradar/articles` | 200      |
| Curated / Playlists | `https://radarcharts.net/radarmusic/artists`  | 200      |
| Legacies            | `https://radarcharts.net/radarmusic/legacies` | 200      |
| On The RADAR        | `https://radarcharts.net/ontheradar`          | 200      |
| RADARCharts         | `https://radarcharts.net`                     | 200      |

### Corrections to the master prompt

| Prompt assumed           | Reality                              | Resolution                                 |
| ------------------------ | ------------------------------------ | ------------------------------------------ |
| `/radarmusic/editorials` | **404**                              | Mapped to `/ontheradar/articles`           |
| Legacies pending         | **Live**                             | Marked `live`                              |
| Playlists separate       | `/radarmusic/artists` is the surface | URL preserved, label "Curated / Playlists" |

---

## 4. Ticker collections

Three official collections, declared in `TICKER_COLLECTIONS`:

| Collection | Data source                            | Count |
| ---------- | -------------------------------------- | ----- |
| Brands     | `/assets/tickers/brands/ticker.json`   | 8     |
| Partners   | `/assets/tickers/partners/ticker.json` | 5     |
| Projects   | `/assets/tickers/projects/ticker.json` | 4     |

The RADARRoom ticker wall (WS-7) consumes these. It must fetch the JSON at
runtime and must not hardcode the identities.

---

## 5. Asset extraction obligations

The following must be lifted from the RADARSite build and committed to RADARMe
`public/` (or referenced absolutely) before the relevant room is called done:

| Asset        | Source component                 | Used by          |
| ------------ | -------------------------------- | ---------------- |
| Moon plate   | `RadarMusicSky` / `MoonLanding`  | WS-2             |
| Nebula layer | `RadarMusicSky`                  | WS-2             |
| Brand logos  | `/assets/tickers/brands/logos/*` | WS-1, WS-3, WS-8 |

Until extracted, the manifest entry stays `placeholder: true`.

---

## 6. What RADARMe must never do

- Scrape or mirror RADARSite pages.
- Duplicate RADARSite editorial content.
- Present a RADARSite asset as RADARMe-owned.
- Link to a RADARSite URL that has not been verified (200).
