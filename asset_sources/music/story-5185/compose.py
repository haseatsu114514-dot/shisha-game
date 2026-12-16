"""#5185 の4曲と詩の残響。音色はすべて数式と固定シードのノイズで合成。
実行例  python3 compose.py /tmp/story-5185
"""

import argparse
import subprocess
import tempfile
import re
import numpy as np
import scipy.signal as s
import scipy.io.wavfile as wav
from pathlib import Path
from math import pi

S = 44100
R = np.random.default_rng(5185)


def begin(bpm, bars):
    global y, B, N
    B = 60 / bpm
    N = round(S * B * bars * 4)
    y = np.zeros((N, 2))


def noise(t, f=4500, hi=0):
    return s.sosfilt(
        s.butter(2, (hi, f) if hi else f, "bandpass" if hi else "lowpass", fs=S, output="sos"),
        R.normal(size=len(t)),
    )


def put(x, b, p=0):
    i = int(round(S * b * B)) % N
    v = x[:, None] * np.sqrt([0.5 - 0.48 * p, 0.5 + 0.48 * p])
    k = min(len(x), N - i)
    y[i : i + k] += v[:k]
    y[: len(x) - k] += v[k:]


def note(b, m, v=1, kind="key", p=0, d=2, slide=0):
    f = 440 * 2 ** ((m - 69) / 12)
    t = np.arange(int((d * B + 1.3) * S)) / S
    a = 2 * pi * f * (t - slide * 0.002 * np.exp(-28 * t))
    sin = np.sin
    ex = np.exp
    gate = (
        ex(-6 * np.maximum(0, t - d * B)) * np.minimum(1, t / 0.007) * np.minimum(1, (t[-1] - t) / 0.06)
    )
    if kind == "key":
        u = a + ex(-4 * t) * 0.43 * sin(2.001 * a)
        x = (
            0.72 * sin(u)
            + 0.28 * sin(1.002 * u)
            + 0.28 * sin(2.001 * a) * ex(-1.5 * t)
            + 0.11 * sin(3.003 * a) * ex(-3 * t)
            + 0.06 * sin(4.008 * a) * ex(-5 * t)
            + 0.04 * sin(7.03 * a) * ex(-6 * t)
        ) * ex(-1.2 * t)
        x += 0.14 * noise(t, 2600) * ex(-57 * t)
    elif kind == "wood":
        x = (
            sin(a) * ex(-3 * t)
            + 0.29 * sin(3.98 * a) * ex(-12 * t)
            + 0.08 * sin(9.04 * a) * ex(-22 * t)
            + 0.34 * noise(t, 2100) * ex(-72 * t)
        ) * 0.86
    elif kind == "bell":
        x = (
            (
                sin(a)
                + 0.42 * sin(a * 1.004)
                + 0.35 * sin(a * 3.003) * ex(-5 * t)
                + 0.15 * sin(a * 5.034) * ex(-3 * t)
            )
            * ex(-1.75 * t)
            * 0.6
        )
    elif kind == "oud":
        x = sum(
            w
            * ex(-(1.98 + 0.66 * n) * t)
            * (sin(a * n * (1 + 0.00008 * n * n)) + 0.8 * sin(a * n * 0.995 + 0.25 * n))
            for n, w in enumerate([0, 0.51, 0.29, 0.18, 0.09, 0.12, 0.055, 0.04, 0.03])
        )
        x += noise(t, 4500, 500) * 0.48 * ex(-63 * t)
    elif kind == "pad":
        x = (
            sum(
                (
                    sin(a * r + R.random() * 4 + 0.27 * sin(t * 2.5))
                    + sin(a * r * 2 + 0.5) * 0.25
                    + 0.13 * sin(3 * a * r)
                )
                / 3
                for r in [0.997, 1, 1.004]
            )
            * np.minimum(1, t / 0.6)
            * ex(-0.1 * t)
        )
        gate = gate**0.35
    elif kind == "bass":
        x = (
            sin(a - 0.6 * ex(-60 * t))
            + 0.32 * sin(2 * a) * ex(-2 * t)
            + 0.14 * sin(3 * a) * ex(-3 * t)
            + 0.06 * sin(5 * a) * ex(-4 * t)
        ) * ex(-0.78 * t)
    elif kind == "kick":
        x = sin(2 * pi * (53 * t - 2.0 * ex(-28 * t))) * ex(-12 * t) + 0.18 * noise(t, 1700) * ex(
            -70 * t
        )
    elif kind == "brush":
        x = (noise(t, 7400, 1000) + noise(t, 1500, 200) * 0.72) * ex(-16 * t) + 0.22 * sin(
            2 * pi * 180 * t
        ) * ex(-31 * t)
    elif kind == "tick":
        x = noise(t, 13500, 6100) * ex(-55 * t)
    elif kind == "air":
        x = noise(t, 2100, 400) * np.minimum(t / 3, 1)
    put(x * v * gate, b, p)


def chord(b, ms, v=0.26, d=3, k="key", p=-0.35):
    for i, m in enumerate(ms):
        note(b + i * 0.026, m, v * R.uniform(0.8, 1.1), k, p + i * 0.16, d - i * 0.03)


def motif(b, phrase, k, v, p=0.2):
    for pos, m, d, *var in phrase:
        note(
            b + pos + R.uniform(-0.012, 0.012),
            m,
            v * (var[0] if var else 1) * R.uniform(0.94, 1.04),
            k,
            p,
            d,
            0.75 if k == "oud" else 0,
        )


def finish(name, wet=0.24, delay=0.07):
    global y
    for i in [1, 2]:
        y += np.roll(y[:, ::-1], int(S * B * 0.75 * i), axis=0) * delay**i
    for i in [0, 1]:
        t = np.arange(S * 3) / S
        ir = noise(t, 4200, 250) * np.exp(-2.65 * t) * np.minimum(1, np.maximum(0, t - 0.021) * 50)
        ir /= np.linalg.norm(ir)
        rev = s.fftconvolve(y[:, i] + 0.25 * y[:, 1 - i], ir)
        y[:, i] += wet * rev[:N]
        y[: len(rev) - N, i] += wet * rev[N:]
    y = np.tanh(y * 0.66)
    with tempfile.TemporaryDirectory() as temp:
        src = Path(temp) / (name + ".wav")
        wav.write(src, S, np.int16(y * 28900 / np.max(abs(y))))
        cmd = ["ffmpeg", "-nostats", "-i", str(src)]
        scan = subprocess.run(
            [*cmd, "-af", "ebur128=framelog=verbose", "-f", "null", "-"],
            stderr=subprocess.PIPE,
            text=True,
            check=True,
        )
        loudness = float(re.findall(r"\bI:\s+([-0-9.]+) LUFS", scan.stderr)[-1])
        target = -33 if name == "07-afterlight" else -18
        out = destination / ("bgm_" + name[3:].replace("-", "_") + ".mp3")
        subprocess.run(
            [
                *cmd,
                "-loglevel",
                "error",
                "-n",
                "-af",
                f"volume={target-loudness}dB",
                "-b:a",
                "224k",
                str(out),
            ],
            check=True,
        )


# electric guitar: two pickups, bridge harmonics, light amplifier saturation
def guitar(b, m, d, v, p, drive=2):
    f = 440 * 2 ** ((m - 69) / 12)
    t = np.arange(int((d * B + 0.55) * S)) / S
    pos = R.uniform(0.16, 0.23)
    a = (
        2
        * pi
        * f
        * (
            t * (1 + 0.002 * p)
            - 0.0005 * np.exp(-21 * t)
            + 0.00006 * np.sin(27 * t) * np.minimum(1, t * 2)
        )
    )
    x = sum(
        np.sin(h * a * (1 + h * h * 0.000012))
        * np.sin(h * pi * pos)
        * np.sin(h * pi * 0.116)
        / h
        * np.exp(-t * (1.04 + 0.18 * h))
        for h in range(1, 14)
    )
    x += noise(t, 4900, 1100) * np.exp(-128 * t) * 0.18
    x = s.sosfilt(s.butter(2, (105, 4700), "bandpass", fs=S, output="sos"), np.tanh(x * drive))
    put(x * np.exp(-np.maximum(0, t - d * B) * 20) * np.minimum(1, t / 0.004) * v, b, p)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="出力先ディレクトリ（既存の曲は上書きしません）")
    destination = parser.parse_args().output
    destination.mkdir(parents=True, exist_ok=True)
    # A conversation in two voices. Fmaj9 / Em7 Am7 / Dm9 / G13.
    begin(76, 16)
    seq = [
        (41, [57, 60, 64, 67]),
        (40, [55, 59, 62, 67]),
        (38, [53, 57, 60, 64]),
        (43, [53, 57, 59, 64]),
        (41, [57, 60, 64, 67]),
        (40, [55, 60, 62, 67]),
        (46, [53, 57, 62, 65]),
        (43, [53, 57, 60, 62]),
    ]
    mel = [
        [(0.55, 72, 0.6), (1.48, 76, 0.4, 0.8), (2, 79, 1.5), (3.54, 76, 0.3, 0.6)],
        [(0, 74, 0.8), (0.98, 71, 0.48, 0.76), (1.58, 67, 1.5)],
        [(0.45, 69, 0.62), (1.5, 72, 0.45), (2, 76, 1.2), (3.55, 74, 0.35, 0.6)],
        [(0, 69, 1.2), (1.54, 67, 0.75, 0.7)],
        [(0, 64, 1), (0.97, 67, 0.55, 0.75), (1.56, 72, 1.55)],
        [(0.5, 71, 0.68), (1.4, 67, 0.33, 0.68), (2, 64, 1.5)],
        [(0.5, 65, 0.6), (1.5, 69, 0.4), (2, 72, 1), (3, 74, 0.45, 0.77)],
        [(0, 72, 2.2)],
    ]
    for i in range(16):
        b = i * 4
        j = i % 8
        root, ms = seq[j]
        note(b, root, 0.44, "bass", -0.05, 2.75)
        chord(b + 0.018, ms, 0.21, 3.12)
        if j in [0, 2, 4, 5, 6]:
            note(b + 2.52, root + 7, 0.2, "bass", 0, 0.72)
        if i > 7:
            chord(b + 0.12, [ms[0], ms[2]], 0.09, 3.7, "pad", 0.52)
            if j in (0, 2, 4, 6):
                note(b + 3.1, ms[1] + 12, 0.084, "bell", -0.34, 1.4)
        motif(
            b,
            mel[j] if i < 8 else mel[[0, 1, 2, 3, 0, 5, 6, 7][j]],
            "wood" if i < 8 else "key",
            0.385 if i < 8 else 0.32,
        )
        if j in (1, 3, 7):
            motif(b, [(2.56, ms[2] + 12, 1), (3.22, ms[1] + 12, 0.6, 0.64)], "bell", 0.17, -0.42)
    finish("01-detour", 0.24, 0.064)
    # D and E flat, with occasional raised third resolving into G minor
    begin(72, 16)
    seq = [
        (38, [50, 57, 62, 65]),
        (39, [51, 58, 62, 67]),
        (43, [55, 58, 62, 69]),
        (38, [50, 57, 62, 66]),
        (34, [53, 57, 62, 65]),
        (36, [51, 55, 60, 62]),
        (43, [53, 58, 62, 65]),
        (38, [50, 57, 62, 66]),
    ]
    mel = [
        [(0.1, 69, 1.2), (1.67, 67, 0.28, 0.62), (2, 65, 1.27), (3.34, 63, 0.5, 0.65)],
        [(0, 62, 1.8), (2.67, 58, 0.9, 0.67)],
        [(0.67, 62, 0.75), (1.67, 63, 0.33, 0.62), (2.05, 67, 1.5)],
        [(0, 66, 1.2), (1.33, 63, 0.55), (2, 62, 1.73)],
        [(0.6, 65, 1), (1.68, 69, 0.3, 0.53), (2, 72, 1.3), (3.34, 70, 0.46, 0.69)],
        [(0.03, 67, 1.55), (2, 63, 1)],
        [(0.05, 62, 0.7), (1, 58, 0.69, 0.8), (2, 57, 1.13)],
        [(0.1, 54, 1.2), (1.67, 55, 0.3, 0.67), (2, 57, 1.22)],
    ]
    for i in range(16):
        b = 4 * i
        j = i % 8
        root, ms = seq[j]
        note(b, root, 0.45, "bass", 0.05, 3.7)
        chord(b, ms, 0.155, 3.9, "pad", -0.47)
        chord(b + 0.025, ms[1:], 0.145, 2.9, "key", -0.42)
        motif(b, mel[j] if i < 8 or j >= 4 else mel[[4, 5, 6, 7][j]], "oud", 0.515, 0.22)
        if j % 2:
            motif(b, [(2.72, ms[-1] + 12, 1.5), (3.43, ms[2] + 12, 0.75, 0.66)], "key", 0.19, -0.42)
        if i >= 8:
            note(b, 41, 0.23, "kick")
            note(b + 2.65, 51, 0.065, "brush", -0.28)
            note(b + 1.3, ms[0], 0.25, "oud", -0.25, 0.65)
    finish("02-window", 0.34, 0.14)
    begin(96, 20)
    seq = [
        (38, [53, 60, 64, 69]),
        (41, [57, 60, 64, 67]),
        (43, [53, 58, 62, 69]),
        (45, [55, 59, 62, 64]),
        (34, [53, 57, 60, 62]),
        (40, [55, 58, 62, 67]),
        (43, [53, 58, 62, 65]),
        (45, [55, 58, 61, 64]),
    ]
    for i in range(20):
        b = 4 * i
        j = i % 8 if i < 16 else i - 12
        root, ms = seq[j]
        for a, h, d, v in [
            (0, 0, 0.75, 0.66),
            (0.56, 12, 0.22, 0.2),
            (1.77, 7, 0.34, 0.36),
            (2.51, 12, 0.49, 0.39),
            (3.55, 7, 0.26, 0.24),
        ]:
            if i % 4 == 3 and a > 2:
                continue
            note(b + a, root + h, v, "bass", 0, d)
        for a in [0, 2.52]:
            note(b + a, 38, 0.63, "kick")
        for a in [1.024, 3.02]:
            note(b + a, 58, 0.157, "brush", -0.28)
        for a in range(8):
            note(b + a * 0.5 + 0.047 * (a % 2), 84, 0.102 if a % 2 else 0.054, "tick", 0.35)
        chord(b + 0.57, ms, 0.205, 0.54)
        if j % 2 == 0:
            chord(b + 2.12, ms[1:], 0.13, 0.47)
        if i // 4 != 2:
            motif(
                b,
                [
                    [(0.04, 69, 0.62), (1.55, 72, 0.3, 0.58), (2, 76, 1.1)],
                    [(0.55, 72, 0.36), (0.98, 69, 1.15)],
                    [(0.03, 67, 1.1), (1.55, 65, 0.34), (2.52, 62, 0.73, 0.82)],
                    [(0.55, 64, 1.13)],
                ][j % 4],
                "key",
                0.31,
                0.27,
            )
        else:
            chord(b, ms[1:], 0.12, 3.9, "pad", 0.34)
    finish("05-standby", 0.16, 0.045)
    begin(60, 8)
    for i, ms in enumerate([[50, 57, 64], [45, 52, 59], [43, 50, 57], [50, 57, 64]]):
        for j, m in enumerate(ms):
            note(8 * i + j * 0.84, m, 0.17, "pad", 0.44 * (j - 1), 9.5)
        note(8 * i, 0, 0.032, "air", (-1) ** i * 0.55, 11)
        if i % 2 == 0:
            note(i * 8 + 1.6, 76, 0.053, "bell", 0.32, 3)
    finish("07-afterlight", 0.46, 0.15)
    begin(94, 16)
    for i in range(16):
        b = 4 * i
        root = [40, 36, 43, 38, 40, 36, 33, 35][i % 8]
        iv = 3 if root in [40, 33] else 4
        for st, offset, du in [
            (0, 0, 0.84),
            (0.83, 0, 0.16),
            (1.5, 7, 0.47),
            (2, 12, 0.84),
            (3.5, 7, 0.41),
        ]:
            note(b + st, root + offset, 0.49, "bass", -0.03, du)
        for h in [0, 1.5, 2.04, 2.77] if i % 2 else [0, 0.75, 2.52]:
            note(b + h, 36, 0.93, "kick")
        for h in [1.02, 3.025]:
            note(b + h, 60, 0.32, "brush", 0.07)
            note(b + h + 0.005, 50, 0.38, "brush", -0.1)
        for h in range(8):
            note(b + h * 0.5 + R.uniform(-0.008, 0.008), 70, (0.19 if h % 2 == 0 else 0.1), "tick", -0.4)
        if i % 4 == 0:
            note(b, 62, 0.13, "brush", -0.54)
        for p in [-0.66, 0.72]:
            for at, d, v in [(0, 1.24, 0.26), (1.5, 0.31, 0.12), (2.5, 1.1, 0.18)]:
                for n, r in enumerate([0, 7, 12]):
                    guitar(b + at + n * 0.017 + 0.012 * p, root + r, d, v, p, 3.8)
        for h, dist in enumerate(
            [12, 19, 24, 12 + iv, 26, 24, 19, 12 + iv]
            if i % 2 == 0
            else [12, 19, 26, 24, 12 + iv, 19, 24, 19]
        ):
            if h == 7 and i % 4 == 3:
                continue
            guitar(b + h * 0.5 + 0.034, root + dist, 1.3, 0.29 if h % 2 == 0 else 0.23, 0.21, 1.4)
        if i >= 8:
            motif(
                b,
                [
                    [(0, 71, 1.34), (1.56, 69, 0.4, 0.8), (2, 67, 1.72)],
                    [(0, 64, 2.7)],
                    [(0.5, 62, 1), (2, 67, 1.6)],
                    [(0, 66, 2.5)],
                ][i % 4],
                "bell",
                0.22,
                -0.42,
            )
    finish("08-last-row", 0.17, 0.094)
