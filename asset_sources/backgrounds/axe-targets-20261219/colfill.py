import numpy as np, cv2

def lowpass(img, w, sigma):
    w = w.astype(np.float32)
    num = cv2.GaussianBlur(img.astype(np.float32) * w[..., None], (0, 0), sigma)
    den = cv2.GaussianBlur(w, (0, 0), sigma)[..., None]
    return num / np.maximum(den, 1e-4)

def period(img, mask, lo=4, hi=24):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    hp = g - cv2.GaussianBlur(g, (0, 0), 3)
    best = []
    for d in range(lo, hi):
        ok = ~mask[d:] & ~mask[:-d]
        best.append((float(((hp[d:] - hp[:-d]) ** 2)[ok].mean()), d))
    return min(best)[1], sorted(best)[:4]

def fill_columns(img, mask, ignore=None, p=1, sigma=5):
    """mask の画素を、縦の並び（板目・柱の向き）に沿って埋める。
    明るさの大きな変化は周りから滑らかに補い（L）、細かな模様は同じ列の上（なければ下）の同じ長さの所から写す。
    p: 写す距離をこの倍数にそろえる（金網の目の縦の周期）。"""
    H, W = mask.shape
    unknown = mask | (ignore if ignore is not None else False)
    L = lowpass(img, ~unknown, sigma)
    D = img.astype(np.float32) - L
    out = img.astype(np.float32).copy()
    for x in range(W):
        col = mask[:, x]
        if not col.any(): continue
        y = 0
        while y < H:
            if not col[y]: y += 1; continue
            t = y
            while y < H and col[y]: y += 1
            b = y
            n = b - t
            # 写す元: 帯のすぐ上（なければすぐ下、さらに離れた所）の p 行。それを帯の長さだけ繰り返す（金網の目はこの周期で続く）
            src = None
            for d in range(0, H):
                for s0 in (t - p - d, b + d):
                    if s0 < 0 or s0 + p > H: continue
                    if not unknown[s0:s0 + p, x].any(): src = s0; break
                if src is not None: break
            if src is None:
                out[t:b, x] = L[t:b, x]; continue
            idx = src + (np.arange(n) % p) if src < t else src + ((np.arange(n) - n) % p)
            out[t:b, x] = L[t:b, x] + D[idx, x]
    return np.clip(out, 0, 255).astype(np.uint8)

def row_period(img, mask, lo=4.0, hi=20.0):
    """横の針金の縦の周期（小数）。mask の外の行の明るさの並びから。"""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float64)
    w = (~mask).astype(np.float64)
    rows = (g * w).sum(1) / np.maximum(w.sum(1), 1)
    ok = w.mean(1) > 0.6
    rp = rows[ok] - np.convolve(rows[ok], np.ones(9) / 9, 'same')
    F = np.abs(np.fft.rfft(rp * np.hanning(len(rp)), n=8192))
    f = np.fft.rfftfreq(8192)
    sel = (f > 1 / hi) & (f < 1 / lo)
    return 1 / f[sel][np.argmax(F[sel])]

def fill_mesh(img, mask, p, sigma=6):
    """金網ごしの壁の古い塗りを消す。壁の明るさ（L）は周りから滑らかに補い、
    金網の模様（明るさの比 R=I/L）は同じ列のすぐ上から、針金の周期 p（小数）でずらして写す。"""
    H, W = mask.shape
    L = lowpass(img, ~mask, sigma)
    R = img.astype(np.float32) / np.maximum(L, 1)
    out = img.astype(np.float32).copy()
    for x in range(W):
        col = mask[:, x]
        if not col.any(): continue
        y = 0
        while y < H:
            if not col[y]: y += 1; continue
            t = y
            while y < H and col[y]: y += 1
            b = y
            for yy in range(t, b):
                k = np.ceil((yy - t + 1e-6) / p)
                for _ in range(40):
                    ys = yy - k * p
                    y0 = int(np.floor(ys)); y1 = y0 + 1
                    if y0 < 0: k = None; break
                    if not col[y0] and not col[min(y1, H - 1)] and not mask[y0, x] and not mask[min(y1, H - 1), x]: break
                    k += 1
                if k is None:  # 上に無ければ下から
                    k = np.ceil((b - yy + 1e-6) / p)
                    for _ in range(40):
                        ys = yy + k * p; y0 = int(np.floor(ys)); y1 = y0 + 1
                        if y1 >= H: ys = None; break
                        if not mask[y0, x] and not mask[y1, x]: break
                        k += 1
                if ys is None: out[yy, x] = L[yy, x]; continue
                fr = ys - np.floor(ys)
                r = R[int(np.floor(ys)), x] * (1 - fr) + R[int(np.floor(ys)) + 1, x] * fr
                out[yy, x] = L[yy, x] * r
    return np.clip(out, 0, 255).astype(np.uint8)
