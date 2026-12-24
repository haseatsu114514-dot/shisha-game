"""読み込み漫画3話6コマのココタンだけを差し替える。直前のゲーム画像を1枚目、normal.png を2枚目に渡す。
使い方: python3 comics.py [名前 ...]   （comics/ に原画を書く。既にあれば飛ばす）"""
import subprocess, sys, io
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from generate import HERE, P, edit
ROOT = HERE.parents[2]; OUT = HERE / "comics"; OUT.mkdir(exist_ok=True)

def first_png(p): return p.read_bytes()

def job(k):
    out = OUT / f"{k}.png"
    if out.exists(): return k, "skip"
    first = OUT / "first" / f"{k}.png"  # 1回目の絵があれば、そこだけ直す
    if first.exists(): return k, edit(out, P["comic_fixes"][k], [first_png(first), HERE / "normal.png"], size="1536x1024", background="opaque")
    im = Image.open(ROOT / f"remake/img/loading/{k}.webp").convert("RGB").resize((1536, 1024), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "PNG")
    return k, edit(out, P["comic_base"] + "\n\nTHIS PANEL: " + P["comics"][k], [b.getvalue(), HERE / "normal.png"], size="1536x1024", background="opaque")

if __name__ == "__main__":
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(job, sys.argv[1:] or P["comics"]): print(*r, flush=True)
