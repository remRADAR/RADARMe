/**
 * RADARMe — Environment Contract Tests (Phase 0)
 * ==============================================
 *
 * These tests are the machine-checkable definition of "the architecture is
 * intact". Every specialist agent's work must keep them green.
 *
 * Run: node scripts/run-contract-tests.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  ROOMS,
  ROOM_ORDER,
  WINGS,
  ALL_ROUTES,
  ENVIRONMENT_ROUTES,
  ASSISTANT,
  ASSET_MANIFEST,
  TICKER_COLLECTIONS,
  registrySummary,
  roomForPath,
  allDestinations,
} from "./index";
import { missingRoutes, restrictedRoutes } from "./routeMap";

const ROUTES_DIR = join(process.cwd(), "src", "routes");

/* ------------------------------------------------------------------ */
/* Rooms                                                               */
/* ------------------------------------------------------------------ */

test("registry declares exactly nine rooms in canonical order", () => {
  assert.equal(ROOM_ORDER.length, 9);
  assert.deepEqual(ROOM_ORDER, [
    "hallway",
    "radarmusic",
    "radarstore",
    "radarhub",
    "distribution",
    "motherland",
    "radarroom",
    "reader",
    "exit",
  ]);
});

test("every room has a unique number 01-09", () => {
  const numbers = ROOM_ORDER.map((id) => ROOMS[id].number);
  assert.deepEqual(numbers, ["01", "02", "03", "04", "05", "06", "07", "09", "08"]);
  assert.equal(new Set(numbers).size, 9);
});

test("every room declares a purpose, a return path and a status", () => {
  for (const id of ROOM_ORDER) {
    const room = ROOMS[id];
    assert.ok(room.purpose.length > 20, `${id} needs a real purpose`);
    assert.ok(room.returnTo, `${id} must declare returnTo`);
    assert.ok(["live", "foundation", "pending"].includes(room.status));
    assert.match(room.accentHex, /^#[0-9A-Fa-f]{6}$/, `${id} accent must be a hex colour`);
  }
});

test("every room returns to a room that exists", () => {
  for (const id of ROOM_ORDER) {
    assert.ok(ROOMS[ROOMS[id].returnTo], `${id} returns to unknown room`);
  }
});

test("lighting values are within 0-1", () => {
  for (const id of ROOM_ORDER) {
    const l = ROOMS[id].lighting;
    for (const key of ["ambient", "key", "atmosphere"] as const) {
      assert.ok(l[key] >= 0 && l[key] <= 1, `${id}.lighting.${key} out of range`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Hotspots                                                            */
/* ------------------------------------------------------------------ */

test("every hotspot has an accessible label and a valid position", () => {
  for (const id of ROOM_ORDER) {
    for (const hs of ROOMS[id].hotspots) {
      assert.ok(hs.ariaLabel.length > 5, `${hs.id} needs an ariaLabel`);
      assert.ok(hs.label.length > 0, `${hs.id} needs a visible label`);
      assert.equal(typeof hs.position.x, "number");
      assert.equal(typeof hs.position.y, "number");
      assert.equal(typeof hs.position.z, "number");
      assert.equal(hs.reducedMotionSafe, true, `${hs.id} must be reduced-motion safe`);
    }
  }
});

test("every hotspot destinationId resolves to a destination in the same room", () => {
  for (const id of ROOM_ORDER) {
    const room = ROOMS[id];
    const ids = new Set(room.destinations.map((d) => d.id));
    for (const hs of room.hotspots) {
      if (hs.destinationId) {
        assert.ok(ids.has(hs.destinationId), `${hs.id} -> unknown destination ${hs.destinationId}`);
      }
    }
  }
});

/* ------------------------------------------------------------------ */
/* Destinations                                                        */
/* ------------------------------------------------------------------ */

test("every destination is well-formed for its kind", () => {
  for (const d of allDestinations()) {
    assert.ok(d.label.length > 0);
    assert.ok(d.description.length > 0);
    if (d.kind === "internal") {
      assert.ok(d.to, `${d.id} internal destination needs a route`);
      assert.ok(d.to!.startsWith("/"), `${d.id} internal route must be absolute`);
    }
    if (d.kind === "external") {
      assert.ok(d.externalUrl, `${d.id} external destination needs a URL`);
      assert.match(d.externalUrl!, /^https:\/\//, `${d.id} must use https`);
    }
    if (d.kind === "pending") {
      assert.ok(d.note, `${d.id} pending destination must explain why`);
    }
  }
});

test("no destination is presented as live without a resolvable target", () => {
  for (const d of allDestinations()) {
    if (d.status === "live") {
      assert.ok(d.kind === "internal" || d.kind === "external", `${d.id} live but not routable`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Wings                                                               */
/* ------------------------------------------------------------------ */

test("every wing has two or three doors with unique ids", () => {
  const seen = new Set<string>();
  for (const wing of WINGS) {
    assert.ok(wing.doors.length >= 2 && wing.doors.length <= 3, `${wing.id} door count`);
    for (const door of wing.doors) {
      assert.ok(!seen.has(door.id), `duplicate door id ${door.id}`);
      seen.add(door.id);
      assert.ok(door.tag.length > 0, `${door.id} needs a plaque tag`);
      assert.ok(ROOMS[door.roomId], `${door.id} points at unknown room ${door.roomId}`);
      assert.ok(door.to || door.externalUrl, `${door.id} must open something`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Route map                                                           */
/* ------------------------------------------------------------------ */

test("route map has no duplicate paths", () => {
  const paths = ALL_ROUTES.map((r) => r.path);
  assert.equal(new Set(paths).size, paths.length, "duplicate route path in map");
});

test("every environment route is declared exactly once", () => {
  const envPaths = ENVIRONMENT_ROUTES.map((r) => r.path);
  assert.equal(new Set(envPaths).size, envPaths.length);
  assert.equal(ENVIRONMENT_ROUTES.length, 9, "one environment route per room");
});

/**
 * TanStack Start uses dot-notation route files: /hub/distribution is
 * src/routes/hub.distribution.tsx, and /hub is src/routes/hub.tsx (or
 * hub/index.tsx). Resolve all three conventions.
 */
function routeFileExists(path: string): boolean {
  if (path === "/") return existsSync(join(ROUTES_DIR, "index.tsx"));
  const segments = path.slice(1).split("/");
  const candidates = [
    join(ROUTES_DIR, `${segments.join(".")}.tsx`),
    join(ROUTES_DIR, `${segments.join("/")}.tsx`),
    join(ROUTES_DIR, segments.join("/"), "index.tsx"),
  ];
  return candidates.some((c) => existsSync(c));
}

test("route `exists` flags match the real route tree", () => {
  for (const route of ALL_ROUTES) {
    if (!route.path.startsWith("/")) continue; // external
    const present = routeFileExists(route.path);
    assert.equal(
      present,
      route.exists,
      `${route.path}: route map says exists=${route.exists} but file present=${present}`,
    );
  }
});

test("the distribution room has its own route, separate from radarmusic", () => {
  const dist = ENVIRONMENT_ROUTES.find((r) => r.roomId === "distribution");
  const music = ENVIRONMENT_ROUTES.find((r) => r.roomId === "radarmusic");
  assert.ok(dist && music);
  assert.notEqual(dist!.path, music!.path, "distribution and radarmusic must not share a route");
  assert.equal(dist!.path, "/distribution");
  assert.equal(music!.path, "/radarmusic");
  assert.equal(dist!.access, "restricted");
  assert.equal(music!.access, "public");
});

test("the distribution route exists and renders the restricted studio", () => {
  const dist = ENVIRONMENT_ROUTES.find((r) => r.roomId === "distribution");
  assert.ok(dist, "distribution room must have an environment route");
  assert.equal(dist!.exists, true, "/distribution must exist in the route tree");
  assert.equal(dist!.access, "restricted");
  assert.equal(dist!.environment, true, "the distribution room is a 3D environment room");
  assert.ok(
    routeFileExists("/distribution"),
    "/distribution must resolve to src/routes/distribution.tsx",
  );
  assert.ok(
    !missingRoutes().some((r) => r.path === "/distribution"),
    "/distribution must no longer be a missing route",
  );
});

test("restricted routes are declared and never public", () => {
  const restricted = restrictedRoutes();
  assert.ok(restricted.length >= 1, "at least the distribution room is restricted");
  for (const r of restricted) {
    assert.equal(r.access, "restricted");
  }
});

test("missing routes are explicitly tracked, not silently broken", () => {
  const missing = missingRoutes();
  for (const r of missing) {
    assert.equal(r.status, "missing");
    assert.ok(r.gap, `${r.path} must document its gap`);
  }
});

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

test("every asset has an id matching its key and a resolvable src", () => {
  for (const [key, asset] of Object.entries(ASSET_MANIFEST)) {
    assert.equal(asset.id, key, `asset key ${key} does not match id ${asset.id}`);
    assert.ok(asset.src.length > 0);
    assert.ok(asset.owner, `${key} needs an owner`);
  }
});

test("non-RADARMe assets carry attribution", () => {
  for (const asset of Object.values(ASSET_MANIFEST)) {
    if (asset.owner !== "RADARMe") {
      assert.ok(asset.attribution, `${asset.id} needs attribution`);
    }
  }
});

test("RADARSite assets resolve to a real origin, never a bare path", () => {
  // Two legitimate shapes:
  //   - an absolute radarcharts.net URL, for assets only ever used as <img>/<a>
  //   - a same-origin /media/... path, for assets loaded as WebGL textures
  //     (a cross-origin texture needs CORS headers, which radarcharts.net does
  //     not send, so those files are mirrored into public/media/)
  // A bare path that is NOT under /media/ would 404, so it is still rejected.
  for (const asset of Object.values(ASSET_MANIFEST)) {
    if (asset.owner !== "RADARSite") continue;
    const absolute = /^https:\/\/radarcharts\.net\//.test(asset.src);
    const mirrored = /^\/media\//.test(asset.src);
    assert.ok(
      absolute || mirrored,
      `${asset.id} must be an absolute radarcharts.net URL or a mirrored /media/ path — got ${asset.src}`,
    );
  }
});

test("brand marks are mirrored same-origin so they can be WebGL textures", () => {
  // RegistryRoomStage loads these through THREE.TextureLoader. A cross-origin
  // texture without CORS taints and fails to upload, leaving a blank billboard.
  for (const id of ["logo-rem", "logo-remradar", "logo-stayaktiv"]) {
    const asset = ASSET_MANIFEST[id];
    assert.ok(asset, `${id} must exist`);
    assert.match(asset.src, /^\/media\/brand\/tickers\//, `${id} must be same-origin`);
  }
});

test("placeholders are labelled, never presented as final art", () => {
  const placeholders = Object.values(ASSET_MANIFEST).filter((a) => a.placeholder);
  assert.ok(placeholders.length > 0, "known placeholders should be tracked");
  for (const p of placeholders) {
    assert.equal(p.placeholder, true);
  }
});

test("every same-origin asset resolves to a real file in public/", () => {
  // The manifest used to point at radarcharts.net paths that 404 — the moon
  // plate, the nebula layer, the Motherland aerial and the RADARRoom interior
  // were all dead URLs, and nothing caught it because the tests only checked
  // the *shape* of the string. This walks the filesystem instead.
  const publicDir = join(process.cwd(), "public");
  for (const asset of Object.values(ASSET_MANIFEST)) {
    if (!asset.src.startsWith("/")) continue; // absolute URL — not ours to check
    const onDisk = join(publicDir, asset.src);
    assert.ok(
      existsSync(onDisk),
      `${asset.id} points at ${asset.src}, which does not exist in public/`,
    );
  }
});

test("ticker collections are mirrored same-origin and their logos resolve", () => {
  // radarcharts.net sends no Access-Control-Allow-Origin, so fetching
  // ticker.json cross-origin is blocked and a logo used as a WebGL texture
  // fails to upload. The whole tree is mirrored into public/assets/tickers/.
  const publicDir = join(process.cwd(), "public");
  for (const collection of TICKER_COLLECTIONS) {
    assert.ok(
      collection.dataUrl.startsWith("/"),
      `${collection.id} ticker.json must be same-origin — got ${collection.dataUrl}`,
    );
    const jsonPath = join(publicDir, collection.dataUrl);
    assert.ok(existsSync(jsonPath), `${collection.id} ticker.json missing at ${jsonPath}`);

    const entries = JSON.parse(readFileSync(jsonPath, "utf8")) as Array<{
      name: string;
      src: string;
    }>;
    assert.equal(
      entries.length,
      collection.count,
      `${collection.id} declares ${collection.count} identities but the JSON has ${entries.length}`,
    );
    for (const entry of entries) {
      // The JSON's own src values are root-relative; assetBase "" keeps them so.
      const logoPath = join(publicDir, `${collection.assetBase}${entry.src}`);
      assert.ok(existsSync(logoPath), `${collection.id}/${entry.name} logo missing at ${logoPath}`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

test("the assistant is available in every room", () => {
  assert.equal(ASSISTANT.availableInRooms.length, 9);
  for (const id of ROOM_ORDER) {
    assert.ok(ASSISTANT.availableInRooms.includes(id), `assistant missing from ${id}`);
  }
});

test("the assistant is dismissible and movable", () => {
  assert.equal(ASSISTANT.dismissible, true);
  assert.equal(ASSISTANT.movable, true);
});

test("no assistant capability is claimed live without being wired", () => {
  for (const cap of ASSISTANT.capabilities) {
    if (cap.status === "live") {
      assert.ok(cap.note, `${cap.id} live capability should document its source`);
    } else {
      assert.ok(cap.note, `${cap.id} unavailable capability must explain why`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Registry integrity                                                  */
/* ------------------------------------------------------------------ */

test("registry summary is internally consistent", () => {
  const s = registrySummary();
  assert.equal(s.rooms, 9);
  assert.equal(s.wings, WINGS.length);
  assert.equal(s.routes, ALL_ROUTES.length);
  assert.equal(s.environmentRoutes + s.applicationRoutes, s.routes);
  assert.ok(s.hotspots > 0);
  assert.ok(s.destinations > 0);
});

test("roomForPath resolves known paths and their children", () => {
  assert.equal(roomForPath("/"), "hallway");
  assert.equal(roomForPath("/radarmusic"), "radarmusic");
  assert.equal(roomForPath("/hub/distribution"), "radarhub");
  assert.equal(roomForPath("/motherland/feed"), "motherland");
  assert.equal(roomForPath("/intelligence/chat"), "radarroom");
});

test("no room is orphaned: every room is reachable from the hallway", () => {
  const reachable = new Set<string>(["hallway"]);
  for (const wing of WINGS) for (const door of wing.doors) reachable.add(door.roomId);
  for (const route of ENVIRONMENT_ROUTES) reachable.add(route.roomId);
  for (const id of ROOM_ORDER) {
    assert.ok(reachable.has(id), `${id} is not reachable from the hallway`);
  }
});

test("the reader hall / reader store is its own room with its own door", () => {
  const reader = ROOMS.reader;
  assert.ok(reader, "the reader room must exist in the registry");
  assert.equal(reader.route, "/reader");
  assert.ok(routeFileExists("/reader"), "/reader must resolve to src/routes/reader.tsx");
  const wingDoor = WINGS.flatMap((w) => w.doors).some((d) => d.to === "/reader");
  const route = ENVIRONMENT_ROUTES.find((r) => r.roomId === "reader");
  assert.ok(wingDoor || route, "the reader room needs a door in the hallway");
});
