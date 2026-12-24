"""ココタン（トングうさぎ・B2案）の表情・登場カット・図柄を、採用した normal.png だけを見本にして描く。
使い方: python3 generate.py [名前 ...]   （既にある絵は飛ばす。鍵は環境変数 OPENAI_API_KEY）"""
import base64, io, json, os, sys, time, urllib.error, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
P = json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))
OLD = HERE.parent / "cocotan-tsuppari"  # 焼け色とドットの大きさだけを見る旧版

def png(p, side=1024):
    im = Image.open(p).convert("RGBA"); im.thumbnail((side, side))
    bg = Image.new("RGB", im.size, "white"); bg.paste(im, mask=im.getchannel("A"))
    b = io.BytesIO(); bg.save(b, "PNG"); return b.getvalue()

def edit(out, prompt, refs, size="1024x1024", background="transparent", quality="medium"):
    bd = uuid.uuid4().hex; body = bytearray()
    for n, v in dict(model=MODEL, prompt=prompt, size=size, quality=quality, background=background, n="1").items():
        body += f'--{bd}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode()
    for i, p in enumerate(refs, 1):
        body += f'--{bd}\r\nContent-Disposition: form-data; name="image[]"; filename="ref{i}.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + (p if isinstance(p, bytes) else png(p)) + b"\r\n"
    body += f"--{bd}--\r\n".encode(); err = ""
    for t in range(3):
        try:
            rq = urllib.request.Request("https://api.openai.com/v1/images/edits", data=bytes(body), headers={
                "Authorization": "Bearer " + os.environ["OPENAI_API_KEY"], "Content-Type": f"multipart/form-data; boundary={bd}"})
            t0 = time.time(); r = json.loads(urllib.request.urlopen(rq, timeout=280).read())
            Path(out).write_bytes(base64.b64decode(r["data"][0]["b64_json"])); return f"ok {time.time()-t0:.0f}s try{t+1}"
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code} {e.read()[:300]!r}"
            if e.code < 500 and e.code != 429: return err
        except Exception as e: err = repr(e)
        time.sleep(5 * (t + 1))
    return err

def job(k):
    out = HERE / f"{k}.png"
    if out.exists(): return k, "skip"
    ref = [HERE / "normal.png"]
    if k in P["sprites"]:
        s = P["sprites"][k]; hot = s.get("heat")
        return k, edit(out, "\n\n".join([P["identity"], s["prompt"]] + ([P["heat"]] if hot else []) + [P["frame"]]), ref + ([OLD / ("blaze.png" if k == "blaze" else "excited.png")] if hot else []))
    if k == "icon": return k, edit(out, P[k], [HERE / "symbol.png"] + ref)
    return k, edit(out, P[k], ref + {"symbol": [OLD / "excited.png"], "dot": [OLD / "dot.png"]}.get(k, []))

if __name__ == "__main__":
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(job, sys.argv[1:] or [*P["sprites"], "intro", "symbol", "dot", "icon"]): print(*r, flush=True)
