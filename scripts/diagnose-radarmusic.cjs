/**
 * Definitive diagnosis of /radarmusic's canvas, run on a rendering path that
 * PROVABLY has working WebGL (full Chrome under Xvfb, ANGLE/SwiftShader).
 *
 * Evidence collected:
 *   1. WebGL context type + UNMASKED_RENDERER (which GPU path is live)
 *   2. Instrumented draw-call / frame / program counters (is three.js issuing GL work)
 *   3. gl.readPixels straight from the live context after a real frame
 *   4. Screenshot pixel analysis of the canvas region and the full page
 *   5. A known-good control scene in the SAME browser (can this path paint at all)
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const EXE = process.env.CHROME_PATH || "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const URL = process.env.TARGET_URL || "http://127.0.0.1:4173/radarmusic";
const OUT = "/workspace/checks/v4/diag";
fs.mkdirSync(OUT, { recursive: true });

const INSTRUMENT = `
(() => {
  const stats = { contexts: [], drawCalls: 0, drawArrays: 0, drawElements: 0,
                  clearCalls: 0, frames: 0, programs: 0, errors: [] };
  window.__glStats = stats;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (ctx && /webgl/i.test(type) && !ctx.__instrumented) {
      ctx.__instrumented = true;
      try {
        const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
        stats.contexts.push({
          type,
          vendor: dbg ? ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : ctx.getParameter(ctx.VENDOR),
          renderer: dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
          version: ctx.getParameter(ctx.VERSION),
          canvas: { w: this.width, h: this.height },
        });
      } catch (e) { stats.errors.push("ctxinfo:" + e.message); }
      const wrap = (name, key) => {
        const orig = ctx[name];
        if (typeof orig !== "function") return;
        ctx[name] = function (...a) { stats[key]++; stats.drawCalls++; return orig.apply(this, a); };
      };
      wrap("drawArrays", "drawArrays");
      wrap("drawElements", "drawElements");
      wrap("drawArraysInstanced", "drawArrays");
      wrap("drawElementsInstanced", "drawElements");
      const oc = ctx.clear;
      ctx.clear = function (...a) { stats.clearCalls++; return oc.apply(this, a); };
      const ol = ctx.linkProgram;
      ctx.linkProgram = function (...a) { stats.programs++; return ol.apply(this, a); };
    }
    return ctx;
  };
  const oraf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) {
    return oraf.call(window, function (t) { stats.frames++; return cb(t); });
  };
})();
`;

const CONTROL_HTML = `<!doctype html><html><body style="margin:0;background:#000">
<canvas id="c" width="400" height="300"></canvas><script>
const c=document.getElementById('c');const gl=c.getContext('webgl2')||c.getContext('webgl');
if(gl){gl.clearColor(1,0,0.5,1);gl.clear(gl.COLOR_BUFFER_BIT);window.__controlOk=true;}else{window.__controlOk=false;}
</script></body></html>`;

async function pixelStats(page, pngBuffer) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.width;
    cv.height = img.height;
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let nonBlack = 0,
      sum = 0,
      maxL = 0,
      coloured = 0;
    const hist = {};
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i],
        g = d[i + 1],
        b = d[i + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += l;
      if (l > maxL) maxL = l;
      if (l > 6) nonBlack++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 12) coloured++;
      const key = `${r >> 5},${g >> 5},${b >> 5}`;
      hist[key] = (hist[key] || 0) + 1;
    }
    const total = d.length / 4;
    return {
      w: cv.width,
      h: cv.height,
      nonBlackPct: +((nonBlack / total) * 100).toFixed(2),
      colouredPct: +((coloured / total) * 100).toFixed(2),
      meanLuma: +(sum / total).toFixed(2),
      maxLuma: +maxL.toFixed(1),
      topBuckets: Object.entries(hist)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, v]) => ({ rgb5: k, pct: +((v / total) * 100).toFixed(1) })),
    };
  }, pngBuffer.toString("base64"));
}

async function run(label, args, viewport) {
  const browser = await chromium.launch({ executablePath: EXE, headless: false, args });
  const page = await browser.newPage({ viewport });
  const logs = [];
  page.on("console", (m) => {
    if (m.type() === "error") logs.push(`[error] ${m.text().slice(0, 220)}`);
  });
  page.on("pageerror", (e) => logs.push(`[pageerror] ${String(e).slice(0, 260)}`));
  await page.addInitScript(INSTRUMENT);

  const result = { label, viewport };

  // CONTROL
  await page.setContent(CONTROL_HTML, { waitUntil: "load" });
  await page.waitForTimeout(400);
  const cshot = await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 300 } });
  fs.writeFileSync(path.join(OUT, `${label}-control.png`), cshot);
  result.control = {
    glOk: await page.evaluate(() => window.__controlOk === true),
    pixels: await pixelStats(page, cshot),
  };

  // REAL PAGE
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page
    .waitForSelector("[data-testid='radarmusic-universe-stage']", { timeout: 25000 })
    .catch(() => {});
  await page.waitForTimeout(6000);

  result.gl = await page.evaluate(() => {
    const s = window.__glStats || {};
    const c =
      document.querySelector("[data-testid='radarmusic-galaxy-canvas'] canvas") ||
      document.querySelector("canvas");
    let live = null;
    if (c) {
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (gl) {
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        live = {
          type: gl instanceof WebGL2RenderingContext ? "webgl2" : "webgl1",
          renderer: dbg
            ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
            : gl.getParameter(gl.RENDERER),
          isContextLost: gl.isContextLost(),
          drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        };
      }
    }
    return {
      contexts: s.contexts || [],
      drawCalls: s.drawCalls || 0,
      drawArrays: s.drawArrays || 0,
      drawElements: s.drawElements || 0,
      clearCalls: s.clearCalls || 0,
      frames: s.frames || 0,
      programs: s.programs || 0,
      glErrors: (s.errors || []).slice(0, 5),
      canvas: c ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight } : null,
      live,
      stars: document.querySelectorAll("[data-testid^='galaxy-star-']").length,
      starText: Array.from(document.querySelectorAll("[data-testid^='galaxy-star-']")).map((e) =>
        e.textContent.trim(),
      ),
      fallbackShown: !!document
        .querySelector("[data-testid='radarmusic-universe-stage']")
        ?.textContent?.includes("Unable to initialize"),
    };
  });

  const canvasEl = await page.$("[data-testid='radarmusic-galaxy-canvas'] canvas");
  if (canvasEl) {
    const shot = await canvasEl.screenshot();
    fs.writeFileSync(path.join(OUT, `${label}-canvas.png`), shot);
    result.canvasPixels = await pixelStats(page, shot);
  }
  const full = await page.screenshot();
  fs.writeFileSync(path.join(OUT, `${label}-full.png`), full);
  result.fullPixels = await pixelStats(page, full);

  result.readPixels = await page.evaluate(() => {
    const c =
      document.querySelector("[data-testid='radarmusic-galaxy-canvas'] canvas") ||
      document.querySelector("canvas");
    if (!c) return "no-canvas";
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return "no-gl";
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    const buf = new Uint8Array(4 * 64);
    gl.readPixels(
      Math.floor(w / 2) - 4,
      Math.floor(h / 2) - 4,
      8,
      8,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      buf,
    );
    let nonBlack = 0,
      max = 0;
    for (let i = 0; i < buf.length; i += 4) {
      const l = buf[i] + buf[i + 1] + buf[i + 2];
      if (l > 8) nonBlack++;
      if (l > max) max = l;
    }
    return { sampled: 64, nonBlack, maxSum: max, first16: Array.from(buf.slice(0, 16)) };
  });

  result.logs = logs.slice(0, 10);
  await browser.close();
  return result;
}

(async () => {
  const runs = [];
  runs.push(
    await run(
      "desktop",
      [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
      { width: 1280, height: 800 },
    ),
  );
  runs.push(
    await run(
      "mobile",
      [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
      { width: 390, height: 844 },
    ),
  );

  fs.writeFileSync(path.join(OUT, "diagnosis.json"), JSON.stringify(runs, null, 2));

  for (const r of runs) {
    console.log("\n" + "=".repeat(72));
    console.log("RUN:", r.label, JSON.stringify(r.viewport));
    console.log(
      "  CONTROL : glOk",
      r.control.glOk,
      "| nonBlack%",
      r.control.pixels.nonBlackPct,
      "| maxLuma",
      r.control.pixels.maxLuma,
    );
    console.log("  CONTEXT :", JSON.stringify(r.gl.contexts[0] || null));
    console.log("  LIVE    :", JSON.stringify(r.gl.live));
    console.log(
      "  DRAWS   :",
      r.gl.drawCalls,
      "(arrays",
      r.gl.drawArrays,
      "/ elements",
      r.gl.drawElements,
      ") clears",
      r.gl.clearCalls,
      "frames",
      r.gl.frames,
      "programs",
      r.gl.programs,
    );
    console.log("  GLERR   :", JSON.stringify(r.gl.glErrors));
    console.log(
      "  CANVAS  :",
      JSON.stringify(r.gl.canvas),
      "| stars",
      r.gl.stars,
      JSON.stringify(r.gl.starText),
    );
    console.log("  FALLBACK:", r.gl.fallbackShown);
    console.log("  CANVAS PIXELS:", JSON.stringify(r.canvasPixels));
    console.log("  FULL   PIXELS:", JSON.stringify(r.fullPixels));
    console.log("  READPIX :", JSON.stringify(r.readPixels));
    console.log("  LOGS    :", r.logs.join(" | ").slice(0, 400));
  }
})();
