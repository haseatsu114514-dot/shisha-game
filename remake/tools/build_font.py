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

収録する文字 = 同梱済みサブセットが持っていた字種（安全集合として引き継ぐ）
               ＋ data/ と remake/ に実際に出てくる全文字。
Noto Sans JP が持たない字（キリル文字など、ヴォルクのロシア語で使う）は、
以前の本文フォントだった Zen Kaku Gothic New から字形を補い、別ファイルの
補完フェイスとして CSS の unicode-range で割り当てる
（端末のフォールバックに頼ると機種で見た目が変わるため）。
本文と起動用の Medium はファイル名を保ち、字形は 600 に固定する。
通常UIの過去の 400・500 指定でも同じ太さになる。Bold は 600〜900 の範囲を残す。
"""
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
    if sys.argv[1:] != ["--title"]:
        main()
    build_title_fonts()
