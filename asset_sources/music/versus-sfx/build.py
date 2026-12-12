"""VS専用の短いステレオ効果音。既存のCC0録音と自作の低音・金属音・放電を重ねる。"""
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[3] / "assets/audio/se"
RATE = 44100
RNG = np.random.default_rng(5206)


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
    # 低音の上にスマホでも残る倍音を足す。
    pitch = hz + 180 * np.exp(-t * 65) + 45 * np.exp(-t * 12)
    wave = oscillator(pitch) + .42 * oscillator(2 * pitch) + .34 * oscillator(3 * pitch)
    return np.tanh(1.3 * wave) * np.exp(-t / decay)


def bronze(t, hz):
    ring = 0
    for n, ratio in enumerate([1, 1.503, 2.015, 2.967, 4.13, 5.32, 7.79, 9.02]):
        ring += np.sin(2 * np.pi * t * hz * ratio) * np.exp(-t * (2 + n)) / np.sqrt(n + 1)
    return ring


def render(name, t, center, sides, room, drive):
    stereo = []
    for side in (-1, 1):
        direct = center + sides(side)
        # 左右で異なる初期反射とホールの残響。低域の定位は中央に保つ。
        ir = air(t, 270, 5800) * np.exp(-t * 6) * (t > .025)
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
charge += rise * (.32 * oscillator(110 + 460 * rise) + .36 * air(t, 350, 1550))
render("charge", t, charge, lambda s: rise ** 2 * (.15 * air(t, 2400, 9000)
       + .17 * oscillator((1.51 + .015 * s) * (110 + 460 * rise))), .11, 1.34)

# タイトルは鐘の余韻に客席の歓声が追いつく。
t = clock(1.55)
crest = .94 * slam(t, 73.42, .19) + .25 * bronze(t, 293.66)
crest += .95 * sample("minigame/axe_drop", t, .258, .71)
crest += .21 * air(t, 390, 7400) * np.exp(-6 * t)
crowd = np.interp(t, [0, .14, .29, .72, 1.45], [0, .25, 1, .84, 0])
crest += .48 * crowd * sample("minigame/axe_cheer", t, .06)
render("crest", t, crest, lambda s: .61 * crowd * sample("minigame/axe_cheer", t,
       .25 + .17 * s, .99 + .07 * s) + .13 * bronze(t, 587.33 + 2 * s), .23, 1.43)

# 四人が左右から入る。互いの音が重なるので胴鳴りは短く。
t = clock(.25)
rush = sample("minigame/axe_throw", t, .023, 1.35)
rush += .72 * sample("camel_race/overtake_whoosh", t, .257, 1.22)
rush += .64 * slam(t, 122, .045) + .33 * air(t, 550, 5600) * np.exp(-t * 20)
render("rush", t, rush, lambda s: .15 * air(t, 1300, 7700) * np.exp(-t * 14), .09, 1.64)

# VS。打撃と低域の落下、少し遅れて左右に砕ける音、雷の残響。
t = clock(1.45)
impact = 1.14 * slam(t, 55, .26) + .87 * sample("minigame/axe_thunk_01", t, .046, .69)
impact += 1.87 * sample("camel_race/whip_complete", t, .439, .74)
impact += 1.05 * sample("desert_ride/thunder_full", t, 0, .83)
impact += .45 * air(t, 190, 3200) * np.exp(-t * 10)
impact += .36 * air(t, 67, 235) * np.exp(-t * 3.2)
render("impact", t, impact, lambda s: .92 * sample("glass_break", t, .013 + .01 * s,
       .68 + .16 * s) + .27 * air(t, 370, 9200) * np.exp(-t * 9), .24, 1.22)

# 火花。二連の鋭い立ち上がりを、途切れずにうなる放電へつなぐ。
t = clock(.26)
arc = 1.4 * sample("desert_ride/zap_1", t, 0, .85)
arc += sample("camel_race/whip_complete", t, .442, 1.42)
arc += .45 * np.tanh(3 * oscillator(172 + 181 * np.exp(-t * 31))) * np.exp(-t * 18)
crackle = np.exp(-t * 19) * (.4 + .6 * np.cos(2 * np.pi * t * (32 + 33 * t)) ** 4)
render("arc", t, arc, lambda s: .5 * air(t, 850, 7200) * crackle, .08, 1.6)
