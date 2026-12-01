# Development Handoff

## Current State

RADARMe is a React 19 / TanStack Start prototype with deterministic mock services, shared RADAR components, route transitions, and a canvas-first five-destination ecosystem shell. The primary navigation now exposes Home, RADARMusic, Motherland, Market, and Media through real routes while preserving existing Hub, Network, MOTHERLand, Intelligence, auth, and onboarding deep links.

The main application root now begins with the bundled Framer-derived RADARCharts opening layer before revealing the dashboard.

## Registry-Driven GL Rooms (the plan comes to life)

- New generic stage: `src/components/rooms/RegistryRoomStage.tsx`. It renders any room purely from the environment registry: the room's declared lighting preset (ambient, key, accent, atmosphere, device-theme sync) drives lights and fog, and every declared hotspot becomes a physical exhibit (pedestal, glowing artifact, painted plaque) at its registered room-space position, wired to its declared destination. Internal destinations navigate, external open in a new tab, and pending destinations stay inert per the truthfulness contract. Adding or editing a room never touches the stage.
- Room 03 RADARStore (`/market`) is the first conversion: Service Catalogue exhibit (to /hub), Orders & Wallet exhibit (to /hub/orders), and the architectural billboard on the back wall carrying the REM mark. The registry keeps the store/hub split intact: the store discovers and routes to services; submissions stay in the Hub.
- The RADARRoom GL stage gained its missing registry element: the glowing Ticker Wall band on the back wall with the eight partner marks. The rotary telephone now follows its registry destination (/intelligence/chat, the in-app assistant) instead of dispatching the Mochi event directly.
- `/market` is a full-bleed route in the app shell. Rooms 04 (Hub), 05 (Distribution) and 06 (MotherLand) convert onto the same generic stage next.
- Not yet verified in this session: `npm run build`, `npx tsc --noEmit`, browser QA. Run `npm run verify` before the next deploy.

## Entry Feelings + Look-back Gallery Data

- Door openings now carry a feeling. The parallel universe door (`/radarmusic`) enters through a light beam: a bright shaft catches the visitor for a full second before the galaxy takes over (`.studio-hallway-transition.is-beam` in `src/styles.css`, keyed in `src/routes/index.tsx`). Normal rooms keep the plain open-and-enter beat, and the exit keeps its closing-door beat. Reduced-motion visitors skip the beam animation.
- Staged `BACK_GALLERY_SRCS` in `src/config/hallwayScene.ts`: the 35 drive-hero portraits (13-47) that the walk-in gallery does not hang. These are the images for the wall face behind the visitor, revealed on look-back. The renderer pass to hang them on the inner face is the next slice.
- Not yet verified in this session: `npm run build`, `npx tsc --noEmit`, browser QA. Run `npm run verify` before the next deploy.

## GL Wing Passageway

- The twin-door wing DOM overlay (`TwinDoorHallway`) is removed. Entering a wing now opens an enclosed Three.js passageway that reads as the same studio hallway: the entry door swings shut behind the visitor, the camera glides down a narrow enclosed corridor, and two accent-lit doors with painted plaques stand at the end.
- Doors stay in the graphical language: hovering cracks a door open and brightens its accent glow; clicking travels to the branch route or opens the external site. Turning around and clicking the closed door you came through, or pressing Esc, returns to the main hallway. No web-styled cards, buttons, or copy panels remain in the passage.
- New component: `src/components/hallway/WingPassage3D.tsx` (wired into AppShell in place of `TwinDoorHallway`, which is deleted). Screen-reader access to the two destinations and the exit is preserved via sr-only controls.
- Not yet verified in this session: `npm run build`, `npx tsc --noEmit`, browser QA. Run `npm run verify` before the next deploy.

## GL Room Pass (Universe + RADARRoom)

- The RADARMusic Parallel Universe is now buttonless on screen: the bottom celestial console and its Open button were removed, star waypoints render as tiny pinpoint dots locked to the WebGL star coordinates, and the lunar photo emblem remains as the only navigation, resized small.
- The RADARRoom (`/media`) no longer embeds the old-page SVG lounge diorama with its wooden furniture and hotspot buttons. A new Three.js stage (`src/components/rooms/RadarRoomGLStage.tsx`) renders the room as a full-bleed WebGL interior: an entry camera glide steps in through the door and the door swings shut behind the visitor, drag-look keeps the room as the view, and the five original elements are rebuilt as interactive 3D props (CRT TV with live static, STAY AKTIV vinyl, chrome boombox, rotary telephone wired to Mochi, framed portrait). No instructional HUD text or buttons appear on entry.
- `/media` is now a full-bleed route in the app shell and its route file renders only the GL room. The only iframe in the repository (AIBot music engine) is not mounted on any route.
- Not yet verified in this session: `npm run build`, `npx tsc --noEmit`, and browser QA. Run `npm run verify` before the next deploy.

## Recently Completed

- Replaced the legacy three-destination footer with a floating glass navigation system.
- Added first-class `/radarmusic`, `/market`, and `/media` entry routes.
- Preserved existing domain routes as compatibility/deep-link surfaces.
- Removed the now-unreferenced persistent `TopBar` and `FloatingActionButton` components.
- Removed local generated `.output`, `.wrangler`, and other build-cache directories; all remain ignored by `.gitignore`.
- Preserved the existing reduced-motion and announcement-carousel interaction fixes.
- Mounted `FramerOpening` on `/` using the existing WebM, MP4, and poster assets.
- Added a safe skip/fade/error/ended dismissal path and reduced-motion fallback.
- Fixed the time-dependent home greeting to avoid SSR hydration mismatches.

## Currently In Progress

The importer-first workflow, selective RADARMusic extraction from the separate repository, scroll-aware footer, and exact live Framer parity remain the next product slices. The Framer hostname was DNS-unavailable during the opening audit, so exact live-site parity is not claimed.

## Known Bugs

No new source-level bug is known from the opening migration. The initial browser hydration mismatch caused by the time-dependent hero greeting was repaired. Full screen-reader and multi-viewport QA remains pending.

## Technical Debt

The project still uses deterministic in-memory service mocks. Backend enablement, persistent authentication, E2E coverage, monitoring, and Lighthouse measurement remain deployment work described in `README.md`. Repository-wide formatting debt is pre-existing and is tracked by the lint check.

## Architecture Decisions

The app shell is canvas-first for the primary experience. Auth, onboarding, welcome, and Intelligence retain focused layouts. The new navigation is route-backed rather than button-only and uses compatibility entry points so the existing domain route families are not deleted.

## Design Decisions

The navigation uses semantic white-on-glass controls with an active white surface, restrained outline/focus treatment, and safe-area-aware spacing. Labels remain visible at all widths for clarity; truncation and a constrained max width prevent collisions on compact screens.

## Animation/Motion Decisions

The migration uses existing CSS transitions and glass utilities only. No animation dependency was added. Existing reduced-motion behavior remains in place.

## Performance Findings

Generated build output and local caches are ignored and removed from the working tree. No Web Vitals or browser performance metrics were measured in this pass.

## Accessibility Findings

The navigation remains a semantic `nav` with real links, `aria-current`, visible focus treatment, and touch targets at least 56px tall. Reduced-motion behavior remains unchanged. A full keyboard and screen-reader pass remains pending.

## Verification

- `npm run build`: **PASSED** after generating the five-tab route tree.
- `npx tsc --noEmit`: **PASSED**.
- Focused ESLint on all changed source files: **PASSED**.
- `npm run lint`: **PASSED** after the repository-wide Prettier cleanup.
- Focused browser QA at `http://localhost:8080/`: **PASSED** for opening visibility, skip dismissal, scroll-lock restoration, primary navigation availability, and console hydration/runtime health.
- Framer source URL: **UNVERIFIED** because `radarcharts.framer.site` did not resolve in the browser environment.

## Files/Components Changed

- `src/components/layout/AppShell.tsx`
- `src/components/layout/BottomNav.tsx`
- `src/routes/radarmusic.tsx`
- `src/routes/market.tsx`
- `src/routes/media.tsx`
- `src/routeTree.gen.ts` (generated by the project build)
- `README.md`
- `docs/radarme-v2-migration-audit.md`
- `docs/framer-opening-audit.md`
- `DEVELOPMENT_HANDOFF.md`
- Removed `src/components/layout/TopBar.tsx`
- Removed `src/components/layout/FloatingActionButton.tsx`

## Next Steps

Build the importer-first opening experience, selectively inspect and integrate RADARMusic modules, and run browser QA across the five primary destinations at representative mobile and desktop widths.

## Framer Homepage Frame Adaptation

The main `/` route now preserves the existing welcome animation and then presents a RADARCharts editorial homepage frame adapted from the authorized `radarcharts.framer.website` reference. The frame uses the captured shutter portrait hero, left/right artist rails, 01/05 frame markers, a centered RADARCharts wordmark band, a scrolling partner/logo ticker, a current-track ticker link, and app-native links into RADARMusic, the magazine, and Intelligence. Existing RADAR announcements, quick actions, recommendations, and five-tab navigation remain below the adapted frame.

The exact Framer site was crawled through the authorized `framer-clone` exporter. The exporter captured all 20 routes and 1,181 first-party assets, but its full static output hit a path collision on an external Framer signup asset during rewrite. Only the approved homepage assets needed for this adaptation were copied into `public/media/framer-home/`; the Framer runtime and analytics were not shipped.

Fresh browser verification passed at 1440×900 and 390×844. The welcome overlay was present before interaction, dismissed correctly, and restored document overflow. The adapted hero, wordmark, ticker boundary, and fixed app navigation rendered without overlap after the brand-band safe-area repair. A fresh Playwright console audit reported no runtime, page, or hydration errors.
