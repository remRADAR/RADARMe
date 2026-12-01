import test from "node:test";
import assert from "node:assert/strict";
import { computeBirdPassState, computeWallArcSpans, shouldReportPillMove } from "./hallwayGeometry";

test("computeWallArcSpans covers the full 2*PI corridor ring with door cutouts", () => {
  const spans = computeWallArcSpans(6.2, [
    { start: 0.9, end: 1.02, yBottom: 0, yTop: 2.95 },
    { start: 3.1, end: 3.22, yBottom: 0, yTop: 2.95 },
  ]);

  assert.equal(spans[0].start, 0);
  assert.equal(spans[spans.length - 1].end, Math.PI * 2);

  // Above door headers must stay solid up to ceiling height
  const headers = spans.filter((s) => s.yBottom === 2.95 && s.yTop === 6.2);
  assert.equal(headers.length, 2);
});

test("computeWallArcSpans partitions inner wall windows with sill and header walls", () => {
  const spans = computeWallArcSpans(6.2, [{ start: 0.4, end: 0.7, yBottom: 0.85, yTop: 4.45 }]);

  assert.equal(spans.length, 4);
  assert.deepEqual(
    spans.map((s) => [Number(s.yBottom.toFixed(2)), Number(s.yTop.toFixed(2))]),
    [
      [0, 6.2],
      [0, 0.85],
      [4.45, 6.2],
      [0, 6.2],
    ],
  );
});

test("computeBirdPassState disables birds at night and activates occasionally in daylight", () => {
  assert.equal(computeBirdPassState(9.5, 0).active, false);
  assert.equal(computeBirdPassState(1.2, 0.65).active, false);

  const flyby = computeBirdPassState(9.5, 0.65);
  assert.equal(flyby.active, true);
  assert.ok(flyby.progress > 0 && flyby.progress < 1);

  const quietGap = computeBirdPassState(16, 0.65);
  assert.equal(quietGap.active, false);
});

test("shouldReportPillMove suppresses sub-threshold jitter", () => {
  assert.equal(shouldReportPillMove(null, { x: 100, y: 200 }), true);
  assert.equal(shouldReportPillMove({ x: 100, y: 200 }, { x: 101, y: 200.5 }), false);
  assert.equal(shouldReportPillMove({ x: 100, y: 200 }, { x: 104, y: 200 }), true);
});
