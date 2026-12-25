"""挿絵の原画を OpenAI の画像生成で作る。python3 gen.py hero [venn ...]（同時に投げる）。原画は raw/ に残す。"""
import base64, io, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
MODEL = os.environ.get("QA_MODEL", "gpt-image-2.6-sunburst")
P = json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))


def ref(name):
    if name != "hookah":  # 立ち絵。"minto" は通常の顔、"tsumugi_yandere" のように表情も選べる
        who, _, face = name.partition("_")
        im = Image.open(ROOT / f"assets/sprites/character_variants/new/{who}/chr_{who}_{face or 'normal'}.png").convert("RGBA")
        base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im); im = base
    else:  # タイトル背景に写っている、採用済みの一台
        im = Image.open(ROOT / "remake/img/backgrounds/bg_title.webp").resize((1600, 900)).crop((880, 30, 1540, 840))
    buf = io.BytesIO(); im.convert("RGB").save(buf, "PNG")
    return ("image[]", (name + ".png", buf.getvalue(), "image/png"))


def one(key):
    t = time.time(); item = P[key]
    data = {"model": MODEL, "prompt": item["prompt"] + "\n\n" + P["_style"], "size": item.get("size", "1024x1024"), "quality": "high"}
    head = {"Authorization": "Bearer " + os.environ.get("OPENAI_API_KEY", "proxy")}
    if item["refs"]:
        r = requests.post("https://api.openai.com/v1/images/edits", headers=head, data=data, files=[ref(n) for n in item["refs"]], timeout=550)
    else:
        r = requests.post("https://api.openai.com/v1/images/generations", headers=head, json=data, timeout=550)
    if r.status_code != 200:
        return f"{key} {r.status_code} {r.text[:400]}"
    n = len(list((HERE / "raw").glob(key + "_*.png"))) + 1
    out = HERE / "raw" / f"{key}_{n:02d}.png"
    out.write_bytes(base64.b64decode(r.json()["data"][0]["b64_json"]))
    return f"{out.name} {time.time() - t:.0f}s"


with ThreadPoolExecutor(6) as ex:
    for line in ex.map(one, sys.argv[1:]):
        print(line, flush=True)
