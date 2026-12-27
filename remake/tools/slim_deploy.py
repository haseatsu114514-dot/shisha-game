#!/usr/bin/env python3
"""公開用に組んだ _site/ から、ゲームが読まないファイルを外す（GitHub Pages の配備が呼ぶ）。

Pages の公開物は 1GB までが目安で、2026-11 に約1.5GB になり警告が出ていた。
Blender 立ち絵を配信用 WebP に変換し、次を公開物から外す（リポジトリのファイルはそのまま）。

1. 表示用ファイルが別にある原画と重複画像（assets/ 側）。
   ゲームは remake/data/manifest.json の "webp" に載った画像を remake/img/ の WebP で表示し、
   元の PNG は読まない（js/core/data.js の img() など）。ただし、コード・データ・ページが
   assets/ の URL を直接書いている画像は残す（下の「直接の参照」）
   manifest 外の UI は UI_SOURCE_DIRS 直下の同名ファイルと UI_EXPORTS に列挙した原画だけを対象にする。
2. remake/test/ と remake/tools/（開発用。ゲームからもプレビューからも読まない）

直接の参照: 公開物の JS・CSS・HTML・JSON の文字列に出てくる "assets/…" を集め、
街歩きの昼夜の二択以外の ${…} は何にでも合う形にして、合った画像は外さない。WebP の有無を見てから assets/ を読む
決まった場所（WEBP_AWARE）だけは、その文字列を数えない。決まった場所が WebP を見なくなったら
remake/test/slim_deploy.mjs が落ちる。迷う書き方は「残す」側に倒れる（外しすぎて絵が消えることはない）。

  python3 remake/tools/slim_deploy.py _site
"""
import argparse
import json
import re
import shutil
import sys
from pathlib import Path

# 公開物の中で、assets/ を直接書くが WebP の一覧を先に見る場所（ファイル, 文字列）。
# ここに足すときは、その場所が manifest の webp を見てから assets/ を読むことを確かめる。
WEBP_AWARE = {
    ("remake/js/core/data.js", "`${ROOT}assets/${rel}`"),
    ("remake/js/core/portrait-resolver.js", "`../../../assets/${portrait.rel}`"),
    ("remake/js/core/venue-host.js", '"../../../assets/"'),
}
# 絵の名前を引数で受け取る場所。${file} を何にでも合う形にせず、実際の引数だけを残す
ARGUMENT_SITES = {
    ("remake/js/daily/facility-icons.js", "`../../../assets/ui/${file}`"): (r"single\(\s*'([^']+)'", "ui/"),
}
# JSON の中で、値が GitHub へのリンクとして出るだけ（公開物から読まない）の項目。
# 表題CGの選別ツールは sources・prompts・references[].path を sourceUrl() で GitHub に向け、
# history は文字として出すだけ。画面に読むのは image・thumbnail・references[].url（tools/title-review/app.js）
LINK_ONLY_KEYS = {
    "tools/title-review/catalog.json": {"sources", "prompts", "history", "path"},
}
TEXT_SUFFIXES = {".js", ".mjs", ".css", ".html", ".json"}
SKIP_TEXT = {"remake/data/manifest.json"}
DEV_ONLY = ["remake/test", "remake/tools", "remake/previews/ember-board"]
LITERAL = re.compile(r'`[^`]*`|"[^"\n]*"|\'[^\'\n]*\'|url\(\s*[^\'")\s][^)]*\)')


def without_link_only(text: str, keys: set) -> str:
    """JSON から、リンクとして出すだけの項目を除いた文字列（読めなければそのまま＝残す側）"""

    def walk(value):
        if isinstance(value, dict):
            return {k: walk(v) for k, v in value.items() if k not in keys}
        if isinstance(value, list):
            return [walk(v) for v in value]
        return value

    try:
        return json.dumps(walk(json.loads(text)), ensure_ascii=False)
    except ValueError:
        return text


def served_texts(site: Path):
    for path in sorted(site.rglob("*")):
        rel = path.relative_to(site).as_posix()
        if rel.startswith("assets/") or any(rel.startswith(d + "/") for d in DEV_ONLY):
            continue  # 開発用フォルダの中の assets/ の書き方は「直接の参照」に数えない
        # 生成バンドル（js/bundle・公開時の js-<版>/bundle）は js/ の写し。
        # 同じ文字列をここで数えると WEBP_AWARE の場所判定が外れる
        # （css/*/bundle.css は対象外）。
        parts = Path(rel).parts
        if len(parts) >= 3 and parts[0] == "remake" and (parts[1] == "js" or parts[1].startswith("js-")) and parts[2] == "bundle":
            continue
        if path.is_file() and path.suffix in TEXT_SUFFIXES and rel not in SKIP_TEXT:
            text = path.read_text(encoding="utf-8", errors="replace")
            yield rel, without_link_only(text, LINK_ONLY_KEYS[rel]) if rel in LINK_ONLY_KEYS else text


def direct_reference_patterns(site: Path) -> list:
    """公開物の中の "assets/…" の書き方 → assets/ からの相対パスに合う正規表現（前方一致）"""
    patterns = []
    for rel, text in served_texts(site):
        # js-<版>/ は js/ の写し（stamp_deploy.py）。同じ場所として扱う
        source = re.sub(r"^remake/js-[0-9A-Za-z_-]+/", "remake/js/", rel)
        for literal in LITERAL.findall(text):
            if "assets/" not in literal or "res://assets/" in literal:
                continue
            if (source, literal) in WEBP_AWARE:
                continue
            if (source, literal) in ARGUMENT_SITES:
                arg, prefix = ARGUMENT_SITES[(source, literal)]
                patterns += [re.compile("^" + re.escape(prefix + name) + "$") for name in re.findall(arg, text)]
                continue
            rest = literal.split("assets/", 1)[1].rstrip("`\"')")
            # 街歩きは横長の昼・夜の二択。ここを .* にすると本編の正方形（tall_）まで残る。
            # 式が変わった場合や、別の箇所からの参照には従来どおりワイルドカードを使う。
            if source == "experiments/proto/street/street.js" and rest == 'backgrounds/bg_osu_map_${NIGHT ? "night" : "day"}.png':
                patterns.append(re.compile(r"^backgrounds/bg_osu_map_(?:night|day)\.png$"))
                continue
            pieces = re.split(r"\$\{.*?\}", rest)
            patterns.append(re.compile("^" + ".*".join(re.escape(p) for p in pieces)))
    return patterns


# 各画面の JS・CSS が直接 WebP を指定する場所。新しいサブフォルダは自動で含めない。
UI_SOURCE_DIRS = (
    "ichidai/card", "ichidai/back", "ichidai/table", "trpg", "axe_throw", "tetsuko",
    "craft-night", "craft-glass", "craft-paper", "craft-rank", "craft-stage",
    "tournament-show", "paper", "lounge", "neo", "chapters", "transitions/train",
    "ichidai/skin-a", "ichidai/skin-b", "camel_race", "camel_race/ui", "camel_race/world",
    "desert_ride", "desert_ride_result",
)


# 名前や形式が異なる原画。切り出した表示用ファイルが全て揃っている場合だけ外す。
FACILITIES = tuple(f"assets/ui/map-facilities-{name}.webp" for name in ("home", "kannondo", "kohaku"))
DIALOGUE = tuple(f"remake/img/ui/vn-lounge/{name}.svg" for name in ("dialogue", "controls", "narration"))
UI_EXPORTS = {
    "ui/map-facilities-579.png": FACILITIES,
    "ui/map-facilities-579.webp": FACILITIES,
    "ui/vn-lounge/approved-reference.png": DIALOGUE,
    "ui/vn-lounge/empty-source.png": DIALOGUE,
    "ui/lounge/gauge.png": ("remake/img/ui/lounge/gauge-fill.webp", "remake/img/ui/lounge/gauge-frame.webp"),
    "ui/lounge/reward.png": ("remake/img/ui/lounge/reward-clean.webp",),
    "ui/axe_throw/target_board_watl.png": ("remake/img/ui/axe_throw/target_board_watl_c_800.webp",),
    "ui/axe_throw/target_board_watl_c.png": ("remake/img/ui/axe_throw/target_board_watl_c_800.webp",),
    "ui/tournament-rules/rule-paper.png": ("assets/ui/tournament-rules/rule-paper.webp",),
    "ui/trpg/spare-polyhedral-kit-v1.png": ("remake/img/ui/trpg/spare-polyhedral-kit.webp",),
}


def display_ready(site: Path, rel: str) -> bool:
    if rel in UI_EXPORTS:
        return all((site / output).is_file() for output in UI_EXPORTS[rel])
    shown = site / "remake/img" / Path(rel).with_suffix(".webp")
    if not shown.is_file():
        return False
    # 斧投げメニューなど、両方に WebP がある場合はバイト単位で同じことも確認する。
    return not rel.endswith(".webp") or (site / "assets" / rel).read_bytes() == shown.read_bytes()


def source_candidates(site: Path) -> list[str]:
    manifest = json.loads((site / "remake/data/manifest.json").read_text(encoding="utf-8"))
    candidates = set(manifest.get("webp", []))
    ui = set(UI_EXPORTS)
    for folder in UI_SOURCE_DIRS:
        for original in (site / "assets/ui" / folder).glob("*"):
            if original.suffix in {".png", ".webp"}:
                ui.add(original.relative_to(site / "assets").as_posix())
    candidates.update(rel for rel in ui if (site / "assets" / rel).is_file() and display_ready(site, rel))
    return sorted(candidates)


def pack_portraits(site: Path) -> int:
    """作業用の PNG は公開しない。絵の枠・表情名・配信先は変更しない。"""
    folder = site / "remake/img/sprites/character_variants/new"
    sources = sorted(folder.rglob("chr_*.blender.png"))
    if not sources:
        return 0
    if site.resolve() == Path(__file__).resolve().parents[2]:
        raise ValueError("立ち絵の変換先には公開用コピーを指定してください")
    from PIL import Image
    from build_images import encode

    saved = 0
    for src in sources:
        dest = src.with_suffix("").with_suffix(".webp")
        old_size = dest.stat().st_size
        with Image.open(src) as image:
            if image.mode != "RGBA" or image.size != (896, 1200):
                raise ValueError(f"立ち絵の形式・寸法が不正です: {src}")
            # 制作時の prepare.py と同じく、手描き版は可逆、新版は本編の設定で出力する。
            if "handdrawn" in src.relative_to(folder).parts:
                image.save(dest, "WEBP", lossless=True, exact=True)
            else:
                dest.write_bytes(encode(src, dest.relative_to(site / "remake/img").as_posix()))
        saved += src.stat().st_size + old_size - dest.stat().st_size
        src.unlink()
    print(f"Blender 立ち絵 {len(sources)} 点を配信用 WebP に変換")
    return saved


def slim(site: Path) -> dict:
    size = pack_portraits(site)
    for rel in DEV_ONLY:
        target = site / rel
        if target.is_dir():
            size += sum(p.stat().st_size for p in target.rglob("*") if p.is_file())
            shutil.rmtree(target)
    patterns = direct_reference_patterns(site)
    removed, kept = [], []
    for rel in source_candidates(site):
        original = site / "assets" / rel
        if not original.is_file() or not display_ready(site, rel):
            continue
        if any(p.match(rel) for p in patterns):
            kept.append(rel)
            continue
        size += original.stat().st_size
        original.unlink()
        removed.append(rel)
    # 台本・目録の正本は編集しやすい形で保ち、公開用の写しだけ余白を省く。
    for folder in (site / "data", site / "remake/data"):
        for path in folder.rglob("*.json"):
            source = path.read_bytes()
            compact = json.dumps(json.loads(source), ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            if len(compact) < len(source):
                path.write_bytes(compact)
                size += len(source) - len(compact)
    return {"removed": removed, "kept": kept, "bytes": size}


def report(site: Path) -> dict:
    """ファイルを消さずに、WebP 一覧のうち外せるもの／直接の参照で残すものを返す（確認・テスト用）"""
    patterns = direct_reference_patterns(site)
    listed = source_candidates(site)
    kept = [rel for rel in listed if any(p.match(rel) for p in patterns)]
    return {"kept": kept, "removable": sorted(set(listed) - set(kept))}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("site", type=Path, help="公開用に組んだフォルダ（_site）")
    ap.add_argument("--report", action="store_true", help="消さずに、外せる／残す一覧を JSON で出す")
    args = ap.parse_args()
    if not (args.site / "remake/data/manifest.json").is_file():
        sys.exit(f"slim_deploy: {args.site}/remake/data/manifest.json が無い")
    if args.report:
        print(json.dumps(report(args.site), ensure_ascii=False))
        return
    result = slim(args.site)
    total = sum(p.stat().st_size for p in args.site.rglob("*") if p.is_file())
    print(f"slim_deploy: 原画・重複画像 {len(result['removed'])} 件と開発用フォルダを外し、公開用JSONを圧縮した（計 {result['bytes'] / 1e6:.0f} MB）。"
          f"直接参照があり残した原画・重複画像 {len(result['kept'])} 件。公開物 {total / 1e6:.0f} MB")


if __name__ == "__main__":
    main()
