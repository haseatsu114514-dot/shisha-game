"""Fail closed on changes outside the declared edit masks or to transparency."""

import json, sys, csv
from pathlib import Path
from PIL import Image
import numpy as np

COLORS = ["hair", "skin", "iris", "clothes", "ornament"]
PARTS = ["eyeL", "eyeR", "browL", "browR", "mouth"]


def pixels(path):
    with Image.open(path) as im:
        if im.mode != "RGBA" or im.size != (896, 1200):
            raise ValueError(path)
        return np.array(im)


def verify(before, after, mask, colors, parts):
    changed = np.any(after != before, axis=2)
    allowed = np.isin(mask[:, :, 0], [1 + COLORS.index(k) for k in colors]) | np.isin(
        mask[:, :, 1], [1 + PARTS.index(k) for k in parts]
    )
    return {
        "changed": int(changed.sum()),
        "outside": int(np.sum(changed & ~allowed)),
        "alpha": int(np.sum(before[:, :, 3] != after[:, :, 3])),
    }


def check(jobs, reference, target, regions, report):
    results = []
    for name, spec in jobs.items():
        key = spec["key"]
        before = pixels(reference / (key + ".png"))
        after = pixels(target / (name + ".png"))
        with Image.open(regions / (key + ".png")) as im:
            mask = np.asarray(im)
        stats = verify(before, after, mask, spec["colors"], spec["features"])
        results.append(dict(name=name, **stats))
    with report.open("w", newline="") as fp:
        writer = csv.DictWriter(
            fp, lineterminator="\n", fieldnames=["name", "changed", "outside", "alpha"]
        )
        writer.writeheader()
        writer.writerows(results)
    bad = [r for r in results if r["outside"] or r["alpha"]]
    print(
        len(results),
        "cases;",
        len(bad),
        "failed;",
        sum(r["changed"] for r in results),
        "changed pixels",
    )
    if not results or bad:
        raise SystemExit(f"Inspection required: {bad[:4]}")


if __name__ == "__main__":
    base = Path(sys.argv[1] if len(sys.argv) > 1 else "verify")
    reference = Path(sys.argv[2] if len(sys.argv) > 2 else "renders")
    jobs = json.loads((base / "passes.json").read_text())
    check(jobs, reference, base, Path("masks"), base / "report.csv")
