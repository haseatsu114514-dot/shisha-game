"""水煙VSの採用音を店主選択専用の2ファイルにする。"""
from pathlib import Path
import shutil
import subprocess

SRC = Path(__file__).resolve().parent
OUT = SRC.parents[2] / "assets/audio/se/versus"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SRC / "cursor.mp3", OUT / "pick.mp3")
    # 連続した1回の再生にして、端末の再生制限やタイマーによる入場音のずれを防ぐ。
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", SRC / "confirm.mp3", "-i", SRC / "enter.mp3",
        "-filter_complex", "[0]volume=1.035[c];[1]adelay=220,volume=0.918[e];"
        "[c][e]amix=inputs=2:normalize=0",
        "-ac", "1", "-ar", "48000", "-b:a", "192k", OUT / "lock.mp3",
    ], check=True)


if __name__ == "__main__":
    main()
