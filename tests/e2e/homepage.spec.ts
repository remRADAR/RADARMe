import { expect, test, type Page } from "@playwright/test";

async function enterHallway(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("radarme_welcome_seen", "true");
  });
  await page.goto("/?autostart=1");
  await expect(page.locator("[data-testid='studio-hallway-canvas-mount'] canvas")).toBeVisible({
    timeout: 20_000,
  });
}

test.describe("Music Studio Hallway & Unified Studio Frame", () => {
  test("renders the STAY AKTIV floating logo without legacy footer nav or old top-left header", async ({
    page,
  }) => {
    await enterHallway(page);

    await expect(page.getByTestId("studio-floating-logo")).toBeVisible();
    const logoImg = page.getByAltText("STAY AKTIV");
    await expect(logoImg).toBeVisible();
    await expect(logoImg).toHaveAttribute("src", "/icons/stay-aktiv-logo.png");
    await expect(page.getByTestId("studio-menu-toggle")).toBeVisible();
    await expect(page.getByTestId("call-matrix-button")).toBeVisible();
    await expect(page.locator(".app-footer-wrapper")).toHaveCount(0);

    const bounds = await page.locator(".studio-hallway-stage").evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
    });
    expect(bounds.width).toBe(bounds.vw);
    expect(bounds.height).toBe(bounds.vh);
  });

  test("syncs Day and Night mode with device prefers-color-scheme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await enterHallway(page);
    await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
      "data-studio-lighting",
      "day",
    );

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
      "data-studio-lighting",
      "night",
    );
  });

  test("displays the 4 Door Tags in Map view, supports two-step reveal into RADARMusic Distribution Services, and preserves unified Studio Frame on opened rooms", async ({
    page,
  }) => {
    await enterHallway(page);

    await page.getByTestId("hallway-map-tab").click();
    const mapDialog = page.getByRole("dialog", { name: /Studio Hallway Floorplan/i });
    await expect(mapDialog).toBeVisible();
    await expect(mapDialog).toContainText("RADARMusic Distribution Services");
    await expect(mapDialog).toContainText("RADARStore and Hub");
    await expect(mapDialog).toContainText("The MotherLand Hall");
    await expect(mapDialog).toContainText("The RADAR");

    // Walk to Door 01 from Map -> Door Reveal -> Enter Room
    await page.getByRole("button", { name: "Walk to Door" }).first().click();
    await expect(page.getByTestId("door-reveal-panel")).toBeVisible();
    await expect(page.getByTestId("door-reveal-panel")).toContainText(
      "RADARMusic Distribution Services",
    );

    await page.getByRole("button", { name: /Enter RADARMusic Distribution Services/i }).click();
    await expect(page).toHaveURL(/\/radarmusic/, { timeout: 12_000 });
    await expect(page.locator(".radar-visual-stage")).toBeVisible({ timeout: 12_000 });

    // Opened room keeps floating STAY AKTIV logo, HALLWAY | MAP, and zero legacy footer/header
    await expect(page.getByTestId("studio-floating-logo")).toBeVisible();
    await expect(page.getByTestId("hallway-home-tab")).toBeVisible();
    await expect(page.getByTestId("hallway-map-tab")).toBeVisible();
    await expect(page.locator(".app-footer-wrapper")).toHaveCount(0);
  });

  test("renders The MotherLand Hall in green instead of pink", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("radarme_welcome_seen", "true");
    });
    await page.goto("/motherland");
    const roseSpan = page.locator(".motherland-scope .text-rose").first();
    await expect(roseSpan).toBeVisible({ timeout: 12_000 });
    const rgb = await roseSpan.evaluate((el) => getComputedStyle(el).color);
    const match = rgb.match(/\d+(\.\d+)?/g);
    expect(match).not.toBeNull();
    if (match) {
      const [r, g, b] = match.map(Number);
      // Green channel must exceed red & blue channels (green, not pink)
      expect(g).toBeGreaterThan(r);
      expect(g).toBeGreaterThan(b);
    }
  });

  test("opens the 2-door hallways for RADARStore and Hub and The RADAR", async ({ page }) => {
    await enterHallway(page);

    // Open RADARStore and Hub -> 2 doors (Store, Submissions)
    await page.getByTestId("hallway-map-tab").click();
    await page
      .getByRole("button", { name: /Open Hallway/i })
      .first()
      .click();
    const wingDialog = page.getByTestId("twin-door-hallway");
    await expect(wingDialog).toBeVisible();
    await expect(wingDialog).toContainText("Store");
    await expect(wingDialog).toContainText("Submissions");

    // Open The RADAR -> 2 doors (On The RADAR -> www.radarcharts.net, The RADARRoom)
    await page.getByTestId("hallway-map-tab").click();
    await page
      .getByRole("button", { name: /Open Hallway/i })
      .nth(1)
      .click();
    await expect(wingDialog).toBeVisible();
    await expect(wingDialog.locator('a[href="https://www.radarcharts.net"]')).toBeVisible();
    await expect(wingDialog).toContainText("The RADARRoom");
  });

  test("calls The Matrix companion bot onto the screen and lets it float away", async ({
    page,
  }) => {
    await enterHallway(page);

    await page.getByTestId("call-matrix-button").click();
    await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeVisible();

    await page.getByRole("button", { name: /Dismiss Matrix Companion/i }).click();
    await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeHidden();
  });

  test("fits cleanly inside mobile portrait viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterHallway(page);

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      scrollH: document.documentElement.scrollHeight,
      clientH: document.documentElement.clientHeight,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW);
    expect(overflow.scrollH).toBeLessThanOrEqual(overflow.clientH);
  });
});
