"""瀬戸メグル（meguru・陶芸家）の立ち絵を作る（OpenAI 画像API・images/edits）。2026-12-02 オーナー
「東京の3章で陶芸でろくろ回しでハガルを作るスポット」「陶芸のキャラもなんか新しく作りたい　今までの形式で登場カットインとか作ったり立ち絵も作りつつ」。

規格は docs/portrait_standard.md（3節の画風の英文・6節の参照4枚）。新しいキャラの初回なので①本人の代わりに容姿の文を使い、
②頭身の目標＝千須（成人男性 6.93頭身）、③④画風の目標＝みんと営業姿・あげはの通常（どれも新バージョンの立ち絵）。
表情差分は、合格した通常の原画（normal-source.png）を①に入れて、同じ人物・同じ頭の大きさで表情だけ変える。
キーはコードに書かない（環境変数 OPENAI_API_KEY。クラウド環境ではプロキシが付ける）。

使い方: python3 gen.py normal [連番]  /  python3 gen.py smile serious surprise sad
"""
import base64, io, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
NEW = ROOT / "assets/sprites/character_variants/new"
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")

STYLE = ("STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. "
  "Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors "
  "with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. "
  "No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, "
  "no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and "
  "mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.\n"
  "HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the "
  "full height from the top of the hair to the shoe soles (about 7 heads tall).")

CHARACTER = ("Character: Seto Meguru, a 38-year-old Japanese man, a potter who throws ceramic shisha bowls on the wheel and runs a small pottery "
  "studio in Tokyo. About 176 cm tall, lean but sturdy, with strong forearms. Dark brown hair, medium-short, loosely tied back in a small low "
  "knot at the nape with a few loose strands at the temples; an indigo-dyed tenugui cotton cloth tied around his head as a headband (plain, no "
  "pattern, no letters). Light stubble on the jaw. Slightly sleepy, gently drooping eyes with dark brown irises, an easygoing calm face of his "
  "real age (not youthful). Outfit: an off-white (unbleached cotton) henley shirt with the sleeves rolled up to the elbows; a sturdy indigo "
  "denim bib work apron that reaches below the knees, with a few dried pale-beige clay smudges and a wooden potter's rib tucked into its chest "
  "pocket; dark charcoal work trousers; brown leather work boots. Faint dried pale clay on his hands and forearms. Colors: dark brown hair, "
  "light warm skin, indigo, off-white, charcoal, brown, small pale-beige clay accents.")

OUTPUT = ("Output: ONE complete full-body figure on a tall canvas, the figure at least 1300 px tall from the top of the head to the bottom of the "
  "shoes. Include all hair, both hands and both entire shoes, with clean transparent margins on every side. True RGBA transparent background, "
  "also between the limbs. No floor, cast shadow, glow, border, text, labels, grid or watermark. Not a glossy 3D render, airbrush, photo, blur, "
  "added noise or coarse retro pixels.")

EXPR = {
  "normal": "Expression and pose: a relaxed, gentle closed-mouth half smile; standing with his weight on one leg in a natural three-quarter view "
            "(not perfectly frontal, not symmetric); one hand resting loosely in the apron's front pocket, the other hand hanging relaxed at his "
            "side holding a small wooden potter's rib between his fingers.",
  "smile": "a warm open smile with the eyes softly narrowed, the head tilted a little, the free hand raised slightly at chest height in a casual "
           "friendly gesture",
  "serious": "a quiet, focused expression with the mouth closed and the brows slightly lowered, like when he sits at the wheel; shoulders a little "
             "forward, the free hand lowered with the fingers slightly spread as if feeling clay",
  "surprise": "a mildly surprised expression, sleepy eyes opened wider, eyebrows up, mouth a little open, a small backward lean of the shoulders",
  "sad": "a quietly sad, apologetic expression with downcast eyes and a small frown, shoulders lowered, the free hand rubbing the back of his neck",
}

def multipart(fields, files):
  b = uuid.uuid4().hex; out = io.BytesIO()
  for k, v in fields.items():
    out.write(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
  for p in files:
    out.write(f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="{Path(p).name}"\r\nContent-Type: image/png\r\n\r\n'.encode()
              + Path(p).read_bytes() + b"\r\n")
  out.write(f"--{b}--\r\n".encode())
  return out.getvalue(), f"multipart/form-data; boundary={b}"

def edit(prompt, refs, dst, size="1024x1536", background="transparent"):
  fields = {"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": "1"}
  if background: fields["background"] = background
  body, ctype = multipart(fields, refs)
  headers = {"Content-Type": ctype}
  if os.environ.get("OPENAI_API_KEY"): headers["Authorization"] = "Bearer " + os.environ["OPENAI_API_KEY"]
  req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers=headers)
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    return f"ERR {dst.name} {e.code} {e.read()[:400]}"
  dst.write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return str(dst)

STYLE_REFS = [NEW / "sui/chr_sui_normal.png", NEW / "minto/chr_minto_normal.png", NEW / "ageha/chr_ageha_normal.png"]

def normal(n):
  prompt = ("Create ONE new full-body character sprite for a Japanese visual-novel game, with a transparent background.\n\n"
    "Reference roles in order: (1) approved Sensu normal sprite: the TARGET head-to-body proportion of an adult man ONLY (not his face, hair, "
    "build or suit). (2) approved Minto normal sprite and (3) approved Ageha normal sprite: the TARGET rendering style ONLY. Never copy the "
    "faces, hair, bodies or outfits of the reference images.\n\n" + CHARACTER + "\n" + EXPR["normal"] + "\n\n" + STYLE + "\n\n" + OUTPUT)
  return edit(prompt, STYLE_REFS, HERE / f"normal-candidate-{n}.png")  # 採用した候補は normal-source.png へ改名

def variant(face):
  base = HERE / "normal-source.png"
  prompt = ("Expression variant of the SAME character as image 1 (the approved normal sprite of this new character). Keep the identical face "
    "design, age, hairstyle, headband, stubble, colors, outfit, apron, rib, boots, body build, head size and full-body framing as image 1. "
    "Change only the facial expression and a small matching change of head tilt and arm pose: " + EXPR[face] + ".\n\n"
    "Reference roles: (1) the approved normal sprite of this character: identity, outfit, colors and head size (highest priority). "
    "(2) approved Sensu normal sprite: head-to-body proportion of an adult man ONLY. (3) Minto and (4) Ageha: rendering style ONLY. "
    "Never copy the faces, hair, bodies or outfits of images 2-4.\n\n" + CHARACTER + "\n\n" + STYLE + "\n\n" + OUTPUT)
  return edit(prompt, [base, *STYLE_REFS], HERE / f"{face}-source.png")

if __name__ == "__main__":
  args = sys.argv[1:]
  if args[:1] == ["normal"]:
    count = int(args[1]) if len(args) > 1 else 2
    with cf.ThreadPoolExecutor(count) as ex:
      for r in ex.map(normal, range(1, count + 1)): print(r, flush=True)
  else:
    with cf.ThreadPoolExecutor(4) as ex:
      for r in ex.map(variant, args): print(r, flush=True)
