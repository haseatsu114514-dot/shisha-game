"""Denoise Cycles renders on Blender builds without bundled OIDN.
pip install oidn==0.2.1 numpy Pillow
python3 denoise.py /tmp/rigs /tmp/clean [--glass]
"""

import sys
from pathlib import Path

import numpy as np
import oidn
from PIL import Image, ImageFilter


def filtered(device, color, size):
    result = np.empty_like(color)
    rt = oidn.NewFilter(device, "RT")
    for channel, buffer in [("color", color), ("output", result)]:
        oidn.SetSharedFilterImage(rt, channel, buffer, oidn.FORMAT_FLOAT3, *size)
    oidn.CommitFilter(rt)
    oidn.ExecuteFilter(rt)
    if oidn.GetDeviceError(device):
        raise RuntimeError(f"Denoising failed for {size}")
    oidn.ReleaseFilter(rt)
    return result


def denoise(device, src, dest, *, glass=False):
    image = Image.open(src)
    rgba = np.array(image)
    color = np.ascontiguousarray((rgba[:, :, :3] / 255.0) ** 2.2, dtype=np.float32)
    result = filtered(device, color, image.size)
    if glass:
        # Cycles also samples transparency stochastically. Clean the coverage
        # inside the glass, preserving the antialiased outer silhouette.
        alpha = rgba[:, :, 3]
        coverage = np.repeat(alpha[:, :, None], 3, axis=2).astype(np.float32) / 255
        smooth = filtered(device, coverage, image.size)[:, :, 0].clip(0, 1)
        interior = np.array(image.getchannel("A").filter(ImageFilter.MinFilter(3))) > 0
        mask = interior & (alpha < 255)
        # Compensate for the four alpha layers of a hollow vessel over the
        # game artwork. Keep grazing reflections strong and the core clear.
        a = smooth[mask]
        alpha[mask] = np.rint(255 * a ** 1.48)
        # Increase contrast within the semitransparent glass.
        light = result[mask]
        result[mask] = light + (light - .33) * (.54 * (1 - a[:, None]))
    rgba[:, :, :3] = np.rint(result.clip(0, 1) ** (1 / 2.2) * 255)
    rgba[rgba[:, :, 3] == 0] = 0
    Image.fromarray(rgba).save(dest)


if __name__ == "__main__":
    source, target = map(Path, sys.argv[1:3])
    target.mkdir(parents=True, exist_ok=True)
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    for src in source.glob("*.png"):
        denoise(device, src, target / src.name, glass="--glass" in sys.argv[3:])
    oidn.ReleaseDevice(device)
