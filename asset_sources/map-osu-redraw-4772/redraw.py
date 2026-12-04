#!/usr/bin/env python3
"""#4772 橙須の地図（bg_osu_map_day / night）の、ピンが立つ場所の建物を OpenAI の画像生成 API で描き直す。

python3 redraw.py day <場所>...     昼の地図の該当範囲を切り出し、範囲だけを描き直す（originals/<場所>_day_NN.png）
python3 redraw.py night <場所>...   夜の地図の同じ範囲を、採用した昼の絵（PICK_DAY）と同じ建物の夜景に描き直す
python3 redraw.py compose           採用した絵（picks.json）を元の地図へはめ込み、remake/img/backgrounds/ に書き出す

切り出しは描き直す範囲の周りを含む正方形で、1024px に拡大して images/edits へ送る。範囲の外は送り返された絵を使わず、
元の地図のまま残す（範囲の縁だけ数pxぼかしてなじませる）。キーは環境変数 OPENAI_API_KEY。
"""
from __future__ import annotations
import argparse, base64, hashlib, io, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
from PIL import Image, ImageDraw, ImageFilter
from spots import SPOTS

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
BG = REPO / "remake/img/backgrounds"
# 描き直す前の地図（main の 8f595ebc の版）。切り出しも compose のはめ込みも、いつもこれを元にする
BASE = "8f595ebc"


def source(tod: str) -> Image.Image:
    raw = subprocess.run(["git", "-C", str(REPO), "show", f"{BASE}:remake/img/backgrounds/bg_osu_map_{tod}.webp"],
                         check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(raw)).convert("RGB")
API = "https://api.openai.com/v1/images/edits"
SIDE = 1024
PAD = 6  # API に描かせる範囲は、はめ込む範囲より少し広く

STYLE = ("Image 1 is a square crop of a hand-painted isometric city map from a Japanese visual novel game. Edit ONLY the "
         "transparent (masked) area of Image 1 and leave everything else exactly as it is. In the masked area, replace the "
         "building there with: {subject}\n\nMatch Image 1 exactly: the same isometric three-quarter top-down camera, the same "
         "building scale as the neighbouring buildings, sunlight from the upper left, the same soft painted texture, outlines "
         "and colour grading, so the new building blends seamlessly into the map. Keep the streets, sidewalks, crossings and "
         "the neighbouring buildings at the edge of the mask continuous. The street-level shop front sits in the lower part of "
         "the masked area facing the street and makes the kind of place obvious at a glance even when the map is shown small. "
         "{icon}No readable text, letters, numbers or logos anywhere (any sign panel stays plain). No people. No shisha, hookah "
         "or water-pipe equipment. No map pins, labels or icons.")
ICON = ("Image 2 is this place's map icon in the game: take its colours and motif for the building, but do not copy its "
        "lettering. ")
REFS = "Image {n} shows this place in the game's backgrounds: use it only for colours and materials, not for camera or layout. "
NIGHT = ("Image 1 is a square crop of a hand-painted isometric city map at night. Image 2 is the same crop in the daytime, "
         "where the building in the masked area has been redrawn. Edit ONLY the transparent (masked) area of Image 1 and leave "
         "everything else exactly as it is: in the masked area, paint exactly the same building as in Image 2 (same shape, "
         "layout, colours, decorations and details), but at night with the same lighting as the rest of Image 1: deep "
         "blue-violet night shading, glowing warm windows and a lit shop front, warm light spilling onto the sidewalk. Keep "
         "the streets and neighbouring buildings at the edge of the mask continuous. No readable text, no people, no map pins.")


def geometry(name: str, size: tuple[int, int]):
    spot = SPOTS[name]
    W, H = size
    ax, ay = spot["at"][0] * W / 100, spot["at"][1] * H / 100
    l, t, r, b = spot["box"]
    box = (round(ax + l), round(ay + t), round(ax + r), round(ay + b))
    side = min(H, max(box[2] - box[0], box[3] - box[1]) * 2)
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    x0 = int(min(max(cx - side / 2, 0), W - side)); y0 = int(min(max(cy - side / 2, 0), H - side))
    return box, (x0, y0, x0 + side, y0 + side)


def png(im: Image.Image) -> bytes:
    buf = io.BytesIO(); im.save(buf, "PNG"); return buf.getvalue()


def icon_image(icon) -> Image.Image:
    path, frame = icon
    im = Image.open(REPO / path).convert("RGBA")
    if frame:
        x, y, w, h = frame; im = im.crop((x, y, x + w, y + h))
    im.thumbnail((768, 768))
    return im


def inputs(name: str, tod: str):
    src = source(tod)
    box, crop = geometry(name, src.size)
    scale = SIDE / (crop[2] - crop[0])
    image = src.crop(crop).resize((SIDE, SIDE), Image.LANCZOS)
    mask = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 255))
    rect = [(box[0] - crop[0] - PAD) * scale, (box[1] - crop[1] - PAD) * scale,
            (box[2] - crop[0] + PAD) * scale, (box[3] - crop[1] + PAD) * scale]
    ImageDraw.Draw(mask).rectangle(rect, fill=(0, 0, 0, 0))
    return image, mask


def call(files, prompt, args):
    data = {"model": args.model, "prompt": prompt, "size": f"{SIDE}x{SIDE}", "quality": args.quality, "n": "1",
            "output_format": "png", "input_fidelity": "high"}
    headers = {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"}
    for attempt in range(3):
        r = requests.post(API, headers=headers, data=data, files=files, timeout=900)
        if r.status_code == 200:
            return r.json()["data"][0], None
        if r.status_code == 400 and "input_fidelity" in r.text and "input_fidelity" in data:
            data.pop("input_fidelity"); continue
        if r.status_code in (429, 500, 502, 503) and attempt < 2:
            time.sleep(20 * (attempt + 1)); continue
        return None, f"{r.status_code} {r.text[:400]}"
    return None, "retries exhausted"


def generate(name: str, tod: str, args) -> str:
    spot = SPOTS[name]
    image, mask = inputs(name, tod)
    files = [("image[]", ("map.png", png(image), "image/png"))]
    refs = []
    if tod == "day":
        extra = ""
        if spot["icon"]:
            files.append(("image[]", ("icon.png", png(icon_image(spot["icon"])), "image/png")))
            extra = ICON
        for i, ref in enumerate(spot["refs"]):
            im = Image.open(BG / ref).convert("RGB"); im.thumbnail((1024, 1024))
            files.append(("image[]", (ref.replace(".webp", ".png"), png(im), "image/png")))
            refs.append(ref)
        if refs:
            extra += REFS.format(n=len(files) - len(refs) + 1 if len(refs) == 1 else f"{len(files) - len(refs) + 1}-{len(files)}")
        prompt = STYLE.format(subject=spot["subject"], icon=extra)
    else:
        picks = json.loads((ROOT / "picks.json").read_text())
        day = Image.open(ROOT / "originals" / picks[name]["day"]).convert("RGB")
        files.append(("image[]", ("day.png", png(day), "image/png")))
        prompt = NIGHT
    files.append(("mask", ("mask.png", png(mask), "image/png")))
    t0 = time.time()
    item, err = call(files, prompt, args)
    if err:
        return f"NG {name} {tod}: {err}"
    out = ROOT / "originals"; out.mkdir(exist_ok=True)
    n = len(sorted(out.glob(f"{name}_{tod}_[0-9][0-9].png"))) + 1
    raw = base64.b64decode(item["b64_json"])
    dest = out / f"{name}_{tod}_{n:02d}.png"
    dest.write_bytes(raw)
    rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "quality": args.quality,
           "endpoint": "images/edits", "map": f"{BASE}:remake/img/backgrounds/bg_osu_map_{tod}.webp", "icon": spot["icon"] and spot["icon"][0],
           "refs": refs, "prompt": prompt, "seconds": round(time.time() - t0, 1)}
    with open(out / "log.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return f"OK {dest.name} {rec['seconds']}s"


def compose() -> None:
    picks = json.loads((ROOT / "picks.json").read_text())
    for tod in ("day", "night"):
        src = source(tod)
        out = src.copy()
        for name, pick in picks.items():
            if not pick.get(tod):
                continue
            box, crop = geometry(name, src.size)
            side = crop[2] - crop[0]
            art = Image.open(ROOT / "originals" / pick[tod]).convert("RGB").resize((side, side), Image.LANCZOS)
            alpha = Image.new("L", (side, side), 0)
            ImageDraw.Draw(alpha).rectangle([box[0] - crop[0], box[1] - crop[1], box[2] - crop[0], box[3] - crop[1]], fill=255)
            alpha = alpha.filter(ImageFilter.GaussianBlur(4))
            region = out.crop(crop)
            region.paste(art, (0, 0), alpha)
            out.paste(region, crop[:2])
        dest = BG / f"bg_osu_map_{tod}.webp"
        out.save(dest, "WEBP", quality=90, method=6)
        print(dest.relative_to(REPO), out.size)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["day", "night", "compose"])
    ap.add_argument("names", nargs="*")
    ap.add_argument("--model", default="gpt-image-2.6-sunburst")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--jobs", type=int, default=4)
    args = ap.parse_args()
    if args.mode == "compose":
        compose(); return 0
    names = args.names or list(SPOTS)
    with ThreadPoolExecutor(args.jobs) as pool:
        results = list(pool.map(lambda n: generate(n, args.mode, args), names))
    print("\n".join(results))
    return 0 if all(r.startswith("OK") for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
