import test from "node:test";
import assert from "node:assert/strict";
import { BoundedCache, warmRoomResources } from "./appCache";

test("BoundedCache evicts the least-recently-used entry when full", () => {
  const cache = new BoundedCache<string, number>(2);
  cache.set("a", 1);
  cache.set("b", 2);
  // Touch 'a' so 'b' becomes LRU
  assert.equal(cache.get("a"), 1);
  cache.set("c", 3);

  assert.equal(cache.size, 2);
  assert.equal(cache.has("a"), true);
  assert.equal(cache.has("b"), false);
  assert.equal(cache.has("c"), true);
});

test("warmRoomResources returns expected asset list for each room route", () => {
  assert.deepEqual(warmRoomResources("/radarmusic"), [
    "/media/radarmusic/radar-moon-landing.png",
    "/media/radarmusic/radar-moon-ticker.png",
  ]);
  assert.equal(warmRoomResources().length, 1);
});
