"""Pack Blender PNG sequences as muted AVC clips and static WebP alternatives."""

import subprocess, sys
from pathlib import Path

out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[3] / "remake"
for subdir in ["media/atelier", "img/atelier"]:
    (out / subdir).mkdir(parents=True, exist_ok=True)
for path in sorted((Path(sys.argv[1]) / "frames").iterdir()):
    name = "receipt-roll" if path.name == "receipt" else path.name
    frames = sorted(path.glob("*.png"))
    if not path.is_dir():
        continue
    step = 1 if path.name in {"train", "vote", "phone", "sign"} else 2
    if [p.name for p in frames] != [f"{i:04}.png" for i in range(1, 20, step)]:
        raise ValueError(f"Incomplete sequence in {path}")
    fps = len(frames) / 1.25
    base = ["ffmpeg", "-loglevel", "error", "-y", "-threads", "2"]
    filters = "format=yuv420p"
    subprocess.run(
        base
        + [
            "-framerate",
            str(fps),
            "-pattern_type",
            "glob",
            "-i",
            str(path / "*.png"),
            "-an",
            "-vf",
            filters,
            "-vcodec",
            "libx264",
            "-crf",
            "19",
            "-threads",
            "2",
            "-movflags",
            "+faststart",
            str(out / "media/atelier" / (name + ".mp4")),
        ],
        check=True,
    )
    poster = frames[0] if name == "vote" else frames[-1]
    subprocess.run(
        base
        + [
            "-i",
            str(poster),
            "-vf",
            filters,
            "-quality",
            "88",
            str(out / "img/atelier" / (name + ".webp")),
        ],
        check=True,
    )
