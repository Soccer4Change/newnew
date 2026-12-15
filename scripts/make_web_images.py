"""Make web-sized copies of every photo in images/ (originals untouched).

Run from the repo root:  python3 scripts/make_web_images.py
Writes public/images/web/<name>.jpg (max 1800px) and public/images/web/thumbs/<name>.jpg (max 600px).
They live in public/ because the site is built with Vite, which copies public/ as-is.
Filenames are lowercased so links work on case-sensitive servers.
"""
from pathlib import Path
from PIL import Image, ImageOps

SRC = Path("images")
OUT = Path("public/images/web")
SIZES = [(OUT, 1800, 400_000), (OUT / "thumbs", 600, 80_000)]

def save_under(img, path, max_bytes):
    """Lower quality, then shrink, until the file fits under max_bytes."""
    while True:
        for q in (80, 74, 68, 62, 56):
            img.save(path, "JPEG", quality=q, optimize=True, progressive=True)
            if path.stat().st_size <= max_bytes:
                return
        img = img.resize((int(img.width * 0.85), int(img.height * 0.85)), Image.LANCZOS)

for src in sorted(SRC.iterdir()):
    if src.suffix.lower() not in (".jpg", ".jpeg"):
        continue
    img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    name = src.stem.lower().replace(" ", "-") + ".jpg"
    for folder, edge, limit in SIZES:
        folder.mkdir(parents=True, exist_ok=True)
        copy = img.copy()
        copy.thumbnail((edge, edge), Image.LANCZOS)
        save_under(copy, folder / name, limit)
    print("ok", name)
