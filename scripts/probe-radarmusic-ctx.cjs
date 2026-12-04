const { chromium } = require("playwright");
const EXE = "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const BASE = "http://127.0.0.1:3000";

const INSTRUMENT = `(() => {
  window.__allCtx = [];
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = orig.call(this, type, attrs);
    if (ctx && /webgl/i.test(type) && !ctx.__registered) {
      ctx.__registered = true;
      window.__allCtx.push({ canvas: this, type, cls: this.className, w: this.width, h: this.height });
    }
    return ctx;
  };
})();`;

(async () => {
  const b = await chromium.launch({
    executablePath: EXE,
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.addInitScript(INSTRUMENT);
  await p.goto(BASE + "/radarmusic", { waitUntil: "domcontentloaded", timeout: 40000 });
  await p.waitForTimeout(12000);
  const r = await p.evaluate(() => ({
    allCtx: (window.__allCtx || []).map((c) => ({
      type: c.type,
      cls: String(c.cls).slice(0, 60),
      w: c.w,
      h: c.h,
      inDoc: document.contains(c.canvas),
      box: (() => {
        const b = c.canvas.getBoundingClientRect();
        return { w: b.width, h: b.height };
      })(),
    })),
    canvasesInDom: [...document.querySelectorAll("canvas")].map((c) => ({
      cls: String(c.className).slice(0, 60),
      w: c.width,
      h: c.height,
      style: String(c.style.cssText).slice(0, 80),
    })),
  }));
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
