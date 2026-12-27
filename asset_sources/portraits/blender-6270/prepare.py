"""Write selected Blender renders into a new staging tree, never the live game."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "remake/tools"))
from build_images import encode


def export(row, stage, render):
    src = Path(row["path"])
    dst = Path(row["delivery"])
    for path in (src, dst, Path(row["render"])):
        if path.is_absolute() or ".." in path.parts:
            raise ValueError(path)
    with Image.open(render) as image:
        if image.size != (896, 1200) or image.mode != "RGBA":
            raise ValueError(f"透過PNGの寸法または形式を確認してください: {render}")
        image.load()
        (stage / dst).parent.mkdir(parents=True, exist_ok=True)
        if src == dst:
            # 原画が直接配信される手描き版。再圧縮による色変化を避ける。
            image.save(stage / dst, "WEBP", lossless=True, exact=True)
        else:
            # 新版は元PNGとゲームが読む軽量版を一緒に出力する。
            (stage / src).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(render, stage / src)
            rel = src.relative_to("assets").as_posix()
            (stage / dst).write_bytes(encode(render, rel))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="未作成の出力フォルダ")
    parser.add_argument("character", help="人物ID。全員は all")
    parser.add_argument("face", nargs="?", help="表情名。省略時は対象人物の全差分")
    parser.add_argument(
        "--renders", type=Path, help="apply.sh で作った編集版の出力フォルダ"
    )
    args = parser.parse_args()
    rows = [
        r
        for r in json.loads((HERE / "list.json").read_text(encoding="utf-8"))
        if args.character in ("all", r["id"])
        and (not args.face or args.face == r["face"])
    ]
    if not rows:
        parser.error("該当する立ち絵がありません。list.json を確認してください。")
    out = args.output.resolve()
    if out.exists() or out.is_relative_to(ROOT):
        parser.error("リポジトリ外の新しい出力先を指定してください。")
    for row in rows:
        src = ROOT / row["path"]
        digest = hashlib.sha256(src.read_bytes()).hexdigest()
        if digest != row["sha256"]:
            parser.error(
                f"制作時の元絵と一致しません。LFSの取得と更新履歴を確認してください: {src}"
            )
    paths = [HERE / row["render"] for row in rows]
    if args.renders:
        from scripts.check_edits import check

        saved = json.loads((args.renders / "passes.json").read_text())
        keys = [r["id"] + "/" + r["face"] for r in rows]
        if any(k not in saved or saved[k]["key"] != k for k in keys):
            parser.error("編集版の出力フォルダに対象の表情が揃っていません。")
        with tempfile.TemporaryDirectory() as tmp:
            check(
                {k: saved[k] for k in keys},
                HERE / "renders",
                args.renders,
                HERE / "masks",
                Path(tmp) / "report.csv",
            )
        paths = [args.renders / (k + ".png") for k in keys]
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage = Path(tmp) / "prepared"
        for row, render in zip(rows, paths):
            export(row, stage, render)
        stage.rename(out)
    print(f"{len(rows)}点を出力しました: {out}")


if __name__ == "__main__":
    main()
