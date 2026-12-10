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
    // WS-1: the mark is the animated brand asset, served as a <picture> with
    // an animated WebP source and the app icon as the <img> fallback.
    await expect(logoImg).toHaveAttribute("src", "/media/brand/app-icon-512.png");
    await expect(page.getByTestId("studio-menu-toggle")).toBeVisible();
    // WS-1 replaced the RADARMatrix call-matrix button with the Mochi
    // companion, which lives in the top-left frame overlay.
    await expect(page.getByRole("button", { name: /Mochi, the RADARMe assistant/i })).toBeVisible();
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

  test("displays the registry doorways in Map view, supports two-step reveal into RADARMusic Distribution Services, and preserves unified Studio Frame on opened rooms", async ({
    page,
  }) => {
    // Hallway canvas mount + Vite dev-server cold transform of the target
    // route easily exceed the default 30s budget on CI runners.
    test.slow();
    await enterHallway(page);

    await page.getByTestId("hallway-map-tab").click();
    const mapDialog = page.getByRole("dialog", { name: /Studio Hallway Floorplan/i });
    await expect(mapDialog).toBeVisible();
    // WS-1: the map is projected from the environment registry, so the doors
    // are the registry rooms and wings rather than four hardcoded tags.
    await expect(mapDialog).toContainText("RADARMusic");
    await expect(mapDialog).toContainText("Store & Hub");
    await expect(mapDialog).toContainText("MotherLand");
    await expect(mapDialog).toContainText("The RADAR");

    // Walk to the first doorway from Map -> Door Reveal -> Enter Room.
    // Door 01 is RADARMusic (registry order); the distribution room is a
    // separate door further along the ring.
    await page.getByRole("button", { name: "Walk to Door" }).first().click();
    await expect(page.getByTestId("door-reveal-panel")).toBeVisible();
    await expect(page.getByTestId("door-reveal-panel")).toContainText("RADARMusic");

    await page.getByRole("button", { name: /Enter RADARMusic/i }).click();
    await expect(page).toHaveURL(/\/radarmusic/, { timeout: 20_000 });
    await expect(page.locator(".radar-visual-stage")).toBeVisible({ timeout: 20_000 });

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
    // The scope sets --rose to an oklch() green, so getComputedStyle returns
    // oklch(...) rather than rgb(...). Read the resolved colour and assert on
    // the hue instead of parsing channels that are no longer rgb.
    const color = await roseSpan.evaluate((el) => getComputedStyle(el).color);
    const oklch = color.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/i);
    if (oklch) {
      const hue = Number(oklch[3]);
      // Green sits around 150deg in oklch; pink/magenta sits near 0-20 or 330+.
      expect(hue).toBeGreaterThan(100);
      expect(hue).toBeLessThan(200);
    } else {
      const rgb = color.match(/\d+(\.\d+)?/g);
      expect(rgb).not.toBeNull();
      if (rgb) {
        const [r, g, b] = rgb.map(Number);
        expect(g).toBeGreaterThan(r);
        expect(g).toBeGreaterThan(b);
      }
    }
  });

  test("opens the 2-door hallways for Store & Hub and RADARKit & The RADARRoom", async ({
    page,
  }) => {
  test("opens the 2-door hallways for Store & Hub and The RADAR", async ({ page }) => {
    test.slow();
    await enterHallway(page);

    // WS-1: wing hallways render as an enclosed GL corridor (WingPassage3D),
    // not the removed TwinDoorHallway DOM overlay. The door labels stay
    // reachable through the passage's screen-reader nav.
    const wingDialog = page
      .getByTestId("wing-passage-gl")
      .or(page.getByTestId("wing-passage-fallback"));

    // Open Store & Hub -> 2 doors (RADARStore, RADAR Hub)
    await page.getByTestId("hallway-map-tab").click();
    await page
      .locator("article", { hasText: "Store & Hub" })
      .getByRole("button", { name: /Open Hallway/i })
      .click();
    // 1b70ca1 replaced the TwinDoorHallway DOM overlay with the WingPassage3D
    // GL corridor (wing-passage-gl), which falls back to a DOM dialog
    // (wing-passage-fallback) when WebGL is unavailable. Both expose the two
    // branch doors as text.
    const wingDialog = page
      .getByTestId("wing-passage-gl")
      .or(page.getByTestId("wing-passage-fallback"));
    await expect(wingDialog).toBeVisible();
    await expect(wingDialog.getByRole("button", { name: "RADARStore" })).toBeAttached();
    await expect(wingDialog.getByRole("button", { name: "RADAR Hub" })).toBeAttached();

    // Escape returns to the main hallway.
    await page.keyboard.press("Escape");
    await expect(wingDialog).toBeHidden();

    // Return to the main hallway (Escape — the sr-only return button sits
    // under the HUD overlay), then open the second 2-door wing
    // (RADARKit -> /distribution, The RADARRoom -> /media)
    await page.keyboard.press("Escape");
    await page.getByTestId("hallway-map-tab").click();
    await page
      .locator("article", { hasText: "RADARKit & The RADARRoom" })
      .getByRole("button", { name: /Open Hallway/i })
      .click();
    await expect(wingDialog).toBeVisible();
    await expect(wingDialog).toContainText("RADARKit");
    await expect(wingDialog).toContainText("The RADARRoom");
    await expect(wingDialog.locator('a[href="https://radarcharts.net/ontheradar"]')).toBeAttached();
    await expect(wingDialog.getByRole("button", { name: "The RADARRoom" })).toBeAttached();
  });

  test("opens the Mochi companion chat and closes it again", async ({ page }) => {
    await enterHallway(page);

    // WS-1: Mochi replaces the RADARMatrix call-matrix integration. Tapping
    // the figure opens a chat panel; closing it returns to the hallway.
    await page.getByRole("button", { name: /Mochi, the RADARMe assistant/i }).click();
    const panel = page.getByRole("dialog", { name: /Chat with Mochi/i });
    await expect(panel).toBeVisible();

    await panel.getByRole("button", { name: /Close chat/i }).click();
    await expect(panel).toBeHidden();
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

  test("resolves the /distribution route and gates the restricted studio", async ({ page }) => {
    // Room 05 is restricted. Signed out, the route must resolve (not 404) and
    // present the per-artist sign-in gate rather than the studio.
    await page.goto("/distribution");
    await expect(page.getByText(/Room 05 · Restricted/i)).toBeVisible({ timeout: 12_000 });
    await expect(page.getByLabel(/^Email$/i)).toBeVisible();
    await expect(page.getByLabel(/^Password$/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign in to the studio/i })).toBeVisible();
    await expect(page.getByText(/Ship your music everywhere/i)).toHaveCount(0);
  });

  test("a forged localStorage session does not unlock the studio", async ({ page }) => {
    // The old gate trusted this key. It must now be inert: the server reads an
    // HttpOnly signed cookie, which page scripts cannot write.
    await page.addInitScript(() => {
      localStorage.setItem(
        "radarme.session.v1",
        JSON.stringify({
          id: "e2e",
          email: "e2e@radarme.test",
          verified: true,
          createdAt: Date.now(),
          profile: {
            displayName: "E2E",
            username: "e2e",
            role: "artist",
            city: "Lagos",
            genres: [],
          },
          onboardedAt: Date.now(),
        }),
      );
    });
    await page.goto("/distribution");
    // Still gated — the studio markup must never be sent.
    await expect(page.getByText(/Room 05 · Restricted/i)).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(/Ship your music everywhere/i)).toHaveCount(0);
  });

  test("a forged session cookie is rejected by the server", async ({ page, context }) => {
    // A well-formed but unsigned token: the shape is right, the signature is not.
    await context.addCookies([
      {
        name: "radarme_session",
        value:
          "eyJzdWIiOiJmb3JnZWQiLCJlbWFpbCI6ImV2aWxAdGVzdCIsImlhdCI6MSwiZXhwIjo5OTk5OTk5OTk5fQ.deadbeef",
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.goto("/distribution");
    await expect(page.getByText(/Room 05 · Restricted/i)).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(/Ship your music everywhere/i)).toHaveCount(0);
  });

  test("a wrong artist password is refused and does not unlock the studio", async ({ page }) => {
    await page.goto("/distribution");
    await expect(page.getByText(/Room 05 · Restricted/i)).toBeVisible({ timeout: 12_000 });

    // Wait for hydration before interacting. Clicking an un-hydrated form
    // triggers a native submit that reloads the page and clears the fields,
    // which would make this test pass for the wrong reason.
    await page.waitForLoadState("networkidle");

    await page.getByLabel(/^Email$/i).fill("nobody@radarme.test");
    const password = page.getByLabel(/^Password$/i);
    await password.fill("definitely-not-the-password");
    await expect(password).toHaveValue("definitely-not-the-password");

    await page.getByRole("button", { name: /Sign in to the studio/i }).click();

    // The server refuses with one uniform message, whether the account exists
    // or the password is wrong. The gate stays and the studio is never sent.
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 12_000 });
    await expect(page.getByRole("alert")).toContainText(/not correct/i);
    await expect(page.getByText(/Ship your music everywhere/i)).toHaveCount(0);
  });
});

/**
 * Wait until React has hydrated the form.
 *
 * Clicking a submit button before hydration triggers a *native* form submit,
 * which reloads the page and clears the fields — the test would then fail for a
 * reason that has nothing to do with the code under test. React marks a
 * hydrated node with a `__reactFiber$`/`__reactProps$` key, so that is the
 * signal to wait on rather than a fixed sleep.
 */
async function waitForHydration(page: Page) {
  await page.waitForFunction(
    () => {
      const form = document.querySelector("form");
      if (!form) return false;
      return Object.keys(form).some(
        (k) => k.startsWith("__reactFiber$") || k.startsWith("__reactProps$"),
      );
    },
    undefined,
    { timeout: 30_000 },
  );
}

/**
 * The auth flow is server-backed.
 *
 * These assert the property that actually changed: the session and the profile
 * live on the server, so clearing browser storage does not sign the artist out
 * and writing to it does not sign anyone in. A test that only checked "the form
 * submits" would pass against the old localStorage implementation too.
 */
test.describe("Server-backed artist accounts", () => {
  test("registering creates a real account and the session survives localStorage.clear()", async ({
    page,
  }) => {
    const email = `e2e.${Date.now()}@radarme.test`;

    await page.goto("/auth/register");
    await waitForHydration(page);

    await page.locator("input[type=email]").first().fill(email);
    await page.locator("input[type=password]").first().fill("a-long-enough-password");
    await page.getByRole("button", { name: /Continue/i }).click();

    // A real account was created server-side, so the flow advances.
    await page.waitForURL(/auth\/verify/, { timeout: 20_000 });

    // The session is an HttpOnly cookie, not a localStorage entry.
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === "radarme_session");
    expect(session, "a session cookie must be set").toBeTruthy();
    expect(session?.httpOnly, "the session cookie must be HttpOnly").toBe(true);

    const stored = await page.evaluate(() => localStorage.getItem("radarme.session.v1"));
    expect(stored, "no localStorage session may be written").toBeNull();

    // Wiping browser storage must not sign the artist out — the profile is on
    // the server, which is the whole point of the migration.
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page).toHaveURL(/auth\/verify|onboarding/, { timeout: 20_000 });
  });

  test("a forged localStorage session still does not sign anyone in", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "radarme.session.v1",
        JSON.stringify({
          id: "forged",
          email: "forged@radarme.test",
          verified: true,
          createdAt: Date.now(),
          profile: {
            displayName: "Forged",
            username: "forged",
            role: "artist",
            city: "Lagos",
            genres: [],
          },
          onboardedAt: Date.now(),
        }),
      );
    });

    // The old provider would have treated this as a signed-in, onboarded
    // artist and redirected away from /welcome. It must now be inert.
    await page.goto("/welcome");
    await expect(page.getByRole("link", { name: /Create your account/i })).toBeVisible({
      timeout: 20_000,
    });
  });
});
