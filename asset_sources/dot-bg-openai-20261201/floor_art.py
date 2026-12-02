#!/usr/bin/env python3
"""#4639 縦画面の店番の店内画（正方形）: 原画 → 1024×1024・4pxのマス（256×256）・128色 → remake/img/ui/tonari-floor/vertical-room-tonari-<time>.webp
縦画面の上の画面に約43rem で出すので、背景（1280×720・2pxのマス）と同じくらいのドットの大きさに見えるよう4pxにする。
使い方: python3 floor_art.py <原画> <day|night>
"""
import sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent
src, time = sys.argv[1], sys.argv[2]
im = Image.open(ROOT / "originals" / src).convert("RGB")
small = im.resize((256, 256), Image.Resampling.LANCZOS)
q = small.quantize(colors=128, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
out = ROOT.parent.parent / "remake" / "img" / "ui" / "tonari-floor" / f"vertical-room-tonari-{time}.webp"
q.resize((1024, 1024), Image.Resampling.NEAREST).save(out, lossless=True, quality=100, method=6)
print(out, out.stat().st_size)
