/**
 * WCAG contrast audit for the room sheets.
 *
 * Renders each room route in both themes and reports the effective
 * foreground/background pair and contrast ratio for the text the visual check
 * flagged. CSS colours are parsed and converted to sRGB in Node (oklch, oklab,
 * rgb, hsl) so the numbers are exact rather than eyeballed. Not part of the
 * app build.
 */
import { chromium } from "playwright";

const BASE = process.env.CHECK_BASE ?? "http://127.0.0.1:4173";
const routes = (process.env.CHECK_ROUTES ?? "/market,/media,/reader").split(",");
const themes = (process.env.CHECK_THEMES ?? "dark,light").split(",");

const SELECTORS = [
  ".room-dom-space__eyebrow",
  ".room-dom-space__purpose",
  ".room-dom-space__dest-label",
  ".room-dom-space__dest-desc",
  ".room-dom-space__dest-cta",
  ".room-dom-space__workspace-head h2",
  ".room-dom-space__workspace-head p",
  ".text-muted-foreground",
  ".text-gold",
  ".reader-room__eyebrow",
  ".reader-room__lede",
  ".reader-room__shelf-index",
  ".reader-room__shelf-kind",
  ".reader-room__shelf-detail",
  ".reader-room__shelf-cta",
  ".reader-room__desk-head",
  ".reader-room__desk-copy",
];

/* ---------- colour maths ---------- */

const srgbFromLinear = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function oklabToSrgb(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [r, g, bl].map((v) => Math.max(0, Math.min(1, srgbFromLinear(v))) * 255);
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const seg = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][Math.floor(h / 60) % 6];
  return seg.map((v) => (v + m) * 255);
}

/** Parse a CSS colour string into [r,g,b,a] with r/g/b in 0..255. */
function parseColor(css) {
  if (!css) return null;
  const s = String(css).trim();
  if (s === "transparent" || s === "none") return null;

  let m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
  }

  m = s.match(/^oklch\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split("/");
    const nums = parts[0].trim().split(/\s+/).map(parseFloat);
    const alpha = parts[1] !== undefined ? parseFloat(parts[1]) : 1;
    const [L, C, H] = nums;
    const rad = ((H ?? 0) * Math.PI) / 180;
    const rgb = oklabToSrgb(L, (C ?? 0) * Math.cos(rad), (C ?? 0) * Math.sin(rad));
    return [...rgb, alpha];
  }

  m = s.match(/^oklab\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split("/");
    const nums = parts[0].trim().split(/\s+/).map(parseFloat);
    const alpha = parts[1] !== undefined ? parseFloat(parts[1]) : 1;
    return [...oklabToSrgb(nums[0], nums[1] ?? 0, nums[2] ?? 0), alpha];
  }

  m = s.match(/^hsla?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map((v) => parseFloat(v));
    const alpha = p[3] === undefined ? 1 : p[3];
    return [...hslToRgb(p[0], p[1] / 100, p[2] / 100), alpha];
  }

  m = s.match(/^color\(srgb\s+([^)]+)\)$/i);
  if (m) {
    const p = m[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(parseFloat);
    return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] === undefined ? 1 : p[3]];
  }

  return null;
}

const lin = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lum = (rgb) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
const ratio = (a, b) => {
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};
const over = (fg, bg) => {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
};

/* ---------- run ---------- */

const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    "/root/.agent-browser/browsers/chrome-157.0.8103.50/chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"],
});

let worst = { cr: 99, label: "" };

for (const theme of themes) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 577 } });
  await context.addInitScript((t) => {
    try {
      window.localStorage.setItem("radarme.themeMode", t);
    } catch {
      /* ignore */
    }
  }, theme);
  const page = await context.newPage();

  for (const route of routes) {
    await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(4000);

    const data = await page.evaluate((sels) => {
      const out = [];
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (!el) {
          out.push({ sel, missing: true });
          continue;
        }
        const cs = getComputedStyle(el);
        const chain = [];
        let node = el;
        while (node) {
          chain.push(getComputedStyle(node).backgroundColor);
          node = node.parentElement;
        }
        out.push({
          sel,
          text: (el.textContent || "").trim().slice(0, 44),
          color: cs.color,
          chain,
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
        });
      }
      return { htmlClass: document.documentElement.className, rows: out };
    }, SELECTORS);

    console.log(`\n===== ${route} [${theme}] html.class="${data.htmlClass}" =====`);
    for (const r of data.rows) {
      if (r.missing) {
        console.log(`  ${r.sel}: (not present)`);
        continue;
      }
      const fg = parseColor(r.color);
      if (!fg) {
        console.log(`  ${r.sel}: unparsed colour ${r.color}`);
        continue;
      }
      // Composite the background stack from the page down to the element.
      const layers = r.chain.map(parseColor).filter((c) => c && c[3] > 0);
      let bg = [255, 255, 255, 1];
      for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
      const eff = fg[3] < 1 ? over(fg, bg) : fg;
      const cr = ratio(eff, bg);
      const px = parseFloat(r.fontSize);
      const bold = parseInt(r.fontWeight, 10) >= 700;
      const large = px >= 24 || (px >= 18.66 && bold);
      const need = large ? 3 : 4.5;
      const flag = cr < need ? `   <-- LOW (need ${need})` : "";
      if (cr < worst.cr) worst = { cr, label: `${route} [${theme}] ${r.sel} "${r.text}"` };
      if (process.env.DEBUG_CHAIN && cr < need) {
        console.log(`    DEBUG fg=${r.color} -> ${eff.map(Math.round)}`);
        console.log(`    DEBUG bg=${bg.map(Math.round)}`);
        console.log(`    DEBUG chain=${JSON.stringify(r.chain)}`);
      }
      console.log(
        `  ${r.sel}  ${cr.toFixed(2)}:1  ${r.fontSize}/${r.fontWeight}  "${r.text}"${flag}`,
      );
    }
  }
  await context.close();
}

console.log(`\nWORST: ${worst.cr.toFixed(2)}:1  ${worst.label}`);
await browser.close();
