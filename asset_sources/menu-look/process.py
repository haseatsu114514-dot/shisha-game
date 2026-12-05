#!/usr/bin/env python3
"""originals/ の採用した原画を、ゲーム用の webp にする（MENU の地・枠、アワードの一覧の地）。

使い方: python3 process.py   （PICK の原画 → remake/img/ui/vertical/menu-*.webp・remake/img/ui/awards/showcase-bg.webp）
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
GAME = ROOT.parents[1] / "remake" / "img" / "ui"
# 採用した原画 → ゲーム用のファイル・大きさ（縦画面の MENU は幅 約37u＝370px。2倍の画面で足りる大きさ）
PICK = {
    "menu_bg_01.png": (GAME / "vertical" / "menu-bg.webp", (720, 1080), 78),
    "menu_frame_02.png": (GAME / "vertical" / "menu-frame.webp", (512, 512), 90),
    "awards_bg_01.png": (GAME / "awards" / "showcase-bg.webp", (720, 1080), 78),
}

for src, (dest, size, quality) in PICK.items():
    im = Image.open(ROOT / "originals" / src)
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB").resize(size, Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "WEBP", quality=quality, method=6)
    print(dest.relative_to(ROOT.parents[1]), im.size, dest.stat().st_size // 1024, "KiB")
