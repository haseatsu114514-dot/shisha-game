"""Make a single offline HTML with the game's existing art and no network requests."""
import base64
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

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
    with ZipFile(ROOT / "suien-qa.zip", "w", ZIP_DEFLATED) as archive:
        archive.writestr(NAME, html)
