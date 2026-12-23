#!/usr/bin/env python3
"""アダムのサンタのティザー画像（#6050）を OpenAI の画像生成 API で作る。home-shisha-night-20261203/gen.py と同じ作り。

使い方: python3 gen.py <prompt名> [--model gpt-image-2] [--size 1024x1536] [--n 1] [--edit 元画像.png]
  prompts/<prompt名>.txt の本文に prompts/_style.txt（共通の画風。--style で替える）を足して送り、
  originals/<prompt名>_<連番>.png に無加工で保存する。記録は originals/log.jsonl に追記する。
"""
from __future__ import annotations
import argparse, base64, hashlib, io, json, os, sys, time
from pathlib import Path
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parent
API = "https://api.openai.com/v1/images"


def build_prompt(name: str, style_name: str = "_style") -> str:
    body = (ROOT / "prompts" / f"{name}.txt").read_text(encoding="utf-8").strip()
    style = (ROOT / "prompts" / f"{style_name}.txt").read_text(encoding="utf-8").strip()
    return f"{body}\n\n{style}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--model", default=os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst"))
    ap.add_argument("--size", default="2048x1152")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--n", type=int, default=1)
    ap.add_argument("--edit", action="append", default=[], help="参考画像（元の16:9の背景など）。渡すと images/edits で描き直す")
    ap.add_argument("--tag", default="")
    ap.add_argument("--style", default="_style", help="共通の画風の文（prompts/<名>.txt）。スクリーンの中身は _style_screen")
    args = ap.parse_args()
    key = os.environ["OPENAI_API_KEY"]
    prompt = build_prompt(args.name, args.style)
    headers = {"Authorization": f"Bearer {key}"}
    t0 = time.time()
    if args.edit:
        files = []
        for src in args.edit:
            buf = io.BytesIO()
            im = Image.open(src).convert("RGBA")  # 透過の参考画像（立ち絵・黒い箱）は灰色の地に置いて渡す
            bg = Image.new("RGBA", im.size, (150, 158, 168, 255))
            Image.alpha_composite(bg, im).convert("RGB").save(buf, "PNG")
            files.append(("image[]", (Path(src).with_suffix(".png").name, buf.getvalue(), "image/png")))
        data = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": str(args.n)}
        r = requests.post(f"{API}/edits", headers=headers, data=data, files=files, timeout=600)
    else:
        payload = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": args.n}
        r = requests.post(f"{API}/generations", headers={**headers, "Content-Type": "application/json"}, json=payload, timeout=600)
    if r.status_code != 200:
        print(r.status_code, r.text[:2000], file=sys.stderr)
        return 1
    out_dir = ROOT / "originals"
    out_dir.mkdir(exist_ok=True)
    stem = f"{args.name}{('_' + args.tag) if args.tag else ''}"
    existing = sorted(out_dir.glob(f"{stem}_[0-9][0-9].png"))
    start = len(existing) + 1
    saved = []
    for i, item in enumerate(r.json()["data"]):
        raw = base64.b64decode(item["b64_json"])
        dest = out_dir / f"{stem}_{start + i:02d}.png"
        dest.write_bytes(raw)
        saved.append(dest)
        rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "size": args.size,
               "quality": args.quality, "prompt_file": f"prompts/{args.name}.txt", "style_file": f"prompts/{args.style}.txt", "edit_from": [os.path.relpath(Path(p).resolve(), ROOT.parent.parent) for p in args.edit],
               "prompt": prompt, "revised_prompt": item.get("revised_prompt"), "seconds": round(time.time() - t0, 1)}
        with open(out_dir / "log.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print("\n".join(str(p) for p in saved))
    return 0


if __name__ == "__main__":
    sys.exit(main())
