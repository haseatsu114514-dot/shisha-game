"""Make a single offline HTML with the game's existing art and no network requests."""
import base64
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
NAME = "suien-qa.html"


def embed(match):
    path = ROOT / match[0]
    data = path.read_bytes()
    if data[8:12] != b"WEBP":
        raise ValueError(f"WebP画像の実体が必要です。Git LFSを確認してください。{path}")
    return "data:image/webp;base64," + base64.b64encode(data).decode("ascii")


if __name__ == "__main__":
    source = (ROOT / "editor.html").read_text(encoding="utf-8")
    html = re.sub(r"(?:\.\./\.\.|illust)/[\w./-]+\.webp", embed, source)
    # 書き出した時刻だけで別のLFSオブジェクトが増えないよう、格納日時を固定する。
    entry = ZipInfo(NAME, date_time=(1980, 1, 1, 0, 0, 0))
    entry.create_system = 3  # OSごとにZIPのヘッダーが変わるのを防ぐ
    with ZipFile(ROOT / "suien-qa.zip", "w") as archive:
        archive.writestr(entry, html, compress_type=ZIP_DEFLATED)
