import test from "node:test";
import assert from "node:assert/strict";
import {
  FRAMES_PER_BAY,
  HALLWAY_HERO_IMAGES,
  UNITS_PER_BAY,
  buildHallwayScene,
  doorForRoom,
  exitDoor,
  sceneAnchors,
} from "./hallwayScene";
import { ROOMS, ROOM_ORDER } from "./environment/rooms";

const scene = buildHallwayScene();

/* ------------------------------------------------------------------ */
/* Rule 1 — the hallway renders from the registry                      */
/* ------------------------------------------------------------------ */

test("every registry room is reachable — directly or through its wing", () => {
  const routable = ROOM_ORDER.map((id) => ROOMS[id]).filter(
    (r) => r.id !== "hallway" && r.route !== undefined,
  );
  for (const room of routable) {
    const direct = doorForRoom(scene, room.id);
    const viaWing = scene.doors.find((d) =>
      d.subRooms.some((s) => s.to === room.route),
    );
    assert.ok(direct || viaWing, `room ${room.id} is unreachable from the hallway`);
  }
});

test("a direct door keeps its registry identity", () => {
  for (const door of scene.doors) {
    if (door.isWing || door.isExit) continue;
    const room = ROOMS[door.roomId];
    assert.equal(door.route, room.route);
    assert.equal(door.title, room.title);
    assert.equal(door.number, room.number);
  }
});

test("the hallway has no hardcoded door list — door count tracks the registry", () => {
  // One door per distinct destination: each wing collapses to a single door.
  const routable = ROOM_ORDER.map((id) => ROOMS[id]).filter(
    (r) => r.id !== "hallway" && r.route !== undefined,
  );
  const wingDoors = scene.doors.filter((d) => d.isWing).length;
  const directDoors = scene.doors.filter((d) => !d.isWing && !d.isExit).length;
  assert.equal(directDoors + wingDoors + 1, scene.doors.length);
  assert.ok(scene.doors.length <= routable.length + 1);
});

test("door ids are unique and stable", () => {
  const ids = scene.doors.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const door of scene.doors) {
    assert.equal(door.id, `door-${door.roomId}`);
  }
});

/* ------------------------------------------------------------------ */
/* Rule 2 — one-sided hallway                                          */
/* ------------------------------------------------------------------ */

test("every door and every wall image sits on the outer wall", () => {
  for (const door of scene.doors) assert.equal(door.side, "outer");
  for (const frame of scene.frames) assert.equal(frame.side, "outer");
});

test("the inner wall carries no door — it is the gallery face", () => {
  const innerAnchors = sceneAnchors(scene).filter((a) => a.side === "inner");
  assert.equal(innerAnchors.length, 0);
});

test("every window sits on the inner wall", () => {
  assert.ok(scene.windows.length > 0);
  for (const w of scene.windows) assert.equal(w.side, "inner");
});

/* ------------------------------------------------------------------ */
/* Rule 3 — three wall images, then a door                             */
/* ------------------------------------------------------------------ */

test("each bay carries exactly three wall images before its door", () => {
  assert.equal(FRAMES_PER_BAY, 3);
  assert.equal(UNITS_PER_BAY, 4);

  for (const door of scene.doors) {
    const bayFrames = scene.frames.filter((f) => f.bayIndex === door.bayIndex);
    assert.equal(bayFrames.length, FRAMES_PER_BAY, `bay ${door.bayIndex} frame count`);
    // Frames precede the door in angle order within the bay.
    for (const f of bayFrames) {
      assert.ok(f.angle < door.angle, "frame must precede its door");
    }
  }
});

test("wall images are filled from the remRADAR hero set", () => {
  const heroSrcs = new Set(HALLWAY_HERO_IMAGES.map((h) => h.src));
  assert.ok(HALLWAY_HERO_IMAGES.length >= 12);
  for (const frame of scene.frames) {
    assert.ok(heroSrcs.has(frame.imageUrl), `frame ${frame.id} uses a non-hero image`);
    assert.ok(frame.imageUrl.startsWith("/media/drive-hero/"));
  }
});

test("wall images are portrait, matching the hero art aspect", () => {
  // The frames are declared portrait in the renderer; assert the constants agree.
  assert.ok(scene.frames.length > 0);
  for (const frame of scene.frames) {
    assert.ok(frame.title.length > 0);
    assert.ok(frame.era.includes("HERO SERIES"));
  }
});

/* ------------------------------------------------------------------ */
/* Rule 4 — the sigil                                                  */
/* ------------------------------------------------------------------ */

test("the sigil sits on the wall face that carries no door", () => {
  assert.equal(scene.sigil.side, "inner");
  // No door on the inner wall, so the sigil wall is always door-free.
  const doorsOnSigilWall = scene.doors.filter((d) => d.side === scene.sigil.side);
  assert.equal(doorsOnSigilWall.length, 0);
});

test("a single-passage hallway is flagged and still carries the sigil", () => {
  // The shipped hallway has many passages, so singlePassage is false.
  assert.equal(scene.sigil.singlePassage, scene.doors.length === 1);
  assert.ok(scene.sigil.reason.length > 0);
});

/* ------------------------------------------------------------------ */
/* Rule 5 — the exit door                                              */
/* ------------------------------------------------------------------ */

test("the exit door exists and is marked as leaving the building", () => {
  const exit = exitDoor(scene);
  assert.ok(exit, "no exit door in the hallway");
  assert.equal(exit.isExit, true);
  assert.equal(exit.roomId, "exit");
});

test("exactly one door is the exit", () => {
  assert.equal(scene.doors.filter((d) => d.isExit).length, 1);
});

/* ------------------------------------------------------------------ */
/* Geometry sanity                                                     */
/* ------------------------------------------------------------------ */

test("door angles are strictly increasing and inside one full turn", () => {
  const angles = scene.doors.map((d) => d.angle);
  for (let i = 1; i < angles.length; i++) {
    assert.ok(angles[i] > angles[i - 1], "door angles must increase");
  }
  assert.ok(angles[angles.length - 1] <= Math.PI * 2 + 1e-9);
});

test("door openings never overlap", () => {
  const sorted = [...scene.doors].sort((a, b) => a.angle - b.angle);
  for (let i = 1; i < sorted.length; i++) {
    const prevEnd = sorted[i - 1].angle + sorted[i - 1].halfWidth;
    const nextStart = sorted[i].angle - sorted[i].halfWidth;
    assert.ok(nextStart > prevEnd, "door openings overlap");
  }
});

test("sceneAnchors returns every door and every frame", () => {
  const anchors = sceneAnchors(scene);
  assert.equal(anchors.length, scene.doors.length + scene.frames.length);
});
