"""吸い出しのはじめ（吸う姿・吐く姿）の塗りの濃さを、縦画面の立ち絵 character_variants/new/hajime/chr_hajime_normal.png に合わせる。形は動かさない。
使い方: python3 pull_tone.py <直す前の絵のフォルダ> <出力先>   （craft-pull-hajime.webp・craft-pull-hajime-exhale.webp）
直した絵にもう一度かけない（直す前の絵は git の履歴から取り出す）。ホースと吸い口は元の明るさのまま残す（着せ替えが元の明るさから色を作るため）。
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LUMA = [.299, .587, .114]


def curve(x, y):
    """点 (x, y) を通る、上下に波打たない滑らかな曲線を 0〜255 の表にする。"""
    x, y = np.array(x, float), np.array(y, float)
    h, d, m = np.diff(x), np.diff(y) / np.diff(x), np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    m[0], m[-1] = d[0], d[-1]
    t = np.arange(256.)
    k = np.clip(np.searchsorted(x, t, "right") - 1, 0, len(h) - 1)
    s = (t - x[k]) / h[k]
    return ((1 + 2 * s) * (1 - s) ** 2 * y[k] + s * (1 - s) ** 2 * h[k] * m[k]
            + s * s * (3 - 2 * s) * y[k + 1] + s * s * (s - 1) * h[k] * m[k + 1])


def look(table, v):
    return np.interp(v, np.arange(256), table)


def facts(im):
    """服の明るい面・影の面と、肌・肌の影の色を測る。"""
    a = np.asarray(im.convert("RGBA")).astype(float)
    rgb, solid = a[..., :3], a[..., 3] > 250
    chroma, lum = rgb.max(-1) - rgb.min(-1), rgb @ LUMA
    r, g, b = (rgb[..., i] for i in range(3))
    cloth = solid & (chroma < 26) & (lum < 130)
    skin = solid & (rgb.max(-1) > 150) & (r > g + 12) & (g > b - 2) & (chroma > 22)
    count, edge = np.histogram(lum[cloth], bins=np.arange(0, 132, 2))
    peak = lambda lo, hi: int(edge[lo // 2 + int(np.argmax(count[lo // 2:hi // 2]))]) + 1
    color = lambda m: np.median(rgb[m], 0).astype(int).tolist()
    return {"light": peak(44, 90), "shade": peak(12, 44),
            "skin": color(skin & (lum > np.percentile(lum[skin], 40))),
            "skin_shade": color(skin & (lum < np.percentile(lum[skin], 12)))}


def tone(im, target_light=56, target_shade=20, skin=(249, 204, 179), skin_shade=(192, 133, 114)):
    """服と髪は明るさだけ、肌は明るい面と影の面を、立ち絵の色へ寄せる。白いひもと黒い線はそのまま。"""
    f = facts(im)
    light, shade = f["light"], f["shade"]
    a = np.asarray(im.convert("RGBA")).astype(float)
    rgb = a[..., :3]
    lum = rgb @ LUMA
    dark = curve([0, 5, shade, light - 18, light, light + 34, 190, 255], [0, 4, target_shade, 29, target_light, light + 25, 189, 255])
    cloth = rgb * np.where(lum > .5, look(dark, lum) / np.maximum(lum, 1), 1)[..., None]
    face = np.stack([look(curve([0, 40, f["skin_shade"][i], f["skin"][i], 255], [0, 30, skin_shade[i], skin[i], 255]), rgb[..., i])
                     for i in range(3)], -1)
    w = np.clip((rgb[..., 0] - rgb[..., 2] - 22) / 26, 0, 1)
    w = (w * w * (3 - 2 * w))[..., None]
    a[..., :3] = np.clip(cloth * (1 - w) + face * w, 0, 255)
    return Image.fromarray(a.round().astype(np.uint8), "RGBA")


def iris(done, src, eyes, rgb=(84, 55, 46), gain=1.1, chroma=44):
    """灰色の瞳に、立ち絵の茶色を入れる。eyes: [(中心x, 中心y, 半径x, 半径y), …]。黒い線・白目・肌は触らない。"""
    a, c = np.asarray(done.convert("RGBA")).astype(float), np.asarray(src.convert("RGBA")).astype(float)[..., :3]
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    m = np.zeros(a.shape[:2])
    for x, y, rx, ry in eyes:
        m = np.maximum(m, np.clip((1 - np.hypot((xx - x) / rx, (yy - y) / ry)) * 6, 0, 1))
    lum, spread = c @ LUMA, c.max(-1) - c.min(-1)
    m = (m * np.clip((lum - 14) / 16, 0, 1) * np.clip((150 - lum) / 40, 0, 1) * np.clip((chroma - spread) / 12, 0, 1))[..., None]
    t = np.array(rgb, float)
    t /= t @ LUMA
    a[..., :3] = a[..., :3] * (1 - m) + np.clip(lum[..., None] * gain * t, 0, 255) * m
    return Image.fromarray(a.round().clip(0, 255).astype(np.uint8), "RGBA")


# ホースの形は remake/js/looks/vertical/craft/hose.js の PORTRAIT_TUBE と同じ
TUBE = {
    "hold": "M599 647 Q602 637 614 638 L618 646 C642 699 657 752 668 805 C682 870 690 935 702 1000 C713 1067 728 1133 734 1200 "
            "H714 C707 1133 693 1067 682 1000 C671 935 662 870 648 805 C637 752 623 699 599 647Z",
    "rest": "M674 675 Q677 666 690 666 L694 674 C719 733 734 791 744 850 C755 913 760 977 762 1040 C763 1093 761 1147 761 1200 "
            "H741 C742 1147 743 1093 742 1040 C740 977 735 913 724 850 C713 791 699 733 674 675Z"}
# 指の間に見える吸い口・銀の筒・ハンドル
GEAR = {
    "hold": [[(431, 359), (436, 351), (447, 346), (455, 351), (479, 391), (500, 425), (520, 454), (505, 465), (500, 471), (460, 403)],
             [(512, 487), (531, 475), (541, 490), (525, 509)], [(558, 578), (572, 566), (582, 567), (608, 612), (619, 637), (599, 648), (587, 628)]],
    "rest": [[(524, 384), (527, 376), (538, 370), (545, 372), (567, 408), (598, 472), (606, 475), (614, 492), (600, 500), (591, 510), (577, 484)],
             [(601, 527), (620, 514), (632, 520), (605, 541)], [(632, 611), (652, 600), (666, 599), (685, 640), (694, 666), (674, 676), (657, 652)]]}
EYES = [(404.5, 260.5, 16, 13.5), (493.5, 284.5, 14, 11.5)]


def outline(path):
    """SVG のパス（M・Q・L・C・H・Z）を多角形にする。"""
    token, i, points, at, cmd = re.findall(r"[MQLCHZ]|-?\d+\.?\d*", path), 0, [], (0, 0), ""
    while i < len(token):
        if token[i].isalpha():
            cmd, i = token[i], i + 1
        if cmd == "Z":
            break
        if cmd == "H":
            at, i = (float(token[i]), at[1]), i + 1
            points.append(at)
            continue
        n = {"M": 1, "L": 1, "Q": 2, "C": 3}[cmd]
        control = [at] + [(float(token[i + 2 * k]), float(token[i + 2 * k + 1])) for k in range(n)]
        at, i = control[-1], i + 2 * n
        for s in np.linspace(0, 1, 13)[1:] if n > 1 else [1]:
            q = control
            while len(q) > 1:
                q = [((1 - s) * a[0] + s * b[0], (1 - s) * a[1] + s * b[1]) for a, b in zip(q, q[1:])]
            points.append(q[0])
    return points


def fix(im, pose):
    im = im.convert("RGBA")
    before, out = np.asarray(im).astype(float), np.asarray(iris(tone(im), im, EYES)).astype(float)
    m = Image.new("L", (im.width * 2, im.height * 2), 0)
    for polygon in [*GEAR[pose], outline(TUBE[pose])]:
        ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in polygon], fill=255)
    m = np.asarray(m.resize(im.size, Image.BOX).filter(ImageFilter.GaussianBlur(.6))).astype(float)[..., None] / 255
    out[..., :3] = out[..., :3] * (1 - m) + before[..., :3] * m
    out[before[..., 3] == 0] = before[before[..., 3] == 0]
    return Image.fromarray(out.round().astype(np.uint8), "RGBA")


if __name__ == "__main__":
    src, dst = map(Path, sys.argv[1:3])
    dst.mkdir(parents=True, exist_ok=True)
    for name, pose in (("craft-pull-hajime", "hold"), ("craft-pull-hajime-exhale", "rest")):
        old = Image.open(src / f"{name}.webp")
        new = fix(old, pose)
        new.save(dst / f"{name}.webp", quality=92, method=6, alpha_quality=100)
        print(name, facts(old), "→", facts(new))
