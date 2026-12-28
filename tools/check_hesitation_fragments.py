#!/usr/bin/env python3
"""言いよどみの断片（「かな1文字＋区切り」）の再発防止チェック。

正本ルール（2026-11-24 オーナー決定）: 言いよどみは断片吃音で書かず、
「…来るかと思った」のように「…」表記で書く。断片の形は誤字
（例: 「き 来るかと思った」= 来るは「くる」なので語頭不一致）が
演技の吃音に紛れて見逃されるため。

このチェックは、プレイヤーに見える文字列（data/ と remake/data/ 配下の
JSON の文字列値と、remake/js/ 配下の JS 文字列リテラル）から、文節の頭にある
断片を抽出し、許可リスト（tools/hesitation_fragments_allowlist.txt）に
無いものを失敗にする。拾う形（2026-12-19 に読点の後ろ・小さい字・…も追加。
2026-12-28 に、句読点の代わりの半角スペース（#6371）でも同じに拾うようにした）:
  - 「き 来る」「き、来る」   かな1文字＋区切り（文頭・「（…・区切りの後ろ）
  - 「きっ 来る」「ちょ ちょっと」  小さい「っ」や「ゃゅょ」つき（「じゃ」などは除く）
  - 「き…来る」   区切りの代わりに…（後ろに語が続くときだけ）

許可リストに残っているのは、感嘆・相づち・擬音など言いよどみではないと
仕分け済みのものだけ。新しく正当な感嘆などを書いて落ちた場合は、
表示された組をそのまま許可リストへ1行追加する（区切りは空白でも読点でも
「、」で書く）。かな1文字が連続する場合は別に検査し、正当な組み合わせだけを
「連続:」に続けて最初のかなから発話末尾まで記録する。
言いよどみを書きたい場合は、許可リストへ足すのではなく「…」表記にする。

使い方: python3 tools/check_hesitation_fragments.py [--write-allowlist]
  --write-allowlist: 現在の抽出結果で許可リストを再生成する
                     （一括仕分け直しをした時だけ使う。通常は使わない）
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOWLIST = os.path.join(ROOT, "tools", "hesitation_fragments_allowlist.txt")

# 文節の頭とみなす直前の字。読点の後ろ（「えっと、き、来る」）も対象にする。
BOUNDARY = set("。！？!?…・「『（〈【\n 　]、")
KANA = re.compile(r"([ぁ-んァ-ヶ])[、 　]")
# かな1文字（＋小さい「ゃゅょ」）（＋小さい「っ」）のあとに、区切り（空白・読点）か…が続く形。
FRAGMENT = re.compile(r"([ぁ-んァ-ヶ][ゃゅょャュョ]?[っッ]?)([、 　]|[…‥]+)")
# 断片の形でも、ふつうの語や息として使うもの（「じゃ 行こう」「ん 待ってる」「ふっ 俺が前だな」「……っ」）は数えない。
NOT_FRAGMENT = {"じゃ", "ん", "っ", "ふっ", "りょ"}
WORD_START = re.compile(r"[ぁ-んァ-ヶ一-龥々]")


def canonical(text):
    """区切りの書き方（空白・句読点）の違いを消して「、」にそろえる。"""
    return re.sub(r"[。、 　]+", "、", text).strip("、")


def segments_start_fragments(text):
    """文節頭の断片と、断片が連続する場合の候補を返す。

    組は「断片＋区切り＋次の1文字」。区切りが…のときは「…」1字にまとめ、
    次に語が続かない（文末・記号）ものは言いよどみではないので数えない。
    """
    found = []
    starts = [0]
    for i, ch in enumerate(text):
        if ch in BOUNDARY and i + 1 < len(text):
            starts.append(i + 1)
    for s in starts:
        m = FRAGMENT.match(text, s)
        if not m:
            continue
        frag, sep = m.groups()
        if frag in NOT_FRAGMENT:
            continue
        nxt = text[m.end():m.end() + 1]
        if sep in "、 　":
            # 空白の後ろに記号や英数字が続くもの（「GOOD を 3回」）は、文の断片ではない
            if sep != "、" and not WORD_START.match(nxt):
                continue
            if nxt.isspace():
                nxt = ""
            found.append(frag + "、" + nxt)
            if len(frag) == 1 and KANA.match(text, m.end()):
                # 許可済みの感嘆詞の次にある断片は別の候補として扱う。
                found.append("連続:" + canonical(text[s:]))
        elif WORD_START.match(nxt):
            found.append(frag + "…" + nxt)
    return found


def json_strings(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        return
    stack = [data]
    while stack:
        node = stack.pop()
        if isinstance(node, str):
            yield node
        elif isinstance(node, dict):
            stack.extend(node.values())
        elif isinstance(node, list):
            stack.extend(node)


def js_literals(path):
    """JS の文字列リテラル（'…' "…" `…`）の中身を取り出す。コメントは対象外。"""
    with open(path, encoding="utf-8", errors="ignore") as f:
        src = f.read()
    return [value for value, _, _ in js_literal_spans(src)]


def js_literal_spans(src, *, static=False):
    """値・開始位置・終了位置。既存検査では従来の抽出規則を維持する。

    参照調査だけはテンプレート式を含む値を除外し、正規表現の引用符を読み飛ばす。
    """
    i, n = 0, len(src)
    while i < n:
        ch = src[i]
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i)
            i = n if j < 0 else j + 1
        elif ch == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
        elif static and ch == "/" and re.search(
                r"(?:^|[({\[=,:!?&|;]|\b(?:return|case))\s*$", src[max(0, i-48):i]):
            # /…/ は完全なJS構文解析ではなく、直前の記号から判別できる範囲。
            i += 1
            bracket = False
            while i < n and src[i] != "\n":
                c = src[i]
                i += 1
                if c == "\\":
                    i += 1
                elif c == "[":
                    bracket = True
                elif c == "]":
                    bracket = False
                elif c == "/" and not bracket:
                    break
        elif ch in "'\"`":
            start, dynamic = i, False
            quote = ch
            buf = []
            i += 1
            while i < n:
                c = src[i]
                if c == "\\" and i + 1 < n:
                    esc = src[i + 1]
                    if static and esc in "rtbfv0":
                        buf.append(dict(r="\r", t="\t", b="\b", f="\f", v="\v").get(esc, "\0"))
                    elif static and esc == "\n":
                        pass
                    elif static and esc == "x" and re.match(r"[\da-fA-F]{2}", src[i+2:i+4]):
                        buf.append(chr(int(src[i+2:i+4], 16)))
                        i += 2
                    elif esc == "n":
                        buf.append("\n")
                    elif esc == "u" and i + 5 < n:
                        try:
                            buf.append(chr(int(src[i + 2:i + 6], 16)))
                            i += 4
                        except ValueError:
                            buf.append(esc)
                    else:
                        buf.append(esc)
                    i += 2
                elif c == quote:
                    i += 1
                    break
                elif quote == "`" and c == "$" and i + 1 < n and src[i + 1] == "{":
                    # テンプレートの式はコードとして読み飛ばす（文字列部分だけが対象）
                    dynamic = True
                    depth = 1
                    i += 2
                    while i < n and depth:
                        if src[i] == "{":
                            depth += 1
                        elif src[i] == "}":
                            depth -= 1
                        i += 1
                    buf.append("\ufffc")  # 差し込む語の代わり。「${名前}か 何分蒸らす？」の「か」を文の頭と読まない
                else:
                    buf.append(c)
                    i += 1
            if not (static and dynamic):
                yield "".join(buf), start, i
        else:
            i += 1


def collect():
    hits = {}  # pair -> [(file, example)]
    for base, pattern in (
        ("data", ".json"),
        (os.path.join("remake", "data"), ".json"),
        (os.path.join("remake", "js"), ".js"),
    ):
        top = os.path.join(ROOT, base)
        for dirpath, _dirs, files in os.walk(top):
            for name in sorted(files):
                if not name.endswith(pattern):
                    continue
                path = os.path.join(dirpath, name)
                rel = os.path.relpath(path, ROOT)
                strings = json_strings(path) if pattern == ".json" else js_literals(path)
                for text in strings:
                    for pair in segments_start_fragments(text):
                        hits.setdefault(pair, []).append((rel, text[:60]))
    return hits


def main():
    hits = collect()
    if "--write-allowlist" in sys.argv:
        lines = [
            "# 言いよどみ断片の許可リスト（tools/check_hesitation_fragments.py が参照）",
            "# 1行 = 「断片＋、か…＋次の1文字」（例: あ、い／あっ、ど／え…す）。区切りは空白でも「、」で書く。言いよどみではないと仕分け済みの組だけを残す。",
            "# 連続: に続けて最初のかなから発話末尾まで書くと、個別の連続候補を許可する。",
            "# 言いよどみはここへ足さず「…」表記で書くこと（2026-11-24 オーナー決定）。",
        ]
        lines += sorted(hits)
        with open(ALLOWLIST, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
        print(f"allowlist regenerated: {len(hits)} pairs")
        return 0
    allowed = set()
    with open(ALLOWLIST, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#"):
                allowed.add(line)
    bad = {pair: where for pair, where in hits.items() if pair not in allowed}
    if bad:
        print("言いよどみ断片の未許可の組が見つかりました。")
        print("言いよどみなら「…」表記へ直し、感嘆など正当なものなら許可リストへ追加してください。")
        for pair in sorted(bad):
            rel, example = bad[pair][0]
            print(f"  {pair}  ({rel}: {example}…)")
        print(f"NG: {len(bad)} 組 / 全 {len(hits)} 組")
        return 1
    print(f"OK: 言いよどみ断片 {len(hits)} 組すべて許可リスト内")
    return 0


if __name__ == "__main__":
    sys.exit(main())
