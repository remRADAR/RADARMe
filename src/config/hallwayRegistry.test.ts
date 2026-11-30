import test from "node:test";
import assert from "node:assert/strict";
import { STUDIO_DOORWAYS, STUDIO_WALL_FRAMES, STUDIO_WINDOWS } from "./hallwayRegistry";

test("hallway registry defines the 4 requested studio door tags", () => {
  assert.equal(STUDIO_DOORWAYS.length, 4);
  const titles = STUDIO_DOORWAYS.map((d) => d.title);
  assert.deepEqual(titles, [
    "RADARMusic Distribution Services",
    "RADARStore and Hub",
    "The MotherLand Hall",
    "The RADAR",
  ]);
});

test("twin-door wing hallways point to their exact 2 doors", () => {
  const storeHub = STUDIO_DOORWAYS.find((d) => d.title === "RADARStore and Hub");
  assert.ok(storeHub && storeHub.entryKind === "wing" && storeHub.branchDoors);
  assert.deepEqual(
    storeHub.branchDoors.map((b) => b.label),
    ["Store", "Submissions"],
  );

  const theRadar = STUDIO_DOORWAYS.find((d) => d.title === "The RADAR");
  assert.ok(theRadar && theRadar.entryKind === "wing" && theRadar.branchDoors);
  assert.equal(theRadar.branchDoors[0].label, "On The RADAR");
  assert.equal(theRadar.branchDoors[0].externalUrl, "https://www.radarcharts.net");
  assert.equal(theRadar.branchDoors[1].label, "The RADARRoom");
  assert.equal(theRadar.branchDoors[1].to, "/media");
});

test("wall frames and windows stay cleanly separated from doorway angles", () => {
  assert.equal(STUDIO_WINDOWS.length, 6);
  for (const door of STUDIO_DOORWAYS) {
    for (const frame of STUDIO_WALL_FRAMES) {
      if (door.side === frame.side) {
        assert.ok(Math.abs(door.angle - frame.angle) > 0.05);
      }
    }
  }
});

test("hallway uses crisp white door accents and green for MotherLand", () => {
  const distribution = STUDIO_DOORWAYS.find((d) => d.id === "door-radarmusic-distribution");
  const storeHub = STUDIO_DOORWAYS.find((d) => d.id === "door-store-and-hub");
  const motherland = STUDIO_DOORWAYS.find((d) => d.id === "door-motherland-hall");
  assert.equal(distribution?.accentHex, "#FFFFFF");
  assert.equal(storeHub?.accentHex, "#FFFFFF");
  assert.equal(motherland?.accentHex, "#22C55E");
});
