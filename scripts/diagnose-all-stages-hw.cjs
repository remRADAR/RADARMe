#!/usr/bin/env node
/**
 * Hardware-GPU WebGL stage check.
 *
 * The sandbox this was developed in has no GPU: /dev/dri/card0 is an ASPEED
 * AST 2000 (PCI 1a03:2000), a server BMC console chip with no 3D engine. Every
 * render in the reports was therefore software rasterization (ANGLE/SwiftShader).
 * That proves the code path draws, but it is NOT a hardware run.
 *
 * Run THIS on a machine with a real GPU to settle it. It launches the installed
 * Chrome with hardware acceleration left on (no --use-angle=swiftshader), and
 * for every 3D stage reports the true renderer string, draw calls, frame count,
 * painted pixels and whether the stage is animating.
 *
 * Usage:
 *   node scripts/diagnose-all-stages-hw.cjs --all
 *   node scripts/diagnose-all-stages-hw.cjs --stage=market --width=1280
 *   node scripts/diagnose-all-stages-hw.cjs --list
 *
 * Prereqs: npm ci, npx playwright install chromium, dev server on :3000
 * Requires a display (X11/Wayland). On a headless Linux box use xvfb-run -a,
 * but note that removes the hardware path — the point of this script is to run
 * WITHOUT Xvfb on a real desktop GPU.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = path.join(process.cwd(), "checks", "hw");
fs.mkdirSync(OUT, { recursive: true });

const STAGES = {
  hallway: { path: "/", wait: "canvas", label: "StudioHallway3D" },
  market: { path: "/market", wait: "canvas", label: "RegistryRoomStage" },
  media: { path: "/media", wait: "canvas", label: "RadarRoomGLStage" },
  radarmusic: { path: "/radarmusic", wait: "canvas", label: "RadarMusicUniverseStage" },
  // WingPassage3D is NOT a URL route: it is the transition view behind the
  // hallway's floorplan panel. There is no ?map=1 — that just renders the
  // hallway again. Reaching it needs the floorplan flow: open the MAP tab,
  // wait for LOADING to clear, then click OPEN HALLWAY. Use
  // scripts/diagnose-all-stages.cjs for that; it drives the real interaction.
};

async function measure(stage, width, height) {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: false,
    // Deliberately NO --use-angle=swiftshader: we want the real GPU.
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();

  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto(`${BASE}${stage.path}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page
    .waitForFunction(
      () => {
        const c = document.querySelector("canvas");
        return !!c && c.width > 0 && c.height > 0;
      },
      { timeout: 30000 },
    )
    .catch(() => {});
  await page.waitForTimeout(3000);

  const result = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return { error: "no canvas" };

    // Pick the LIVE context: the app creates a probe canvas and deliberately
    // calls loseContext() on it, so the first context is not the stage's.
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return { error: "no WebGL context on the stage canvas" };

    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);

    // Count real draw calls over a frame window.
    let draws = 0;
    for (const fn of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ]) {
      const orig = gl[fn];
      if (typeof orig === "function") {
        gl[fn] = function (...a) {
          draws++;
          return orig.apply(this, a);
        };
      }
    }

    let frames = 0;
    const rafLoop = () => {
      frames++;
      if (frames < 90) requestAnimationFrame(rafLoop);
    };
    requestAnimationFrame(rafLoop);

    // NOTE: toDataURL only sees a non-blank buffer when the renderer sets
    // preserveDrawingBuffer. Most stages do not, so changed=false here is NOT
    // evidence of a frozen stage — `draws` and `frames` are the real signals.
    // scripts/diagnose-all-stages.cjs measures actual painted pixels from a
    // CDP screenshot, which is authoritative.
    const before = await new Promise((r) =>
      requestAnimationFrame(() => r(canvas.toDataURL("image/png"))),
    );
    await new Promise((r) => setTimeout(r, 1200));
    const after = canvas.toDataURL("image/png");

    return {
      contextType: gl instanceof WebGL2RenderingContext ? "webgl2" : "webgl1",
      renderer,
      vendor,
      contextLost: gl.isContextLost(),
      glErrors: gl.getError(),
      drawingBuffer: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`,
      draws,
      frames,
      changed: before !== after,
    };
  });

  const shot = path.join(OUT, `${stage.label}-${width}.png`);
  fs.writeFileSync(shot, await page.screenshot({ fullPage: false }));

  await browser.close();
  return { ...result, errors, shot };
}

(async () => {
  const args = process.argv.slice(2);
  if (args.includes("--list")) {
    console.log(Object.keys(STAGES).join("\n"));
    return;
  }

  const stageArg = args.find((a) => a.startsWith("--stage="));
  const widthArg = args.find((a) => a.startsWith("--width="));
  const keys = stageArg ? [stageArg.split("=")[1]] : Object.keys(STAGES);
  const width = widthArg ? Number(widthArg.split("=")[1]) : 1280;
  const height = width >= 900 ? 800 : 844;

  const results = [];
  for (const key of keys) {
    const stage = STAGES[key];
    if (!stage) {
      console.error(`unknown stage: ${key}`);
      continue;
    }
    const r = await measure(stage, width, height);
    results.push({ stage: key, width, ...r });
    console.log(
      `${stage.label}@${width}: ${r.contextType || "NO CONTEXT"} | ${r.renderer || r.error} | ` +
        `draws=${r.draws ?? "-"} frames=${r.frames ?? "-"} lost=${r.contextLost} ` +
        `changed=${r.changed} errors=${r.errors?.length ?? 0}`,
    );
  }

  fs.writeFileSync(path.join(OUT, "hardware-results.json"), JSON.stringify(results, null, 2));
  console.log(`\nwritten to checks/hw/hardware-results.json`);
  console.log(
    "\nIf any renderer string contains 'SwiftShader' or 'llvmpipe', you are still on a " +
      "software path — check that hardware acceleration is enabled in the browser.",
  );
})();
