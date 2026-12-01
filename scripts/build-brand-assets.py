#!/usr/bin/env python3
"""
RADARMe — brand asset pipeline
==============================

Two jobs, both from the source files the owner supplied:

1. The animated STAY AKTIV mark (a 109-frame GIF that arrives on a flat white
   background, not transparent despite the name). We key the white out, keep
   the anti-aliased edges, sharpen, and re-encode as a looping WebP + GIF so
   the hallway can autoplay it without a 6 MB download.

2. The static STAY AKTIV wordmark (a 1408x480 JPEG). We key its background,
   trim to the mark, and emit the app-icon set: a square icon with safe
   padding, the maskable variant, the favicon, and an SVG wrapper.

Run:  python3 scripts/build-brand-assets.py
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "media" / "brand"
OUT.mkdir(parents=True, exist_ok=True)

SRC_GIF = Path("/tmp/logo.gif")
SRC_JPG = Path("/tmp/logo.jpg")


# --------------------------------------------------------------------------
# Background keying
# --------------------------------------------------------------------------

def key_white(img: Image.Image, threshold: int = 244, feather: int = 14) -> Image.Image:
    """
    Remove a flat white background while keeping soft edges.

    A hard threshold leaves a white halo on anti-aliased pixels; instead we
    ramp alpha across `feather` levels just below the threshold, so the edge
    stays smooth and the mark keeps its highlights.
    """
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    lo = threshold - feather

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # How far the pixel is from white, on the brightest channel.
            m = max(r, g, b)
            if m >= threshold:
                px[x, y] = (r, g, b, 0)
            elif m > lo:
                # Linear ramp: fully opaque at `lo`, transparent at `threshold`.
                t = (threshold - m) / float(feather)
                px[x, y] = (r, g, b, int(a * t))
    return img


def trim(img: Image.Image, pad: int = 8) -> Image.Image:
    """Crop to the visible mark, with a little breathing room."""
    bbox = img.getchannel("A").getbbox()
    if not bbox:
        return img
    l, t, r, b = bbox
    l = max(0, l - pad)
    t = max(0, t - pad)
    r = min(img.width, r + pad)
    b = min(img.height, b + pad)
    return img.crop((l, t, r, b))


def sharpen(img: Image.Image, amount: float = 1.6) -> Image.Image:
    """Unsharp mask — crisp edges without the grain a plain sharpen adds."""
    return img.filter(
        ImageFilter.UnsharpMask(radius=1.4, percent=int(amount * 100), threshold=2)
    )


# --------------------------------------------------------------------------
# 1. Animated mark
# --------------------------------------------------------------------------

def build_animated() -> None:
    if not SRC_GIF.exists():
        print(f"  ! missing {SRC_GIF}, skipping animated mark")
        return

    src = Image.open(SRC_GIF)
    n = getattr(src, "n_frames", 1)
    duration = src.info.get("duration", 30)
    print(f"  animated source: {src.size[0]}x{src.size[1]}, {n} frames @ {duration}ms")

    frames: list[Image.Image] = []
    for i in range(n):
        src.seek(i)
        f = key_white(src.convert("RGBA"))
        frames.append(f)

    # Trim every frame to the same box so the mark does not jitter.
    boxes = [f.getchannel("A").getbbox() for f in frames]
    boxes = [b for b in boxes if b]
    if boxes:
        l = min(b[0] for b in boxes)
        t = min(b[1] for b in boxes)
        r = max(b[2] for b in boxes)
        b_ = max(b[3] for b in boxes)
        pad = 10
        box = (
            max(0, l - pad),
            max(0, t - pad),
            min(frames[0].width, r + pad),
            min(frames[0].height, b_ + pad),
        )
        frames = [f.crop(box) for f in frames]

    frames = [sharpen(f) for f in frames]

    # 109 frames at 30 ms is a 3.3 s loop, but the motion is slow — every
    # second frame at 60 ms is visually identical and halves the payload.
    frames = frames[::2]
    duration = duration * 2
    print(f"  reduced to {len(frames)} frames @ {duration}ms")

    # Square canvas, mark centred, so the hallway can size it predictably.
    # 512 is plenty: the mark is displayed at ~200-300px, and 758px frames
    # produced a 6.4 MB WebP that would stall the first paint.
    side = 384
    square: list[Image.Image] = []
    for f in frames:
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        scale = min(side / f.width, side / f.height)
        w = max(1, int(f.width * scale))
        h = max(1, int(f.height * scale))
        resized = f.resize((w, h), Image.LANCZOS)
        canvas.paste(resized, ((side - w) // 2, (side - h) // 2), resized)
        square.append(canvas)

    # WebP: the primary asset. Much smaller than GIF and keeps real alpha.
    webp = OUT / "stay-aktiv-mark.webp"
    square[0].save(
        webp,
        save_all=True,
        append_images=square[1:],
        duration=duration,
        loop=0,
        lossless=False,
        quality=55,
        method=6,
    )
    print(f"  wrote {webp.relative_to(ROOT)} ({webp.stat().st_size // 1024} KB)")

    # GIF fallback for anything that cannot play animated WebP. Quantised to a
    # small palette; the mark is chrome-on-transparent so 64 colours hold up.
    gif = OUT / "stay-aktiv-mark.gif"
    pal = [f.convert("RGBA").quantize(colors=64, method=Image.FASTOCTREE) for f in square]
    pal[0].save(
        gif,
        save_all=True,
        append_images=pal[1:],
        duration=duration,
        loop=0,
        disposal=2,
        optimize=True,
    )
    print(f"  wrote {gif.relative_to(ROOT)} ({gif.stat().st_size // 1024} KB)")

    # A still poster for the first paint and for reduced-motion users.
    poster = OUT / "stay-aktiv-mark-poster.png"
    square[0].save(poster)
    print(f"  wrote {poster.relative_to(ROOT)}")


# --------------------------------------------------------------------------
# 2. App icon
# --------------------------------------------------------------------------

def build_icon() -> None:
    if not SRC_JPG.exists():
        print(f"  ! missing {SRC_JPG}, skipping app icon")
        return

    src = Image.open(SRC_JPG).convert("RGBA")
    print(f"  icon source: {src.width}x{src.height}")

    keyed = trim(key_white(src, threshold=246, feather=16), pad=4)
    keyed = sharpen(keyed, 1.2)
    print(f"  keyed mark: {keyed.width}x{keyed.height}")

    # The wordmark is wide; an app icon is square. Fit it inside a square with
    # generous padding so it survives a circular or squircle mask.
    def square_icon(size: int, pad_ratio: float, bg: tuple[int, int, int, int] | None):
        canvas = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
        inner = int(size * (1 - pad_ratio * 2))
        scale = min(inner / keyed.width, inner / keyed.height)
        w = max(1, int(keyed.width * scale))
        h = max(1, int(keyed.height * scale))
        resized = keyed.resize((w, h), Image.LANCZOS)
        canvas.paste(resized, ((size - w) // 2, (size - h) // 2), resized)
        return canvas

    # Transparent icon (used in-app, and as the source for the SVG).
    for size in (1024, 512, 192, 180, 32):
        img = square_icon(size, 0.14, None)
        name = f"app-icon-{size}.png"
        img.save(OUT / name)
        print(f"  wrote {name}")

    # Maskable: Android crops to a circle, so the mark needs a bigger margin
    # and an opaque ground.
    maskable = square_icon(512, 0.22, (10, 12, 16, 255))
    maskable.save(OUT / "app-icon-maskable-512.png")
    print("  wrote app-icon-maskable-512.png")

    # Apple touch icon wants an opaque square.
    apple = square_icon(180, 0.16, (10, 12, 16, 255))
    apple.save(OUT / "apple-touch-icon.png")
    print("  wrote apple-touch-icon.png")

    # favicon.ico with the standard sizes.
    ico = square_icon(64, 0.12, None)
    ico.save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    print("  wrote favicon.ico")

    # SVG wrapper: embeds the 1024 PNG so the mark is vector-addressed in
    # markup while keeping the exact rendered pixels.
    import base64

    png_bytes = (OUT / "app-icon-1024.png").read_bytes()
    b64 = base64.b64encode(png_bytes).decode("ascii")
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="STAY AKTIV">
  <title>STAY AKTIV</title>
  <image href="data:image/png;base64,{b64}" x="0" y="0" width="1024" height="1024" />
</svg>
"""
    (OUT / "stay-aktiv-icon.svg").write_text(svg, encoding="utf-8")
    print(f"  wrote stay-aktiv-icon.svg ({(OUT / 'stay-aktiv-icon.svg').stat().st_size // 1024} KB)")

    # A wordmark SVG for headers and meta, trimmed to the mark.
    wm = keyed.copy()
    wm_bytes_path = OUT / "stay-aktiv-wordmark.png"
    wm.save(wm_bytes_path)
    wm_b64 = base64.b64encode(wm_bytes_path.read_bytes()).decode("ascii")
    wsvg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wm.width} {wm.height}" width="{wm.width}" height="{wm.height}" role="img" aria-label="STAY AKTIV">
  <title>STAY AKTIV</title>
  <image href="data:image/png;base64,{wm_b64}" x="0" y="0" width="{wm.width}" height="{wm.height}" />
</svg>
"""
    (OUT / "stay-aktiv-wordmark.svg").write_text(wsvg, encoding="utf-8")
    print("  wrote stay-aktiv-wordmark.svg")


if __name__ == "__main__":
    print("Building brand assets…")
    build_animated()
    build_icon()
    print("Done.")
