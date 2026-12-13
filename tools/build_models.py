"""tools/modeling/blender.cmd --python tools/build_models.py -- test|all|asset ..."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "modeling"))
from mesh import *


def turbine(damaged=False):
    p = (0, 0, 0)
    # Cross sections of the machined intake, stator seat and pressure casing.
    turn(
        "ink",
        p,
        [
            (0.31, -0.55),
            (1.29, -0.55),
            (1.55, -0.37),
            (1.55, 0.16),
            (1.23, 0.35),
            (1.14, 0.28),
            (1.14, -0.25),
            (0.31, -0.28),
        ],
        80,
    )
    turn("steel", p, [(1.13, 0.26), (1.2, 0.14), (1.46, 0.22), (1.45, 0.36), (1.23, 0.44), (1.16, 0.39)], 96)
    turn("amber", p, [(0.42, -0.22), (1.18, -0.22), (1.18, -0.18), (0.42, -0.18)], 72)
    turn("bronze", p, [(0.2, -0.48), (0.51, -0.36), (0.53, 0.14), (0.46, 0.36), (0.32, 0.4), (0.23, 0.3)], 64)
    turn("ink", p, [(0.02, -0.42), (0.33, -0.42), (0.35, 0.35), (0.29, 0.44), (0.19, 0.51), (0.02, 0.53)], 48)
    turn("mint", p, [(0.19, 0.49), (0.24, 0.46), (0.24, 0.50), (0.19, 0.52)], 48)
    for i in range(27):
        a = tau * i / 27
        if damaged and 7 <= i <= 10:
            continue
        blade = []
        for j in range(8):
            t = j / 7
            r = 0.48 + 0.68 * t
            ring = []
            for l in range(10):
                u = cos(l * tau / 10)
                ring.append(
                    polar(
                        p,
                        r,
                        a + 0.32 * t * t + u * (0.17 - 0.057 * t),
                        0.082 + 0.14 * (1 - t) * u - 0.078 * u * u + 0.018 * sin(l * tau / 10),
                    )
                )
            blade.append(ring)
        loft("steel" if i % 3 else "enamel", blade)
    for j in range(12):
        a = tau * j / 12
        if damaged and j in (3, 4):
            continue
        turn(
            "signal" if j in (2, 8) else "porcelain",
            p,
            [(1.42, -0.41), (1.65, -0.44), (1.72, -0.28), (1.72, 0.21), (1.59, 0.37), (1.41, 0.34)],
            10,
            a + 0.019,
            tau / 12 - 0.038,
        )
        turn("ink", p, [(1.48, 0.36), (1.57, 0.38), (1.57, 0.4), (1.48, 0.41)], 8, a + 0.115, 0.29)
        for k in range(5):
            b = a + 0.172 + k * 0.045
            plate("bronze", polar(p, 1.53, b, 0.42), 0.14, 0.032, 0.045, 0.008, b + 0.34)
        for off in (0.065, 0.46):
            turn(
                "steel",
                polar(p, 1.32, a + off, 0.41),
                [(0.02, 0), (0.065, 0), (0.065, 0.052), (0.04, 0.067), (0.024, 0.06)],
                6,
            )
        for r in (1.75, 1.83):
            turn("bronze", p, [(r, -0.25), (r + 0.06, -0.25), (r + 0.06, -0.19), (r, -0.19)], 12, a, 0.525)
        plate("ink", polar(p, 1.76, a, -0.22), 0.3, 0.095, 0.21, 0.023, a)
    for s in (-1, 1):
        hose(
            "signal",
            (s * 1.58, 0.42, -0.31),
            (s * 2.45, 0.35, -0.19),
            (s * 1.6, -1.45, 0.43),
            (s * 1.06, -1.39, 0.06),
            0.074,
        )
        panel(
            "enamel",
            [(s * x, y) for x, y in [(1.35, -0.76), (1.69, -0.94), (1.94, -1.9), (0.68, -1.9), (0.72, -1.24)]],
            -0.08,
            0.78,
        )
        panel(
            "ink",
            [(s * x, y) for x, y in [(1.4, -1.13), (1.53, -1.22), (1.65, -1.77), (0.86, -1.77)]],
            0.331,
            0.045,
        )
        plate("steel", (s * 1.32, -1.93, -0.05), 1.47, 0.1, 1.27)
    for j in range(8):
        turn(
            "steel",
            polar(p, 0.407, j * tau / 8, 0.371),
            [(0.006, 0), (0.039, 0), (0.04, 0.05), (0.01, 0.057)],
            6,
        )
    finish("machinery", "rupture" if damaged else "turbine", not damaged, 0.012)


args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["test"]
if any(a in args for a in ("test", "all", "turbine")):
    begin()
    turbine()

from kits import catalog

catalog["rupture"] = lambda: turbine(True)
for name, build in catalog.items():
    if "all" in args or name in args:
        begin()
        build()
