#!/usr/bin/env python3
"""公開用に組んだ _site/ の remake/ へ「版の名札」を付ける（GitHub Pages の配備が呼ぶ）。

Pages はファイルを10分キャッシュさせ、スマホは開いたままのタブを読み直さないので、
名札が同じままだと自分で開いたリンクだけ古い版が出る。公開のたびに次を行う。

- remake/js を js-<版>/ へ複製し、index.html の本体（js/bundle/main.js）の読み込み先を
  js-<版>/bundle/main.js へ向ける。プレビュー用のページや、キャッシュに残った古い
  index.html のために js/ も残す
- index.html の CSS と、CSS の @import に ?v=<版>（スクリプトから差し込む CSS は
  js/core/asset-version.js が同じ版を付ける）
- CSS の woff2 と HTML のフォント先読みには、版ではなくフォントの中身のハッシュ ?v=<16桁の16進>
  を付ける。中身が変わらなければ公開しても URL が同じなので、取り直さずにキャッシュを使える
  （remake/sw.js もこの形の woff2 は素通しにする。#4610）
- css/ のコメントと余分な空白を除く（規則・値・並び順は変えない。手元の正本は読める形のまま。#6012）
- index.html の <meta name="suien-build"> に版と公開日時を書く（タイトル画面の右下に出す）
- remake/build.json に版と公開日時を書く。起動時とタブへ戻ったときにキャッシュなしで読み、
  開いている版が古ければ新しい版へ読み直す（index.html の起動スクリプト）
- 試遊ページ（ミニゲームなどの単体ページ。<meta name="suien-build" content="dev"> を持つ remake/*.html）にも
  同じ名札を付ける: meta に版、CSS と起動スクリプト js/page-boot.js に ?v=<版>。page-boot.js が build.json で
  最新かを確かめ、ページの本体を js-<版>/ から読む（2026-11-11 オーナー「試遊リンクだと過去の仕様になってしまう」）

画像・音の URL は変えない（同じ画像を先読みと表示で別の書き方で参照している所があり、
片方だけ変えると二重に読んで表示が遅れる）。手元（python3 -m http.server）では使わない。

  python3 remake/tools/stamp_deploy.py _site --build abc1234
"""
import argparse
import functools
import hashlib
import json
import posixpath
import re
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

JST = timezone(timedelta(hours=9))
BUILD_META = '<meta name="suien-build" content="dev" data-built="">'
VS_PUBLIC_URL = "https://double-apple-shrine.github.io/vs/"

# CSS が script の実行を止める前に、初回の版確認だけ開始する。
# 失敗時も Promise を解決し、起動側の既存の復帰処理に任せる。
EARLY_CHECK = """<script>
window.suienInitialBuild = (async () => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`build.json?t=${Date.now()}`, { cache: "no-store", signal: controller.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
})();
</script>"""


def build_tag(build: str, built_at: str) -> str:
    return f'<meta name="suien-build" content="{build}" data-built="{built_at}">\n{EARLY_CHECK}'


def bundle_versus_styles(html: str, remake: Path) -> str:
    """入口と対戦用 template を別々に、元の順・同じ階層で連結。CSS は既に版付け済み。"""
    def combine(match: re.Match) -> str:
        output = []
        group = []
        size = 0
        section = "entry" if match["entry"] else "match"

        def flush() -> None:
            if len(group) == 1:
                output.append(group[0][0])
            elif group:
                name = f"css/bundle-versus-{section}-{len(output)}.css"
                (remake / name).write_text("\n".join(css for _, css in group), encoding="utf-8")
                output.append(f'<link rel="stylesheet" href="{name}">')
            group.clear()

        for link in re.finditer(r'<link rel="stylesheet" href="(css/[\w-]+\.css)">', match[0]):
            css = (remake / link[1]).read_text(encoding="utf-8")
            # @import 等はファイルの途中に移動できない。大きな塊は並列取得できるよう分割する。
            if re.search(r"@(?:import|namespace|charset)\b", css, re.I):
                flush()
                output.append(link[0])
                size = 0
                continue
            if size + len(css) > 320_000:
                flush()
                size = 0
            group.append((link[0], css))
            size += len(css)
        flush()
        return "\n".join(output) + "\n"

    return re.sub(
        r'(?P<entry>(?:<link rel="stylesheet" href="css/versus[\w-]*\.css">\s*){2,})(?=</head>)'
        r'|(?<=<template id="styles-versus">)\s*(?:<link rel="stylesheet" href="css/[\w-]+\.css">\s*){2,}(?=</template>)',
        combine, html,
    )


def replace_required(text: str, pattern: str, repl: str, what: str) -> str:
    new, n = re.subn(pattern, repl, text)
    if not n:
        sys.exit(f"stamp_deploy: index.html に {what} が見つからない（{pattern}）")
    return new


@functools.lru_cache(maxsize=None)
def content_version(file: Path) -> str:
    """フォントの ?v=。中身の SHA-256 の先頭16桁（remake/sw.js が素通しにする形と合わせる）。"""
    return hashlib.sha256(file.read_bytes()).hexdigest()[:16]


def version_asset_refs(text: str, base: str, remake: Path, build: str) -> str:
    """href と url() の相対参照を解き、実在する CSS に ?v=<版>、woff2 に ?v=<中身のハッシュ> を付ける。"""

    def versioned(ref: str) -> str:
        if re.match(r"^(data:|https?:|//|#)", ref):
            return ref
        path, sep, query = ref.partition("?")
        if not path.endswith((".css", ".woff2")):
            return ref
        if sep and (not path.endswith(".woff2") or not re.fullmatch(r"v=[\w-]+", query)):
            return ref
        target = remake / posixpath.normpath(posixpath.join(base, path))
        if not target.is_file():
            return ref
        return f"{path}?v={content_version(target) if path.endswith('.woff2') else build}"

    text = re.sub(r'url\((["\']?)([^"\')]+)\1\)', lambda m: f"url({m.group(1)}{versioned(m.group(2))}{m.group(1)})", text)
    return re.sub(r'href="([^"]+)"', lambda m: f'href="{versioned(m.group(1))}"', text)


CSS_TRIM = re.compile(
    r"""("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\(\s*[^"'\s)][^)]*\))"""  # 文字列と引用符なしの url() はそのまま
    r"|(?<=[\w)%])/\*.*?\*/(?=[\w(#.-])"  # 語と語の間のコメントは、つながらないよう印だけ残す
    r"|((?:\s|/\*.*?\*/)+)", re.S)


def trim_css(text: str) -> str:
    """コメントと連続する空白だけを除く。CSS の転送量の3割強が説明文で、起動を待たせていた（#6012）。"""
    return CSS_TRIM.sub(lambda m: m[1] or ((" " if re.sub(r"/\*.*?\*/", "", m[2], flags=re.S) else "") if m[2] else "/**/"), text)


def stamp_versus_links(js: Path) -> None:
    """配布用のリンクだけを公開入口に向ける。対戦APIの許可元と本編のURLは変えない。"""
    # 対戦の招待・挑戦状・戦績・会話の共有。後から付ける #room や #ghost はそのまま。
    # 起動用バンドル、遅延チャンク、版なしのフォールバックを同じ入口に揃える。
    for pattern in ("versus/*.js", "bundle/versus*.js", "bundle/vs-*.js"):
        for file in js.glob(pattern):
            source = file.read_text(encoding="utf-8")
            public = source.replace('new URL("versus.html",', f'new URL("{VS_PUBLIC_URL}",')
            if source != public:
                file.write_text(public, encoding="utf-8")


def stamp(site: Path, build: str, built_at: str) -> None:
    remake = site / "remake"
    index = remake / "index.html"
    if not index.is_file():
        sys.exit(f"stamp_deploy: {index} が無い")

    js_dir = f"js-{build}"
    # 起動バンドルは公開時に build_js_bundle.mjs が作る（コミットしない）。無いまま公開すると起動しない
    if not (remake / "js" / "bundle" / "main.js").is_file():
        sys.exit("stamp_deploy: remake/js/bundle/main.js が無い（先に node remake/tools/build_js_bundle.mjs）")
    if (remake / "versus.html").is_file():
        stamp_versus_links(remake / "js")
    shutil.copytree(remake / "js", remake / js_dir, dirs_exist_ok=True)
    # VSの入口は公開版にだけ適用。無版のフォールバックには元のモジュールを残す。
    for bundled, source in (("versus-entry.js", "entry.js"), ("versus-menu.js", "duel-menu.js")):
        entry = remake / js_dir / "bundle" / bundled
        if entry.is_file():
            entry.replace(remake / js_dir / "versus" / source)

    html = index.read_text(encoding="utf-8")
    html = replace_required(html, r'import\("\./js/main\.js"\)', f'import("./{js_dir}/bundle/main.js")', "本体の import")
    html = replace_required(html, r'import\("\./js/core/loading-flavor-view\.js"\)', f'import("./{js_dir}/core/loading-flavor-view.js")', "起動用の解説")
    # 公開版だけバンドルを先読みする（手元の index は正本のモジュールを読むので preload しない）
    preload = f'<link rel="modulepreload" href="{js_dir}/bundle/main.js">\n'
    anchor = '<link rel="preload" as="image" href="img/ui/ui_title_logo_rich.webp">'
    if preload.strip() not in html:
        if anchor not in html:
            sys.exit("stamp_deploy: 本体の modulepreload を付ける場所が無い")
        html = html.replace(anchor, preload + anchor, 1)
    if f'href="{js_dir}/bundle/main.js"' not in html:
        sys.exit("stamp_deploy: 本体の modulepreload を付けられなかった")
    html = replace_required(
        html, re.escape(BUILD_META),
        build_tag(build, built_at), "版の meta",
    )
    html = version_asset_refs(html, "", remake, build)
    # 版付けの確認は、先頭の CSS リンク（バンドル化後は bundles.json の先頭）で行う
    first_css = "css/base.css"
    bundles_file = remake / "css" / "bundles.json"
    if bundles_file.is_file():
        first_css = "css/" + json.loads(bundles_file.read_text(encoding="utf-8"))["segments"][0]["out"]
    if f'href="{first_css}?v={build}"' not in html:
        sys.exit("stamp_deploy: index.html の CSS に版を付けられなかった")
    index.write_text(html, encoding="utf-8")

    # 本編の外で読むミニゲームの CSS も同じフォント URL に揃える。
    # ハッシュなしでは別 URL になり、sw.js も毎回キャッシュを使わずに取得する。
    styles = sorted((remake / "css").rglob("*.css"))
    for game in ("camel-astra", "previews/sandboard-astra", "previews/dj", "previews/rokuro"):
        styles.extend((remake / game).glob("style.css"))
    for css in styles:
        text = css.read_text(encoding="utf-8")
        new = version_asset_refs(text, css.parent.relative_to(remake).as_posix(), remake, build)
        if css.is_relative_to(remake / "css"):
            new = trim_css(new)
        if new != text:
            css.write_text(new, encoding="utf-8")

    for page in sorted(remake.glob("*.html")):
        if page.name != "index.html":
            stamp_trial_page(page, remake, build, built_at)

    (remake / "build.json").write_text(json.dumps({"build": build, "builtAt": built_at}, ensure_ascii=False), encoding="utf-8")


PAGE_BOOT = re.compile(r'<script src="js/page-boot\.js" data-page="js/[\w./-]+\.js"></script>')


def stamp_trial_page(page: Path, remake: Path, build: str, built_at: str) -> None:
    """試遊ページ（版の meta を持つ単体ページ）に名札を付ける。meta の無いページ（開発用の見比べ等）は触らない。"""
    html = page.read_text(encoding="utf-8")
    if BUILD_META not in html:
        return
    if not PAGE_BOOT.search(html):
        sys.exit(f"stamp_deploy: {page.name} に版の meta があるのに js/page-boot.js の起動が無い")
    html = html.replace(BUILD_META, build_tag(build, built_at))
    if page.name == "versus.html":
        html = bundle_versus_styles(html, remake)
        # アプリ内ブラウザの「URLをコピー」にも招待情報を引き継ぐ。
        html = html.replace(
            'const url = new URL(location.href);',
            f'const url = new URL(location.search + location.hash, "{VS_PUBLIC_URL}");',
        )
    html = html.replace('<script src="js/page-boot.js"', f'<script src="js/page-boot.js?v={build}"')
    html = version_asset_refs(html, "", remake, build)
    # 版確認と並行で取得だけを始める。起動の可否は引き続き page-boot.js が決める。
    module = {"versus.html": "versus/entry.js", "astra.html": "bundle/astra.js"}.get(page.name)
    if module and (remake / f"js-{build}" / module).is_file():
        html = html.replace("</head>", f'<link rel="modulepreload" href="js-{build}/{module}">\n</head>', 1)
    page.write_text(html, encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("site", type=Path, help="公開用に組んだフォルダ（_site）")
    ap.add_argument("--build", required=True, help="版（コミットの短いハッシュ）")
    ap.add_argument("--built-at", default=None, help="公開日時（省略時は今・日本時間）")
    args = ap.parse_args()
    build = re.sub(r"[^0-9A-Za-z_-]", "", args.build)
    if not build:
        sys.exit("stamp_deploy: --build が空")
    built_at = args.built_at or datetime.now(JST).strftime("%Y-%m-%d %H:%M")
    stamp(args.site, build, built_at)
    print(f"stamp_deploy: 版 {build}（{built_at}）")


if __name__ == "__main__":
    main()
