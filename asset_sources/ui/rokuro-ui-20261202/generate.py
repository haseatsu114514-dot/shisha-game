"""ろくろ（陶芸のミニゲーム・remake/previews/rokuro/）の画面部品を作る（OpenAI 画像API・images/generations）。
2026-12-02 オーナー「UIとか画面とか今仮のやつなのでクロードからAPIを叩いて市販ゲームやソシャゲみたいな見た目になるようにお願い」。

部品は文字を描かせない（文字はゲームの書体で重ねる）。透過の部品は background=transparent。
キーはコードに書かない（環境変数 OPENAI_API_KEY。クラウド環境ではプロキシが付ける）。
使い方: python3 generate.py [<job> ...]  → originals/<job>.png（省略で全部）
"""
import base64, json, os, sys, urllib.request, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "originals"
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")

STYLE = ("Mobile game UI asset, polished commercial Japanese social-game quality, for a pottery mini-game set in a small Tokyo pottery "
  "studio called Kumogama ('cloud kiln'). Material language: deep indigo lacquer and indigo-dyed glaze (#1d2b52 to #3d5a9e), thin gold-leaf "
  "trim (#d9b45a), vermilion glaze accents (#cf6a3a), warm terracotta clay, and small stylized Japanese cloud-scroll ornaments. Crisp clean "
  "edges, hand-crafted ceramic and lacquer texture with a subtle bevel; rich but not plastic, no airbrushed shine. Absolutely NO text, no "
  "letters, no kanji, no numbers, no logos, no watermark. ")
ALONE = "Transparent alpha background: only the asset itself, centered, nothing else, no cast shadow outside the asset. "

JOBS = {
  "panel": ("1024x1024", True, STYLE + ALONE +
    "A square dialog-card panel frame that fills the canvas edge to edge with only a 2% margin. Border: a band about 30 px wide of indigo "
    "lacquer with a thin gold-leaf line along its inner and outer edge. Each of the four corners has a small gold cloud-scroll ornament that "
    "stays within 120 px of the corner. Between the corners the border is perfectly straight, plain and uniform so the image can be 9-sliced. "
    "Inner area: flat warm cream washi paper (#f3e9d6) with a very faint paper-fiber texture, evenly lit, no vignette, no pattern, no gradient."),
  "btn_gold": ("1536x1024", True, STYLE + ALONE +
    "ONE wide horizontal primary action button, about 3.6 times wider than tall, filling 92% of the canvas width, vertically centered. "
    "Rounded-rectangle plate of warm gold leaf over amber lacquer: slightly lighter upper half, a thin darker bottom lip that makes it look "
    "pressable, a thin cream inner highlight line, and tiny cloud-scroll ornaments at the far left and far right ends only. The middle 70% "
    "of the plate is plain and calm so a text label can sit on it."),
  "btn_indigo": ("1536x1024", True, STYLE + ALONE +
    "ONE wide horizontal secondary button, about 3.6 times wider than tall, filling 92% of the canvas width, vertically centered. "
    "Rounded-rectangle plate of deep indigo glaze with a thin gold-leaf rim, a thin darker bottom lip that makes it look pressable, faint "
    "glaze-drip texture, tiny gold cloud-scroll ornaments at the far left and far right ends only. The middle 70% is plain and calm for a label."),
  "icons": ("1536x1024", True, STYLE + ALONE +
    "Five round emblem icons in ONE horizontal row with exactly equal spacing and equal size, vertically centered, together spanning 96% of "
    "the width. Each is a round ceramic medallion with a gold-leaf rim and a deep indigo glaze center holding a simple bold cream-colored "
    "pictogram, flat game-icon style: (1) two hands cupping a dome of clay on a wheel; (2) a thumb pressing straight down into the top of a "
    "clay dome; (3) fingertips pulling a cylinder wall of clay upward, with a small upward chevron; (4) three small pot silhouettes side by "
    "side: tall narrow, medium bowl, low wide; (5) a taut wire held at both ends slicing under the base of a pot. Same line weight in all five."),
  "burst": ("1024x1024", True, STYLE + ALONE +
    "A reward-reveal light burst for a gacha-style result screen, seen flat and centered: about 16 tapered rays radiating from the center "
    "in gold and vermilion, fading to transparent toward the edges, a soft warm round glow at the center, a few small four-point sparkles and "
    "tiny kiln-ember specks around it. The very center is empty (an item is placed there). No object, no ring, no frame."),
  "medal": ("1024x1024", True, STYLE + ALONE +
    "A round rank badge medallion for a game result screen, filling 80% of the canvas: a thick gold-leaf ring with small cloud-scroll "
    "ornaments around it and a short vermilion ribbon hanging at the bottom; the inner disc is smooth deep indigo glaze with a subtle "
    "glaze-pool shading. The inner disc is completely EMPTY (a letter will be placed on it by the game)."),
  "ribbon": ("1536x1024", True, STYLE + ALONE +
    "ONE horizontal title ribbon banner, filling 94% of the canvas width and about 26% of its height, vertically centered: a vermilion "
    "lacquer ribbon with gold-leaf edging, folded swallow-tail ends that tuck behind at both sides, a few small gold cloud-scroll ornaments "
    "near the ends. The long middle part is plain and flat so a title can be written on it."),
  "pad": ("1536x1024", False, STYLE +
    "Opaque image, no transparency. A rectangular touch-pad surface for the controls area, seen from directly above and filling the "
    "whole canvas: a slab of smooth damp terracotta clay with faint concentric throwing-ring grooves centered slightly below the middle, "
    "soft even top light, a few faint finger marks, framed by a thin dark walnut wooden edge with rounded corners. Calm and low-contrast "
    "in the middle so white icons and a gauge read on top of it."),
  "pedal": ("1024x1536", True, STYLE + ALONE +
    "A vertical slider track for a potter's wheel foot pedal, tall and narrow (about 1:4.5), filling 92% of the canvas height, centered: a "
    "dark cast-iron plate with rounded ends, a recessed vertical groove running down the middle, two small brass rivets at the top and "
    "bottom, a faint speed scale of short engraved ticks along the right edge of the groove (no numbers), subtle wear on the edges."),
}


def generate(name):
  size, transparent, prompt = JOBS[name]
  body = {"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": 1}
  if transparent:
    body["background"] = "transparent"
  req = urllib.request.Request("https://api.openai.com/v1/images/generations", data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json", "Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', '')}"})
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    raise SystemExit(f"{name}: HTTP {e.code} {e.read()[:400]!r}")
  OUT.mkdir(exist_ok=True)
  (OUT / f"{name}.png").write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return name


if __name__ == "__main__":
  names = sys.argv[1:] or list(JOBS)
  with cf.ThreadPoolExecutor(5) as pool:
    for done in pool.map(generate, names):
      print("ok", done, flush=True)
