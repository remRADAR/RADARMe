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
  const errs = [];
  p.on("console", (m) => {
    if (m.type() === "error") errs.push(m.text().slice(0, 220));
  });
  p.on("requestfailed", (r) => errs.push("REQFAIL " + r.url().slice(0, 120)));

  await p.goto(BASE + "/market", { waitUntil: "domcontentloaded", timeout: 40000 });
  await p.waitForTimeout(12000);

  const res = await p.evaluate(async () => {
    const urls = [
      "/media/brand/tickers/rem.png",
      "/media/brand/tickers/remradar.png",
      "/media/brand/tickers/stayaktiv.png",
    ];
    const out = [];
    for (const u of urls) {
      const r = await fetch(u);
      out.push({
        u,
        status: r.status,
        type: r.headers.get("content-type"),
        len: (await r.blob()).size,
      });
    }
    return out;
  });
  console.log("ASSETS", JSON.stringify(res, null, 1));
  console.log(
    "CORS/ERRORS",
    JSON.stringify(
      errs.filter((e) => /cors|radarcharts|REQFAIL/i.test(e)),
      null,
      1,
    ),
  );
  console.log("ALL_ERRORS", JSON.stringify(errs.slice(0, 6), null, 1));
  await b.close();
})();
