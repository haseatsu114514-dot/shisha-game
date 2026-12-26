#!/usr/bin/env python3
"""#4484 縦画面用ドット背景の試作: OpenAI の画像生成 API で原画を作る（新規描き起こし。既存絵は渡さない）。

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


def next_number(out_dir: Path, stem: str) -> int:
    # 整理した候補も生成記録に残る。同じ名前で別の絵を保存しない。
    names = {p.name for p in out_dir.glob("*.png")}
    log = out_dir / "log.jsonl"
    if log.exists():
        with log.open(encoding="utf-8") as records:
            names.update(json.loads(line)["file"] for line in records if line.strip())
    numbers = (Path(name).stem.rpartition("_") for name in names)
    return 1 + max((int(n) for prefix, _, n in numbers if prefix == stem and n.isdecimal()), default=0)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--model", default="gpt-image-2")
    ap.add_argument("--size", default="1024x1536")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--n", type=int, default=1)
    ap.add_argument("--edit", action="append", default=[], help="参考画像（元の16:9の背景など）。渡すと images/edits で描き直す")
    ap.add_argument("--tag", default="")
    ap.add_argument("--style", default="_style", help="共通の画風の文（prompts/<名>.txt）。スクリーンの中身は _style_screen")
    args = ap.parse_args()
    key = os.environ["OPENAI_API_KEY"]
    prompt = build_prompt(args.name, args.style)
    out_dir = ROOT / "originals"
    out_dir.mkdir(exist_ok=True)
    stem = f"{args.name}{('_' + args.tag) if args.tag else ''}"
    number = next_number(out_dir, stem)
    headers = {"Authorization": f"Bearer {key}"}
    t0 = time.time()
    if args.edit:
        files = []
        for src in args.edit:
            buf = io.BytesIO()
            Image.open(src).convert("RGB").save(buf, "PNG")  # webp の参考画像も PNG にして渡す
            files.append(("image[]", (Path(src).with_suffix(".png").name, buf.getvalue(), "image/png")))
        data = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": str(args.n)}
        r = requests.post(f"{API}/edits", headers=headers, data=data, files=files, timeout=600)
    else:
        payload = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": args.n}
        r = requests.post(f"{API}/generations", headers={**headers, "Content-Type": "application/json"}, json=payload, timeout=600)
    if r.status_code != 200:
        print(r.status_code, r.text[:2000], file=sys.stderr)
        return 1
    saved = []
    for item in r.json()["data"]:
        raw = base64.b64decode(item["b64_json"])
        while True:
            dest = out_dir / f"{stem}_{number:02d}.png"
            number += 1
            try:
                with dest.open("xb") as image:
                    image.write(raw)
                break
            except FileExistsError:
                continue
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
