"""Tileable finish fields. R and B carry pigment, G carries roughness, A carries relief."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import subprocess

root = Path(__file__).resolve().parents[2]
tmp = root / "work/v45"
size = 512
rng = np.random.default_rng(451)
y, x = np.mgrid[0:size, 0:size] / size


def wash(w, h):
    a = rng.normal(size=(h, w)).astype("f")
    return np.array(Image.fromarray(np.tile(a, (3, 3))).resize((3 * size, 3 * size), Image.Resampling.BICUBIC))[
        size : 2 * size, size : 2 * size
    ]


def tile(path, albedo, rough, relief, tint=0):
    f = root / "assets/textures" / path
    f.parent.mkdir(exist_ok=True, parents=True)
    a = np.clip(np.stack([albedo, rough + 0 * x, albedo + tint, 0.5 + relief], axis=2) * 255, 1, 254).astype(
        "uint8"
    )
    src = tmp / (f.name + ".png")
    Image.fromarray(a).save(src)
    subprocess.run(
        [
            tmp / "package/bin/win/x64/basisu.exe",
            "-ktx2",
            "-uastc",
            "-linear",
            "-mipmap",
            "-file",
            src,
            "-output_file",
            f.with_suffix(".ktx2"),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )


scratch = wash(5, 450)
brush = wash(6, 72)
chips = (wash(21, 20) + 0.4 * wash(128, 128) > 1.75) * 1.0
tile(
    "metal/coat",
    0.84 + 0.028 * brush - 0.23 * chips + 0.04 * wash(4, 4),
    0.9 - 0.44 * chips,
    0.07 * brush - 0.3 * chips,
    -0.08 * chips,
)
tile(
    "metal/brushed", 0.8 + 0.06 * scratch + 0.035 * brush, 0.72 + 0.11 * scratch, 0.04 * scratch, 0.035 * brush
)
grain = wash(100, 100)
cracks = Image.new("L", (512, 512))
d = ImageDraw.Draw(cracks)
for i in range(12):
    a, b = rng.integers(80, 430, 2)
    for j in range(10):
        c, e = a + rng.integers(-8, 8), b + rng.integers(2, 8)
        d.line((a, b, c, e), 190 - j * 13, 1)
        a, b = c, e
pit = 0.22 * (grain > 1.53) + np.asarray(cracks) / 360
tile("concrete/stone", 0.81 + 0.075 * wash(7, 9) + 0.04 * grain - pit, 0.99, 0.1 * grain - pit)
wood = np.sin(170 * y + 4 * wash(3, 12) + 0.7 * brush)
tile("wood/grain", 0.82 + 0.09 * wood + 0.065 * brush, 0.89, 0.12 * wood, -0.07)
tile("glass/smear", 0.93 + 0.025 * wash(22, 5), 0.58 + 0.14 * wash(9, 4), 0.01 * grain)
tile("plastic/grip", 0.77 + 0.04 * grain, 0.92, 0.16 * grain)
weave = np.sin(2 * np.pi * 96 * x) * np.cos(2 * np.pi * 96 * y)
tile("fabric/twill", 0.84 + 0.1 * weave + 0.07 * wash(4, 7), 0.97, 0.27 * weave)
tile(
    "wood/veins",
    0.85 + 0.085 * np.cos(65 * y + 4 * np.sin(19 * x)) + 0.06 * wash(3, 9),
    0.97,
    0.075 * brush,
    -0.06,
)
