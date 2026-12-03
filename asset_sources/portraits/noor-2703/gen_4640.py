"""ヌール（noor）の新バージョンの表情差分 sad / serious / blush を作る（OpenAI 画像API・images/edits）。#4640 HSC09・2026-12-02 オーナー
「APIでここで作れない？ヌール」。

規格は docs/portrait_standard.md（3節の画風の英文・6節の参照4枚）。依頼文の正本は
asset_sources/portraits/standard-20261102/prompts.md の「表情差分：ヌール」。
①合格済みの新しい通常の原画 noor-2703/new/normal-source.png（本人・頭の大きさ・足元・線）、②凛想の新版通常（女性の頭身の目安だけ）、
③④みんと・あげはの新版通常（画風の目標だけ）。表情を切り替えても絵が跳ばないよう、ポーズは通常のまま（腰に手）で顔だけ変える。
キーはコードに書かない（環境変数 OPENAI_API_KEY。クラウド環境ではプロキシが付ける）。

使い方: python3 gen_4640.py <参照のフォルダ> <出力のフォルダ> sad serious blush [--suffix -b]
"""
import base64, io, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")

PREFACE = (
  "Expression variant of the SAME character, Noor Salim (27, a desert guide in Dubai who also helps at her father's shisha cafe). "
  "Reference roles IN ORDER: image 1 is the APPROVED new-style Noor normal original: keep this exact person's face design, age, tan skin, "
  "black fringe and loose low ponytail, sunglasses pushed up on the head, beige scarf, olive field shirt with rolled sleeves over a black top, "
  "tan cargo trousers, black hiking boots, adult athletic build, the exact hand-on-hip pose and arm positions, head size, figure height, "
  "outline weight and standing position, so that image 1 and this sprite can switch in the game without the head changing size, the body "
  "moving or the feet moving. Image 2 Rio is female head-to-body proportion context only, never identity. Images 3 Minto and 4 Ageha are "
  "rendering-style context only; never copy their faces, hair, bodies or clothes. Change ONLY the face (eyebrows, eyes, mouth, cheeks). "
  "Keep the body pose, both arms, both hands and the scarf exactly as image 1. Do not add props.\n\n")

STYLE = (
  "STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. "
  "Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors "
  "with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. "
  "No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental "
  "noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, "
  "brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.\n\n")

OUTPUT = (
  "Output ONE complete figure on a tall canvas, the figure filling the height like image 1, from the top of the hair to the soles. "
  "Entire hair, sunglasses, both hands (five fingers each) and both boots visible with a transparent margin on every side. "
  "True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.\n\n")

EXPR = {
  "sad": "Expression SAD: quietly sad and a little apologetic, not crying and no tears: the inner ends of the eyebrows lifted, eyes looking "
         "slightly down, mouth closed in a small downward curve. Same pose as image 1.",
  "serious": "Expression SERIOUS: earnest and focused, not angry: eyebrows level and slightly lowered, eyes steady and looking straight ahead, "
             "mouth closed in a straight line. Same pose as image 1.",
  "blush": "Expression BLUSH: shy and happy: a light pink blush across both cheeks and the bridge of the nose drawn as a flat cel color "
           "(no airbrush), eyes glancing a little to the side, a small closed-mouth smile. Same pose as image 1.",
}

REFS = ["asset_sources_portraits_noor-2703_new_normal-source.png", "assets_sprites_character_variants_new_rio_chr_rio_normal.png",
        "assets_sprites_character_variants_new_minto_chr_minto_normal.png", "assets_sprites_character_variants_new_ageha_chr_ageha_normal.png"]


def multipart(fields, files):
  b = uuid.uuid4().hex; out = io.BytesIO()
  for k, v in fields.items():
    out.write(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
  for p in files:
    out.write(f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="{Path(p).name}"\r\nContent-Type: image/png\r\n\r\n'.encode()
              + Path(p).read_bytes() + b"\r\n")
  out.write(f"--{b}--\r\n".encode())
  return out.getvalue(), f"multipart/form-data; boundary={b}"


def edit(prompt, refs, dst, size="1024x1536"):
  fields = {"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": "1", "background": "transparent"}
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


if __name__ == "__main__":
  refs_dir, out_dir, *rest = sys.argv[1:]
  suffix = ""
  if "--suffix" in rest:
    i = rest.index("--suffix"); suffix = rest[i + 1]; rest = rest[:i] + rest[i + 2:]
  out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
  refs = [Path(refs_dir) / r for r in REFS]
  jobs = {face: PREFACE + STYLE + OUTPUT + EXPR[face] for face in rest}
  (out / f"prompts{suffix}.json").write_text(json.dumps({"model": MODEL, "refs": REFS, "prompts": jobs}, ensure_ascii=False, indent=2))
  with cf.ThreadPoolExecutor(len(jobs)) as pool:
    for r in pool.map(lambda kv: edit(kv[1], refs, out / f"{kv[0]}-source{suffix}.png"), jobs.items()):
      print(r)
