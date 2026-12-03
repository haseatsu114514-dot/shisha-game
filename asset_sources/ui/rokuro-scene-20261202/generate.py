"""ろくろの場面（canvas）の絵を作る: ろくろ（盤と受け皿）・土の肌・手（横から包む手／親指で沈める手）。OpenAI 画像API。
2026-12-02 オーナー「API使っていいからちゃんとろくろとか手とか見た目を整えて」。

- wheel: 工房の背景（studio_day）を画風の見本に、盤と受け皿だけ。canvas と同じ見下ろし角（楕円の縦横比 0.26 前後）。
- clay: 土の肌（挽き目の入った湿った土）。build.py で横につながる模様にし、回転に合わせて横へ流す。
- hand_side / hand_thumb: 立ち絵（メグル）を肌と線の描き方の見本に、手だけ。build.py で手首を透かす。
キーはコードに書かない（環境変数 OPENAI_API_KEY）。使い方: python3 generate.py [<job> ...] → originals/<job>.png
"""
import base64, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = HERE / "originals"
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
STUDIO = ROOT / "asset_sources/ui/rokuro-20261202/originals/studio_day.png"
PORTRAIT = ROOT / "asset_sources/portraits/meguru-20261202/normal-source.png"

NO = "No text, no letters, no logos, no watermark. "
ALONE = "Transparent alpha background: only the object itself, nothing else, no cast shadow or floor outside it. "
HAND = ("Image 1 is a STYLE reference only (an approved character of this game): match its rendering of skin, its clean anime game-art "
  "line and its soft 2-3 step shading. Do NOT draw that person, clothes or face. Draw ONE adult's hand only, natural proportions with "
  "exactly four fingers and one thumb, warm natural skin, short clean nails, a thin film of wet reddish-brown clay slip on the fingertips "
  "and the side of the palm. The image ends at the wrist (no sleeve, no forearm). " + ALONE + NO)

JOBS = {
  "wheel": ("1536x1024", True, [STUDIO],
    "Image 1 is a STYLE reference only (an approved background of this game: painterly anime visual-novel background art with visible "
    "brushwork). Paint, in the same painterly hand, ONE object: an electric potter's wheel seen from the front and slightly above, the "
    "camera about 15 degrees above the wheel plane, so the round wheel head looks like a flat ellipse about four times wider than tall. "
    "Show only the round wheel head (a flat disc with a light grey-beige plaster bat on top, faint concentric rings and a thin film of wet "
    "clay slip) and, around and below it, a round dark charcoal-grey splash pan with a raised rim, a little reddish clay slip splashed "
    "inside the pan. Nothing on the wheel head: no clay, no pot, no hands, no tools. The wheel head ellipse is centered horizontally at "
    "45% of the height and spans 62% of the image width; the splash pan rim spans 88% of the width. The image ends at the bottom of the "
    "pan (no legs, no floor). Soft warm light from the upper left. " + ALONE + NO),
  "clay": ("1024x1024", False, [],
    "A seamless tileable square texture filling the whole canvas, painterly game-art texture: the surface of a freshly thrown wet "
    "terracotta clay pot unrolled flat and seen straight on. Smooth wet clay with fine throwing ridges (finger lines) running exactly "
    "horizontally across the full width at slightly irregular spacing, faint streaks of slip, warm orange-brown terracotta (mid tone "
    "#b8714a). Completely EVEN flat lighting: no shading, no highlight, no vignette, no shadow, no objects. Opaque image. " + NO),
  "hand_side": ("1024x1024", True, [PORTRAIT],
    HAND + "Pose: a LEFT hand seen from the viewer's side, held upright with the palm facing the RIGHT edge of the image, the four "
    "fingers together and gently curved as if cupping the left side of a round lump of clay, the thumb lying along the top of the index "
    "finger and also pointing right. The fingertips are at the right, at about 50% of the height, reaching 92% of the width. The wrist "
    "leaves toward the lower-left corner. The hand fills about 80% of the canvas."),
  "hand_thumb": ("1024x1536", True, [PORTRAIT],
    HAND + "Pose: a RIGHT hand seen from the front, held above an object with the THUMB pointing straight DOWN and pressing with its "
    "tip; the other four fingers loosely curled and wrapped beside the thumb; the wrist goes straight up to the top of the image. The "
    "thumb tip is the lowest point of the hand, at the horizontal center, at about 94% of the height. The hand fills about 85% of the height."),
}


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


def run(name):
  size, transparent, refs, prompt = JOBS[name]
  auth = {"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"}
  fields = {"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": "1"}
  if transparent:
    fields["background"] = "transparent"
  if refs:
    body, ctype = multipart(fields, [("image[]", r) for r in refs])
    req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers={**auth, "Content-Type": ctype})
  else:
    req = urllib.request.Request("https://api.openai.com/v1/images/generations",
      data=json.dumps({**fields, "n": 1}).encode(), headers={**auth, "Content-Type": "application/json"})
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    raise SystemExit(f"{name}: HTTP {e.code} {e.read()[:400]!r}")
  OUT.mkdir(exist_ok=True)
  (OUT / f"{name}.png").write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return name


if __name__ == "__main__":
  names = sys.argv[1:] or list(JOBS)
  with cf.ThreadPoolExecutor(4) as pool:
    for done in pool.map(run, names):
      print("ok", done, flush=True)
