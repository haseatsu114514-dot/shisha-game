"""水着回ひよりのスチル（Grok版）を OpenAI 画像API（images/edits）で作り直す試作（2026-12-03）。

2つの画風で、場面・構図・参照画像は同じ:
  gacha    … ソシャゲ・美少女ゲーム寄り（つや・リムライト・瞳のきらめき）。オーナー「少しソシャゲや美少女ゲーム感を増して」
  standard … 縦スチルの標準の画風（asset_sources/stills-portrait-20261128/generate.py の STYLE と BG_OUTDOOR をそのまま使い、
              画風の目標に立ち絵2枚を足す）。オーナー「ソシャゲとか美少女ゲームは忘れて同じシーン作ってみて」

キーはコードに書かない。環境変数 OPENAI_API_KEY があれば付ける（クラウド環境ではプロキシが付ける）。
使い方: python3 generate.py [gacha|standard（既定 gacha）] [タグ（既定 01）] [出力先（既定はこのフォルダ）]
"""
import base64, importlib.util, json, os, sys, time, urllib.error, urllib.request, uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
MODE = sys.argv[1] if len(sys.argv) > 1 else "gacha"
TAG = sys.argv[2] if len(sys.argv) > 2 else "01"
OUT = Path(sys.argv[3]) if len(sys.argv) > 3 else HERE
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
SPRITES = ROOT / "remake/img/sprites/character_variants/new"

REFS = [
    ROOT / "asset_sources/beach-lover-stills-20261202/originals/cg_ch4_beach_lover_hiyori.jpg",
    SPRITES / "hiyori/chr_hiyori_swim_smile.webp",
    SPRITES / "hiyori/chr_hiyori_love_blush.webp",
]
# standard だけ: 画風の目標（縦スチルの標準と同じ選び方。ひよりが写るので STYLE_REFS の先頭2人）
STYLE_TARGETS = [SPRITES / "minto/chr_minto_normal.webp", SPRITES / "ageha/chr_ageha_normal.webp"]

PROMPT = """FORMAT: one finished vertical story still (portrait 2:3) for a Japanese romance visual-novel game played on a smartphone held upright. The game shows this picture across the full width of the phone screen, and later lays its OWN dialogue box over the bottom 30% and its own small status text over the top 6%. Do NOT draw those yourself: no dialogue box, text window, name plate, panel, frame, status bar, icons, buttons or any other interface anywhere; paint only the scene, continuing to all four edges. Put her face, her hands and the towel between 8% and 62% of the image height (measured from the top). Fill the bottom 30% with a calm, simpler continuation of the scene (her thighs and the sarong, the beach towel, the sand) with nothing important in it; never an empty band, border or frame.

REFERENCE IMAGES: IMAGE 1 is the current version of this same story still. Use it ONLY for the content: the moment, her pose idea, the place, the sunset time and colors. Do NOT copy its rendering, line art or face, and do not just retouch it: redraw the whole picture anew, more polished and more charming. IMAGE 2 is the official sprite of Hiyori in her swimsuit, and IMAGE 3 is the official sprite of Hiyori blushing: draw exactly this person (face, eye shape, eye color, brows, nose, mouth, hair color and hairstyle, age, build) and exactly the swimsuit of IMAGE 2. Wherever IMAGE 1 differs from the sprites, the sprites are correct.

SCENE: Chapter 4, Dubai, on the beach at sunset, the evening before the world final. A kite beach: two or three kites small in the warm sky, a wooden beach hut and a few palm trees, and far away on the horizon the faint slender silhouette of a single very tall tower. The sea glows orange and gold under the low sun. Hiyori (25, an adult office worker; reddish pink-brown long wavy hair tied in a high ponytail, a light fringe, light brown eyes, a soft and friendly face; her swimsuit exactly as IMAGE 2: a pale mint-aqua bikini top with small white frills and a little ribbon at the center, and a short white frilled sarong wrapped and tied at her hip) has just come out of the sea after racing the others. She sits on a white beach towel spread on the dry sand above the waterline, knees bent and drawn up a little to one side, and dries her wet hair with a second, small white towel held over her head with both hands, elbows raised. She looks up at the viewer, a little shy and flustered, cheeks pink, lips slightly parted, as if saying 'Don't look... my hair is a mess', yet clearly happy that he is looking at her. A few small water drops on her shoulders and the tips of her hair. The viewer is Hajime, standing right in front of her, so the camera looks slightly down at her and she looks up into the lens. Close framing: from just above her head down to her thighs; she fills most of the width, her face in the upper part of the picture. Only one towel is under her; the second towel spread beside her for Hajime stays outside the frame. Hajime himself does not appear and there is no first-person hand.

STYLE (more like a Japanese mobile gacha game and a bishoujo romance game): the polished look of a high-rarity character card or a romance-game event CG, while keeping her exact character design from the sprites. Clean, confident anime line art with crisp fine inner lines; cel shading with two or three shadow steps and soft gradient transitions; glossy, luminous hair with layered highlight bands and a few strands catching the sunset light; large, sparkling eyes with detailed layered irises, two or three catchlights and a soft color gradient; a gentle pink blush across her cheeks; soft warm rim light from the low sun along her hair, shoulders and arms; smooth, softly shaded skin; vivid but harmonious warm sunset colors with cool blue-violet in the shadows; a light bloom only around the sun and the glints on the water. An appealing, natural, slightly asymmetric pose with correct hands and relaxed fingers, so the moment makes the player's heart skip. Keep her face recognizably Hiyori (same eye shape, brows, nose, mouth, age 25 and build as the sprites); do not turn her into a generic face and do not make her look younger. Her body proportions as in the sprites (about 7 heads tall). The background is painted simpler and a little softer than her, with consistent perspective; no lettering on the hut or anywhere.

CONTENT SAFETY: she is an adult woman. A tasteful, non-explicit swimsuit picture like the ones in mainstream mobile games: no nudity, nothing see-through over the chest or hips, no wardrobe slip, no camera angle aimed between her legs; the sarong covers her hips and lap.

No hookah, hose, bowl or charcoal anywhere in the picture. No text, letters, numbers, logos, borders, signature or watermark anywhere, and no game interface."""


def multipart(fields, files):
    b = uuid.uuid4().hex
    out = bytearray()
    for k, v in fields.items():
        out += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
    for f in files:
        kind = {".webp": "image/webp", ".jpg": "image/jpeg"}.get(f.suffix, "image/png")
        out += f"--{b}\r\nContent-Disposition: form-data; name=\"image[]\"; filename=\"{f.name}\"\r\nContent-Type: {kind}\r\n\r\n".encode()
        out += f.read_bytes() + b"\r\n"
    out += f"--{b}--\r\n".encode()
    return bytes(out), f"multipart/form-data; boundary={b}"


def standard_prompt():
    """gacha の文面から、画風の段だけを縦スチルの標準（STYLE・BG_OUTDOOR）に替える。場面・構図・安全の段は同じ文"""
    spec = importlib.util.spec_from_file_location("stills_portrait", ROOT / "asset_sources/stills-portrait-20261128/generate.py")
    std = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(std)
    fmt, ref, scene, _gacha_style, safety, last = PROMPT.split("\n\n")
    ref = ref.replace("redraw the whole picture anew, more polished and more charming.", "redraw the whole picture anew.")
    ref += (" IMAGES 4 and 5 are other official sprites given ONLY as the style target (line weight, cel shading, color handling). "
            "Do not put these two characters in the picture.")
    safety = safety.replace("like the ones in mainstream mobile games", "like the ones in mainstream games")
    return "\n\n".join([fmt, ref, scene, std.BG_OUTDOOR, std.STYLE, safety, last])


def main():
    if MODE not in ("gacha", "standard"):
        raise SystemExit("画風は gacha か standard")
    prompt, refs = (PROMPT, REFS) if MODE == "gacha" else (standard_prompt(), REFS + STYLE_TARGETS)
    for r in refs:
        if r.stat().st_size < 1000:
            raise SystemExit(f"LFS未取得: {r}")
    OUT.mkdir(parents=True, exist_ok=True)
    stem = OUT / f"cg_ch4_beach_lover_hiyori-{MODE}-{TAG}"
    stem.with_suffix(".prompt.txt").write_text(
        prompt + "\n\nREFS:\n" + "\n".join(str(r.relative_to(ROOT)) for r in refs) + f"\nMODEL: {MODEL}\n", encoding="utf-8")
    body, ctype = multipart({"model": MODEL, "prompt": prompt, "size": "1024x1536", "quality": "high", "n": "1"}, refs)
    for attempt in range(3):
        req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, method="POST")
        req.add_header("Content-Type", ctype)
        if os.environ.get("OPENAI_API_KEY"):
            req.add_header("Authorization", f"Bearer {os.environ['OPENAI_API_KEY']}")
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
                res = json.loads(r.read())
            break
        except urllib.error.HTTPError as e:
            print(f"HTTP {e.code} {e.read().decode(errors='replace')[:600]}", file=sys.stderr)
            if e.code < 500 and e.code != 429:
                raise SystemExit(1)
            time.sleep(20 * (attempt + 1))
    else:
        raise SystemExit("3回失敗")
    stem.with_suffix(".png").write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
    print(stem.with_suffix(".png"), MODEL, res.get("usage"))


if __name__ == "__main__":
    main()
