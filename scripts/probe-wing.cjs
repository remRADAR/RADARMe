const { chromium } = require("playwright");
const EXE = "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome";
const BASE = "http://127.0.0.1:3000";

const domClick = (p, re) =>
  p.evaluate((src) => {
    const rx = new RegExp(src, "i");
    const el = [...document.querySelectorAll("button,[role='tab'],a")].find((b) =>
      rx.test((b.innerText || b.getAttribute("aria-label") || "").trim()),
    );
    if (!el) return { ok: false };
    el.scrollIntoView({ block: "center" });
    el.click();
    return { ok: true, text: (el.innerText || el.getAttribute("aria-label") || "").trim() };
  }, re.source);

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
  p.on("pageerror", (e) => console.log("PAGEERROR:", String(e).slice(0, 200)));

  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 40000 });
  await p.waitForTimeout(12000);
  console.log(
    "booted",
    JSON.stringify(
      await p.evaluate(() => ({
        canvases: document.querySelectorAll("canvas").length,
        loading: /LOADING/i.test(document.body.innerText || ""),
      })),
    ),
  );

  console.log("MAPTAB", JSON.stringify(await domClick(p, /^map$/)));
  await p.waitForTimeout(3000);

  const map = await p.evaluate(() => {
    const dlg = document.querySelector("[role='dialog']");
    const btns = [...document.querySelectorAll("button")].map((b) =>
      (b.innerText || "").trim().replace(/\s+/g, " "),
    );
    return {
      dialog: !!dlg,
      dialogText: dlg ? (dlg.innerText || "").replace(/\s+/g, " ").slice(0, 240) : null,
      wingBtns: btns.filter((t) => /open hallway/i.test(t)),
      articles: document.querySelectorAll("article").length,
    };
  });
  console.log("MAP", JSON.stringify(map, null, 1));

  console.log("WING", JSON.stringify(await domClick(p, /open hallway/)));
  await p.waitForTimeout(7000);

  const after = await p.evaluate(() => ({
    wingRoot: !!document.querySelector("[data-testid='wing-passage-gl']"),
    wingCanvas: !!document.querySelector("[data-testid='wing-passage-gl-canvas']"),
    wingFallback: !!document.querySelector("[data-testid='wing-passage-fallback']"),
    dialog: !!document.querySelector("[role='dialog']"),
    canvases: document.querySelectorAll("canvas").length,
    bodyLen: (document.body.innerText || "").length,
    head: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 200),
  }));
  console.log("AFTER", JSON.stringify(after, null, 1));
  await b.close();
})();
