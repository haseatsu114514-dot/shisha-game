#!/usr/bin/env python3
"""MENU の画面とアワードの一覧の背景・枠を OpenAI の画像生成 API で描く（2026-12-04 オーナー「メニューの見た目を整えたい　生成していいのでAPIで」）。

使い方: python3 gen.py <prompt名>... [--model gpt-image-2.6-sunburst] [--quality high] [--jobs 3]
  prompts/<prompt名>.txt に共通の画風 prompts/_style.txt を足して送り、originals/<prompt名>_<連番>.png に無加工で保存する。
  *_frame は透明背景の正方形（CSS の border-image で使う）、*_bg は縦長（1024×1536）。記録は originals/log.jsonl。
"""
from __future__ import annotations
import argparse, base64, hashlib, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent
API = "https://api.openai.com/v1/images/generations"


def generate(name: str, args) -> str:
    body = (ROOT / "prompts" / f"{name}.txt").read_text(encoding="utf-8").strip()
    style = (ROOT / "prompts" / "_style.txt").read_text(encoding="utf-8").strip()
    prompt = f"{body}\n\n{style}"
    frame = name.endswith("_frame")
    size = "1024x1024" if frame else "1024x1536"
    payload = {"model": args.model, "prompt": prompt, "size": size, "quality": args.quality, "n": 1}
    if frame:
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
    item = r.json()["data"][0]
    raw = base64.b64decode(item["b64_json"])
    n = len(sorted(out.glob(f"{name}_[0-9][0-9].png"))) + 1
    dest = out / f"{name}_{n:02d}.png"
    while dest.exists():
        n += 1
        dest = out / f"{name}_{n:02d}.png"
    dest.write_bytes(raw)
    rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "size": size,
           "quality": args.quality, "transparent": frame, "prompt_file": f"prompts/{name}.txt", "prompt": prompt,
           "revised_prompt": item.get("revised_prompt"), "seconds": round(time.time() - t0, 1)}
    with open(out / "log.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return f"OK {dest.name} {rec['seconds']}s"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="+")
    ap.add_argument("--model", default="gpt-image-2.6-sunburst")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--jobs", type=int, default=3)
    args = ap.parse_args()
    with ThreadPoolExecutor(args.jobs) as pool:
        results = list(pool.map(lambda n: generate(n, args), args.names))
    print("\n".join(results))
    return 0 if all(r.startswith("OK") for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
