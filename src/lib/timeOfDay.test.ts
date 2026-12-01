import test from "node:test";
import assert from "node:assert/strict";
import {
  computeTimeOfDay,
  daylightForHour,
  mixHex,
  phaseForHour,
  skyGradient,
} from "./timeOfDay";

test("phaseForHour covers the full day without gaps", () => {
  const phases = new Set<string>();
  for (let h = 0; h < 24; h++) phases.add(phaseForHour(h));
  assert.deepEqual(
    [...phases].sort(),
    ["afternoon", "dawn", "dusk", "midday", "morning", "night"],
  );
});

test("daylight is 0 at midnight and 1 at midday", () => {
  assert.equal(daylightForHour(0), 0);
  assert.equal(daylightForHour(12), 1);
  assert.equal(daylightForHour(23.5), 0);
});

test("daylight rises monotonically through the morning", () => {
  let prev = -1;
  for (let h = 5; h <= 9; h += 0.25) {
    const d = daylightForHour(h);
    assert.ok(d >= prev - 1e-9, `daylight dipped at ${h}`);
    prev = d;
  }
});

test("daylight falls monotonically through the evening", () => {
  let prev = 2;
  for (let h = 17; h <= 21; h += 0.25) {
    const d = daylightForHour(h);
    assert.ok(d <= prev + 1e-9, `daylight rose at ${h}`);
    prev = d;
  }
});

test("birds are active by day and grounded at night", () => {
  const noon = computeTimeOfDay(new Date(2026, 5, 1, 12, 0, 0));
  const midnight = computeTimeOfDay(new Date(2026, 5, 1, 0, 0, 0));
  assert.ok(noon.birdActivity > 0.2);
  assert.equal(midnight.birdActivity, 0);
});

test("city lights are strongest at night", () => {
  const noon = computeTimeOfDay(new Date(2026, 5, 1, 12, 0, 0));
  const midnight = computeTimeOfDay(new Date(2026, 5, 1, 0, 0, 0));
  assert.ok(midnight.cityLightIntensity > noon.cityLightIntensity);
  assert.ok(midnight.cityLightIntensity > 0.7);
});

test("the sun is above the horizon at midday and below at midnight", () => {
  const noon = computeTimeOfDay(new Date(2026, 5, 1, 12, 0, 0));
  const midnight = computeTimeOfDay(new Date(2026, 5, 1, 0, 0, 0));
  assert.ok(Math.sin(noon.sunElevation) > 0.5);
  assert.ok(Math.sin(midnight.sunElevation) < 0);
});

test("the label is a zero-padded clock with a phase", () => {
  const tod = computeTimeOfDay(new Date(2026, 5, 1, 7, 5, 0));
  assert.match(tod.label, /^07:05 · [A-Z][a-z]+$/);
});

test("skyGradient returns four valid hex colours at every hour", () => {
  for (let h = 0; h < 24; h += 2) {
    const g = skyGradient(computeTimeOfDay(new Date(2026, 5, 1, h, 0, 0)));
    for (const key of ["top", "mid", "horizon", "ground"] as const) {
      assert.match(g[key], /^#[0-9a-f]{6}$/, `${key} at ${h}h`);
    }
  }
});

test("mixHex interpolates and clamps", () => {
  assert.equal(mixHex("#000000", "#ffffff", 0), "#000000");
  assert.equal(mixHex("#000000", "#ffffff", 1), "#ffffff");
  assert.equal(mixHex("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(mixHex("#000000", "#ffffff", 5), "#ffffff");
  assert.equal(mixHex("#000000", "#ffffff", -5), "#000000");
});
