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
const SHELL_ROUTES: Array<{ file: string; roomId: string; via?: string; variant?: string }> = [
  { file: "market.tsx", roomId: "radarstore" },
  { file: "media.tsx", roomId: "radarroom" },
  // The reader route renders ReaderRoomSpace, which is the shell plus the
  // room's shelves — the room id is declared there, not in the route file.
  { file: "reader.tsx", roomId: "reader", via: "ReaderRoomSpace" },
  { file: "hub.index.tsx", roomId: "radarhub" },
  // Rooms whose own body IS the room. The shell wraps them in its `bare`
  // variant: it owns the stage slot and the lazy boundary, and adds no sheet
  // over a design that forbids one.
  { file: "radarmusic.tsx", roomId: "radarmusic", variant: "bare" },
  { file: "motherland.index.tsx", roomId: "motherland", variant: "bare" },
  { file: "distribution.tsx", roomId: "distribution" },
];

function read(file: string): string {
  return readFileSync(join(ROUTES_DIR, file), "utf8");
}

test("every room route renders through the Room Shell", () => {
  for (const { file, roomId, via, variant } of SHELL_ROUTES) {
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
    if (variant) {
      assert.ok(
        src.includes(`variant="${variant}"`),
        `${file} must use the shell's ${variant} variant — its own body is the room`,
      );
    }
  }
});

test("a bare room's stage stays in the accessibility tree", () => {
  /*
   * A `bare` room's stage is not scenery: it carries the room's real controls
   * (the universe's star links, MotherLand's ways in). Marking it aria-hidden
   * would hide the entire room from assistive technology.
   */
  const src = readFileSync(join(ROOT, "src", "components", "rooms", "RoomPage.tsx"), "utf8");
  assert.match(
    src,
    /decorative=\{variant !== "bare"\}/,
    "the stage slot must only be decorative when a sheet covers it",
  );
  assert.match(
    src,
    /aria-hidden=\{decorative \|\| undefined\}/,
    "a bare stage must not be aria-hidden",
  );
});

test("a dark room's loading skeleton does not follow the app theme", () => {
  /*
   * The skeleton is what the user stares at while the lazy stage chunk loads.
   * The RADARMusic universe and the MotherLand lakeside are dark scenes in
   * BOTH themes, so a theme-following skeleton flashed a full-screen WHITE
   * panel in light mode and then snapped to a black sky.
   *
   * Every `bare` room must therefore pin its skeleton tone to `dark`.
   */
  for (const { file, variant } of SHELL_ROUTES) {
    if (variant !== "bare") continue;
    const src = read(file);
    assert.ok(
      src.includes('stageTone="dark"'),
      `${file} is a dark scene in both themes and must set stageTone="dark"`,
    );
  }

  const shell = readFileSync(join(ROOT, "src", "components", "rooms", "RoomPage.tsx"), "utf8");
  assert.match(
    shell,
    /data-tone=\{tone\}/,
    "the skeleton must carry the room's tone so CSS can pin it",
  );

  const css = readFileSync(join(ROOT, "src", "styles", "room-page.css"), "utf8");
  assert.match(
    css,
    /\.room-page__stage-skeleton\[data-tone="dark"\]/,
    "the dark skeleton rule must exist",
  );
});

test("the universe's stars take their targets and status from the registry", () => {
  /*
   * The universe renders its own furniture, so it must apply the same
   * truthfulness rule as the action bar rather than a second hardcoded list.
   */
  const src = readFileSync(
    join(ROOT, "src", "components", "rooms", "RadarMusicUniverseStage.tsx"),
    "utf8",
  );
  assert.match(src, /actionState/, "the stars must use the shell's actionState rule");
  assert.match(
    src,
    /radarmusicRoom\.destinations/,
    "the stars must resolve their destination from the registry",
  );
  assert.match(src, /data-star-state/, "each star must expose its resolved state");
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
  // A pending destination must be a disabled button, never a link.
  assert.match(src, /state === "pending"/, "pending destinations need their own branch");
  assert.match(src, /disabled/, "pending destinations must render disabled");
});

test("the presentation rule is one implementation, shared by every renderer", () => {
  /*
   * The rule used to live inside RoomPage. It now lives in `lib/roomActions`
   * because the RADARMusic universe renders its own destinations (the stars)
   * and must apply the identical rule. Two copies would drift.
   */
  const rule = readFileSync(join(ROOT, "src", "lib", "roomActions.ts"), "utf8");
  assert.match(rule, /dest\.status/, "action state must come from the destination's status");
  assert.match(rule, /dest\.requiresAuth/, "auth gating must come from the destination");
  assert.match(rule, /dest\.kind === "pending"/, "a pending kind is never actionable");

  const shell = readFileSync(join(ROOT, "src", "components", "rooms", "RoomPage.tsx"), "utf8");
  assert.match(shell, /from "@\/lib\/roomActions"/, "the shell must import the shared rule");

  const universe = readFileSync(
    join(ROOT, "src", "components", "rooms", "RadarMusicUniverseStage.tsx"),
    "utf8",
  );
  assert.match(universe, /from "@\/lib\/roomActions"/, "the universe must import the shared rule");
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
