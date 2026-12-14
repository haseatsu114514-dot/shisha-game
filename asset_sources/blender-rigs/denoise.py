"""Denoise Cycles renders on Blender builds without bundled OIDN.
pip install oidn==0.2.1 numpy Pillow
python3 denoise.py /tmp/rigs /tmp/clean
"""

import sys
from pathlib import Path

import numpy as np
import oidn
from PIL import Image


def denoise(device, src, dest):
    image = Image.open(src)
    rgba = np.array(image)
    color = np.ascontiguousarray((rgba[:, :, :3] / 255.0) ** 2.2, dtype=np.float32)
    result = np.empty_like(color)
    rt = oidn.NewFilter(device, "RT")
    for channel, buffer in [("color", color), ("output", result)]:
        oidn.SetSharedFilterImage(rt, channel, buffer, oidn.FORMAT_FLOAT3, *image.size)
    oidn.CommitFilter(rt)
    oidn.ExecuteFilter(rt)
    if oidn.GetDeviceError(device):
        raise RuntimeError(f"Denoising failed for {src}")
    oidn.ReleaseFilter(rt)
    # Leave glass coverage and edge antialiasing intact.
    rgba[:, :, :3] = np.rint(result.clip(0, 1) ** (1 / 2.2) * 255)
    rgba[rgba[:, :, 3] == 0] = 0
    Image.fromarray(rgba).save(dest)


if __name__ == "__main__":
    source, target = map(Path, sys.argv[1:])
    target.mkdir(parents=True, exist_ok=True)
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    for src in source.glob("*.png"):
        denoise(device, src, target / src.name)
    oidn.ReleaseDevice(device)
