# EXTRA の斧投げの画面写真（AXE RUSH の実画面）に写っている隣のレーンの的を、新しい lane.webp に合わせて差し替える。
# 画面 = g・lane + c（上に重なるグラデーションの暗さを、近くの画素から一次式で当てはめる）とみて、lane の差分だけを足す。
import sys, numpy as np, cv2
old = cv2.imread(sys.argv[1]).astype(np.float32); new = cv2.imread(sys.argv[2]).astype(np.float32)
shot_path, out_path, k, ox, oy = sys.argv[3], sys.argv[4], *map(float, sys.argv[5:8])
s8 = cv2.imread(shot_path); s = s8.astype(np.float32); H, W = s.shape[:2]
A = np.float32([[k, 0, ox], [0, k, oy]])
# ずれを小数の画素まで詰める（ECC、平行移動だけ）
g_old = cv2.cvtColor(cv2.warpAffine(old, A, (W, H), flags=cv2.INTER_LINEAR), cv2.COLOR_BGR2GRAY)
g_s = cv2.cvtColor(s, cv2.COLOR_BGR2GRAY)
warp = np.eye(2, 3, dtype=np.float32)
try:
    _, warp = cv2.findTransformECC(g_old, g_s, warp, cv2.MOTION_TRANSLATION, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
except cv2.error as e:
    print('ECC failed', e)
A[:, 2] += warp[:, 2]
print('offset', A[:, 2].round(2).tolist())
O = cv2.warpAffine(old, A, (W, H), flags=cv2.INTER_LINEAR)
N = cv2.warpAffine(new, A, (W, H), flags=cv2.INTER_LINEAR)
inside = cv2.warpAffine(np.ones(old.shape[:2], np.float32), A, (W, H), flags=cv2.INTER_NEAREST) > 0.5
diff = (np.abs(N - O).max(2) > 2) & inside
diff = cv2.dilate(diff.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & inside
r = 10; box = lambda x: cv2.boxFilter(x, -1, (2 * r + 1, 2 * r + 1))
out = s.copy()
for ch in range(3):
    So, Oo = s[..., ch], O[..., ch]
    mS, mO = box(So), box(Oo)
    cov = box(So * Oo) - mS * mO; var = box(Oo * Oo) - mO * mO
    g = np.clip(cov / (var + 30), 0, 1.2); c = mS - g * mO
    g = cv2.GaussianBlur(g, (0, 0), 4); c = cv2.GaussianBlur(c, (0, 0), 4)
    res = np.abs(So - (g * Oo + c))
    if ch == 0: bad = res
    else: bad = np.maximum(bad, res)
    out[..., ch] = So + g * (N[..., ch] - Oo)
# 上に UI・人物が重なる所（一次式から外れる所）は元のまま
ok = diff & (cv2.GaussianBlur(bad, (0, 0), 2) < 22)
soft = cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 1.5)[..., None]
res_img = s * (1 - soft) + out * soft
cv2.imwrite(out_path, np.clip(res_img, 0, 255).astype(np.uint8))
