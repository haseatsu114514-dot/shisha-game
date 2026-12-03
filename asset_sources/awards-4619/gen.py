#!/usr/bin/env python3
"""#4619 アワード（トロフィー）の絵を OpenAI の画像生成 API で描く。

使い方: python3 gen.py <prompt名>... [--model gpt-image-2.6-sunburst] [--quality high] [--jobs 4]
  prompts/<prompt名>.txt の本文に共通の画風（cup_* は _style_cup.txt、frame_* は _style_frame.txt、ほかは _style_icon.txt）を足して送り、
  originals/<prompt名>_<連番>.png に無加工で保存する。記録は originals/log.jsonl に追記する。
  等級の杯（cup_*）・人ごとのアワードの枠（frame_*）・等級の外枠（tierframe_*）は透明背景で頼む。
"""
from __future__ import annotations
import argparse, base64, hashlib, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent
API = "https://api.openai.com/v1/images/generations"


def prompt_for(name: str) -> tuple[str, bool]:
    cup = name.startswith("cup_")
    frame = name.startswith("frame_")
    tier = name.startswith("tierframe_")
    body = (ROOT / "prompts" / f"{name}.txt").read_text(encoding="utf-8").strip()
    style = (ROOT / "prompts" / ("_style_cup.txt" if cup else "_style_frame.txt" if frame else "_style_tierframe.txt" if tier else "_style_icon.txt")).read_text(encoding="utf-8").strip()
    return f"{body}\n\n{style}", cup or frame or tier


def generate(name: str, args) -> str:
    prompt, transparent = prompt_for(name)
    payload = {"model": args.model, "prompt": prompt, "size": "1024x1024", "quality": args.quality, "n": 1}
    if transparent:
        payload.update(background="transparent", output_format="png")
    headers = {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}", "Content-Type": "application/json"}
    t0 = time.time()
    for attempt in range(3):
        r = requests.post(API, headers=headers, json=payload, timeout=600)
        if r.status_code == 200:
            break
        if r.status_code in (429, 500, 502, 503) and attempt < 2:
            time.sleep(15 * (attempt + 1))
            continue
        return f"NG {name}: {r.status_code} {r.text[:400]}"
    out = ROOT / "originals"
    out.mkdir(exist_ok=True)
    n = len(sorted(out.glob(f"{name}_[0-9][0-9].png"))) + 1
    item = r.json()["data"][0]
    raw = base64.b64decode(item["b64_json"])
    dest = out / f"{name}_{n:02d}.png"
    dest.write_bytes(raw)
    rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "size": "1024x1024",
           "quality": args.quality, "transparent": transparent, "prompt_file": f"prompts/{name}.txt", "prompt": prompt,
           "revised_prompt": item.get("revised_prompt"), "seconds": round(time.time() - t0, 1)}
    with open(out / "log.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return f"OK {dest.name} {rec['seconds']}s"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="+")
    ap.add_argument("--model", default="gpt-image-2.6-sunburst")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--jobs", type=int, default=4)
    args = ap.parse_args()
    with ThreadPoolExecutor(args.jobs) as pool:
        results = list(pool.map(lambda n: generate(n, args), args.names))
    print("\n".join(results))
    return 0 if all(r.startswith("OK") for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
