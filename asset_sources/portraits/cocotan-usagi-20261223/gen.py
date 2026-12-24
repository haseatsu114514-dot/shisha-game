"""トングうさぎを可愛くした検討案の生成。
使い方: USAGI_REFS=元のうさぎ:パッキー:トングの写真 python3 gen.py [案ID ...]（既にある絵は飛ばす）"""
import base64, io, json, os, sys, time, urllib.error, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
cfg = json.loads((HERE / "prompts.json").read_text(encoding="utf-8"))
REFS = [Path(p) for p in os.environ["USAGI_REFS"].split(":")]  # 元のうさぎ : パッキー : トングの写真

def ref_bytes(p):
    im = Image.open(p).convert("RGBA"); im.thumbnail((1024, 1024))
    bg = Image.new("RGB", im.size, "white"); bg.paste(im, mask=im.getchannel("A"))
    b = io.BytesIO(); bg.save(b, "PNG"); return b.getvalue()

def run(k):
    out = HERE / f"{k}.png"
    if out.exists(): return k, "skip"
    first = HERE / "first" / f"{k}.png"  # 初回の絵があれば、それを1点だけ直す
    refs = [first] if first.exists() else REFS
    r2 = cfg["round2"].get(k)  # 2回目: 元の案＋トングの写真2枚（USAGI_REFS2）
    if r2: refs = [HERE / r2["from"]] + [Path(p) for p in os.environ["USAGI_REFS2"].split(":")]
    prompt = "" if k not in cfg["designs"] else cfg["fixes"][k] if first.exists() else cfg["base"] + "\n\nTHIS VARIATION: " + cfg["designs"][k]["prompt"]
    if r2: prompt = cfg["base2"] + "\n\nTHIS VARIATION: " + r2["prompt"]
    bd = uuid.uuid4().hex; body = bytearray()
    for n, v in dict(model=MODEL, prompt=prompt, size="1024x1024", quality="medium", background="transparent", n="1").items():
        body += f'--{bd}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode()
    for i, p in enumerate(refs, 1):
        body += f'--{bd}\r\nContent-Disposition: form-data; name="image[]"; filename="ref{i}.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + ref_bytes(p) + b"\r\n"
    body += f"--{bd}--\r\n".encode()
    for t in range(3):
        try:
            rq = urllib.request.Request("https://api.openai.com/v1/images/edits", data=bytes(body), headers={
                "Authorization": "Bearer " + os.environ["OPENAI_API_KEY"], "Content-Type": f"multipart/form-data; boundary={bd}"})
            t0 = time.time(); r = json.loads(urllib.request.urlopen(rq, timeout=240).read())
            out.write_bytes(base64.b64decode(r["data"][0]["b64_json"])); return k, f"ok {time.time()-t0:.0f}s try{t+1}"
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code} {e.read()[:300]!r}"
            if e.code < 500 and e.code != 429: return k, err
        except Exception as e: err = repr(e)
        time.sleep(5 * (t + 1))
    return k, err

with ThreadPoolExecutor(6) as ex:
    for r in ex.map(run, sys.argv[1:] or cfg["designs"]): print(*r, flush=True)
