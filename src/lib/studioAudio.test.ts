/**
 * RADARMe — Hallway audio contract
 * ================================
 *
 * The hallway soundtrack is the remRADAR YouTube playlist, dressed with a
 * corridor acoustic. These tests pin the parts that must not drift: the
 * playlist identity, the mix positions, and the echo profile.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  HALLWAY_PLAYLIST_ID,
  HALLWAY_PLAYLIST_URL,
  STUDIO_PLAYLIST,
  computeAudioMixTargets,
  hallwayEchoProfile,
  midiToHz,
  stepTrackIndex,
} from "./studioAudio";

test("the hallway soundtrack is the remRADAR playlist", () => {
  assert.equal(HALLWAY_PLAYLIST_ID, "PLZ_5O41VO5Mk");
  assert.equal(HALLWAY_PLAYLIST_URL, "https://youtube.com/playlist?list=PLZ_5O41VO5Mk");
});

test("the hallway is the loud, open listening position", () => {
  const hallway = computeAudioMixTargets({ inHallway: true, muted: false });
  const room = computeAudioMixTargets({ inHallway: false, muted: false });
  assert.equal(hallway.environment, "hallway");
  assert.ok(hallway.gain > room.gain, "the hallway must be louder than a room");
  assert.ok(hallway.filterHz > room.filterHz, "the hallway must be full-band");
  assert.ok(hallway.gain >= 0.8, "the hallway must actually be audible");
});

test("muting silences the mix completely", () => {
  const muted = computeAudioMixTargets({ inHallway: true, muted: true });
  assert.equal(muted.environment, "muted");
  assert.equal(muted.gain, 0);
});

test("the hallway carries a long corridor tail; a room does not", () => {
  const hallway = hallwayEchoProfile(true);
  const room = hallwayEchoProfile(false);
  assert.ok(hallway.tail > 2, "the hallway needs a real corridor tail");
  assert.ok(hallway.wet > 0.3, "the hallway reverb must be audible");
  assert.ok(hallway.delay > 0.1, "the hallway needs a slap-back repeat");
  assert.ok(hallway.feedback > 0.3, "the repeat must actually repeat");
  assert.ok(room.tail < hallway.tail, "a room is drier than the corridor");
  assert.ok(room.wet < hallway.wet);
});

test("track stepping wraps in both directions", () => {
  const n = STUDIO_PLAYLIST.length;
  assert.equal(stepTrackIndex(0, 1, n), 1);
  assert.equal(stepTrackIndex(n - 1, 1, n), 0);
  assert.equal(stepTrackIndex(0, -1, n), n - 1);
  assert.equal(stepTrackIndex(0, 1, 0), 0);
});

test("midiToHz anchors A4 at 440", () => {
  assert.equal(midiToHz(69), 440);
  assert.ok(Math.abs(midiToHz(81) - 880) < 1e-9);
});
