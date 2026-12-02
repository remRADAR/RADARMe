/**
 * RADARMe — Room Shell contract tests
 * ==================================
 *
 * The Room Shell exists so that a room is *data*, not a hand-written page. These
 * tests are the machine-checkable half of that promise: they fail if a room
 * route drifts back into a bespoke page, or if a heavy stage is imported
 * statically and undoes the entry-chunk budget.
 *
 * Run: node scripts/run-contract-tests.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const ROUTES_DIR = join(ROOT, "src", "routes");

/** The room routes that must render through the shell. */
const SHELL_ROUTES: Array<{ file: string; roomId: string; via?: string }> = [
  { file: "market.tsx", roomId: "radarstore" },
  { file: "media.tsx", roomId: "radarroom" },
  // The reader route renders ReaderRoomSpace, which is the shell plus the
  // room's shelves — the room id is declared there, not in the route file.
  { file: "reader.tsx", roomId: "reader", via: "ReaderRoomSpace" },
  { file: "hub.index.tsx", roomId: "radarhub" },
];

function read(file: string): string {
  return readFileSync(join(ROUTES_DIR, file), "utf8");
}

test("every room route renders through the Room Shell", () => {
  for (const { file, roomId, via } of SHELL_ROUTES) {
    assert.ok(existsSync(join(ROUTES_DIR, file)), `${file} must exist`);
    const src = read(file);
    if (via) {
      assert.ok(src.includes(via), `${file} must render ${via}`);
      const host = readFileSync(
        join(ROOT, "src", "components", "rooms", "RoomDomSpace.tsx"),
        "utf8",
      );
      assert.match(host, /RoomPage/, `${via} must render RoomPage`);
      assert.ok(
        host.includes(`roomId="${roomId}"`),
        `${via} must declare roomId="${roomId}" so the shell reads the registry`,
      );
      continue;
    }
    assert.match(src, /RoomPage/, `${file} must render RoomPage`);
    assert.ok(
      src.includes(`roomId="${roomId}"`),
      `${file} must declare roomId="${roomId}" so the shell reads the registry`,
    );
  }
});

test("no room route statically imports a 3D stage or the element dock", () => {
  /*
   * The entry chunk was cut from 1.1 MB to 464 KB by lazy-loading three.js.
   * A static `import { RegistryRoomStage }` in a route puts it straight back.
   * The shell lazy-loads both, so a route must never import them eagerly.
   */
  const heavy = [
    "RegistryRoomStage",
    "RadarRoomGLStage",
    "RadarMusicUniverseStage",
    "RoomCustomizerDock",
  ];
  for (const { file } of SHELL_ROUTES) {
    const src = read(file);
    for (const name of heavy) {
      const staticImport = new RegExp(`^import\\s*\\{[^}]*\\b${name}\\b`, "m");
      assert.ok(
        !staticImport.test(src),
        `${file} statically imports ${name} — it must be lazy so three.js stays out of the entry chunk`,
      );
    }
  }
});

test("the shell derives actions from the registry, never from hardcoded copy", () => {
  const src = readFileSync(join(ROOT, "src", "components", "rooms", "RoomPage.tsx"), "utf8");
  assert.match(src, /room\.destinations/, "RoomActionBar must read room.destinations");
  assert.match(src, /dest\.status/, "action state must come from the destination's status");
  assert.match(src, /dest\.requiresAuth/, "auth gating must come from the destination");
  // A pending destination must be a disabled button, never a link.
  assert.match(src, /state === "pending"/, "pending destinations need their own branch");
  assert.match(src, /disabled/, "pending destinations must render disabled");
});

test("the shell keeps the bottom HUD band clear", () => {
  const css = readFileSync(join(ROOT, "src", "styles", "room-page.css"), "utf8");
  assert.match(css, /--room-hud-band/, "the sheet must reserve the bottom HUD band");
  assert.match(
    css,
    /inset:\s*0 0 var\(--room-hud-band\) 0/,
    "the scroll viewport must end above the HUD band",
  );
});

test("the element dock handles an unknown element id instead of rendering nothing", () => {
  const src = readFileSync(
    join(ROOT, "src", "components", "rooms", "RoomCustomizerDock.tsx"),
    "utf8",
  );
  assert.match(src, /default:\s*\{/, "RoomElementRenderer needs a default branch");
});
