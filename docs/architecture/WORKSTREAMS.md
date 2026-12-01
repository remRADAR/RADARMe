# RADARMe — Workstreams and Build Order

**Phase 0 deliverable · Architect/Orchestrator**
**Rule:** workstreams run in the order below. Each one builds against
`src/config/environment` and must keep `npm run verify` green.

---

## Dependency graph

```
WS-0  FOUNDATION (this deliverable)  ── DONE
        │
        ├── WS-1  ENVIRONMENT SHELL
        │         │
        │         ├── WS-2  RADARMusic (celestial)
        │         ├── WS-3  RADARStore (showroom)
        │         ├── WS-4  RADAR Hub (submissions)
        │         ├── WS-5  Distribution (restricted)
        │         ├── WS-6  MotherLand
        │         └── WS-7  RADARRoom
        │
        ├── WS-8  INTELLIGENCE LAYER
        │
        └── WS-9  QA · ACCESSIBILITY · PERFORMANCE
```

WS-2 … WS-7 are **parallelisable** once WS-1 lands, because each is a room
definition plus a route. They must not touch each other's files.

---

## WS-0 — Foundation (complete)

**Owner:** Architect/Orchestrator
**Deliverables:** interfaces, asset manifest, room registry, wing registry,
route map, assistant contract, contract tests, CI, docs.

**Done when:** `npm run verify` passes and the contract tests are green.

---

## WS-1 — Environment Shell

**Owner:** 3D / Environment Engineer
**Depends on:** WS-0

**Objective:** make the hallway render _from the registry_ instead of from
hardcoded anchors.

**Inputs:** `src/config/environment/rooms.ts`, `wings.ts`, `types.ts`;
existing `src/components/hallway/*`.

**Steps**

1. Replace `STUDIO_DOORWAYS` reads with `ROOMS` + `WINGS` from the registry.
2. Render doorways from `HallwayDoorwayAnchor`; keep the existing geometry.
3. Render the STAY AKTIV installation from `ROOMS.hallway.assets.logos`.
4. Implement the room transition: camera travel + door opening, reduced-motion safe.
5. Add a persistent "return to hallway" control in every room.
6. Migrate `hallwayRegistry.ts` to derive from the registry, then delete the
   duplicated literals.

**Output:** `src/components/hallway/*` reading only from the registry.

**Handoff:** WS-2 … WS-7 unblocked.

**Done when**

- No hardcoded room title, route or accent colour remains in `components/hallway`.
- `npm run verify` green.
- Keyboard-only navigation reaches all eight destinations.

---

## WS-2 — RADARMusic: The Celestial Universe

**Owner:** Environment Artist + Frontend
**Depends on:** WS-1

**Objective:** rebuild `/radarmusic` as the **public** celestial room.

**Steps**

1. Move the current `/radarmusic` distribution content to `/distribution` (WS-5).
2. Extract the moon plate from the RADARSite build; replace the placeholder asset.
3. Build the deep-space scene: moon anchor, nebula, star field.
4. Place the five signals from `ROOMS.radarmusic.hotspots` exactly as declared.
5. Wire each signal to its `destination` (Charts, Podcasts, Editorials,
   Curated/Playlists, Legacies).
6. External links open in a new tab with `rel="noopener noreferrer"`.

**Done when**

- `/radarmusic` renders the celestial room, not a distribution page.
- All five signals resolve to verified live URLs.
- No placeholder asset is presented as final art.

---

## WS-3 — RADARStore: The Premium Showroom

**Owner:** Environment Artist + Frontend
**Depends on:** WS-1

**Objective:** build `/market` as a premium showroom.

**Steps**

1. Build the showroom geometry: display plinths, lighting, billboard.
2. Wire the service catalogue, orders and wallet counters to existing routes.
3. Build the architectural billboard as a real component (not a flat image).
4. Label commerce honestly: mock-backed until a verified backend exists.

**Done when**

- `/market` renders the showroom.
- No screen claims a payment, balance or order succeeded when it did not.

---

## WS-4 — RADAR Hub: Submissions and Opportunities

**Owner:** Frontend + Backend
**Depends on:** WS-1

**Objective:** build `/hub` as the participation centre.

**Steps**

1. Build the reception environment: ballot box, opportunity wall.
2. Route each submission type to its existing form.
3. **Backend:** implement real submission persistence with a reference number
   and status tracking, or explicitly label the forms as not yet connected.
4. Wire the opportunity wall to `/intelligence/opportunities`.

**Done when**

- Every submission type reaches a working form.
- No form claims "submission received" without a persisted record.

---

## WS-5 — Distribution Services (RESTRICTED)

**Owner:** Backend + Frontend
**Depends on:** WS-1, WS-2 (content move)

**Objective:** create `/distribution` and enforce access.

**Steps**

1. Create `src/routes/distribution.tsx`.
2. Move the current distribution content from `/radarmusic` here.
3. **Server-side** access enforcement: unauthenticated or unentitled users are
   redirected, not merely hidden from.
4. Build the professional studio environment.
5. RADARKit entrance stays `pending` until the integration contract is signed.

**Done when**

- `/distribution` exists and is restricted server-side.
- A direct URL visit by an unentitled user does not render the studio.
- RADARKit is not linked as live.

---

## WS-6 — MotherLand

**Owner:** Environment Artist + Frontend
**Depends on:** WS-1

**Objective:** build `/motherland` as a tropical community world.

**Steps**

1. Integrate the owner-supplied aerial forest + turquoise lagoon composition.
2. Build the membership pavilion and community clearing.
3. Wire feed, events, mentorship, challenges, learning.
4. Do not present future membership benefits as currently available.

**Done when**

- `/motherland` renders the natural world.
- Membership onboarding either works or is labelled as not yet open.

---

## WS-7 — The RADARRoom

**Owner:** Environment Artist + Frontend
**Depends on:** WS-1

**Objective:** build `/media` as the retro lounge.

**Steps**

1. Build the lounge: television, vinyl, boombox, rotary telephone, ticker wall.
2. Wire the ticker wall to the three official RADARSite collections
   (`TICKER_COLLECTIONS` in `assets.ts`).
3. Wire the television to `/network/tv`, vinyl to `/network/playlists`,
   boombox to `/network/discovery`.
4. The rotary telephone opens the in-app assistant — **not** a phone call.

**Done when**

- All five props are interactive.
- The ticker wall shows real brands, partners and projects.
- No prop claims a capability that does not exist.

---

## WS-8 — Intelligence Layer

**Owner:** AI/Frontend
**Depends on:** WS-1

**Objective:** mount the single assistant into every room.

**Steps**

1. Mount the existing `AIBot` as the environment assistant.
2. Make it dismissible and movable; persist position.
3. Feed it the registry and route map for navigation answers.
4. Label `pending` capabilities as unavailable in the UI.
5. Ensure it never traps focus and never blocks navigation.

**Done when**

- The assistant is reachable from all eight rooms.
- It answers "where am I" and "how do I get to X" from the registry.
- No unavailable capability is presented as working.

---

## WS-9 — QA, Accessibility and Performance

**Owner:** QA
**Depends on:** WS-1 … WS-8

**Objective:** verify the whole building.

**Steps**

1. Playwright: every route loads, every destination resolves.
2. Accessibility: axe on every room; keyboard-only traversal.
3. Reduced motion: verify camera travel is disabled, not shortened.
4. Performance: measure against the budget in the master architecture.
5. Truthfulness audit: no `foundation`/`pending` presented as live.

**Done when**

- All checks pass.
- The truthfulness audit finds zero violations.

---

## Merge policy

1. One workstream per branch: `ws-<n>-<slug>`.
2. `npm run verify` must pass locally before pushing.
3. CI `Verify` must pass before merge.
4. Contract tests are **never** weakened to make a build pass. If a test is
   wrong, fix the test in a separate, reviewed commit with a stated reason.
5. Every merge to `main` is a deployable state.
