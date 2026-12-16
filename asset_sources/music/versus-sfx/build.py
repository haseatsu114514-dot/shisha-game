"""VS専用の短いステレオ効果音。既存のCC0録音と自作の低音・金属音・放電を重ねる。"""
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[3] / "assets/audio/se"
RATE = 44100
RNG = np.random.default_rng(5206)
D4 = 440 * 2 ** (-7 / 12)


def clock(duration):
    return np.arange(round(duration * RATE)) / RATE


def sample(name, t, start=0, rate=1):
    sr, wave = wavfile.read(ROOT / (name + ".wav"))
    wave = wave.astype(float)
    return np.interp((start + t * rate) * sr, np.arange(len(wave)),
                     wave / np.abs(wave).max(), left=0, right=0)


def band(x, low, high):
    sos = signal.butter(2, [low, high], btype="bandpass", fs=RATE, output="sos")
    return signal.sosfilt(sos, x)


def air(t, low, high):
    x = band(RNG.normal(size=t.size), low, high)
    return x / x.std()


def oscillator(hz):
    return np.sin(np.cumsum(hz) * (2 * np.pi / RATE))


def slam(t, hz, decay):
    # 落下音は最初の一瞬だけ。低音が狙った音程に落ち着いてから倍音も一緒に減衰する。
    pitch = hz + 180 * np.exp(-t * 65) + 45 * np.exp(-t * 34)
    wave = oscillator(pitch) + .42 * oscillator(2 * pitch) + .34 * oscillator(3 * pitch)
    return np.tanh(1.3 * wave) * np.exp(-t / decay)


def bronze(t, hz):
    ring = 0
    for n, ratio in enumerate([1, 440 / D4, 2, 880 / D4, 4, 6, 8]):
        ring += np.sin(2 * np.pi * t * hz * ratio) * np.exp(-t * (5 + 2*n)) / np.sqrt(n + 1)
    return ring * np.clip((.47 - t) / .14, 0, 1)


def render(name, t, center, sides, room, drive):
    stereo = []
    for side in (-1, 1):
        direct = center + sides(side)
        # 左右で異なる初期反射とホールの残響。低域の定位は中央に保つ。
        ir = air(t, 270, 5800) * np.exp(-t * (13 if name == "crest" else 6)) * (t > .025)
        wet = signal.fftconvolve(direct, ir / np.linalg.norm(ir))[:len(t)]
        stereo.append(direct + room * wet)
    x = np.stack(stereo)
    x = band(x, 35, 16500)
    envelope = np.interp(t, [0, .0008, t[-1] * .8, t[-1]], [0, 1, 1, 0])
    x = .8 * np.tanh(x * drive) * envelope
    output = ROOT / "versus" / (name + ".mp3")
    output.parent.mkdir(exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le",
                    "-ar", str(RATE), "-ac", "2", "-i", "-", "-codec:a", "libmp3lame",
                    "-b:a", "192k", str(output)], input=x.T.astype("<f4").tobytes(), check=True)


# 大会名が打ち込まれる直前。風圧の芯を徐々に高くして、文字の出る直前に切る。
t = clock(.4)
rise = (t / .4) ** 1.5
charge = sample("camel_race/overtake_whoosh", t, .107, .78)
charge += .46 * sample("minigame/axe_drop", t, .61, -.88)
charge += rise * (.20 * oscillator(110 + (2 * D4 - 110) * rise) + .4 * air(t, 350, 1550))
render("charge", t, charge, lambda s: rise ** 2 * .23 * air(t, 2400, 9000), .11, 1.34)

# タイトルは鐘の余韻に客席の歓声が追いつく。
t = clock(1.55)
crest = .98 * slam(t, D4 / 4, .17) + .34 * bronze(t, D4)
crest += .95 * sample("minigame/axe_drop", t, .258, .71) * np.clip((.48 - t) / .25, 0, 1)
crest += .21 * air(t, 390, 7400) * np.exp(-6 * t)
crowd = np.interp(t, [0, .14, .29, .72, 1.45], [0, .25, 1, .84, 0])
crest += .48 * crowd * sample("minigame/axe_cheer", t, .06)
render("crest", t, crest, lambda s: .61 * crowd * sample("minigame/axe_cheer", t,
       .25 + .17 * s, .99 + .07 * s) + .12 * bronze(t, 2 * D4), .23, 1.43)

# 四人が左右から入る。互いの音が重なるので胴鳴りは短く。
t = clock(.25)
rush = sample("minigame/axe_throw", t, .023, 1.35)
rush += .72 * sample("camel_race/overtake_whoosh", t, .257, 1.22)
rush += .64 * slam(t, 110, .04) + .33 * air(t, 550, 5600) * np.exp(-t * 20)
render("rush", t, rush, lambda s: .15 * air(t, 1300, 7700) * np.exp(-t * 14), .09, 1.64)

# VS。打撃と低域の落下、少し遅れて左右に砕ける音、雷の残響。
t = clock(1.45)
impact = 1.18 * slam(t, 55, .21) + .87 * sample("minigame/axe_thunk_01", t, .046, .69)
impact += 1.87 * sample("camel_race/whip_complete", t, .439, .74)
impact += 1.05 * sample("desert_ride/thunder_full", t, 0, .83)
impact += .45 * air(t, 190, 3200) * np.exp(-t * 10)
impact += .36 * air(t, 67, 235) * np.exp(-t * 3.2)
render("impact", t, impact, lambda s: .92 * sample("glass_break", t, .013 + .01 * s,
       .68 + .16 * s) + .27 * air(t, 370, 9200) * np.exp(-t * 9), .24, 1.22)

# 火花。再生速度が変わっても音程の残らない、二連の短い破裂音。
t = clock(.26)
arc = 1.6 * band(sample("desert_ride/zap_1", t, 0, .85), 750, 15000)
arc += sample("camel_race/whip_complete", t, .442, 1.42)
arc += .56 * air(t, 220, 1900) * np.exp(-t * 23)
crackle = np.exp(-t * 19) * (.4 + .6 * np.cos(2 * np.pi * t * (32 + 33 * t)) ** 4)
render("arc", t, arc, lambda s: .5 * air(t, 850, 7200) * crackle, .08, 1.6)
