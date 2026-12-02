/**
 * Exhaustive routing contract
 * ===========================
 *
 * RADARMe is an application that behaves like a game: the visitor enters once
 * and moves around a building. In a game you cannot walk into a corridor that
 * has no geometry — the world is closed. The routing has to be the same. No
 * URL may resolve to no file, and no declared door may point at a corridor
 * that was never built.
 *
 * The regression this suite exists to prevent is the one that shipped: a room
 * was declared in the registry, given a door, and the route file behind it was
 * never created — so the door opened onto nothing. `tsc` was happy and the
 * build was happy, because a missing route file is not a type error.
 *
 * What is enforced here:
 *
 *   1. Every declared in-app route has a route file. (No door to nowhere.)
 *   2. Every route file is declared in the route map. (No orphan corridors.)
 *   3. A catch-all route file exists, so the router always has something to
 *      render. This is the structural guarantee that no URL resolves to no
 *      file at all.
 *   4. `resolvePath` is total: for any input — declared, aliased, malformed,
 *      deeply nested, empty — it returns a resolution carrying a real route.
 *   5. Every alias points at a declared route, and never at another alias.
 *   6. Every room's declared `route` is a real route file, and every internal
 *      destination resolves to one.
 *   7. The nearest-room fallback actually finds the intended door for a typo.
 *
 * The route-file checks read the source tree rather than importing it: the
 * route modules are `.tsx` with React and CSS imports and cannot load in the
 * Node process the contract runner uses. Reading the tree is the honest way to
 * ask "does this file exist?" without a DOM.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { ROOMS, ROOM_ORDER } from "./environment/rooms";
import { ALL_ROUTES } from "./environment/routeMap";
import {
  INTERNAL_ROUTES,
  ROUTE_ALIASES,
  ROUTE_PATHS,
  isDeclaredPath,
  nearestRoute,
  normalizePath,
  resolvePath,
} from "./environment/routeResolution";

const ROOT = process.cwd();
const ROUTES_DIR = join(ROOT, "src", "routes");

/* ------------------------------------------------------------------ */
/* Route tree helpers                                                  */
/* ------------------------------------------------------------------ */

function assertRoutesDir() {
  let ok = true;
  try {
    ok = statSync(ROUTES_DIR).isDirectory();
  } catch {
    ok = false;
  }
  assert.ok(
    ok,
    `expected ${relative(ROOT, ROUTES_DIR)} to exist — run the suite from the repo root`,
  );
}

/** Every route file name in `src/routes`. */
function routeFileNames(): string[] {
  return readdirSync(ROUTES_DIR).filter((entry) => /\.tsx?$/.test(entry));
}

/**
 * The URL a route file serves, using TanStack's file convention: `index` is
 * the parent path, dots are separators, a trailing `.index` collapses onto its
 * parent, and `$` is a splat.
 */
function routePathFor(fileName: string): string | null {
  if (fileName === "__root.tsx") return null;
  if (fileName.startsWith("sitemap")) return "/sitemap.xml";
  let path = fileName.replace(/\.tsx?$/, "");
  if (path === "index") return "/";
  if (path === "$") return "/*";
  path = "/" + path.split(".").join("/");
  path = path.replace(/\/index$/, "");
  return path;
}

/** Every concrete URL the route tree serves (splat excluded). */
function servedPaths(): string[] {
  return routeFileNames()
    .map(routePathFor)
    .filter((p): p is string => p !== null && p !== "/*");
}

/** Does a route file exist for this exact path? */
function hasRouteFile(path: string): boolean {
  return servedPaths().includes(normalizePath(path));
}

/**
 * A layout-only route is a structural shell: it renders `<Outlet />` and
 * nothing else, so it is a parent for its children rather than a destination
 * in its own right. `/auth` and `/network` are these. They are not corridors
 * nobody declared — they are the walls the corridors are built into.
 */
function isLayoutOnly(fileName: string): boolean {
  let source: string;
  try {
    source = readFileSync(join(ROUTES_DIR, fileName), "utf8");
  } catch {
    return false;
  }
  const rendersOnlyOutlet = /component:\s*\(\)\s*=>\s*<Outlet\s*\/>/.test(source);
  const hasHead = /\bhead:\s*\(/.test(source);
  return rendersOnlyOutlet && !hasHead;
}

/** Route files that are real destinations (not layout shells, not sitemap). */
function destinationFiles(): string[] {
  return routeFileNames().filter((name) => {
    if (name === "__root.tsx") return false;
    if (name.startsWith("sitemap")) return false;
    if (isLayoutOnly(name)) return false;
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* 1 & 2. Declared routes <-> route files, both directions             */
/* ------------------------------------------------------------------ */

test("every declared in-app route has a route file", () => {
  assertRoutesDir();
  const served = new Set(servedPaths());
  const missing = INTERNAL_ROUTES.filter((r) => !served.has(normalizePath(r.path))).map(
    (r) => `${r.path} (${r.label})`,
  );
  assert.deepEqual(
    missing,
    [],
    "declared routes with no route file — a door that opens onto nothing:\n  " +
      missing.join("\n  "),
  );
});

test("every route file is declared in the route map", () => {
  assertRoutesDir();
  const declared = new Set(ROUTE_PATHS.map(normalizePath));
  const undeclared = [...new Set(destinationFiles().map(routePathFor))]
    .filter((p): p is string => p !== null && p !== "/*")
    .filter((p) => !declared.has(normalizePath(p)))
    .sort();
  assert.deepEqual(
    undeclared,
    [],
    "route files with no route-map entry — corridors nobody declared:\n  " +
      undeclared.join("\n  "),
  );
});

/* ------------------------------------------------------------------ */
/* 3. The catch-all — the structural guarantee                         */
/* ------------------------------------------------------------------ */

test("a catch-all route file exists so no URL resolves to no file", () => {
  assertRoutesDir();
  const names = routeFileNames();
  const splat = names.filter((n) => /^\$\.tsx?$/.test(n));
  assert.equal(
    splat.length,
    1,
    "expected exactly one catch-all route file (src/routes/$.tsx); found: " + JSON.stringify(splat),
  );
});

test("the catch-all route is registered in the generated route tree", () => {
  const treePath = join(ROOT, "src", "routeTree.gen.ts");
  let tree: string | null = null;
  try {
    tree = readFileSync(treePath, "utf8");
  } catch {
    tree = null;
  }
  assert.ok(tree, "src/routeTree.gen.ts must exist — run `npm run build` to regenerate it");
  assert.match(
    tree,
    /routes\/\$['"]/,
    "routeTree.gen.ts does not import the catch-all route — regenerate it with `npm run build`",
  );
});

/* ------------------------------------------------------------------ */
/* 4. resolvePath is total                                             */
/* ------------------------------------------------------------------ */

test("resolvePath returns a real route for every declared path", () => {
  for (const path of ROUTE_PATHS) {
    const r = resolvePath(path);
    assert.equal(r.kind, "exact", `${path} should resolve exactly, got ${r.kind}`);
    assert.ok(r.entry, `${path} resolved without an entry`);
    assert.equal(r.path, normalizePath(path));
  }
});

test("resolvePath never returns a resolution without a real suggestion", () => {
  const inputs = [
    "/",
    "/hub",
    "/hub/wallet",
    "/hub/walet", // typo
    "/network/tv",
    "/network/tv/extra/deep", // too deep
    "/does-not-exist",
    "/a/b/c/d/e/f/g",
    "",
    "   ",
    "hub", // no leading slash
    "//hub//wallet//", // duplicate + trailing slashes
    "/hub?tab=2#top", // query + hash
    "/%20",
    "/🚪",
    "/" + "x".repeat(500),
  ];
  for (const input of inputs) {
    const r = resolvePath(input);
    assert.ok(r.suggestion, `no suggestion for ${JSON.stringify(input)}`);
    assert.ok(
      isDeclaredPath(r.suggestion.path),
      `suggestion ${r.suggestion.path} for ${JSON.stringify(input)} is not a declared route`,
    );
    assert.ok(
      ["exact", "alias", "unknown"].includes(r.kind),
      `unexpected kind ${r.kind} for ${JSON.stringify(input)}`,
    );
  }
});

test("an unknown path is a rendered room, not a missing file", () => {
  const r = resolvePath("/this/corridor/does/not/exist");
  assert.equal(r.kind, "unknown");
  assert.equal(r.path, null);
  assert.ok(r.suggestion, "an unknown path must still suggest a real room");
  assert.ok(isDeclaredPath(r.suggestion.path));
});

/* ------------------------------------------------------------------ */
/* 5. Aliases point at real doors, never at other aliases              */
/* ------------------------------------------------------------------ */

test("every alias points at a declared route", () => {
  const broken: string[] = [];
  for (const [from, alias] of Object.entries(ROUTE_ALIASES)) {
    if (!isDeclaredPath(alias.to)) broken.push(`${from} -> ${alias.to} (not declared)`);
  }
  assert.deepEqual(broken, [], "aliases pointing at nothing:\n  " + broken.join("\n  "));
});

test("no alias points at another alias", () => {
  const chained = Object.entries(ROUTE_ALIASES)
    .filter(([, alias]) => ROUTE_ALIASES[normalizePath(alias.to)])
    .map(([from, alias]) => `${from} -> ${alias.to} (itself an alias)`);
  assert.deepEqual(chained, [], "alias chains — resolve in one hop:\n  " + chained.join("\n  "));
});

test("every alias resolves to its target", () => {
  for (const [from, alias] of Object.entries(ROUTE_ALIASES)) {
    const r = resolvePath(from);
    assert.equal(r.kind, "alias", `${from} should be an alias, got ${r.kind}`);
    assert.equal(r.path, normalizePath(alias.to), `${from} should resolve to ${alias.to}`);
  }
});

/* ------------------------------------------------------------------ */
/* 6. Rooms and destinations resolve                                   */
/* ------------------------------------------------------------------ */

test("every room's declared route is a real route file", () => {
  assertRoutesDir();
  const broken: string[] = [];
  for (const id of ROOM_ORDER) {
    const room = ROOMS[id];
    if (!room.route) continue;
    if (!hasRouteFile(room.route)) broken.push(`${id}: route ${room.route} has no file`);
  }
  assert.deepEqual(broken, [], "rooms whose own door has no file:\n  " + broken.join("\n  "));
});

test("every internal destination resolves to a real route file", () => {
  assertRoutesDir();
  const broken: string[] = [];
  for (const id of ROOM_ORDER) {
    for (const dest of ROOMS[id].destinations) {
      if (dest.kind !== "internal") continue;
      if (dest.status === "pending") continue;
      if (!dest.to) {
        broken.push(`${id}/${dest.id}: "${dest.label}" is internal but declares no target`);
        continue;
      }
      if (!hasRouteFile(dest.to)) broken.push(`${id}/${dest.id}: "${dest.label}" -> ${dest.to}`);
    }
  }
  assert.deepEqual(broken, [], "destinations with no route file:\n  " + broken.join("\n  "));
});

test("every route-map entry marked as existing has a route file", () => {
  assertRoutesDir();
  const missing = ALL_ROUTES.filter((r) => r.exists && r.path.startsWith("/"))
    .filter((r) => !hasRouteFile(r.path))
    .map((r) => `${r.path} (${r.label})`);
  assert.deepEqual(
    missing,
    [],
    "route-map entries marked existing but with no file:\n  " + missing.join("\n  "),
  );
});

/* ------------------------------------------------------------------ */
/* 7. The nearest-room fallback finds the intended door                */
/* ------------------------------------------------------------------ */

test("a typo lands on the door the visitor meant", () => {
  assert.equal(nearestRoute("/hub/walet").path, "/hub/wallet");
  assert.equal(nearestRoute("/network/t").path, "/network/tv");
  assert.equal(nearestRoute("/motherland/event").path, "/motherland/events");
  assert.equal(nearestRoute("/intelligence/chat/extra").path, "/intelligence/chat");
});

test("the nearest-room fallback is total and always real", () => {
  for (const input of ["/", "/zzz", "/a/b/c", "", "/🚪"]) {
    const nearest = nearestRoute(input);
    assert.ok(nearest, `no nearest route for ${JSON.stringify(input)}`);
    assert.ok(isDeclaredPath(nearest.path), `nearest ${nearest.path} is not declared`);
  }
});

/* ------------------------------------------------------------------ */
/* 8. Normalisation                                                    */
/* ------------------------------------------------------------------ */

test("normalizePath reduces every spelling to one canonical form", () => {
  assert.equal(normalizePath("/hub/"), "/hub");
  assert.equal(normalizePath("hub"), "/hub");
  assert.equal(normalizePath("//hub//wallet//"), "/hub/wallet");
  assert.equal(normalizePath("/hub?tab=2#top"), "/hub");
  assert.equal(normalizePath(""), "/");
  assert.equal(normalizePath("/"), "/");
});
