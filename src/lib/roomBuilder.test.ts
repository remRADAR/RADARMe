import test from "node:test";
import assert from "node:assert/strict";
import {
  ROOM_DEFAULT_LOADOUTS,
  ROOM_ELEMENT_CATALOG,
  getPresetLoadout,
  moveRoomElement,
  toggleRoomElement,
} from "./roomBuilder";

test("every room default loadout references valid catalog element ids", () => {
  const valid = new Set(ROOM_ELEMENT_CATALOG.map((e) => e.id));
  for (const [room, items] of Object.entries(ROOM_DEFAULT_LOADOUTS)) {
    assert.ok(items.length >= 1, `${room} must have default elements`);
    for (const id of items) {
      assert.ok(valid.has(id), `invalid id ${id} in ${room}`);
    }
  }
});

test("toggleRoomElement adds and removes elements cleanly", () => {
  const start = getPresetLoadout("radarmusic", "minimal");
  const added = toggleRoomElement(start, "magazine");
  assert.deepEqual(added, [...start, "magazine"]);
  const removed = toggleRoomElement(added, "magazine");
  assert.deepEqual(removed, start);
});

test("moveRoomElement shifts element order within bounds", () => {
  const list = moveRoomElement(["signal-stage", "playlists", "spotlight"], "spotlight", -1);
  assert.deepEqual(list, ["signal-stage", "spotlight", "playlists"]);
  const unchanged = moveRoomElement(list, "signal-stage", -1);
  assert.deepEqual(unchanged, list);
});
