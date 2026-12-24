"""メルティプリの待機画面の絵を作る（OpenAI 画像API・images/edits。Issue #6042・要望台帳 PFC30）。
使い方: python3 generate.py <id> …  → originals/<id>-new.png（採用済みの原画は上書きしない）
prints は prints_base の絵（refs/prints-v1.webp）を下絵にして、落書きだけを描き直したもの。
キーはコードに書かない。環境変数 OPENAI_API_KEY があれば付ける（クラウド環境ではプロキシが付ける）。"""
import base64, concurrent.futures as cf, json, os, sys, urllib.error, urllib.request, uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst")
LOOK = ("Overall look: a real Japanese photo-sticker booth (purikura machine) in cute glossy Heisei gyaru style: hot pink, baby pink, white, a touch of lavender and aqua, "
        "glitter, rhinestones, iridescent aurora foil. Bright, high-key, sweet and expensive-looking. Never gold, never casino or slot-machine style, no light bulbs, no sunburst rays. ")
BEARS = ("The models are the two plush teddy bears that sit on the sofa in the shop picture: one cream-white and one pink, very fluffy curly fur, a pink satin ribbon tied at the neck. "
         "No human beings anywhere. ")
JOBS = {
  "logo": {"size": "1536x1376", "clear": True, "refs": ["logo-guide.webp", "shop-bears.webp"], "prompt":
    "A premium 3D machine-name sign (title logo) for the attract screen of a Japanese photo-sticker booth. Image 1 is the layout guide: keep its lettering exactly - the same letter shapes, "
    "tilts, sizes and positions, the melting drips at the bottoms, the heart jewel that stands for the small circle of the last-row first letter, the teddy bear at the lower left, and the outline of the sign. "
    "Do not redesign the letters; re-render everything as a real, luxurious physical object with depth. "
    "TEXT: the big letters read exactly メルティプリ in two rows, メルティ (メ, ル, テ, small ィ) and プリ (プ, リ); the small arched row at the top reads exactly MELTY PUFF. No other text at all. "
    "MATERIALS: row メルティ = fat inflated balloon letters in glossy pearl white that melts into baby pink at the bottom, crisp soft-box reflections. "
    "Row プリ = fat inflated balloon letters in translucent hot-pink jelly filled with fine glitter, with a clean leopard-spot pattern printed on them, wet highlights. "
    "Every big letter has a thick clean white die-cut outline and a dark berry drop shadow, so the word is instantly readable at small size. MELTY PUFF = small puffy white letters with a dark berry outline. "
    "The sign plate behind the letters = deep hot-pink sparkling glitter sheet, edged by ONE continuous row of large round clear rhinestones that catch the light, and outside of it a white die-cut border. The plate is thick and casts a dark berry side edge down-right. "
    "Heart jewel = faceted iridescent aurora crystal. Bear = the cream-white fluffy plush bear of image 2 with a pink satin bow on one ear and closed happy eyes, hugging an iridescent foil heart balloon. "
    "Add a few small four-point camera-flash sparkles on the stones. " + LOOK +
    "Isolated on a fully transparent background, with exactly the same empty margins around the sign as in image 1, so that no part of the sign, its side edge or the bear touches the edge of the canvas. No watermark."},
  "prints_base": {"size": "2048x1360", "clear": False, "refs": ["shop-bears.webp", "bg-double-apple.webp", "bg-peach-onsen.webp"], "prompt":
    "A contact sheet of six finished Japanese purikura photo prints, arranged as an exact grid of 3 columns x 2 rows of equal squares that fill the canvas edge to edge: the cut lines run at exactly one third and two thirds of the width and at one half of the height, "
    "no gaps, no margins, no frames between them, nothing crosses a cut line. "
    + BEARS + "Each print is a close bust-up photo of the two bears squeezed together cheek to cheek, large in the frame, looking at the camera, photographed with soft bright high-key flash and beauty-filter glow, and edited like purikura: huge round sparkling eyes with big catch-lights and little eyelashes, rosy cheeks. "
    "On top of each photo, dense hand-written digital doodles exactly like girls draw on purikura: thick rounded handwriting with white core and coloured neon glow, glitter pens, white-outlined stamps (hearts, stars, ribbons, sparkles, butterflies, crowns), rhinestones, doodles running along all four edges. The faces stay uncovered. All lettering is thick, never thin. "
    "Prints, with the ONLY words allowed in each: "
    "1 (top left): hot-pink leopard-pattern background; big bubble word ズッ友 at the bottom, small word BEST FRIEND. Pose: peace signs. "
    "2 (top middle): the background is image 2 (theme park with a giant green apple and a giant red apple); big word シーシャ部 at the bottom, small word HAPPY. Pose: both raising a paw. "
    "3 (top right): pastel pink-to-lavender-to-aqua gradient background with white sparkles; big word きゅん at the bottom in rainbow gradient letters, small word LOVE. Pose: the two bears make one heart with their paws. "
    "4 (bottom left): dark violet background with a pink and cyan neon grid; both wear heart-shaped sunglasses and a small tiara; big word うちら最強 at the bottom, small word GAL. "
    "5 (bottom middle): the background is image 3 (pink hot spring under a peach moon); both sit in the pink water with a small folded white towel on the head; big word ぽかぽか at the bottom. "
    "6 (bottom right): baby-pink background with a pattern of pink hearts; paws on their own cheeks; big word だいすき at the bottom, small word KAWAII. "
    "Spell every Japanese word exactly as given, with no other Japanese characters. " + LOOK + "No watermark, no logos, no dates."},
  "prints": {"size": "2048x1360", "clear": False, "refs": ["prints-v1.webp"], "prompt":
    "Image 1 is a contact sheet of six finished Japanese purikura photo prints (3 columns x 2 rows of equal squares, edge to edge, no gaps). Make the final version of the same sheet: keep exactly the same grid and cut lines, the same two plush teddy bears, the same poses, props, clothes, camera framing and backgrounds in every square. "
    "Redo ONLY the doodle layer on top, so that it looks as if excited friends really decorated each print by hand with the pens of a purikura machine: more doodles, more variety, a different pen and different colours in every print, letters slightly uneven and bouncy, overlapping stamps, glitter-pen squiggles, dotted hearts, little stars and sparkles. "
    "In every print one big word sits at the bottom, a small English word sits at the top, and one short word is written vertically down the left edge and another one down the right edge. The bears' faces stay completely uncovered. All handwriting is thick and rounded, never thin, with a clean outline so it stays readable. "
    "The ONLY words allowed, spelled exactly like this: "
    "1 (top left, leopard): bottom ズッ友 in white with a thick hot-pink neon outline and glow; top BEST FRIEND; left なかよし; right ニコイチ. "
    "2 (top middle, apple theme park): bottom もくもく in puffy cloud-like letters, white fading into mint and aqua, with small fluffy white cloud puffs around; top HAPPY; left たのしい; right さいこう. "
    "3 (top right, pastel gradient): bottom きゅん in rainbow gradient letters; top LOVE; left かわいい; right すき. "
    "4 (bottom left, neon grid): bottom うちら最強 in silver glitter letters with a purple neon outline; top GAL; left 盛れた; right アゲ. "
    "5 (bottom middle, peach hot spring): bottom ぽかぽか in orange-to-pink gradient letters with a white outline; top RELAX; left いい湯; right しあわせ. "
    "6 (bottom right, pink hearts): bottom だいすき in hot-pink glitter letters with a white outline and small pearls; top KAWAII; left ずっと; right いっしょ. "
    "Delete every other word that is in image 1 (in particular the big word of the top middle print is replaced by もくもく). No other text, no numbers, no dates, no logos, no watermark. No human beings. Nothing crosses a cut line."},
  "stickers": {"size": "2048x1536", "clear": True, "refs": ["style-logo.webp"], "prompt":
    "A sheet of twelve separate 3D sticker objects for decorating a Japanese photo-sticker booth screen, in exactly the same materials, lighting and finish as the sign in image 1 (do not draw the sign, the letters or the bear). "
    "Arrange them as an exact grid of 4 columns x 3 rows of equal square cells. Each object is centred in its own cell, fills about 80 percent of it, is complete, and never touches or crosses the cell border. "
    "Row 1: (1) an aura heart: a heart made of soft blurred glowing nested rings, hot pink in the middle, then white, lavender, aqua, with a soft pink outer glow; (2) an iridescent aurora-foil butterfly, wings open; "
    "(3) a chubby hollow star outline in shiny mirror-silver chrome; (4) a hot-pink satin ribbon bow with a leopard print and a crystal heart in the middle. "
    "Row 2: (5) a hanging charm: a straight vertical strand of small crystal beads with three glossy glitter hearts one below the other, hot pink, white pearl, hot pink, hanging down from the top centre of the cell; "
    "(6) three puffy glitter hearts together, hot pink, lavender and pearl white; (7) glossy hot-pink glitter lips; (8) a small crystal tiara with a pink heart stone. "
    "Row 3: (9) a blank badge: a wide heart-shaped plate of smooth plain hot pink with a glitter rim and one row of round rhinestones around it, its face completely empty; "
    "(10) a white glossy cartoon glove hand with a pink ribbon at the wrist, the index finger pointing to the upper left as if tapping a touch screen; (11) an iridescent aurora ribbon bow; (12) a pink mirror ball. "
    "No text, no letters, no numbers anywhere. " + LOOK + "Fully transparent background, no cast shadow on the background, no watermark."},
  "steps": {"size": "1536x1024", "clear": False, "refs": ["style-bears.webp", "shop-bears.webp"], "prompt":
    "Four small how-to pictures for a Japanese photo-sticker booth, arranged as an exact grid of 2 columns x 2 rows of equal rectangles that fill the canvas edge to edge, no gaps, no frames, nothing crosses the cut lines at half the width and half the height. "
    "They are shown very small, so each one has ONE big simple action, large shapes, a plain soft pastel background and no tiny details. " + BEARS + "Use exactly the same two bears as in image 1 (same fur, same sparkling eyes with eyelashes, same pink neck ribbons). "
    "1 (top left), choosing a background: on a plain baby-pink background, the cream bear holds up a fan of three big blank picture cards showing only simple patterns: pink hearts, blue sky with a white cloud, pink leopard spots. "
    "2 (top right), taking the photo: on a plain pale-aqua background, the pink bear winks and makes a peace sign beside a big white-and-pink camera whose flash is firing a bright star of light. "
    "3 (bottom left), doodling: on a plain pale-lavender background, the cream bear with closed happy eyes draws one big glowing hot-pink neon heart in the air with a thick white-and-pink stylus pen. "
    "4 (bottom right), finished: on a plain pale-pink background, both bears hold up together one big finished white photo-sticker sheet with four square photos of the two bears on it. "
    "No text, no letters, no numbers anywhere. " + LOOK + "No watermark."},
  "button": {"size": "1536x512", "clear": True, "refs": ["style-logo.webp"], "prompt":
    "One single blank START button for a touch screen, in exactly the same materials, lighting and finish as the sign in image 1 (do not draw the sign, the letters or the bear). A wide horizontal pill shape seen straight from the front, perfectly level and symmetrical, about 4.4 times as wide as high, centred, with a small empty margin on every side. "
    "Its face is fat inflated translucent hot-pink jelly with fine glitter inside, a long crisp soft-box highlight along the upper part and a lighter pink glow along the bottom. Around the face runs a smooth white rim, then ONE continuous row of large round clear rhinestones, all the same size and evenly spaced, then a thin white die-cut border. The button is thick and shows a dark berry side edge at the bottom. "
    "The face is completely empty: no text, no letters, no icon. " + LOOK + "Fully transparent background, no watermark."},
  "leopard": {"size": "1024x1024", "clear": False, "refs": ["style-logo.webp"], "prompt":
    "A seamless repeating texture, flat and seen straight from the front: sparkling fine-grained glitter fabric with a tone-on-tone leopard pattern. The ground is medium hot-pink glitter, the leopard rosettes are deeper magenta-pink glitter, soft edged, irregular, evenly scattered, each about one ninth of the picture width. Tiny white glints everywhere, exactly like the glitter plate of the sign in image 1. "
    "Perfectly even brightness and colour from edge to edge, no vignette, no folds, no shadows, no objects, no text. The left edge continues into the right edge and the top edge continues into the bottom edge."},
}
def multipart(fields, files):
    b = uuid.uuid4().hex; out = []
    for k, v in fields.items(): out.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for i, path in enumerate(files): out.append(f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="ref{i + 1}.webp"\r\nContent-Type: image/webp\r\n\r\n'.encode() + Path(path).read_bytes() + b"\r\n")
    return b"".join(out) + f"--{b}--\r\n".encode(), f"multipart/form-data; boundary={b}"
def run(name):
    job = JOBS[name]
    fields = {"model": MODEL, "prompt": job["prompt"], "size": job["size"], "quality": "high", "n": "1", "output_format": "png", "background": "transparent" if job["clear"] else "opaque"}
    body, ctype = multipart(fields, [HERE / "refs" / r for r in job["refs"]])
    req = urllib.request.Request("https://api.openai.com/v1/images/edits", data=body, headers={"Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', 'sk-proxy')}", "Content-Type": ctype})
    try: res = json.load(urllib.request.urlopen(req, timeout=560))
    except urllib.error.HTTPError as e: return f"{name}: HTTP {e.code} {e.read()[:500]!r}"
    out = HERE / "originals" / f"{name}-new.png"; out.write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
    return f"{out}"
if __name__ == "__main__":
    if not sys.argv[1:] or set(sys.argv[1:]) - set(JOBS): sys.exit("id: " + " ".join(JOBS))
    with cf.ThreadPoolExecutor(6) as pool:
        for line in pool.map(run, sys.argv[1:]): print(line, flush=True)
