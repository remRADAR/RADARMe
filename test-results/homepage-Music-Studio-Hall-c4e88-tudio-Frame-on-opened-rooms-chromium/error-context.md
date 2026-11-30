# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: homepage.spec.ts >> Music Studio Hallway & Unified Studio Frame >> displays the 4 Door Tags in Map view, supports two-step reveal into RADARMusic Distribution Services, and preserves unified Studio Frame on opened rooms
- Location: tests/e2e/homepage.spec.ts:53:3

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/radarmusic/
Received string:  "http://localhost:3000/?autostart=1"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    4 × locator resolved to <html lang="en" class="light" data-theme="light" data-theme-mode="system">…</html>
      - unexpected value "http://localhost:3000/?autostart=1"

```

```yaml
- link "Skip to content":
  - /url: "#main-content"
- main:
  - group "Walk hallway":
    - button "Step backward along hallway"
    - button "Step forward along hallway"
  - paragraph: RADARMusic Distribution Services revealed — click again to step inside.
  - paragraph: Esc or tap away to step back
  - status:
    - paragraph: Entering Room 01
    - heading "RADARMusic Distribution Services" [level=2]
    - paragraph: Studio Room · Releases & Distribution
- banner "Studio Controls":
  - button "Expand studio menu": Menu
  - button "Call The Matrix AI Companion": Call Matrix
- link "STAY AKTIV Studio Hallway Home":
  - /url: /
  - img "STAY AKTIV"
- tablist "Studio view mode":
  - tab "Hallway" [selected]
  - tab "Map"
```

# Test source

```ts
  1   | import { expect, test, type Page } from "@playwright/test";
  2   | 
  3   | async function enterHallway(page: Page) {
  4   |   await page.addInitScript(() => {
  5   |     sessionStorage.setItem("radarme_welcome_seen", "true");
  6   |   });
  7   |   await page.goto("/?autostart=1");
  8   |   await expect(page.locator("[data-testid='studio-hallway-canvas-mount'] canvas")).toBeVisible({
  9   |     timeout: 20_000,
  10  |   });
  11  | }
  12  | 
  13  | test.describe("Music Studio Hallway & Unified Studio Frame", () => {
  14  |   test("renders the STAY AKTIV floating logo without legacy footer nav or old top-left header", async ({
  15  |     page,
  16  |   }) => {
  17  |     await enterHallway(page);
  18  | 
  19  |     await expect(page.getByTestId("studio-floating-logo")).toBeVisible();
  20  |     await expect(page.getByAltText("STAY AKTIV")).toBeVisible();
  21  |     await expect(page.getByTestId("studio-menu-toggle")).toBeVisible();
  22  |     await expect(page.getByTestId("call-matrix-button")).toBeVisible();
  23  |     await expect(page.locator(".app-footer-wrapper")).toHaveCount(0);
  24  | 
  25  |     const bounds = await page.locator(".studio-hallway-stage").evaluate((el) => {
  26  |       const rect = el.getBoundingClientRect();
  27  |       return {
  28  |         width: rect.width,
  29  |         height: rect.height,
  30  |         vw: window.innerWidth,
  31  |         vh: window.innerHeight,
  32  |       };
  33  |     });
  34  |     expect(bounds.width).toBe(bounds.vw);
  35  |     expect(bounds.height).toBe(bounds.vh);
  36  |   });
  37  | 
  38  |   test("syncs Day and Night mode with device prefers-color-scheme", async ({ page }) => {
  39  |     await page.emulateMedia({ colorScheme: "light" });
  40  |     await enterHallway(page);
  41  |     await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
  42  |       "data-studio-lighting",
  43  |       "day",
  44  |     );
  45  | 
  46  |     await page.emulateMedia({ colorScheme: "dark" });
  47  |     await expect(page.locator(".studio-hallway-stage")).toHaveAttribute(
  48  |       "data-studio-lighting",
  49  |       "night",
  50  |     );
  51  |   });
  52  | 
  53  |   test("displays the 4 Door Tags in Map view, supports two-step reveal into RADARMusic Distribution Services, and preserves unified Studio Frame on opened rooms", async ({
  54  |     page,
  55  |   }) => {
  56  |     await enterHallway(page);
  57  | 
  58  |     await page.getByTestId("hallway-map-tab").click();
  59  |     const mapDialog = page.getByRole("dialog", { name: /Studio Hallway Floorplan/i });
  60  |     await expect(mapDialog).toBeVisible();
  61  |     await expect(mapDialog).toContainText("RADARMusic Distribution Services");
  62  |     await expect(mapDialog).toContainText("RADARStore and Hub");
  63  |     await expect(mapDialog).toContainText("The MotherLand Hall");
  64  |     await expect(mapDialog).toContainText("The RADAR");
  65  | 
  66  |     // Walk to Door 01 from Map -> Door Reveal -> Enter Room
  67  |     await page.getByRole("button", { name: "Walk to Door" }).first().click();
  68  |     await expect(page.getByTestId("door-reveal-panel")).toBeVisible();
  69  |     await expect(page.getByTestId("door-reveal-panel")).toContainText(
  70  |       "RADARMusic Distribution Services",
  71  |     );
  72  | 
  73  |     await page.getByRole("button", { name: /Enter RADARMusic Distribution Services/i }).click();
> 74  |     await expect(page).toHaveURL(/\/radarmusic/);
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  75  |     await expect(page.locator(".radar-visual-stage")).toBeVisible();
  76  | 
  77  |     // Opened room keeps floating STAY AKTIV logo, HALLWAY | MAP, and zero legacy footer/header
  78  |     await expect(page.getByTestId("studio-floating-logo")).toBeVisible();
  79  |     await expect(page.getByTestId("hallway-home-tab")).toBeVisible();
  80  |     await expect(page.getByTestId("hallway-map-tab")).toBeVisible();
  81  |     await expect(page.locator(".app-footer-wrapper")).toHaveCount(0);
  82  |   });
  83  | 
  84  |   test("opens the 2-door hallways for RADARStore and Hub and The RADAR", async ({ page }) => {
  85  |     await enterHallway(page);
  86  | 
  87  |     // Open RADARStore and Hub -> 2 doors (Store, Submissions)
  88  |     await page.getByTestId("hallway-map-tab").click();
  89  |     await page
  90  |       .getByRole("button", { name: /Open Hallway/i })
  91  |       .first()
  92  |       .click();
  93  |     const wingDialog = page.getByTestId("twin-door-hallway");
  94  |     await expect(wingDialog).toBeVisible();
  95  |     await expect(wingDialog).toContainText("Store");
  96  |     await expect(wingDialog).toContainText("Submissions");
  97  | 
  98  |     // Open The RADAR -> 2 doors (On The RADAR -> www.radarcharts.net, The RADARRoom)
  99  |     await page.getByTestId("hallway-map-tab").click();
  100 |     await page
  101 |       .getByRole("button", { name: /Open Hallway/i })
  102 |       .nth(1)
  103 |       .click();
  104 |     await expect(wingDialog).toBeVisible();
  105 |     await expect(wingDialog.locator('a[href="https://www.radarcharts.net"]')).toBeVisible();
  106 |     await expect(wingDialog).toContainText("The RADARRoom");
  107 |   });
  108 | 
  109 |   test("calls The Matrix companion bot onto the screen and lets it float away", async ({
  110 |     page,
  111 |   }) => {
  112 |     await enterHallway(page);
  113 | 
  114 |     await page.getByTestId("call-matrix-button").click();
  115 |     await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeVisible();
  116 | 
  117 |     await page.getByRole("button", { name: /Dismiss Matrix Companion/i }).click();
  118 |     await expect(page.getByRole("region", { name: /Matrix AI Companion/i })).toBeHidden();
  119 |   });
  120 | 
  121 |   test("fits cleanly inside mobile portrait viewport", async ({ page }) => {
  122 |     await page.setViewportSize({ width: 390, height: 844 });
  123 |     await enterHallway(page);
  124 | 
  125 |     const overflow = await page.evaluate(() => ({
  126 |       scrollW: document.documentElement.scrollWidth,
  127 |       clientW: document.documentElement.clientWidth,
  128 |       scrollH: document.documentElement.scrollHeight,
  129 |       clientH: document.documentElement.clientHeight,
  130 |     }));
  131 |     expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW);
  132 |     expect(overflow.scrollH).toBeLessThanOrEqual(overflow.clientH);
  133 |   });
  134 | });
  135 | 
```