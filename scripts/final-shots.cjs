const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "/root/.cache/ms-playwright/chromium_headless_shell-1181/chrome-linux/headless_shell",
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  for (const theme of ["dark", "light"]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
    const p = await ctx.newPage();
    for (const [path, name] of [
      ["/market", "market"],
      ["/hub", "hub"],
      ["/reader", "reader"],
    ]) {
      await p.goto("http://127.0.0.1:4173" + path, { waitUntil: "load" });
      await p.waitForTimeout(3500);
      await p.screenshot({ path: `/workspace/checks/v3/final-${theme}-${name}.png` });
    }
    await ctx.close();
  }
  await b.close();
})();
