/**
 * RADARMe — derive the icon set at build time
 * ===========================================
 *
 * The repository carries two master brand files:
 *
 *   public/media/brand/app-icon-512.png        the STAY AKTIV mark, square
 *   public/media/brand/stay-aktiv-mark.webp    the animated hallway mark
 *   public/media/brand/stay-aktiv-mark-poster.png  its first frame
 *
 * Every other icon size is derived from the 512 master here, so the repo does
 * not carry seven near-identical PNGs. Runs as `prebuild`; it is a no-op when
 * the derived files are already newer than the master.
 */

import { existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = join(root, "public", "media", "brand");
const master = join(brand, "app-icon-512.png");

if (!existsSync(master)) {
  console.log("[icons] no master icon, skipping");
  process.exit(0);
}

const targets = [
  ["app-icon-1024.png", 1024],
  ["app-icon-192.png", 192],
  ["app-icon-180.png", 180],
  ["app-icon-32.png", 32],
  ["apple-touch-icon.png", 180],
  ["app-icon-maskable-512.png", 512],
];

const masterTime = statSync(master).mtimeMs;
const stale = targets.filter(([name]) => {
  const p = join(brand, name);
  return !existsSync(p) || statSync(p).mtimeMs < masterTime;
});

if (stale.length === 0) {
  console.log("[icons] up to date");
  process.exit(0);
}

// Prefer sharp when it is installed; fall back to Python/Pillow, which the
// sandbox always has.
let done = false;
try {
  const sharp = (await import("sharp")).default;
  for (const [name, size] of stale) {
    await sharp(master)
      .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(join(brand, name));
  }
  done = true;
} catch {
  /* sharp not installed */
}

if (!done) {
  const py = `
from PIL import Image
import sys, pathlib
brand = pathlib.Path(sys.argv[1])
master = Image.open(brand / "app-icon-512.png").convert("RGBA")
for name, size in [tuple(x.split(":")) for x in sys.argv[2:]]:
    size = int(size)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    scale = min(size / master.width, size / master.height)
    w, h = max(1, int(master.width * scale)), max(1, int(master.height * scale))
    r = master.resize((w, h), Image.LANCZOS)
    canvas.paste(r, ((size - w) // 2, (size - h) // 2), r)
    canvas.save(brand / name, optimize=True)
`;
  const args = stale.map(([n, s]) => `${n}:${s}`);
  try {
    execFileSync("python3", ["-c", py, brand, ...args], { stdio: "inherit" });
  } catch {
    // Neither sharp nor Pillow is available. This is a build-time convenience,
    // not a correctness requirement: the icons are committed, and the app
    // references them by path. Failing the whole build here would take the
    // site down over a missing image resizer, so warn and carry on.
    console.warn(
      "[icons] could not derive icons: neither sharp nor Python Pillow is available. " +
        "The committed icons are used as-is. Install sharp (npm i sharp) to regenerate.",
    );
    process.exit(0);
  }
}

console.log(`[icons] derived ${stale.length} icon(s)`);
