from mesh import *


def drum(key, x, y, z, section, n=32):
    loft(
        key,
        [[(x + r * cos(i * tau / n), y + h, z + r * sin(i * tau / n)) for i in range(n)] for h, r in section],
    )


def exchanger():
    drum("ink", 0, 0, 0, [(0, 1.55), (0.4, 1.72), (1, 1.38), (6.8, 1.38), (7.6, 1.1), (8, 0.73)])
    for y in (0.45, 2, 5.98, 7):
        drum("porcelain", 0, y, 0, [(0, 1.41), (0.13, 1.61), (0.32, 1.61), (0.42, 1.41)], 44)
        drum("signal", 0, y + 0.2, 0, [(0, 1.626), (0.09, 1.626)], 44)
    for i in range(22):
        a = tau * i / 22
        x, z = 1.36 * cos(a), 1.36 * sin(a)
        duct("bronze", [(x, 0.86, z), (x * 1.15, 1.2, z * 1.15), (x * 1.15, 1.85, z * 1.15), (x, 2, z)], 0.091)
        duct(
            "bronze" if i % 3 else "signal",
            [(x, 2.38, z), (1.13 * x, 2.58, 1.13 * z), (1.13 * x, 5.83, 1.13 * z), (x, 6, z)],
            0.083,
        )
        if i % 2:
            duct("steel", [(x, 6.4, z), (x, 6.95, z), (x * 0.42, 7.87, z * 0.42)], 0.102)
    for i in range(14):
        y = 2.7 + 0.22 * i
        drum("enamel" if i not in (3, 11) else "amber", 0, y, 0, [(0, 1.58), (0.03, 1.68), (0.072, 1.65)], 40)
    for s in [-1, 1]:
        hose("signal", (s * 0.4, 7.63, 0), (s * 0.48, 9.5, 0), (s * 2.52, 8.9, 0), (s * 2.52, 6.2, 0), 0.24)
        duct(
            "steel",
            [(s * 2.52, 6.24, 0), (s * 2.52, 0.84, 0), (s * 2.19, 0.55, 0), (s * 1.5, 0.55, 0)],
            0.235,
            16,
        )
        for y in [1, 3, 5, 6.1]:
            drum("ink", s * 2.52, y, 0, [(0, 0.3), (0.13, 0.32), (0.25, 0.25)], 16)
    plate("ink", (0, 4, 1.68), 0.65, 4.4, 0.26, 0.16)
    for i in range(9):
        plate("mint" if i < 6 else "steel", (0, 2.78 + i * 0.31, 1.83), 0.32, 0.18, 0.05)
    finish("industrial", "exchanger")


def gantry():
    for s in [-1, 1]:
        for z in (-0.43, 0.43):
            panel(
                "enamel",
                [
                    (s * x, y)
                    for x, y in [(6, 0), (6, 5.7), (4.3, 7.9), (0, 8.76), (0, 9.2), (7.5, 9.2), (7.5, 0)]
                ],
                z,
                0.16,
            )
            panel(
                "ink",
                [(s * x, y) for x, y in [(6.5, 1), (6.5, 5.9), (4.9, 8.11), (6.91, 8.1), (6.91, 1)]],
                z * 1.23,
                0.06,
            )
        for j in range(4):
            x = s * (0.5 + j * 1.18)
            plate("steel", (x, 8.89 - 0.13 * j, 0), 0.29, 0.54, 1.1, 0.06, -s * 0.19)
        for y in (0.5, 1.15, 3.6, 5.5, 7.5):
            plate("porcelain", (s * 6.76, y, 0), 1.62, 0.25, 1.25)
        plate("signal", (s * 6.68, 2.5, 0.56), 0.76, 1.83, 0.15, 0.18)
        for i in range(4):
            plate("ink", (s * 6.68, 2.16 + i * 0.24, 0.65), 0.61, 0.107, 0.06, 0.02, s * 0.42)
        duct("steel", [(s * 5.87, 0, 0), (s * 5.87, 5.6, 0), (s * 4.26, 7.73, 0), (0, 8.55, 0)], 0.102)
        plate("mint", (s * 5.92, 4.41, 0.34), 0.13, 1.49, 0.16)
    finish("architecture", "gantry", bevel=0.026)


def deck(road=False):
    # Modules are 8m by 6m. Folded side sills, expansion seam, inspection slots.
    plate("road" if road else "ink", (0, -0.31, 0), 7.995, 0.43, 5.99)
    for i in range(4):
        x = -3 + i * 2
        plate("road" if road else "enamel", (x, -0.055, 0), 1.984, 0.11, 5.96)
        if not road:
            for s in [-1, 1]:
                for j in range(5):
                    plate("rubber", (x + s * 0.58, 0.003, 2.33 + j * 0.085), 0.55, 0.008, 0.045)
    for s in (-1, 1):
        plate(
            "stone" if road else "steel",
            (s * 3.8, 0.04 if road else -0.01, 0),
            0.37,
            0.18 if road else 0.04,
            5.99,
        )
        plate("porcelain" if road else "sand", (s * 3.4, 0.006, 0), 0.11, 0.01, 5.99)
        if road:
            plate("stone", (s * 0.16, 0.006, 0), 0.075, 0.01, 3.5)
    finish("city" if road else "architecture", "road" if road else "deck")


def rail():
    for x in (-2.82, 0, 2.82):
        panel(
            "ink",
            [
                (x - 0.16, 0),
                (x + 0.16, 0),
                (x + 0.12, 0.17),
                (x + 0.047, 0.28),
                (x + 0.047, 1.2),
                (x - 0.047, 1.2),
                (x - 0.047, 0.28),
                (x - 0.12, 0.17),
            ],
            0,
            0.18,
        )
    duct("porcelain", [(-3, 0.56, 0), (3, 0.56, 0)], 0.029)
    duct("signal", [(-3, 1.16, 0), (3, 1.16, 0)], 0.057)
    plate("enamel", (0, 0.07, 0), 5.98, 0.14, 0.14)
    finish("architecture", "rail")


catalog = {"exchanger": exchanger, "gantry": gantry, "deck": deck, "rail": rail, "road": lambda: deck(True)}


def fan(x, y, z, r):
    turn("steel", (x, y, z), [(r * 0.86, 0), (r, 0), (r, r * 0.16), (r * 0.91, r * 0.22)], 24)
    for j in range(9):
        a = tau * j / 9
        loft(
            "plastic",
            [
                [
                    polar((x, y, z), r * u, a + u * 0.61 + v, r * w)
                    for v, w in [(-0.26, 0.17), (0.17, 0.06), (0.2, 0.09), (-0.2, 0.2)]
                ]
                for u in (0.12, 0.46, 0.86)
            ],
        )
    turn("rubber", (x, y, z), [(0.01, 0), (r * 0.24, 0), (r * 0.23, r * 0.23), (0.01, r * 0.25)], 12)


def screen(x, y, z, w, h):
    plate("rubber", (x, y, z), w, h, 0.16, 0.08)
    plate("lcd", (x, y, z + 0.09), w * 0.934, h * 0.87, 0.035)
    for i in range(18):
        a = x + w * (i - 8.5) * 0.043
        b = h * (0.06 + 0.19 * (1 + sin(i * 0.74)) * (1 + cos(i * 1.7) * 0.48))
        plate("mint" if i < 14 else "amber", (a, y - h * 0.28 + b * 0.5, z + 0.113), w * 0.019, b, 0.01)
    for i in range(4):
        plate(
            "steel", (x - w * 0.31, y + h * (0.33 - i * 0.045), z + 0.115), w * (0.23 - i * 0.041), 0.012, 0.015
        )


def console(wide):
    for s in [-1, 1]:
        loft(
            "enamel",
            [
                [(s * 1.03 + x, y, j + z) for x, z in rect(w, d, 0.075)]
                for y, w, d, j in [
                    (0, 0.54, 1.17, 0),
                    (0.16, 0.53, 1.17, 0),
                    (0.68, 0.29, 0.7, -0.22),
                    (1, 0.45, 1.4, 0.04),
                ]
            ],
        )
        plate("signal", (s * 1.03, 0.19, 0.5), 0.33, 0.09, 0.07)
    loft(
        "porcelain",
        [
            [(x, y, d + z) for x, z in rect(w, h, 0.15)]
            for y, w, h, d in [(0.91, 2.63, 1.3, 0), (1.06, 3, 1.73, 0.06), (1.15, 2.92, 1.69, 0.06)]
        ],
    )
    plate("ink", (0, 1.16, 0.36), 2.34, 0.05, 0.78)
    for j in range(5):
        for i in range(15):
            plate(
                "plastic" if i < 13 else "signal",
                (-0.97 + i * 0.14, 1.203, 0.15 + 0.109 * j),
                0.111,
                0.05,
                0.085,
            )
    plate("ink", (0, 1.54, -0.51), 2.41, 0.89, 0.38)
    if wide:
        screen(0, 1.97, -0.31, 2.76, 1.31)
    else:
        screen(-0.52, 1.78, -0.3, 1.58, 1.04)
        screen(0.86, 1.95, -0.32, 0.94, 1.42)
    for i in range(7):
        plate("mint" if i == 3 else "rubber", (-1.2 + i * 0.108, 1.053, 0.928), 0.072, 0.061, 0.04)
    finish("electronics", "scope" if wide else "console", bevel=0.013)


def rack(power):
    plate("ink", (0, 1.54, -0.2), 1.57, 3.06, 0.89, 0.1)
    for s in [-1, 1]:
        panel(
            "porcelain",
            [
                (s * x, y)
                for x, y in [(0.66, 0.07), (0.66, 2.96), (0.74, 3.12), (0.85, 3.09), (0.85, 0.29), (0.76, 0.07)]
            ],
            0.02,
            1.22,
        )
        plate("enamel", (s * 0.72, 1.6, 0.65), 0.064, 2.47, 0.06)
    screen(0, 2.81, 0.46, 1.31, 0.42)
    if power:
        for i in range(3):
            x = (i - 1) * 0.406
            plate("steel", (x, 1.47, 0.39), 0.39, 1.81, 0.32)
            for j in range(6):
                y = 0.76 + j * 0.28
                plate("rubber", (x, y, 0.579), 0.31, 0.2, 0.13)
                plate("signal", (x, y, 0.65), 0.18, 0.064, 0.06)
            hose("bronze", (x, 0.72, 0.46), (x, 0.36, 1.12), (0.2, 0.3, 0.29), (0.45, 0.28, 0.11), 0.033)
    else:
        for i in range(9):
            y = 0.88 + 0.191 * i
            plate("plastic", (0, y, 0.38), 1.3, 0.177, 0.39)
            for k in range(11):
                plate("rubber", (-0.522 + 0.082 * k, y, 0.58), 0.066, 0.074, 0.018)
            for k in range(3):
                plate("mint" if (i + k) % 5 else "amber", (0.39 + 0.084 * k, y, 0.594), 0.037, 0.043, 0.015)
            hose(
                "bronze" if i % 2 else "ink",
                (-0.22, y, 0.58),
                (-0.41, y + 0.06, 0.82),
                (-0.68, y, 0.75),
                (-0.58, y - 0.21, 0.62),
                0.014,
                8,
            )
        for x in [-0.31, 0.31]:
            fan(x, 0.43, 0.53, 0.294)
        plate("glass", (0, 1.47, 0.745), 1.36, 2.72, 0.028)
        plate("steel", (0.58, 1.47, 0.79), 0.052, 0.46, 0.08)
    finish("electronics", "breaker" if power else "rack")


def wall(window):
    for s in [-1, 1]:
        plate("ink", (s * 1.87, 2.5, 0), 0.26, 5, 0.6)
        plate("porcelain", (s * 1.84, 2.55, 0.32), 0.09, 4.82, 0.12)
    plate("enamel", (0, 0.47, 0), 3.62, 0.94, 0.48)
    plate("enamel", (0, 4.61, 0), 3.62, 0.78, 0.48)
    if window:
        plate("glass", (0, 2.57, 0), 3.53, 3.29, 0.1)
        for x in [-1.16, 1.16]:
            plate("steel", (x, 2.58, 0), 0.066, 3.3, 0.27)
        for y in (1, 3.6, 4.18):
            plate("steel", (0, y, 0), 3.64, 0.084, 0.26)
    else:
        plate("ink", (0, 2.6, -0.09), 3.63, 3.5, 0.23)
        panel(
            "porcelain",
            [(-1.68, 1.25), (-1.36, 1), (1.62, 1), (1.62, 2.91), (0.74, 3.78), (-1.68, 3.78)],
            0.08,
            0.25,
        )
        plate("signal", (-0.58, 3.39, 0.218), 2, 0.14, 0.03)
        plate("enamel", (-0.13, 2.13, 0.222), 2.32, 1.65, 0.09, 0.2)
        for j in range(8):
            plate("ink", (-0.12, 1.61 + j * 0.135, 0.29), 1.84, 0.072, 0.064)
        for y in (0.29, 0.65, 4, 4.63):
            duct("bronze", [(-2, y, 0.27), (2, y, 0.27)], 0.084)
    finish("architecture", "window" if window else "vent")


def hatch():
    for s in [-1, 1]:
        panel(
            "ink",
            [
                (s * x, y)
                for x, y in [(1.53, 0), (1.53, 3.7), (0.96, 4.28), (0, 4.28), (0, 5.13), (2.5, 5.13), (2.5, 0)]
            ],
            0,
            1,
        )
        panel(
            "porcelain",
            [(s * x, y) for x, y in [(0, 0), (1.51, 0), (1.51, 3.65), (0.94, 4.24), (0, 4.24)]],
            0,
            0.5,
        )
        panel(
            "enamel",
            [(s * x, y) for x, y in [(0.1, 0.35), (1.42, 0.35), (1.42, 2.16), (0.94, 2.4), (0.1, 2.4)]],
            0.252,
            0.09,
        )
        plate("rubber", (s * 0.76, 3.17, 0.27), 1.17, 0.81, 0.13, 0.19)
        plate("glass", (s * 0.76, 3.17, 0.36), 1, 0.67, 0.07, 0.16)
        plate("mint", (s * 1.7, 2, 0.54), 0.092, 2.95, 0.11)
        for j in range(5):
            plate("sand", (s * 2.07, 0.53 + j * 0.38, 0.52), 0.51, 0.17, 0.07, 0.02, s * 0.48)
    plate("signal", (0, 4.72, 0.53), 2.2, 0.36, 0.09)
    turn("steel", (0, 1.89, 0.32), [(0.27, 0), (0.43, 0), (0.42, 0.17), (0.29, 0.2)], 24)
    for a in range(3):
        plate("signal", (0, 1.89, 0.52), 0.61, 0.064, 0.07, 0.02, a * pi / 3)
    finish("architecture", "lock", bevel=0.019)


def arm():
    drum("ink", 0, 0, 0, [(0, 0.85), (0.17, 0.87), (0.35, 0.53), (1, 0.47)])
    for i, (x, y, X, Y, w) in enumerate(
        [(0, 0.91, -1.03, 3.12, 0.49), (-1.03, 3.12, 1.35, 3.75, 0.36), (1.35, 3.75, 2.2, 2.79, 0.24)]
    ):
        a = math.atan2(Y - y, X - x)
        length = math.hypot(Y - y, X - x)

        def pt(u, v, z):
            return x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z

        for s in [-1, 1]:
            panel(
                "signal" if i == 0 else "sand",
                [
                    pt(u, v, 0)[:2]
                    for u, v in [
                        (0, -w),
                        (0.54 * length, -w * 0.62),
                        (length, -w * 0.6),
                        (length, w * 0.6),
                        (0.31 * length, w),
                        (0, w),
                    ]
                ],
                s * w * 0.62,
                w * 0.48,
            )
            plate("ink", pt(0.44 * length, 0.08, w * 0.91), length * 0.45, 0.13, 0.12, 0.05, a)
        duct("steel", [pt(0.16, -w * 1.11, 0), pt(length * 0.91, -w * 0.8, 0)], 0.079)
        duct("ink", [pt(0.16, -w * 1.11, 0), pt(length * 0.51, -w * 0.94, 0)], 0.114)
        hose("rubber", pt(0, 0, 0), pt(0, w * 2, 0), pt(length, w * 2, 0), pt(length, 0, 0), 0.056)
        turn("steel", (x, y, 0), [(0.04, -w), (w, -w), (w, w), (0.83 * w, w * 1.21), (0.04, w * 1.21)], 24)
        turn("ink", (x, y, 0), [(0.025, w), (0.52 * w, w), (0.51 * w, 1.27 * w), (0.026, 1.27 * w)], 16)
    for s in [-1, 1]:
        panel(
            "steel",
            [
                (2.2 + s * u, y)
                for u, y in [(0, 2.8), (0.32, 2.67), (0.34, 2.31), (0.13, 2.19), (0.19, 2.52), (0, 2.59)]
            ],
            0,
            0.26,
        )
    finish("machinery", "arm", bevel=0.018)


def pump():
    turn(
        "enamel", (0, 1, 0), [(0.1, -1), (0.55, -1), (0.78, -0.74), (0.78, 0.56), (0.56, 0.87), (0.1, 0.87)], 32
    )
    for j in range(15):
        a = j * tau / 15
        plate("steel", polar((0, 1, 0), 0.8, a, -0.23), 0.14, 0.06, 1.21, 0.025, a)
    fan(0, 1, 0.88, 0.52)
    hose("bronze", (0.32, 1.5, 0.57), (0.34, 2.37, 0.6), (1.28, 2.28, 0.56), (1.28, 1.48, 0.56), 0.152)
    drum("ink", 1.28, 0, 0.56, [(0, 0.3), (0.33, 0.23), (1.32, 0.21), (1.45, 0.33), (1.56, 0.31)])
    turn("signal", (1.28, 1.21, 0.86), [(0.32, 0), (0.38, 0), (0.38, 0.075), (0.32, 0.075)], 28)
    for i in range(3):
        plate("signal", (1.28, 1.21, 0.88), 0.67, 0.04, 0.06, 0.01, i * pi / 3)
    plate("ink", (0.32, 0.155, 0), 2.62, 0.31, 2.18)
    finish("machinery", "pump")


catalog.update(
    console=lambda: console(False),
    scope=lambda: console(True),
    rack=lambda: rack(False),
    breaker=lambda: rack(True),
    vent=lambda: wall(False),
    window=lambda: wall(True),
    lock=hatch,
    arm=arm,
    pump=pump,
)


def tower(floors, damage=False, lite=False):
    # Load-bearing spine and return walls. A diagonal shear removes bays on upper floors.
    h = 3.24
    for i in range(floors):
        y = i * h
        left = -5.6
        right = 5.6 - max(0, i - floors * 0.35) * 1.57 if damage else 5.6
        if lite:
            plate("concrete", (0, y + h * 0.5, 0), 11.2, h, 7)
            plate("ink", (0, y + 1.67, 0), 11.27, 1.7, 7.05)
            for j in range(5):
                plate(
                    "sand" if (j + i * 3) % 9 == 0 else "enamel",
                    (-4.4 + j * 2.2, y + 1.7, 3.56),
                    1.96,
                    1.46,
                    0.1,
                )
            continue
        rim = [(left, -3.55), (right, -3.55)]
        rim += [
            (right - (0.78 * sin(j * 7.81 + i) ** 2 if damage else 0), j * 0.88 - 3.52) for j in range(1, 9)
        ]
        rim.append((left, 3.52))
        loft("stone" if i % 4 else "concrete", [[(u, y + dy, z) for u, z in rim] for dy in (0, 0.32)])
        plate("concrete", (-5.3, y + 1.68, 0), 0.46, 3.12, 6.9)
        plate("road", (-3.6, y + 1.7, -0.16), 3.26, 3.1, 0.27)
        for s in [-1, 1]:
            z = s * 3.25
            for j in range(5):
                x = -4.45 + j * 2.2
                if x + 1.03 > right:
                    continue
                plate("concrete", (x - 1, y + 1.77, z), 0.23, 3.06, 0.48)
                if not i and j == 2:
                    plate("ink", (x, 1.68, z), 1.88, 2.82, 0.14)
                    plate("glass", (x, 1.77, z + s * 0.12), 1.64, 2.35, 0.083)
                    continue
                plate("stone", (x, y + 0.65, z), 2.18, 0.79, 0.53)
                plate("concrete", (x, y + 3, z), 2.19, 0.49, 0.42)
                if not damage or (i * 7 + j * 2) % 5 > 1:
                    plate("glass" if (i + j) % 7 else "sand", (x, y + 1.9, z), 1.92, 1.73, 0.069)
                for xx in (x - 0.92, x + 0.12, x + 0.94):
                    plate("ink", (xx, y + 1.9, z + s * 0.11), 0.063, 1.87, 0.126)
                plate("steel", (x, y + 2.48, z + s * 0.11), 2.07, 0.067, 0.09)
        if damage and right < 5.6:
            for j in range(6):
                z = j - 2.8
                duct(
                    "bronze",
                    [
                        (right - 0.83, y + 0.17, z),
                        (right + 0.38, y + 0.14, z),
                        (right + 0.74, y - 0.4 * sin(i + j), z + 0.13),
                    ],
                    0.035,
                    5,
                )
        else:
            for z in [-2.6, 0, 2.6]:
                plate("concrete", (5.39, y + 1.7, z), 0.37, 3.15, 1.34)
            plate("ink", (5.29, y + 1.87, 0), 0.23, 2.2, 6.6)
    if not lite:
        plate("stone", (-3.64, h * floors, 0), 3.99, 0.32, 7.2)
        plate("ink", (-3.56, h * floors + 0.98, 0), 2.69, 1.91, 4.8)
        for i in range(8):
            plate("steel", (-3.6, h * floors + 0.42 + i * 0.17, 2.44), 2.31, 0.083, 0.19)
        for x in [-4.5, -3.8]:
            drum("enamel", x, h * floors + 1.86, 0.2, [(0, 0.3), (1.12, 0.29), (1.26, 0.48), (1.36, 0.49)], 12)
    finish("city", "skyline" if lite else "shear" if damage else "tenement")


def sedan(crash):
    # Longitudinal stations form a single folded shell across hood, roof, and tail.
    stations = [
        (-2.39, 0.74, 0.64),
        (-2.14, 0.94, 0.92),
        (-1.42, 0.97, 1),
        (-0.8, 0.955, 1.51),
        (0.63, 0.94, 1.55),
        (1.34, 0.98, 0.96),
        (2.12, 0.935, 0.83),
        (2.4, 0.74, 0.67),
    ]
    rings = []
    for i, (z, w, h) in enumerate(stations):
        if crash and i >= 5:
            z -= 0.32 * (i - 5)
            h += [0, 0.23, -0.21][i - 5]
        rings.append(
            [
                (s * w * u, y, z + (s * 0.19 if crash and i > 5 else 0))
                for s, seq in [
                    (-1, [(0.86, 0.31), (1, 0.48), (1, min(h * 0.93, 0.92)), (0.79, h)]),
                    (1, [(0.79, h), (1, min(h * 0.93, 0.92)), (1, 0.48), (0.86, 0.31)]),
                ]
                for u, y in seq
            ]
        )
    loft("char" if crash else "porcelain", rings)
    for s in [-1, 1]:
        loft(
            "ink",
            [
                [(s * x, y, z) for x, y in [(1, 0.97), (0.775, 1.46), (0.75, 1.46), (0.97, 0.97)]]
                for z in (-0.78, 0.64)
            ],
        )
        plate("signal" if crash else "mint", (s * 0.49, 0.62, 1.97 if crash else 2.406), 0.43, 0.13, 0.051)
        for z in [-1.53, 1.47]:
            for key, r, width in [("rubber", 0.427, 0.24), ("steel", 0.26, 0.26), ("ink", 0.13, 0.29)]:
                loft(
                    key,
                    [
                        [
                            (s * (0.82 + v), 0.429 + r * sin(i * tau / 20), z + r * cos(i * tau / 20))
                            for i in range(20)
                        ]
                        for v in (0, width)
                    ],
                )
    loft(
        "ink",
        [
            [(-w, y, z), (w, y, z), (w, y - 0.035, z), (-w, y - 0.035, z)]
            for w, y, z in [(0.71, 1.541, 0.66), (0.875, 0.99, 1.37)]
        ],
    )
    if crash:
        for i in range(4):
            duct("bronze", [(0, 0.44, 1.87), (0.36 * i, 0.36, 2.3), (0.3 * i, 0.03, 2.8)], 0.034)
    finish("city", "wreck" if crash else "sedan")


def slab():
    path = [
        (-2, -0.3),
        (-1.2, -0.8),
        (-0.86, -0.68),
        (-0.24, -1.11),
        (0.4, -0.63),
        (1.44, -0.73),
        (1.13, -0.3),
        (1.81, 0.18),
        (0.56, 0.84),
        (0.09, 0.73),
        (-0.65, 1),
        (-1.08, 0.67),
        (-1.88, 0.74),
    ]
    loft(
        "concrete",
        [
            [(x * k, h + (0.12 * x if h else 0), z * k) for x, z in path]
            for k, h in [(1, 0), (0.96, 0.34), (0.87, 0.48)]
        ],
    )
    for i in range(4):
        z = -0.43 + i * 0.27
        duct("bronze", [(0.3, 0.21, z), (1.7, 0.32, z), (2.3, 0.06 + i * 0.22, z + 0.22)], 0.033)
    finish("debris", "slab")


def foliage():
    drum("stone", 0, 0, 0, [(0, 0.44), (0.12, 0.46), (0.73, 0.63), (0.76, 0.68), (0.86, 0.66)], 28)
    drum("road", 0, 0.86, 0, [(0, 0.62), (0.03, 0.62)], 24)
    for j in range(34):
        a = j * 2.39996
        r = 1.01 + 0.24 * cos(j)
        h = 1.2 + 1.64 * j / 34
        ribs = []
        for i in range(9):
            u = i / 8
            w = 0.145 * sin(u * pi) ** 0.64 + 0.005
            y = 0.82 + h * u - 0.91 * u**4
            ribs.append(
                [
                    (cos(a) * r * u + sin(a) * v, y - abs(v) * 0.58, sin(a) * r * u - cos(a) * v)
                    for v in [-w, 0, w]
                ]
            )
        loft("lime" if j % 4 == 0 else "leaf", ribs, caps=False, wrap=False)
        duct("leaf", [k[1] for k in ribs[:6]], 0.013, 5)
    finish("vegetation", "fern")


def bench():
    for i in range(6):
        plate("wood", (0, 0.57, -0.35 + i * 0.14), 3.2, 0.091, 0.126)
    for i in range(4):
        plate("wood", (0, 0.81 + i * 0.146, -0.46 - i * 0.035), 3.24, 0.123, 0.09)
    for x in (-1.27, 1.27):
        duct("enamel", [(x, 0, 0.36), (x, 0.46, 0.3), (x, 0.46, -0.29), (x, 0.04, -0.39)], 0.063)
        duct("enamel", [(x, 0.43, -0.45), (x, 1.34, -0.67)], 0.065)
        hose("bronze", (x, 0.49, 0.3), (x, 1, 0.48), (x, 0.9, -0.3), (x, 0.9, -0.48), 0.041)
    finish("furniture", "bench", bevel=0.017)


def tea():
    drum("porcelain", 0, 0, 0, [(0, 0.096), (0.04, 0.114), (0.214, 0.143), (0.223, 0.152)], 32)
    drum("bronze", 0, 0.223, 0, [(0, 0.137), (0.002, 0.134)], 32)
    hose("porcelain", (0.122, 0.18, 0), (0.29, 0.28, 0), (0.29, 0.024, 0), (0.106, 0.056, 0), 0.021)
    for i in range(3):
        plate("fabric" if i % 2 else "wood", (-0.41, 0.04 + i * 0.08, 0), 0.46, 0.078, 0.52)
    finish("props", "tea")


def stair():
    for j in range(14):
        plate("steel", (0, 0.18 + j * 0.185, -j * 0.32), 2.72, 0.13, 0.34)
    for s in [-1, 1]:
        for j in (0, 4, 9, 13):
            duct(
                "ink", [(s * 1.27, 0.15 + j * 0.185, -j * 0.32), (s * 1.27, 1.37 + j * 0.185, -j * 0.32)], 0.057
            )
        for y in (0.12, 1.37):
            duct(
                "signal" if y > 1 else "ink",
                [(s * 1.27, y, 0), (s * 1.27, y + 2.405, -4.16)],
                0.055 if y > 1 else 0.13,
            )
    finish("architecture", "stair")


def dome():
    for j in range(28):
        a = tau * j / 28

        def rib(t, v):
            return (11 * cos(v) * cos(t), 5 + 5.4 * sin(v), 11 * cos(v) * sin(t))

        duct("porcelain", [rib(a, i * pi / 24) for i in range(13)], 0.096)
        loft(
            "glass",
            [[rib(a + u * tau / 28, i * pi / 24) for u in (0, 0.5, 1)] for i in range(12)],
            caps=False,
            wrap=False,
        )
        duct("stone", [rib(a, 0), (11 * cos(a), 0, 11 * sin(a))], 0.125)
    for i in (0, 3, 6, 9, 11):
        duct("bronze", [rib(j * tau / 56, i * pi / 24) for j in range(57)], 0.086)
    finish("architecture", "dome")


catalog.update(
    tenement=lambda: tower(6),
    shear=lambda: tower(8, True),
    skyline=lambda: tower(9, lite=True),
    wreck=lambda: sedan(True),
    sedan=lambda: sedan(False),
    slab=slab,
    fern=foliage,
    bench=bench,
    tea=tea,
    stair=stair,
    dome=dome,
)


def aperture(mode):
    # Segmented containment yoke / missing quadrant / chronometer.
    p = (0, 4.8, 0)
    count = 16 if mode != "clock" else 12
    for i in range(count):
        a = tau * i / count
        span = tau / count
        if mode == "crescent" and (i < 3 or i > 12):
            continue
        turn(
            "ink",
            p,
            [(3.4, -0.55), (4.44, -0.69), (4.65, -0.29), (4.42, 0.42), (3.64, 0.6), (3.38, 0.29)],
            7,
            a,
            span - 0.01,
        )
        turn(
            "amber" if mode == "core" else "mint",
            p,
            [(3.36, 0.1), (3.58, 0.46), (3.62, 0.6), (3.46, 0.54)],
            7,
            a,
            span - 0.014,
        )
        turn(
            "signal" if mode == "core" else "porcelain",
            p,
            [(3.84, 0.55), (4.18, 0.76), (4.54, 0.51), (4.72, -0.31), (4.49, -0.4)],
            6,
            a + 0.05,
            span - 0.1,
        )
        for j in range(3):
            plate("bronze", polar(p, 4.19, a + 0.08 + j * 0.045, 0.75), 0.54, 0.09, 0.14, 0.028, a + 0.14)
        if mode == "clock":
            plate("sand", polar(p, 3.08, a, 0.34), 0.89, 0.11, 0.12, 0.04, a)
            duct("bronze", [polar(p, 0.28, a, 0), polar(p, 3.4, a, 0)], 0.046)
        if mode == "core":
            hose(
                "steel",
                polar(p, 4.32, a, 0.54),
                polar(p, 5.58, a, 1.26),
                polar(p, 5.58, a, -1.36),
                polar(p, 4.24, a, -0.66),
                0.153,
            )
    if mode == "clock":
        for a, r in [(1.98, 2.65), (0.23, 3.25)]:
            plate("signal", polar(p, r * 0.5, a, 0.55), r, 0.17, 0.21, 0.052, a)
    for s in [-1, 1]:
        panel("enamel", [(s * x, y) for x, y in [(1.48, 0), (2.07, 1.61), (3.25, 2.49), (4.33, 0)]], 0, 1.6)
        duct("steel", [(s * 3.91, 0.26, 0.88), (s * 2.93, 1.98, 0.88)], 0.15)
    finish("machinery", mode)


def dish():
    drum("ink", 0, 0, 0, [(0, 1.44), (0.3, 1.49), (0.53, 0.88), (3.86, 0.45), (4.19, 0.84)])
    for i in range(16):
        a = tau * i / 16

        def surface(u, b):
            return (
                3.75 * u * cos(b),
                4 + 3.4 * u * sin(b) + 1.1 * u * u,
                -0.7 + 1.4 * u * u - 1.24 * u * sin(b),
            )

        loft(
            "porcelain" if i % 4 else "enamel",
            [[surface(t / 10, a + tau * j / 64) for j in range(5)] for t in range(1, 11)],
            caps=False,
            wrap=False,
        )
        duct("steel", [surface(t / 10, a) for t in range(1, 11)], 0.049)
        if i % 4 == 0:
            duct("signal", [surface(0.84, a), (0, 5, 2.54)], 0.045)
    turn("bronze", (0, 5, 2.55), [(0.04, -0.34), (0.24, -0.3), (0.47, 0.22), (0.39, 0.21)], 24)
    finish("industrial", "dish")


def ferry():
    for s in [-1, 1]:
        for i in range(5):
            plate("glass", (s * (0.43 + 0.88 * i), 2.5, 0.62), 0.77, 0.63, 0.12)
    loft(
        "enamel",
        [
            [(x, y, z) for x, y in [(-w, 0.88 + h), (-0.63 * w, -1.1), (0.63 * w, -1.1), (w, 0.88 + h)]]
            for z, w, h in [(-6, 3.3, 0.25), (-3, 3.8, 0.25), (3, 3.72, 0.29), (6, 2.21, 0.75), (8, 0.1, 1.3)]
        ],
    )
    plate("porcelain", (0, 1.98, -1.73), 5.43, 1.9, 4.36, 0.38)
    plate("ink", (0, 2.52, 0.46), 4.75, 0.91, 0.23)
    plate("signal", (0, 3.02, -1.63), 5.81, 0.21, 4.83)
    for i in range(3):
        drum("ink", -1.6 + i * 1.62, 3, -2, [(0, 0.45), (1.35, 0.38), (1.54, 0.47)], 18)
    for s in [-1, 1]:
        duct(
            "bronze",
            [(s * 3.14, 1, -5), (s * 3.27, 2, -5), (s * 3.34, 2, 3), (s * 1.88, 2.26, 6), (0, 2.81, 8)],
            0.061,
        )
    finish("city", "ferry")


def crystal():
    for j in range(9):
        a = j * 2.4
        h = 1.65 + 2.6 * sin(a) ** 2
        loft(
            "ice" if j % 3 else "porcelain",
            [
                [(cos(a) * d + r * cos(tau * i / 5), y, sin(a) * d + r * sin(tau * i / 5)) for i in range(5)]
                for d, r, y in [(0.54, 0.35, 0), (1.12, 0.49, h * 0.72), (1.39, 0.014, h)]
            ],
        )
    finish("debris", "salt")


def flag():
    duct("steel", [(0, 0, 0), (0, 6.5, 0)], 0.051)
    loft(
        "fabric",
        [
            [
                (
                    i * 0.21,
                    6.31
                    - j * 0.21
                    - 0.04 * i
                    + 0.13 * sin(i * 0.54 + j * 0.18)
                    - (0.31 * sin(j * 3) ** 2 if i == 17 else 0),
                    0.27 * sin(i * 0.73 + j * 0.25),
                )
                for j in range(10)
            ]
            for i in range(18)
        ],
        caps=False,
        wrap=False,
    )
    finish("props", "banner")


def balance():
    drum("bronze", 0, 0, 0, [(0, 1.5), (0.6, 1.18), (1, 0.49), (6.9, 0.31), (7.3, 0.77)])
    panel("porcelain", [(-6, 6.28), (-5.6, 6.77), (0, 7.51), (5.67, 6.77), (6, 6.28), (0, 6.88)], 0, 0.53)
    for s in (-1, 1):
        y = 2.1 + s * 0.63
        for j in range(3):
            duct(
                "steel",
                [(s * 5.2, 6.49, 0), (s * 5.2 + 1.82 * cos(j * tau / 3), y + 0.29, 1.82 * sin(j * tau / 3))],
                0.043,
            )
        drum("bronze", s * 5.2, y, 0, [(0, 0.46), (0.27, 1.88), (0.4, 1.9)], 32)
        drum("mint", s * 5.2, y + 0.4, 0, [(0, 1.69), (0.038, 1.69)], 32)
    finish("props", "scale")


def truss():
    for y in (0.22, 2.82):
        duct("ink", [(-6, y, 0), (6, y, 0)], 0.193)
    for i in range(6):
        x = -6 + 2 * i
        duct("signal", [(x, 0.26 if i % 2 else 2.82, 0), (x + 2, 2.82 if i % 2 else 0.26, 0)], 0.121)
        for y in (0.22, 2.82):
            plate("steel", (x, y, 0.15), 0.51, 0.41, 0.13, 0.089)
    finish("architecture", "truss")


catalog.update(dish=dish, ferry=ferry, salt=crystal, banner=flag, scale=balance, truss=truss)
for mode in ("crescent", "core", "clock", "iris"):
    catalog[mode] = lambda m=mode: aperture(m)


def pole():
    drum("ink", 0, 0, 0, [(0, 0.36), (0.18, 0.37), (0.64, 0.22), (0.81, 0.16), (5.52, 0.11), (5.8, 0.16)], 12)
    for y in (0.37, 1.34, 4.4, 5.52):
        drum("sand", 0, y, 0, [(0, 0.224), (0.14, 0.224)], 12)
    duct("steel", [(0, 4.85, 0), (0.47, 5.46, 0), (1.76, 5.73, 0)], 0.082)
    panel("ink", [(1.36, 5.63), (1.73, 5.89), (2.73, 5.87), (2.87, 5.67)], 0, 0.44)
    plate("amber", (2.16, 5.61, 0), 1.19, 0.063, 0.34)
    plate("ink", (0, 3.41, 0), 0.86, 0.13, 0.64)
    for i in [-1, 1]:
        hose(
            "rubber",
            (0, 3.41, i * 0.21),
            (0.24, 2.15, i * 0.21),
            (-0.18, 2.15, -12 + i * 0.21),
            (0, 3.41, -12 + i * 0.21),
            0.028,
            24,
        )
    finish("city", "catenary")


def plaza():
    for i in range(4):
        for j in range(3):
            plate("stone", (-3 + i * 2, -0.16, -2 + j * 2), 1.989, 0.32, 1.989, 0.019)
    for s in [-1, 1]:
        plate("bronze", (s * 3.62, 0.002, 0), 0.055, 0.004, 5.99)
        plate("bronze", (s * 3.72, 0.002, 0), 0.022, 0.004, 5.99)
    finish("architecture", "plaza")


def bridge():
    for s in (-1, 1):
        panel(
            "concrete",
            [(s * x, y) for x, y in [(0, 0), (4.2, 0), (4.2, -0.8), (1.87, -2.3), (1.44, -12), (0, -12)]],
            0,
            1.67,
        )
        panel(
            "ink",
            [(s * x, y) for x, y in [(0.3, -0.68), (3.46, -0.68), (1.44, -1.98), (0.84, -9), (0.32, -9)]],
            0.85,
            0.07,
        )
        for j in range(4):
            plate("sand", (s * 1.17, -3.36 - j * 0.37, 0.94), 0.66, 0.14, 0.05, 0.02, s * 0.57)
    finish("architecture", "pier")


def ceiling():
    for i in range(5):
        z = -2.4 + i * 1.2
        panel(
            "ink",
            [
                (-6, 0),
                (-5, 0.34),
                (-1, 0.9),
                (1, 0.9),
                (5, 0.34),
                (6, 0),
                (6, 0.31),
                (1, 1.18),
                (-1, 1.18),
                (-6, 0.31),
            ],
            z,
            1.185,
        )
        for s in [-1, 1]:
            plate("steel", (s * 3, 0.52, z), 3.6, 0.14, 1.01, 0.027, -s * 0.14)
            plate("mint", (s * 3, 0.425, z), 2.08, 0.035, 0.28, 0.016, -s * 0.14)
    for x in [-0.51, 0, 0.51]:
        duct("bronze", [(x, 0.6, -3), (x, 0.6, 3)], 0.14)
    finish("architecture", "canopy")


def dais():
    drum("ink", 0, -1, 0, [(0, 5.74), (0.42, 6), (0.94, 6), (0.99, 5.85)], 64)
    drum("enamel", 0, -0.04, 0, [(0, 5.85), (0.04, 5.85)], 64)
    for i in range(24):
        a = i * tau / 24
        pts = [(5.43 * cos(a + j * 0.027), 0.021, 5.43 * sin(a + j * 0.027)) for j in range(9)]
        duct("mint" if i % 3 == 0 else "steel", pts, 0.03, 5)
        duct("bronze", [(3.64 * cos(a), 0, 3.64 * sin(a)), (5.31 * cos(a), 0, 5.31 * sin(a))], 0.043, 5)
    finish("architecture", "dais")


def lamp():
    drum("bronze", 0, 0, 0, [(0, 0.54), (0.12, 0.54), (0.39, 0.17), (3.62, 0.085), (3.75, 0.27)], 16)
    drum("amber", 0, 3.7, 0, [(0, 0.23), (0.65, 0.38), (0.82, 0.29)], 16)
    drum("ink", 0, 4.52, 0, [(0, 0.48), (0.23, 0.19), (0.48, 0.07)], 16)
    finish("furniture", "lantern")


catalog.update(catenary=pole, plaza=plaza, pier=bridge, canopy=ceiling, dais=dais, lantern=lamp)


def packet():
    # Solid optical shuttle with a lens on both ends and twisted guide fins.
    turn("mint", (0, 0, 0), [(0.01, -0.69), (0.33, -0.41), (0.44, 0.27), (0.32, 0.5), (0.01, 0.66)], 12)
    for i in range(6):
        a = i * pi / 3
        loft(
            "bronze",
            [
                [
                    polar((0, 0, 0), r, a + j * 0.08 + v, j * 0.16 - 0.48)
                    for r, v in [(0.38, -0.22), (0.56, -0.19), (0.57, 0.2), (0.39, 0.26)]
                ]
                for j in range(7)
            ],
        )
    finish("electronics", "shuttle")


catalog["shuttle"] = packet


def shutter():
    # Petals pivot on the same hull bolt circle, with a cam follower at the heel.
    path = [
        (-0.29, -0.33),
        (0.24, -0.43),
        (0.46, -0.13),
        (0.12, 0.64),
        (-1.96, 1.14),
        (-3.56, 0.12),
        (-2.87, -0.31),
        (-1.52, 0.11),
    ]
    panel("enamel", path, 0, 0.12)
    panel("porcelain", [(-0.5, 0.23), (-0.81, 0.65), (-1.95, 0.95), (-2.98, 0.24), (-1.66, 0.39)], 0.08, 0.045)
    turn("bronze", (0, 0, 0.05), [(0.06, -0.12), (0.26, -0.12), (0.29, 0.09), (0.18, 0.17), (0.06, 0.17)], 20)
    plate("mint", (-1.31, 0.52, 0.119), 0.83, 0.065, 0.023, 0.02, -0.14)
    finish("machinery", "shutter", bevel=0.013)


def wing():
    # A torn tensile roof. Each seam rises towards the two high truss seats.
    def fabric(u, v):
        return (u * 10, (u**2 + v**2) * 2.1 + 0.29 * cos(5 * pi * v) * (1 - u * u), v * 4.6)

    for i in range(10):
        a = i / 5 - 1
        if i in [2, 7]:
            continue
        loft(
            "porcelain",
            [[fabric(x / 9, v) for v in (a, a + 0.095, a + 0.19)] for x in range(-9, 10)],
            caps=False,
            wrap=False,
        )
        duct("steel", [fabric(x / 10, a) for x in range(-10, 11)], 0.054)
    for s in [-1, 1]:
        for j in [-1, 1]:
            duct("bronze", [(s * 8, -11.55, j * 4.6), (s * 10, 4.2, j * 4.6)], 0.129)
        hose("ink", (s * 10, 4.2, -4.6), (s * 10, 1.32, -1.6), (s * 10, 1.32, 1.6), (s * 10, 4.2, 4.6), 0.19)
    finish("architecture", "wing")


def track():
    for s in [-1, 1]:
        for radius, key, h in [(5.13, "ink", 0.3), (5.39, "steel", 0.24), (5.72, "bronze", 0.21)]:
            pts = [
                (radius * cos(a * pi / 30), h, radius * sin(a * pi / 30))
                for a in range(s * 15 - 15, s * 15 + 16)
            ]
            duct(key, pts, 0.102)
    for i in range(24):
        a = i * tau / 24
        duct("enamel", [(r * cos(a), 0.12, r * sin(a)) for r in [4.79, 6]], 0.129)
    finish("industrial", "track")


catalog.update(shutter=shutter, wing=wing, track=track)
