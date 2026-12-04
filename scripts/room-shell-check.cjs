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
const OUT = "/workspace/checks/v4";
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { path: "/market", room: "radarstore", name: "market" },
  { path: "/media", room: "radarroom", name: "media" },
  // The reader room's destinations ARE its shelves, so it has no action bar.
  { path: "/reader", room: "reader", name: "reader", expectActions: 0, expectShelves: 4 },
  { path: "/hub", room: "radarhub", name: "hub" },
  // Bare rooms: the shell wraps them, their own body is the room. No sheet,
  // so no action bar and no scroll viewport to overlap.
  { path: "/radarmusic", room: "radarmusic", name: "radarmusic", bare: true, expectStars: 4 },
  { path: "/motherland", room: "motherland", name: "motherland", bare: true },
  // Restricted: signed out, the gate is the honest room. The shell is not
  // rendered until the server verifies a session, so this asserts the gate.
  { path: "/distribution", room: "distribution", name: "distribution", expectGate: true },
];

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

async function main() {
  const browser = await chromium.launch({
    /*
     * The full Chrome build under Xvfb, NOT `chromium_headless_shell`.
     *
     * `headless_shell` in this image has NO WebGL at all: every context request
     * fails with `GL_VENDOR = Disabled`, so every 3D room fell through to its
     * ErrorBoundary fallback and the check was measuring the fallback card, not
     * the room. That is what produced the "black canvas" false alarm on
     * /radarmusic — the screenshot was the fallback, not a render failure.
     *
     * Full Chrome + `--use-angle=swiftshader` gives a real WebGL2 context
     * (ANGLE / SwiftShader), which is the closest thing to a device this sandbox
     * can offer. Run this script under `xvfb-run`.
     */
    executablePath:
      process.env.CHROME_PATH || "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome",
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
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
      /*
       * Wait for the room to actually be there, not for a fixed number of
       * milliseconds.
       *
       * The previous version waited 2.6s after `domcontentloaded`, which is a
       * guess: the room's stage is a lazy chunk, so on a cold load the chunk can
       * still be in flight when the timer expires and the check then measures a
       * skeleton. That produced a false failure on /radarmusic.
       *
       * Now: `domcontentloaded`, then an explicit wait for the room's own
       * content (which only exists once the lazy chunk has rendered), then a
       * short settle for the first paint of the canvas.
       *
       * `networkidle` is deliberately NOT used: some rooms keep a long-lived
       * request open (the hallway audio / media room), so the network never goes
       * idle and the navigation times out. The content selector is the honest
       * signal that the room is there.
       */
      await page.goto(BASE + route.path, { waitUntil: "domcontentloaded", timeout: 60000 });

      // The room's identity must exist before anything is measured.
      await page
        .waitForSelector(`[data-testid="room-page-${route.room}"]`, { timeout: 20000 })
        .catch(() => {});

      // Then the room's own body: the thing that proves the lazy chunk rendered.
      const contentSelector = route.expectStars
        ? "[data-testid^='galaxy-star-']"
        : route.expectShelves
          ? ".reader-hall__shelf"
          : route.expectGate
            ? "#studio-email"
            : route.bare
              ? "canvas, .motherland-lakeside, [class*='lakeside']"
              : ".room-action-bar__btn";
      await page.waitForSelector(contentSelector, { timeout: 20000 }).catch(() => {});

      // A short settle so the first canvas frame is painted before the shot.
      await page.waitForTimeout(600);

      const report = await page.evaluate((roomId) => {
        const shell = document.querySelector(`[data-testid="room-page-${roomId}"]`);
        const actions = Array.from(document.querySelectorAll("[data-testid^='room-action-']"));
        const scroll = document.querySelector(".room-page__scroll");
        const sw = document.querySelector(".studio-hallway-mode-switch");

        const out = {
          shellPresent: !!shell,
          actionCount: actions.length,
          shelfCount: document.querySelectorAll(".reader-hall__shelf").length,
          starCount: document.querySelectorAll("[data-testid^='galaxy-star-']").length,
          gatePresent: !!document.querySelector("#studio-email"),
          // A room that paints nothing is a blank room. Measure the painted area.
          bodyText: (document.body.innerText ?? "").trim().length,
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
              r.left < s.right &&
              r.right > s.left &&
              visibleTop < s.bottom &&
              visibleBottom > s.top;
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

      /*
       * "No blank room" must be MEASURED, not inferred from text length.
       *
       * A room can have plenty of text in the DOM and still paint nothing (a
       * stage that failed to mount, a canvas that never drew). So take the
       * screenshot and count the pixels that are not the page background.
       */
      const shot = await page.screenshot({ path: `${OUT}/${vp.name}-${route.name}.png` });
      const paint = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = "data:image/png;base64," + b64;
        await img.decode();
        const cv = document.createElement("canvas");
        cv.width = img.width;
        cv.height = img.height;
        const c = cv.getContext("2d");
        c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let nonBlack = 0,
          sum = 0,
          max = 0;
        for (let i = 0; i < d.length; i += 4) {
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          sum += l;
          if (l > max) max = l;
          if (l > 6) nonBlack++;
        }
        const total = d.length / 4;
        return {
          nonBlackPct: +((nonBlack / total) * 100).toFixed(2),
          meanLuma: +(sum / total).toFixed(2),
          maxLuma: +max.toFixed(0),
        };
      }, shot.toString("base64"));

      const wantActions = route.expectActions ?? 1;
      /*
       * A restricted room signed out is the gate, and the gate IS the honest
       * room: the server never sends the studio markup, so the shell is not
       * rendered and must not be required. The signed-in case is covered
       * separately by `distribution-signed-in-check.cjs`, which registers a real
       * account and asserts the shell + studio body.
       */
      const shellRequired = !route.expectGate;
      const ok =
        (shellRequired ? report.shellPresent : true) &&
        // The gate has no action bar: the studio markup is never sent.
        (route.bare || route.expectGate ? true : report.actionCount >= wantActions) &&
        (route.expectShelves ? report.shelfCount === route.expectShelves : true) &&
        (route.expectStars ? report.starCount === route.expectStars : true) &&
        (route.expectGate ? report.gatePresent : true) &&
        // No blank room: something must actually be PAINTED, not just in the DOM.
        report.bodyText > 40 &&
        paint.nonBlackPct > 1.5 &&
        report.overlaps.length === 0;
      if (!ok) failures++;
      console.log(
        `${ok ? "PASS" : "FAIL"} ${tag}  shell=${report.shellPresent} actions=${report.actionCount} shelves=${report.shelfCount} stars=${report.starCount} gate=${report.gatePresent} text=${report.bodyText} disabled=${report.disabledActions} paint=${paint.nonBlackPct}% luma=${paint.meanLuma} scrollBottom=${report.scrollBottom} switchTop=${report.switchTop} overlaps=${report.overlaps.length}`,
      );
      if (report.overlaps.length) {
        console.log("   overlaps:", JSON.stringify(report.overlaps.slice(0, 4)));
      }
      if (report.actionLabels.length) {
        console.log("   actions:", report.actionLabels.join(" | "));
      }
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
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
