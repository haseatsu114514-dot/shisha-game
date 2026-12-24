"""耳（トング）の溝のピンクだけを、くぼんだ金属の色へ塗り替える。頬・口は触らない。"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image
H = Path(__file__).resolve().parent; O = H / "no-pink"; O.mkdir(exist_ok=True)
for k in sys.argv[1:]:
    im = Image.open(H / f"{k}.png").convert("RGBA"); W, HH = im.size; px = im.load()
    pink = lambda c: c[3] > 200 and c[0] > 130 and c[0] - c[1] > 22 and c[2] > c[1] - 6 and c[0] - c[2] > 8
    seen = bytearray(W * HH); n = []
    for y0 in range(HH):
        for x0 in range(W):
            if seen[y0 * W + x0] or not pink(px[x0, y0]): continue
            q = deque([(x0, y0)]); seen[y0 * W + x0] = 1; comp = []
            while q:
                x, y = q.popleft(); comp.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        a, b = x + dx, y + dy
                        if 0 <= a < W and 0 <= b < HH and not seen[b * W + a] and pink(px[a, b]): seen[b * W + a] = 1; q.append((a, b))
            if len(comp) < 400: continue
            xs = [c[0] for c in comp]; ys = [c[1] for c in comp]; m = 16; ring = []
            for x in range(max(0, min(xs) - m), min(W, max(xs) + m)):  # 周りが金属の灰色なら耳の溝
                for y in range(max(0, min(ys) - m), min(HH, max(ys) + m)):
                    c = px[x, y]
                    if c[3] > 200 and not pink(c): ring.append(max(c[:3]) - min(c[:3]) < 22 and 120 < sum(c[:3]) / 3 < 245)
            if sum(ring) / max(1, len(ring)) < .45: continue
            n.append((len(comp), min(xs), min(ys), max(xs), max(ys)))
            for x, y in comp:
                r, g, b, a = px[x, y]; v = (r * .3 + g * .59 + b * .11) / 190  # 元の明暗を残す
                px[x, y] = (min(255, int(104 * v)), min(255, int(103 * v)), min(255, int(112 * v)), a)
            near = {(x + dx, y + dy) for x, y in comp for dx in range(-12, 13, 3) for dy in range(-12, 13, 3)}
            near = {(x + dx, y + dy) for x, y in near for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
            for x, y in near - set(comp):  # 溝の縁取りに残るワイン色も無彩色に
                if 0 <= x < W and 0 <= y < HH:
                    r, g, b, a = px[x, y]
                    if max(r, g, b) - min(r, g, b) > 3: v = int(r * .3 + g * .59 + b * .11); px[x, y] = (v, v, min(255, v + 2), a)
    im.save(O / f"{k}.png"); print(k, n, flush=True)
