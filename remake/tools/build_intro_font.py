"""登場カットの名前用 Zen Kaku Gothic New と一言用 Noto Sans JP を生成する。

引数なしなら Google Fonts から取得。build_font.py と同じ元フォントの
フォルダを渡すと、同梱の OFL を残してオフラインで生成する。
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote
from urllib.request import urlretrieve

from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
DEST = ROOT / "remake/fonts"


def intro_overrides(value):
    if isinstance(value, dict):
        if value.get("type") == "intro":
            yield value
        else:
            for child in value.values():
                yield from intro_overrides(child)
    elif isinstance(value, list):
        for child in value:
            yield from intro_overrides(child)


def intro_text():
    characters = json.loads((ROOT / "data/characters.json").read_text())
    names = ["？？？"]
    intros = []
    for c in characters:
        if not c.get("intro_cutin"):
            continue
        for key in ("name", "full_name", "display_name", "private_name"):
            names.append(c.get(key) or "")
        intros.extend(v for k, v in c.items() if k.startswith("intro_cutin") and v)

    for path in (ROOT / "data/dialogue").glob("*.json"):
        intros.extend(row["intro"] for row in intro_overrides(json.loads(path.read_text())) if row.get("intro"))

    for intro in intros:
        for key in ("display_name", "sub_name", "title"):
            names.append(intro.get(key) or "")
        names.append((intro.get("display_name_after") or {}).get("display_name") or "")

    # 「†」など Zen にない字と、未判明時の細い二つ名も Noto で表示できるようにする。
    names = "".join(names)
    gothic = names + "「」好きなフレーバー" + "".join(i.get("line") or "" for i in intros)
    gothic += "".join(c.get("favorite_flavor") or "" for c in characters)
    gothic += (ROOT / "remake/js/vn/intro-flavors.js").read_text()
    return names, gothic


def build(src, family, filename, text):
    path = src / filename
    font = TTFont(path, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ["*"]
    sub = subset.Subsetter(options=options)
    sub.populate(text=text)
    sub.subset(font)
    if "fvar" in font:
        # iOS Safari がデフォルトの Thin で描く場合に備え、軸を残しつつ既定を 700 に。
        font = instantiateVariableFont(font, {"wght": (100, 700, 900)})
    font.flavor = "woff2"
    out = DEST / f"{family}-Intro.woff2"
    font.save(out)
    print(f"wrote {out.name} ({out.stat().st_size} bytes)")
    return set(font.getBestCmap())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_dir", nargs="?", type=Path)
    args = parser.parse_args()
    names, gothic = intro_text()
    DEST.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        src = args.source_dir or Path(tmp)
        available = set()
        for family, filename, text in [
            ("NotoSansJP", "NotoSansJP[wght].ttf", gothic),
            ("ZenKakuGothicNew", "ZenKakuGothicNew-Bold.ttf", names),
        ]:
            if not args.source_dir:
                url = SOURCE + family.lower() + "/"
                urlretrieve(url + quote(filename), src / filename)
                license_path = DEST / f"OFL-{family}.txt"
                urlretrieve(url + "OFL.txt", license_path)
                license_path.write_text("\n".join(line.rstrip() for line in license_path.read_text().splitlines()) + "\n")
            available.update(build(src, family, filename, text))
        missing = set(map(ord, names)) - available
        if missing:
            raise SystemExit("名前用フォントにない文字: " + "".join(map(chr, sorted(missing))))


if __name__ == "__main__":
    main()
