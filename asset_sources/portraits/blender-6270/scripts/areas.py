"""Collect active controls from region masks for the editor and QA."""

import json
from pathlib import Path
import numpy as np
from PIL import Image
from regions import FEATURES, SLOTS, faces


def write():
    info = {}
    for r in json.load(open("list.json")):
        key = r["id"] + "/" + r["face"]
        mask = np.asarray(Image.open("masks/" + key + ".png"))
        colors = np.bincount(mask[:, :, 0].flatten(), minlength=6)
        parts = np.bincount(mask[:, :, 1].flatten(), minlength=6)
        info[key] = dict(
            colors=[k for i, k in enumerate(SLOTS, 1) if colors[i]],
            parts=[k for i, k in enumerate(FEATURES, 1) if parts[i]],
            centers={k: faces[key][k][:2] for k in FEATURES if k in faces[key]},
        )
    Path("areas.json").write_text(json.dumps(info, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    write()
