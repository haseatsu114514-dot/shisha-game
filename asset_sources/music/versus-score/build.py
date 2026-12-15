"""対戦曲「針が落ちる」。150 BPM、十六分音符を1刻みとして80刻みで終わる。"""
from pathlib import Path
import subprocess

import numpy as np
from scipy.ndimage import maximum_filter1d
from scipy.signal import butter, fftconvolve, sosfilt

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "assets/audio/se/versus"
SR = 44100
TICK = SR // 10
TAU = np.pi * 2
sin, exp = np.sin, np.exp


def filt(x, hz, kind="low"):
    return sosfilt(butter(2, hz, kind, fs=SR, output="sos"), x, axis=0)


def fade(x, release=.04):
    n = min(len(x), round(release * SR))
    x[-n:] *= np.linspace(1, 0, n)
    return x


def read(path):
    audio = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-"])
    x = np.frombuffer(audio, dtype="<f4")
    return x / abs(x).max()


SAMPLES = {p.stem: read(p) for p in (HERE / "samples").glob("*.flac")}


def sample(name, speed, duration):
    x = SAMPLES[name]
    stop = min(len(x), duration * SR * speed)
    return fade(np.interp(np.arange(0, stop, speed), np.arange(len(x)), x))


def pluck(t, note, rng, key=False):
    # 駒に近い方を弾く鍵盤と、太い弦を深く弾き込むギター。高い倍音から先に減衰する。
    hz = 440 * 2**((note - 69) / 12)
    drift = rng.uniform(-.028, .028) + (.04 if key else .27)*exp(-85*t)
    phase = TAU * hz * np.cumsum(2**(drift / 12)) / SR
    pos = rng.uniform(.095, .135) if key else rng.uniform(.12, .18)
    loss = 11.5 if key else .78
    x = sum(sin(phase * k * (1 + .000009*k*k)) * sin(k*pos*np.pi) *
            exp(-t*(loss + .54*k)) / k for k in range(1, min(36, int(16000/hz))))
    attack = rng.standard_normal(len(t)) * exp(-430*t)
    return x + attack*.11


def amp(x):
    x = np.tanh(6 * filt(x, 156, "high"))
    x = np.tanh(2.4 * filt(x, 4200))
    return filt(.58*x + .72*filt(x, (1650, 3650), "band"), (170, 5300), "band")


# 各試合の上声。前半二小節は八分音符。三小節目はスネアの連打へつなげる。
THEMES = {
    "duel": ([81, 77, 79, 76, 74, 76, 77, 81], [83, 79, 81, 77, 76, 79, 77, 74], [83, 81, 79, 76, 77, 74, 76, 73]),
    1: ([74, 77, 81, 77, 79, 76, 74, 76], [79, 83, 86, 83, 81, 77, 79, 81], [84, 81, 79, 77, 74, 77, 76, 73]),
    2: ([81, 79, 74, 76, 81, 77, 74, 77], [83, 81, 76, 77, 83, 79, 76, 79], [81, 84, 83, 79, 76, 74, 73, 76]),
    3: ([86, 81, 77, 74, 76, 79, 81, 84], [86, 83, 79, 74, 77, 81, 83, 86], [88, 86, 83, 81, 79, 76, 77, 73]),
    4: ([81, 78, 75, 74, 75, 79, 78, 81], [82, 79, 75, 74, 79, 82, 81, 75], [82, 81, 78, 79, 75, 74, 73, 75]),
}


def render(which):
    rng = np.random.default_rng(591 if which == "duel" else which)
    t = np.arange(80*TICK) / SR
    drums, rhythm, hall, keys = np.zeros((4, len(t), 2))
    third, sixth = (78, 82) if which == 4 else (77, 83)

    def put(bus, tick, x, level, pan=0):
        i = round(tick*TICK)
        n = min(len(bus)-i, len(x))
        bus[i:i+n] += x[:n, None] * level * np.sqrt([1-pan, 1+pan])

    def hit(tick, name, level, pan=0, rate=1):
        wave = sample(name, rate * rng.uniform(.985, 1.015), 3)
        put(drums, tick, wave, level, pan)

    def bow(tick, patch, pitch, level, pan=0, duration=.4):
        roots = {"vn": [62, 69, 76], "long": [72, 79], "vc": [50], "horn": [50, 57]}[patch]
        root = min(roots, key=lambda n: abs(n-pitch))
        speed = 2**((pitch-root+rng.uniform(-.055, .055))/12)
        # 音源ごとに弓の立ち上がりが違う。金管も舌を離す分だけ早く鳴らす。
        attack = {"vn": .73, "long": 1.25, "vc": .55, "horn": .39}[patch]
        x = sample(patch + str(root), speed, duration)
        put(hall, tick - attack/speed + rng.uniform(-.04, .04), x, level, pan)

    def cembalo(tick, pitch, level, pan):
        time = t[:2*TICK]
        x = pluck(time, pitch, rng, True) + .46*pluck(time, pitch+12, rng, True)
        put(keys, tick, fade(x), level, pan)

    def power(tick, length, root, level, ring=False):
        time = t[:length*TICK]
        for side in [-1, 1]:
            wave = pluck(time, root, rng) + .79*pluck(time, root+7, rng) + .37*pluck(time, root+12, rng)
            if ring:
                wave *= 1 + 1.4*time
            put(rhythm, tick + .03*side, fade(amp(wave), .105 if ring else .09), level*.27, .48*side)
        bass = pluck(time, root, rng)
        put(rhythm, tick, fade(filt(np.tanh(1.8*bass), 900), .1), level*.24)

    # 暗転の後、低い弦を擦る音に続けて高音の和音を鳴らす。
    pickup = pluck(t[:5*TICK], 38, rng) + .36*pluck(t[:5*TICK], 45, rng)
    scrape = rng.standard_normal(len(pickup)) * exp(-19*t[:len(pickup)])
    put(rhythm, 4, fade(1.8*filt(pickup, 350) + .5*amp(pickup + .35*scrape), .2), .14)
    put(rhythm, 6, fade(amp(pickup[:4*TICK]), .1), .105)
    for tick, pitch in [(6, 74), (6, 81), (7, 74), (8, 76)]:
        bow(tick, "vn", pitch, .39, .23, .29)
        bow(tick, "horn", pitch-12, .34, -.29, .25)
        cembalo(tick, pitch, .26, -.15)

    # レとラを保ったまま、弦の上声とその裏を刻む撥弦鍵盤を一小節ずつ受け渡す。
    for bar, phrase in enumerate(THEMES[which]):
        start = 10 + bar*16
        for i, pitch in enumerate(phrase):
            tick = start + 2*i
            accent = 1 if i % 2 == 0 else .83
            bow(tick, "vn", pitch, .42*accent, -.35)
            bow(tick, "vn", pitch-12, .16*accent, .33)
            cembalo(tick, pitch, .54*accent, .15)
            cembalo(tick+1, (81, 74, sixth, 74)[i % 4] if bar else (74, 81)[i % 2], .40, -.23)
    for tick, chord in [(10, (third, 81)), (26, (79, sixth)), (42, (76, 81)), (50, (73, 76)), (58, (69, 74))]:
        for i, pitch in enumerate(chord):
            bow(tick, "long", pitch, .19 if tick == 58 else .24, -.4 + .8*i, .87 if tick in (42, 50) else 1.68)

    # 最初の一発の後は弦を残して低域を空ける。二小節目から和音を畳みかける。
    for tick, length, root in [(10, 5, 38), (26, 5, 38), (32, 3, 38), (36, 3, 38),
                               (40, 2, 38), (42, 3, 36), (46, 4, 36), (50, 7, 33), (58, 16, 38)]:
        power(tick, length, root, 1.23 if tick == 58 else 1, tick == 58)
        bow(tick, "vc", root+12, .39, .27)
        bow(tick, "horn", root+19, .36, -.26)
        bow(tick, "horn", root+24, .30, .32)
        hit(tick, "kick", .85, rate=.86)
        if tick in (10, 26, 32, 36, 42, 58):
            hit(tick, "crash", .38, -.48, 1.05)
            hit(tick+.07, "crash", .25, .48, .93)
    for tick in [12, 14, 16, 18, 20, 22, 24, 28, 30, 34, 38]:
        hit(tick, "open" if tick%4 == 0 else "hh", .25, -.29)
    for tick in [10, 26, 32, 36, 40, 42, 46, 50, 54, 55, 56, 57, 58]:
        level = 1.5 if tick >= 42 else .74
        hit(tick, "snare2", level)
        hit(tick, "snare", level*1.05, rate=.97)
    for tick in [43, 44, 45, 48, 49, 51, 52, 53, 55, 56, 57]:
        high = tick in (43, 44, 48, 51, 55)
        hit(tick, "hi" if high else "lo", .42, -.4 if high else .4, .87)

    # 終止直前に高音を重ね、残響の中でもう一度だけ分散和音を鳴らす。
    for tick, pitch in [(46, sixth), (47, 84), (49, sixth), (52, 81), (53, sixth), (55, 81), (56, 79), (57, 76),
                        (58, 81), (59, 86), (60, 81), (62, 74), (66, 74), (67, 81), (68, 86)]:
        cembalo(tick, pitch, .21 if tick < 60 else .085, -.17)
    drums += .24*filt(drums, (1900, 8000), "band")
    rhythm += .73*filt(rhythm, (1600, 4900), "band")
    mix = rhythm + drums + hall + keys
    # 最後の和音を切ってからも短く響きを残す。
    room = np.arange(SR) / SR
    for ch in range(2):
        ir = filt(rng.standard_normal(SR), (320, 8000), "band")*exp(-room*5)*np.clip(room/.023, 0, 1)
        wet = fftconvolve((hall + .5*keys + .45*drums + .30*rhythm)[:, ch], ir/np.linalg.norm(ir))
        mix[:, ch] += .26*wet[:len(t)]
    mix = filt(mix, 68, "high")
    mix = .8*mix + .55*filt(mix, (2150, 6800), "band")
    mix = .59*mix + .41*mix.mean(axis=1, keepdims=True)
    mix = np.tanh(mix*.82)
    peak = maximum_filter1d(abs(mix).max(axis=1), round(.048*SR))
    mix *= (.70 / np.maximum(peak, .72))[:, None]
    mix *= np.clip((t[-1]-t)/.36, 0, 1)[:, None]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-b:a", "192k", str(OUT / f"score-{which}.mp3")], input=mix.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for key in THEMES:
        render(key)
