"""待機画面の見出し用の書体を作る。Mochiy Pop One（SIL OFL 1.1）から、かな・英数の全部と、画面に出る漢字・記号だけを取り出す。
使い方: python build_font.py <Mochiy Pop One の woff2 があるフォルダ> <出力.woff2>"""
import os, sys, tempfile
from fontTools import merge, subset
from fontTools.ttLib import TTFont

SRC, OUT = sys.argv[1:3]
KANA = "".join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FB), 0x30FC]))
LATIN = "".join(map(chr, range(0x20, 0x7F)))
# 題名（ch2-purikura.js）・見出し・ボタンに出る漢字。文を変えて足りなくなったら、ここへ足して作り直す
KANJI = "一二三人今日初挑戦盛背景見本撮影完成画面回円料金描受取戻"
MARKS = "＆！？、。・…（）「」～♡♥♪"

want = dict.fromkeys(LATIN + KANA + KANJI + MARKS)
files = sorted(os.listdir(SRC), key=lambda f: ("japanese" not in f, "latin" not in f, f))  # まとまった2つを先に使う
parts, left = [], set(map(ord, want))
with tempfile.TemporaryDirectory() as tmp:
    for name in files:
        if not name.endswith(".woff2") or not left: continue
        font = TTFont(f"{SRC}/{name}"); hit = left & set(font.getBestCmap())
        if not hit: continue
        left -= hit
        o = subset.Options(); o.layout_features = []; o.hinting = False; o.name_IDs = [0, 1, 2, 4, 6, 13, 14]
        s = subset.Subsetter(o); s.populate(unicodes=hit); s.subset(font)
        font.flavor = None; path = f"{tmp}/{len(parts)}.ttf"; font.save(path); parts.append(path); print(name, len(hit), "字")
    font = merge.Merger().merge(parts)
font.flavor = "woff2"; font.save(OUT)
print(OUT, os.path.getsize(OUT), "bytes / 書体に無い字:", "".join(map(chr, sorted(left))) or "なし")
