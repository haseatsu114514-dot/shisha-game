"""Pack photographic plates, a foil contact sheet and two small optical textures for the game."""

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

raw = Path(sys.argv[1])
dest = Path(sys.argv[2])
dest.mkdir(exist_ok=True, parents=True)
c, ux, uy = np.array(json.loads((raw / "projection.json").read_text()))
basis = np.array((ux - c, uy - c)).T
w, h = 576, 1080
Y, X = np.mgrid[0:h, 0:w]
u, v = np.linalg.inv(basis) @ np.stack(((X / w - c[0]).ravel(), (Y / h - c[1]).ravel()))
radius = np.hypot(u, v).reshape(h, w)
mask = np.clip((1.22 - radius) / 0.12, 0, 1)
mask = mask * mask * (3 - 2 * mask)
imask = Image.fromarray((mask * 255).astype("uint8"))
bounds = imask.getbbox()
# Preserve only the glass and its reflected spill. All other pixels stay on the shared base plate.
inner = np.clip((0.44 - radius) / 0.07, 0, 1)
outer = np.clip((radius - 0.79) / 0.08, 0, 1) * np.clip((1.22 - radius) / 0.085, 0, 1)
weight = np.maximum(inner, outer)
imask = Image.fromarray(np.uint8(255 * weight * weight * (3 - 2 * weight)))
print("PLATE CROP", bounds, flush=True)


def grade(im):
    # Photographic fall-off across the wood, holding the colour in reflected highlights.
    pix = np.asarray(im.convert("RGB"), dtype=float) / 255
    fall = np.sqrt(((X / w - 0.49) / 0.75) ** 2 + ((Y / h - 0.465) / 0.53) ** 2)
    exposure = 1.03 - 0.42 * np.clip(fall, 0, 1.3) ** 1.8
    pix *= exposure[:, :, None]
    pix = np.clip((pix - 0.18) * 1.055 + 0.18, 0, 1) ** 1.02
    return Image.fromarray(np.uint8(pix * 255))


for n in ["base", "ember", "spectrum", "eclipse"]:
    name = "lens-" + n
    if not (raw / (name + ".png")).is_file():
        continue
    im = grade(Image.open(raw / (name + ".png")))
    if n != "base":
        im.putalpha(imask)
        im = im.crop(bounds)
    im.save(dest / (name + ".webp"), quality=86, method=6)
for name in ["foil-studio", "pearl-gold", "pearl-noir", "axle"]:
    if (raw / (name + ".png")).is_file():
        im = Image.open(raw / (name + ".png")).convert("RGBA")
        if name == "axle":
            im.thumbnail((112, 112), Image.Resampling.LANCZOS)
        im.save(dest / (name + ".webp"), quality=91, method=6)


def plate(name, pixels):
    Image.fromarray(np.uint8(np.clip(pixels, 0, 1) * 255)).save(dest / (name + ".webp"), quality=94, method=6)


n = 256
y, x = np.mgrid[-1 : 1 : complex(n), -1 : 1 : complex(n)]
rr = np.hypot(x, y)
out = np.zeros((n, n, 3))
palette = np.array([1.0, 0.90, 0.70])
out += np.exp(-rr[:, :, None] * 18) * palette * 0.45
out += np.exp(-(rr[:, :, None] ** 2) / 0.0022) * np.array([1.0, 1.0, 1.0]) * 1.4
for angle, length, width, power in [(0.04, 0.8, 0.006, 0.65), (0.87, 0.45, 0.007, 0.43), (2.08, 0.49, 0.007, 0.43)]:
    along = x * math.cos(angle) + y * math.sin(angle)
    across = -x * math.sin(angle) + y * math.cos(angle)
    for i in range(3):
        out[:, :, i] += (
            power * np.exp(-np.abs(along) * 4 / length) * np.exp(-np.abs(across - (i - 1) * 0.004) * 1 / width)
        )
plate("optical-glint", out)
n = 512
y, x = np.mgrid[-1 : 1 : complex(n), -1 : 1 : complex(n)]
r = np.hypot(x, y)
theta = np.arctan2(y, x)
out = np.zeros((n, n, 3))
spectrum = np.array(
    [
        [0.93, 0.13, 0.18],
        [1, 0.39, 0.075],
        [1, 0.72, 0.16],
        [0.57, 0.91, 0.24],
        [0.065, 0.80, 0.67],
        [0.06, 0.61, 1],
        [0.18, 0.30, 1],
        [0.65, 0.30, 0.95],
    ]
)
for ring, base_r in enumerate([0.43, 0.72, 0.85]):
    wobble = 0.026 * np.sin(3 * theta + 0.37 * ring) + 0.010 * np.sin(7 * theta + 0.7) + 0.007 * np.cos(12 * theta)
    angular = (0.055 + 0.945 * (0.5 + 0.5 * np.cos(2 * theta - 1.53 - ring * 0.31)) ** 4) * (
        0.69 + 0.31 * np.cos(theta + 0.26)
    )
    for i, color in enumerate(spectrum):
        d = r - base_r - wobble - (i - 3.5) * (0.008 + 0.001 * ring)
        band = np.exp(-((d / 0.016) ** 2)) + 0.31 * np.exp(-((d / 0.057) ** 2))
        out += color[None, None, :] * band[:, :, None] * angular[:, :, None] * [0.29, 0.22, 0.09][ring]
out += np.exp(-r[:, :, None] * 5) * np.array([0.20, 0.17, 0.12])
edge = np.clip((1.04 - r) / 0.16, 0, 1)
plate("optical-caustic", out * edge[:, :, None])
