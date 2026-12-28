"""台詞レビューの指摘台帳。提案の採否と台本への保存を独立して記録する。"""
from __future__ import annotations

import io
import json
import re
import secrets
import sqlite3
import subprocess
from collections import Counter, OrderedDict
from contextlib import closing
from datetime import datetime, timezone

import text_editor_data as data
from text_editor_review import identity, scene_matches

FORMAT = "suien-dialogue-review"
DECISIONS = ("未選択", "採用", "別案で直す", "見送り", "保留")
LEGACY_FIELDS = {"id", "game", "file", "scene", "line", "speaker", "prev", "original",
                 "next", "proposal", "category", "reason"}
REQUIRED = {"id", "theme", "revision", "file", "scene", "speaker", "prev", "original", "next", "reason"}
OPTIONAL = {"branch", "proposal", "decision", "decisionReason", "legacy", "game", "line",
            "binding", "history", "change", "revisitOf"}
# 旧原票の呼称。通常の表示名は data/characters.json を優先して読む。
ALIASES = {
    "naru": {"なる"}, "ayatori": {"洞吹"}, "sensu": {"千翠"}, "kuraudo": {"クラウド（†黒羅雨℃†）"},
    "customer": {"客", "祭りの休憩所の客", "海の家の店主"}, "regulara": {"常連A"}, "regularb": {"常連B"},
    "samechan": {"コロちゃん", "サメちゃん（コロちゃん）", "サメちゃん（管制AIナビ）"},
    "sai": {"サイ（写真屋のおじいさん）", "サイ（ローラン）"}, "tsumugi": {"つむぎ（ロゼ）"},
}


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def load(text):
    return json.loads(text, object_pairs_hook=data._unique, parse_constant=data._bad_number)


def text_field(value, label, *, empty=False, maximum=10000):
    if not isinstance(value, str) or (not empty and not value.strip()) or len(value) > maximum:
        raise ValueError(f"「{label}」が空欄、長すぎる、または文字列ではありません")
    value.encode("utf-8")
    return value


def validate_entry(value):
    if not isinstance(value, dict) or not REQUIRED <= value.keys() or value.keys() - REQUIRED - OPTIONAL:
        raise ValueError("指摘の必須項目が足りないか、未対応の項目があります")
    for field in REQUIRED:
        text_field(value[field], field, empty=field in {"speaker", "prev", "next"})
    entry = {"proposal": "", "decision": "未選択", "decisionReason": "", "branch": None,
             "history": [], "change": "新規", **value}
    for field in ("proposal", "decisionReason", "binding", "game", "revisitOf"):
        text_field(entry.get(field, ""), field, empty=True)
    if entry["decision"] not in DECISIONS or entry["change"] not in ("新規", "変更", ""):
        raise ValueError("判断または点検状態を確認してください")
    if entry["branch"] is not None:
        text_field(entry["branch"], "branch")
    for field in ("legacy", "line"):
        if field in entry and (type(entry[field]) is not int or entry[field] < 1):
            raise ValueError("案番号または行番号が不正です")
    if not isinstance(entry["history"], list):
        raise ValueError("保存履歴の形式が不正です")
    last = entry["original"]
    for saved in entry["history"]:
        if not isinstance(saved, dict) or set(saved) != {"before", "after", "path", "version", "at", "proposal"}:
            raise ValueError("保存履歴の項目が不正です")
        for field, value in saved.items():
            text_field(value, field, empty=field == "proposal")
        if saved["before"] != last or saved["path"] != entry.get("binding"):
            raise ValueError("履歴の原文または位置が連続していません")
        last = saved["after"]
    return entry


def validate_coverage(item):
    required = {"theme", "file", "scene", "revision"}
    if not isinstance(item, dict) or not required <= item.keys() or item.keys() - required - {"reads", "count", "sceneHash", "spacingHash"}:
        raise ValueError("点検済み場面の項目が不正です")
    for key in required:
        text_field(item[key], key)
    for field in ("sceneHash", "spacingHash"):
        if field in item and not re.fullmatch(r"[a-f0-9]{64}", text_field(item[field], "場面の版")):
            raise ValueError("点検した場面の版が不正です")
    for key in ("reads", "count"):
        if key in item and (type(item[key]) is not int or item[key] < 0):
            raise ValueError("通読回数または指摘件数が不正です")
    return item


def old_revision(directory):
    state = (directory / "STATE.md").read_text(encoding="utf-8")
    revision = re.search(r"対象は .*?\x60([0-9a-f]{40})\x60", state)
    return revision[1] if revision else None


def old_material(directory):
    raw = (directory / "index.html").read_text(encoding="utf-8")
    source = re.search(r'<script id="source" type="application/json">(.*?)</script>', raw, re.S)
    revision = old_revision(directory)
    if not source or not revision:
        raise ValueError("旧原票または点検版を確認できません")
    rows = load(source[1])
    by_id = {r["id"]: r for r in rows}
    if len(by_id) != len(rows):
        raise ValueError("原票の案番号が重複しています")
    coverage = []
    # 指摘のない場面も番号別のカバー表から引き継ぐ。補足表の二重計上はしない。
    for path in sorted((directory / "coverage").glob("[0-9][0-9].md")):
        name = None
        for line in path.read_text(encoding="utf-8").splitlines():
            heading = re.match(r"^## \x60([^\x60]+)\x60", line)
            if heading:
                name = heading[1]
            if re.match(r"^\| \d+ ", line):
                row = re.match(r"^\| \d+ \| \x60([^\x60]+)\x60 \| 既読 (\d+)回 \| (.*?) \|", line)
                if not row or not name:
                    raise ValueError(f"{path.name} の点検記録を確認できません")
                coverage.append({"theme": "旧選別", "file": name, "scene": row[1], "reads": int(row[2]),
                                 "count": len(re.findall(r"\d+", row[3])), "revision": revision})
    if not coverage:
        raise ValueError("旧点検のカバー表がありません")
    return by_id, revision, coverage


def convert_legacy(record, source, revision):
    if not isinstance(record, dict) or not LEGACY_FIELDS <= record.keys() or record.keys() - LEGACY_FIELDS - {"decision", "uid"}:
        raise ValueError("旧選別画面の書き出し形式を確認してください")
    if type(record["id"]) is not int:
        raise ValueError("案番号を確認してください")
    original = source.get(record["id"])
    if (not original or any(original[field] != record[field] for field in LEGACY_FIELDS)
            or record.get("uid", original["uid"]) != original["uid"]):
        raise ValueError(f"案 {record['id']} が原票と一致しません。元の書き出しを選んでください")
    result = {k: v for k, v in record.items() if k not in ("id", "category", "uid")}
    return dict(result, id=original["uid"], legacy=record["id"], theme=record["category"], revision=revision)


def parse_import(value, directory):
    source = None
    if isinstance(value, list) or value is None:
        source, revision, coverage = old_material(directory)
        if value is None:
            value = list(source.values())
        if not value:
            raise ValueError("指摘がありません")
        incoming = [convert_legacy(r, source, revision) for r in value]
        if len(incoming) != len(source):
            coverage = []  # 部分的な入力から全場面の点検済みを推測しない。
    elif (isinstance(value, dict) and value.get("format") == FORMAT and type(value.get("version")) is int
          and value["version"] == 1 and not value.keys() - {"format", "version", "entries", "coverage"}):
        incoming, coverage = value.get("entries"), value.get("coverage", [])
        if not isinstance(incoming, list) or not isinstance(coverage, list) or not (incoming or coverage):
            raise ValueError("指摘または点検済み場面を配列で指定してください")
    else:
        raise ValueError("未対応の形式または版です。旧選別のJSONか台帳v1を指定してください")
    entries, covered = {}, {}
    for i, row in enumerate(incoming, 1):
        try:
            record = validate_entry(row)
            if "legacy" in record:
                if source is None:
                    source, revision, _ = old_material(directory)
                old = source.get(record["legacy"])
                if not old:
                    raise ValueError("原票にない案番号です")
                canonical = convert_legacy(old, source, revision)
                if any(record.get(k) != v for k, v in canonical.items()):
                    raise ValueError("旧指摘の内容が原票と一致しません")
            key = identity(record["theme"], record["id"])
            if key in entries:
                raise ValueError("同じテーマで指摘IDが重複しています")
            entries[key] = record
        except ValueError as exc:
            raise ValueError(f"指摘 {i} 件目　{exc}") from exc
    for item in coverage:
        validate_coverage(item)
        key = coverage_key(item)
        if key in covered:
            raise ValueError("同じ場面・版の点検記録が重複しています")
        covered[key] = item
    return entries, covered


def coverage_key(item):
    return identity(item["theme"], item["file"], item["scene"], item["revision"])


def speaker_names(root):
    names = {"": {"", "地の文"}}
    for c in load((root / "data/characters.json").read_text(encoding="utf-8")):
        name = re.sub(r"（[^）]*）", "", c["name"]).split(" / ")[0].strip().replace(" ", "")
        names[c["id"]] = {c["id"], name, c.get("display_name", name), *ALIASES.get(c["id"], ())}
    return names


def resolve(record, files, book_for, names):
    """文字列の位置はヒントに限定し、編集先は台本の正規の列挙結果だけから選ぶ。"""
    file = files.get(record["file"])
    if record.get("game", "本編") != "本編" or not record["file"].startswith("data/dialogue/"):
        return "未対応", "水煙VS・JS・表示文など台詞JSON以外", None
    if file is None:
        return "要再確認", "対象ファイルが見つかりません", None
    book = book_for(file)
    rows = [r for r in book.rows.values() if r["scene"] == record["scene"]
            and ("legacy" in record or r["branch"] == record["branch"])]
    if not rows:
        return "要再確認", "場面・分岐が移動、または編集できる本文がありません", None
    latest = record["history"][-1] if record["history"] else None
    text = latest["after"] if latest else record["original"]
    options = [r for r in rows if r["text"] == text]
    if not options:
        explanation = "複数行にわたる案、または本文が変更済み" if "\n" in text else "原文が変更済み、または別の行に移動"
        return "要再確認", explanation, None
    if len(options) > 1:
        return "要再確認", "同じ本文の候補が複数あります", None
    row = options[0]
    path = row["path"]
    if record.get("binding", path) != path or (latest and latest["path"] != path):
        return "要再確認", "取込時から配列の位置が変わりました", None
    if record["speaker"] not in names.get(row["speaker"], {row["speaker"]}):
        return "要再確認", "話者が一致しません", None
    prev, following = book.context(path)
    if ((prev[-1]["text"] if prev else "") != record["prev"] or
            (following[0]["text"] if following else "") != record["next"]):
        return "要再確認", "前後の台詞または分岐の境界が変わりました", None
    return "一致", "", (file, path)


def plain(value):
    return re.sub(r"[、。 \u3000]", "", value)


def scene_hashes(doc):
    """場面全体と、本文・本心の句読点と空白だけを無視した版を別に持つ。"""
    def normalized(value):
        if isinstance(value, dict):
            return {k: plain(v) if k in ("text", "inner") and isinstance(v, str) else normalized(v)
                    for k, v in value.items()}
        if isinstance(value, list):
            return [normalized(v) for v in value]
        return value

    def digest(scene):
        return data.version(json.dumps(scene, sort_keys=True, ensure_ascii=False,
                            separators=(",", ":"), default=str).encode())

    return {s["dialogue_id"]: (digest(s), digest(normalized(s)))
            for s in doc.get("dialogues", []) if s.get("dialogue_id")}


def legacy_scene_hashes(root, names):
    """旧原票指定のコミットと手元にある台本だけを一括で読む。浅いcloneでは未照合に残す。"""
    result = {}
    try:
        revision = old_revision(root / "docs/dialogue-selection")
        if not revision:
            return result
        # 読込JSONのパスや版はGitに渡さない。部分cloneでもバックグラウンドで取得しない。
        targets = [name for name in names if re.fullmatch(r"[\w.-]+\.json", name)]
        lines = "".join(f"{revision}:data/dialogue/{name}\n" for name in targets)
        raw = subprocess.run(["git", "--no-lazy-fetch", "cat-file", "--batch"], input=lines.encode(), cwd=root,
                             capture_output=True, timeout=10, check=True).stdout
        stream = io.BytesIO(raw)
        for name in targets:
            header = stream.readline().split()
            if header[-1:] == [b"missing"]:
                continue
            if len(header) != 3 or header[1] != b"blob":
                break
            doc = data.parse(stream.read(int(header[2])))
            stream.read(1)
            result[name, revision] = scene_hashes(doc)
    except (OSError, ValueError, subprocess.SubprocessError):
        pass  # 古い点検版を取得できない場面を「変更なし」と扱わない。
    return result


def current_hint(item, book, names):
    """句読点の変化だけで外れた旧指摘を読み比べる。保存先としては使わない。"""
    original = item["history"][-1]["after"] if item["history"] else item["original"]
    if any("\n" in text for text in (original, item["prev"], item["next"])) or not plain(original):
        return None
    matches = []
    for row in book.rows.values():
        if (row["scene"] != item["scene"] or ("legacy" not in item and row["branch"] != item["branch"])
                or item["speaker"] not in names.get(row["speaker"], {row["speaker"]})
                or plain(row["text"]) != plain(original)):
            continue
        if item.get("binding", row["path"]) != row["path"]:
            continue
        before, after = book.context(row["path"])
        if (plain(before[-1]["text"] if before else "") == plain(item["prev"])
                and plain(after[0]["text"] if after else "") == plain(item["next"])):
            matches.append((row, before, after))
    if len(matches) != 1:
        return None
    row, before, after = matches[0]
    if sum(r["scene"] == row["scene"] and r["branch"] == row["branch"] and r["text"] == row["text"]
           for r in book.rows.values()) != 1:
        return None
    if row["text"] == original and (before[-1]["text"] if before else "") == item["prev"] and (
            after[0]["text"] if after else "") == item["next"]:
        return None
    return {"original": row["text"], "prev": before[-1]["text"] if before else "",
            "next": after[0]["text"] if after else "", "speaker": row["speaker"], "branch": row["branch"],
            "binding": row["path"], "revision": book.version}


class Ledger:
    """すべての更新はエディタのロック内。取込の確認から決定まで原本と台帳を変更しない。"""

    def __init__(self, review):
        self.review = review
        self.db = review.db.with_suffix(".ledger.sqlite3")
        self.entries, self.coverage = {}, {}
        self.revision = ""
        self.sessions = OrderedDict()
        self.plan = None
        self.scene_versions = {}
        self.legacy_versions = None
        self.names = speaker_names(review.root)
        if self.db.exists():
            with closing(sqlite3.connect(self.db)) as db:
                self.revision = db.execute("SELECT value FROM revision").fetchone()[0]
                for kind, key, body in db.execute("SELECT kind, id, body FROM records ORDER BY rowid"):
                    if kind == "entry":
                        self.entries[key] = validate_entry(load(body))
                    else:
                        self.coverage[key] = validate_coverage(load(body))

    def store(self, entries, coverage):
        new = secrets.token_hex(16)
        try:
            self.db.parent.mkdir(parents=True, exist_ok=True)
            with closing(sqlite3.connect(self.db)) as db, db:
                db.execute("BEGIN IMMEDIATE")
                db.execute("CREATE TABLE IF NOT EXISTS revision (value TEXT)")
                db.execute("CREATE TABLE IF NOT EXISTS records "
                           "(kind TEXT, id TEXT, body TEXT, PRIMARY KEY(kind,id))")
                old = db.execute("SELECT value FROM revision").fetchone()
                if (old[0] if old else "") != self.revision:
                    raise data.Conflict("別のサーバで台帳が更新されました。再起動して確認してください")
                for kind, records in (("entry", entries), ("coverage", coverage)):
                    db.executemany("INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) "
                                   "DO UPDATE SET body=excluded.body",
                                   [(kind, key, dump(record)) for key, record in records.items()])
                db.execute("DELETE FROM revision")
                db.execute("INSERT INTO revision VALUES (?)", (new,))
        except (OSError, sqlite3.Error) as exc:
            raise ValueError(f"台帳を保存できません。空き容量と権限を確認してください。{exc}") from exc
        self.entries.update(entries)
        self.coverage.update(coverage)
        self.revision = new

    def export(self):
        return {"format": FORMAT, "version": 1, "entries": list(self.entries.values()),
                "coverage": list(self.coverage.values())}

    def files(self):
        return {"data/dialogue/" + p.name: p.name for p in self.review.directory.glob("*.json")
                if p.is_file() and not p.is_symlink()}

    def summary(self):
        return {"themes": sorted({e["theme"] for e in self.entries.values()}),
                "coverageThemes": sorted({c["theme"] for c in self.coverage.values()}),
                "entries": len(self.entries), "coverage": len(self.coverage),
                "empty": sum(e.get("count") == 0 for e in self.coverage.values())}

    def preview(self, args):
        if args.get("builtin") is True:
            value = None
        else:
            source = args["source"]
            if not isinstance(source, str) or len(source.encode("utf-8")) > 8 * 1024 * 1024:
                raise ValueError("8MB以内のJSONを選んでください")
            value = load(source)
            if value is None:
                raise ValueError("空の台帳は取り込めません")
        incoming, coverage = parse_import(value, self.review.root / "docs/dialogue-selection")
        files = self.files()
        versions, edits, conflicts = {}, {}, {}
        counts = Counter({"一致": 0, "要再確認": 0, "未対応": 0, "競合": 0})
        reasons = Counter()
        changed = added = comparable = 0
        for key, item in incoming.items():
            previous = self.entries.get(key)
            if previous:
                fields = REQUIRED | {"proposal", "branch"}
                different = any(previous[k] != item[k] for k in fields)
                if different:
                    item["change"] = "変更"
                    changed += 1
                else:
                    if "binding" in previous:
                        item.setdefault("binding", previous["binding"])
                    if previous["history"] and not item["history"]:
                        item["history"] = previous["history"]
                    item["change"] = previous["change"]
                conflict = any(previous[k] != item[k] for k in ("decision", "decisionReason", "history"))
                conflict = (different or conflict) and bool(
                    previous["decision"] != "未選択" or previous["decisionReason"] or previous["history"])
            else:
                added += 1
                conflict = False
            status, reason, target = resolve(item, files, self.review.book, self.names)
            book = self.review.book(files[item["file"]]) if item["file"] in files else None
            if book:
                versions[book.name] = book.version
            if target:
                item["binding"] = target[1]
            elif status == "要再確認" and book and current_hint(item, book, self.names):
                comparable += 1
            if conflict:
                counts["競合"] += 1
                conflicts[key] = {"key": key, "theme": item["theme"], "id": item.get("legacy", item["id"]),
                                  "before": previous["decision"], "after": item["decision"],
                                  "oldReason": previous["decisionReason"], "newReason": item["decisionReason"],
                                  "different": different, "status": status}
            else:
                counts[status] += 1
            if reason:
                reasons[reason] += 1
            if previous != item:
                edits[key] = item
        token = secrets.token_hex(16)
        additions = {k: v for k, v in coverage.items() if k not in self.coverage}
        self.plan = (token, self.revision, versions, edits, additions, conflicts)
        return {"token": token, "counts": counts, "reasons": reasons, "added": added, "changed": changed,
                "total": len(incoming), "coverage": len(additions), "conflicts": list(conflicts.values()),
                "comparable": comparable}

    def apply(self, request):
        if not self.plan or self.plan[0] != request["token"] or self.plan[1] != self.revision:
            raise data.Conflict("取込確認の期限が切れました。再度ファイルを選んでください")
        _, _, versions, edits, covered, conflicts = self.plan
        if any(self.review.book(name).version != revision for name, revision in versions.items()):
            raise data.Conflict("確認中に台本が更新されました。再度照合してください")
        choices = request.get("choices", {})
        if (not isinstance(choices, dict) or choices.keys() != conflicts.keys()
                or not all(v in ("local", "incoming") for v in choices.values())):
            raise ValueError("競合した判断を選択してください")
        accepted = {k: v for k, v in edits.items() if choices.get(k) != "local"}
        if accepted or covered:
            self.store(accepted, covered)
        self.plan = None
        return self.summary()

    def session(self, token):
        snap = self.sessions.get(token)
        if not snap or snap["version"] != self.revision:
            raise data.Conflict("台帳が更新されたか一覧の期限が切れました。再抽出してください")
        self.sessions.move_to_end(token)
        return snap

    def selected(self, request):
        snap = self.session(request["token"])
        index = request["index"]
        if type(index) is not int or not 0 <= index < len(snap["keys"]):
            raise ValueError("指摘の位置が不正です")
        return snap, snap["keys"][index]

    @staticmethod
    def label(item, status):
        if status != "一致":
            return status
        if item["history"] and item["history"][-1]["after"] != item["original"]:
            return "修正済み"
        return "未確認" if item["decision"] == "未選択" else item["decision"]

    def extract(self, args):
        files = self.files()
        size = args.get("size", 20)
        if type(size) is not int or size not in (10, 20, 50):
            raise ValueError("表示件数を選択してください")
        query, theme, state = (args.get(k, "").strip() for k in ("query", "theme", "ledgerState"))
        keys, versions, labels = [], {}, []
        resume = args.get("resume") or {}
        focus = 0
        for key, item in self.entries.items():
            if args.get("file") and files.get(item["file"]) != args["file"]:
                continue
            if theme and item["theme"] != theme:
                continue
            if not scene_matches(args.get("scene", ""), item["scene"], item["scene"]):
                continue
            if query and not (query in (item["id"], str(item.get("legacy", ""))) or
                              item.get("revisitOf") == "案 " + query or any(
                    query in item[k] for k in ("file", "scene", "speaker", "original", "proposal", "reason", "decisionReason"))):
                continue
            status, _, target = resolve(item, files, self.review.book, self.names)
            if args.get("speaker") and args["speaker"] != item["speaker"]:
                if not target or (self.review.book(target[0]).rows[target[1]]["speaker"] or "地の文") != args["speaker"]:
                    continue
            label = self.label(item, status)
            if state == "区切り差":
                file = files.get(item["file"])
                if status != "要再確認" or not file or not current_hint(item, self.review.book(file), self.names):
                    continue
            elif state == "変更分":
                if status != "要再確認" and item["change"] != "変更":
                    continue
            elif state and state not in (status, label, item["change"], item["decision"]):
                continue
            if item["file"] in files:
                name = files[item["file"]]
                versions[name] = self.review.book(name).version
            if key == resume.get("ledgerKey"):
                focus = len(keys)
            keys.append(key)
            labels.append(label)
        token = secrets.token_hex(16)
        self.sessions[token] = {"keys": keys, "labels": labels, "size": size, "files": files,
                                "version": self.revision, "versions": versions}
        if len(self.sessions) > 8:
            self.sessions.popitem(last=False)
        return dict(self.page(token, focus // size), focus=focus, summary=self.summary())

    def row(self, snap, index):
        key = snap["keys"][index]
        item = self.entries[key]
        file = snap["files"].get(item["file"])
        if file and self.review.book(file).version != snap["versions"][file]:
            raise data.Conflict(f"{file} が変わりました。再抽出して照合してください")
        status, reason, target = resolve(item, snap["files"], self.review.book, self.names)
        if target:
            row = self.review.book(target[0]).entry(target[1])
        else:
            row = {"editable": False, "text": item["original"], "file": item["file"], "path": "",
                   "scene": item["scene"], "branch": item["branch"], "speaker": item["speaker"]}
        if file and status == "要再確認":
            book = self.review.book(file)
            if any(r["scene"] == item["scene"] for r in book.rows.values()):
                row["readFile"] = file
                row["currentHint"] = current_hint(item, book, self.names)
        label = self.label(item, status)
        snap["labels"][index] = label
        return dict(row, finding=item, ledgerKey=key, index=index, state=label, match=status, problem=reason)

    def page(self, token, page):
        snap = self.session(token)
        size, total = snap["size"], len(snap["keys"])
        if type(page) is not int or page < 0 or (page and page*size >= total):
            raise ValueError("ページ番号を確認してください")
        rows = [self.row(snap, n) for n in range(page*size, min(total, (page+1)*size))]
        return {"rows": rows, "page": page, "size": size, "total": total,
                "token": token, "counts": Counter(snap["labels"])}

    def decide(self, request):
        snap, key = self.selected(request)
        if request["decision"] not in DECISIONS:
            raise ValueError("判断を選び直してください")
        reason = text_field(request["reason"], "判断理由", empty=True)
        self.row(snap, request["index"])
        entry = dict(self.entries[key], decision=request["decision"], decisionReason=reason, change="")
        self.store({key: entry}, {})
        snap["version"] = self.revision
        row = self.row(snap, request["index"])
        return {"row": row, "counts": Counter(snap["labels"])}

    def validate_save(self, request, name, path):
        snap, key = self.selected(request)
        row = self.row(snap, request["index"])
        if not row["editable"] or (row["file"], row["path"]) != (name, path):
            raise data.Conflict("この指摘は現在の台詞と一致しません。保存を中止しました")
        snap["target"] = (key, name, path)

    def saved(self, request, revision):
        snap, key = self.selected(request)
        entry = self.entries[key]
        saved_key, file, path = snap.pop("target")
        if saved_key != key:
            raise data.Conflict("保存対象が変わりました。台帳を再確認してください")
        book = self.review.book(file)
        if book.version != revision:
            raise data.Conflict("保存直後に台本が更新されました。再抽出してください")
        history = entry["history"]
        stamp = {"path": path, "version": revision, "before": history[-1]["after"] if history else entry["original"],
                 "after": book.rows[path]["text"], "proposal": entry["proposal"],
                 "at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        self.store({key: dict(entry, history=[*history, stamp], binding=path, change="")}, {})
        snap["version"] = self.revision
        snap["versions"][file] = revision
        # 同じ台詞の別テーマは独立。保存した項目以外の解決を再評価する。
        for i, k in enumerate(snap["keys"]):
            if self.entries[k]["file"] == entry["file"]:
                self.row(snap, i)

    def revisit(self, request):
        """旧判断を残して現行版の点検を開始。元の案には触れず、この操作では台本も変更しない。"""
        snap, key = self.selected(request)
        row = self.row(snap, request["index"])
        hint = row.get("currentHint")
        if not hint or request.get("hint") != hint:
            raise data.Conflict("現行の前後を確認し直してください")
        original = self.entries[key]
        source = "案 " + str(original["legacy"]) if "legacy" in original else original["id"]
        identifier = "再点検-" + identity(key, hint["binding"], hint["original"], hint["prev"], hint["next"])[:24]
        entry = validate_entry(dict(hint, id=identifier, theme=original["theme"], scene=original["scene"],
                                    file=original["file"], reason=original["reason"], proposal=original["proposal"],
                                    revisitOf=source))
        status, _, target = resolve(entry, self.files(), self.review.book, self.names)
        if status != "一致" or target != (row["readFile"], hint["binding"]):
            raise data.Conflict("現行の指摘を一意に照合できません。場面を確認してください")
        new_key = identity(entry["theme"], identifier)
        if new_key not in self.entries:
            self.store({new_key: entry}, {})
        return {"id": identifier, "theme": entry["theme"], "summary": self.summary()}

    def scene_index(self, book):
        cached = self.scene_versions.get(book.name)
        if not cached or cached[0] != book.version:
            cached = (book.version, scene_hashes(book.doc), {r["scene"] for r in book.rows.values()})
            self.scene_versions[book.name] = cached
        return cached[1], cached[2]

    def cover(self, request):
        theme = text_field(request["theme"], "テーマ", maximum=160)
        scene = text_field(request["scene"], "場面ID", maximum=256)
        file = request["file"]
        if file not in self.files().values():
            raise ValueError("1つの台詞ファイルを選択してください")
        book = self.review.book(file)
        if request.get("version", book.version) != book.version:
            raise data.Conflict("通読中に台本が変わりました。再抽出してから記録してください")
        scenes, _ = self.scene_index(book)
        if scene not in scenes:
            raise ValueError("選択したファイルにある場面IDを正確に指定してください")
        path = "data/dialogue/" + file
        count = sum(r["file"] == path and r["scene"] == scene and
                    (r["theme"] == theme or (theme == "旧選別" and "legacy" in r)) for r in self.entries.values())
        item = {"theme": theme, "file": path, "scene": scene, "revision": book.version, "count": count,
                "sceneHash": scenes[scene][0], "spacingHash": scenes[scene][1]}
        self.store({}, {coverage_key(item): item})
        return self.summary()

    def recheck(self, request):
        theme = text_field(request["theme"], "テーマ")
        files = self.files()
        start = request.get("start", 0)
        if type(start) is not int or start < 0:
            raise ValueError("開始位置が不正です")
        previous = {}
        for item in self.coverage.values():
            if item["theme"] == theme:
                previous.setdefault((item["file"], item["scene"]), []).append(item)
        if self.legacy_versions is None and theme == "旧選別" and previous:
            self.legacy_versions = legacy_scene_hashes(self.review.root, files.values())
        states = ("未点検", "変更あり", "区切り差", "版未照合", "点検済み")
        groups = {s: [] for s in states}
        for path, file in sorted(files.items()):
            if request.get("file") and request["file"] != file:
                continue
            book = self.review.book(file)
            scenes, readable = self.scene_index(book)
            for scene, (digest, spacing) in scenes.items():
                records = previous.get((path, scene), [])
                status = "版未照合" if records else "未点検"
                for record in records:
                    saved, normalized = record.get("sceneHash"), record.get("spacingHash")
                    if not saved and theme == "旧選別":
                        versions = (self.legacy_versions or {}).get((file, record["revision"]), {})
                        saved, normalized = versions.get(scene, (None, None))
                    if digest == saved or record["revision"] == book.version:
                        status = "点検済み"
                        break
                    if normalized == spacing:
                        status = "区切り差"
                    elif saved and status != "区切り差":
                        status = "変更あり"
                groups[status].append({"file": file, "scene": scene, "status": status, "readable": scene in readable})
        state = request.get("state")
        items = groups[state] if state else groups["未点検"] + groups["変更あり"]
        return {"total": len(items), "counts": {k: len(v) for k, v in groups.items()},
                "rows": items[start:start+50]}

    def covered(self, request):
        query = request.get("query", "")
        items = [item for item in reversed(self.coverage.values())
                 if (not query or any(query in item[k] for k in ("scene", "theme", "file", "revision")))
                 and (not request.get("empty") or item.get("count") == 0)]
        start = request.get("start", 0)
        if type(start) is not int or start < 0:
            raise ValueError("開始位置が不正です")
        return {"total": len(items), "rows": items[start:start+50]}

    def api(self, action, request):
        if action == "summary":
            return self.summary()
        if action == "export":
            return self.export()
        if action == "page":
            return self.page(request["token"], request["page"])
        if action == "cancel":
            if self.plan and self.plan[0] == request.get("token"):
                self.plan = None
            return {"ok": True}
        methods = {"preview": self.preview, "apply": self.apply, "extract": self.extract, "decide": self.decide,
                   "cover": self.cover, "covered": self.covered, "recheck": self.recheck,
                   "revisit": self.revisit}
        if action not in methods:
            raise ValueError("台帳の操作が見つかりません")
        return methods[action](request)
