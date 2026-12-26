"""水煙前線のスチル選別。ローカルの選別結果はリポジトリ外に保存する。"""
import argparse
import base64
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
from threading import Lock

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CHOICES = ("直す", "直さない", "保留")
DEFAULT = Path.home() / ".local/state/shisha-game/stills.json"


def catalog():
    data = json.loads((HERE / "inspection.json").read_text(encoding="utf-8"))
    media, items = {}, []
    for row in data["stills"]:
        if not row["issues"]:
            continue
        still = row["id"]
        if row["status"] != "missing":
            media[still] = ROOT / row["file"], row["sha256"]
        for issue in row["issues"]:
            key = issue["screen"]
            media["view-" + key] = HERE / "screens" / (key + ".webp"), data["screens"][key]
            items.append(dict(issue, still=still, name=row["title"], scene=issue.get("scene", row["scene"]),
                              content=row["content"], file=row["file"], status=row["status"],
                              sha=row.get("sha256")))
    # 初回の検品IDと116件の保存値を維持し、追補は独立したIDで末尾に追加する。
    initial = list(items)
    rows = {r["id"]: r for r in data["stills"]}
    supplement = json.loads((HERE / "supplement.json").read_text(encoding="utf-8"))
    extra_screens = supplement.get("screens", {})
    for issue in supplement["issues"]:
        row = rows[issue["still"]]
        key = issue["screen"]
        media[row["id"]] = ROOT / row["file"], row["sha256"]
        digest = extra_screens.get(key) or data["screens"][key]
        media["view-" + key] = HERE / "screens" / (key + ".webp"), digest
        items.append(dict(issue, name=row["title"], scene=row["scene"], content=row["content"],
                          file=row["file"], status=row["status"], sha=row["sha256"]))
    if len(items) != len({i["id"] for i in items}):
        raise ValueError("選別IDが重複しています")
    for path, expected in media.values():
        if not path.is_file() or sha256(path.read_bytes()).hexdigest() != expected:
            raise SystemExit(f"検品時の画像と異なります。対象ブランチと git lfs pull を確認してください。{path}")
    # 再試行の所見が加わってもオーナーの選別を保持する。
    proposals = [{k: v for k, v in i.items() if k != "review"} for i in initial]
    digest = sha256(json.dumps([data["head"], proposals], sort_keys=True).encode()).hexdigest()
    return {"audit": digest, "items": items}, media


def page(data, media, portable=False):
    paths = {}
    for key, (path, _) in media.items():
        paths[key] = ("data:image/webp;base64," + base64.b64encode(path.read_bytes()).decode()
                      if portable else "/image/" + key)
    payload = json.dumps(dict(data, media=paths, portable=portable), ensure_ascii=False)
    html = (HERE / "review.html").read_text(encoding="utf-8")
    return html.replace("/*CATALOG*/null", payload.replace("<", r"\u003c")).encode()


def validate(state, data):
    ids = {i["id"] for i in data["items"]}
    if not (isinstance(state, dict) and state.get("audit") == data["audit"]
            and isinstance(state.get("choices"), dict)
            and all(k in ids and v in CHOICES for k, v in state["choices"].items())):
        raise ValueError("選別の対象か保存形式が異なります。元の結果を保持しています。")
    return state


def serve(port, path, data, media):
    local = {f"{host}:{port}" for host in ("127.0.0.1", "localhost")}
    lock = Lock()
    html = page(data, media)

    def read():
        if not path.exists():
            return {"audit": data["audit"], "choices": {}}
        return validate(json.loads(path.read_text(encoding="utf-8")), data)

    def save(state):
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=path.parent, mode="w", encoding="utf-8", delete=False) as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(f.name, path)

    class Handler(BaseHTTPRequestHandler):
        def respond(self, code, content=b"", mime="application/json"):
            self.send_response(code)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Cache-Control", "private, max-age=600" if mime == "image/webp" else "no-store")
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def do_GET(self):
            if self.headers.get("Host") not in local:
                return self.respond(403)
            if self.path == "/":
                return self.respond(200, html, "text/html; charset=utf-8")
            key = self.path.removeprefix("/image/")
            if self.path.startswith("/image/") and key in media:
                return self.respond(200, media[key][0].read_bytes(), "image/webp")
            if self.path == "/choices":
                with lock:
                    return self.respond(200, json.dumps(read()).encode())
            self.respond(404)

        def do_POST(self):
            host = self.headers.get("Host")
            if (host not in local or self.headers.get("Origin") != "http://" + host
                    or self.headers.get_content_type() != "application/json" or self.path != "/choices"):
                return self.respond(403)
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= 1024:
                    return self.respond(400)
                post = json.loads(self.rfile.read(length))
                if not isinstance(post, dict) or not isinstance(post.get("id"), str):
                    return self.respond(400)
                with lock:
                    state = read()
                    item = post["id"]
                    if post.get("audit") != state["audit"] or state["choices"].get(item) != post["previous"]:
                        return self.respond(409)
                    state["choices"][item] = post["choice"]
                    save(validate(state, data))
                    self.respond(200, json.dumps(state).encode())
            except (ValueError, KeyError):
                self.respond(400)
            except OSError:
                self.respond(500)

    read()
    print(f"http://127.0.0.1:{port}/   保存先 {path}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--state", type=Path, default=DEFAULT)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--export", type=Path, metavar="HTML")
    mode.add_argument("--check", type=Path, metavar="JSON")
    args = parser.parse_args()
    data, media = catalog()
    if args.export:
        with args.export.open("xb") as out:
            out.write(page(data, media, True))
    elif args.check:
        state = validate(json.loads(args.check.read_text(encoding="utf-8")), data)
        for choice in CHOICES:
            print(choice, [k for k, v in state["choices"].items() if v == choice])
        print("未選別", len(data["items"]) - len(state["choices"]))
    else:
        serve(args.port, args.state, data, media)
