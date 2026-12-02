"""ろくろ（陶芸）スポットの絵を作る（OpenAI 画像API・images/edits）。2026-12-02 オーナー「東京の3章で陶芸でろくろ回しでハガルを作る
スポットとか欲しい」「今までの形式で登場カットインとか作ったり」「一旦画面のUIをAPIもつかったりシステムを作ってみて」。

- cutin_portrait: 登場カットイン（グラフィック絵柄）の人物。指示文は asset_sources/character-intros/graphic-20261031/portrait_prompt.txt
  （BGCOLOR はマゼンタ）＋人物欄。画風の見本は同フォルダの owner_originals（サメちゃん・あげは v1・凛想）、人物の見本は採用した通常の原画。
- cutin_bg: 登場カットインの背景（グラフィック絵柄・旧絵柄の両方に使う）。画風の見本は採用済みのヨル・マキ・サイの背景。
- studio_day / studio_night: 工房（雲窯 東京工房）の背景。規格は docs/background_standard.md（2節・構図の英文）。
- hagal_*: ろくろで挽いたハガル（示温釉）の器だけの絵。角度・仕上げは assets/ui/making/bowl_empty_hiyori.png にそろえる
  （docs/shisha_reference.md §4.3 の8行は README.md）。
キーはコードに書かない（環境変数 OPENAI_API_KEY。クラウド環境ではプロキシが付ける）。
使い方: python3 generate.py <job> [<job> ...]  → originals/<job>.png
"""
import base64, io, json, os, sys, urllib.request, uuid, concurrent.futures as cf
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = HERE / "originals"
REFS = Path(os.environ.get("ROKURO_REFS", "/tmp/rokuro-refs"))  # webp の見本を png にした一時置き場
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
GRAPHIC = ROOT / "asset_sources/character-intros/graphic-20261031"
MEGURU = ROOT / "asset_sources/portraits/meguru-20261202/normal-source.png"

PERSON = ("38歳の日本人男性の陶芸家「瀬戸メグル」。東京の小さな陶芸工房の主で、ろくろでシーシャのハガルを挽く。実年齢相応の落ち着いた顔立ちに"
  "うっすら無精ひげ（若く描きすぎない）。濃い茶色の髪を後ろで小さく結び、額に藍染めの無地の手ぬぐいを巻く。生成りのヘンリーネックの袖をひじまでまくり、"
  "乾いた土の跡のある藍色のデニムの胸当てエプロン（胸のポケットに木のこて）。前腕に乾いた土。ポーズ: 少しうつむき、胸の前で両手を軽くお椀の形に"
  "合わせ、見えない土の塊を包むように回す手つき（手のひらは上向きで、指は自然に丸める）。のんびりした、穏やかで頼れる職人。年齢と体型を厳守: "
  "若く描きすぎない（実年齢相応の顎・頬・首の太さ・肩幅）。手ぬぐいは人物の見本と同じく額の上（眉より上）に細く巻いたままにし、目の上へずらさない。目元の隠し方: 少しうつむいた頭の傾きで、眉骨と額の手ぬぐいの下に落ちる鋭い影の「形」で目元を隠す（影は目元だけの小さな三角・斜めの形で、手ぬぐいと別の黒い面）。前髪を伸ばして目を隠さない。"
  "黒い横帯・目隠し・サングラスのように見える処理は禁止。手ぬぐいで目を覆わない（布の目隠しに見えるのは禁止）。両腕・両手は画面の中に収める。")

BG_STYLE = ("STYLE STANDARD (shisha-game backgrounds): anime visual novel background, detailed digital painting with painterly brushwork, in the same "
  "hand as the approved shisha-game backgrounds attached as style references. Realistic perspective and material textures, one clear light source, "
  "forms built from painted planes rather than outlines, warm lighting by default. No people, no text, no logos, no signboard lettering, no "
  "watermark, no UI. Keep night scenes readable: shadows still show detail, never a solid black area (the game adds its own night tint). Base "
  "interiors and equipment on present-day Japanese shisha bars. Output 2048x1152 or larger, 16:9.\n"
  "COMPOSITION STANDARD (the game draws characters and a dialogue band over this picture): camera at the eye level of a standing adult (about "
  "1.5 m), held level so vertical lines stay vertical; horizon line between 30% and 45% from the top; moderate wide angle (28-35 mm equivalent), "
  "no fisheye, no bird's-eye view, no low angle. Keep the middle of the picture (30%-70% across, 10%-65% down) calm: no brightest lamp, no busy "
  "pattern, no poster or painted face there, and nothing in the lower middle that would stand in front of a person (no foreground table top, "
  "chair back or cup). Put lamps and decoration toward the left, right and top edges. The bottom third is covered by the dialogue band: only "
  "quiet floor or table surface there. One main light source with a readable direction; other lamps are weak accents. Do not paint glow, bloom, "
  "lens flare or light shafts (the game adds light). Concentrate detail on the far wall and the sides; no wet-looking mirror reflections on "
  "floors or tables unless it is actually raining outdoors. Visible brushwork everywhere: no pixel art, no dithering, no outlines or hatching, "
  "no photographic or 3D-render surfaces.")

STUDIO = ("A small hand-built pottery studio in an old Tokyo back street near a park (Yanaka-like neighborhood), interior seen from just inside "
  "the door. Plain plastered walls and an old wooden floor dusted with dry clay; along the left wall two electric potter's wheels with round "
  "splash pans and small wooden stools, a bucket and sponges; on the far wall long wooden shelves of unglazed bisque cups and bowls drying in "
  "neat rows, a few small glazed pots; on the right a sturdy wooden wedging table with a canvas top and a few clay blocks wrapped in plastic, "
  "and at the back right a compact electric kiln (a squat metal box with a lid, no flames). An indigo noren cloth (plain, no letters) hangs at a "
  "back doorway. A row of steel-framed windows high on the right wall lets in soft daylight as the one main light. Earthy palette: warm clay "
  "beige, terracotta, weathered wood, off-white plaster, with indigo cloth accents. Calm, tidy, lived-in workshop. Not a shisha bar: no hookahs.")

CUTIN_BG = ("Images 1-3 are STYLE references only: bold Japanese graphic-poster character-intro backgrounds from the same series (flat screen-print "
  "look, large flat color shapes, halftone dots, strong diagonal composition, limited 2-3 color palette with one vivid accent, crisp edges, high "
  "contrast). Create a completely NEW background for a potter character in the same series. Do not copy their motifs (no DJ discs, no axes, no "
  "dice). Motif cluster in the upper-right area: a large spinning potter's wheel head seen at a slight angle with concentric throwing rings, a "
  "wide sweeping spiral ribbon of clay rising from it on a strong diagonal, two or three crisp flame-tongue shapes like a kiln opening, and a few "
  "glaze drip shapes. Palette: deep indigo-black base, one vivid vermilion-terracotta accent (#cf6a3a) and a thin pale indigo-blue secondary "
  "line (#6f8fd8); no white, no light gray. The left third and the bottom 30% stay dark and calm negative space so a character and text can sit "
  "there. Flat inks, not gradients. No people, no faces, no hands, no bodies, no hookah, no text, no letters, no numbers, no logo, no watermark. "
  "Wide 16:9 canvas, opaque background, ONE complete image.")

HAGAL_RULES = ("This is a game sprite of one EMPTY ceramic shisha bowl (hagal), drawn as a single object. Image 1 is a reference for rendering style, camera angle and size ONLY: do NOT copy its carved decoration (no axe, no leaves, no motifs, "
  "no carving of any kind). Match image 1 exactly for "
  "rendering style, slightly elevated camera angle, lighting, finish and the object's size inside the canvas, and its proportions: a cup on a "
  "slim hollow stem/foot. The stem is about as tall as the cup or taller and flares a little at the bottom; never a plate, shallow dish or a "
  "short ring foot. Real size: mouth 7-8 cm, total height 9-12 cm. The bowl is empty: plain porous clay inside with five small air holes in the "
  "bottom (one in the middle, four around it) visible; the rim is one continuous unbroken circle. Draw nothing else: no hand, no person, no "
  "hookah stand, no tray, no metal post, no HMD, no coals, no foil, no tobacco, no smoke, no text, numbers, logo or watermark. One bowl centered "
  "with 6-8% transparent margin, true transparent alpha background, no cast shadow outside the object, clean antialiased edge without colored "
  "fringe.")

GLAZE_COOL = ("Glaze: a hand-thrown, slightly irregular, gently uneven bowl (the potter's finger rings are visible as soft spiral ridges on the outside, "
  "the rim very slightly wavy) covered with a glossy-but-not-shiny deep INDIGO blue glaze that pools darker in the throwing rings and breaks to a "
  "lighter blue on the ridges; the glaze stops in an uneven drip line partway down the stem, leaving bare warm terracotta clay at the foot. "
  "This is the bowl at room temperature (cool).")
GLAZE_HOT = ("Redraw image 1 (the same bowl) EXACTLY: same shape, outline, angle, size, finger rings, drip line, holes and bare clay foot. Change "
  "ONLY the glaze color, as if this thermochromic glaze is now hot in use: the glaze turns a warm VERMILION-ORANGE (朱色), deeper red-orange where "
  "it pools in the rings and lighter orange on the ridges, with a faint hint of indigo remaining only near the bottom edge of the glaze. The "
  "bare clay foot stays the same terracotta. No glow, no smoke, no flames, no heat haze.")
SHAPES = {
  "tsutsu": "Shape: a TALL, narrow, straight-walled cylindrical cup (tsutsu-gata), noticeably deeper than wide, on the slim stem.",
  "wan": "Shape: a classic rounded bowl-shaped cup (wan-nari), as deep as it is wide, on the slim stem.",
  "hira": "Shape: a WIDE, shallow, open flaring cup (hira-nari) whose rim opens outward, clearly wider than deep, on the slim stem.",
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

def edit(job, prompt, refs, size, transparent):
  fields = {"model": MODEL, "prompt": prompt, "size": size, "quality": "high", "n": "1"}
  if transparent: fields["background"] = "transparent"
  body, ctype = multipart(fields, refs)
  headers = {"Content-Type": ctype}
  if os.environ.get("OPENAI_API_KEY"): headers["Authorization"] = "Bearer " + os.environ["OPENAI_API_KEY"]
  req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers=headers)
  try:
    res = json.load(urllib.request.urlopen(req, timeout=900))
  except urllib.error.HTTPError as e:
    return f"ERR {job} {e.code} {e.read()[:400]}"
  dst = OUT / f"{job}.png"
  dst.write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
  return str(dst)

def job(name):
  if name == "cutin_portrait":
    base = (GRAPHIC / "portrait_prompt.txt").read_text(encoding="utf-8").replace("BGCOLOR", "マゼンタ #FF00FF")
    refs = [GRAPHIC / "owner_originals/samechan.png", GRAPHIC / "owner_originals/ageha_v1.png", GRAPHIC / "owner_originals/rin.png", MEGURU]
    # 1回目・2回目は手ぬぐいを目の上へ下げて目隠しにした（共通文の「頭布のつば」に引っ張られる）。英文で上書きする
    fix = ("\n\nIMPORTANT OVERRIDE: the indigo headband (tenugui) is a narrow band worn HIGH on the forehead, ABOVE the eyebrows, exactly as in "
      "the last image. It never slides down and never covers the eyes. Between the headband and the eyes a strip of flat white forehead is "
      "visible. The eyes themselves are hidden only by a sharp, separate black shadow shape under the brow ridge, because the head is "
      "tilted down looking at his hands. Do not draw a blindfold. Keep both arms and hands fully inside the square.")
    return edit(name, base + "\n\n人物: " + PERSON + fix, refs, "1024x1024", False)
  if name == "cutin_bg":
    return edit(name, CUTIN_BG, [REFS / "bg_yoru.png", REFS / "bg_maki.png", REFS / "bg_sai.png"], "2048x1152", False)
  if name == "studio_day":
    return edit(name, "Background painting. Time: daytime, soft daylight from the high windows on the right.\n" + STUDIO + "\n\n"
      "Reference roles: images 1 and 2 are the approved STYLE references only (brushwork, light, material texture); do not copy their rooms, "
      "furniture or objects.\n\n" + BG_STYLE,
      [ROOT / "assets/backgrounds/kemurikusa.png", ROOT / "assets/backgrounds/bg_tonari_inside_day.png"], "2048x1152", False)
  if name == "studio_night":
    return edit(name, "Background painting. Redraw image 1 (the same pottery studio) at NIGHT with the SAME layout, camera, furniture, shelves, "
      "wheels and kiln. The high windows are dark blue night; the one main light is a warm pendant lamp over the wheels on the left; a small "
      "desk lamp on the wedging table on the right as a weak accent. Keep it readable (no solid black areas; the game adds its own night tint).\n"
      + STUDIO.replace("lets in soft daylight as the one main light", "show the dark night outside") + "\n\nReference roles: image 1 is the "
      "LOCATION (same room); image 2 is a STYLE reference for warm indoor light only.\n\n" + BG_STYLE,
      [OUT / "studio_day.png", ROOT / "assets/backgrounds/kemurikusa.png"], "2048x1152", False)
  if name.startswith("hagal_"):
    shape, state = name.split("_")[1:3]
    if state == "cool":
      return edit(name, HAGAL_RULES + "\n" + SHAPES[shape] + "\n" + GLAZE_COOL, [ROOT / "assets/ui/making/bowl_empty_hiyori.png"], "1024x1024", True)
    return edit(name, HAGAL_RULES + "\n" + GLAZE_HOT, [OUT / f"hagal_{shape}_cool.png", ROOT / "assets/ui/making/bowl_empty_hiyori.png"], "1024x1024", True)
  return f"ERR unknown job {name}"

if __name__ == "__main__":
  OUT.mkdir(exist_ok=True)
  with cf.ThreadPoolExecutor(4) as ex:
    for r in ex.map(job, sys.argv[1:]): print(r, flush=True)
