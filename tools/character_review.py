"""Package four existing character stills for review, without touching shot locks."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("images", nargs=4, type=Path, help="Front, 35 degrees, action, pairing (540x960 PNGs)")
    parser.add_argument("--out", type=Path, required=True, help="New directory for this revision")
    parser.add_argument("--labels", nargs=4, default=["Front / 0°", "Three-quarter / 35°", "Action", "Cast pairing"])
    args = parser.parse_args()
    records = []
    for src, label in zip(args.images, args.labels):
        with Image.open(src) as im:
            if im.format != "PNG" or im.size != (540, 960):
                parser.error(f"{src} must be a 540x960 PNG")
            im.load()
        records.append(dict(label=label, source=str(src), sha256=digest(src)))
    if len({r["sha256"] for r in records}) != 4:
        parser.error("Duplicate views detected. Supply four distinct frames.")
    out = args.out
    if out.exists():
        parser.error("Choose a new review directory to preserve existing evidence.")
    views = out / "views"
    views.mkdir(parents=True)
    sheet = Image.new("RGB", (1080, 1920))
    draw = ImageDraw.Draw(sheet)
    font_path = Path("C:/Windows/Fonts/segoeuib.ttf")

    def font(size):
        return ImageFont.truetype(str(font_path), size) if font_path.exists() else ImageFont.load_default(size=size)

    for i, (src, label) in enumerate(zip(args.images, args.labels)):
        dst = views / f"f_{i:02}.png"
        shutil.copyfile(src, dst)
        if digest(dst) != records[i]["sha256"]:
            raise RuntimeError(f"Frame changed while copying {src}")
        x, y = (i % 2) * 540, (i // 2) * 960
        with Image.open(dst) as im:
            sheet.paste(im.convert("RGB"), (x, y))
        draw.rectangle((x, y, x+539, y+68), fill="#1b2028")
        draw.text((x+24, y+33), f"{i+1:02}", font=font(22), anchor="lm", fill="#efb75e")
        title = font(29)
        if title.getlength(label) > 445:
            title = font(max(1, int(29*445/title.getlength(label))))
        draw.text((x+78, y+32), label, font=title, anchor="lm", fill="#fff8e8")
    draw.rectangle((538, 0, 541, 1919), fill="#13181e")
    image = out / "character_4up.jpg"
    sheet.resize((540, 960), Image.Resampling.LANCZOS).save(image, quality=98, subsampling=0)
    checker = Path(__file__).resolve().parents[1] / "checkers" / "look_check.py"
    scan = subprocess.run([sys.executable, str(checker), str(views), "--fps", "1",
                           "--max-black", "0.03", "--out", str(out / "look")])
    report = json.loads((out / "look/look_report.json").read_text(encoding="utf-8"))
    ok = (scan.returncode == 0 and report["frames_checked"] == 4
          and not report["fails"] and not report["warnings"])
    result = dict(views=records, sheetSha256=digest(image), look="PASS" if ok else "FAIL")
    (out / "review.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"Character look {result['look']} | {image} | Human review pending")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
