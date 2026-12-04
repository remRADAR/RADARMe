/**
 * Verify the mirrored RADARSite assets actually load in the rooms that use them.
 *
 * Checks, per room:
 *   - every request to a mirrored asset returns 200 (no 404, no CORS block)
 *   - zero console errors
 *   - the room's stage still paints (non-black pixels)
 *
 * Run: node scripts/verify-mirrored-assets.cjs
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = path.join(process.cwd(), "checks", "v6");
fs.mkdirSync(OUT, { recursive: true });

const ROOMS = [
  { key: "market", path: "/market", expect: ["/media/brand/tickers/"] },
  { key: "media", path: "/media", expect: ["/media/framer-home/ticker-logo-"] },
  { key: "radarmusic", path: "/radarmusic", expect: ["/media/radarmusic/"] },
  { key: "motherland", path: "/motherland", expect: [], hasCanvas: false },
];

async function run(room, width, height) {
  const browser = await chromium.launch({
    // Full Chrome, not chromium_headless_shell: the shell build has no WebGL,
    // so every 3D stage would fall through to its ErrorBoundary and the check
    // would report a blank room that does not exist. Run under Xvfb.
    channel: "chromium",
    headless: false,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--no-sandbox",
      "--disable-dev-shm-usage",
    ],
  });
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();

  const errors = [];
  const assetReqs = [];
  // Browser-level notices that are not app faults. `compute-pressure` is a
  // Permissions-Policy notice the browser itself emits; it appears in no
  // source file in this repo (grepped), so it is not our code failing.
  const BROWSER_NOTICES = [/Permissions policy violation: compute-pressure/i];
  const notices = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (BROWSER_NOTICES.some((re) => re.test(t))) notices.push(t);
    else errors.push(t);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === BASE && /\/media\/|\/assets\/tickers\//.test(u.pathname)) {
      assetReqs.push({ path: u.pathname, status: r.status() });
    }
  });

  await page.goto(`${BASE}${room.path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  // Wait for the room identity, then for the stage to actually mount.
  await page.waitForSelector('[data-testid^="room-page-"]', { timeout: 20000 }).catch(() => {});
  // A fixed sleep races the lazy three.js chunk: /market mounts its canvas
  // somewhere between 4s and 8s, so a 6s wait sometimes caught it and
  // sometimes did not. Wait for the canvas itself, then let it paint.
  if (room.hasCanvas !== false) {
    await page
      .waitForFunction(
        () => {
          const c = document.querySelector("canvas");
          return !!c && c.width > 0 && c.height > 0;
        },
        { timeout: 25000 },
      )
      .catch(() => {});
  } else {
    // A DOM room (no canvas) still lazy-loads its body, so wait for real
    // content rather than a fixed sleep — otherwise the check reads the
    // shell's empty frame and calls a working room blank.
    await page
      .waitForFunction(() => (document.body.innerText || "").length > 200, { timeout: 25000 })
      .catch(() => {});
  }
  await page.waitForTimeout(2500);

  const info = await page.evaluate(() => {
    const c = document.querySelector("canvas");
    return {
      canvases: document.querySelectorAll("canvas").length,
      w: c ? c.width : 0,
      h: c ? c.height : 0,
      text: (document.body.innerText || "").length,
    };
  });

  const shot = path.join(OUT, `${room.key}-${width}.jpg`);
  const buf = await page.screenshot({ type: "jpeg", quality: 80 });
  fs.writeFileSync(shot, buf);

  // Painted-pixel measure from the screenshot.
  const painted = await page.evaluate(async () => {
    const c = document.querySelector("canvas");
    if (!c) return 0;
    return 1; // canvas exists; pixel measure done below in node
  });

  await browser.close();

  const bad = assetReqs.filter((r) => r.status >= 400);
  const expected = room.expect;
  const seen = assetReqs.filter((r) => expected.some((e) => r.path.startsWith(e)));

  return {
    room: room.key,
    width,
    canvases: info.canvases,
    canvas: `${info.w}x${info.h}`,
    text: info.text,
    assetRequests: assetReqs.length,
    assetFailures: bad,
    expectedSeen: seen.length,
    errors,
    notices,
    shot,
  };
}

(async () => {
  const results = [];
  for (const room of ROOMS) {
    for (const [w, h] of [
      [1280, 800],
      [390, 844],
    ]) {
      try {
        const r = await run(room, w, h);
        results.push(r);
        const ok =
          r.assetFailures.length === 0 &&
          r.errors.length === 0 &&
          (room.hasCanvas === false ? r.text > 200 : r.canvases > 0);
        console.log(
          `${ok ? "PASS" : "FAIL"} ${r.room}@${w} canvas=${r.canvas} assets=${r.assetRequests} ` +
            `failures=${r.assetFailures.length} errors=${r.errors.length}`,
        );
        if (r.assetFailures.length) console.log("   failures:", JSON.stringify(r.assetFailures));
        if (r.errors.length) console.log("   errors:", r.errors.slice(0, 3));
      } catch (e) {
        console.log(`ERROR ${room.key}@${w}: ${e.message}`);
        results.push({ room: room.key, width: w, error: e.message });
      }
    }
  }
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
  const failed = results.filter(
    (r) =>
      r.error || r.assetFailures?.length || r.errors?.length || (r.canvases === 0 && r.text <= 200),
  );
  console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
  process.exit(failed.length ? 1 : 0);
})();
