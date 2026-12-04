import test from "node:test";
import assert from "node:assert/strict";
import {
  HALLWAY_R_INNER,
  HALLWAY_R_OUTER,
  dampAngle,
  dampValue,
  fovForViewport,
  getFocusPose,
  getLookBackPose,
  getWalkPose,
  interpolateFocusPose,
  isPortraitPhone,
  isSmallScreenViewport,
  poseToPositionAndLookAt,
  shortestAngleDelta,
  stepToAdjacentAngle,
} from "./hallwayMath";

test("shortestAngleDelta always returns values in [-PI, PI]", () => {
  const delta = shortestAngleDelta(0.1, Math.PI * 2 - 0.1);
  assert.ok(Math.abs(delta + 0.2) < 1e-6);

  const wrap = shortestAngleDelta(Math.PI * 1.9, 0.2);
  assert.ok(Math.abs(wrap - (0.2 + 0.1 * Math.PI)) < 1e-6);
});

test("stepToAdjacentAngle walks forward and backward through the anchor ring", () => {
  const angles = [0, 1, 2, 3];
  assert.equal(stepToAdjacentAngle(0, angles, 1), 1);
  assert.equal(stepToAdjacentAngle(1, angles, 1), 2);
  assert.equal(stepToAdjacentAngle(2, angles, -1), 1);
  // Wraps past the last anchor — and wraps into the ring, never 2π past it.
  assert.equal(stepToAdjacentAngle(3, angles, 1), 0);
});

test("the ring never unwinds: every step result stays inside (-π, π]", () => {
  const angles = [0, 1, 2, 3];
  let th = 3;
  for (let i = 0; i < 40; i++) {
    th = stepToAdjacentAngle(th, angles, 1);
    assert.ok(th > -Math.PI && th <= Math.PI, `th left the ring at ${th}`);
  }
  for (let i = 0; i < 40; i++) {
    th = stepToAdjacentAngle(th, angles, -1);
    assert.ok(th > -Math.PI && th <= Math.PI, `th left the ring at ${th}`);
  }
});

test("dampAngle crosses the ±π seam the short way, not the long way", () => {
  // From just above -π toward just below +π: the short arc is 0.1 rad through
  // the seam, not ~6.2 rad back through zero.
  const from = -Math.PI + 0.05;
  const to = Math.PI - 0.05;
  const next = dampAngle(from, to, 1 / 60, 0.14);
  const travelled = Math.abs(shortestAngleDelta(from, next));
  assert.ok(travelled < 0.05, `moved ${travelled} rad — that is the long way round`);
  // It must close the gap rather than open it.
  const gapBefore = Math.abs(shortestAngleDelta(from, to));
  const gapAfter = Math.abs(shortestAngleDelta(next, to));
  assert.ok(gapAfter < gapBefore, "damping moved away from the target");
  assert.ok(next > -Math.PI && next <= Math.PI, "the ring was not maintained");
});

test("getFocusPose keeps camera inside the corridor walls and takes shortest path", () => {
  const outer = getFocusPose(Math.PI * 2 - 0.1, "outer", false, 0.1);
  assert.ok(outer.r < HALLWAY_R_OUTER && outer.r > HALLWAY_R_INNER);
  assert.ok(outer.th < 0.1 && outer.th > -0.2);
  assert.equal(outer.yaw, Math.PI / 2);
});

test("getLookBackPose is a pure yaw rotation of the walk pose", () => {
  const walk = getWalkPose(0.7, false);
  const back = getLookBackPose(0.7, false);
  // Same position — the camera never leaves the corridor lane.
  assert.equal(back.th, walk.th);
  assert.equal(back.r, walk.r);
  assert.equal(back.y, walk.y);
  // Facing the opposite way (a half turn, either sign).
  assert.ok(Math.abs(Math.abs(shortestAngleDelta(walk.yaw, back.yaw)) - Math.PI) < 1e-9);
});

test("interpolateFocusPose returns exact endpoints at t=0 and t=1", () => {
  const from = getWalkPose(0.14, false);
  const to = getFocusPose(0.0, "outer", false, 0.14);

  const atStart = interpolateFocusPose(from, to, 0);
  assert.deepEqual(atStart, from);

  const atEnd = interpolateFocusPose(from, to, 1);
  assert.ok(Math.abs(atEnd.th - to.th) < 1e-9);
  assert.ok(Math.abs(atEnd.r - to.r) < 1e-9);
  assert.ok(Math.abs(atEnd.yaw - to.yaw) < 1e-9);
});

test("poseToPositionAndLookAt places outer focus look vector outward toward outer wall", () => {
  const pose = getFocusPose(0, "outer", false, 0);
  const { px, lx, pz, lz } = poseToPositionAndLookAt(pose);
  // At th=0, outward normal is +X. Focus on outer wall looks toward +X.
  assert.ok(lx > px);
  assert.ok(Math.abs(lz - pz) < 1e-6);
});

test("dampValue approaches target smoothly", () => {
  const mid = dampValue(0, 1, 0.36, 0.36);
  assert.ok(mid > 0.6 && mid < 0.65);
  assert.equal(dampValue(0.5, 1, 0, 0.36), 0.5);
});

test("isSmallScreenViewport matches mobile portrait and landscape phones", () => {
  assert.equal(isSmallScreenViewport(390, 844), true);
  assert.equal(isSmallScreenViewport(844, 390), true);
  assert.equal(isSmallScreenViewport(900, 1200), true);
  assert.equal(isSmallScreenViewport(1440, 900), false);
});

test("isPortraitPhone is true only for portrait phones", () => {
  assert.equal(isPortraitPhone(390, 844), true);
  assert.equal(isPortraitPhone(844, 390), false);
  assert.equal(isPortraitPhone(1440, 900), false);
});

test("fovForViewport widens for tall portrait screens", () => {
  const tall = fovForViewport(390, 844);
  const desktop = fovForViewport(1440, 900);
  assert.ok(tall > desktop);
  assert.ok(tall <= 80 && tall >= 60);
});
