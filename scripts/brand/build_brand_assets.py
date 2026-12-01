#!/usr/bin/env python3
"""Build the site's brand assets from the designer's 1024x1024 logo plate.

Source: downloads/portal_logo/1a22c1b6444353d3_ANGjdJ-m_favicon.ico
        (a 1024x1024 JPEG despite the extension: emblem on top, wordmark below)

Outputs (all under public/):
  favicon.png            512x512 transparent emblem
  favicon-192.png        192x192
  favicon-48.png          48x48
  apple-touch-icon.png   180x180 emblem on the site's paper colour
  favicon.ico            multi-size 16/32/48/64/128/256
  media/brand-emblem.png 512x512 transparent emblem for the header/footer
  og-image.png          1200x630 share card
  og-badge.png          1024x1024 square badge (summary_large_image fallback)
"""
from __future__ import annotations

import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT.parent.parent / "downloads/portal_logo/1a22c1b6444353d3_ANGjdJ-m_favicon.ico"
PUBLIC = ROOT / "public"

PAPER = (248, 250, 252)      # #F8FAFC  site background
INK = (15, 23, 42)           # #0F172A  site foreground
BLUE = (29, 78, 216)         # blue-700 accent used by the UI
MUTED = (71, 85, 105)        # slate-600


def emblem() -> Image.Image:
    """Cut the globe+magnifier symbol out of the plate with a clean alpha."""
    plate = Image.open(SRC).convert("RGBA")
    # The wordmark starts at y=680; the symbol (with its ground shadow) ends at 656.
    plate = plate.crop((120, 100, 900, 670))
    # Knock the paper background out from the four corners only, so the white
    # highlights inside the globe stay opaque.
    for seed in [(0, 0), (plate.width - 1, 0), (0, plate.height - 1), (plate.width - 1, plate.height - 1)]:
        ImageDraw.floodfill(plate, seed, (0, 0, 0, 0), thresh=26)
    bbox = plate.getbbox()
    if not bbox:
        raise SystemExit("emblem crop came out empty")
    plate = plate.crop(bbox)
    # Square canvas with a small even margin: the emblem is wider than tall.
    side = int(max(plate.size) * 1.04)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(plate, ((side - plate.width) // 2, (side - plate.height) // 2), plate)
    return canvas


def on_paper(image: Image.Image, size: int, radius_ratio: float = 0.22) -> Image.Image:
    """Emblem on a rounded paper tile (for iOS / square social badges)."""
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shape = Image.new("L", (size, size), 0)
    ImageDraw.Draw(shape).rounded_rectangle(
        (0, 0, size - 1, size - 1), radius=int(size * radius_ratio), fill=255
    )
    tile.paste(Image.new("RGBA", (size, size), PAPER + (255,)), (0, 0), shape)
    inner = int(size * 0.86)
    mark = image.resize((inner, inner), Image.LANCZOS)
    tile.paste(mark, ((size - inner) // 2, (size - inner) // 2), mark)
    return tile


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = [
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf" if bold else "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
    ]
    for path in candidates:
        if pathlib.Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def og_card(mark: Image.Image) -> Image.Image:
    """1200x630 Open Graph card: emblem left, wordmark and promise right."""
    card = Image.new("RGB", (1200, 630), PAPER)
    draw = ImageDraw.Draw(card)
    # Navy band on the left keeps the emblem anchored and matches the header ink.
    draw.rectangle((0, 0, 430, 630), fill=INK)
    halo = 330
    mark_big = mark.resize((halo, halo), Image.LANCZOS)
    card.paste(mark_big, (65, (630 - halo) // 2), mark_big)

    x = 500
    draw.text((x, 150), "82SHOPS", font=font(96, bold=True), fill=INK)
    draw.text((x, 262), "OPEN GLOBAL PRODUCT INTELLIGENCE", font=font(30, bold=True), fill=BLUE)
    draw.line((x, 320, x + 120, 320), fill=BLUE, width=6)
    draw.text((x, 356), "Independent product dossiers", font=font(38, bold=True), fill=INK)
    draw.text((x, 406), "for every language", font=font(38, bold=True), fill=INK)
    draw.text(
        (x, 474),
        "Official specs · original manual links · compatibility",
        font=font(24),
        fill=MUTED,
    )
    draw.text((x, 506), "Free to read. No account. No ads.", font=font(24), fill=MUTED)
    draw.text((x, 566), "portal.82shops.com", font=font(24, bold=True), fill=INK)
    return card


def main() -> int:
    mark = emblem()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    (PUBLIC / "media").mkdir(parents=True, exist_ok=True)

    for size, name in [(512, "favicon.png"), (192, "favicon-192.png"), (48, "favicon-48.png")]:
        mark.resize((size, size), Image.LANCZOS).save(PUBLIC / name, optimize=True)

    mark.resize((512, 512), Image.LANCZOS).save(PUBLIC / "media/brand-emblem.png", optimize=True)
    on_paper(mark, 180).convert("RGB").save(PUBLIC / "apple-touch-icon.png", optimize=True)

    ico_sizes = [(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    mark.resize((256, 256), Image.LANCZOS).save(
        PUBLIC / "favicon.ico", format="ICO", sizes=ico_sizes
    )
    # The repository root copy is a leftover AI Studio upload; keep it in step
    # with the served one so no stale 577 KB artefact stays in the tree.
    (ROOT / "favicon.ico").write_bytes((PUBLIC / "favicon.ico").read_bytes())

    og_card(mark).save(PUBLIC / "og-image.png", optimize=True)
    on_paper(mark, 1024).convert("RGB").save(PUBLIC / "og-badge.png", optimize=True)

    for path in sorted(PUBLIC.glob("favicon*")) + [PUBLIC / "og-image.png", PUBLIC / "og-badge.png", PUBLIC / "apple-touch-icon.png", PUBLIC / "media/brand-emblem.png"]:
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size:,} B")
    return 0


if __name__ == "__main__":
    sys.exit(main())
