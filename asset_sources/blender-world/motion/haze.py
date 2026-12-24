"""Bake oblique light, eddies passing a glass, and a low settling layer to WebP.
Run with python3 haze.py output-directory [light|swirl|floor] (NumPy, SciPy, Pillow).
"""

from pathlib import Path
from sys import argv
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.fft import rfft2, irfft2
from PIL import Image

out = Path(argv[1])
out.mkdir(parents=True, exist_ok=True)
W, H = 256, 192
Y, X = np.mgrid[:H, :W].astype("f")
# Projection removes divergent velocity after advection.
kx, ky = np.meshgrid(np.fft.rfftfreq(W).astype("f"), np.fft.fftfreq(H).astype("f"))
den = kx * kx + ky * ky
den[0, 0] = 1


def advect(a, xy):
    return map_coordinates(a, xy, order=1, mode="nearest")


def bake(mode):
    rng = np.random.default_rng(6752)
    u = np.full_like(X, 1.4)
    v = np.zeros_like(X)
    dye = v.copy()
    frames = []
    wall = ((X - 126) ** 2 + (Y - 106) ** 2) < 37**2 if mode == "swirl" else None
    for i in range(148):
        if i < 68:
            y = 94 + 18 * np.sin(i * 0.13) + 6 * np.cos(i * 0.28)
            gap = np.exp(-(((Y[:, :12] - y) / 14) ** 2))
            dye[:, :12] = gap * 0.86
            u[:, :12] = 2 + gap * 1.8
            v[:, :12] = 0.43 * np.sin(i * 0.18)
        else:
            dye[:, :12] *= 0.75
        v += dye * (0.24 if mode == "floor" else -0.054)
        if mode == "floor":
            v[-10:] *= 0.24
            v -= np.maximum(0, (Y - 164) / 28) ** 3 * 0.07
        if wall is not None:
            u[wall] = 0
            v[wall] = 0
            dye[wall] = 0
        curl = gaussian_filter(rng.normal(size=X.shape).astype("f"), 2.6)
        u += np.gradient(curl, axis=0) * 2.1
        v -= np.gradient(curl, axis=1) * 2.1
        fu, fv = rfft2(u), rfft2(v)
        div = (kx * fu + ky * fv) / den
        u = irfft2(fu - kx * div)
        v = irfft2(fv - ky * div)
        coords = (Y - v, X - u)
        dye = advect(dye, coords) * 0.993
        u = advect(u, coords) * 0.995 + 0.009
        v = advect(v, coords) * 0.99
        if i >= 28 and i % 3 == 1:
            tint = np.exp(-(((X + Y * 0.44 - 160) / 42) ** 2)) if mode == "light" else np.zeros_like(X)
            envelope = min((i - 28) / 19, (148 - i) / 23, 1)
            a = np.clip(dye * (0.75 + tint) * envelope, 0, 1)
            rgba = np.dstack((207 + 47 * tint, 216 + 18 * tint, 239 - 30 * tint, 255 * a))
            frames.append(Image.fromarray(rgba.astype("uint8")))
    frames[0].save(
        out / (mode + ".webp"),
        save_all=True,
        append_images=frames[1:],
        duration=115,
        quality=70,
        alpha_quality=72,
        loop=0,
    )


for mode in argv[2:] or ["light"]:
    bake(mode)
