#!/usr/bin/env python3
"""原画 → ゲームの絵（寝る前の家シーシャの卓・bg_home_shisha_night）。

- 描いた絵（ドットを切った時の背景）: originals/desk_night_v2_01.png を 1920×1080 に縮め、assets/backgrounds/bg_home_shisha_night.png へ。
  配信用の WebP は python3 remake/tools/build_manifest.py --backgrounds-only bg_home_shisha_night.png が作る。
- ドット絵（既定の背景）: originals/dot_desk_night_01.png を、ほかのドット背景と同じ作り（dot-bg-openai-20261201/process.py の --full）で
  640×360 マス・128色（ディザなし）→ 2倍の最近傍で 1280×720 の可逆 WebP にし、remake/img/backgrounds/dot/bg_home_shisha_night.webp へ。
使い方: python3 make_game.py
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
NAME = "bg_home_shisha_night"
PAINTED, DOT = "desk_night_v2_01.png", "dot_desk_night_01.png"
CELL, COLORS, W, H = 2, 128, 1280, 720


def dot(src: Image.Image) -> Image.Image:
    small = src.convert("RGB").resize((W // CELL, H // CELL), Image.Resampling.LANCZOS)
    q = small.quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    return q.resize((W, H), Image.Resampling.NEAREST)


def main() -> None:
    painted = Image.open(HERE / "originals" / PAINTED).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
    out = ROOT / "assets" / "backgrounds" / f"{NAME}.png"
    painted.save(out, optimize=True)
    print(out)
    game = dot(Image.open(HERE / "originals" / DOT))
    (HERE / "game").mkdir(exist_ok=True)
    game.save(HERE / "game" / f"{NAME}_dot.png")
    out = ROOT / "remake" / "img" / "backgrounds" / "dot" / f"{NAME}.webp"
    game.save(out, lossless=True, quality=100, method=6)
    print(out)


if __name__ == "__main__":
    main()
