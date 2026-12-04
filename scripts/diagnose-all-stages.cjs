/**
 * Per-stage WebGL diagnosis for every three.js stage in the app.
 *
 * ONE STAGE PER PROCESS. The sandbox has ~3 GB and Chrome's renderer was
 * OOM-killed when several WebGL contexts were alive at once, which silently
 * produced "no canvas" results that looked like app bugs. Running one stage
 * per process keeps peak memory low and makes each result trustworthy.
 *
 * For each stage, on the WebGL-capable path, it reports:
 *   - whether a WebGL context was actually created, and which type
 *   - the renderer string the app itself sees
 *   - draw calls (instrumented on the real context) and rAF frame count
 *   - non-black pixel percentage measured INSIDE the canvas box
 *   - whether the stage animates (two frames differ)
 *   - whether the ErrorBoundary fallback is showing instead
 *
 * Then, on a forced no-WebGL path, whether the fallback degrades correctly.
 *
 * Usage:
 *   node scripts/diagnose-all-stages.cjs --list
 *   node scripts/diagnose-all-stages.cjs --stage=market --width=1280
 *   node scripts/diagnose-all-stages.cjs --stage=market --width=1280 --nowebgl
 *   node scripts/diagnose-all-stages.cjs --all          (spawns one process per case)
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const EXE = process.env.CHROME_PATH || "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = "/workspace/checks/v5/stages";
fs.mkdirSync(OUT, { recursive: true });

const INSTRUMENT = `
(() => {
  window.__gl = { contexts: 0, types: [], draws: 0, drawArrays: 0, drawElements: 0, clears: 0, errors: 0 };
  // Every WebGL context created, in order. The FIRST one is usually the
  // detectSoftwareWebGL() probe, which deliberately calls loseContext() — so
  // the harness must pick the real on-screen context, not the probe.
  window.__allCtx = [];
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = orig.call(this, type, attrs);
    if (ctx && /webgl/i.test(type)) {
      if (!ctx.__registered) {
        ctx.__registered = true;
        let renderer = "unavailable";
        try {
          const dbg = ctx.getExtension && ctx.getExtension("WEBGL_debug_renderer_info");
          renderer = dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER);
        } catch (e) { /* keep default */ }
        window.__allCtx.push({ ctx, canvas: this, type, renderer });
      }
      if (!ctx.__counted) {
        ctx.__counted = true;
        window.__gl.contexts++; window.__gl.types.push(type);
        const wrap = (n, b) => { const f = ctx[n]; if (typeof f !== "function") return;
          ctx[n] = function () { window.__gl.draws++; if (b) window.__gl[b]++; return f.apply(ctx, arguments); }; };
        wrap("drawArrays", "drawArrays"); wrap("drawElements", "drawElements"); wrap("clear", "clears");
        const ge = ctx.getError;
        if (typeof ge === "function") ctx.getError = function () { const e = ge.call(ctx); if (e) window.__gl.errors++; return e; };
      }
    }
    return ctx;
  };
  window.__raf = 0;
  const oraf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) {
    return oraf.call(window, function (t) { window.__raf++; return cb(t); });
  };
})();
`;

const KILL_WEBGL = `
(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    if (/webgl/i.test(type)) return null;
    return orig.call(this, type, attrs);
  };
})();
`;

const STAGES = {
  hallway: {
    name: "StudioHallway3D",
    route: "/",
    mount: "[data-testid='studio-hallway-canvas-mount']",
    // The hallway's ErrorBoundary lives in the route, not the component.
    fallback: null,
    fallbackText: "Studio Hallway Paused",
    settle: 6000,
  },
  market: {
    name: "RegistryRoomStage (/market)",
    route: "/market",
    mount: "[data-testid='registry-room-canvas']",
    stage: "[data-testid^='registry-room-stage-']",
    fallback: "[data-testid^='registry-room-fallback-']",
    settle: 6000,
  },
  media: {
    name: "RadarRoomGLStage (/media)",
    route: "/media",
    mount: "[data-testid='radarroom-gl-canvas']",
    stage: "[data-testid='radarroom-gl-stage']",
    fallback: "[data-testid='radarroom-gl-fallback']",
    settle: 6000,
  },
  radarmusic: {
    name: "RadarMusicUniverseStage (/radarmusic)",
    route: "/radarmusic",
    mount: "[data-testid='radarmusic-galaxy-canvas']",
    stage: "[data-testid='radarmusic-universe-stage']",
    // The fallback reuses the stage testid, so it is identified by its copy.
    fallback: null,
    fallbackText: "Unable to initialize the 3D celestial renderer",
    settle: 6000,
  },
  wing: {
    name: "WingPassage3D (hallway wing)",
    route: "/",
    mount: "[data-testid='wing-passage-gl-canvas']",
    stage: "[data-testid='wing-passage-gl']",
    fallback: "[data-testid='wing-passage-fallback']",
    settle: 6000,
    openWing: true,
  },
};

async function cdpShot(page, clip) {
  const client = await page.context().newCDPSession(page);
  try {
    // A clip keeps the capture to the canvas box. The hallway embeds a YouTube
    // iframe, and a full-viewport capture waits on that cross-origin frame
    // forever; clipping to the canvas avoids it entirely.
    // JPEG, not PNG. On the hallway (which embeds a YouTube iframe) a PNG
    // capture takes 10-12 s and often exceeds the timeout; JPEG returns in the
    // same window and decodes fine for pixel statistics.
    const params = { format: "jpeg", quality: 92, captureBeyondViewport: false };
    if (clip && clip.width > 0 && clip.height > 0) {
      params.clip = {
        x: Math.max(0, clip.x),
        y: Math.max(0, clip.y),
        width: clip.width,
        height: clip.height,
        scale: 1,
      };
    }
    const { data } = await client.send("Page.captureScreenshot", params);
    return Buffer.from(data, "base64");
  } finally {
    await client.detach().catch(() => {});
  }
}

async function pixelStats(page, buf, box) {
  return page.evaluate(
    async ([b64, crop]) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      const x = Math.max(0, Math.floor(crop ? crop.x : 0));
      const y = Math.max(0, Math.floor(crop ? crop.y : 0));
      const w = Math.min(img.width - x, Math.floor(crop ? crop.width : img.width));
      const h = Math.min(img.height - y, Math.floor(crop ? crop.height : img.height));
      if (w <= 0 || h <= 0) return { error: "empty crop", nonBlackPct: 0, box: { x, y, w, h } };
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      const c = cv.getContext("2d");
      c.drawImage(img, x, y, w, h, 0, 0, w, h);
      const d = c.getImageData(0, 0, w, h).data;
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
        box: { x, y, w, h },
      };
    },
    [buf.toString("base64"), box],
  );
}

async function frameDiff(page, a, b) {
  return page.evaluate(
    async ([sa, sb]) => {
      const load = (s) =>
        new Promise((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = "data:image/png;base64," + s;
        });
      const [ia, ib] = await Promise.all([load(sa), load(sb)]);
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
      return +((changed / (da.length / 4)) * 100).toFixed(2);
    },
    [a.toString("base64"), b.toString("base64")],
  );
}

// Click by text through the DOM. The hallway's chrome sits under the WebGL
// canvas and the floorplan panel scrolls, so Playwright's actionability check
// times out on elements that are perfectly clickable.
async function domClick(page, source) {
  return page.evaluate((src) => {
    const rx = new RegExp(src, "i");
    const el = [...document.querySelectorAll("button,[role='tab'],a")].find((b) =>
      rx.test((b.innerText || b.getAttribute("aria-label") || "").trim()),
    );
    if (!el) return false;
    el.scrollIntoView({ block: "center" });
    el.click();
    return true;
  }, source);
}

async function openWing(page, expectSel) {
  // The hallway boots asynchronously: wait for the LOADING state to clear and
  // for the stage canvas to exist, instead of guessing a fixed delay.
  await page
    .waitForFunction(
      () =>
        !/LOADING/i.test(document.body.innerText || "") &&
        document.querySelectorAll("canvas").length > 0,
      { timeout: 45000 },
    )
    .catch(() => {});

  if (!(await domClick(page, "^map$"))) throw new Error("MAP tab not found");
  await page.waitForSelector("[role='dialog']", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);

  if (!(await domClick(page, "open hallway")))
    throw new Error("wing door button not found in the floorplan map");

  // The wing is a lazy chunk. On the WebGL path its GL root appears; on the
  // no-WebGL path the ErrorBoundary replaces that root with the fallback, so
  // wait for whichever one this run expects.
  await page.waitForSelector(expectSel, { timeout: 30000 });
}

async function inspect(page, stage) {
  return page.evaluate(
    ({ mountSel, stageSel, fallbackSel }) => {
      const mount = document.querySelector(mountSel);
      // Pick the real on-screen context: attached to the document, not lost,
      // and with a non-zero box. The detectSoftwareWebGL() probe is detached
      // and deliberately lost, so it is excluded.
      const live = (window.__allCtx || []).filter((e) => {
        if (!e.canvas || !document.contains(e.canvas)) return false;
        try {
          if (e.ctx.isContextLost && e.ctx.isContextLost()) return false;
        } catch (err) {
          return false;
        }
        const r = e.canvas.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const chosen = live[live.length - 1] || null;
      const canvas = chosen ? chosen.canvas : mount ? mount.querySelector("canvas") : null;
      const gl = chosen ? chosen.ctx : null;
      let lost = null;
      if (gl && typeof gl.isContextLost === "function") {
        try {
          lost = gl.isContextLost();
        } catch (e) {
          lost = "err";
        }
      }
      const r = canvas ? canvas.getBoundingClientRect() : null;
      return {
        canvasFound: !!canvas,
        canvasBox: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null,
        canvasSize: canvas ? { w: canvas.width, h: canvas.height } : null,
        ctxType: chosen ? chosen.type : null,
        renderer: chosen ? chosen.renderer : null,
        contextLost: lost,
        contextsCreated: (window.__allCtx || []).length,
        mountFound: !!mount,
        stageFound: stageSel ? !!document.querySelector(stageSel) : null,
        fallbackVisible: fallbackSel ? !!document.querySelector(fallbackSel) : false,
        docText: (document.body.innerText || "").length,
      };
    },
    { mountSel: stage.mount, stageSel: stage.stage || null, fallbackSel: stage.fallback },
  );
}

const withTimeout = (p, ms, label) =>
  Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(new Error("timeout: " + label)), ms)),
  ]);

const LAUNCH = {
  executablePath: EXE,
  headless: false,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-extensions",
    "--disable-background-networking",
    "--js-flags=--max-old-space-size=512",
  ],
};

async function runOne(key, width, nowebgl) {
  const stage = STAGES[key];
  const viewport = { width, height: width > 500 ? 800 : 844 };
  const browser = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 180)));
  page.on("console", (m) => {
    if (m.type() === "error") errs.push("C:" + m.text().slice(0, 180));
  });
  await page.addInitScript(nowebgl ? KILL_WEBGL : INSTRUMENT);

  try {
    await page.goto(BASE + stage.route, { waitUntil: "domcontentloaded", timeout: 40000 });
    if (stage.openWing) await openWing(page, nowebgl ? stage.fallback : stage.stage);
    await page.waitForSelector(stage.mount, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(stage.settle);

    // Some stages remount their canvas (the universe rebuilds after its
    // software-WebGL detection). Wait until a LIVE, on-screen context exists
    // before inspecting, instead of sampling mid-remount.
    if (!nowebgl) {
      await page
        .waitForFunction(
          () =>
            (window.__allCtx || []).some((e) => {
              if (!e.canvas || !document.contains(e.canvas)) return false;
              try {
                if (e.ctx.isContextLost && e.ctx.isContextLost()) return false;
              } catch {
                return false;
              }
              const r = e.canvas.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            }),
          { timeout: 20000 },
        )
        .catch(() => {});
    }

    const info = await inspect(page, stage);

    if (nowebgl) {
      const shot = await withTimeout(cdpShot(page, info.canvasBox), 45000, "shot");
      const tag = `nowebgl-${key}-${width}`;
      fs.writeFileSync(path.join(OUT, tag + ".png"), shot);
      const px = await pixelStats(page, shot, null);
      const fbProbe = await page.evaluate(
        ({ sel, marker }) => {
          const body = (document.body.innerText || "").replace(/\s+/g, " ");
          // Case-insensitive: the hallway's boundary copy is rendered uppercase
          // through CSS text-transform, and innerText reflects that.
          const byText = marker ? body.toLowerCase().includes(marker.toLowerCase()) : false;
          const fb = sel ? document.querySelector(sel) : null;
          return {
            visible: !!fb || byText,
            text: fb
              ? (fb.innerText || "").trim().replace(/\s+/g, " ").slice(0, 160)
              : byText
                ? marker + " (found in page text)"
                : null,
          };
        },
        { sel: stage.fallback, marker: stage.fallbackText || null },
      );
      return {
        mode: "nowebgl",
        stage: stage.name,
        viewport: `${viewport.width}x${viewport.height}`,
        fallbackVisible: fbProbe.visible,
        fallbackText: fbProbe.text,
        mountPresent: info.mountFound,
        docText: info.docText,
        nonBlackPct: px.nonBlackPct,
        errors: errs.slice(0, 3),
        shot: tag + ".png",
      };
    }

    const t1 = await page.evaluate(() => ({ raf: window.__raf, gl: { ...window.__gl } }));
    const shot1 = await withTimeout(cdpShot(page, info.canvasBox), 45000, "shot1");
    const p1 = await pixelStats(page, shot1, null);
    await page.waitForTimeout(2200);
    const t2 = await page.evaluate(() => ({ raf: window.__raf, gl: { ...window.__gl } }));
    const shot2 = await withTimeout(cdpShot(page, info.canvasBox), 45000, "shot2");
    const p2 = await pixelStats(page, shot2, null);
    const diff = await frameDiff(page, shot1, shot2);

    const tag = `${key}-${width}`;
    fs.writeFileSync(path.join(OUT, tag + ".png"), shot2);

    const pass =
      info.canvasFound &&
      !!info.ctxType &&
      info.contextLost === false &&
      p2.nonBlackPct > 1 &&
      !info.fallbackVisible;

    return {
      mode: "webgl",
      stage: stage.name,
      viewport: `${viewport.width}x${viewport.height}`,
      pass,
      ctxType: info.ctxType,
      renderer: info.renderer,
      canvasSize: info.canvasSize,
      canvasBox: p2.box || info.canvasBox,
      contextLost: info.contextLost,
      drawsTotal: t2.gl.draws,
      drawsDelta: t2.gl.draws - t1.gl.draws,
      rafDelta: t2.raf - t1.raf,
      nonBlackPct: p2.nonBlackPct,
      meanLuma: p2.meanLuma,
      maxLuma: p2.maxLuma,
      animates: diff > 0.05,
      frameDiffPct: diff,
      fallbackVisible: info.fallbackVisible,
      glErrors: t2.gl.errors,
      errors: errs.slice(0, 3),
      shot: tag + ".png",
    };
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

/* ---------- orchestrator ---------- */
const args = process.argv.slice(2);
const getArg = (n) => {
  const a = args.find((x) => x.startsWith("--" + n + "="));
  return a ? a.split("=")[1] : null;
};

if (args.includes("--list")) {
  console.log(Object.keys(STAGES).join("\n"));
  process.exit(0);
}

if (args.includes("--all")) {
  const cases = [];
  for (const key of Object.keys(STAGES)) {
    for (const w of [1280, 390]) cases.push({ key, w, nowebgl: false });
    cases.push({ key, w: 1280, nowebgl: true });
  }
  const results = [];
  for (const c of cases) {
    const argv = ["scripts/diagnose-all-stages.cjs", `--stage=${c.key}`, `--width=${c.w}`];
    if (c.nowebgl) argv.push("--nowebgl");
    const r = spawnSync("xvfb-run", ["-a", "node", ...argv], {
      cwd: process.cwd(),
      encoding: "utf8",
      timeout: 180000,
      env: { ...process.env },
    });
    const line = (r.stdout || "").split("\n").find((l) => l.startsWith("RESULT "));
    if (line) {
      const obj = JSON.parse(line.slice(7));
      results.push(obj);
      if (obj.mode === "webgl") {
        console.log(
          `${obj.pass ? "PASS" : "FAIL"} ${obj.stage} @${obj.viewport} | ctx=${obj.ctxType} draws=${obj.drawsTotal}(+${obj.drawsDelta}) raf+${obj.rafDelta} painted=${obj.nonBlackPct}% anim=${obj.animates}(${obj.frameDiffPct}%) fb=${obj.fallbackVisible}`,
        );
      } else {
        console.log(
          `NOWEBGL ${obj.stage} | fallback=${obj.fallbackVisible} text="${(obj.fallbackText || "").slice(0, 60)}"`,
        );
      }
    } else {
      console.log(
        `ERROR ${c.key}@${c.w}${c.nowebgl ? " nowebgl" : ""} | ${(r.stderr || "").split("\n").slice(-3).join(" ").slice(0, 200)}`,
      );
    }
  }
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
  const w = results.filter((r) => r.mode === "webgl");
  const n = results.filter((r) => r.mode === "nowebgl");
  console.log(`\n=== WEBGL PATH: ${w.filter((r) => r.pass).length}/${w.length} PASS ===`);
  console.log(
    `=== NO-WEBGL: ${n.filter((r) => r.fallbackVisible).length}/${n.length} fallbacks visible ===`,
  );
  process.exit(0);
}

const stageKey = getArg("stage");
const width = parseInt(getArg("width") || "1280", 10);
const nowebgl = args.includes("--nowebgl");

if (!stageKey || !STAGES[stageKey]) {
  console.error(
    "usage: --stage=<" +
      Object.keys(STAGES).join("|") +
      "> --width=1280 [--nowebgl] | --all | --list",
  );
  process.exit(2);
}

runOne(stageKey, width, nowebgl)
  .then((r) => {
    console.log("RESULT " + JSON.stringify(r));
    process.exit(0);
  })
  .catch((e) => {
    console.log(
      "RESULT " +
        JSON.stringify({
          mode: nowebgl ? "nowebgl" : "webgl",
          stage: STAGES[stageKey].name,
          viewport: `${width}`,
          pass: false,
          error: String(e).slice(0, 300),
        }),
    );
    process.exit(0);
  });
