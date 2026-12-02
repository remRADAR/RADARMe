/**
 * Room DOM mounting contract
 * ==========================
 *
 * The regression this suite exists to prevent is the one that actually shipped:
 * a room's DOM layer was built, committed as a component, and then never
 * mounted by any route — so the room rendered as a bare 3D stage and the DOM
 * interior was invisible in the app. Nothing failed. `tsc` was happy, the build
 * was happy, and the component sat in the tree looking finished.
 *
 * A component that no route renders is dead code that *looks* like a feature.
 * These tests make that state a build failure:
 *
 *   1. Every room-space component exported from `src/components/rooms` must be
 *      imported *and* rendered by at least one file under `src/routes`.
 *   2. Every `<RoomDomSpace>` mount must name a room that exists in the
 *      registry and a loadout key that exists in the room builder.
 *   3. Every `<RoomDomSpace>` mount must sit beside a 3D stage — the DOM layer
 *      is a room's interior, not a page floating over nothing.
 *   4. Every room in the registry that declares an internal route must have a
 *      route file, and every non-pending internal destination must resolve.
 *      This is the "reader room is orphaned" class of bug, caught at the
 *      registry instead of by a user hitting a 404.
 *
 * The mount checks are a source scan rather than an import: the components are
 * `.tsx` and pull in React and CSS, which cannot be loaded in the Node process
 * the contract runner uses. Reading the route sources is the honest way to ask
 * "does a route render this?" without a DOM.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { ROOMS, ROOM_ORDER } from "./environment/rooms";
import { ALL_ROUTES } from "./environment/routeMap";
import { ROOM_DEFAULT_LOADOUTS } from "@/lib/roomBuilder";

const ROOT = process.cwd();
const ROUTES_DIR = join(ROOT, "src", "routes");
const ROOMS_DIR = join(ROOT, "src", "components", "rooms");

/* ------------------------------------------------------------------ */
/* Source helpers                                                      */
/* ------------------------------------------------------------------ */

function assertDirsExist() {
  for (const dir of [ROUTES_DIR, ROOMS_DIR]) {
    let ok = true;
    try {
      ok = statSync(dir).isDirectory();
    } catch {
      ok = false;
    }
    assert.ok(ok, `expected ${relative(ROOT, dir)} to exist — run the suite from the repo root`);
  }
}

/** Every `.tsx`/`.ts` file under `src/routes`, as absolute paths. */
function routeFiles(): string[] {
  return readdirSync(ROUTES_DIR)
    .filter((entry) => /\.tsx?$/.test(entry))
    .map((entry) => join(ROUTES_DIR, entry));
}

/**
 * The route path a route file serves, using TanStack's file convention:
 * `index` is the parent path, dots are path separators, and a trailing
 * `.index` collapses onto its parent.
 */
function routePathFor(fileName: string): string | null {
  if (fileName === "__root.tsx") return null;
  if (fileName.startsWith("sitemap")) return null;
  let path = fileName.replace(/\.tsx?$/, "");
  if (path === "index") return "/";
  path = "/" + path.split(".").join("/");
  path = path.replace(/\/index$/, "");
  return path;
}

function routePaths(): Set<string> {
  const paths = new Set<string>();
  for (const file of routeFiles()) {
    const path = routePathFor(file.split(sep).pop() as string);
    if (path) paths.add(path);
  }
  return paths;
}

/**
 * Room-space components: exported functions whose name ends in `RoomSpace` or
 * `DomSpace`. That is the naming contract the room layer already follows
 * (`RoomDomSpace`, `ReaderRoomSpace`), so a new room space is picked up
 * automatically and a new one that is never mounted fails the suite.
 */
function roomSpaceComponents(): { name: string; file: string }[] {
  const found: { name: string; file: string }[] = [];
  for (const entry of readdirSync(ROOMS_DIR)) {
    if (!entry.endsWith(".tsx")) continue;
    const file = join(ROOMS_DIR, entry);
    const source = readFileSync(file, "utf8");
    const pattern = /export\s+function\s+(\w*(?:RoomSpace|DomSpace))\s*\(/g;
    for (const match of source.matchAll(pattern)) {
      found.push({ name: match[1], file });
    }
  }
  return found;
}

/** Does any route file import `name` and render `<name`? */
function mountedBy(name: string): string[] {
  const hits: string[] = [];
  for (const file of routeFiles()) {
    const source = readFileSync(file, "utf8");
    const imported = new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`).test(source);
    const rendered = new RegExp(`<${name}[\\s/>]`).test(source);
    if (imported && rendered) hits.push(relative(ROOT, file));
  }
  return hits;
}

/** Every `<RoomDomSpace ... />` mount, with its props read off the source. */
function roomDomSpaceMounts(): { file: string; roomId?: string; roomKey?: string }[] {
  const mounts: { file: string; roomId?: string; roomKey?: string }[] = [];
  for (const file of routeFiles()) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/<RoomDomSpace\b([^>]*)>/g)) {
      const props = match[1];
      mounts.push({
        file: relative(ROOT, file),
        roomId: props.match(/roomId="([^"]+)"/)?.[1],
        roomKey: props.match(/roomKey="([^"]+)"/)?.[1],
      });
    }
  }
  return mounts;
}

/* ------------------------------------------------------------------ */
/* 1. Every room-space component is mounted by a route                 */
/* ------------------------------------------------------------------ */

test("the room-space convention still finds the components it is meant to guard", () => {
  assertDirsExist();
  const components = roomSpaceComponents();
  assert.ok(
    components.length > 0,
    "no room-space components found — the naming convention changed and this suite is now blind",
  );
  const names = components.map((c) => c.name);
  assert.ok(names.includes("RoomDomSpace"), `expected RoomDomSpace, found ${names.join(", ")}`);
  assert.ok(
    names.includes("ReaderRoomSpace"),
    `expected ReaderRoomSpace, found ${names.join(", ")}`,
  );
});

test("every room-space component is imported and rendered by at least one route", () => {
  assertDirsExist();
  const orphans: string[] = [];
  for (const component of roomSpaceComponents()) {
    if (mountedBy(component.name).length === 0) {
      orphans.push(`${component.name} (${relative(ROOT, component.file)})`);
    }
  }
  assert.deepEqual(
    orphans,
    [],
    "room-space components that no route renders — a room's DOM layer that is never mounted is " +
      "invisible in the app even though it compiles:\n  " +
      orphans.join("\n  "),
  );
});

/* ------------------------------------------------------------------ */
/* 2. Every mount names a real room and a real loadout key             */
/* ------------------------------------------------------------------ */

test("every RoomDomSpace mount names a room that exists in the registry", () => {
  assertDirsExist();
  const mounts = roomDomSpaceMounts();
  assert.ok(mounts.length > 0, "no <RoomDomSpace> mounts found — the room layer is not wired in");

  for (const mount of mounts) {
    assert.ok(mount.roomId, `${mount.file}: <RoomDomSpace> is missing a roomId`);
    assert.ok(
      (ROOM_ORDER as string[]).includes(mount.roomId as string),
      `${mount.file}: roomId "${mount.roomId}" is not a registry room (${ROOM_ORDER.join(", ")})`,
    );
  }
});

test("every RoomDomSpace mount names a loadout key the room builder knows", () => {
  assertDirsExist();
  const validKeys = Object.keys(ROOM_DEFAULT_LOADOUTS);
  for (const mount of roomDomSpaceMounts()) {
    assert.ok(mount.roomKey, `${mount.file}: <RoomDomSpace> is missing a roomKey`);
    assert.ok(
      validKeys.includes(mount.roomKey as string),
      `${mount.file}: roomKey "${mount.roomKey}" has no default loadout (${validKeys.join(", ")})`,
    );
  }
});

/**
 * Rooms that are *supposed* to carry a DOM interior.
 *
 * This is the list the suite holds the app to. It is deliberately explicit
 * rather than derived: the point of the contract is that a room which has a
 * DOM layer must keep it mounted, and a room added to this list without a
 * mount fails. Adding a room here is the one-line statement "this room has an
 * interior", and the tests below then enforce it.
 *
 * `radarmusic` is absent on purpose — its universe stage paints its own
 * navigation and has no DOM sheet.
 */
const ROOMS_WITH_DOM_INTERIOR = ["radarstore", "radarroom"] as const;

test("every room declared to have a DOM interior is actually mounted by a route", () => {
  assertDirsExist();
  const mountedRoomIds = new Set(roomDomSpaceMounts().map((m) => m.roomId));
  const unmounted = ROOMS_WITH_DOM_INTERIOR.filter((id) => !mountedRoomIds.has(id));

  assert.deepEqual(
    unmounted,
    [],
    "rooms declared to have a DOM interior but with no <RoomDomSpace> mount — the room renders " +
      "as a bare 3D stage and its content is unreachable:\n  " +
      unmounted.join("\n  "),
  );
});

test("every RoomDomSpace mount is paired with a 3D stage in the same route", () => {
  assertDirsExist();
  for (const mount of roomDomSpaceMounts()) {
    const source = readFileSync(join(ROOT, mount.file), "utf8");
    const rendersStage = /<[A-Z]\w*Stage\b/.test(source);
    assert.ok(
      rendersStage,
      `${mount.file}: <RoomDomSpace> is mounted without a 3D stage — the DOM layer is a room's ` +
        "interior and must sit over the room's body",
    );
  }
});

/* ------------------------------------------------------------------ */
/* 4. Registry routes and destinations resolve to real route files     */
/* ------------------------------------------------------------------ */

test("every room that declares an internal route has a route file", () => {
  assertDirsExist();
  const paths = routePaths();
  for (const id of ROOM_ORDER) {
    const route = ROOMS[id].route;
    if (!route || !route.startsWith("/")) continue;
    assert.ok(
      paths.has(route),
      `room "${id}" declares route "${route}" but no file under src/routes serves it`,
    );
  }
});

test("every non-pending internal destination resolves to a route file", () => {
  assertDirsExist();
  const paths = routePaths();
  const broken: string[] = [];

  for (const id of ROOM_ORDER) {
    for (const dest of ROOMS[id].destinations) {
      if (dest.kind !== "internal") continue;
      if (dest.status === "pending") continue;
      const to = dest.to;
      if (!to) {
        broken.push(`${id}/${dest.id}: internal destination has no "to"`);
        continue;
      }
      if (!paths.has(to)) {
        broken.push(`${id}/${dest.id}: "${dest.label}" -> ${to} (no route file)`);
      }
    }
  }

  assert.deepEqual(
    broken,
    [],
    "internal destinations that would render as a live link to a route that does not exist:\n  " +
      broken.join("\n  "),
  );
});

test("every route-map entry marked as existing has a route file", () => {
  assertDirsExist();
  const paths = routePaths();
  const missing: string[] = [];

  for (const entry of ALL_ROUTES) {
    if (!entry.exists) continue;
    if (!entry.path.startsWith("/")) continue; // external destination
    if (!paths.has(entry.path)) {
      missing.push(`${entry.path} (${entry.label})`);
    }
  }

  assert.deepEqual(
    missing,
    [],
    "route-map entries declared as existing but with no route file:\n  " + missing.join("\n  "),
  );
});
