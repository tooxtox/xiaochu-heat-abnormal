from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

root = Path("export/v45")
font = ImageFont.truetype("assets/fonts/NotoSansSC.ttf", 17)
names = {f["id"]: f["title"] for f in json.loads((root / "44.json").read_text(encoding="utf8"))["frames"]}
for folder in sorted(root.glob("4?-*")):
    if not folder.is_dir():
        continue
    sheet = Image.new("RGB", (1600, 7 * 207), "#101722")
    d = ImageDraw.Draw(sheet)
    for j, (id, name) in enumerate(names.items()):
        f = folder / (id + ".jpg")
        if not f.exists():
            continue
        x, y = j % 5 * 320, j // 5 * 207
        sheet.paste(Image.open(f).resize((318, 179), Image.Resampling.LANCZOS), (x, y))
        d.text((x + 6, y + 180), id + "  " + name, font=font, fill="#d4e4e9")
    sheet.save(root / (folder.name + ".jpg"), quality=94)
for mode in ("set", "full"):
    out = root / ("compare-" + mode)
    out.mkdir(exist_ok=True)
    for id, name in names.items():
        if not (root / ("45-" + mode) / (id + ".jpg")).exists():
            continue
        pair = Image.new("RGB", (3840, 1120), "#101722")
        d = ImageDraw.Draw(pair)
        for j in range(2):
            pair.paste(Image.open(root / (str(44 + j) + "-" + mode) / (id + ".jpg")), (1920 * j, 40))
            d.text(
                (1920 * j + 17, 7),
                "V" + str(44 + j) + "    /    " + id + "   " + name,
                font=font,
                fill="#e6edde",
            )
        pair.save(out / (id + ".jpg"), quality=95)
