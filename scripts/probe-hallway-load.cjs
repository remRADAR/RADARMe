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
  const logs = [];
  p.on("pageerror", (e) => logs.push("PAGEERROR: " + String(e).slice(0, 300)));
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      logs.push(m.type() + ": " + m.text().slice(0, 300));
  });
  p.on("requestfailed", (r) =>
    logs.push("REQFAIL: " + r.url().slice(0, 140) + " " + (r.failure() || {}).errorText),
  );

  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 40000 });
  for (const t of [3000, 6000, 10000, 15000, 20000]) {
    await p.waitForTimeout(
      t === 3000
        ? 3000
        : t - (t === 6000 ? 3000 : t === 10000 ? 6000 : t === 15000 ? 10000 : 15000),
    );
    const s = await p.evaluate(() => ({
      bodyLen: (document.body.innerText || "").length,
      head: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 160),
      canvases: document.querySelectorAll("canvas").length,
      mapTab: !!document.querySelector("[data-testid='hallway-map-tab']"),
      mapPanel: !!document.querySelector("[data-testid='hallway-map-panel']"),
      loading: /LOADING/i.test(document.body.innerText || ""),
    }));
    console.log("T+" + t, JSON.stringify(s));
  }
  console.log("--- LOGS ---");
  console.log(logs.slice(0, 25).join("\n"));
  await b.close();
})();
