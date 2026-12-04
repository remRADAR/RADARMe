/**
 * Contract: the RADARMusic universe textures must not block the main thread.
 * ========================================================================
 *
 * Why this suite exists
 * ---------------------
 * The room's moon texture is generated procedurally in the browser. The
 * original implementation did all of it in one synchronous pass inside the
 * stage's `useEffect`, which on a mid-range phone produced a single ~7s long
 * task: the canvas existed but the page was frozen, so the room looked dead
 * and the 3D "was not showing".
 *
 * Two things must stay true, and both are cheap to assert:
 *
 *   1. The cheap texture set is available synchronously, so the stage can put
 *      a lit sphere on screen on its very first frame.
 *   2. The full geological set is produced in slices that each yield to the
 *      event loop, so no single slice can become a long task.
 *
 * These run on Node with a minimal canvas stub — the pixel maths is pure, and
 * the point is the *scheduling*, not the rendering.
 */

import assert from "node:assert/strict";
import test from "node:test";

// --- Minimal DOM stub -------------------------------------------------------
// The module only needs createElement("canvas") with a 2d context that can
// createImageData / putImageData / fillRect. Nothing here rasterises.

interface StubCtx {
  createImageData: (
    w: number,
    h: number,
  ) => { data: Uint8ClampedArray; width: number; height: number };
  putImageData: () => void;
  fillRect: () => void;
  createRadialGradient: () => { addColorStop: () => void };
  fillStyle: string;
}

function makeStubCanvas() {
  const ctx: StubCtx = {
    createImageData: (w, h) => ({
      data: new Uint8ClampedArray(w * h * 4),
      width: w,
      height: h,
    }),
    putImageData: () => {},
    fillRect: () => {},
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillStyle: "",
  };
  return {
    width: 0,
    height: 0,
    getContext: () => ctx,
  };
}

const g = globalThis as unknown as { document?: unknown };
if (!g.document) {
  g.document = { createElement: () => makeStubCanvas() };
}

// three.js is imported by the module; stub the two constructors it uses so the
// suite does not need a WebGL context.
const { createQuickUniverseTextures, createLunarUniverseTexturesAsync } =
  await import("./universeTextures");

test("the quick texture set is produced synchronously and is complete", () => {
  const set = createQuickUniverseTextures(4);
  for (const key of ["albedo", "bump", "roughness", "skyDome", "starSprite"] as const) {
    assert.ok(set[key], `quick set is missing ${key}`);
  }
  assert.equal(typeof set.dispose, "function");
  set.dispose();
});

test("the full texture set is produced in yielding slices, never one long task", async () => {
  // Count how many times the generator hands control back to the event loop.
  // Each yield is a macrotask boundary, which is exactly what keeps the main
  // thread responsive while the moon is painted.
  let yields = 0;
  const realSetTimeout = globalThis.setTimeout;
  (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((
    fn: () => void,
    ms?: number,
  ) => {
    if (ms === 0) yields++;
    return realSetTimeout(fn, ms);
  }) as typeof setTimeout;

  try {
    const set = await createLunarUniverseTexturesAsync(4);
    assert.ok(set.albedo, "full set is missing albedo");
    set.dispose();
  } finally {
    (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = realSetTimeout;
  }

  // 512 rows / 16 rows per slice = 32 slices, so at least 31 yields between
  // them. A regression to a single synchronous pass would report 0.
  assert.ok(
    yields >= 30,
    `expected the moon to be painted in yielding slices, saw ${yields} yields`,
  );
});

test("an aborted generation stops early instead of finishing the work", async () => {
  const signal = { aborted: false };
  const promise = createLunarUniverseTexturesAsync(4, signal);
  // Abort on the first yield.
  await new Promise((r) => setTimeout(r, 0));
  signal.aborted = true;
  await assert.rejects(promise, /aborted/);
});
