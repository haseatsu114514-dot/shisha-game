# 斧投げ AXE RUSH の lane.webp: 左右の隣のレーンの的（ただの同心円）を、ゲームの的と同じ図柄に描き替える。
# 1) 古い輪を消す（輪の帯だけを、柱と柱のあいだの金網の区画ごとに shift-map で埋める）
# 2) ゲームの的の層（render_marks.mjs で board.js と同じ寸法・色で描いたもの）を、同じ大きさ（1単位=128px）で重ねる
import sys, numpy as np, cv2
S = sys.argv[1]; src = sys.argv[2]; dst = sys.argv[3]
im = cv2.imread(src)
H, W = im.shape[:2]
UNIT = 128.0  # 本編の的: lane.webp の (279,477,329,340) を板 2*23.125in に描く → 1単位(18in)=128px
BANDS = [(0, 23), (38, 62), (79, 103), (121, 143)]  # 古い輪（実測 0-19, 42-58, 83-99, 126-138）＋余白
SIDES = [
    # (中心, 柱の列, 金網の区画, ラベル)
    dict(c=(80.0, 644.0), post=[(157, 179), (259, 279)], panels=[(0, 157), (179, 259)], marks='marks_01.png'),
    dict(c=(811.4, 643.7), post=[(606, 628), (713, 739)], panels=[(628, 713), (739, W)], marks='marks_03.png'),
]
yy, xx = np.mgrid[0:H, 0:W]
# 太い暗い所（輪の塗り・柱）。金網の細い線は開き処理で消える
v = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[..., 2]
env = cv2.GaussianBlur(cv2.dilate(v, np.ones((15, 15), np.uint8)), (0, 0), 8).astype(float)
thick = cv2.morphologyEx(((v / np.maximum(env, 1)) < 0.55).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
thick = cv2.dilate(thick, np.ones((7, 7), np.uint8)).astype(bool)
out = im.copy()
for side in SIDES:
    cx, cy = side['c']
    r = np.hypot(xx - cx, yy - cy)
    band = np.zeros((H, W), bool)
    for a, b in BANDS: band |= (r >= a) & (r <= b)
    band |= thick & (r < 150)
    y0, y1 = int(cy - 230), int(cy + 230)
    for x0, x1 in side['panels']:
        crop = out[y0:y1, x0:x1].copy()
        m = band[y0:y1, x0:x1]
        if not m.any(): continue
        pad = 12
        lab = cv2.copyMakeBorder(cv2.cvtColor(crop, cv2.COLOR_BGR2Lab), pad, pad, pad, pad, cv2.BORDER_REFLECT)
        known = cv2.copyMakeBorder((~m).astype(np.uint8), pad, pad, pad, pad, cv2.BORDER_REFLECT)
        fill = np.zeros_like(lab)
        cv2.xphoto.inpaint(lab, known, fill, cv2.xphoto.INPAINT_SHIFTMAP)
        fill = cv2.cvtColor(fill[pad:-pad, pad:-pad], cv2.COLOR_Lab2BGR)
        crop[m] = fill[m]
        out[y0:y1, x0:x1] = crop
cv2.imwrite(f'{S}/lane_clean.png', out)

# 木の色（塗料の色を「この照明の木」に対する比で掛ける）。明るい木の部分の色。
def wood_ref(img, cx, cy, panel):
    x0, x1 = panel
    reg = img[int(cy - 140):int(cy + 140), max(0, x0):x1].reshape(-1, 3).astype(float)
    lum = reg.mean(1)
    return reg[lum > np.percentile(lum, 85)].mean(0)

final = out.astype(float)
for side in SIDES:
    cx, cy = side['c']
    mk = cv2.imread(f"{S}/{side['marks']}", cv2.IMREAD_UNCHANGED).astype(float)  # BGRA, 512px/単位
    k = UNIT / 512.0
    a = mk[..., 3:4] / 255.0
    pre = mk[..., :3] * a
    sz = (round(mk.shape[1] * k), round(mk.shape[0] * k))
    pre = cv2.resize(pre, sz, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a[..., 0], sz, interpolation=cv2.INTER_AREA)
    a = cv2.GaussianBlur(a, (0, 0), 0.6)[..., None]
    pre = cv2.GaussianBlur(pre, (0, 0), 0.6)
    col = pre / np.maximum(a, 1e-6)
    # 層の中心を的の中心へ（render_marks は板の中心がキャンバスの中心）
    ox, oy = cx - sz[0] / 2, cy - sz[1] / 2
    M = cv2.warpAffine(np.dstack([col, a]), np.float32([[1, 0, ox], [0, 1, oy]]), (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    col, a = M[..., :3], M[..., 3:4]
    ref = wood_ref(out, cx, cy, side['panels'][0] if side['c'][0] < W / 2 else side['panels'][1])
    gray = lambda c: 0.114 * c[0] + 0.587 * c[1] + 0.299 * c[2]
    ink = np.array([0x20, 0x18, 0x24], float)
    sk = min(1.0, (1 - 0.22) / (1 - gray(ink) / gray(ref)))  # 古い輪の濃さ（木に対して 0.22）にそろえる
    mult = 1 + sk * a * (col / ref - 1)
    keep = np.zeros((H, W), bool)
    for x0, x1 in side['post']: keep[:, x0:x1] = True
    mult[keep] = 1
    final = final * mult
final = np.clip(final, 0, 255).astype(np.uint8)
cv2.imwrite(dst, final)
