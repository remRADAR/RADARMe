const { chromium } = require("playwright");
const EXE = "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const BASE = "http://127.0.0.1:3000";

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
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 40000 });
  await p.waitForTimeout(12000);
  console.log("ready", await p.evaluate(() => document.querySelectorAll("canvas").length));

  const client = await ctx.newCDPSession(p);

  const tryIt = async (label, params) => {
    const t0 = Date.now();
    try {
      const r = await Promise.race([
        client.send("Page.captureScreenshot", params),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000)),
      ]);
      console.log(label, "OK", Date.now() - t0, "ms", r.data.length);
    } catch (e) {
      console.log(label, "FAIL", Date.now() - t0, "ms", String(e).slice(0, 80));
    }
  };

  await tryIt("clip+fromSurface", {
    format: "png",
    clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 },
    fromSurface: true,
  });
  await tryIt("clip+noSurface", {
    format: "png",
    clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 },
    fromSurface: false,
  });
  await tryIt("jpeg+clip", {
    format: "jpeg",
    quality: 80,
    clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 },
  });

  // Playwright's own screenshot with a clip
  const t0 = Date.now();
  try {
    const buf = await Promise.race([
      p.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 800 }, timeout: 12000 }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 13000)),
    ]);
    console.log("pw-clip OK", Date.now() - t0, "ms", buf.length);
  } catch (e) {
    console.log("pw-clip FAIL", Date.now() - t0, String(e).slice(0, 80));
  }

  await b.close();
})();
