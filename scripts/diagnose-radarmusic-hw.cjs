/**
 * Proves the OTHER branch of RadarMusicUniverseStage: the "real GPU" path.
 *
 * The stage calls detectSoftwareWebGL() and branches:
 *   software  -> antialias off, pixelRatio 1, render-on-demand (fenceSync)
 *   hardware  -> antialias on, pixelRatio 2, continuous requestAnimationFrame loop
 *
 * SwiftShader reports itself as software, so the hardware branch is never
 * exercised in this sandbox. This script spoofs UNMASKED_RENDERER_WEBGL to a
 * hardware name so the component takes the hardware branch, then measures
 * whether it actually animates (frame count grows) and paints.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const EXE = process.env.CHROME_PATH || "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const URL = process.env.TARGET_URL || "http://127.0.0.1:4173/radarmusic";
const OUT = "/workspace/checks/v4/diag";
fs.mkdirSync(OUT, { recursive: true });

const SPOOF = `
(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = orig.call(this, type, attrs);
    if (ctx && /webgl/i.test(type) && !ctx.__spoofed) {
      ctx.__spoofed = true;
      const realGetParameter = ctx.getParameter.bind(ctx);
      ctx.getParameter = function (p) {
        if (p === 0x9246) return "ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)";
        if (p === 0x9245) return "Google Inc. (NVIDIA)";
        return realGetParameter(p);
      };
    }
    return ctx;
  };
  window.__rafCount = 0;
  const oraf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) {
    return oraf.call(window, function (t) { window.__rafCount++; return cb(t); });
  };
})();
`;

async function pixelStats(page, buf) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.width;
    cv.height = img.height;
    const c = cv.getContext("2d");
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let nb = 0,
      sum = 0,
      mx = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += l;
      if (l > mx) mx = l;
      if (l > 6) nb++;
    }
    const t = d.length / 4;
    return {
      nonBlackPct: +((nb / t) * 100).toFixed(2),
      meanLuma: +(sum / t).toFixed(2),
      maxLuma: +mx.toFixed(0),
    };
  }, buf.toString("base64"));
}

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") errs.push("C:" + m.text().slice(0, 200));
  });
  await page.addInitScript(SPOOF);

  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page
    .waitForSelector("[data-testid='radarmusic-universe-stage']", { timeout: 25000 })
    .catch(() => {});
  await page.waitForTimeout(2500);

  const t1 = await page.evaluate(() => window.__rafCount);
  const shot1 = await page.screenshot();
  fs.writeFileSync(path.join(OUT, "hw-frame1.png"), shot1);
  const p1 = await pixelStats(page, shot1);

  await page.waitForTimeout(2500);
  const t2 = await page.evaluate(() => window.__rafCount);
  const shot2 = await page.screenshot();
  fs.writeFileSync(path.join(OUT, "hw-frame2.png"), shot2);
  const p2 = await pixelStats(page, shot2);

  const info = await page.evaluate(() => {
    const c = document.querySelector("[data-testid='radarmusic-galaxy-canvas'] canvas");
    const gl = c && (c.getContext("webgl2") || c.getContext("webgl"));
    const dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
    return {
      rendererSeen: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      canvas: c ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight } : null,
      stars: document.querySelectorAll("[data-testid^='galaxy-star-']").length,
      fallback: !!document
        .querySelector("[data-testid='radarmusic-universe-stage']")
        ?.textContent?.includes("Unable to initialize"),
    };
  });

  const diff = await page.evaluate(
    async ([a, b]) => {
      const load = (s) =>
        new Promise((res) => {
          const i = new Image();
          i.onload = () => res(i);
          i.src = "data:image/png;base64," + s;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const cv = document.createElement("canvas");
      cv.width = ia.width;
      cv.height = ia.height;
      const c = cv.getContext("2d");
      c.drawImage(ia, 0, 0);
      const da = c.getImageData(0, 0, cv.width, cv.height).data;
      c.clearRect(0, 0, cv.width, cv.height);
      c.drawImage(ib, 0, 0);
      const db = c.getImageData(0, 0, cv.width, cv.height).data;
      let changed = 0;
      for (let i = 0; i < da.length; i += 4) {
        if (
          Math.abs(da[i] - db[i]) +
            Math.abs(da[i + 1] - db[i + 1]) +
            Math.abs(da[i + 2] - db[i + 2]) >
          6
        )
          changed++;
      }
      return { changedPct: +((changed / (da.length / 4)) * 100).toFixed(2) };
    },
    [shot1.toString("base64"), shot2.toString("base64")],
  );

  console.log("HARDWARE-BRANCH TEST");
  console.log("  renderer seen by app :", info.rendererSeen);
  console.log("  canvas               :", JSON.stringify(info.canvas));
  console.log("  stars                :", info.stars, "| fallback:", info.fallback);
  console.log("  rAF count t1 -> t2   :", t1, "->", t2, "(delta", t2 - t1, ")");
  console.log("  frame1 pixels        :", JSON.stringify(p1));
  console.log("  frame2 pixels        :", JSON.stringify(p2));
  console.log("  frames differ        :", JSON.stringify(diff));
  console.log("  errors               :", errs.slice(0, 5));

  await browser.close();
})();
