#!/usr/bin/env python3
"""#4484 路地裏シネマ（BGU11）: 正面の客席の絵からスクリーンを切り抜き、映画の場面をスクリーンの大きさに整える。

- 客席: full/redraw4_cinema_01.png（座席からの一人称・左右に均等な席）のスクリーンの内側（CINEMA_SCREEN）を、何も映っていない暗いスクリーンの色で塗る
  → remake/img/backgrounds/dot/bg_rojiura_cinema{,_space,_monster,_detective}.webp（4つとも同じ絵。作品は名前で決まる）
- 場面: originals/screen2_<作品>_<n>_01.png を、スクリーンの縦横比で中央から切り、2pxのマス・64色に整える
  → remake/img/cinema/screens/<作品>_<n>.webp（456×234）
ゲームは remake/js/core/scene-art.js の CINEMA_SCREEN の四角へ場面を重ねて、切り替えながら流す。
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
GAME = ROOT.parent.parent / "remake" / "img"
SCREEN = (412, 112, 456, 234)  # x, y, w, h（scene-art.js の CINEMA_SCREEN と同じ。座席からの一人称の客席・2026-12-02）
CELL = 2
UNLIT = (22, 26, 38)  # 映していないスクリーンの色
FILMS = {"shark": 3, "space": 3, "monster": 3, "detective": 3}


def base_room():
    room = Image.open(ROOT / "full" / "redraw4_cinema_01.png").convert("RGB")
    x, y, w, h = SCREEN
    room.paste(Image.new("RGB", (w, h), UNLIT), (x, y))
    out = GAME / "backgrounds" / "dot"
    for name in ["bg_rojiura_cinema", "bg_rojiura_cinema_space", "bg_rojiura_cinema_monster", "bg_rojiura_cinema_detective"]:
        room.save(out / f"{name}.webp", lossless=True, quality=100, method=6)
    room.save(ROOT / "full" / "cinema_room_unlit.png")
    print("room ->", out, room.size)


def scene(src: Path, dest: Path):
    _, _, w, h = SCREEN
    im = Image.open(src).convert("RGB")
    sw, sh = im.size
    ch = round(sw * h / w)
    if ch <= sh:
        top = (sh - ch) // 2
        im = im.crop((0, top, sw, top + ch))
    else:
        cw = round(sh * w / h)
        left = (sw - cw) // 2
        im = im.crop((left, 0, left + cw, sh))
    small = im.resize((w // CELL, h // CELL), Image.Resampling.LANCZOS)
    q = small.quantize(colors=64, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    q.resize((w, h), Image.Resampling.NEAREST).save(dest, lossless=True, quality=100, method=6)


def main():
    base_room()
    out = GAME / "cinema" / "screens"
    out.mkdir(parents=True, exist_ok=True)
    for film, count in FILMS.items():
        for n in range(1, count + 1):
            src = ROOT / "originals" / f"screen2_{film}_{n}_01.png"
            scene(src, out / f"{film}_{n}.webp")
            print(f"{film}_{n} <- {src.name}")


if __name__ == "__main__":
    main()
