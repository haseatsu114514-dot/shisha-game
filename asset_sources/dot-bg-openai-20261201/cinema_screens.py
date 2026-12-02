#!/usr/bin/env python3
"""#4484 路地裏シネマ（BGU11）: 正面の客席の絵からスクリーンを切り抜き、映画の場面をスクリーンの大きさに整える。

- 客席: full/redraw4_cinema_01.png（座席からの一人称・左右に均等な席）のスクリーンの内側（CINEMA_SCREEN）を、何も映っていない暗いスクリーンの色で塗る
  → remake/img/backgrounds/dot/bg_rojiura_cinema{,_space,_monster,_detective}.webp（4つとも同じ絵。作品は名前で決まる）
- 紙芝居の場面: originals/film_<場面ID>_01.png を、スクリーンの縦横比で中央から切り、2pxのマス・64色に整える
  → remake/img/cinema/screens/<場面ID>.webp（456×234・25枚）
ゲームは remake/js/core/scene-art.js の CINEMA_SCREEN の四角へ場面を重ねて、切り替えながら流す。
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
GAME = ROOT.parent.parent / "remake" / "img"
SCREEN = (412, 112, 456, 234)  # x, y, w, h（scene-art.js の CINEMA_SCREEN と同じ。座席からの一人称の客席・2026-12-02）
CELL = 2
UNLIT = (22, 26, 38)  # 映していないスクリーンの色
# 紙芝居の場面（scene-art.js の CINEMA_FILMS と同じID）。原画は originals/film_<ID>_01.png（2026-12-02・BGU18）
SCENES = ["shark_boat", "shark_fly", "shark_watch", "shark_small", "shark_shadow", "shark_lighthouse",
          "space_land", "space_explore", "space_storm", "space_radio", "space_takeoff",
          "monster_appear", "monster_tower", "monster_sea", "monster_bird", "monster_footprints", "monster_paperboat", "monster_lastprint",
          "det_shadow", "det_key", "det_interrogation", "det_door", "det_cat", "det_hat", "det_cat_desk"]
# 台本と食い違った1回目を描き直した場面（隊長は一人／翌朝に怪獣は写らない）
REDRAWN = {"space_radio": "film_space_radio_r2_01.png", "monster_paperboat": "film_monster_paperboat_r2_01.png",
           "monster_lastprint": "film_monster_lastprint_r2_01.png"}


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
    for old in out.glob("*.webp"):
        if old.stem not in SCENES:
            old.unlink()  # 以前の仮の場面（shark_1 など）は使わない
    for scene_id in SCENES:
        src = ROOT / "originals" / REDRAWN.get(scene_id, f"film_{scene_id}_01.png")
        scene(src, out / f"{scene_id}.webp")
        print(f"{scene_id} <- {src.name}")


if __name__ == "__main__":
    main()
