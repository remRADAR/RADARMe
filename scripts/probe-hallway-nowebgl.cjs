const { chromium } = require("playwright");
const EXE = "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const BASE = "http://127.0.0.1:3000";
const KILL = `(() => { const o = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(t,a){ if(/webgl/i.test(t)) return null; return o.call(this,t,a); }; })();`;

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
  await p.addInitScript(KILL);
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 40000 });
  await p.waitForTimeout(14000);
  const r = await p.evaluate(() => ({
    text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 600),
    len: (document.body.innerText || "").length,
    paused: /Studio Hallway Paused/i.test(document.body.innerText || ""),
    canvases: document.querySelectorAll("canvas").length,
    mount: !!document.querySelector("[data-testid='studio-hallway-canvas-mount']"),
  }));
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
