"""ろくろの場面（立体。remake/previews/rokuro/gl.mjs）に重ねる、自分の目から見た手と道具の絵。OpenAI 画像API。
2026-12-03 オーナー「APIを使っていいのでリアルで本格的にろくろをやってるような体験ができるようなUIや見た目に仕上げたい」。

- 見本: ref_scene.png（立体にした場面の画面写し。手は描いていない）。画風・光（左上の窓）・カメラ（座った自分の目）だけを合わせる
- どの絵も、前腕が絵の下の辺から真っすぐ入る（ゲームでは、前腕が画面の外の肩へ向くように回して置き、下を伸ばす）
- 左手の絵は、ゲームで左右反転して右手にも使う（芯出し・穴あけ・糸切り）
キーはコードに書かない（環境変数 OPENAI_API_KEY）。使い方: python3 generate.py [<job> ...] → originals/<job>.png
"""
import base64, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "originals"
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
REF = HERE / "ref_scene.png"

STYLE = ("Image 1 is a screenshot of this game's pottery-wheel scene. Use it ONLY as the reference for the rendering style "
  "(semi-realistic, softly painted 3D look), the lighting (warm window light from the upper left, a soft cool fill from the right) "
  "and the camera (the potter's own eyes, looking down at about 30 degrees). Do NOT draw the pot, the clay, the wheel, the table "
  "or the background. ")
HAND = ("Draw a realistic adult's hand and forearm as seen from the potter's own eyes (first-person view, the arm reaching away "
  "from the viewer): natural anatomy and proportions, exactly four fingers and one thumb, light warm natural skin, short clean nails, "
  "no rings, no watch. The hand is wet and partly coated with a thin glossy film of reddish-brown clay slip (the color of the clay in "
  "image 1), thickest on the fingertips and the edge of the palm, with soft wet highlights. Bare forearm (the sleeve is rolled up far "
  "above and is not visible). The forearm enters from the BOTTOM edge of the image, is cut cleanly by the bottom edge across its full "
  "width, and runs straight up; the bottom edge crosses the forearm at the horizontal center of the image. The hand is in the upper "
  "half of the image. Transparent alpha background: only the hand and forearm (and the tool, if one is named); no cast shadow, no "
  "floor, no clay, no pot. No text, no letters, no watermark. ")

JOBS = {
  # 芯出し: 土の左の脇を包む左手（右手は反転）。手のひら側が右を向く
  "cup": STYLE + HAND + "Pose: the LEFT hand presses against the left side of a large round lump of clay that sits just to the RIGHT "
    "of the hand (the clay is not drawn). We see the back of the hand from above and behind. The palm faces RIGHT; the four fingers "
    "are held together, point forward (toward the top of the image) and curve gently to the right as if wrapping around a ball; the "
    "thumb lies along the top, pointing forward-right. The palm side forms a smooth concave curve on the right side of the hand; its "
    "rightmost point is at about 70% of the image width and 28% of the height.",
  # 穴あけ: 親指で土の真ん中を沈める左手（右手は反転。親指の先が真ん中で並ぶ）
  "thumb": STYLE + HAND + "Pose: the LEFT hand wraps around the near-left part of a round lump of clay that sits up and to the RIGHT "
    "of the hand (the clay is not drawn): the four fingers are curled and point to the right, the THUMB is stretched forward and to the "
    "right and its tip bends DOWN as if pressing into the top center of the clay. The thumb tip is the top-right-most point of the hand, "
    "at about 72% of the image width and 14% of the height.",
  # 挽き上げ（内）: 器の中に指を入れる左手。手の甲と指の付け根が縁の上に見え、指先は器の中（見えない）
  "inside": STYLE + HAND + "Pose: the LEFT hand reaches over the rim of a tall pot into its inside (the pot is not drawn): the wrist "
    "is bent forward and the fingers point steeply DOWN and away from the viewer, so we see the back of the hand and the knuckles from "
    "above; the fingers are strongly foreshortened and curl down so that the fingertips are not visible. The knuckles of the middle and "
    "ring fingers are the top of the hand, at about 55% of the image width and 16% of the height.",
  # 挽き上げ（外）: 器の外の壁を下から押し上げる右手。人差し指の第二関節の横が左を向いて壁に当たる
  "outside": STYLE + HAND + "Pose: the RIGHT hand presses against the outside wall of a pot that stands just to the LEFT of the hand "
    "(the pot is not drawn): the index finger is bent so that the side of its middle knuckle faces LEFT and is the leftmost point of "
    "the hand, at about 26% of the image width and 26% of the height; the other three fingers are curled under it; the thumb reaches "
    "up and to the left. We see the back of the hand from above and behind.",
  # 形: 木のコテを器の外の壁に当てる右手
  "rib": STYLE + HAND + "The hand holds a tool: a potter's wooden rib (kote), a flat thin smooth light-brown hardwood plate about the "
    "size of a palm, shaped like a rounded rectangle with one long straight working edge, wet with a little slip. Pose: the RIGHT hand "
    "holds the rib standing vertically, its straight working edge on the LEFT pressed against the outside wall of a pot that stands just "
    "to the left (the pot is not drawn); the fingers hold the rib from behind and the thumb on its near face. The rib's straight left "
    "edge is the leftmost part of the drawing, at about 20% of the image width, spanning from 8% to 38% of the height.",
  # 糸切り: 切り糸の木の持ち手をつまむ左手（右手は反転。糸はゲームで描く）
  "wire": STYLE + HAND + "The hand holds a tool: a small smooth wooden cylindrical toggle (the handle of a potter's cutting wire), "
    "about as long as a finger. Pose: the LEFT hand pinches the toggle between the thumb and the index finger, the toggle held "
    "horizontally, pointing RIGHT; its right end, with a small dark metal eyelet, is the rightmost point of the drawing, at about 74% "
    "of the image width and 24% of the height. Do NOT draw any wire or thread.",
  # 水: 海綿（スポンジ）を絞って土に水を足す右手
  "sponge": STYLE + HAND + "The hand holds a tool: a soft natural sea sponge (pale yellow-beige, porous, soaked with water). Pose: "
    "the RIGHT hand, palm down, squeezes the sponge in its fingers so that water is about to drip from the sponge's lowest point; the "
    "lowest point of the sponge is at about 40% of the image width and 34% of the height. Do NOT draw falling water.",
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


def run(name, suffix=""):
  prompt = JOBS[name]
  auth = {"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"}
  fields = {"model": MODEL, "prompt": prompt, "size": "1024x1536", "quality": "high", "n": "1", "background": "transparent"}
  body, ctype = multipart(fields, [("image[]", REF)])
  req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers={**auth, "Content-Type": ctype})
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    raise SystemExit(f"{name}: HTTP {e.code} {e.read()[:400]!r}")
  OUT.mkdir(exist_ok=True)
  (OUT / f"{name}{suffix}.png").write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return name + suffix


if __name__ == "__main__":
  # 使い方: python3 generate.py [<job>[:<suffix>] ...]（suffix は作り直しの控え。例 cup:-v2）
  jobs = [a.split(":", 1) + [""] for a in sys.argv[1:]] or [[n, ""] for n in JOBS]
  with cf.ThreadPoolExecutor(4) as pool:
    for done in pool.map(lambda j: run(j[0], j[1]), jobs):
      print("ok", done, flush=True)
