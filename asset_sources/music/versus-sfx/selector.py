"""水煙VSの顔札専用SE。音源素材は使わず、金属の減衰と短い電子音を合成。"""
from pathlib import Path
import subprocess

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parents[3] / "assets/audio/se/versus"


def ring(t, freq, decay):
    return np.sin(np.cumsum(freq + t * 0) * (2 * np.pi / RATE)) * np.exp(-t / decay)


def save(name, t, signal, peak):
    # 先端は丸め、次の入力に残響を持ち越さない。スマホの片側再生でも同じ音にする。
    env = np.interp(t, [0, .001, t[-1] * .75, t[-1]], [0, 1, 1, 0])
    wave = np.tanh(signal) * env
    wave *= peak / np.max(np.abs(wave))
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(RATE),
                    "-ac", "1", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "128k",
                    str(OUT / (name + ".mp3"))], input=wave.astype("<f4").tobytes(), check=True)


def build():
    # 移動。短く跳ねるスイッチにトングの先端のような硬い成分を足す。
    t = np.arange(round(.081 * RATE)) / RATE
    click = ring(t, 1190 - 630 * np.exp(-t / .012), .017)
    click += .48 * ring(t, 1980, .009) + .30 * ring(t, 3270, .006)
    click += .78 * ring(t, 256 + 365 * np.exp(-t / .003), .012)
    save("pick", t, click, .33)

    # 決定。着地の低い一打に、炭皿を弾いたような非整数倍の金属音を重ねる。
    t = np.arange(round(.215 * RATE)) / RATE
    strike = ring(t, 770 + 560 * np.exp(-t / .009), .055)
    strike += .55 * ring(t, 1680, .045) + .24 * ring(t, 2453, .026)
    strike += 1.2 * ring(t, 138 + 322 * np.exp(-t / .007), .039)
    strike += .47 * ring(t, 369 + 173 * np.exp(-t / .012), .040)
    save("lock", t, strike, .46)


if __name__ == "__main__":
    build()
