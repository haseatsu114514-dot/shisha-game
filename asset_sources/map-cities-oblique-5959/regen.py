#!/usr/bin/env python3
"""#5959 柚ヶ谷・東京・ドバイの縦画面の地図を、橙須（../map-osu-oblique-5959/）と同じ斜め見下ろし・まっすぐな格子の街で描き直す。

python3 <街>.py                                下絵 <街>_blockout.png と看板の足の位置 <街>_pins.json を作る
python3 regen.py day <街> [--n 2]              下絵から昼を描く → originals/<街>_day_NN.png
python3 regen.py fix <街> <昼> --note "..."    採用候補の一部だけを直す → originals/<街>_day_NN.png
python3 regen.py sky <街> <昼>                 採用した昼を同じ構図のまま夜（ドバイは夕方）にする → originals/<街>_night_NN.png
python3 regen.py export <街> <昼> <夜>         原画をゲーム用の画像へ書き出す

街ごとの指示と手本は cities.json。画像の呼び出しは橙須の regen.py と同じものを使う。キーは環境変数 OPENAI_API_KEY。
"""
from __future__ import annotations
import argparse, importlib.util, json
from pathlib import Path
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
OSU = REPO / "asset_sources/map-osu-oblique-5959"
spec = importlib.util.spec_from_file_location("regen5959", OSU / "regen.py")
osu = importlib.util.module_from_spec(spec); spec.loader.exec_module(osu)
osu.ROOT = ROOT

DAY = (
    "Image 1 is an exact 3D block model of a city, seen in isometric projection. Paint it as the finished daytime city map of a Japanese visual novel game. "
    "{city}\nImage 2 is the finished map of another town of the same game: copy its camera angle, density, line work and painted finish, but never its layout "
    "or its buildings.\n\n"
    "GEOMETRY, the most important rule: follow Image 1 exactly. It is one regular street grid. Every street is perfectly straight and runs in one of "
    "only two directions, down-right or up-right, all parallel. No street bends or curves. Every building stands square on its plot, its walls parallel to "
    "the two street directions, showing one left wall, one right wall and its roof, exactly like its neighbours. No building is rotated, tilted or turned "
    "toward the viewer, and there is no perspective: buildings at the top and bottom of the picture have the same scale and angle.\n\n"
    "SPECIAL PLACES (percent from the left / from the top). They are ordinary buildings of this town: same grid, same level of detail as the buildings "
    "beside them, not showpieces. Entrances, windows and awnings lie flat on the street walls, seen at the same slant as every other wall:\n{places}\n\n"
    "LANDMARKS, placed as in Image 1:\n{landmarks}\n\n"
    "Keep the different building sizes and heights of Image 1; varied walls and roof clutter. {life} Fresh, bright, sunny daytime colours. {greenery}\n\n"
    "No icons, map pins, labels, readable text, letters, numbers or logos anywhere (all signs, banners, screens and boards stay plain). "
    "No shisha, hookah or water-pipe equipment. No UI, no frame, no border.")


def main():
    p = argparse.ArgumentParser(); p.add_argument("cmd"); p.add_argument("city"); p.add_argument("names", nargs="*")
    p.add_argument("--n", type=int, default=1); p.add_argument("--note", default="")
    p.add_argument("--model", default="gpt-image-2.6-sunburst"); p.add_argument("--quality", default="high"); p.add_argument("--size", default="2048x2048")
    args = p.parse_args(); city = json.loads((ROOT / "cities.json").read_text())[args.city]
    if args.cmd == "day":
        pins = json.loads((ROOT / f"{args.city}_pins.json").read_text())
        places = "\n".join(f"- {pins[k][0]:.0f}% / {pins[k][1]:.0f}%: {text}" for k, text in city["places"].items())
        prompt = DAY.format(places=places, city=city["city"], landmarks="\n".join(f"- {t}" for t in city["landmarks"]), life=city["life"], greenery=city.get("greenery", osu.base.GREENERY))
        files = [("blockout.png", osu.png(Image.open(ROOT / f"{args.city}_blockout.png"))), ("osu_day_05.png", osu.png(Image.open(OSU / "originals/day_05.png")))]
        files += [(Path(n).name, osu.png(Image.open(REPO / n))) for n in city["exteriors"]]
        osu.run([(files, prompt, f"{args.city}_day")] * args.n, args)
    elif args.cmd == "fix":
        osu.run([([(n, osu.png(osu.load(n))) for n in args.names], osu.FIX.format(note=args.note), f"{args.city}_day")] * args.n, args)
    elif args.cmd == "sky":
        light = Image.open(REPO / city["light_from"]) if "light_from" in city else Image.open(OSU / "originals/night_01.png")
        osu.run([([(args.names[0], osu.png(osu.load(args.names[0]))), ("light.png", osu.png(light))], osu.KEEP.format(light=city["night"]), f"{args.city}_night")] * args.n, args)
    elif args.cmd == "export":
        for name, outs, (color, light) in zip(args.names, city["out"], (city.get("grade", osu.GRADE["day"]), (1, 1))):
            im = ImageEnhance.Brightness(ImageEnhance.Color(osu.load(name)).enhance(color)).enhance(light)
            for out in outs:
                dest = REPO / out
                if dest.suffix == ".png": im.save(dest, optimize=True); print(out, dest.stat().st_size); continue
                for q in range(88, 40, -4):
                    im.save(dest, "WEBP", quality=q, method=6)
                    if dest.stat().st_size <= 1_150_000: break
                print(out, q, dest.stat().st_size)


if __name__ == "__main__":
    main()
