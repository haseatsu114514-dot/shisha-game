#!/usr/bin/env python3
"""#4484 路地裏シネマ: 同じ客席の絵のまま、スクリーンの中身だけを差し替える（宇宙・怪獣・探偵）。

客席の絵（band/<base>.png・540×720 の縦の帯、または full/<base>.png・1280×720 の全面。2pxセル）からスクリーンの四角を見つけ、
その内側（1マス内側）だけに、別に生成した映画の一コマ（originals/screen_<種類>_*.png）を
2pxセル・32色に整えて貼る。スクリーンの外の画素は1つも変えない（検査して表示する）。
使い方: python3 cinema_swap.py <base名> <種類=原画ファイル名>...
  例: python3 cinema_swap.py cinema_01 space=screen_space_01.png monster=screen_monster_01.png
"""
from __future__ import annotations
import sys
from pathlib import Path
import numpy as np
from collections import deque
from PIL import Image
from process import pack, CELL

ROOT = Path(__file__).resolve().parent


def largest_component(mask: np.ndarray) -> np.ndarray:
    """4近傍でつながった塊のうち最大のもの（scipy を使わない幅優先探索）。"""
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    best: list = []
    for sy, sx in zip(*np.where(mask)):
        if seen[sy, sx]:
            continue
        seen[sy, sx] = True
        queue, comp = deque([(sy, sx)]), []
        while queue:
            y, x = queue.popleft()
            comp.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    queue.append((ny, nx))
        if len(comp) > len(best):
            best = comp
    out = np.zeros_like(mask, dtype=bool)
    ys, xs = zip(*best)
    out[list(ys), list(xs)] = True
    return out


def screen_box(band: Image.Image):
    """スクリーンの四角（画素座標・2pxセルに揃える）。上映中のサメの海（青）のうち、いちばん大きな塊の範囲。
    壁のサメのポスターにも青があるので、行・列の割合ではなく、つながった塊で選ぶ。"""
    a = np.asarray(band).astype(int)
    blue = (a[..., 2] > 60) & (a[..., 2] > a[..., 0] + 25)
    main = largest_component(blue)
    ys, xs = np.where(main)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    # 塊の外形の内側で、行・列の大半が青の範囲に絞る（魚や光の筋のはみ出しを除く）
    rows = np.where(main[:, x0:x1].mean(1) > 0.5)[0]
    cols = np.where(main[y0:y1].mean(0) > 0.5)[0]
    x0, x1, y0, y1 = cols[0], cols[-1] + 1, rows[0], rows[-1] + 1
    # 縁に残る青を拾うため、青い画素が少しでも残る列・行まで外へ広げる（黒い枠の手前まで）
    while x0 > 0 and blue[y0:y1, x0 - 1].mean() > 0.15: x0 -= 1
    while x1 < band.width and blue[y0:y1, x1].mean() > 0.15: x1 += 1
    while y0 > 0 and blue[y0 - 1, x0:x1].mean() > 0.15: y0 -= 1
    while y1 < band.height and blue[y1, x0:x1].mean() > 0.15: y1 += 1
    snap_down = lambda v: v // CELL * CELL
    snap_up = lambda v: -(-v // CELL) * CELL
    return snap_down(x0), snap_down(y0), snap_up(x1), snap_up(y1)


def fit_content(src: Image.Image, w: int, h: int) -> Image.Image:
    sw, sh = src.size
    target = w / h
    if sw / sh > target:
        cw = round(sh * target); x = (sw - cw) // 2; src = src.crop((x, 0, x + cw, sh))
    else:
        ch = round(sw / target); y = (sh - ch) // 2; src = src.crop((0, y, sw, y + ch))
    lw, lh = w // CELL, h // CELL
    small = src.resize((lw, lh), Image.Resampling.LANCZOS)
    q = small.quantize(colors=32, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    # 映写の光らしく、少しだけ明るさを抑えて部屋の明るさに馴染ませる
    q = Image.eval(q, lambda v: int(v * 0.92))
    return q.resize((lw * CELL, lh * CELL), Image.Resampling.NEAREST)


def main() -> None:
    base = sys.argv[1]
    # 1回目の試作は縦の帯（band/）、2回目の16:9の描き直しは全面（full/）
    full = (ROOT / "full" / f"{base}.png").exists()
    band = Image.open(ROOT / ("full" if full else "band") / f"{base}.png").convert("RGB")
    x0, y0, x1, y1 = screen_box(band)
    w, h = x1 - x0, y1 - y0
    print(f"{base}: screen box=({x0},{y0})-({x1},{y1}) {w}x{h}")
    for arg in sys.argv[2:]:
        kind, src_name = arg.split("=", 1)
        content = fit_content(Image.open(ROOT / "originals" / src_name).convert("RGB"), w, h)
        out = band.copy()
        out.paste(content, (x0, y0))
        a, b = np.asarray(band), np.asarray(out)
        mask = np.ones(a.shape[:2], bool); mask[y0:y1, x0:x1] = False
        outside = int((a[mask] != b[mask]).any(1).sum())
        name = f"{base}_{kind}"
        out.save(ROOT / ("full" if full else "band") / f"{name}.png")
        (out if full else pack(out)).save(ROOT / "game" / f"{name}.webp", lossless=True, quality=100, method=6)
        print(f"  {name}: changed pixels outside the screen = {outside} (must be 0)")


if __name__ == "__main__":
    main()
