# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: homepage.spec.ts >> Music Studio Hallway >> renders the 3D Studio Hallway canvas with bottom-left floating logo and no top-left header
- Location: tests/e2e/homepage.spec.ts:12:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-testid=\'studio-hallway-canvas-mount\'] canvas')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('[data-testid=\'studio-hallway-canvas-mount\'] canvas') with timeout 5000ms
  - waiting for locator('[data-testid=\'studio-hallway-canvas-mount\'] canvas')

```

```yaml
- link "Skip to content":
  - /url: "#main-content"
- main:
  - button "Expand studio menu": Menu
  - button "Call The Matrix AI Companion": Call Matrix
  - group "Walk hallway":
    - button "Step backward along hallway"
    - button "Step forward along hallway"
  - paragraph: Scroll or drag along the studio curve
  - paragraph: Night Session · Device Sync
  - img "RADARMe"
  - paragraph: RADARMe
  - paragraph: Night Session
  - tablist "Studio view mode":
    - tab "Hallway" [selected]
    - tab "Map"
```

# Test source

```ts
  1  | import { expect, test, type Page } from "@playwright/test";
  2  | 
  3  | async function enterHallway(page: Page) {
  4  |   await page.addInitScript(() => {
  5  |     sessionStorage.setItem("radarme_welcome_seen", "true");
  6  |   });
  7  |   await page.goto("/?autostart=1");
  8  |   await expect(page.getByTestId("studio-hallway-canvas-mount")).toBeVisible();
  9  | }
  10 | 
  11 | test.describe("Music Studio Hallway", () => {
  12 |   test("renders the 3D Studio Hallway canvas with bottom-left floating logo and no top-left header", async ({
  13 |     page,
  14 |   }) => {
  15 |     await enterHallway(page);
  16 | 
> 17 |     await expect(page.locator("[data-testid='studio-hallway-canvas-mount'] canvas")).toBeVisible();
     |                                                                                      ^ Error: expect(locator).toBeVisible() failed
  18 |     await expect(page.getByTestId("studio-floating-logo")).toBeVisible();
  19 |     await expect(page.getByTestId("studio-menu-toggle")).toBeVisible();
  20 |     await expect(page.getByTestId("call-matrix-button")).toBeVisible();
  21 | 
  22 |     const bounds = await page.locator(".studio-hallway-stage").evaluate((el) => {
  23 |       const rect = el.getBoundingClientRect();
  24 |       return {
  25 |         width: rect.width,
  26 |         height: rect.height,
  27 |         vw: window.innerWidth,
  28 |         vh: window.innerHeight,
  29 |       };
  30 |     });
  31 |     expect(bounds.width).toBe(bounds.vw);
  32 |     expect(bounds.height).toBe(bounds.vh);
  33 |   });
  34 | 
  35 |   test("syncs Day and Night mode with device prefers-color-scheme", async ({ page }) => {
  36 |     await page.emulateMedia({ colorScheme: "light" });
  37 |     await enterHallway(page);
  38 |     await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
  39 |       "data-studio-lighting",
  40 |       "day",
  41 |     );
  42 | 
  43 |     await page.emulateMedia({ colorScheme: "dark" });
  44 |     await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
  45 |       "data-studio-lighting",
  46 |       "night",
  47 |     );
  48 |   });
  49 | 
  50 |   test("opens the Map view, walks to a doorway to reveal its info, then enters the room", async ({
  51 |     page,
  52 |   }) => {
  53 |     await enterHallway(page);
  54 | 
  55 |     await page.getByTestId("hallway-map-tab").click();
  56 |     await expect(page.getByRole("dialog", { name: /Studio Hallway Floorplan/i })).toBeVisible();
  57 | 
  58 |     // First walk to Door 01 · RADARMusic from Map to reveal what the door says
  59 |     await page.getByRole("button", { name: "Walk to Door" }).first().click();
  60 |     await expect(page.getByTestId("door-reveal-panel")).toBeVisible();
  61 |     await expect(page.getByTestId("door-reveal-panel")).toContainText("RADARMusic");
  62 | 
  63 |     // Second click enters RADARMusic room (with routed MusicFirstStage)
  64 |     await page.getByRole("button", { name: /Enter RADARMusic/i }).click();
  65 |     await expect(page).toHaveURL(/\/radarmusic/);
  66 |     await expect(page.locator(".radar-visual-stage")).toBeVisible();
  67 |   });
  68 | 
  69 |   test("calls The Matrix companion bot onto the screen and lets it float away", async ({
  70 |     page,
  71 |   }) => {
  72 |     await enterHallway(page);
  73 | 
  74 |     await page.getByTestId("call-matrix-button").click();
  75 |     await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeVisible();
  76 | 
  77 |     await page.getByRole("button", { name: /Dismiss Matrix Companion/i }).click();
  78 |     await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeHidden();
  79 |   });
  80 | 
  81 |   test("fits cleanly inside mobile portrait viewport", async ({ page }) => {
  82 |     await page.setViewportSize({ width: 390, height: 844 });
  83 |     await enterHallway(page);
  84 | 
  85 |     const overflow = await page.evaluate(() => ({
  86 |       scrollW: document.documentElement.scrollWidth,
  87 |       clientW: document.documentElement.clientWidth,
  88 |       scrollH: document.documentElement.scrollHeight,
  89 |       clientH: document.documentElement.clientHeight,
  90 |     }));
  91 |     expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW);
  92 |     expect(overflow.scrollH).toBeLessThanOrEqual(overflow.clientH);
  93 |   });
  94 | });
  95 | 
```