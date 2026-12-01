# RADARMe — Master Architecture

**Phase 0 deliverable · Architect/Orchestrator**
**Repository:** `remRADAR/RADARMe`
**Baseline audited:** 2026-12-01
**Status:** Phase 0 complete — interfaces, registry, route map and CI are in place.

---

## 1. What RADARMe is

RADARMe is the **architectural, navigable environment** of the RADARCharts by REM
ecosystem. It is not a marketing site and not a dashboard. It is a building:
a central hallway with eight destinations, each with its own spatial identity,
lighting, atmosphere and interaction model.

The environment is the **navigation layer**. The application layer (routes,
services, forms) already exists in this repository and is **reused, never
duplicated**. The intelligence layer is **one** assistant, not a second chatbot.

---

## 2. The four layers

```
┌──────────────────────────────────────────────────────────────┐
│ L4  INTELLIGENCE   one floating assistant, every room        │
├──────────────────────────────────────────────────────────────┤
│ L3  APPLICATION    existing routes + services (reused)       │
├──────────────────────────────────────────────────────────────┤
│ L2  NAVIGATION     registry · route map · transitions        │
├──────────────────────────────────────────────────────────────┤
│ L1  ENVIRONMENT    geometry · lighting · textures · hotspots │
└──────────────────────────────────────────────────────────────┘
```

**Hard rule:** a room is _data_. Adding or changing a room must never require a
new hardcoded architectural implementation. Everything a room needs is declared
in `src/config/environment/rooms.ts` and rendered by the environment layer.

---

## 3. The eight destinations

| #   | Room                            | Route             | Access         | Status     | Purpose                   |
| --- | ------------------------------- | ----------------- | -------------- | ---------- | ------------------------- |
| 01  | Main RADAR Hallway              | `/`               | public         | **live**   | Orientation and discovery |
| 02  | RADARMusic — Celestial Universe | `/radarmusic`     | public         | foundation | Public music discovery    |
| 03  | RADARStore — Premium Showroom   | `/market`         | public         | foundation | Discover and purchase     |
| 04  | RADAR Hub — Submissions         | `/hub`            | public         | foundation | Participate and submit    |
| 05  | Distribution Services           | `/distribution`   | **restricted** | foundation | Professional operations   |
| 06  | MotherLand                      | `/motherland`     | public         | foundation | Community and membership  |
| 07  | The RADARRoom                   | `/media`          | public         | foundation | Culture and broadcast     |
| 08  | Final Exit                      | `radarcharts.net` | public         | **live**   | Leave for the ecosystem   |

### Wings (enclosed cross-hallways)

| Wing             | Doors                                                                |
| ---------------- | -------------------------------------------------------------------- |
| W1 — Store & Hub | Door A · RADARStore (`/market`) · Door B · RADAR Hub (`/hub`)        |
| W2 — The RADAR   | Door A · On The RADAR (external) · Door B · The RADARRoom (`/media`) |

---

## 4. The route correction (the most important Phase 0 fix)

The audited baseline had a **structural identity collision**:

```
BEFORE
  hallwayRegistry door 01  "RADARMusic Distribution Services"  ->  /radarmusic
  src/routes/radarmusic.tsx  rendered the DISTRIBUTION page
  => public music and the restricted professional room shared one route
     and one identity. Neither could be built correctly.
```

```
AFTER
  /radarmusic        Room 02  PUBLIC      celestial universe
  /distribution      Room 05  RESTRICTED  professional studio   (NEW route)
  /hub/distribution  Room 04  submission station                (unchanged)
```

This is enforced by a contract test:
`the distribution room has its own route, separate from radarmusic`.

**Consequence for Phase 1:** the current `/radarmusic` content moves to
`/distribution`, and `/radarmusic` is rebuilt as the public celestial room.
Access to `/distribution` must be enforced **server-side**, not by hiding UI.

---

## 5. Truthfulness contract

Every room, destination, asset and assistant capability carries a `status`:

| Status       | Meaning                                        | UI obligation                |
| ------------ | ---------------------------------------------- | ---------------------------- |
| `live`       | Implemented, routed, verified in this repo     | May be presented as working  |
| `foundation` | Interface exists; backend/behaviour unverified | Must not claim completion    |
| `pending`    | Designed only; no route or implementation      | Must be labelled unavailable |

**Never** present `foundation` or `pending` as live. This is enforced by tests
and is a merge blocker.

### Verified facts (2026-12-01)

- `/radarmusic/legacies` **is live** (the master prompt assumed pending).
- `/radarmusic/editorials` **404s** → mapped to `/ontheradar/articles`.
- `/radarmusic/artists` is live and carries the **Playlists** identity.
- `/distribution` **does not exist** → Phase 1 obligation.
- RADARKit hosting URL, auth and entitlement are **not established**.

---

## 6. Asset ownership

| Owner            | Rule                                                                            |
| ---------------- | ------------------------------------------------------------------------------- |
| `RADARSite`      | Must use absolute `https://radarcharts.net/...` — a bare path 404s cross-origin |
| `RADARMe`        | Local `/public` assets                                                          |
| `RADARKit`       | External app; no asset reuse without a contract                                 |
| `owner-supplied` | Requires attribution; placeholder until final art arrives                       |

Every non-RADARMe asset **must** carry `attribution`. Enforced by test.

### Known placeholders (awaiting final artwork)

- `radarmusic-moon` — the moon plate must be lifted from the RADARSite build
- `radarmusic-nebula`
- `motherland-lagoon` — owner-supplied aerial forest + turquoise lagoon
- `radarroom-interior` — owner-supplied retro music room
- `assistant-icon` — temporary neutral placeholder

Placeholders are **labelled**, never presented as final brand art.

---

## 7. Intelligence layer

One assistant. Mounted in every room. Dismissible. Movable, with persisted
position. It reads the registry and the route map — it never hardcodes a list.

Capabilities are declared with honest status. `cap-account` and `cap-voice` are
`pending`: there is no verified account/order backend and no telephony.

---

## 8. Accessibility and motion

- Every hotspot has a non-empty `ariaLabel`.
- Every hotspot is `reducedMotionSafe: true`.
- `prefers-reduced-motion` must disable camera travel and parallax, not just
  shorten it.
- Keyboard: every destination reachable without pointer input.
- The assistant never traps focus and never blocks navigation.

---

## 9. Performance budget

| Metric               | Budget                                                      |
| -------------------- | ----------------------------------------------------------- |
| Initial JS (gzip)    | ≤ 350 KB                                                    |
| 3D scene first paint | ≤ 2.5 s on mid-tier mobile                                  |
| Texture memory       | ≤ 64 MB                                                     |
| Mobile               | Reduced geometry + `mobileSrc` variants; no post-processing |

---

## 10. Repository layout

```
src/
  config/
    environment/          ← PHASE 0 (this deliverable)
      types.ts            shared interfaces
      assets.ts           central asset manifest
      rooms.ts            eight room definitions
      wings.ts            two wing definitions
      routeMap.ts         canonical route map
      assistant.ts        intelligence layer contract
      index.ts            single import surface
      environment.test.ts 26 contract tests
    hallwayRegistry.ts    legacy 3D anchors (to be migrated in Phase 1)
  components/hallway/     existing 3D scene
  routes/                 existing application routes
docs/
  architecture/           this document + workstreams
  integrations/           RADARSite, RADARKit contracts
```

---

## 11. Definition of done for Phase 0

- [x] Shared interfaces defined and typed
- [x] Central asset manifest with ownership and attribution
- [x] Eight rooms declared as data
- [x] Two wings declared as data
- [x] Canonical route map with `exists` flags matching the real tree
- [x] Assistant contract with honest capability status
- [x] 26 architecture contract tests, all green
- [x] Contract runner added with **zero new dependencies** (the repo had no unit
      test runner; the suite is bundled with the esbuild that already ships with
      Vite, so the lockfile is untouched)
- [x] CI workflow gating typecheck, lint, contract tests and build
- [x] Workstreams and build order defined
- [x] GitHub workflow established and pushed
