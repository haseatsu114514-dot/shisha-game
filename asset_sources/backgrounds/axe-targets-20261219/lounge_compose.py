# 斧投げBar の背景 bg_axe_lounge_night: 奥の2つの的（ただの同心円）を、ゲームの的と同じ図柄に描き替える。
import sys, numpy as np, cv2
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from colfill import fill_columns, period, row_period, fill_mesh
S, src, dst = sys.argv[1:4]
im = cv2.imread(src); H, W = im.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
TARGETS = [
    # 右のレーンの正面の板（手前に金網なし）。板の幅 190px = 46.25in → 1単位 74px
    dict(c=(1406.8, 325.2), unit=74.0, bands=[(0, 20), (29, 48), (57, 77)], crop=(1300, 215, 1505, 430), posts=[], old=0.375),
    # 左のレーン（金網と柱の奥）。古い輪の外径の比で 1単位 64px
    dict(c=(1010.4, 335.8), unit=64.0, bands=[(0, 17), (25, 41), (49, 66)], crop=(935, 200, 1088, 404), old=0.42, posts=[(964, 977), (1035, 1047), (1092, 1108)]),
]
out = im.copy()
for t in TARGETS:
    cx, cy = t['c']; r = np.hypot(xx - cx, yy - cy)
    band = np.zeros((H, W), bool)
    for a, b in t['bands']: band |= (r >= a) & (r <= b)
    post = np.zeros((H, W), bool)
    for x0, x1 in t['posts']: post[:, x0:x1] = True
    band &= ~post
    x0, y0, x1, y1 = t['crop']
    crop = out[y0:y1, x0:x1].copy(); m = band[y0:y1, x0:x1]; pc = post[y0:y1, x0:x1]
    if not t['posts']:
        out[y0:y1, x0:x1] = fill_columns(crop, m, pc, 16)  # 板目（金網なし）: 縦に16行ずつ写す
    else:
        # 金網と柱の奥: 柱と柱のあいだごとに shift-map で埋める（柱の画素を写さない）
        edges = [x0] + [e for p0, p1 in t['posts'] for e in (p0, p1)] + [x1]
        for s0, s1 in zip(edges[::2], edges[1::2]):
            s0, s1 = max(s0, x0), min(s1, x1)
            if s1 - s0 < 4: continue
            seg = out[y0:y1, s0:s1].copy(); sm = band[y0:y1, s0:s1]
            if not sm.any(): continue
            per = row_period(seg, sm, lo=7.3); print('segment', s0, s1, 'period %.2f' % per)
            f = fill_mesh(seg, sm, per)
            seg[sm] = f[sm]; out[y0:y1, s0:s1] = seg
    t['post'] = post
cv2.imwrite(f'{S}/lounge_clean.png', out)
final = out.astype(float)
mk0 = cv2.imread(f'{S}/marks_plain.png', cv2.IMREAD_UNCHANGED).astype(float)
for t in TARGETS:
    cx, cy = t['c']; k = t['unit'] / 512.0
    a = mk0[..., 3] / 255.0; pre = mk0[..., :3] * a[..., None]
    sz = (round(mk0.shape[1] * k), round(mk0.shape[0] * k))
    pre = cv2.GaussianBlur(cv2.resize(pre, sz, interpolation=cv2.INTER_AREA), (0, 0), 0.5)
    a = cv2.GaussianBlur(cv2.resize(a, sz, interpolation=cv2.INTER_AREA), (0, 0), 0.5)
    col = pre / np.maximum(a, 1e-6)[..., None]
    ox, oy = cx - sz[0] / 2, cy - sz[1] / 2
    Mx = cv2.warpAffine(np.dstack([col, a]), np.float32([[1, 0, ox], [0, 1, oy]]), (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    col, a = Mx[..., :3], Mx[..., 3:4]
    x0, y0, x1, y1 = t['crop']
    reg = out[y0:y1, x0:x1].reshape(-1, 3).astype(float); lum = reg.mean(1)
    ref = reg[lum > np.percentile(lum, 85)].mean(0)
    # 古い輪と同じ濃さに（遠い的ほど霞んで薄い）: 墨の色が、古い輪の「木に対する明るさの比」になる強さ
    gray = lambda c: 0.114 * c[0] + 0.587 * c[1] + 0.299 * c[2]
    ink = np.array([0x20, 0x18, 0x24], float)
    sk = min(1.0, (1 - t['old']) / (1 - gray(ink) / gray(ref)))
    mult = 1 + sk * a * (col / ref - 1)
    mult[t['post']] = 1
    final *= mult
cv2.imwrite(dst, np.clip(final, 0, 255).astype(np.uint8))
