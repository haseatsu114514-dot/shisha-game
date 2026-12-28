"""台本の位置を特定し、原文以外のバイトを保ったまま1件だけ保存する。"""
from __future__ import annotations

import hashlib
import json
import os
import re
import stat
import tempfile
from decimal import Decimal
from pathlib import Path

import check_dialogue_text_only as text_only


class Conflict(Exception):
    """読み取り後に元ファイルが変わった。古い位置で書き直してはいけない。"""


def version(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def file_path(directory: Path, name: str) -> Path:
    if not isinstance(name, str) or not re.fullmatch(r"[\w.-]+\.json", name):
        raise ValueError("ファイル名を確認してください")
    path = directory / name
    if path.is_symlink() or not path.is_file():
        raise ValueError("選択した台本がありません")
    return path


def _unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("台本のJSONに同名のキーがあります。保存できません")
    return obj


def _bad_number(_):
    raise ValueError("JSONの数値が不正です")


def parse(raw: bytes) -> dict:
    doc = json.loads(raw.decode("utf-8"), object_pairs_hook=_unique,
                     parse_float=Decimal, parse_constant=_bad_number)
    if not isinstance(doc, dict):
        raise ValueError("台本の形式を確認してください")
    return doc


def rows(doc):
    """path は実配列の位置。表示用の did や、テキストだけの連番とは別に持つ。"""
    for di, scene in enumerate(doc.get("dialogues", [])):
        sid = scene.get("dialogue_id", f"#{di}")
        for branch, lines in [(None, scene.get("lines", [])), *(scene.get("branches") or {}).items()]:
            prefix = [str(di), "lines"] if branch is None else [str(di), "branches", branch]
            segment = 0
            for index, line in enumerate(lines):
                if not isinstance(line, dict):
                    continue
                # 分岐の先や、実行時に行が差し込まれる境界は、隣り合う発話とみなさない。
                if line.get("type") in ("choice", "condition", "jump", "game_over", "buy_keepsake",
                                        "reflection", "romance_hesitation") or line.get("text") == "":
                    segment += 1
                if not isinstance(line.get("text"), str):
                    continue
                yield {
                    "path": text_only.encode_pointer([*prefix, str(index)])[1:],
                    "scene": sid, "branch": branch, "segment": segment, "variants": bool(line.get("variants")),
                    "did": sid if branch is None else f"{sid}:{branch}",
                    "speaker": line.get("speaker") or "", "text": line["text"],
                    "inner": line.get("inner", ""), "type": line.get("type", ""),
                }


def editable(row):
    return not row["type"] and bool(row["text"].strip())


def load_lines(path):
    raw = path.read_bytes()
    revision = version(raw)
    return [dict(row, version=revision, editable=editable(row)) for row in rows(parse(raw))]


def _span(source, tokens):
    """検証済みのJSON内をたどる。対象と無関係の値は標準デコーダで丸ごと読み飛ばす。"""
    decode = json.JSONDecoder().raw_decode
    ws = re.compile(r"\s*")

    def skip(i):
        return ws.match(source, i).end()

    pos = skip(0)
    for token in tokens:
        obj = source[pos] == "{"
        pos = skip(pos + 1)
        index = 0
        while True:
            if obj:
                key, pos = decode(source, pos)
                pos = skip(skip(pos) + 1)  # コロン
            else:
                key = str(index)
            if key == token:
                break
            _, pos = decode(source, pos)
            if source[skip(pos)] != ",":
                raise ValueError("指定された行が見つかりません")
            pos = skip(skip(pos) + 1)
            index += 1
    return pos, decode(source, pos)[1]


def replace_text(raw, path, original, text):
    before = parse(raw)
    row = next((r for r in rows(before) if r["path"] == path), None)
    if not row or not editable(row):
        raise ValueError("この行は本文を編集できません")
    if row["text"] != original:
        raise Conflict("元の台詞が変わりました")
    if not isinstance(text, str) or not text.strip():
        raise ValueError("本文が空です。台詞の削除や差し込み行への変更はできません")
    if text == original:
        return raw
    pointer = f"/dialogues/{path}/text"
    tokens = text_only.parse_pointer(pointer)
    source = raw.decode("utf-8")
    start, end = _span(source, tokens)
    updated = (source[:start] + json.dumps(text, ensure_ascii=False) + source[end:]).encode("utf-8")
    after = parse(updated)
    allowed = text_only.validate_allowlist([pointer], before, after)
    if (text_only.resolve_pointer(after, tokens, pointer, "after") != text
            or text_only.compare_documents(before, after, allowed)):
        raise ValueError("本文だけの変更と確認できないため中止しました")
    return updated


def save(path: Path, key, original, text, expected):
    raw = path.read_bytes()
    if version(raw) != expected:
        raise Conflict("読み込み後にファイルが更新されました")
    updated = replace_text(raw, key, original, text)
    if updated == raw:
        return raw, raw
    mode = stat.S_IMODE(path.stat().st_mode)
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=".text-editor-")
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(updated)
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temp, mode)
        if path.is_symlink() or path.read_bytes() != raw:
            raise Conflict("保存直前にファイルが更新されました")
        os.replace(temp, path)
    finally:
        Path(temp).unlink(missing_ok=True)
    return raw, updated
