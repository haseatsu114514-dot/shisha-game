"""originals/ の原画から、ゲームで使う WebP（remake/img/purikura/attract/）を切り出す。
使い方: python3 build_assets.py originals <出力フォルダ>（依存: Pillow・NumPy。1分ほどかかる）"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC, OUT = map(Path, sys.argv[1:3]); OUT.mkdir(parents=True, exist_ok=True)
def save(im, name, q=86, **kw):
    im.save(OUT / f"{name}.webp", quality=q, method=6, **kw); print(f"{name}.webp {im.size[0]}x{im.size[1]} {(OUT / f'{name}.webp').stat().st_size // 1024}KB")
def clean(im, floor=10):
    """透明の地に残った、ごく薄い点を消す"""
    a = np.array(im.convert("RGBA")); a[a[..., 3] < floor] = 0; return Image.fromarray(a)
def trim(im, floor=24):
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > floor else 0).getbbox())
def width(im, w): return im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)

# ロゴ（舞台の幅 720 で約 640。3倍の画面でも等倍以上になる大きさ）
save(width(trim(clean(Image.open(SRC / "logo.png"))), 1080), "logo", 77)

# 見本のプリント6枚（3×2の1枚から、つなぎ目の内側を正方形に切る）
sheet = Image.open(SRC / "prints.png").convert("RGB"); W, H = sheet.size; side = 666
for i, name in enumerate(["zuttomo", "mokumoku", "kyun", "saikyo", "pokapoka", "daisuki"]):
    cx, cy = W / 6 * (2 * (i % 3) + 1), H / 4 * (2 * (i // 3) + 1) - 1
    save(sheet.crop((round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2))).resize((400, 400), Image.LANCZOS), f"sample-{name}", 78)

# あそびかた4枚（2×2の1枚から）
sheet = Image.open(SRC / "steps.png").convert("RGB"); W, H = sheet.size
for i in range(4):
    x, y = W // 2 * (i % 2), H // 2 * (i // 2)
    save(sheet.crop((x + 12, y + 5, x + W // 2 - 12, y + H // 2 - 5)).resize((318, 214), Image.LANCZOS), f"step-{i + 1}", 80)

# シール（4×3の1枚から。幅は置く大きさの約1.8倍）
sheet = clean(Image.open(SRC / "stickers.png"), 20); c = sheet.width // 4
for i, (name, w) in enumerate([("aura", 260), ("butterfly", 230), ("star", 200), ("bow", 220), ("charm", 84), ("hearts", 210), ("lips", 180), ("tiara", 210), ("badge", 300), ("hand", 220), ("ribbon", 220), ("ball", 200)]):
    x, y = c * (i % 4), c * (i // 4)
    save(width(trim(sheet.crop((x, y, x + c, y + c)), 30 if name != "aura" else 12), w), f"seal-{name}", 80)

# スタートの板。石の間隔（PITCH）の倍数だけまん中を足して、長い版を作る
b = trim(clean(Image.open(SRC / "button.png")))
save(width(b, 720), "start-short", 77)
A = np.array(b).astype(float); mid = b.width // 2
def pitch():
    """上の石の列の明るさを自分とずらして比べ、いちばん合う間隔を出す"""
    row = A[round(b.height * .075):round(b.height * .115), round(b.width * .2):round(b.width * .8), :3].mean(axis=(0, 2)); row -= row.mean()
    return max(range(36, 70), key=lambda k: float((row[:-k] * row[k:]).mean()) + float((row[:-2 * k] * row[2 * k:]).mean()))
P = pitch(); add = P * 9; x0 = mid - add // 2
long = np.concatenate([A[:, :x0 + add], A[:, x0:]], axis=1)
# 足した所の境目を、石1つぶんの幅でなじませる
seam = x0 + add; ramp = np.linspace(0, 1, P)[None, :, None]
long[:, seam - P // 2:seam - P // 2 + P] = A[:, x0 + add - P // 2:x0 + add - P // 2 + P] * (1 - ramp) + A[:, x0 - P // 2:x0 - P // 2 + P] * ramp
print("石の間隔", P, "px")
save(width(Image.fromarray(long.round().clip(0, 255).astype("uint8")), 1060), "start-long", 77)

# ラメのヒョウ柄（上下左右がつながる）。実機と同じく、地と柄の濃さを近づける
t = np.array(Image.open(SRC / "leopard.png").convert("RGB")).astype(float)
t = t * .85 + np.array([255, 96, 178]) * .15
save(Image.fromarray(t.clip(0, 255).astype("uint8")).resize((560, 560), Image.LANCZOS), "leopard", 60)
