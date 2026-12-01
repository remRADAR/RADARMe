import test from "node:test";
import assert from "node:assert/strict";
import {
  appearanceForDate,
  msUntilNextChange,
  seasonForDate,
  toMochiProps,
} from "./mochiAppearance";

const at = (iso: string) => new Date(iso);

test("seasons follow the northern meteorological calendar", () => {
  assert.equal(seasonForDate(at("2026-01-15T12:00:00")), "winter");
  assert.equal(seasonForDate(at("2026-02-15T12:00:00")), "winter");
  assert.equal(seasonForDate(at("2026-03-15T12:00:00")), "spring");
  assert.equal(seasonForDate(at("2026-05-15T12:00:00")), "spring");
  assert.equal(seasonForDate(at("2026-06-15T12:00:00")), "summer");
  assert.equal(seasonForDate(at("2026-08-15T12:00:00")), "summer");
  assert.equal(seasonForDate(at("2026-09-15T12:00:00")), "autumn");
  assert.equal(seasonForDate(at("2026-11-15T12:00:00")), "autumn");
  assert.equal(seasonForDate(at("2026-12-15T12:00:00")), "winter");
});

test("the body colour changes between day and night", () => {
  const day = appearanceForDate(at("2026-06-15T13:00:00"));
  const night = appearanceForDate(at("2026-06-15T02:00:00"));
  assert.notEqual(day.fill, night.fill);
  assert.equal(day.phase, "midday");
  assert.equal(night.phase, "night");
});

test("each season has its own silhouette and material", () => {
  const shapes = new Set(
    ["2026-01-15", "2026-04-15", "2026-07-15", "2026-10-15"].map(
      (d) => appearanceForDate(at(`${d}T12:00:00`)).shape,
    ),
  );
  assert.equal(shapes.size, 4, "every season should look distinct");
});

test("winter wears the outfit and snow; summer does not", () => {
  const winter = appearanceForDate(at("2026-12-20T12:00:00"));
  const summer = appearanceForDate(at("2026-07-20T12:00:00"));
  assert.equal(winter.season, "auto");
  assert.equal(winter.snow, true);
  assert.equal(summer.season, "off");
  assert.equal(summer.snow, false);
});

test("the year's turn dresses the figure even before December", () => {
  assert.equal(appearanceForDate(at("2026-11-26T12:00:00")).season, "auto");
  assert.equal(appearanceForDate(at("2026-11-10T12:00:00")).season, "off");
});

test("Mochi settles faster at night than by day", () => {
  const day = appearanceForDate(at("2026-06-15T13:00:00"));
  const night = appearanceForDate(at("2026-06-15T02:00:00"));
  assert.ok(night.sleepAfter < day.sleepAfter);
});

test("the label names both the season and the phase", () => {
  const a = appearanceForDate(at("2026-12-20T02:00:00"));
  assert.match(a.label, /Winter/);
  assert.match(a.label, /Night/);
});

test("the greeting is season- and phase-appropriate", () => {
  const night = appearanceForDate(at("2026-12-20T02:00:00"));
  const day = appearanceForDate(at("2026-12-20T13:00:00"));
  assert.notEqual(night.greeting, day.greeting);
  assert.ok(night.greeting.length > 0);
});

test("toMochiProps carries the appearance through to the component", () => {
  const a = appearanceForDate(at("2026-12-20T12:00:00"));
  const props = toMochiProps(a);
  assert.equal(props.fill, a.fill);
  assert.equal(props.shape, a.shape);
  assert.equal(props.material, a.material);
  assert.equal(props.outfit.season, a.season);
  assert.equal(props.outfit.snow, a.snow);
  assert.equal(props.motion.sleep, a.sleepAfter);
  assert.match(props.labels.altText, /Mochi/);
});

test("the next change is always in the future and never sooner than a minute", () => {
  const now = at("2026-12-20T12:07:00");
  const ms = msUntilNextChange(now);
  assert.ok(ms >= 60_000);
  assert.ok(ms <= 15 * 60_000);
});
