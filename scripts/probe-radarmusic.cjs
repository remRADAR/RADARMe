const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell",
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const logs = [];
  p.on("console", (m) => logs.push(`[${m.type()}] ${m.text().slice(0, 200)}`));
  p.on("pageerror", (e) => logs.push(`[pageerror] ${String(e).slice(0, 300)}`));
  await p.goto("http://127.0.0.1:4173/radarmusic", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(6000);
  const info = await p.evaluate(() => {
    const c = document.querySelector("canvas");
    const stars = Array.from(document.querySelectorAll("[data-testid^='galaxy-star-']"));
    return {
      canvas: c ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight } : null,
      starCount: stars.length,
      starText: stars.map((s) => s.textContent.trim().slice(0, 30)),
      starRects: stars.map((s) => {
        const r = s.getBoundingClientRect();
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      }),
      stageHtml: (document.querySelector(".room-page__stage")?.innerHTML ?? "").slice(0, 300),
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });
  console.log(JSON.stringify(info, null, 2));
  await p.screenshot({ path: "/workspace/checks/v4/probe-radarmusic-6s.png" });
  const px = await p.evaluate(() => {
    const c = document.querySelector("canvas");
    if (!c) return null;
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return "no-gl";
    const buf = new Uint8Array(4 * 16);
    gl.readPixels(600, 400, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return Array.from(buf.slice(0, 16));
  });
  console.log("PIXELS:", JSON.stringify(px));
  console.log("--- LOGS ---");
  console.log(logs.slice(0, 25).join("\n"));
  await b.close();
})();
