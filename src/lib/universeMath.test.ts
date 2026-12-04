import test from "node:test";
import assert from "node:assert/strict";
import {
  CELESTIAL_WAYPOINTS,
  generateStarCatalog,
  ndcToSafeScreen,
  sphericalWaypointToCartesian,
} from "./universeMath";

test("CELESTIAL_WAYPOINTS exposes the four real radarcharts.net targets as star coordinates", () => {
  assert.equal(CELESTIAL_WAYPOINTS.length, 4);
  const labels = CELESTIAL_WAYPOINTS.map((w) => w.label);
  assert.deepEqual(labels, ["Curated", "Editorial", "Legacies", "Podcast"]);
  for (const w of CELESTIAL_WAYPOINTS) {
    assert.match(w.href, /^https:\/\/radarcharts\.net\//);
  }
});

test("the universe carries no write-ups: stars carry only their title", () => {
  for (const w of CELESTIAL_WAYPOINTS) {
    // A subtitle or tag would render as a write-up on the page.
    assert.equal(w.subtitle, "", `${w.id} must not carry a subtitle`);
    assert.equal(w.tag, "", `${w.id} must not carry a tag`);
  }
});

test("sphericalWaypointToCartesian preserves orbital radius", () => {
  for (const wp of CELESTIAL_WAYPOINTS) {
    const p = sphericalWaypointToCartesian(wp.azimuthDeg, wp.elevationDeg, wp.radius);
    const len = Math.hypot(p.x, p.y, p.z);
    assert.ok(Math.abs(len - wp.radius) < 1e-6);
    assert.ok(p.z > 0, "Waypoints should sit on the lunar hemisphere facing camera");
  }
});

test("ndcToSafeScreen clamps waypoints clear of HUD corners", () => {
  const corner = ndcToSafeScreen(-1, -1, 0.2, 1440, 900);
  assert.equal(corner.visible, true);
  assert.ok(corner.xPx >= 76);
  assert.ok(corner.yPx <= 900 - 142);

  const behindCamera = ndcToSafeScreen(0, 0, 1.4, 1440, 900);
  assert.equal(behindCamera.visible, false);
});

test("generateStarCatalog produces deterministic astronomical starfield buffers", () => {
  const a = generateStarCatalog(200, 42);
  const b = generateStarCatalog(200, 42);
  assert.equal(a.positions.length, 600);
  assert.equal(a.colors.length, 600);
  assert.equal(a.sizes.length, 200);
  assert.deepEqual(a.positions, b.positions);
  assert.deepEqual(a.colors, b.colors);

  for (let i = 0; i < 200; i++) {
    const dist = Math.hypot(a.positions[i * 3], a.positions[i * 3 + 1], a.positions[i * 3 + 2]);
    assert.ok(dist >= 43.9 && dist <= 96.1, `Star ${i} distance ${dist} out of range`);
  }
});
