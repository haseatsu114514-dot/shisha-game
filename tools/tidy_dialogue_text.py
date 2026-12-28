#!/usr/bin/env python3
"""画面に出る文から句読点を抜き、半角スペースに置き換える整形ツール（2026-12-27 オーナー・#6371）。

規範の正本は .claude/skills/text-style/SKILL.md。ここは機械で決められる置き換えだけをする。
  1. 文・行・閉じ括弧・空白・「／」の前、文の頭・空白・「／」の後ろにある「。」「、」は取る
      例: 「わかりました。」→「わかりました」／「（そうか。）」→「（そうか）」
  2. それ以外の「。」「、」は半角スペース1つにする
      例: 「え、俺が大会にですか？」→「え 俺が大会にですか？」
      ※ 数の幅は空白にすると別の数に読めるので続けて書く（「五、六人」→「五六人」「二、三度」→「二三度」）
  3. 「。」まで含めた正式名（店名「貴方ノ為ノ此ノ煙。」）は変えない

置き換えただけでは空白が並びすぎる・2行目だけ短くなる文がある。整形のあとに
check_wrap.mjs（text-style スキル）で折れ方を見て、文を削るか言い換える。

使い方:
  python3 tools/tidy_dialogue_text.py --dry-run   # 変更一覧だけ表示
  python3 tools/tidy_dialogue_text.py             # data/ と remake/data/ の JSON へ適用
  python3 tools/tidy_dialogue_text.py "台詞" …     # その文を直した形を表示するだけ（ファイルは変えない）

JSON の元の書式（字下げ・1行の書き方）は変えない。remake/js/ の中に書いた文は対象外なので手で直す。
"""
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

# 「。」まで含めた正式名。ここだけは句点を残す
KEEP = ("貴方ノ為ノ此ノ煙。",)
MARKS = "。、"
CLOSE = "」』）】〉》"
SPACES = " 　\t\r\n"
TAG = re.compile(r"\[/?[a-z]+\]")
# 画面に出ない説明と、読み上げだけに使う文
HIDDEN_KEYS = {"comment", "_comment", "$comment", "ev_comment", "implementation_notes", "alt", "sceneAlt", "panel_alt"}
HIDDEN_META = {"setting", "description"}
# 中身がほぼ制作用の資料・自動生成のファイル（画面に出る短い欄は手で直す）
INTERNAL_FILES = {"characters.json", "background_catalog.json", "portrait_metrics.json", "story_routes.json", "manifest.json"}


def target_files() -> list:
    """画面に出る文が入っている JSON。"""
    found = [p for d in ("data/dialogue", "data", "remake/data") for p in sorted((REPO / d).glob("*.json"))]
    return [p for p in found if p.name not in INTERNAL_FILES]


def marks_left(text: str) -> bool:
    """正式名を除いて、句読点が残っているか。リンタと共用する。"""
    for name in KEEP:
        text = text.replace(name, "")
    return any(ch in MARKS for ch in text)


def tidy(text: str) -> str:
    """句読点を抜いた形を返す。装飾タグ（[b] など）は字に数えず、そのまま残す。"""
    text = text.replace("五、六人", "五六人").replace("二、三度", "二三度")
    units = []  # (見える字, 元の書き方, 残すか)
    i = 0
    while i < len(text):
        name = next((k for k in KEEP if text.startswith(k, i)), None)
        if name:
            units += [(ch, ch, True) for ch in name]
            i += len(name)
            continue
        tag = TAG.match(text, i)
        if tag:
            units.append(("", tag.group(), True))
            i = tag.end()
            continue
        units.append((text[i], text[i], False))
        i += 1

    out, last = [], ""
    for k, (ch, raw, keep) in enumerate(units):
        if keep or ch not in MARKS:
            out.append(raw)
            last = ch or last
            continue
        rest = (u for u in units[k + 1:] if u[0] and (u[2] or u[0] not in MARKS))
        following = next(rest, ("", "", False))[0]
        at_end = not following or following in CLOSE + SPACES + "／"
        at_head = not last or last in SPACES + "／"
        if not at_end and not at_head:
            out.append(" ")
            last = " "
    return "".join(out)


def shown(path) -> bool:
    """画面に出る文が入る場所か（キーの並びで見る）。"""
    if any(k in HIDDEN_KEYS for k in path):
        return False
    return not any(a == "metadata" and b in HIDDEN_META for a, b in zip(path, path[1:]))


def shown_texts(data, path=()):
    """読み込んだ JSON から、画面に出る文だけを順に返す。リンタと共用する。"""
    if isinstance(data, dict):
        for key, value in data.items():
            yield from shown_texts(value, path + (key,))
    elif isinstance(data, list):
        for value in data:
            yield from shown_texts(value, path)
    elif isinstance(data, str) and shown(path):
        yield data


def tidy_json(src: str, on_change=None) -> str:
    """JSON の文字列だけを書き換える。字下げや1行の書き方は元のまま。"""
    out, last, pos, path = [], 0, 0, []
    decoder = json.JSONDecoder()

    def skip():
        nonlocal pos
        while pos < len(src) and src[pos] in " \t\r\n,:":
            pos += 1

    def string():
        nonlocal pos
        start = pos
        value, pos = decoder.raw_decode(src, pos)
        return value, start, pos

    def value():
        nonlocal pos, last
        skip()
        if src[pos] == "{":
            pos += 1
            while True:
                skip()
                if src[pos] == "}":
                    pos += 1
                    return
                path.append(string()[0])
                value()
                path.pop()
        if src[pos] == "[":
            pos += 1
            while True:
                skip()
                if src[pos] == "]":
                    pos += 1
                    return
                value()
        found, start, end = string()
        if isinstance(found, str) and shown(path):
            fixed = tidy(found)
            if fixed != found:
                out.append(src[last:start] + json.dumps(fixed, ensure_ascii=False))
                last = end
                if on_change:
                    on_change(found, fixed)

    value()
    return "".join(out) + src[last:]


def main() -> int:
    dry = "--dry-run" in sys.argv
    texts = [a for a in sys.argv[1:] if not a.startswith("--")]
    if texts:
        print("\n".join(tidy(t) for t in texts))
        return 0
    changes = []
    for path in target_files():
        src = path.read_text(encoding="utf-8")
        fixed = tidy_json(src, lambda a, b, name=path.name: changes.append((name, a, b)))
        if not dry and fixed != src:
            path.write_text(fixed, encoding="utf-8")
    print(f"{'[DRY] ' if dry else ''}{len(changes)} 行を整形")
    for name, a, b in changes[:40]:
        print(f"  {name}: {a[:36]} → {b[:36]}")
    if len(changes) > 40:
        print(f"  ... 他 {len(changes) - 40} 行")
    return 0


if __name__ == "__main__":
    sys.exit(main())
