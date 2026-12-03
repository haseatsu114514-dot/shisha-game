"""自分の目から見た手と道具（originals/*.png。generate.py）を、ゲームの絵柄（アニメ調の塗り）に描き直す。OpenAI 画像API。
2026-12-03 オーナー「腕がなんかリアルすぎる」（RKR17）。

- 1枚目 = 姿勢の見本（originals/<job>.png。写真のような手）。姿勢・位置・大きさ・前腕が下の辺から入る構図はそのまま
- 2枚目 = 絵柄の見本（asset_sources/ui/rokuro-scene-20261202/originals/hand_side.png。メグルの立ち絵の画風で作った 2D の手）
キーはコードに書かない（環境変数 OPENAI_API_KEY）。使い方: python3 restyle.py [<job>[:<suffix>] ...] → anime/<job>.png
"""
import base64, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "originals"
OUT = HERE / "anime"
STYLE_REF = HERE.parent / "rokuro-scene-20261202" / "originals" / "hand_side.png"
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
JOBS = ["cup", "thumb", "outside", "rib", "wire", "sponge"]

PROMPT = ("Image 1 shows the POSE: a first-person view of a potter's hand and forearm (and a tool, if any). Image 2 shows the ART STYLE "
  "of this game. Redraw image 1 in exactly the art style of image 2: a Japanese anime game illustration with clean, thin warm-brown "
  "line art, flat cel shading with only two or three tones, a few soft simple highlights, smooth simplified skin (NO arm hair, NO pores, "
  "NO veins, NO wrinkles, NO photographic texture), slightly simplified but correct fingers (exactly four fingers and one thumb), short "
  "clean nails, the same light warm skin color as image 2. The wet reddish-brown clay slip on the hand is drawn like in image 2: flat "
  "reddish-brown patches with a simple glossy highlight, mostly on the fingertips and the edge of the palm. Any tool (wooden rib, "
  "wooden wire handle, sea sponge) is drawn in the same flat cel-shaded anime style. KEEP image 1's pose, gesture, the position and "
  "size of the hand in the frame, and the forearm entering from the bottom edge and cut cleanly by it, exactly as in image 1. "
  "Transparent alpha background: only the hand, forearm and tool; no shadow, no clay, no pot, no wheel, no background. "
  "No text, no letters, no watermark.")


def multipart(fields, files):
  b = uuid.uuid4().hex
  out = []
  for k, v in fields.items():
    out.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
  for k, path in files:
    out.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{Path(path).name}"\r\nContent-Type: image/png\r\n\r\n'.encode()
      + Path(path).read_bytes() + b"\r\n")
  out.append(f"--{b}--\r\n".encode())
  return b"".join(out), f"multipart/form-data; boundary={b}"


def run(name, suffix=""):
  auth = {"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"}
  fields = {"model": MODEL, "prompt": PROMPT, "size": "1024x1536", "quality": "high", "n": "1", "background": "transparent"}
  body, ctype = multipart(fields, [("image[]", SRC / f"{name}.png"), ("image[]", STYLE_REF)])
  req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers={**auth, "Content-Type": ctype})
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    raise SystemExit(f"{name}: HTTP {e.code} {e.read()[:400]!r}")
  OUT.mkdir(exist_ok=True)
  (OUT / f"{name}{suffix}.png").write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return name + suffix


if __name__ == "__main__":
  jobs = [a.split(":", 1) + [""] for a in sys.argv[1:]] or [[n, ""] for n in JOBS]
  with cf.ThreadPoolExecutor(6) as pool:
    for done in pool.map(lambda j: run(j[0], j[1]), jobs):
      print("ok", done, flush=True)
