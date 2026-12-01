import test from "node:test";
import assert from "node:assert/strict";
import { STUDIO_PLAYLIST, computeAudioMixTargets, midiToHz, stepTrackIndex } from "./studioAudio";

test("computeAudioMixTargets restores open mix in hallway and ducks inside rooms", () => {
  const hallway = computeAudioMixTargets({ inHallway: true, muted: false });
  const room = computeAudioMixTargets({ inHallway: false, muted: false });
  const muted = computeAudioMixTargets({ inHallway: true, muted: true });

  assert.equal(hallway.environment, "hallway");
  assert.equal(room.environment, "room");
  assert.equal(muted.environment, "muted");

  assert.ok(hallway.gain > room.gain * 3, "hallway should be markedly louder than ducked room");
  assert.ok(hallway.filterHz > room.filterHz * 10, "room mix should roll off high frequencies");
  assert.equal(muted.gain, 0);
});

test("stepTrackIndex wraps forward and backward around playlist length", () => {
  assert.equal(stepTrackIndex(0, -1, STUDIO_PLAYLIST.length), STUDIO_PLAYLIST.length - 1);
  assert.equal(stepTrackIndex(STUDIO_PLAYLIST.length - 1, 1, STUDIO_PLAYLIST.length), 0);
});

test("midiToHz converts A4 (69) accurately", () => {
  assert.equal(Math.round(midiToHz(69)), 440);
});
