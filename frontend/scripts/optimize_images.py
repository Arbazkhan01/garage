"""
Turns the photos in images-src/ into small, responsive WebP files for the website.

    python scripts/optimize_images.py        (run inside frontend/, needs: pip install Pillow)

For every images-src/<name>.jpg|jpeg|png|webp it writes
    public/images/<name>-<width>.webp   one per width in WIDTHS (never upscaled)
    public/images/<name>.webp           a default copy, at most 1200px wide
and records the sizes in src/data/imageManifest.json, which `responsiveImage()` in
src/config/images.ts reads to build `srcset`/`sizes`/`width`/`height` for <img> tags.

To use your own photo: drop it in images-src/ (name it e.g. hero.jpg to replace the hero),
run this script, and reference it in code/data as "/images/<name>.webp".
Keep the originals large (1600-2400px wide); this script makes the small versions.
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is missing: pip install Pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "images-src"
OUT = ROOT / "public" / "images"
MANIFEST = ROOT / "src" / "data" / "imageManifest.json"

WIDTHS = [160, 320, 480, 800, 1200, 1600, 2000]
DEFAULT_MAX = 1200
QUALITY = 74
EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def save(img: Image.Image, width: int, dest: Path) -> None:
    height = round(img.height * width / img.width)
    resized = img if width == img.width else img.resize((width, height), Image.LANCZOS)
    resized.save(dest, "WEBP", quality=QUALITY, method=6)


def main() -> None:
    sources = sorted(p for p in SRC.iterdir() if p.suffix.lower() in EXTS) if SRC.exists() else []
    if not sources:
        sys.exit(f"No images found in {SRC}")

    # Rebuild from scratch so renamed/removed photos don't leave stale files behind.
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir(parents=True)

    manifest: dict[str, dict] = {}
    total_in = total_out = 0
    for src in sources:
        name = src.stem
        with Image.open(src) as opened:
            img = ImageOps.exif_transpose(opened).convert("RGB")
        widths = [w for w in WIDTHS if w < img.width] + [min(img.width, WIDTHS[-1])]
        widths = sorted(set(widths))
        for w in widths:
            save(img, w, OUT / f"{name}-{w}.webp")
        default_w = max(w for w in widths if w <= DEFAULT_MAX) if min(widths) <= DEFAULT_MAX else widths[0]
        shutil.copyfile(OUT / f"{name}-{default_w}.webp", OUT / f"{name}.webp")

        manifest[name] = {"widths": widths, "width": img.width, "height": img.height}
        size_in = src.stat().st_size
        size_out = (OUT / f"{name}-{default_w}.webp").stat().st_size
        total_in += size_in
        total_out += size_out
        print(f"{name:32} {img.width}x{img.height}  {size_in // 1024:>5} KB -> {size_out // 1024:>4} KB @ {default_w}px")

    MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"\n{len(sources)} images. Originals {total_in // 1024} KB -> default WebP {total_out // 1024} KB.")
    print(f"Wrote {OUT.relative_to(ROOT)} and {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
