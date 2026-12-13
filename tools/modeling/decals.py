"""Print the equipment transfer sheets using the bundled OFL typeface."""

from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

p = Path("assets/textures/decals")
p.mkdir(parents=True, exist_ok=True)
font = lambda n: ImageFont.truetype("assets/fonts/NotoSansJP.ttf", n)
for name, title, sub, color in [
    ("lock", "隔離扉   /   02", "INTERLOCK   —   OBSERVATORY", "#ecae56"),
    ("heat", "高温注意", "COOLANT   /   HX - 03", "#e76035"),
    ("panel", "配電   /   B", "AUXILIARY   BUS    07", "#52bbbc"),
]:
    im = Image.new("RGB", (768, 192), "#12202c")
    d = ImageDraw.Draw(im)
    d.rectangle((5, 5, 762, 186), outline=color, width=6)
    for i in range(5):
        x = 84 + 26 * i
        d.polygon([(x, 27), (x + 16, 27), (x - 46, 163), (x - 62, 163)], fill=color)
    d.text((234, 1), title, "#f9efdc", font=font(76))
    d.text((237, 120), sub, color, font=font(29))
    im.save(p / (name + ".png"))
