#!/usr/bin/env python3
"""#4484 試作の比較図（実際の縦画面で撮った shots/ を、現行と候補で横に並べる）。出力は compare/。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FONT = "/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf"
for cand in ["/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf"]:
    if Path(cand).exists():
        FONT = cand; break
font = lambda n: ImageFont.truetype(FONT, n)
CW, CH = 390, 640  # 1枚の大きさ（縦画面 390×844 の上 640 = 絵と会話の帯）
BG, FG, SUB = (14, 11, 20), (255, 255, 255), (196, 190, 210)


def shot(name):
    im = Image.open(ROOT / "shots" / f"{name}.png").convert("RGB")
    return im.resize((390, round(im.height * 390 / im.width)), Image.Resampling.LANCZOS).crop((0, 0, CW, CH))


def sheet(out, title, note, cols, rows):
    """cols: [(見出し, 列の名前)], rows: [(行の見出し, {列の名前: shot名})]"""
    pad, head, rowh = 16, 96, 30
    w = pad + len(cols) * (CW + pad)
    h = head + len(rows) * (CH + rowh + pad)
    c = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(c)
    d.text((pad, 14), title, font=font(26), fill=FG)
    d.text((pad, 52), note, font=font(15), fill=SUB)
    y = head
    for label, names in rows:
        d.text((pad, y + 4), label, font=font(17), fill=SUB)
        for i, (cap, key) in enumerate(cols):
            x = pad + i * (CW + pad)
            if names.get(key):
                c.paste(shot(names[key]), (x, y + rowh))
            d.text((x + 150, y + 4), cap, font=font(17), fill=FG)
        y += CH + rowh + pad
    (ROOT / "compare").mkdir(exist_ok=True)
    c.save(ROOT / "compare" / out, optimize=True)
    print("wrote", out, c.size)


sheet("tonari_day.png", "トナリ 昼（bg_tonari_inside_day）縦画面", "左が現行（採用中）。案A・案Bは今回の新規描き起こし（パターンB: 2pxセル・128色）。上は立ち絵あり、下は地の文だけ。",
      [("現行", "cur"), ("案A", "a"), ("案B", "b")],
      [("立ち絵あり", {"cur": "cur_tonari_day", "a": "tonari_day_v3_01", "b": "tonari_day_v3_02"}),
       ("地の文だけ", {"cur": "cur_tonari_day_none", "a": "tonari_day_v3_01_none", "b": "tonari_day_v3_02_none"})])
sheet("ageha_shop.png", "MELTY PUFF（bg_ageha_shop）縦画面", "左が現行。案A・案B・案Cは今回の新規描き起こし。入口のプリクラ（入り込み式のブース）・豹柄ソファ・レジ・商店街の窓。",
      [("現行", "cur"), ("案A", "a"), ("案B", "b"), ("案C", "c")],
      [("立ち絵あり", {"cur": "cur_ageha_shop", "a": "ageha_shop_v2_01", "b": "ageha_shop_v2_02", "c": "ageha_shop_02"}),
       ("地の文だけ", {"cur": "cur_ageha_shop_none", "a": "ageha_shop_v2_01_none", "b": "ageha_shop_v2_02_none", "c": "ageha_shop_02_none"})])
sheet("cinema.png", "路地裏シネマ（bg_rojiura_cinema）縦画面", "左が現行。案A・案Bは今回の新規描き起こし。映写幕（黒い縁取り）・低い舞台・8列ほどの客席・傷んだ壁。",
      [("現行", "cur"), ("案A", "a"), ("案B", "b")],
      [("立ち絵あり", {"cur": "cur_cinema", "a": "cinema_01", "b": "cinema_02"}),
       ("地の文だけ", {"cur": "cur_cinema_none", "a": "cinema_01_none", "b": "cinema_02_none"})])
sheet("cinema_screens.png", "路地裏シネマ スクリーンだけ差し替え（宇宙・怪獣・探偵）", "客席は同じ画素のまま、スクリーンの内側だけを貼り替え（外側の変化は0画素）。",
      [("現行", "cur"), ("案A", "a"), ("案B", "b")],
      [(k, {"cur": f"cur_cinema_{k}", "a": f"cinema_01_{k}", "b": f"cinema_02_{k}"}) for k in ["space", "monster", "detective"]])
