/**
 * Visual check capture for the room sheets.
 *
 * Renders the room routes in a real Chromium, in both device colour schemes
 * (the app's theme mode defaults to "system"), and writes full-viewport
 * screenshots so the contrast and the HALLWAY | MAP clearance can be read
 * back. Not part of the app build.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.CHECK_BASE ?? "http://127.0.0.1:4173";
const OUT = process.env.CHECK_OUT ?? "/workspace/checks";
const routes = (process.env.CHECK_ROUTES ?? "/market,/media,/reader").split(",");
const schemes = (process.env.CHECK_SCHEMES ?? "light,dark").split(",");
const viewports = [
  { name: "desktop", width: 1280, height: 577 },
  { name: "mobile", width: 390, height: 844 },
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
});

for (const scheme of schemes) {
  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      colorScheme: scheme,
    });
    const page = await context.newPage();
    for (const route of routes) {
      const slug = route.replace(/\//g, "_") || "_root";
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      // Let the room sheet's mount transition settle.
      await page.waitForTimeout(4500);
      const file = `${OUT}/fix2_${scheme}_${vp.name}${slug}.png`;
      await page.screenshot({ path: file });
      console.log("wrote", file);
    }
    await context.close();
  }
}

await browser.close();
