"""Generate measurements.json from #6238's four unmodified 720 × 940 renders."""
import json
import re
from pathlib import Path
from runpy import run_path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parent.parent
SHADES = run_path(str(ROOT / "lanterns.py"))["_SHADES"]
# Plaster between pendants, plaster next to the shelf, glass below lamp 12.
PATCHES = [(340, 225, 24, 18), (557, 330, 24, 58), (646, 289, 29, 16)]


def read(view):
    path = ROOT / ("render/tonari-day.webp" if view == "day"
                   else f"shops/tonari_inside_{view}/portrait.webp")
    rgb = np.asarray(Image.open(path), dtype=float)
    assert rgb.shape == (940, 720, 3)
    return rgb @ [.2126, .7152, .0722]


def gradient(y):
    return np.array([gaussian_filter(y, 1, order=o) for o in [(0, 1), (1, 0)]])


def measure(shade, luma, reference, edges):
    # Register the luminance edges in each glass body and its 3 px border.
    # Interpolate the radii directly from the Blender lathe profile.
    y, r = np.array(shade[-1]).T
    x, mid = shade[0], (y[0] + y[-1]) / 2
    w, h = 2 * max(r), y[-1] - y[0]
    iy, ix = np.mgrid[int(y[0]-6):int(y[-1]+7), max(0, int(x-w/2-6)):min(720, int(x+w/2+7))]

    def pixels(border, dx=0, dy=0, dw=0, dh=0):
        ys = mid + dy + (y - mid) * (1 + dh / h)
        width = np.interp(iy + .5, ys, r * (1 + dw / w))
        inside = ((abs(ix + .5 - x - dx) <= width + border) &
                  (iy + .5 >= ys[0] - border) & (iy + .5 <= ys[-1] + border))
        return iy[inside], ix[inside]

    rows, cols = pixels(3)
    target = reference[:, rows, cols]
    target /= np.linalg.norm(target)

    def distance(offset):
        dx, dy, dw, dh = offset
        coords = [rows + dy + (rows + .5 - mid) * dh / h,
                  cols + dx + (cols + .5 - x) * dw / w]
        sample = [map_coordinates(g, coords, order=1, mode="nearest") for g in edges]
        return 1 - np.sum(target * sample) / np.linalg.norm(sample) + .0004 * (dw**2 + dh**2)

    delta = np.zeros(4)
    if edges is not reference:
        fit = minimize(distance, delta, method="Powell", bounds=[(-2, 2)] * 4, options={"xtol": .02})
        assert fit.success, fit.message
        delta = fit.x
    glass = luma[pixels(-1, *delta)]
    return np.round([*([x, mid, w, h] + delta), np.mean(glass), np.percentile(glass, 95)], 1).tolist()


def main():
    result = {"glass": "x, y, width, height, mean Y, p95 Y",
              "patch": "x, y, radius x, radius y, mean Y"}
    reference = gradient(read("day"))
    y, x = np.ogrid[.5:940, .5:720]
    for view in ["day", "night", "overcast_day", "overcast_night"]:
        luma = read(view)
        edges = reference if view == "day" else gradient(luma)
        glass = [measure(s, luma, reference, edges) for s in SHADES]
        patches = []
        for cx, cy, rx, ry in PATCHES:
            area = ((x - cx) / rx)**2 + ((y - cy) / ry)**2 <= 1
            patches.append([cx, cy, rx, ry, round(float(luma[area].mean()), 1)])
        result[view] = {"shades": glass, "patches": patches}
    # Keep each lamp on one line for side-by-side inspection.
    lines = re.sub(r"\[[^\[\]]+\]", lambda m: json.dumps(json.loads(m[0])), json.dumps(result, indent=2))
    Path(__file__).with_name("measurements.json").write_text(lines + "\n")


if __name__ == "__main__":
    main()
