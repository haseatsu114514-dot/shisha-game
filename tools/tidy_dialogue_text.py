#!/usr/bin/env python3
"""台詞・地の文・LIMEの句読点を半角スペースに揃える（#6371）。

文末と閉じ括弧の直前は削除する。店名の句点と、報酬の解析に使う区切りは残す。
息継ぎの位置と列挙の「・」は人が確認する（.claude/skills/text-style/SKILL.md）。

使い方:
  python3 tools/tidy_dialogue_text.py --dry-run   # 変更一覧だけ表示
  python3 tools/tidy_dialogue_text.py             # data/dialogue/*.json ほかへ適用
"""
import glob
import json
import re
import sys

SHOP = "貴方ノ為ノ此ノ煙。"
CUE = re.compile(r"^……【(?:技術|センス|根性|魅力|洞察|好感度)】.*上がった")
changes = []


def normalize_punctuation(text: str) -> str:
    if CUE.match(text):
        return text

    # 正式名を先に照合し、店名の末尾に含まれる句点だけは残す。
    def replace(match: re.Match) -> str:
        if match.group() == SHOP:
            return SHOP
        rest = text[match.end():]
        if re.match(r"(?:\[/[a-z]+\])*(?:$|[\n\r／」』）】》〉！？!?♡♪])", rest):
            return ""
        return " "

    return re.sub(rf"{re.escape(SHOP)}|[ 　]*[、。]+[ 　]*", replace, text)


def tidy(text: str, speaker: str) -> str:
    orig = text
    text = normalize_punctuation(text)
    if text != orig:
        changes.append((speaker or "(ナレ)", orig, text))
    return text


def walk_lines(lines):
    for ln in lines:
        if not isinstance(ln, dict):
            continue
        for key in ("text", "inner"):
            if isinstance(ln.get(key), str):
                ln[key] = tidy(ln[key], ln.get("speaker", ""))
        if ln.get("type") == "choice":
            walk_lines(ln.get("choices") or [])


def main() -> None:
    dry = "--dry-run" in sys.argv
    files = sorted(glob.glob("data/dialogue/*.json"))
    for p in files:
        with open(p) as f:
            d = json.load(f)
        before = len(changes)
        for dl in d.get("dialogues", []):
            walk_lines(dl.get("lines", []))
            for br in (dl.get("branches") or {}).values():
                walk_lines(br)
        if not dry and len(changes) > before:
            with open(p, "w") as f:
                json.dump(d, f, ensure_ascii=False, indent=2)
                f.write("\n")
    # LIME（吹き出し＝全部発話扱い）
    p = "data/lime_messages.json"
    with open(p) as f:
        d = json.load(f)
    before = len(changes)
    for m in d.get("messages", []):
        for b in m.get("messages", []):
            if isinstance(b, dict) and isinstance(b.get("text"), str):
                b["text"] = tidy(b["text"], m.get("sender", "x"))
        for key in ("decline_response",):
            r = m.get(key)
            if isinstance(r, dict) and isinstance(r.get("text"), str):
                r["text"] = tidy(r["text"], m.get("sender", "x"))
        for r in m.get("replies", []) or []:
            if isinstance(r.get("text"), str):
                r["text"] = tidy(r["text"], "me")
            if isinstance(r.get("response"), str):
                r["response"] = tidy(r["response"], m.get("sender", "x"))
    if not dry and len(changes) > before:
        with open(p, "w") as f:
            json.dump(d, f, ensure_ascii=False, indent=2)
            f.write("\n")

    print(f"{'[DRY] ' if dry else ''}{len(changes)} 行を整形")
    for sp, a, b in changes[:40]:
        print(f"  {sp}: {a[:36]} → {b[:36]}")
    if len(changes) > 40:
        print(f"  ... 他 {len(changes) - 40} 行")


if __name__ == "__main__":
    main()
