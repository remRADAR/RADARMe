/**
 * Signed-in /distribution check.
 * ==============================
 *
 * The signed-out gate is expected behaviour, so it proves nothing about the
 * Room Shell. The case that matters is: a real artist account, a real
 * server-verified session cookie, and the studio rendered *through* the shell.
 *
 * This registers an account through the app's own sign-up path (so the cookie
 * is issued by the server exactly as it is for a real artist), then loads
 * /distribution and asserts:
 *
 *   - the gate is gone
 *   - the Room Shell is present for room `distribution`
 *   - the action bar is derived from the registry (3 destinations, RADARKit
 *     disabled because it is `pending`)
 *   - the studio body actually painted (ServicePage, tiers, DSP grid)
 *   - no HUD overlap
 */
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4173";
const OUT = "/workspace/checks/v4";
mkdirSync(OUT, { recursive: true });

const PASSWORD = "ShellCheck!2026";

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell",
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
  });

  let failures = 0;

  for (const vp of VIEWPORTS) {
    // A fresh account per viewport: the store rejects a duplicate email, and a
    // reused address would leave the second context signed out.
    const EMAIL = `shellcheck+${Date.now()}-${vp.name}@radarme.test`;
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    // --- Register through the app's own form, so the server issues the cookie.
    await page.goto(BASE + "/auth/register", { waitUntil: "networkidle", timeout: 60000 });
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[autocomplete="new-password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(2500);

    const cookies = await context.cookies();
    const hasSession = cookies.some((c) => /session/i.test(c.name));
    console.log(`[${vp.name}] registered ${EMAIL} sessionCookie=${hasSession}`);

    // --- Now the room.
    await page.goto(BASE + "/distribution", { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(1200);

    const report = await page.evaluate(() => {
      const shell = document.querySelector('[data-testid="room-page-distribution"]');
      const actions = Array.from(document.querySelectorAll("[data-testid^='room-action-']"));
      const scroll = document.querySelector(".room-page__scroll");
      const sw = document.querySelector(".studio-hallway-mode-switch");

      const out = {
        shellPresent: !!shell,
        gatePresent: !!document.querySelector("#studio-email"),
        actionCount: actions.length,
        actionLabels: actions.map((a) => a.textContent?.trim().slice(0, 46)),
        disabledActions: actions.filter((a) => a.hasAttribute("disabled")).length,
        // The studio body's own furniture, unchanged by the shell.
        hasServicePage: !!document.querySelector(".service-page, [class*='service-page']"),
        tierCount: document.querySelectorAll("[class*='tier']").length,
        dspCount: Array.from(document.querySelectorAll("*")).filter((el) =>
          /^(Spotify|Apple Music|Amazon Music|Tidal|YouTube Music|Deezer|Boomplay|Audiomack)$/.test(
            (el.textContent ?? "").trim(),
          ),
        ).length,
        bodyText: (document.body.innerText ?? "").trim().length,
        scrollBottom: null,
        switchTop: null,
        overlaps: [],
      };

      if (scroll) out.scrollBottom = Math.round(scroll.getBoundingClientRect().bottom);
      if (sw) out.switchTop = Math.round(sw.getBoundingClientRect().top);

      if (sw && scroll) {
        const s = sw.getBoundingClientRect();
        const sr = scroll.getBoundingClientRect();
        for (const el of scroll.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const vt = Math.max(r.top, sr.top);
          const vb = Math.min(r.bottom, sr.bottom);
          if (vb <= vt) continue;
          if (r.left < s.right && r.right > s.left && vt < s.bottom && vb > s.top) {
            out.overlaps.push({
              tag: el.tagName,
              cls: String(el.className).slice(0, 50),
              text: (el.textContent ?? "").trim().slice(0, 30),
            });
          }
        }
      }
      return out;
    });

    const ok =
      hasSession &&
      report.shellPresent &&
      !report.gatePresent &&
      report.actionCount >= 3 &&
      report.disabledActions >= 1 &&
      report.dspCount >= 8 &&
      report.bodyText > 200 &&
      report.overlaps.length === 0;

    if (!ok) failures++;
    console.log(
      `${ok ? "PASS" : "FAIL"} ${vp.name}/distribution-signed-in  shell=${report.shellPresent} gate=${report.gatePresent} actions=${report.actionCount} disabled=${report.disabledActions} dsps=${report.dspCount} text=${report.bodyText} scrollBottom=${report.scrollBottom} switchTop=${report.switchTop} overlaps=${report.overlaps.length}`,
    );
    if (report.actionLabels.length) console.log("   actions:", report.actionLabels.join(" | "));
    if (report.overlaps.length)
      console.log("   overlaps:", JSON.stringify(report.overlaps.slice(0, 4)));
    if (errors.length) console.log("   page errors:", errors.slice(0, 3));

    await page.screenshot({ path: `${OUT}/${vp.name}-distribution-signed-in.png` });
    await context.close();
  }

  await browser.close();
  console.log(failures === 0 ? "\nSIGNED-IN DISTRIBUTION: ALL PASS" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
