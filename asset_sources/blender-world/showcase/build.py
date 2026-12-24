"""Rebuild the standalone Japanese artbook. Python standard library only.
python build.py [path/to/remake] [path/to/EN-CODE-atelier.html]
"""

from pathlib import Path
import base64, json, re, sys, struct

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / "remake"
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("EN-CODE-atelier.html")
data = {}


def asset(key, source, kind="image/webp"):
    raw = (root / source).read_bytes()
    if len(raw) < 200 or raw.startswith(b"version https://git-lfs"):
        raise ValueError(f"Missing asset {source}")
    data[key] = "data:" + kind + ";base64," + base64.b64encode(raw).decode()
    return raw


def jsconstant(path, key):
    raw = (root / path).read_text()
    val = re.search(r"const\s+" + key + r"\s*=\s*(.+?);", raw, re.S).group(1)
    return re.sub(r",(\s*[\]}])", r"\1", re.sub(r"//[^\n]*", "", val))


sections = json.loads(jsconstant("js/scenes/atelier.js", "shelves"))
core = "js/core/atelier.js"
movies = json.loads(re.search(r"\[(.+?)\]", jsconstant(core, "clips"), re.S).group(0))
layers = json.loads(re.sub(r"(\w+)\s*:", r'"\1":', jsconstant(core, "haze")))
tips = []
for person, suffix, title in re.findall(
    r'(\w+):\s*\[\["(\w+)",\s*"([^"]+)"\]\]', jsconstant("js/core/tool-skins.js", "bondNames")
):
    key = f"bond_{person}_{suffix}"
    tips.append([key, title])
    asset(key, f"img/mouthpieces/{key}.webp")
assert len(tips) == 19, len(tips)


def ratio(raw):
    if raw[12:16] == b"VP8X":
        return (1 + int.from_bytes(raw[24:27], "little")) / (1 + int.from_bytes(raw[27:30], "little"))
    if raw[12:16] == b"VP8L":
        wh = int.from_bytes(raw[21:25], "little")
        return ((wh & 16383) + 1) / (((wh >> 14) & 16383) + 1)
    w, h = struct.unpack("<HH", raw[26:30])
    return (w & 16383) / (h & 16383)


steps = ["tonari-closed", "tonari-lit1", "tonari-lit2"]
ids = [work[0] for section, works in sections for work in works]
assert len(set(ids)) == len(ids)
ratios = {}
for key in sorted(set(ids + steps + list(layers.values())) - {"lights"}):
    ratios[key] = round(ratio(asset(key, f"img/atelier/{key}.webp")), 5)
for key in movies:
    asset("film-" + key, f"media/atelier/{key}.mp4", "video/mp4")
fonts = ""
for f, license, family, weight in [
    ("NotoSansJP-Medium", "OFL-NotoSansJP", "Suien", 500),
    ("ZenOldMincho-Name-Bold", "ZenOldMincho-Name-OFL", "SuienSerif", 700),
]:
    asset(f, "fonts/" + f + ".woff2", "font/woff2")
    fonts += "/*\n" + (root / "fonts" / (license + ".txt")).read_text().replace("*/", "* /") + "\n*/\n"
    fonts += (
        "@font-face{font-family:"
        + family
        + ";src:url("
        + data.pop(f)
        + ') format("woff2");font-weight:'
        + str(weight)
        + ";font-display:swap}\n"
    )
notes = {
    "tonari-dusk": "窓ぎわの緑のソファに、西日が届く。カウンターには、まだ飲みかけの一杯。",
    "lights": "ひとつ、ふたつ。ランプがともると、店の奥にもう一つの席が見えてくる。",
    "tonari-lamp": "赤、青、緑。小さなガラスのひし形をたどると、ランプをぐるりと一周できる。",
    "tonari-counter": "ベルを鳴らす人と、呼ばれて顔を上げる人。今度は、はじめの側から。",
    "tonari-day": "明るい時間に見ると、いつもの席の色まで少し違って見える。",
    "tonari-rain": "通り雨がやむまで、窓の向こうを眺めていよう。",
    "tonari-night": "外が暗くなるほど、ランプの色が濃くなる。今夜はどこに座ろうか。",
    "tonari-closed": "誰もいない店に、明日もまた同じ席が待っている。",
    "tsumugi": "画面に走ったひびのそばで、つむぎの描いた猫が目を閉じている。",
    "sumi": "使い込んだ木の箱に、金具と革の留め具。名札にはいつもの店名がある。",
    "naru": "泡立て器のしるしが入ったノート。ページの間から、赤いしおりがのぞく。",
    "adam": "赤い林檎をひと吹き。棚の奥まで赤と緑の林檎が並ぶ、アダムの小さな楽園。",
    "minto": "喫茶店の頃から大切に取ってあったコースター。色あせたカップの絵に、薄い輪染みが残っている。",
    "ageha": "キラキラの縁取りも、くまのストラップも、折りたたんで持ち歩ける。",
    "steve": "赤いつまみをひと回し。レシピカードの余白には、レモンの絵が添えてある。",
    "volk": "目盛りを追う針と、小数点まで刻む表示。ノートには何度と記すだろう。",
    "robot": "二つのファンの間を、赤と青の配線が走る。中央にはひときわ明るい青い目。",
    "sign-tonari": "木の看板の上に、店の中とおそろいのランプ。遠くからもここだとわかる。",
    "sign-eden": "赤い光で描いた林檎に、緑の葉が一枚。下には小さく DOUBLE APPLE の文字。",
    "sign-minto": "ミント色の額縁をぐるりと囲む電球。てっぺんのアイスには、さくらんぼも。",
    "sign-ageha": "パールの列にハートと花を散らして。大きなリボンの真ん中には、くまの顔。",
    "sign-kanzaki": "黒い木肌に、金の三文字。両側の提灯が、文字の厚みに影を落とす。",
    "sign-kuraudo": "黒い鉄の輪に絡む、二房の赤い薔薇。店名の最後は、小さな句点まで。",
    "journal": "革の表紙には、店の名とはじめの名前。赤いしおりが、今日の続きを指している。",
    "cards": "紙の色も、文字の形も、店ごとに違う。重ねておいても、端から見分けがつく。",
    "samples": "一番はレモン、二番は林檎。番号順に小瓶をたどって、六番の薔薇まで。",
    "receipt": "クリップを外して紙をめくる前に、いちばん下の小さな挨拶が目に入る。",
    "pass": "王冠のしるしが入った選手証。首にかけると、いよいよ出番だ。",
    "trophies": "カップの足元に、色違いのメダル。金にも銀にも、同じ王冠が刻まれている。",
    "mouthpieces": "仲間の顔が浮かぶ、十九本のマウスピース。一本ずつ選ぶと、大きく見られます。",
    "equipment": "旅の前に開く、四つに仕切られたケース。明日の一台に何を詰めていこう。",
    "desk-1": "今日もノートを開く。ランプの下に、はじめの小さな練習場がある。",
    "desk-2": "大会から帰ってきた日の机。練習していた頃と、何が変わっただろう。",
    "desk-3": "旅先で手にしたものが、いつもの机に少しずつなじんでいく。",
    "city-1": "商店街の入り口で招き猫が手を上げる。観音堂のすぐ隣に、tonari の看板。",
    "city-2": "高架の向こうで銭湯の煙突が湯気を吐く。屋根の上の柚子も見つけられるだろうか。",
    "city-3": "赤れんがの駅舎から、池の中のお堂まで。木造の店先には mukai の文字がある。",
    "city-4": "旧市街と高層ビルの間を小舟が行き交う。橋を渡った先には、大会のにぎわい。",
    "figures": "上の段にスミさん、なる、あげは。下の段には林檎を掲げたアダム、はじめ、みんと。",
    "train": "窓枠に切り取られた景色が、たちまち後ろへ流れていく。",
    "phone": "夜の机で、ふいに光る画面。誰からだろう。",
    "page": "紙の端が浮くと、一日の記録が次の一枚に隠れる。",
    "ice": "グラスの中で氷が動く。光の反射まで、ほんの少し揺れる。",
    "receipt-roll": "会計を済ませると、小さな紙が顔を出す。",
    "vote": "次の一票が、勝負の行方を決める。",
    "sign": "一日の終わりを告げる、店先の小さな合図。",
    "light": "ランプの光に差しかかると、煙の輪郭が一瞬だけ浮かび上がる。",
    "swirl": "冷たいグラスのそばで、煙がゆっくり向きを変える。",
    "floor": "足元に残った煙が、床をかすめてほどけていく。",
}
payload = dict(
    sections=sections,
    movies=movies,
    layers=layers,
    steps=steps,
    tips=tips,
    ratios=ratios,
    notes=notes,
    assets=data,
)
template = Path(__file__).with_name("reader.html").read_text()
out.write_text(
    template.replace("/*FONTS*/", fonts).replace(
        "/*DATA*/", json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    )
)
print(out, out.stat().st_size, "bytes", len(ids), "plates", len(movies), "clips", len(tips), "gifts")
