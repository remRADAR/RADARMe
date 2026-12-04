/**
 * Tests the REAL no-WebGL path: what does a user on a device without WebGL see?
 *
 * The stage has an ErrorBoundary fallback with a readable card and four
 * destination links. This checks whether that fallback is actually VISIBLE
 * (not just present in the DOM) when WebGL cannot be created.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const EXE = process.env.CHROME_PATH || "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const URL = process.env.TARGET_URL || "http://127.0.0.1:4173/radarmusic";
const OUT = "/workspace/checks/v4/diag";
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-software-rasterizer",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") errs.push("C:" + m.text().slice(0, 160));
  });

  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page
    .waitForSelector("[data-testid='radarmusic-universe-stage']", { timeout: 25000 })
    .catch(() => {});
  await page.waitForTimeout(4000);

  const info = await page.evaluate(() => {
    const stage = document.querySelector("[data-testid='radarmusic-universe-stage']");
    const card = stage && stage.querySelector("div");
    const links = stage ? Array.from(stage.querySelectorAll("a")) : [];
    const cs = card ? getComputedStyle(card) : null;
    const r = card ? card.getBoundingClientRect() : null;
    return {
      stagePresent: !!stage,
      stageText: stage ? stage.textContent.trim().slice(0, 200) : null,
      cardRect: r
        ? {
            x: Math.round(r.x),
            y: Math.round(r.y),
            w: Math.round(r.width),
            h: Math.round(r.height),
          }
        : null,
      cardOpacity: cs ? cs.opacity : null,
      cardVisibility: cs ? cs.visibility : null,
      cardDisplay: cs ? cs.display : null,
      cardBg: cs ? cs.backgroundColor : null,
      cardColor: cs ? cs.color : null,
      linkCount: links.length,
      linkTexts: links.map((a) => a.textContent.trim()),
      stageZ: stage ? getComputedStyle(stage).zIndex : null,
      stageOpacity: stage ? getComputedStyle(stage).opacity : null,
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });

  const shot = await page.screenshot();
  fs.writeFileSync(path.join(OUT, "no-webgl.png"), shot);

  const px = await page.evaluate(async (b64) => {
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
  }, shot.toString("base64"));

  console.log("NO-WEBGL PATH");
  console.log(JSON.stringify(info, null, 2));
  console.log("PIXELS:", JSON.stringify(px));
  console.log("ERRORS:", errs.slice(0, 4));

  await browser.close();
})();
