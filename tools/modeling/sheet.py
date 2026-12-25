from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

root = Path("export/v45")
font = ImageFont.truetype("assets/fonts/NotoSansSC.ttf", 17)
names = {}
for version in ("44", "45"):
    rows = json.loads((root / f"{version}.json").read_text(encoding="utf8"))["frames"]
    names[version] = {f["id"]: f["title"] for f in rows}
for folder in sorted(root.glob("4?-*")):
    if not folder.is_dir():
        continue
    version = folder.name[:2]
    labels = names[version]
    sheet = Image.new("RGB", (1600, 7 * 207), "#101722")
    d = ImageDraw.Draw(sheet)
    for j, (id, name) in enumerate(labels.items()):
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
    for id in names["45"]:
        if not (root / ("45-" + mode) / (id + ".jpg")).exists():
            continue
        pair = Image.new("RGB", (3840, 1120), "#101722")
        d = ImageDraw.Draw(pair)
        for j in range(2):
            pair.paste(Image.open(root / (str(44 + j) + "-" + mode) / (id + ".jpg")), (1920 * j, 40))
            d.text(
                (1920 * j + 17, 7),
                "V" + str(44 + j) + "    /    " + id + "   " + names[str(44 + j)][id],
                font=font,
                fill="#e6edde",
            )
        pair.save(out / (id + ".jpg"), quality=95)
