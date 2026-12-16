#!/usr/bin/env python3
"""Build the official site's established OGP image and icons from the game art.

Run after obtaining the approved original (see promo/README.md).
Requires Pillow and numpy. The published filename and proportions do not change.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from build_images import PROMO_KEY_ART, WIDE_KEY_VISUALS, cover

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / "remake" / "img"
NIGHT = (21, 13, 30)
OGP_KEY_VISUAL = "town"


def build_ogp() -> None:
    """SNSで共有されたときの絵（1200x630）。ヒーローの1枚目と同じ横長のキービジュアルに、ロゴを重ねる。

    キービジュアルは左の4割をロゴと文を重ねる場所として描いてあるので、ロゴはそこへ置き、サイトと同じく左を少し沈める。
    """
    path = PROMO_KEY_ART / f"{WIDE_KEY_VISUALS[OGP_KEY_VISUAL][0]}.png"
    rel = path.relative_to(ROOT).as_posix()
    if not path.exists() or path.stat().st_size < 200:
        sys.exit(f"キービジュアルの原画がありません（Git LFS のポインタのまま）: {rel}\n  git lfs pull --include=\"{rel}\" で取得してからやり直してください。")
    # 上下を切って 1200x630 に。人物の頭から足元までが入る高さで切る
    canvas = cover(Image.open(path).convert("RGB"), 1200, 630, focus=(0.5, 0.65))
    shade = np.interp(np.arange(1200) / 1200, [0, 0.32, 0.56, 1], [0.72, 0.5, 0, 0])[None, :, None]
    pixels = np.asarray(canvas).astype(np.float32)
    canvas = Image.fromarray((pixels * (1 - shade) + np.array(NIGHT) * shade).astype(np.uint8))
    logo = Image.open(GAME / "ui" / "ui_title_logo_rich.webp").convert("RGBA")
    logo = logo.resize((460, round(460 * logo.height / logo.width)), Image.LANCZOS)
    x, y = 28, 224  # 右端は人物（いちばん左のみんと）の手前で止める
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shadow.paste((10, 6, 18, 170), (x + 6, y + 10), logo.split()[3])
    canvas = Image.alpha_composite(canvas.convert("RGBA"), shadow.filter(ImageFilter.GaussianBlur(12)))
    canvas.alpha_composite(logo, (x, y))
    target = ROOT / "promo" / "ogp.jpg"
    canvas.convert("RGB").save(target, "JPEG", quality=86, optimize=True, progressive=True)
    print(f"{'ogp.jpg':36s} 1200x630   {target.stat().st_size / 1024:7.1f} KB")


def build_icons() -> None:
    """ロゴの「煙」の字を夜の色の地にのせたアイコン。"""
    logo = Image.open(GAME / "ui" / "ui_title_logo_rich.webp").convert("RGBA")
    alpha = np.asarray(logo.split()[3]).astype(np.float32)
    cols = (alpha[:400].sum(axis=0) > 255 * 3).astype(int)
    # 字の切れ目（透明な列が続くところ）で4文字に分け、2文字目を取り出す
    gaps, start = [], None
    for x, filled in enumerate(cols):
        if filled and start is None:
            start = x
        if not filled and start is not None:
            if x - start > 120:
                gaps.append((start, x))
            start = None
    if len(gaps) < 2:
        sys.exit("ロゴの字の切れ目を見つけられませんでした。")
    x0, x1 = gaps[1]
    rows = np.where(alpha[:400, x0:x1].sum(axis=1) > 255 * 3)[0]
    glyph = logo.crop((x0, rows[0], x1, rows[-1]))
    for size, name in ((180, "apple-touch-icon.png"), (64, "favicon.png")):
        tile = Image.new("RGBA", (size, size), (26, 17, 36, 255))
        scale = size * 0.7 / max(glyph.size)
        g = glyph.resize((round(glyph.width * scale), round(glyph.height * scale)), Image.LANCZOS)
        tile.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
        tile.convert("RGB").save(ROOT / "promo" / name, optimize=True)
        print(f"{name:36s} {size}x{size}")


if __name__ == "__main__":
    build_ogp()
    build_icons()
