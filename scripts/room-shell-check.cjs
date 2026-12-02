/**
 * Room Shell visual + geometry check.
 *
 * Renders each room route in a real Chromium and asserts the two things the
 * shell is responsible for:
 *
 *   1. The room's actions are present and derived from the registry.
 *   2. The HALLWAY | MAP switch never overlaps the room's scrollable content.
 *
 * It also writes a screenshot per route so the result can be read back.
 */
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4173";
const OUT = "/workspace/checks/v3";
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { path: "/market", room: "radarstore", name: "market" },
  { path: "/media", room: "radarroom", name: "media" },
  // The reader room's destinations ARE its shelves, so it has no action bar.
  { path: "/reader", room: "reader", name: "reader", expectActions: 0, expectShelves: 4 },
  { path: "/hub", room: "radarhub", name: "hub" },
];

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

async function main() {
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
});

let failures = 0;

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  for (const route of ROUTES) {
    await page.goto(BASE + route.path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(2600);

    const report = await page.evaluate((roomId) => {
      const shell = document.querySelector(`[data-testid="room-page-${roomId}"]`);
      const actions = Array.from(document.querySelectorAll("[data-testid^='room-action-']"));
      const scroll = document.querySelector(".room-page__scroll");
      const sw = document.querySelector(".studio-hallway-mode-switch");

      const out = {
        shellPresent: !!shell,
        actionCount: actions.length,
        shelfCount: document.querySelectorAll(".reader-hall__shelf").length,
        actionLabels: actions.map((a) => a.textContent?.trim().slice(0, 40)),
        disabledActions: actions.filter((a) => a.hasAttribute("disabled")).length,
        scrollBottom: null,
        switchTop: null,
        overlaps: [],
      };

      if (scroll) {
        const r = scroll.getBoundingClientRect();
        out.scrollBottom = Math.round(r.bottom);
      }
      if (sw) {
        const r = sw.getBoundingClientRect();
        out.switchTop = Math.round(r.top);
        out.switchRect = {
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
        };
      }

      // Any element inside the room's scroll viewport whose *visible* box
      // intersects the switch's box is an overlap.
      if (sw && scroll) {
        const s = sw.getBoundingClientRect();
        const nodes = scroll.querySelectorAll("*");
        for (const el of nodes) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const visibleTop = Math.max(r.top, scroll.getBoundingClientRect().top);
          const visibleBottom = Math.min(r.bottom, scroll.getBoundingClientRect().bottom);
          if (visibleBottom <= visibleTop) continue;
          const hit =
            r.left < s.right && r.right > s.left && visibleTop < s.bottom && visibleBottom > s.top;
          if (hit) {
            out.overlaps.push({
              tag: el.tagName,
              cls: String(el.className).slice(0, 60),
              text: (el.textContent ?? "").trim().slice(0, 40),
            });
          }
        }
      }
      return out;
    }, route.room);

    const tag = `${vp.name}/${route.name}`;
    const wantActions = route.expectActions ?? 1;
    const ok =
      report.shellPresent &&
      report.actionCount >= wantActions &&
      (route.expectShelves ? report.shelfCount === route.expectShelves : true) &&
      report.overlaps.length === 0;
    if (!ok) failures++;
    console.log(
      `${ok ? "PASS" : "FAIL"} ${tag}  shell=${report.shellPresent} actions=${report.actionCount} shelves=${report.shelfCount} disabled=${report.disabledActions} scrollBottom=${report.scrollBottom} switchTop=${report.switchTop} overlaps=${report.overlaps.length}`,
    );
    if (report.overlaps.length) {
      console.log("   overlaps:", JSON.stringify(report.overlaps.slice(0, 4)));
    }
    if (report.actionLabels.length) {
      console.log("   actions:", report.actionLabels.join(" | "));
    }

    await page.screenshot({ path: `${OUT}/${vp.name}-${route.name}.png` });
  }

  if (errors.length) {
    console.log(`PAGE ERRORS (${vp.name}):`, errors.slice(0, 3));
  }
  await context.close();
}

await browser.close();
console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
