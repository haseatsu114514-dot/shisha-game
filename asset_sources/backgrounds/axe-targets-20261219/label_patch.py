# EXTRA の斧投げの写真（menu.webp）の「10投チャレンジ」の下の小さな字「レク 部門」を、今の画面と同じ「初級」に置き換える。
import sys, numpy as np, cv2
# 使い方: label_patch.py <今の AXE RUSH タイトルの画面写真 780x1688> <menu の写真（的を直したもの）> <出力>
title_path, menu_path, out_path = sys.argv[1:4]
t = cv2.imread(title_path).astype(np.float32)
m = cv2.imread(menu_path).astype(np.float32)
lum = lambda a: a @ np.float32([0.114, 0.587, 0.299])
# 1) 今の画面の「初級」（ボタン 1320+.. の small）を切り出し、字の濃さ（アルファ）にする
y0, y1, x0, x1 = 1320 + 85, 1320 + 125, 60 + 300, 60 + 400
crop = t[y0:y1, x0:x1]; L = lum(crop)
bgL = np.median(np.concatenate([L[:3].ravel(), L[-3:].ravel()]))
fgL = np.percentile(L, 99.5)
alpha = np.clip((L - bgL) / (fgL - bgL), 0, 1)
ys, xs = np.where(alpha > 0.15); print('glyph box', xs.min(), xs.max(), ys.min(), ys.max())
alpha = alpha[ys.min() - 2:ys.max() + 3, xs.min() - 2:xs.max() + 3]
# 2) 古い画面の「レク 部門」の場所と色
my0, my1, mx0, mx1 = 1334, 1366, 330, 490
reg = m[my0:my1, mx0:mx1]; RL = lum(reg)
bgR = np.median(RL)
txt = RL > bgR + 40
ys2, xs2 = np.where(txt); print('old text box', mx0 + xs2.min(), mx0 + xs2.max(), my0 + ys2.min(), my0 + ys2.max())
fg_col = reg[txt & (RL > np.percentile(RL[txt], 70))].mean(0); print('old text color', fg_col.round())
# 消す: 字の周りの背景（字の上下の行）で、列ごとに縦に補う
tb0, tb1 = my0 + ys2.min() - 3, my0 + ys2.max() + 4
tx0, tx1 = mx0 + xs2.min() - 4, mx0 + xs2.max() + 5
top = m[tb0 - 3:tb0].mean(0); bot = m[tb1:tb1 + 3].mean(0)
for i, y in enumerate(range(tb0, tb1)):
    f = (i + 0.5) / (tb1 - tb0)
    m[y, tx0:tx1] = top[tx0:tx1] * (1 - f) + bot[tx0:tx1] * f
# 3) 「初級」を古い字の中心に、古い字の色で置く
cy = (tb0 + tb1) / 2; cx = (tx0 + tx1) / 2
h, w = alpha.shape; py, px = int(round(cy - h / 2)), int(round(cx - w / 2))
a = alpha[..., None]
m[py:py + h, px:px + w] = m[py:py + h, px:px + w] * (1 - a) + fg_col * a
cv2.imwrite(out_path, np.clip(m, 0, 255).astype(np.uint8))
