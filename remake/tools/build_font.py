"""リメイク版の本文フォント（Noto Sans JP）を、ゲームで使う文字に絞って woff2 にする。

使い方:
    pip install fonttools brotli uharfbuzz
    python3 remake/tools/build_font.py <元フォントのあるフォルダ>
      （フォルダに NotoSansJP[wght].ttf（可変フォント）と、補完用の
        ZenKakuGothicNew-Bold.ttf を置く。
        入手元: https://github.com/google/fonts/tree/main/ofl/notosansjp ・
                https://github.com/google/fonts/tree/main/ofl/zenkakugothicnew
                いずれも SIL OFL 1.1）

起動用の部分書体だけを作り直す: python3 remake/tools/build_font.py --title
最初の場面と地図の部分書体だけを作り直す: python3 remake/tools/build_font.py --core
水煙VSの部分書体だけを作り直す: python3 remake/tools/build_font.py --versus
  （CSS の unicode-range も書き直すので、続けて build_css_bundles.py を流す）

収録する文字 = 同梱済みサブセットが持っていた字種（安全集合として引き継ぐ）
               ＋ data/ と remake/ に実際に出てくる全文字。
Noto Sans JP が持たない字（キリル文字など、ヴォルクのロシア語で使う）は、
以前の本文フォントだった Zen Kaku Gothic New から字形を補い、別ファイルの
補完フェイスとして CSS の unicode-range で割り当てる
（端末のフォールバックに頼ると機種で見た目が変わるため）。
Bold は 600〜900 の範囲を残し、本編では全部の太さをこれで受ける（400・500 の指定は 600 で出る）。
Medium は字形を 600 に固定した版で、起動用の Title-Medium の元と、道具・見本のページで使う。
"""
import json
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "remake" / "fonts"
WEIGHTS = (("Medium", 600), ("Bold", (600, 700, 900)))
FEATURES = ["kern", "liga", "ccmp", "locl", "mark", "mkmk"]
# Noto Sans JP に無いことが分かっている字（℃・記号・キリル）。実際の補完は
# サブセット後の欠けを計算して行うため、この一覧は保証対象の明示用。
SUPPLEMENT = [
    0x0412, 0x0414, 0x0416, 0x0422, 0x0434, 0x0435, 0x0437, 0x0438, 0x0439,
    0x043B, 0x043C, 0x043D, 0x043E, 0x0441, 0x0442, 0x0445, 0x0447, 0x044B,
    0x044C, 0x2103, 0x2208, 0x221E, 0x2252, 0x2261, 0x2266, 0x226B, 0x2500,
    0x2501, 0x25EF, 0xFF1C, 0xFF1E, 0xFF3E, 0xFF40, 0xFF5C, 0xFF61,
]


def used_chars():
    chars = set()
    for base, exts in ((ROOT / "data", ("*.json",)), (ROOT / "remake", ("*.js", "*.json", "*.html", "*.css"))):
        for ext in exts:
            for p in base.rglob(ext):
                chars.update(p.read_text(encoding="utf-8", errors="ignore"))
    return chars


def subset_font(src_path, unicodes, out_path):
    # Noto Sans JP の cmap format 14（異体字セレクタ）があると fontTools の
    # subset が落ちるため、事前に取り除く（ゲームでは異体字セレクタを使わない）
    probe = TTFont(str(src_path))
    if "cmap" in probe and any(t.format == 14 for t in probe["cmap"].tables):
        probe["cmap"].tables = [t for t in probe["cmap"].tables if t.format != 14]
        stripped = Path(str(src_path) + ".nouvs")
        probe.save(str(stripped))
        src_path = stripped
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = FEATURES
    opts.hinting = False
    opts.desubroutinize = True
    # 可変フォント由来の HVAR 等が残ると Merger が VarStore で落ちるため落とす
    opts.drop_tables += ["HVAR", "VVAR", "MVAR", "STAT"]
    font = subset.load_font(str(src_path), opts)
    # fontTools 4.68 では Noto Sans JP に対して unicodes 指定の closure が
    # 落ちるため、cmap から引いたグリフ名で populate する
    src_cmap = TTFont(str(src_path)).getBestCmap()
    sub = subset.Subsetter(opts)
    sub.populate(glyphs=[src_cmap[c] for c in sorted(unicodes) if c in src_cmap])
    sub.subset(font)
    subset.save_font(font, str(out_path), opts)
    return TTFont(str(out_path)).getBestCmap()


def shown_text(source):
    """HTML・JS からコメントを除く（行頭の //・/* */・<!-- -->）。"""
    source = re.sub(r"<!--.*?-->|/\*.*?\*/", "", source, flags=re.S)
    return re.sub(r"(?m)(^|\s)//.*$", "", source)


def build_title_fonts():
    """起動画面（フレーバー紹介）とタイトルで画面に出す文字。

    1字でも足りないと、起動中に本文用の Bold（700KB台）を丸ごと取りに行く（#6012）。
    紹介文（loading-flavors.js）を足したら作り直す。ロード漫画の書体は本文用なので入れない。
    コメントだけの字は入れない。未収録の文字は CSS で元の同書体へ戻る。
    Bold は、この2画面で使う太さ（700）だけにする。Medium を使うのは読み込みの案内（.loading-status）と失敗の知らせだけ。
    """
    boot = ["index.html", "js/core/loading.js"]
    title = ["js/scenes/title.js", "js/scenes/saves.js", "js/core/loading-flavors.js", "js/core/loading-flavor-view.js",
             "js/looks/vertical/title.js", "js/core/chapter-clock.js", "js/main.js"]
    texts = lambda paths: "".join(shown_text((OUT.parent / rel).read_text(encoding="utf-8")) for rel in paths)
    medium = set(map(ord, texts(boot))) | set(range(32, 127))
    subset_font(OUT / "NotoSansJP-Medium.woff2", medium, OUT / "Title-Medium.woff2")
    bold = medium | set(map(ord, texts(title))) | set(range(0x3041, 0x3100))
    fixed = OUT / ".title-700.ttf"
    try:
        font = TTFont(str(OUT / "NotoSansJP-Bold.woff2"))
        font.flavor = None
        instantiateVariableFont(font, {"wght": 700}, inplace=True)
        font.save(str(fixed))
        subset_font(fixed, bold, OUT / "Title-Bold.woff2")
    finally:
        fixed.unlink(missing_ok=True)


# 最初の場面（コールドオープンと第1章の幕開け）と、どの章でも「つづきから」で最初に出る地図の字。
OPENING = ("ch1_cold_open", "ch1_opening")
MAP_SOURCES = [
    "js/daily/spots.js", "js/daily/map.js", "js/daily/map-reveals.js", "js/daily/spot-access.js", "js/daily/spot-people.js",
    "js/chapters/ch2-city-data.js", "js/chapters/ch3-map.js", "js/chapters/ch3-map-model.js", "js/chapters/ch4-map-model.js",
    "js/looks/vertical/map.js", "js/looks/vertical/hud.js", "js/looks/vertical/frame.js",
]
SCREEN_SOURCES = MAP_SOURCES + [
    "js/daily/hud.js", "js/daily/spot-hours.js", "js/daily/station-travel.js", "js/daily/weather.js", "js/daily/calendar.js",
    "js/core/ui.js", "js/core/loading.js", "js/vn/engine.js",
]
# 半角カナの濁点・半濁点（U+FF9E・FF9F）は前の字と1組で描かれるので、分けると端末の書体になる。半角カナごと入れる。
KANA_AND_SIGNS = set(range(0x20, 0x7F)) | set(range(0x3000, 0x3100)) | set(range(0xFF01, 0xFFA0)) | set(map(
    ord, "¥·×÷‐–—―‘’“”•‥…※‹›℃←↑→↓↔−①②③④⑤⑥ⓘ─━▱■□▲△▶▷▼▽◀◆◇○◎●★☆⚠♡♥♪￥"))


def json_text(value):
    """JSON の値に出てくる文字を全部つなげる。"""
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        value = value.values()
    return "".join(map(json_text, value)) if isinstance(value, (list, type({}.values()))) else ""


def css_ranges(codes, invert=False):
    """文字コードの集合を unicode-range の書き方にする。invert は、それ以外の全部。"""
    runs = []
    for code in sorted(codes):
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    if invert:
        edges = [-1, *(c for run in runs for c in run), 0x110000]
        runs = [[edges[i] + 1, edges[i + 1] - 1] for i in range(0, len(edges), 2) if edges[i] + 1 < edges[i + 1]]
    return ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


# 審査員データ（ゲームの中の枠に出す別ページ）も、同じファイルを同じ割り当てで使う。
JUDGE_PAGE = "judge-introduction-preview.css"


def set_unicode_range(css_names, family, font_file, ranges):
    """CSS の @font-face（family と font_file が合う、各ファイルに1つ）の unicode-range を書き替える。"""
    for css_name in css_names:
        path = OUT.parent / "css" / css_name
        css = path.read_text(encoding="utf-8")
        hits = [m for m in re.finditer(r"@font-face\s*\{[^}]*\}", css) if family in m[0] and f"/{font_file}?" in m[0]]
        if len(hits) != 1:
            raise SystemExit(f"{css_name}: {family} の {font_file} の @font-face が {len(hits)} 個ある")
        rule = re.sub(r"unicode-range:[^;]*;", f"unicode-range: {ranges};", hits[0][0])
        path.write_text(css[:hits[0].start()] + rule + css[hits[0].end():], encoding="utf-8")


def build_core_fonts():
    """会話と地図の書体（1つ約700KB）を、最初の場面と地図で要る字だけの小さい書体と、全部入りに分けて割り当てる。

    遅い回線では、全部入りが届くまで最初の台詞と地図の字が出なかった（#6012）。小さい方に無い字が画面に出る時だけ
    全部入りも読む（残りは core/vn-fonts.js が裏で読む）。台詞や地名を足した後に作り直さなくても、字は欠けない。遅くなるだけ。
    """
    read = lambda paths: "".join(shown_text((OUT.parent / rel).read_text(encoding="utf-8")) for rel in paths)
    scenes = {}
    for path in (ROOT / "data" / "dialogue").glob("*.json"):
        for scene in json.loads(path.read_text(encoding="utf-8")).get("dialogues", []):
            scenes[scene["dialogue_id"]] = scene["lines"]
    opening = json_text([[line.get("text") for line in scenes[name]] for name in OPENING])
    poems = json_text([[line.get("text") for line in lines] for name, lines in scenes.items() if name.startswith("poem_ch")])
    names = "".join(c["name"] for c in json.loads((ROOT / "data" / "characters.json").read_text(encoding="utf-8")))
    jobs = [
        (("base.css", JUDGE_PAGE), "Suien Gothic", "NotoSansJP-Bold.woff2", "NotoSansJP-Core.woff2", names + opening + read(SCREEN_SOURCES)),
        (("vn-lounge.css", JUDGE_PAGE), "Suien Name", "ZenOldMincho-Name-Bold.woff2", "ZenOldMincho-Name-Core.woff2", names + read(MAP_SOURCES)),
        (("vn-composition.css",), "Suien Blue Mincho", "ZenOldMincho-Blue-Regular.woff2", "ZenOldMincho-Poem.woff2",
         poems + "日当合計円"),  # 給料袋の合計（tonari-floor.css）
    ]
    for css_names, family, whole, core, text in jobs:
        available = set(TTFont(str(OUT / whole)).getBestCmap())
        codes = (set(map(ord, text)) | KANA_AND_SIGNS) & available
        subset_font(OUT / whole, codes, OUT / core)
        set_unicode_range(css_names, family, whole, css_ranges(codes, invert=True))
        set_unicode_range(css_names, family, core, css_ranges(codes))
        print(f"{core}: {len(codes)} 字 {(OUT / core).stat().st_size // 1024} KB")


# 水煙VS（versus.html）で最初の会話から結果までに出る字の元。本編と共用の作業台・投票・審査員紹介を含む。
VERSUS_SOURCES = [
    "versus.html", "js/versus/*.js", "js/looks/vertical/craft/*.js", "js/daily/rival-vote-show.js", "js/chapters/battle-versus.js",
    "js/judge-introduction-preview.js", *(f"js/craft/{name}.js" for name in (
        "session", "steps", "holes", "heat", "common", "practice", "feedback", "rank-hud", "cumulative-rank", "pull", "judge-guide",
        "tournament-show", "bench-ui", "water-view", "steam", "equipment-style")),
]
# 名前の明朝（Suien Name）で出すのは、開幕と決着の名乗り・作業台の数字まわり・審査員データの名前と見出しだけ。
VERSUS_SERIF_SOURCES = ["js/versus/rules.js", "js/chapters/battle-versus.js"]


def build_versus_fonts():
    """水煙VS用。小さい書体（Core）に無い字だけを足す書体と、予告の見出しの明朝。

    Core に無い字がタイトルに1つでもあると、全部入り（約720KB）を最初に読んでいた（#6113 の9）。
    ここに無い字も、出る時に全部入りから読むので欠けない。台詞を足したら作り直すと、また読まずに済む。
    """
    files = lambda patterns: "".join(shown_text(path.read_text(encoding="utf-8"))
                                     for pattern in patterns for path in sorted(OUT.parent.glob(pattern)))
    whole = OUT / "NotoSansJP-Bold.woff2"
    codes = (set(map(ord, files(VERSUS_SOURCES))) & set(TTFont(str(whole)).getBestCmap())
             - set(TTFont(str(OUT / "NotoSansJP-Core.woff2")).getBestCmap()))
    subset_font(whole, codes, OUT / "NotoSansJP-Versus.woff2")
    set_unicode_range(("versus.css", JUDGE_PAGE), "Suien Gothic", "NotoSansJP-Versus.woff2", css_ranges(codes))
    serif = OUT / "ZenOldMincho-Name-Bold.woff2"
    # 審査席に座るのは、店番の客（tonari）と guests.js の人。
    judges = (files(["previews/portrait-stage/mob-art.mjs"]).split("tonari: portraits", 1)[1].split("}),", 1)[0]
              + "".join(re.findall(r'name: "([^"]+)"', files(["js/versus/guests.js"]))) + "属性の好き度技術の重み")
    names = ((set(map(ord, files(VERSUS_SERIF_SOURCES) + judges + "秒提供")) & set(TTFont(str(serif)).getBestCmap()))
             - set(TTFont(str(OUT / "ZenOldMincho-Name-Core.woff2")).getBestCmap()))
    subset_font(serif, names, OUT / "ZenOldMincho-Versus.woff2")
    set_unicode_range(("versus.css", JUDGE_PAGE), "Suien Name", "ZenOldMincho-Versus.woff2", css_ranges(names))
    reel = (set(map(ord, files(["js/versus/trailer.js"]))) | set(range(0x20, 0x7F))) & set(TTFont(str(serif)).getBestCmap())
    subset_font(serif, reel, OUT / "ZenOldMincho-Reel.woff2")
    for name, count in (("NotoSansJP-Versus.woff2", len(codes)), ("ZenOldMincho-Versus.woff2", len(names)),
                        ("ZenOldMincho-Reel.woff2", len(reel))):
        print(f"{name}: {count} 字 {(OUT / name).stat().st_size // 1024} KB")


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    base_unicodes = {ord(c) for c in used_chars()} | set(SUPPLEMENT)
    # 収録済みフォントが持つ字種は落とさない（安全集合として引き継ぐ）
    for shipped_name in ("NotoSansJP-Medium.woff2", "ShipporiMinchoB1-Medium.woff2"):
        shipped = OUT / shipped_name
        if shipped.exists():
            base_unicodes |= set(TTFont(str(shipped)).getBestCmap())
            break
    ranges = []
    tmp = OUT / ".build_font_tmp"
    tmp.mkdir(exist_ok=True)
    try:
        var_path = src / "NotoSansJP[wght].ttf"
        for name, wght in WEIGHTS:
            inst_path = tmp / f"NotoSansJP-{name}.ttf"
            vf = TTFont(str(var_path))
            instantiateVariableFont(vf, {"wght": wght}, inplace=True)
            vf.save(str(inst_path))
            sub_path = tmp / f"NotoSansJP-{name}.woff2"
            # フォントに無い字を subset へ渡すと fontTools が落ちる字種があるため、
            # 実在する字だけを渡し、欠けは下の補完で埋める
            noto_cmap = TTFont(str(inst_path)).getBestCmap()
            cmap = subset_font(inst_path, [c for c in base_unicodes if c in noto_cmap], sub_path)
            donor_path = src / "ZenKakuGothicNew-Bold.ttf"
            donor_cmap = TTFont(str(donor_path)).getBestCmap()
            missing = [c for c in sorted(base_unicodes) if c not in cmap and c in donor_cmap]
            dst = OUT / f"NotoSansJP-{name}.woff2"
            sub_path.replace(dst)
            # 補完字は合成せず、別ファイルにして CSS 側で unicode-range 付きの
            # 同名 @font-face として割り当てる（fontTools の Merger が可変フォント
            # 由来の VarStore を合成できないため）。範囲は base.css の
            # "Suien Gothic" 補完フェイスと supplement-ranges.txt に転記すること。
            if missing:
                supp_dst = OUT / f"NotoSansJP-Supp-{name}.woff2"
                subset_font(donor_path, missing, supp_dst)
                rng = ",".join(f"U+{c:04X}" for c in missing)
                ranges.append(f"{name}: {rng}\n")
            nowhere = [c for c in sorted(base_unicodes) if c not in cmap and c not in donor_cmap]
            print(f"{dst.relative_to(ROOT)}: {dst.stat().st_size // 1024} KB"
                  f"（補完 {len(missing)} 字 / どちらにも無い {len(nowhere)} 字"
                  + (": " + ",".join(f"U+{c:04X}" for c in nowhere[:20]) if nowhere else "") + "）")
        (OUT / "supplement-ranges.txt").write_text("".join(ranges), encoding="utf-8")
    finally:
        for p in tmp.iterdir():
            p.unlink()
        tmp.rmdir()


if __name__ == "__main__":
    only = sys.argv[1] if sys.argv[1:] in (["--title"], ["--core"], ["--versus"]) else ""
    if not only:
        main()
    if only in ("", "--title"):
        build_title_fonts()
    if only in ("", "--core"):
        build_core_fonts()
    if only in ("", "--versus"):  # Core に無い字を選ぶので最後に
        build_versus_fonts()
