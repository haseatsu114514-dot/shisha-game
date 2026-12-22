#!/usr/bin/env python3
"""#5959 橙須の縦画面の地図を、まっすぐな格子の街の斜め見下ろしで描き直す。押す店は地図の内側へ集め、端には名所と家並みだけを置く。

python3 blockout.py <a|b|c>                立体の下絵（blockout_*.png）・名所の拡大図（landmarks_*.png）・看板の足の位置（pins_*.json）を作る
python3 regen.py day --plan <a|b|c> [--n 2]  下絵から昼（晴れ）を描く → originals/<案>_day_NN.png
python3 regen.py fix <昼> [手本] --note "..."  採用候補の一部だけを直す（手本は Image 2 として渡す） → originals/day_NN.png
python3 regen.py sky <昼> <空>             採用した昼を同じ構図のまま別の空にする。空は SKIES の名前 → originals/<空>_NN.png
python3 regen.py export <空>=<原画> ...    原画をゲーム用の webp（remake/img/backgrounds/）へ書き出す

店の外観は前の地図（asset_sources/map-osu-regen-4772/regen.py の SHOP_LOOKS）と同じ決まりを使う。
角度と描き込みの手本はオーナーが 2026-12-22 に示した絵（originals/owner_reference.png）。
キーは環境変数 OPENAI_API_KEY。
"""
from __future__ import annotations
import argparse, base64, hashlib, importlib.util, io, json, os, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
API = "https://api.openai.com/v1/images/edits"
GAME = REPO / "remake/img/backgrounds"
spec = importlib.util.spec_from_file_location("regen4772", REPO / "asset_sources/map-osu-regen-4772/regen.py")
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
LOOKS = base.SHOP_LOOKS

# 店の位置は blockout.py が書き出した pins.json（下絵の屋根の中央）。色は下絵の箱の色の呼び名。
BOXES = {
    "minto": "mint-green", "choizap": "off-white", "cafe": "terracotta", "shishark": "blue", "axe_bar": "brick-red", "tonari": "ochre",
    "shop": "black", "naru": "warm grey", "rest": "tall beige", "adam": "green", "ch5_to_tokyo": "blue-grey", "c_station": "pale aqua",
}
# 外観の絵がゲームにある物は、その絵を手本に渡して同じ見た目にする（オーナー 2026-12-22「外観出してるようなのは見た目合わせたい」）
EXTERIORS = ("bg_kannon_day", "bg_shishark", "bg_kemurikusa_outside_night", "bg_street_day")
SIGHTS = ("osu-cat", "sakae-oasis", "sakae-wheel")
EXTRA = {
    "rest": "the player's home: an ordinary beige apartment building with balconies",
    "shishark": "SHISHARK, exactly the shop of Image 4: a small old two-storey building whose ground-floor front is painted bright blue with white wave patterns, "
                "a round porthole window, a big grey shark figure with blue waves over the front, and a flat rooftop; old wooden izakaya houses beside it",
    "naru": "KEMURIYA, exactly the shop of Image 5: a grey concrete building with a long dark-green awning over a wide dark-wood-framed window and a wooden door, "
            "warm light inside, a closed grey rolling shutter right next to it",
}
DAY = (
    "Image 1 is an exact 3D block model of a Japanese city, seen in isometric projection. Paint it as the finished daytime city map of a Japanese visual "
    "novel game. The city is a fictional town that joins two districts of Nagoya: SAKAE in the upper right (a modern downtown with a green park boulevard, "
    "department stores and glass office buildings) and OSU in the lower left (an old temple town with covered shopping arcades and low tiled-roof shops). "
    "Image 2 shows the wanted camera angle, density and painted finish; copy its look, but never its layout.\n\n"
    "GEOMETRY, the most important rule: follow Image 1 exactly. It is one regular street grid. Every street is perfectly straight and runs in one of "
    "only two directions, down-right or up-right, all parallel. No street bends or curves. Every building stands square on its plot, its walls parallel to "
    "the two street directions, showing one left wall, one right wall and its roof, exactly like its neighbours. No building is rotated, tilted or turned "
    "toward the viewer, and there is no perspective: buildings at the top and bottom of the picture have the same scale and angle.\n\n"
    "SHOPS (the coloured boxes with yellow windows in Image 1; percent from the left / from the top). They are ordinary buildings of this town: same "
    "grid, same size, same level of detail as the buildings beside them, not showpieces. Each stands on a street corner, and its entrance, windows "
    "and awning lie flat on its two street walls, seen at the same slant as every other wall:\n{places}\n\n"
    "SAKAE landmarks. These three are famous real structures and the showpieces of the picture. Their exact shape, tilt and place are given by Image 1 and, "
    "enlarged, by Image 10; trace those lines precisely and add fine crisp detail. They must look engineered: straight members straight, ellipses true, "
    "nothing bent, melted, leaning or lopsided.\n"
    "- the TV tower at {tower}: a slender silver-white steel lattice tower, perfectly vertical and symmetrical about its axis, on four splayed legs with an open "
    "arch between each pair, a low two-storey glazed block held between the legs, evenly spaced X-bracing that gets finer toward the top, a square glazed "
    "observation deck exactly at half its height with a smaller open balcony on it, and a thin straight antenna mast (as in Image 8). It stands in the middle of the "
    "park boulevard: one long straight park strip running {belt}, with lawns, a paved promenade, long shallow pools and rows of leafy trees, roads on both sides\n"
    "- the glass canopy at {oasis} (as in Image 8): one flat, level, elongated true ellipse whose long axis is parallel to the park boulevard (running {belt}), "
    "an even white steel rim with a thin handrail walkway all around it, a regular grid of glass panes covered by clear turquoise water, held up on pairs of "
    "slanted white V-shaped columns; below it an open oval plaza set in a green lawn\n"
    "- the ferris wheel at {wheel} (as in Image 9): the white department store with a large blue-and-white wheel on its lower-right wall. The wheel lies in a plane "
    "parallel to that wall, so it appears as exactly the slanted narrow ellipse drawn in Image 1, not as a round circle facing the viewer; evenly spaced thin "
    "straight spokes, a double rim, a hub on the axis and round glass gondolas at equal distances around the whole rim\n"
    "- the wide avenue with a row of street trees that separates Sakae from Osu\n"
    "- around them large department stores and office buildings of light stone and glass, clearly bigger and taller than the houses of Osu\n"
    "OSU landmarks, placed as in Image 1:\n"
    "- the temple, exactly the temple of Image 3: one wide vermilion main hall on a stone base with TWO tiers of sweeping dark grey tiled roofs and a wide stone "
    "stairway; its front with the stairway faces lower-left, its walls parallel to the streets. Below the stairway lies its paved court with two rows of tall "
    "plain white banners, stone lanterns, a few trees and a small roofed vermilion temple gate. No torii\n"
    "- the shopping arcade (light blue in Image 1): two straight streets of the grid covered with an arched glass roof on red steel frames, crossing in the middle, "
    "lined with small shops; at the corner just below the crossing the big beckoning cat of Image 7 sits on a round stone base\n"
    "- around them the old shopping streets of Image 6 seen from above: narrow two-storey wooden and stucco shops with dark tiled gable roofs, burgundy, green and "
    "orange awnings, blank sign boards, utility poles, small old low-rise buildings between them\n"
    "At the left: the elevated railway, one straight double-track viaduct parallel to the up-right streets, with a red-brown commuter train and a pale platform roof; "
    "beside it the two-storey station house with cream walls, dark timber frames and a grey tiled gable roof, and a paved station square. In the top-left corner a "
    "green park with a giant silver planetarium sphere.\n\n"
    "Keep the different building sizes and heights, the tiled gable roofs and the little car parks of Image 1; varied walls and roof clutter. Crosswalks, "
    "a few small cars and tiny pedestrians. Fresh, bright, sunny daytime colours. {greenery}\n\n"
    "No icons, map pins, labels, readable text, letters, numbers or logos anywhere (all signs, banners and boards stay plain). "
    "No shisha, hookah or water-pipe equipment. No UI, no frame, no border.")
FIX = ("Image 1 is the finished daytime city map of a Japanese visual novel game. Repaint it as the same finished illustration with the same "
       "camera, framing, colours and painted style, keeping every street, building and landmark exactly where it is. Change only this:\n{note}\n\n"
       "No icons, map pins, labels, readable text, letters, numbers or logos. No shisha, hookah or water-pipe equipment.")
KEEP = ("Image 1 is the finished daytime city map of a Japanese visual novel game. Repaint Image 1 as the same map under different light: keep every "
        "street, building, shop front, landmark, tree, vehicle and detail exactly where and as it is, with the same camera, framing, line work "
        "and hand-painted style, and change only the light and weather. Image 2 is another map of the same game: take only its light and colours, "
        "never its layout or camera.\n\n{light}\n\nNo text, no labels, no map pins, no falling rain streaks, no clouds or fog covering the town.")
NIGHT = ("deep blue-violet night shading, warm glowing windows, lit shop fronts, street lamps and the warm glow of the shopping arcade and the "
         "station; the special shops stay clearly readable")
SKIES = {  # ゲームのファイル名の続き: (光の説明, 光の手本にする前の地図)
    "night": (f"A clear night: {NIGHT}.", "night"),
    "overcast_day": ("An overcast day: soft flat grey light, almost no cast shadows, slightly muted colours, still a bright daytime.", "overcast_day"),
    "overcast_night": (f"An overcast night, a little greyer and hazier than a clear night: {NIGHT}.", "overcast_night"),
    "rain_day": ("A rainy day: dim cool grey light, wet reflective streets and plazas, damp darker roofs, some warm lights on in the shops, tiny "
                 "pedestrians with umbrellas.", "rain_day"),
    "rain_night": (f"A rainy night: {NIGHT}; wet streets reflect the lamps and shop lights.", "rain_night"),
}


# 書き出す時の色の調整（鮮やかさ, 明るさ）。建物の灰色が多く、ゲームの薄い陰（map-lights.js）を重ねると昼が夕方に見えるため
GRADE = {"day": (1.15, 1.06), "overcast_day": (1.1, 1.03), "rain_day": (1.1, 1.1)}


def png(im: Image.Image) -> bytes:
    buf = io.BytesIO(); im.convert("RGB").save(buf, "PNG"); return buf.getvalue()


def call(files, prompt, args, tag):
    data = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": "1", "output_format": "png"}
    headers = {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"}
    t0 = time.time()
    for attempt in range(3):
        r = requests.post(API, headers=headers, data=data, files=[("image[]", (n, b, "image/png")) for n, b in files], timeout=1200)
        if r.status_code == 200:
            break
        if r.status_code in (429, 500, 502, 503) and attempt < 2:
            time.sleep(20 * (attempt + 1)); continue
        return f"NG {tag}: {r.status_code} {r.text[:400]}"
    raw = base64.b64decode(r.json()["data"][0]["b64_json"])
    n = 1
    while True:  # 同時に仕上がった候補が同じ番号を取り合わないよう、新規作成でだけ書く
        dest = ROOT / "originals" / f"{tag}_{n:02d}.png"
        try:
            with open(dest, "xb") as f: f.write(raw)
            break
        except FileExistsError:
            n += 1
    rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "quality": args.quality, "size": args.size,
           "endpoint": "images/edits", "inputs": [n for n, _ in files], "prompt": prompt, "seconds": round(time.time() - t0, 1)}
    with open(ROOT / "originals/log.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return f"OK {dest.name} {rec['seconds']}s"


def run(jobs, args):
    with ThreadPoolExecutor(len(jobs)) as pool:
        for line in pool.map(lambda job: call(*job[:2], args, job[2]), jobs):
            print(line, flush=True)


def load(name): return Image.open(ROOT / "originals" / name).convert("RGB")
def game(name): return Image.open(GAME / name).convert("RGB")


def main():
    p = argparse.ArgumentParser(); p.add_argument("cmd"); p.add_argument("names", nargs="*")
    p.add_argument("--n", type=int, default=1); p.add_argument("--note", default=""); p.add_argument("--plan", default="a", choices="abc")
    p.add_argument("--model", default="gpt-image-2.6-sunburst"); p.add_argument("--quality", default="high"); p.add_argument("--size", default="2048x2048")
    args = p.parse_args()
    if args.cmd == "day":
        pins = json.loads((ROOT / f"pins_{args.plan}.json").read_text())
        places = "\n".join(f"- the {color} box at {pins[k][0]:.0f}% / {pins[k][1]:.0f}%: {EXTRA.get(k) or LOOKS[k]}" for k, color in BOXES.items())
        spot = {k: f"{pins['_' + k][0]:.0f}% / {pins['_' + k][1]:.0f}%" for k in ("tower", "oasis", "wheel")}
        prompt = DAY.format(places=places, greenery=base.GREENERY, belt="down-right" if args.plan == "a" else "up-right", **spot)
        files = [(f"blockout_{args.plan}.png", png(Image.open(ROOT / f"blockout_{args.plan}.png"))), ("owner_reference.png", png(load("owner_reference.png")))]
        files += [(f"{n}.png", png(Image.open(GAME / f"{n}.webp"))) for n in EXTERIORS]
        files += [(f"{n}.png", png(Image.open(GAME.parent / f"purikura/backgrounds/{n}.webp"))) for n in SIGHTS]
        files += [(f"landmarks_{args.plan}.png", png(Image.open(ROOT / f"landmarks_{args.plan}.png")))]
        run([(files, prompt, f"{args.plan}_day")] * args.n, args)
    elif args.cmd == "fix":
        run([([(n, png(load(n))) for n in args.names], FIX.format(note=args.note), "day")] * args.n, args)
    elif args.cmd == "sky":
        day, *skies = args.names
        run([([(day, png(load(day))), (f"light_{k}.png", png(game(f"bg_osu_map_tall_station_{SKIES[k][1]}.webp")))],
              KEEP.format(light=SKIES[k][0]), k) for k in skies for _ in range(args.n)], args)
    elif args.cmd == "export":
        for pair in args.names:
            sky, name = pair.split("=")
            out = GAME / f"bg_osu_map_tall_station_{sky}.webp"
            color, light = GRADE.get(sky, (1, 1))
            im = ImageEnhance.Brightness(ImageEnhance.Color(load(name)).enhance(color)).enhance(light)
            for q in range(88, 40, -4):
                im.save(out, "WEBP", quality=q, method=6)
                if out.stat().st_size <= 1_150_000: break
            print(out.name, q, out.stat().st_size)


if __name__ == "__main__":
    main()
