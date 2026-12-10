"""Engrave the portrait prize cards. Usage: python engraving.py <game image directory>."""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

DEST = Path(sys.argv[1])
DEST.mkdir(parents=True, exist_ok=True)
TAU = 2 * np.pi


def foil_field(size, silver):
    width, height = size
    y, x = np.mgrid[0:height, 0:width]
    light = 0.48 + 0.22 * np.cos(x / 92 - y / 138) + 0.13 * np.sin(x / 23 + y / 61) + 0.12 * np.cos(x / 44 + y / 32)
    colors = ([63, 73, 90], [235, 236, 246]) if silver else ([102, 65, 29], [255, 230, 161])
    return (1 - light[..., None]) * colors[0] + light[..., None] * colors[1]


class Die:
    """An oversampled die mask applies one continuous sheet of foil to its strokes."""

    def __init__(self, width, height):
        self.scale = 2
        self.mask = Image.new("L", (width * self.scale, height * self.scale))
        self.pen = ImageDraw.Draw(self.mask)
        self.size = (width, height)

    def line(self, points, weight=1, ink=255):
        xy = [(round(x * self.scale), round(y * self.scale)) for x, y in points]
        self.pen.line(xy, fill=ink, width=max(1, round(weight * self.scale)), joint="curve")

    def frame(self, inset, cut, weight=1, ink=255):
        w, h = self.size
        a, b, c, d = inset, inset, w - inset - 1, h - inset - 1
        self.line(
            [
                (a + cut, b),
                (c - cut, b),
                (c, b + cut),
                (c, d - cut),
                (c - cut, d),
                (a + cut, d),
                (a, d - cut),
                (a, b + cut),
                (a + cut, b),
            ],
            weight,
            ink,
        )

    def rosette(self, cx, cy, radius, amp, lobes, layers, squash=1, ink=160):
        t = np.linspace(0, TAU, 541)
        for j in range(layers):
            r = radius + amp * np.cos(lobes * t + TAU * j / layers)
            self.line(zip(cx + r * np.cos(t), cy + squash * r * np.sin(t)), 0.6, ink)

    def finish(self, base, silver):
        alpha = np.asarray(self.mask.resize(self.size, Image.Resampling.LANCZOS), dtype=float)[..., None] / 255
        foil = foil_field(self.size, silver)
        final = base * (1 - alpha) + foil * alpha
        return Image.fromarray(np.clip(final, 0, 255).astype("uint8"))


def surface(size, color, seed):
    w, h = size
    y, x = np.mgrid[:h, :w]
    rng = np.random.default_rng(seed)
    grain = rng.normal(0, 1.9, (h, w)) + 0.65 * np.sin(y * 1.81 + x * 0.12)
    grain += 1.7 * np.cos(x / 85 - y / 173) + 1.1 * np.sin(y / 119 + x / 68)
    return np.clip(np.array(color)[None, None, :] + grain[:, :, None], 0, 255)


def print_stock(silver):
    w, h = 512, 624
    base = surface((w, h), (28, 34, 47) if silver else (56, 32, 30), 283)
    die = Die(w, h)
    for inset, cut, weight, alpha in [
        (2, 12, 3, 245),
        (6, 11, 1, 156),
        (10, 14, 1.5, 226),
        (16, 19, 0.7, 147),
        (23, 17, 0.65, 110),
    ]:
        die.frame(inset, cut, weight, alpha)
    # Foil corner tooling is mirrored so the strokes meet the cut perimeter.
    for sx in [-1, 1]:
        for sy in [-1, 1]:

            def at(dx, dy):
                return (dx if sx == 1 else w - 1 - dx, dy if sy == 1 else h - 1 - dy)

            for offset, n in [(0, 195), (5, 120)]:
                die.line(
                    [
                        at(x + offset, y + offset)
                        for x, y in [(15, 72), (15, 48), (26, 37), (26, 27), (37, 27), (48, 16), (72, 16)]
                    ],
                    1.2,
                    n,
                )
            for k in range(5):
                t = np.linspace(0, 1, 73)
                x = 20 + k * 2 + 32 * t
                y = 50 + k * 2 - 31 * t + 8 * np.sin(t * np.pi)
                die.line([at(a, b) for a, b in zip(x, y)], 0.65, 153 - k * 11)
            c = at(42, 42)
            die.rosette(*c, 7, 2, 8, 3, ink=195)
    # Engine-turned side bands leave clear stock behind the prize name.
    for sx in [-1, 1]:
        for track in range(4):
            yy = np.linspace(78, h - 78, 870)
            xx = 14 + 2.1 * np.sin(yy / 4 + track * TAU / 4)
            die.line(zip(xx if sx == 1 else w - xx, yy), 0.6, 113)
    for cy in [15, h - 16]:
        die.rosette(w / 2, cy, 6, 1.2, 8, 3, 0.84, 205)
        for side in [-1, 1]:
            die.line(
                [
                    (w / 2 + side * 12, cy),
                    (w / 2 + side * 46, cy),
                    (w / 2 + side * 51, cy - 2),
                    (w / 2 + side * 60, cy),
                ],
                0.9,
                201,
            )
    result = die.finish(base, silver)
    result.save(DEST / ("stock-silver.webp" if silver else "stock-gold.webp"), quality=86, method=6)


def print_window():
    w, h = 558, 330
    base = surface((w, h), (196, 185, 162), 741)
    y, x = np.mgrid[:h, :w]
    radius = np.hypot((x - w * 0.50) / (w * 0.64), (y - h * 0.48) / (h * 0.92))
    center = np.exp(-1.9 * radius**2)
    base += np.array([39, 39, 41]) * center[..., None] - np.array([48, 42, 39]) * (1 - center[..., None])
    die = Die(w, h)
    cx, cy = w / 2, h * 0.48
    die.rosette(cx, cy, 111, 11, 16, 9, 0.95, 74)
    for rr in [82, 84, 126, 130]:
        t = np.linspace(0, TAU, 481)
        die.line(zip(cx + rr * np.cos(t), cy + rr * 0.95 * np.sin(t)), 0.65, 82)
    for i in range(112):
        a = i * TAU / 112
        rr = 129 + (4 if i % 7 else 11)
        die.line(
            [(cx + 129 * np.cos(a), cy + 129 * 0.95 * np.sin(a)), (cx + rr * np.cos(a), cy + rr * 0.95 * np.sin(a))],
            0.85,
            102,
        )
    for x0 in (0, w):
        for y0 in (0, h):
            for radius in [44, 47, 54, 66, 69]:
                t = np.linspace(0, TAU, 361)
                die.line(zip(x0 + radius * np.cos(t), y0 + radius * np.sin(t)), 0.7, 105)
    for inset, cut, weight, alpha in [(2, 9, 2, 250), (5, 9, 0.8, 110), (10, 10, 1, 182), (13, 9, 0.7, 104)]:
        die.frame(inset, cut, weight, alpha)
    result = die.finish(base, False)
    result.save(DEST / "award-window.webp", quality=86, method=6)


print_stock(False)
print_stock(True)
print_window()
