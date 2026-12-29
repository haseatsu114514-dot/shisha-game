#!/usr/bin/env python3
"""Serve the remake locally with room for simultaneous module requests."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit


class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 128


class PreviewHandler(SimpleHTTPRequestHandler):
    # Reuse Chromium connections across module requests instead of starting
    # a thread per file. Send small responses promptly and bound idle workers.
    protocol_version = "HTTP/1.1"
    disable_nagle_algorithm = True
    timeout = 30

    def __init__(self, *args, test_source_stage=False, test_no_cloud_save=False, **kwargs):
        self.test_source_stage = test_source_stage
        self.test_no_cloud_save = test_no_cloud_save
        super().__init__(*args, **kwargs)

    def translate_path(self, path):
        # 公開時に同名の WebP へ変換する立ち絵。手元では変換前の透過 PNG を表示する。
        target = Path(super().translate_path(path))
        if target.suffix == ".webp" and target.name.startswith("chr_"):
            render = target.with_suffix(".blender.png")
            if render.is_file() and render.stat().st_size > 150:  # LFS 未取得なら従来絵
                return str(render)
        return str(target)

    def is_game_code(self):
        path = urlsplit(self.path).path
        return path.endswith("/") or Path(path).suffix.lower() in {
            ".html", ".js", ".css", ".json",
        }

    def send_head(self):
        if self.test_no_cloud_save and urlsplit(self.path).path == "/remake/cloud-save-config.json":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", "2")
            self.end_headers()
            return BytesIO(b"{}")
        route = urlsplit(self.path).path
        # 通常のプレビューは静的配信。対戦サーバー経由ではサーバー自身が応答する。
        if route == "/api/versus/status":
            body = b'{"ok":false}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return BytesIO(body)
        if self.test_source_stage and route in {
            "/remake/", "/remake/index.html", "/remake/axe-throw.html", "/remake/camel-race.html",
            "/remake/desert-ride.html", "/remake/craft-preview.html", "/remake/continue-preview.html",
        }:
            path = Path(self.translate_path("/remake/index.html" if route == "/remake/" else route))
            if path.is_file():
                # 旧描画の回転テストだけが使う向きと文言は、配信するゲームに入れない。
                page = path.read_bytes().replace(b"<html ", b"<html data-source-stage-fixture ", 1)
                page = page.replace(b"</head>", b'<link rel="stylesheet" href="test/browser/fixtures/source-stage.css"></head>', 1)
                page = page.replace(b'<div id="rotate-hint">', '<div id="rotate-hint"><span hidden>回転ガードの検査中</span>'.encode(), 1)
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(page)))
                self.end_headers()
                return BytesIO(page)
        if self.is_game_code():
            # A preview update must not combine old cached modules with new ones.
            for header in ("If-Modified-Since", "If-None-Match"):
                if header in self.headers:
                    del self.headers[header]
        return super().send_head()

    def end_headers(self):
        if self.is_game_code():
            self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8767)
    parser.add_argument("--directory", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--test-source-stage", action="store_true", help="Serve the source-stage fixture for browser regression tests")
    parser.add_argument("--test-no-cloud-save", action="store_true", help="Serve an empty cloud-save config for browser regression tests")
    args = parser.parse_args()
    directory = args.directory.resolve()
    if not directory.is_dir():
        parser.error(f"Directory does not exist: {directory}")
    handler = partial(
        PreviewHandler, directory=str(directory),
        test_source_stage=args.test_source_stage, test_no_cloud_save=args.test_no_cloud_save,
    )
    with PreviewServer(("127.0.0.1", args.port), handler) as server:
        print(f"Remake preview: http://127.0.0.1:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
