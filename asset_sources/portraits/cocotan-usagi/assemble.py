"""原画をゲームの素材へ書き出す。表情どうしの位置は原画のまま（全部同じ平行移動）。
使い方: python3 assemble.py   このあと tools/make_face_icons.py・remake/tools/build_manifest.py を実行する"""
import io, json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; IMG = ROOT / "remake/img"
FACES = "normal smile excited surprise evil angry smoke blaze rainbow".split()
SHIFT = (-17, 167)  # 体の中心を x=448、靴底を y=1160 に置く

def clean(p):
    """輪郭の外に残るごく薄いもや（アルファ1〜40程度）だけを消す。絵の部分と、その縁のなめらかさは変えない。"""
    a = np.asarray(Image.open(p).convert("RGBA")).copy()
    lab, n = nd.label(a[..., 3] >= 96); size = nd.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s >= 60])
    a[~nd.binary_dilation(keep, iterations=3)] = 0
    return Image.fromarray(a)

def canvas(p):
    o = Image.new("RGBA", (896, 1200)); im = clean(p); o.paste(im, SHIFT); return o

def webp(im, out, quality=92):
    """ゲーム側の立ち絵と同じ、透明は劣化なし。"""
    out.parent.mkdir(parents=True, exist_ok=True); im.save(out, "WEBP", quality=quality, alpha_quality=100, method=6)

def round_icon(im, size=256):
    """丸く切り抜かれても耳の先と蝶タイが欠けないよう、絵を囲む最小の円を正方形いっぱいに置く。"""
    y, x = np.where(np.asarray(im)[..., 3] > 60); pts = np.stack([x, y], 1).astype(float); c = pts.mean(0)
    for i in range(1, 4000):
        far = pts[np.argmax(((pts - c) ** 2).sum(1))]; c += (far - c) / (i + 1)
    r = round(np.sqrt(((pts - c) ** 2).sum(1)).max() * 1.01); o = Image.new("RGBA", (2 * r, 2 * r))
    o.paste(im, (r - round(c[0]), r - round(c[1]))); return o.resize((size, size), Image.LANCZOS)

def lit(im):
    """当たりのランプ用。黒い炭の面だけを、火の入ったオレンジにする（輪郭・目・口・ほお・トング・蝶タイは元の画素のまま）。"""
    a = np.asarray(im.convert("RGBA")).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]; v = a[..., :3].max(2)
    lab, n = nd.label((v > 26) & (v < 92) & (v - a[..., :3].min(2) < 16) & (a[..., 3] > 200))
    size = nd.sum(np.ones_like(lab), lab, range(1, n + 1)); yc = np.array([c[0] for c in nd.center_of_mass(lab > 0, lab, range(1, n + 1))])
    body = np.isin(lab, [i + 1 for i in range(n) if size[i] > 700 and yc[i] > im.height * .36 and not _in_ear(lab == i + 1, im)])
    y, x = np.where(body); top, bot, cx = y.min(), y.max(), (x.min() + x.max()) / 2; w = x.max() - x.min()
    Y, X = np.mgrid[:im.height, :im.width]; t = np.clip((Y - top) / (bot - top), 0, 1)
    stops = np.array([[224, 62, 10], [255, 100, 12], [255, 138, 24], [255, 184, 64]], float)
    base = np.stack([np.interp(t, [0, .35, .7, 1], stops[:, c]) for c in range(3)], -1)
    core = np.exp(-(((X - cx) / (w * .42)) ** 2 + ((t - .62) / .42) ** 2))[..., None]; base = base * (1 - .3 * core) + np.array([255, 214, 112]) * .3 * core
    k = np.clip((v - 6) / 38, 0, 1)[..., None]; shine = np.clip((v - 50) / 30, 0, 1)[..., None] * .35
    near = nd.binary_dilation(body, iterations=4) & (v < 92) & (v - a[..., :3].min(2) < 30); out = a.copy()
    out[..., :3] = np.where(near[..., None], np.array([46, 10, 4]) * (1 - k) + (base * (1 - shine) + 255 * shine) * k, a[..., :3])
    crack = (r > 150) & (g > 45) & (b < 90) & (r - b > 110) & nd.binary_dilation(body, iterations=22) & (Y < bot) & ~_bow(a)
    glow = lambda c: (lambda q: np.array([255, 196, 66]) * (1 - q) + np.array([255, 250, 206]) * q)(np.clip((c[..., 1:2] - 45) / 150, 0, 1))
    out[..., :3] = np.where(crack[..., None], glow(a), out[..., :3])
    # 炭の面と、ひび・ほおの境目の1〜2画素は、炭の割合だけをオレンジに置き換える（黒い点を残さない）
    edge = nd.binary_dilation(body, iterations=6) & (nd.minimum_filter(v, 5) > 24) & ~_bow(a) & (a[..., 3] > 200)
    m = np.clip((r - 46) / np.maximum(nd.maximum_filter(np.where(edge | crack, r, 0), 9) - 46, 40), 0, 1)[..., None]
    pure = np.clip((a[..., :3] - (1 - m) * 46) / np.maximum(m, .05), 0, 255); pure = np.where((pure[..., 2:3] < 100) & (pure[..., :1] > 120), glow(pure), pure)
    out[..., :3] = np.where((edge & ~body)[..., None], pure * m + base * (1 - m), out[..., :3])
    return Image.fromarray(np.clip(out, 0, 255).round().astype("uint8"))

def _in_ear(m, im):
    """垂れ耳の溝は炭ではない（右上の端にある）。"""
    y, x = np.where(m); return x.mean() > im.width * .72 and y.mean() < im.height * .56

def _bow(a):
    """蝶タイの赤と留め具の金は塗り替えない。"""
    Y, X = np.mgrid[:a.shape[0], :a.shape[1]]; h, w = a.shape[:2]
    return (Y > h * .765) & (X < w * .62) | (Y < h * .40)

def before(rel, rev="17b0e5a2"):
    """差し替え前のコマ（ツッパリ版）を git の履歴から読む。LFS のポインタなら実体にする。"""
    raw = subprocess.run(["git", "show", f"{rev}:{rel}"], cwd=ROOT, capture_output=True, check=True).stdout
    return subprocess.run(["git", "lfs", "smudge"], cwd=ROOT, input=raw, capture_output=True, check=True).stdout if raw[:7] == b"version" else raw

def comic(k):
    """元のコマを残し、ココタンの周りだけを新しい絵にする（はじめ・背景・吹き出しの文字は元の画素のまま）。"""
    out = IMG / f"loading/{k}.webp"
    old = Image.open(io.BytesIO(before(f"remake/img/loading/{k}.webp"))).convert("RGB"); new = Image.open(HERE / f"comics/{k}.png").convert("RGB").resize(old.size, Image.LANCZOS)
    A, B = np.asarray(old).astype(float), np.asarray(new).astype(float); s = old.width / 1440
    d = nd.uniform_filter(np.abs(A - B).max(2), max(3, round(5 * s))) > 34
    lab, n = nd.label(nd.binary_dilation(d, iterations=max(1, round(3 * s))))
    size = nd.sum(d, lab, range(1, n + 1)); mask = nd.binary_fill_holes(lab == int(np.argmax(size)) + 1)
    mask = nd.binary_dilation(mask, iterations=round(10 * s)); f = nd.gaussian_filter(mask.astype(float), 3 * s)[..., None]
    f[nd.binary_erosion(mask, iterations=round(8 * s))] = 1
    Image.fromarray(np.clip(A * (1 - f) + B * f, 0, 255).round().astype("uint8")).save(out, "WEBP", quality=92, method=6)
    return mask

if __name__ == "__main__":
    for f in FACES:
        im = canvas(HERE / f"{f}.png")
        for d in ("characters", "character_variants/new"):
            im.save(ROOT / f"assets/sprites/{d}/pakki/chr_pakki_{f}.png", optimize=True)
    canvas(HERE / "dot.png").save(IMG / "sprites/character_variants/dot/pakki/chr_pakki_normal.webp", "WEBP", lossless=True, method=6)
    webp(clean(HERE / "intro.png"), IMG / "ui/character_intros/graphic/pakki.webp", 94)
    s = clean(HERE / "symbol.png"); s = s.crop(s.getbbox()); s.thumbnail((400, 400), Image.LANCZOS)
    webp(s, IMG / "ui/pakki-slot/symbol-cocotan.webp")
    round_icon(clean(HERE / "icon.png")).save(ROOT / "assets/ui/lime/pakki-a.png", optimize=True)
    webp(round_icon(lit(clean(HERE / "icon.png")), 480), IMG / "ui/pakki-slot/lamp-cocotan-lit.webp")
    for k in json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))["comics"]: comic(k)
