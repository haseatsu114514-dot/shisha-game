"""台詞エディタの一覧。抽出時に順序を固定し、本文と文脈だけをページごとに読む。"""
from __future__ import annotations

import json
import secrets
import sqlite3
from collections import Counter, OrderedDict, defaultdict
from contextlib import closing
from dataclasses import dataclass

import check_typo_regressions as typos
import text_editor_data as data


def identity(*fields):
    return data.version(json.dumps(fields, ensure_ascii=False, separators=(",", ":")).encode())


def scene_matches(query, scene, display):
    """「=場面ID」は通読で同名の接頭辞を持つ別場面を含めない。"""
    return scene == query[1:] if query.startswith("=") else query in display


class Book:
    """場面・分岐・実行時の差し込み境界を越えず、絞り込む前の文脈を保つ。"""

    def __init__(self, name, raw, stamp):
        self.name, self.stamp = name, stamp
        self.version = data.version(raw)
        self.doc = data.parse(raw)
        self.rows = {}
        self.neighbors = {}
        self.skipped = 0
        groups = defaultdict(list)
        for row in data.rows(self.doc):
            if not data.editable(row):
                self.skipped += 1
                continue
            path = row["path"]
            segment = (path.split("/")[0], row["branch"], row["segment"])
            group = groups[segment]
            self.neighbors[path] = (group, len(group))
            group.append(row)
            self.rows[path] = row
        self.order = {key: n for n, key in enumerate(self.rows)}

    def context(self, path, radius=1):
        group, i = self.neighbors[path]
        return group[max(0, i-radius):i], group[i+1:i+1+radius]

    def fingerprint(self, path):
        before, after = self.context(path)
        return identity(*[(r["path"], r["scene"], r["speaker"], r["text"], r["segment"])
                          for r in [*before, self.rows[path], *after]])

    def entry(self, path, radius=1):
        before, after = self.context(path, radius)
        return dict(self.rows[path], file=self.name, version=self.version, editable=True,
                    before=before, after=after, ordinal=self.order[path])


@dataclass
class Snapshot:
    token: str
    theme: str
    size: int
    keys: list
    versions: dict
    states: list
    counts: Counter
    skipped: int
    unlinked: list
    hints: dict

    def set_state(self, index, value):
        self.counts[self.states[index]] -= 1
        self.states[index] = value
        self.counts[value] += 1


class Review:
    def __init__(self, root, directory, branch):
        self.directory = directory
        self.root = root
        self.workspace = identity(str(directory.resolve()), branch)[:24]
        self.db = root / ".codex/artifacts/text-editor" / (self.workspace + ".sqlite3")
        self.books = {}
        self.sessions = OrderedDict()
        self.marks = {}
        self.originals = defaultdict(set)
        self.warning = ""
        if self.db.is_file():
            try:
                with closing(sqlite3.connect(self.db)) as db:
                    for key, stamp, state, original in db.execute("SELECT id, fingerprint, state, original FROM marks"):
                        self.marks[key] = stamp, state, original
                        if state != "未確認":
                            theme, name, scene, branch, path = json.loads(key)
                            self.originals[theme, name, scene, branch, original].add(path)
            except (sqlite3.Error, ValueError, TypeError) as exc:
                self.warning = f"判断記録を読み込めません。書き込みを停止しました。{exc}"

    def book(self, name):
        path = data.file_path(self.directory, name)
        stat = path.stat()
        stamp = (stat.st_mtime_ns, stat.st_ctime_ns, stat.st_size)
        if name not in self.books or self.books[name].stamp != stamp:
            try:
                self.books[name] = Book(name, path.read_bytes(), stamp)
            except (ValueError, AttributeError, TypeError) as exc:
                raise ValueError(f"{name} を読めません。{exc}") from exc
        return self.books[name]

    @staticmethod
    def key(theme, book, path):
        row = book.rows[path]
        return json.dumps([theme, book.name, row["scene"], row["branch"], path], ensure_ascii=False)

    def state(self, theme, book, path):
        prior = self.marks.get(self.key(theme, book, path))
        if prior:
            return prior[1] if prior[0] == book.fingerprint(path) else "要再確認"
        if self.originals:
            row = book.rows[path]
            stamp = identity(row["speaker"], row["text"])
            for previous in self.originals.get((theme, book.name, row["scene"], row["branch"], stamp), ()):
                old = book.rows.get(previous)
                if not old or identity(old["speaker"], old["text"]) != stamp:
                    return "要再確認"
        return "未確認"

    def record(self, theme, book, path, state):
        if self.warning:
            raise ValueError(self.warning)
        key = self.key(theme, book, path)
        fingerprint = book.fingerprint(path)
        row = book.rows[path]
        original = identity(row["speaker"], row["text"])
        group = (theme, book.name, row["scene"], row["branch"])
        try:
            self.db.parent.mkdir(parents=True, exist_ok=True)
            with closing(sqlite3.connect(self.db)) as db, db:
                db.execute("CREATE TABLE IF NOT EXISTS marks (id TEXT PRIMARY KEY, fingerprint TEXT, state TEXT, original TEXT)")
                db.execute("INSERT OR REPLACE INTO marks VALUES (?,?,?,?)", (key, fingerprint, state, original))
        except (OSError, sqlite3.Error) as exc:
            raise ValueError(f"判断を記録できません。空き容量と権限を確認してください。{exc}") from exc
        if key in self.marks:
            self.originals[(*group, self.marks[key][2])].discard(path)
        if state != "未確認":
            self.originals[(*group, original)].add(path)
        self.marks[key] = fingerprint, state, original

    def extract(self, args, names):
        rule, size = args.get("rule", "read"), args.get("size", 20)
        if rule not in ("read", "punctuation", "keyword", "typo") or type(size) is not int or size not in (10, 20, 50):
            raise ValueError("抽出の条件またはページ件数が不正です")
        name = args.get("file", "")
        query, scene, speaker, state = (args.get(k, "").strip() for k in ("query", "scene", "speaker", "state"))
        if rule == "keyword" and not query:
            raise ValueError("キーワードを指定してください")
        if name and name not in names:
            raise ValueError("ファイルを選び直してください")
        theme = rule + ("/" + identity(query) if query else "")
        keys, states, versions = [], [], {}
        speakers = set()
        skipped, hints, unlinked = 0, {}, []
        cases = typos.load_cases(self.root / "tools/typo_cases.json") if rule == "typo" else []
        for file in [name] if name else names:
            book = self.book(file)
            versions[file] = book.version
            skipped += book.skipped
            if cases:
                for pointer, value in typos.visible_texts(book.doc):
                    matches = list(typos.regressions(value, cases))
                    if not matches:
                        continue
                    path = typos.json_pointer(pointer[1:-1])[1:]
                    if pointer[0] == "dialogues" and pointer[-1] == "text" and path in book.rows:
                        hints[file, path] = [c["detect"] + " → " + c["after"] for c in matches]
                    else:
                        unlinked.append(file + "#" + typos.json_pointer(pointer) + "　" + value[:90])
            for path, row in book.rows.items():
                speakers.add(row["speaker"] or "地の文")
                if query and not any(query in row[k] for k in ("text", "speaker", "did")):
                    continue
                if not scene_matches(scene, row["scene"], row["did"]):
                    continue
                if speaker and speaker != (row["speaker"] or "地の文"):
                    continue
                if rule == "punctuation" and not any(c in row["text"] for c in "、。"):
                    continue
                if rule == "typo" and (file, path) not in hints:
                    continue
                mark = self.state(theme, book, path)
                if state and mark != state and not (state == "未確認" and mark == "要再確認"):
                    continue
                keys.append((file, path))
                states.append(mark)
        snapshot = Snapshot(secrets.token_hex(16), theme, size, keys, versions, states, Counter(states),
                            skipped, unlinked, hints)
        self.sessions[snapshot.token] = snapshot
        if len(self.sessions) > 12:
            self.sessions.popitem(last=False)
        focus = self.resume(snapshot, args.get("resume"))
        page = self.page(snapshot.token, focus // size)
        return dict(page, focus=focus, unlinked=unlinked, speakers=sorted(speakers))

    def resume(self, snapshot, dest):
        if not dest or not snapshot.keys:
            return 0
        file, path = dest.get("file"), dest.get("path")
        if (file, path) in snapshot.keys:
            return snapshot.keys.index((file, path))
        # 元の行が絞り込みから消えたときは、台本順で次の候補を開く。
        ordinal = int(dest.get("ordinal", 0))
        for i, (name, key) in enumerate(snapshot.keys):
            if name > file or (name == file and self.book(name).order[key] >= ordinal):
                return i
        return len(snapshot.keys) - 1

    def session(self, token):
        if token not in self.sessions:
            raise data.Conflict("一覧の有効期限が切れました。再抽出してください")
        self.sessions.move_to_end(token)
        return self.sessions[token]

    def selected(self, snap, index):
        if type(index) is not int or not 0 <= index < len(snap.keys):
            raise ValueError("一覧内の位置が不正です")
        name, path = snap.keys[index]
        book = self.book(name)
        if snap.versions[name] != book.version:
            raise data.Conflict(f"{name} が更新されています。再抽出してください")
        return book, path

    def page(self, token, page):
        snap = self.session(token)
        start, total = page * snap.size, len(snap.keys)
        if type(page) is not int or page < 0 or (start and start >= total):
            raise ValueError("ページ番号を確認してください")
        results = []
        for i in range(start, min(total, start+snap.size)):
            book, path = self.selected(snap, i)
            state = self.state(snap.theme, book, path)
            snap.set_state(i, state)
            results.append(dict(book.entry(path), index=i, state=state, hints=snap.hints.get((book.name, path), [])))
        return {"token": token, "rows": results, "counts": dict(snap.counts), "total": total, "page": page,
                "size": snap.size, "skipped": snap.skipped, "warning": self.warning, "workspace": self.workspace}

    def mark(self, request):
        snap = self.session(request["token"])
        index, value = request["index"], request["state"]
        book, path = self.selected(snap, index)
        if value not in ("未確認", "保留", "確認済み", "据え置き"):
            raise ValueError("選択できない判断です")
        if self.state(snap.theme, book, path) != request["previous"]:
            raise data.Conflict("別の画面で判断が変わりました。再抽出してください")
        self.record(snap.theme, book, path, value)
        snap.set_state(index, value)
        return {"counts": dict(snap.counts), "state": value}

    def validate_save(self, request, name, path):
        snap = self.session(request["token"])
        book, target = self.selected(snap, request["index"])
        if name != book.name or path != target:
            raise ValueError("一覧の対象と保存する台詞が異なります")

    def saved(self, request, revision):
        snap = self.session(request["token"])
        index = request["index"]
        name, path = snap.keys[index]
        # 今の一覧で直した隣の行は、連続保存で要再確認に戻さない。
        previous = self.books[name]
        adjoining = [r["path"] for group in previous.context(path) for r in group
                     if self.state(snap.theme, previous, r["path"]) == "修正済み"]
        book = self.book(name)
        if book.version != revision:
            raise data.Conflict("保存直後に台本が更新されました。再抽出してください")
        snap.versions[name] = revision
        self.record(snap.theme, book, path, "修正済み")
        for adjacent in adjoining:
            self.record(snap.theme, book, adjacent, "修正済み")
        snap.set_state(index, "修正済み")
        # 前後の確認記録は文脈が変わる。次ページを含め、件数にも反映する。
        for neighbor in (index - 1, index + 1):
            if 0 <= neighbor < len(snap.keys) and snap.keys[neighbor][0] == name:
                snap.set_state(neighbor, self.state(snap.theme, book, snap.keys[neighbor][1]))
