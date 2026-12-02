"""
Regenerates the brand images in public/ from site.config.ts:
  - favicon.svg           (browser tab icon: first letter of logo.main)
  - apple-touch-icon.png  (180x180 phone home-screen icon)
  - og-image.png          (1200x630 preview shown when the link is shared on WhatsApp/Facebook)

Run from the frontend/ folder after changing name / logo / tagline / address in site.config.ts:
    python scripts/make_brand_images.py
Needs Pillow:  pip install pillow
Replace these files with a designer's logo/photos any time; this script is only a quick default.
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CONFIG = (ROOT / "site.config.ts").read_text(encoding="utf-8")
PUBLIC = ROOT / "public"
ACCENT, BG, FG, MUTED = "#ff5500", "#0b0b0c", "#f1f3f7", "#a3a3a3"


def field(key: str, block: str | None = None) -> str:
    text = CONFIG
    if block:
        m = re.search(rf"\b{block}\s*:\s*\{{(.*?)\}}", CONFIG, re.S)
        text = m.group(1) if m else ""
    m = re.search(rf"^\s*{key}\s*:\s*'((?:[^'\\]|\\.)*)'", text, re.M)
    return m.group(1).replace("\\'", "'") if m else ""


name = field("name")
logo_main = field("main", "logo") or name
tagline = field("tagline")
area, city = field("area", "address"), field("city", "address")
letter = (logo_main.strip() or "G")[0].upper()


def font(size: int, bold: bool = False):
    for f in (["arialbd.ttf", "DejaVuSans-Bold.ttf"] if bold else ["arial.ttf", "DejaVuSans.ttf"]):
        for base in ("C:/Windows/Fonts/", "/usr/share/fonts/truetype/dejavu/", "/Library/Fonts/", ""):
            try:
                return ImageFont.truetype(base + f, size)
            except OSError:
                pass
    return ImageFont.load_default()


def draw_icon(d: ImageDraw.ImageDraw, x: int, y: int, size: int):
    d.rounded_rectangle([x, y, x + size, y + size], radius=size * 14 // 64, fill=BG, outline="#2a2a2a", width=max(1, size // 64))
    f = font(int(size * 0.62), bold=True)
    d.text((x + size / 2, y + size / 2), letter, font=f, fill=ACCENT, anchor="mm")


# favicon.svg
(PUBLIC / "favicon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    f'<rect width="64" height="64" rx="14" fill="{BG}"/>'
    f'<text x="32" y="45" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="40" fill="{ACCENT}">{letter}</text>'
    "</svg>\n",
    encoding="utf-8",
)

# apple-touch-icon.png
im = Image.new("RGB", (180, 180), BG)
draw_icon(ImageDraw.Draw(im), 0, 0, 180)
im.save(PUBLIC / "apple-touch-icon.png")

# og-image.png
im = Image.new("RGB", (1200, 630), BG)
d = ImageDraw.Draw(im)
d.rectangle([0, 0, 1200, 8], fill=ACCENT)
draw_icon(d, 80, 80, 110)
title_font = font(84, bold=True)
while d.textlength(name.upper(), font=title_font) > 1040 and title_font.size > 40:
    title_font = font(title_font.size - 4, bold=True)
d.text((80, 240), name.upper(), font=title_font, fill=FG)
d.text((80, 350), f"Car Service & Repair in {', '.join(filter(None, [area, city]))}", font=font(44), fill=ACCENT)
d.text((80, 430), "Periodic service  ·  AC repair  ·  Denting & painting  ·  Detailing", font=font(30), fill=MUTED)
d.text((80, 530), tagline or "Book online  ·  Genuine parts  ·  Pickup & drop", font=font(30, bold=True), fill=FG)
im.save(PUBLIC / "og-image.png", optimize=True)

print(f"Generated favicon.svg, apple-touch-icon.png, og-image.png for '{name}'")
