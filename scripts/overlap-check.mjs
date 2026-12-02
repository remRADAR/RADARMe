import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
});
for (const vp of [
  { n: "desktop", w: 1280, h: 577 },
  { n: "mobile", w: 390, h: 844 },
]) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h } });
  const p = await ctx.newPage();
  for (const route of ["/market", "/media", "/reader"]) {
    await p.goto("http://127.0.0.1:4173" + route, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(4000);
    const r = await p.evaluate(() => {
      const sw = document.querySelector(".studio-hallway-mode-switch");
      const sc = document.querySelector(".room-dom-space__scroll, .reader-room__scroll");
      if (!sw || !sc) return { err: "missing" };
      const s = sw.getBoundingClientRect(),
        c = sc.getBoundingClientRect();
      // Visible (clipped) area of the scroll container.
      const clip = {
        top: Math.max(c.top, 0),
        bottom: Math.min(c.bottom, innerHeight),
        left: Math.max(c.left, 0),
        right: Math.min(c.right, innerWidth),
      };
      const hits = [];
      for (const el of sc.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        // Clip the element to the scroll viewport.
        const t = Math.max(r.top, clip.top),
          bo = Math.min(r.bottom, clip.bottom);
        const l = Math.max(r.left, clip.left),
          ri = Math.min(r.right, clip.right);
        if (bo <= t || ri <= l) continue;
        const ox = Math.min(ri, s.right) - Math.max(l, s.left);
        const oy = Math.min(bo, s.bottom) - Math.max(t, s.top);
        if (ox > 0 && oy > 0)
          hits.push({
            cls: String(el.className).slice(0, 50),
            text: (el.textContent || "").trim().slice(0, 40),
            ox: Math.round(ox),
            oy: Math.round(oy),
          });
      }
      return {
        switchTop: Math.round(s.top),
        switchBottom: Math.round(s.bottom),
        scrollBottom: Math.round(clip.bottom),
        gap: Math.round(s.top - clip.bottom),
        hits: hits.slice(0, 6),
      };
    });
    console.log(vp.n, route, JSON.stringify(r));
  }
  await ctx.close();
}
await b.close();
