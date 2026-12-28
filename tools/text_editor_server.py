#!/usr/bin/env python3
"""台詞テキストエディタ（G4）— ブラウザで dialogue JSON を編集し、台詞の検査・Git反映まで行う。

起動:
  python3 tools/text_editor_server.py        # http://127.0.0.1:8321/ を開く
  （必ずリポジトリルートで実行。保存は data/dialogue/*.json へ直接書き戻す）

できること（画面上のボタン）:
  - 検索・編集・保存（本編と共通の組版プレビュー／文字クリックで手動改行）
  - 「台詞の検査」= 台詞リンタを実行（現行版はJSONを直接読むためビルド不要）
  - 「コミット & プッシュ」= data/ の正本を現在のブランチへコミット、任意で push
    （main/master へのコミット・pushは安全のため拒否＝PR運用を壊さない）
    （data/dialogue に変更が無いときはコミットしない＝空コミットを防ぐ）

マニュアル: docs/tools/text_editor_manual.md（アプリ内の「ヘルプ」ボタンからも読める）
"""
import json
import mimetypes
import re
import subprocess
import tempfile
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import text_editor_data as data
from text_editor_review import Review
from text_editor_ledger import Ledger
from check_dialogue_references import ReferenceIndex

ROOT = Path(__file__).resolve().parent.parent
DIALOGUE_DIR = ROOT / "data" / "dialogue"
PORT = 8321

PROTECTED_BRANCHES = {"main", "master", "HEAD", "?"}

# プレビュー専用。リポジトリ全体や任意パスは公開しない。
PREVIEW_FILES = {
    "/ledger.js": "tools/browser/text_editor_ledger.js",
    "/ledger.css": "tools/browser/text_editor_ledger.css",
    "/review.js": "tools/browser/text_editor_review.js",
    "/review.css": "tools/browser/text_editor_review.css",
    "/preview.html": "tools/browser/text_editor_preview.html",
    **{f"/remake/{path}": f"remake/{path}" for path in (
        "css/base.css", "css/rotate-guard.css", "css/vn.css", "css/ui-art.css", "css/ui-inner.css",
        "js/vn/text.js", "js/vn/budoux_ja.js", "js/vn/inner.js", "js/vn/layout.js",
        "fonts/NotoSansJP-Core.woff2", "fonts/NotoSansJP-Bold.woff2", "fonts/NotoSansJP-Supp-Bold.woff2",
        "img/ui/lounge/panel.webp", "img/ui/lounge/button.webp",
    )},
}


def run(cmd, timeout=600):
    """サブプロセスを引数リストで実行（シェルを介さない＝コマンドインジェクション無し）。"""
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def git(*args, timeout=180):
    return run(["git", *args], timeout=timeout)


def current_branch() -> str:
    code, out = git("rev-parse", "--abbrev-ref", "HEAD")
    return out.strip() if code == 0 else "?"


def wrap_js() -> str:
    """現行の組版モジュールの実物を編集画面に配信。グローバル関数として利用。
    同じフォルダからの import（文節モデル）は中身を展開し、別名を付けて差し込む。"""
    vn = ROOT / "remake" / "js" / "vn"

    def inline(m: re.Match) -> str:
        dep = (vn / m.group(3)).read_text(encoding="utf-8")
        dep = re.sub(r"^export const " + m.group(1) + r" =", f"const {m.group(2)} =", dep, flags=re.MULTILINE)
        return dep

    src = (vn / "text.js").read_text(encoding="utf-8")
    src = re.sub(r'^import \{ (\w+) as (\w+) \} from "\./([\w.]+)";$', inline, src, flags=re.MULTILINE)
    return re.sub(r"^export ", "", src, flags=re.MULTILINE)


def list_files():
    return sorted(p.name for p in DIALOGUE_DIR.glob("*.json") if p.is_file() and not p.is_symlink())


def load_lines(fname):
    return data.load_lines(data.file_path(DIALOGUE_DIR, fname))


def save_line(fname, path, text, *, version, original):
    return data.save(data.file_path(DIALOGUE_DIR, fname), path, original, text, version)


def check_command(cmd, timeout=120):
    try:
        code, out = run(cmd, timeout=timeout)
        status = "成功" if code == 0 else "失敗"
    except subprocess.TimeoutExpired:
        status, out = "時間切れ", f"{timeout}秒以内に完了しませんでした"
    except OSError as exc:
        status, out = "未実行", str(exc)
    return status == "成功", f"【{status}】$ {' '.join(cmd)}\n{out.strip()}\n"


def do_validate():
    checks = [check_command(["python3", f"tools/{check}.py"]) for check in ("lint_dialogue", "check_dialogue_links")]
    return all(ok for ok, _ in checks), "\n".join(log for _, log in checks)


def check_layout(records):
    checks = [check_command(["node", "remake/test/text_wrap.mjs"])]
    if records:
        with tempfile.TemporaryDirectory(prefix="text-editor-") as tmp:
            src = Path(tmp) / "changed.json"
            src.write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")
            checks.append(check_command(["node", "tools/check_changed_dialogue_layout.mjs",
                                         "--records", str(src), "--output", tmp], timeout=300))
    else:
        checks.append((True, "対象なし　今回の保存分の組版"))
    return all(ok for ok, _ in checks), "\n".join(log for _, log in checks)


def git_status():
    branch = current_branch()
    head_code, head = git("rev-parse", "HEAD")
    code, out = git("status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all")
    entries = [s for s in out.split("\0") if s]
    changed = sorted(s[3:] for s in entries if s[3:].startswith("data/dialogue/"))
    staged = sorted(s[3:] for s in entries if s[0] not in " ?")
    return {"branch": branch, "head": head.strip(), "changed": changed, "staged": staged,
            "protected": branch in PROTECTED_BRANCHES or bool(code or head_code),
            "dialogueDirty": bool(changed)}


class Workspace:
    """起動時の状態と、このサーバで明示保存した箇所だけを記録する。"""

    def __init__(self):
        self.lock = threading.Lock()
        self.references = ReferenceIndex(ROOT)
        self.reset()
        self.review = Review(ROOT, DIALOGUE_DIR, self.start["branch"])
        self._ledger = None

    @property
    def ledger(self):
        if self._ledger is None:
            self._ledger = Ledger(self.review)
        return self._ledger

    def reset(self):
        self.start = git_status()
        self.versions = {}
        self.changes = {}
        self.mixed = False
        self.checks = {}

    def save(self, body):
        name, path = body["file"], body["path"]
        text, original, expected = body["text"], body["original"], body["version"]
        if not all(isinstance(value, str) for value in (name, path, text, original, expected)):
            raise ValueError("元の台詞とファイルの版が必要です")
        review = body.get("review")
        if review is not None:
            handler = self.ledger if review.get("ledger") is True else self.review
            handler.validate_save(review, name, path)
        first = name not in self.versions
        if first:
            state = git_status()
        raw, updated = save_line(name, path, text, version=expected, original=original)
        revision = data.version(updated)
        if raw != updated:
            if first:
                self.mixed |= (f"data/dialogue/{name}" in state["changed"]
                               or state["head"] != self.start["head"])
            else:
                self.mixed |= expected != self.versions[name]
            self.versions[name] = revision
            key = (name, path)
            old = self.changes.get(key, {}).get("before", original)
            if old == text:
                self.changes.pop(key, None)
            else:
                row = next(r for r in data.rows(data.parse(raw)) if r["path"] == path)
                self.changes[key] = {"file": name, "path": path, "before": old, "after": text,
                                     "scene": row["scene"], "branch": row["branch"], "speaker": row["speaker"]}
        result = {"ok": True, "version": revision, "count": len(self.changes)}
        if review is not None and raw != updated:
            try:
                handler.saved(review, revision)
            except (ValueError, OSError, data.Conflict) as exc:
                # 台本の置換は既に完了済み。記録だけに失敗したことを明示する。
                result["warning"] = str(exc)
        return result

    def status(self):
        state = git_status()
        files = sorted({f"data/dialogue/{name}" for name, _ in self.changes})
        reason = ""
        if state["protected"]:
            reason = "保護ブランチまたはGitの状態を確認できないため反映できません。"
        elif any(self.start[k] != state[k] for k in ("head", "branch")):
            reason = "作業ブランチかHEADが変わりました。差分を手元で確認してください。"
        elif self.mixed or self.start["changed"] or self.start["staged"] or state["staged"]:
            reason = "別の台詞変更またはステージ済みの変更があります。手元で差分を分けてください。"
        elif state["changed"] != files:
            reason = "このエディタの保存以外の差分があります。手元で確認してください。"
        elif not files:
            reason = "今回保存した変更はありません。"
        else:
            for rel in files:
                file = DIALOGUE_DIR / Path(rel).name
                if file.is_symlink() or not file.is_file() or data.version(file.read_bytes()) != self.versions[file.name]:
                    reason = f"保存後に {file.name} が変更されました。"
                    break
        snapshot = [state["head"], state["branch"], sorted(self.versions.items()), state["changed"],
                    [(name, self.review.book(name).version) for name in sorted(self.versions)
                     if (DIALOGUE_DIR / name).is_file() and not (DIALOGUE_DIR / name).is_symlink()]]
        token = data.version(json.dumps(snapshot).encode())
        checks = {key: (value if revision == token else "再検査が必要")
                  for key, (revision, value) in self.checks.items()}
        return {**state, "blocked": reason, "files": files, "changes": list(self.changes.values()),
                "snapshot": token, "checks": checks, "workspace": self.review.workspace}

    def validate(self, layout):
        with self.lock:
            snapshot = self.status()["snapshot"]
            records = []
            for (name, path), change in self.changes.items():
                book = self.review.book(name)
                if self.versions[name] != book.version:
                    raise data.Conflict("保存後に元ファイルが変更されています")
                row = book.rows[path]
                records.append(dict(row, file=name, id=row["scene"], path="/dialogues/" + path))
        # 検査中も他のタブの閲覧を止めない。終了時に検査対象の版を再確認する。
        ok, log = check_layout(records) if layout else do_validate()
        with self.lock:
            changed = (snapshot != self.status()["snapshot"] or
                       any(self.review.book(r["file"]).version != self.versions.get(r["file"]) for r in records))
            if changed:
                return {"ok": False, "log": "検査中に版が変わりました。再検査してください。\n" + log}
            self.checks["layout" if layout else "dialogue"] = (snapshot, "成功" if ok else "失敗")
            return {"ok": ok, "log": log, "snapshot": snapshot}

    def commit(self, message, push, snapshot):
        state = self.status()
        if state["blocked"]:
            return False, state["blocked"]
        if state["snapshot"] != snapshot:
            return False, "変更内容をもう一度確認してください。"
        ok, log = do_validate()
        if not ok:
            return False, "台詞の検査に失敗しました。\n" + log
        current = self.status()
        if current["blocked"] or current["snapshot"] != snapshot:
            return False, "検査中に状態が変わりました。反映を中止しました。"
        files = state["files"]
        # --only で他のステージ済み変更を巻き込まない。対象は既存の追跡済みファイルのみ。
        # git add でユーザーの index を先に変更する必要もない。
        code, out = git("commit", "--only", "-m", message, "--", *files)
        log += "\n$ git commit --only -- " + " ".join(files) + "\n" + out
        if code:
            return False, log
        self.reset()
        if push:
            code, out = git("push", "-u", "origin", state["branch"])
            log += "\n$ git push\n" + out
            if code:
                return False, "コミット済みですがpushに失敗しました。手元で確認してください。\n" + log
        return True, log


class Handler(BaseHTTPRequestHandler):
    def _send(self, body, ctype="application/json; charset=utf-8", code=200):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _read_json(self, ledger_import=False):
        n = int(self.headers.get("Content-Length", 0))
        # 指摘JSONは重複キーの検出用に文字列のまま受け取る。外側の引用符のエスケープ分を許容。
        limit = 16 * 1024 * 1024 + 64 if ledger_import else 8 * 1024 * 1024
        if n < 0 or n > limit:
            raise ValueError("入力は8MBまでです")
        return json.loads(self.rfile.read(n)) if n else {}

    def local_host(self):
        return self.headers.get("Host", "").split(":")[0].lower() in ("127.0.0.1", "localhost")

    def do_GET(self):
        if not self.local_host():
            return self._send({"error": "ローカルから開いてください"}, code=403)
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        try:
            if u.path in ("/", "/index.html"):
                return self._send((ROOT / "tools" / "browser" / "text_editor.html").read_bytes(),
                                   "text/html; charset=utf-8")
            if u.path in PREVIEW_FILES:
                path = ROOT / PREVIEW_FILES[u.path]
                return self._send(path.read_bytes(), mimetypes.guess_type(path)[0] or "application/octet-stream")
            if u.path == "/manual":
                md = (ROOT / "docs" / "tools" / "text_editor_manual.md").read_text()
                return self._send(md.encode(), "text/markdown; charset=utf-8")
            if u.path == "/wrap.js":
                return self._send(wrap_js().encode(), "text/javascript; charset=utf-8")
            if u.path == "/api/files":
                return self._send(list_files())
            if u.path == "/api/lines":
                return self._send(load_lines(q["file"][0]))
            if u.path == "/api/git/status":
                with self.server.workspace.lock:
                    state = self.server.workspace.status()
                return self._send(state)
        except (KeyError, ValueError) as e:
            return self._send({"error": str(e)}, code=400)
        except Exception as e:  # noqa: BLE001 — 開発ツールなので握って表示
            return self._send({"error": str(e)}, code=500)
        return self._send({"error": "not found"}, code=404)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        origin = self.headers.get("Origin")
        if not self.local_host() or (origin and origin != "http://" + self.headers.get("Host", "")):
            return self._send({"error": "別のサイトからは操作できません"}, code=403)
        if self.headers.get_content_type() != "application/json":
            return self._send({"error": "JSONで送ってください"}, code=415)
        try:
            body = self._read_json(u.path == "/api/ledger/preview")
            if not isinstance(body, dict):
                raise ValueError("入力形式を確認してください")
            work = self.server.workspace
            if u.path == "/api/references":
                before, after = body["before"], body["after"]
                if not all(isinstance(v, str) and len(v) <= 10000 for v in (before, after)):
                    raise ValueError("参照照合の台詞は1万字以内で指定してください")
                return self._send(work.references.check([{"before": before, "after": after}]))
            if u.path == "/api/changes":
                with work.lock:
                    state = work.status()
                report = work.references.check(state["changes"]) if state["changes"] else None
                with work.lock:
                    if state["snapshot"] != work.status()["snapshot"]:
                        raise data.Conflict("確認中に保存内容が変わりました。開き直してください")
                return self._send(dict(state, report=report))
            if u.path.startswith("/api/ledger/"):
                with work.lock:
                    result = work.ledger.api(u.path[len("/api/ledger/"):], body)
                return self._send(result)
            if u.path.startswith("/api/review/"):
                review = work.review
                with work.lock:
                    if u.path == "/api/review/extract":
                        result = review.extract(body, list_files())
                    elif u.path == "/api/review/page":
                        result = review.page(body["token"], body["page"])
                    elif u.path == "/api/review/mark":
                        result = review.mark(body)
                    elif u.path == "/api/review/context":
                        book, path = review.selected(review.session(body["token"]), body["index"])
                        result = book.entry(path, radius=5)
                    else:
                        return self._send({"error": "not found"}, code=404)
                return self._send(result)
            if u.path == "/api/save":
                with self.server.workspace.lock:
                    result = self.server.workspace.save(body)
                return self._send(result)
            if u.path == "/api/build":
                return self._send(work.validate(body.get("layout") is True))
            if u.path == "/api/git/commit":
                msg = (body.get("message") or "").strip()
                if not msg:
                    return self._send({"ok": False, "log": "コミットメッセージを入力してください。"})
                with self.server.workspace.lock:
                    ok, log = self.server.workspace.commit(msg, body.get("push") is True, body.get("snapshot"))
                return self._send({"ok": ok, "log": log})
        except data.Conflict as e:
            return self._send({"error": str(e)}, code=409)
        except (KeyError, ValueError, TypeError) as e:
            return self._send({"error": str(e)}, code=400)
        except Exception as e:  # noqa: BLE001
            return self._send({"error": str(e)}, code=500)
        return self._send({"error": "not found"}, code=404)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print(f"台詞エディタ: http://127.0.0.1:{PORT}/ で起動（Ctrl+C で終了）")
    print(f"現在のブランチ: {current_branch()}")
    print("ヘルプ（マニュアル）はアプリ右上の「ヘルプ」から。docs/tools/text_editor_manual.md も参照。")
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    server.workspace = Workspace()
    # 初回の下書きを待たせず、変更があれば次の照会で差分だけを読み直す。
    threading.Thread(target=server.workspace.references.check, args=([],), daemon=True).start()
    server.serve_forever()
