"""開幕曲「火輪」。180 BPM、16分音符を1刻みとして、48で対戦、92で終止。"""
from pathlib import Path
import subprocess

import numpy as np
from scipy.ndimage import maximum_filter1d
from scipy.signal import butter, fftconvolve, sosfilt

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "assets/audio/se/versus"
SR = 44100
CLOCK = SR // 12
TAU = np.pi * 2
sin, exp = np.sin, np.exp


def filt(x, hz, kind="low"):
    return sosfilt(butter(2, hz, kind, fs=SR, output="sos"), x, axis=0)


def unit(x):
    return x / abs(x).max()


def fade(x, release=.04):
    n = min(len(x), round(release * SR))
    x[-n:] *= np.linspace(1, 0, n)
    return x


def read(path):
    audio = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-"])
    return unit(np.frombuffer(audio, dtype="<f4"))


SAMPLES = {p.stem: read(p) for p in (HERE / "samples").glob("*.flac")}


def sample(name, speed, duration):
    x = SAMPLES[name]
    return fade(np.interp(np.arange(0, min(len(x), duration * SR * speed), speed), np.arange(len(x)), x))


def amp(x):
    # 低域を先に絞って歪ませ、キャビネットの中域ピークと高域の減衰を付ける。
    x = np.tanh(9 * filt(x, 120, "high"))
    x = np.tanh(2.8 * filt(x, 3900))
    x = .62*x + .5*filt(x, (1300, 3200), "band") + .38*filt(x, (125, 230), "band")
    return unit(filt(filt(x, 4700), (90, 5100), "band"))


def string(t, note, rng, mute=False, solo=False, bend=0):
    # ピックの位置、撥弦直後の音高の揺れ、弦を押し上げる速度はテイクごとに変える。
    freq = 440 * 2**((note - 69) / 12)
    pitch = rng.uniform(-.047, .047) + .24*exp(-52*t) - bend*exp(-25*t)
    if solo:
        pitch += .22*sin(TAU*6.1*t)*np.clip((t-.12)*8, 0, 1)
    phase = TAU * freq * np.cumsum(2**(pitch / 12)) / SR
    pos = rng.uniform(.11, .18)
    x = sum(sin(phase * k * (1 + .000007*k*k)) * sin(k*pos*np.pi) *
            exp(-t*k*(.36 if solo else 1.2)) / k**1.25 for k in range(1, 19))
    attack = rng.standard_normal(len(t)) * exp(-300*t)
    return x * exp(-t*(23 if mute else 1.1)) + attack*.2


# 和声はニ短調、衝突の直前に属音で止める。後半のギターと弦は各試合の応答句。
# (開始、長さ、MIDI音高、ベンド幅)
THEMES = {
    "duel": [(48, 6, 81, 2), (54, 2, 77, 0), (56, 4, 76, 0), (60, 2, 77, 0), (62, 2, 81, 0),
             (64, 6, 84, 1), (70, 2, 82, 0), (72, 6, 81, 0), (78, 2, 77, 0)],
    1: [(48, 4, 74, 0), (52, 3, 77, 0), (55, 1, 79, 0), (56, 6, 81, 2), (62, 2, 77, 0),
        (64, 3, 79, 0), (67, 3, 81, 0), (70, 2, 84, 0), (72, 8, 86, 2)],
    2: [(48, 3, 81, 1), (51, 1, 79, 0), (52, 2, 77, 0), (54, 2, 74, 0), (56, 6, 76, 0),
        (62, 2, 79, 0), (64, 4, 81, 0), (68, 2, 77, 0), (70, 2, 81, 0), (72, 8, 86, 2)],
    3: [(48, 6, 86, 0), (54, 2, 81, 0), (56, 4, 84, 0), (60, 4, 79, 0),
        (64, 4, 82, 0), (68, 4, 77, 0), (72, 8, 81, 0)],
    4: [(48, 3, 74, 0), (51, 1, 75, 0), (52, 4, 78, 0), (56, 3, 79, 0), (59, 1, 78, 0),
        (60, 4, 75, 0), (64, 6, 74, 0), (70, 2, 78, 0), (72, 4, 81, 1), (76, 4, 82, 0)],
}


def render(which):
    rng = np.random.default_rng(591 if which == "duel" else which)
    t = np.arange(104*CLOCK) / SR
    drums, rhythm, hall, lead = np.zeros((4, len(t), 2))
    world = which == 4

    def put(bus, tick, x, level, pan=0):
        i = round(tick*CLOCK)
        n = min(len(bus)-i, len(x))
        bus[i:i+n] += x[:n, None] * level * np.sqrt([1-pan, 1+pan])

    def hit(tick, name, level, pan=0, rate=1):
        wave = sample(name, rate * rng.uniform(.985, 1.015), 3)
        put(drums, tick, wave, level, pan)

    def orchestra(tick, notes, strength=1):
        for patch, pitch, factor, pan in notes:
            roots = {"vn": [62, 69, 76], "long": [72, 79], "vc": [50], "horn": [50, 57]}[patch]
            root = min(roots, key=lambda n: abs(n-pitch))
            length = 1.35 if patch == "long" else .4
            x = sample(patch + str(root), 2**((pitch-root)/12), length)
            put(hall, tick - .68 + rng.uniform(-.09, .09), x, strength*factor, pan)

    def power(tick, duration, midi, mute=False):
        time = np.arange(duration*CLOCK) / SR
        for side in [-1, 1]:
            wave = string(time, midi, rng, mute)
            if not mute:
                wave += .76*string(time, midi+7, rng) + .45*string(time, midi+12, rng)
            put(rhythm, tick + .055*(1+side), fade(amp(wave), .028), .285, .94*side)
        bass = TAU*440*2**((midi-81)/12)*time
        sub = np.tanh(1.5*sin(bass) + .75*sin(2*bass) + .38*sin(3*bass))
        put(rhythm, tick, fade(sub, .025), .32)

    def melody(tick, length, midi, bend):
        time = np.arange(length*CLOCK) / SR
        guitar = fade(amp(string(time, midi, rng, solo=True, bend=bend)), .026)
        put(lead, tick, guitar, .315, -.12)
        put(lead, tick+1.5, guitar, .062, .81)
        if length >= 3:
            orchestra(tick, [("vn", midi-12, .23, -.54), ("vn", midi-5, .14, .55)])

    # 低い鐘と逆向きのシンバル、弦の上昇から、左右別テイクのギターへ。
    swell = sample("crash", .68, 1.33)[::-1]
    put(hall, 0, swell*np.linspace(0, 1, len(swell))**2, .68)
    for note, pan in [(38, -.3), (50, .3), (57, -.6), (62, .6)]:
        f = TAU * 440 * 2**((note-69)/12)
        gong = sum(sin(f*t*k)*exp(-t*k*1.36) for k in (1, 2.007, 3.12, 5.33, 8.07))
        put(hall, 0, gong, .12, pan)
    for tick, pitch in [(1, 50), (4, 50), (10, 53), (16, 46), (22, 46), (28, 48), (32, 49), (38, 45), (44, 45),
                        (48, 50), (56, 48), (64, 46), (72, 50), (80, 45), (92, 50)]:
        orchestra(tick, [("vc", pitch, .34, .42), ("horn", pitch, .31, -.28), ("horn", pitch+7, .24, .54)])
    for tick, pitch in [(1, 74), (16, 77), (32, 76), (48, 74), (64, 77), (80, 76), (92, 74)]:
        orchestra(tick, [("long", pitch, .32, -.7), ("long", pitch-5, .21, .6)])

    # 前半は各大会の弦のモチーフ。低い弦から立ち上がり、最後の半小節で合流する。
    third = 66 if world else 65
    run = [62, 69, third, 69, 74, 69, third, 69, 74, 76, third+12, 81, 82, 81, 77, 74,
           70, 74, 77, 82, 84, 82, 79, 76, 73, 76, 81, 85, 88, 85, 81, 76]
    if which == 1:
        run[:12] = [62, 65, 69, 74, 77, 74, 69, 65, 69, 74, 77, 81]
    elif which == 2:
        run[:12] = [69, 74, 69, 65, 74, 69, 65, 62, 65, 69, 74, 77]
    elif which == 3:
        run[:12] = [86, 81, 77, 74, 81, 77, 74, 69, 74, 77, 81, 86]
    elif world:
        run[9:16] = [75, 78, 79, 82, 79, 75, 74]
    for i, pitch in enumerate(run):
        orchestra(1 + i*1.25, [("vn", pitch, .43, -.54), ("vn", pitch-12, .28, .55)])
    for tick, length, pitch in [(16, 5, 34), (22, 5, 34), (28, 3, 36),
                                (32, 5, 37), (38, 6, 33), (48, 6, 38), (56, 6, 39 if world else 36),
                                (64, 5, 34), (72, 6, 38), (80, 4, 33), (86, 3, 33), (92, 12, 38)]:
        power(tick, length, pitch)
    for tick in [14, 15, 21, 27, 30, 31, 37, 54, 55, 62, 63, 69, 70, 71, 78, 79, 84, 85]:
        power(tick, 1, 38 if tick < 80 else 33, True)
    for args in THEMES[which]:
        melody(*args)
    for i, n in enumerate([81, 79, 76, 73, 69, 73, 76, 79, 81, 85]):
        melody(80+i, 1, n, 0)
    melody(92, 12, 86, 2)

    for tick in [0, 4, 10, 14, 15, 16, 19, 22, 26, 27, 30, 31, 32, 35, 38, 42, 44,
                 48, 50, 54, 55, 56, 59, 62, 64, 67, 70, 71, 72, 75, 78, 79, 80, 82, 84, 86, 88, 92]:
        hit(tick, "kick", 1.03, rate=.78)
        put(drums, tick, .76*sin(TAU*(55*t-2.4*exp(-98*t)))*exp(-18*t), 1)
        rhythm *= (1 - .58*exp(-np.maximum(0, t-tick/12)*43)*(t >= tick/12))[:, None]
    for tick in [8, 12, 20, 28, 36, 40, 41, 42, 43, 44, 52, 60, 68, 76, 84, 88, 92]:
        level = .5 if 40 <= tick < 44 else .91
        hit(tick, "snare2", level)
        hit(tick, "snare", level*.63, rate=.91)
    for tick in [4, 16, 32, 48, 64, 80, 92]:
        hit(tick, "crash", .44, -.61, 1.06)
        hit(tick+.08, "crash", .37, .62, .87)
    for tick in range(16, 88, 2):
        if not 40 <= tick < 48:
            hit(tick, "open" if tick%4 == 0 else "hh", .27, -.46)
    for tick in [1, 2, 3, 12, 13, 14, 40, 41, 42, 43, 44, 85, 86, 87, 88, 89]:
        high = tick in (1, 12, 40, 41, 85, 86)
        hit(tick, "hi" if high else "lo", .74, -.5 if high else .5, .83)

    # 短い休符を挟んで、VSと最後の一撃を際立たせる。
    mix = rhythm + drums + hall + lead
    room = np.arange(SR) / SR
    for ch in range(2):
        ir = filt(rng.standard_normal(SR), (240, 9000), "band")*exp(-room*6.5)*np.clip(room/.032, 0, 1)
        wet = fftconvolve((hall + .58*lead + .52*drums + .22*rhythm)[:, ch], ir/np.linalg.norm(ir))
        mix[:, ch] += .31*wet[:len(t)]
    for end in [48, 92]:
        rest = mix[(end-3)*CLOCK:end*CLOCK]
        rest *= np.linspace(1, .18, len(rest))[:, None]
    mix *= (.57 + .43*np.clip(t/1.33, 0, 1))[:, None]
    mix = np.tanh(filt(mix, 32, "high")*.82)
    peak = maximum_filter1d(abs(mix).max(axis=1), round(.042*SR))
    mix *= (.73 / np.maximum(peak, .64))[:, None]
    mix *= np.clip((t[-1]-t)/.44, 0, 1)[:, None]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-b:a", "192k", str(OUT / f"score-{which}.mp3")], input=mix.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for key in THEMES:
        render(key)
