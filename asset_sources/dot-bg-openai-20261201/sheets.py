#!/usr/bin/env python3
"""#4484 試作の比較図（実際の縦画面で撮った shots/ を、現行と候補で横に並べる）。出力は compare/。
使い方: SHOTS=<撮影先> python3 sheets.py [1|2]（1回目・2回目の試作）
"""
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
SHOTS = Path(os.environ.get("SHOTS", ROOT / "shots"))  # shoot.mjs の撮影先（コミットしない）
FONT = "/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf"
for cand in ["/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf"]:
    if Path(cand).exists():
        FONT = cand; break
font = lambda n: ImageFont.truetype(FONT, n)
CW, CH = 390, 640  # 1枚の大きさ（縦画面 390×844 の上 640 = 絵と会話の帯）
BG, FG, SUB = (14, 11, 20), (255, 255, 255), (196, 190, 210)


def shot(name):
    im = Image.open(SHOTS / f"{name}.png").convert("RGB")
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


def full_sheet(out, rows):
    """16:9 の全体（横画面・PC で見える範囲）。rows: [(見出し, 参考の元絵, 今回の絵)]"""
    pad, head, cw, ch = 16, 70, 640, 360
    c = Image.new("RGB", (pad + 2 * (cw + pad), head + len(rows) * (ch + 34 + pad)), BG)
    d = ImageDraw.Draw(c)
    d.text((pad, 14), "16:9 の全体（左: 参考に渡した元の絵／右: 今回の描き直し・2pxのマス・128色）", font=font(22), fill=FG)
    y = head
    for label, ref, new in rows:
        d.text((pad, y + 4), label, font=font(17), fill=SUB)
        for i, path in enumerate((ref, new)):
            im = Image.open(path).convert("RGB")
            im = im.resize((cw, ch), Image.Resampling.LANCZOS if i == 0 else Image.Resampling.BOX)
            c.paste(im, (pad + i * (cw + pad), y + 30))
        y += ch + 34 + pad
    c.save(ROOT / "compare" / out, optimize=True)
    print("wrote", out, c.size)


def round1():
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


def round2():
    sheet("redraw_tonari_day.png", "トナリ 昼 縦画面（2回目: 元の16:9を参考に描き直し）", "左が現行（採用中）。右が gpt-image-2.6-sunburst の描き直し（16:9 の全面・2pxセル・128色）。上は立ち絵あり、下は地の文だけ。",
          [("現行", "cur"), ("描き直し", "a")],
          [("立ち絵あり", {"cur": "cur_tonari", "a": "r_tonari"}), ("地の文だけ", {"cur": "cur_tonari_none", "a": "r_tonari_none"})])
    sheet("redraw_ageha_shop.png", "MELTY PUFF 縦画面（2回目: 元の16:9を参考に描き直し）", "左が現行。A は元の絵どおり、B は店内にプリクラを足した版。シーシャ台・フレーバー・タッパーは描いていない。",
          [("現行", "cur"), ("A 元の絵どおり", "a"), ("B プリクラあり", "b")],
          [("立ち絵あり", {"cur": "cur_ageha", "a": "r_redraw_ageha_shop_01", "b": "r_redraw_ageha_shop_purikura_01"}),
           ("地の文だけ", {"cur": "cur_ageha_none", "a": "r_redraw_ageha_shop_01_none", "b": "r_redraw_ageha_shop_purikura_01_none"})])
    sheet("redraw_cinema.png", "路地裏シネマ 縦画面（2回目: 元の16:9を参考に描き直し）", "左が現行。A は元の絵どおりの構図（スクリーンが右寄りで縦画面では右端が切れる）、B はスクリーンを左右の中央にした構図。",
          [("現行", "cur"), ("A 元の構図", "a"), ("B スクリーン中央", "b")],
          [("立ち絵あり", {"cur": "cur_cinema", "a": "r_cinema", "b": "rc_cinema"}), ("地の文だけ", {"cur": "cur_cinema_none", "a": "r_cinema_none", "b": "rc_cinema_none"})])
    sheet("redraw_cinema_screens.png", "路地裏シネマ スクリーンだけ差し替え（2回目）", "客席は同じ画素のまま、スクリーンの内側だけを貼り替え（外側の変化は0画素）。",
          [("現行", "cur"), ("A 元の構図", "a"), ("B スクリーン中央", "b")],
          [(k, {"cur": f"cur_cinema_{k}", "a": f"r_cinema_{k}", "b": f"rc_cinema_{k}"}) for k in ["space", "monster", "detective"]])
    bg = ROOT.parent.parent / "remake" / "img" / "backgrounds"
    full_sheet("redraw_full.png", [
        ("トナリ 昼", bg / "bg_tonari_inside_day.webp", ROOT / "full" / "redraw_tonari_day_01.png"),
        ("MELTY PUFF（A 元の絵どおり）", bg / "bg_ageha_shop.webp", ROOT / "full" / "redraw_ageha_shop_01.png"),
        ("MELTY PUFF（B プリクラあり）", bg / "bg_ageha_shop.webp", ROOT / "full" / "redraw_ageha_shop_purikura_01.png"),
        ("路地裏シネマ（A 元の構図）", bg / "bg_rojiura_cinema.webp", ROOT / "full" / "redraw_cinema_01.png"),
        ("路地裏シネマ（B スクリーン中央）", bg / "bg_rojiura_cinema.webp", ROOT / "full" / "redraw_cinema_centered_01.png"),
    ])


if __name__ == "__main__":
    (ROOT / "compare").mkdir(exist_ok=True)
    {"1": round1, "2": round2}[sys.argv[1] if len(sys.argv) > 1 else "2"]()
