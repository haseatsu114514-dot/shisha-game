#!/usr/bin/env python3
"""台詞から消える静的な文字列をテスト・本編から探す。ファイルやindexは変更しない。"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import threading
import time
from collections import defaultdict
from pathlib import Path

import text_editor_data as data
from check_hesitation_fragments import js_literal_spans

ROOT = Path(__file__).resolve().parents[1]
LIMITS = "静的な文字列の候補です。正規表現、式を含むテンプレート、実行時の連結や間接参照は追跡できません。"
METHOD = re.compile(r"\b(includes|startsWith|endsWith|indexOf|replace|replaceAll|split)\s*\(\s*$")
EQUALITY = re.compile(r"(?:===?|!==?)\s*$")


def literals(source):
    """引用開始の行番号と照合方法を持つ。行をまたぐ呼び出しも直前の式を見る。"""
    line, last = 1, 0
    seen = set()
    for value, start, end in js_literal_spans(source, static=True):
        if not value.strip():
            continue
        # JSで連続するサロゲートのエスケープも、JSON中の実文字と照合する。
        if re.search(r"[\ud800-\udfff]", value):
            value = value.encode("utf-16", "surrogatepass").decode("utf-16", "replace")
        line += source.count("\n", last, start)
        last = start
        left = source[max(0, start - 120):start]
        right = source[end:end + 48].lstrip()
        method = METHOD.search(left)
        if method:
            operation = method[1]
        elif EQUALITY.search(left) or right.startswith(("==", "!=")):
            operation = "等価比較"
        elif right.startswith(":"):
            operation = "対応表のキー"
        elif left.rstrip().endswith(("[", ",")):
            operation = "配列・引数"
        else:
            operation = "文字列"
        identity = (value, line, operation)
        if identity in seen:
            continue
        seen.add(identity)
        excerpt = (left.split("\n")[-1][-70:] + source[start:start + min(110, end-start)]
                   + source[end:end + 60].split("\n")[0]).strip()
        yield value, line, operation, excerpt


def source_files(base):
    """ブラウザ検査の依存パッケージ・生成済みバンドルの重複を除き、読取失敗を通知する。"""
    def failed(error):
        raise error

    for folder, dirs, names in os.walk(base, onerror=failed):
        dirs[:] = sorted(d for d in dirs if d != "node_modules"
                         and not (base.name == "js" and Path(folder) == base and d == "bundle"))
        for name in sorted(names):
            if name.endswith((".js", ".mjs", ".cjs")):
                yield Path(folder, name)


class ReferenceIndex:
    """ファイル別に抽出結果を保持し、索引に対して旧文の接頭辞を照会する。"""

    def __init__(self, root=ROOT):
        self.root = root
        self.lock = threading.Lock()
        self.cache = {}
        self.prefixes = {}

    def refresh(self):
        files, errors = {}, []
        for directory in ("remake/test", "remake/js"):
            base = self.root / directory
            count = 0
            try:
                for path in source_files(base):
                    relative = path.relative_to(self.root).as_posix()
                    try:
                        if path.is_symlink():
                            raise ValueError("リンクは対象外です")
                        stat = path.stat()
                        stamp = (stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns)
                        entry = self.cache.get(relative)
                        if not entry or entry[0] != stamp:
                            entry = stamp, list(literals(path.read_text(encoding="utf-8")))
                        files[relative] = entry
                        count += 1
                    except (OSError, ValueError) as exc:
                        errors.append(f"{relative}　{exc}")
                if not count:
                    errors.append(directory + " に走査できるファイルがありません")
            except OSError as exc:
                errors.append(str(exc))
        if files != self.cache:
            prefixes = defaultdict(dict)
            for path, (_, entries) in files.items():
                kind = "テスト" if path.startswith("remake/test/") else "本編"
                for value, line, operation, excerpt in entries:
                    hits = prefixes[value[:3]].setdefault(value, [])
                    hits.append({"file": path, "kind": kind, "line": line,
                                 "operation": operation, "excerpt": excerpt})
            self.cache = files
            self.prefixes = prefixes
        return errors

    def lost(self, before, after):
        hits, weak = [], []
        prefixes = {before[i:i+n] for i in range(len(before)) for n in (1, 2, 3)}
        for prefix in sorted(prefixes):
            for anchor, locations in self.prefixes.get(prefix, {}).items():
                if anchor not in before or anchor in after:
                    continue
                exact = anchor == before
                reason = "全文一致" if exact else "部分一致"
                if len(anchor) <= 3 or not re.search(r"\w", anchor):
                    weak.append({"anchor": anchor, "count": len(locations), "examples": locations[:3],
                                 "confidence": "低", "reason": reason})
                    continue
                for ref in locations:
                    high = exact or ref["operation"] not in ("文字列", "配列・引数")
                    hits.append(dict(ref, anchor=anchor, reason=reason, confidence="高" if high else "中"))
        hits.sort(key=lambda h: (h["confidence"] != "高", h["file"], h["line"]))
        return hits, weak

    def check(self, changes):
        started = time.monotonic()
        with self.lock:
            errors = self.refresh()
            results = []
            for change in changes:
                hits, weak = self.lost(change["before"], change["after"])
                results.append(dict(change, hits=hits, weak=weak))
            return {"ok": not errors, "errors": errors, "scanned": len(self.cache), "limitations": LIMITS,
                    "changes": results, "elapsedMs": round((time.monotonic()-started)*1000)}


def compare_file(name, before, after):
    """配列の構造がずれた場面を保留し、後続行を丸ごと差分にしない。"""
    def groups(raw):
        result = defaultdict(list)
        doc = data.parse(raw)
        for row in data.rows(doc):
            result[(row["scene"], row["branch"])].append(row)
        return result

    def structure(rows):
        return [(row["path"], row["speaker"], row["type"], row["segment"]) for row in rows]

    old, new = groups(before), groups(after)
    changes, uncertain = [], []
    for scene, branch in dict.fromkeys([*old, *new]):
        a, b = old[(scene, branch)], new[(scene, branch)]
        context = {"file": name, "scene": scene, "branch": branch}
        if a == b:
            continue
        pairs = [(x, y) for x, y in zip(a, b) if x["text"] != y["text"]]
        # 同じ長さの入替・挿入＋削除も、別の位置へ移った原文があれば保留する。
        moved = {x["text"] for x, _ in pairs} & {y["text"] for _, y in pairs}
        if structure(a) != structure(b) or moved:
            uncertain.append(dict(context, reason="追加・削除・移動または構造の変更"))
            continue
        for x, y in pairs:
            where = dict(context, path=x["path"], speaker=x["speaker"])
            if not data.editable(x) or not data.editable(y):
                uncertain.append(dict(where, reason="制御・差し込み行の変更"))
            else:
                changes.append(dict(where, before=x["text"], after=y["text"]))
    return changes, uncertain


def git_diff(root, base=None, staged=False):
    def git(*args):
        result = subprocess.run(["git", *args], cwd=root, timeout=60, capture_output=True)
        if result.returncode:
            raise ValueError(result.stderr.decode(errors="replace").strip() or "Gitの差分取得に失敗しました")
        return result.stdout

    rev = ""
    if base or staged:
        rev = git("rev-parse", "--verify", "--end-of-options", (base or "HEAD") + "^{commit}").decode().strip()
    args = (["--cached"] if staged else []) + ([rev] if rev else [])
    entries = git("diff", "--no-ext-diff", "--no-renames", "--name-status", "-z", *args,
                  "--", "data/dialogue/*.json").decode().split("\0")
    changes, uncertain = [], []
    for status, path in zip(entries[::2], entries[1::2]):
        name = Path(path).name
        if status != "M" or not re.fullmatch(r"data/dialogue/[\w.-]+\.json", path):
            uncertain.append({"file": path, "reason": f"ファイルの追加・削除等（{status}）"})
            continue
        before = git("show", f"{rev}:{path}")
        after = git("show", ":" + path) if staged else data.file_path(root / "data/dialogue", name).read_bytes()
        diff, review = compare_file(name, before, after)
        changes.extend(diff)
        uncertain.extend(review)
    return changes, uncertain


def describe(report):
    print(f"走査 {report['scanned']} ファイル　{report['elapsedMs']} ms　変更 {len(report['changes'])} 件")
    for err in report["errors"]:
        print("走査失敗", err)
    for item in report.get("uncertain", []):
        print("要確認", item["file"], item.get("scene", ""), item.get("branch") or "", item["reason"])
    for change in report["changes"]:
        where = " ".join(change.get(k) or "" for k in ("file", "scene", "branch", "path"))
        print(f"\n{where.strip()}　{change['before']!r} → {change['after']!r}")
        for hit in change["hits"]:
            print(f"  {hit['kind']} {hit['file']}:{hit['line']} {hit['operation']} "
                  f"{hit['reason']}（{hit['confidence']}）{hit['anchor']!r}\n    {hit['excerpt']}")
        for group in change["weak"]:
            example = group["examples"][0]
            print(f"  低確度 {group['anchor']!r} {group['count']} 件　例 {example['file']}:{example['line']}")
        if not change["hits"] and not change["weak"] and report["ok"]:
            print("  静的な候補なし")
    print(report["limitations"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", help="変更前の台詞")
    parser.add_argument("--after", help="変更後の台詞")
    parser.add_argument("--base", help="比較元のGitコミット。既定は作業ツリーならindex、ステージ済みならHEAD")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--staged", action="store_true", help="ステージ済みの台詞を調べる")
    mode.add_argument("--worktree", action="store_true", help="作業ツリーを調べる（既定）")
    parser.add_argument("--json", action="store_true", help="結果をJSONで出力")
    args = parser.parse_args()
    explicit = args.before is not None or args.after is not None
    if explicit and (None in (args.before, args.after) or args.base or args.staged or args.worktree):
        parser.error("--before と --after は対で指定し、Gitの指定と併用しないでください")
    try:
        if explicit:
            changes, uncertain = [{"before": args.before, "after": args.after}], []
        else:
            changes, uncertain = git_diff(ROOT, args.base, args.staged)
        report = ReferenceIndex().check(changes)
        report["uncertain"] = uncertain
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        report = {"ok": False, "errors": [str(exc)], "scanned": 0, "changes": [],
                  "limitations": LIMITS, "elapsedMs": 0}
    if args.json:
        print(json.dumps(report, ensure_ascii=False))
    else:
        describe(report)
    return 0 if report["ok"] else 2


if __name__ == "__main__":
    sys.exit(main())
