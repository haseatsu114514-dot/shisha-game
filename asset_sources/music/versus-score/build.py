"""VS用の短い劇伴。外部音源・サンプルは使わず、打楽器も波形から合成する。"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import maximum_filter1d

OUT = Path(__file__).resolve().parents[3] / "assets/audio/se/versus"
SR = 44100
TAU = 2 * np.pi
sin, exp = np.sin, np.exp

# 150 BPM・16分音符単位。4で大会名、32でVS。音程は主音からの半音数。
# 大会ごとに 1:五音音階と太鼓、2:ギターのリフ、3:金管のファンファーレ、4:ヒジャーズ。
# 全曲をレに揃える。タイトルの鐘はレとラ、衝突音の低音はラ。
# 伴奏は根音と完全五度、主旋律はその和音の根音・三度・五度から選ぶ。
ROOT = 50  # D3
SCORES = {
    # Dm – C – G / Dm – C – G – Am – Dm
    1: (
        [(4,8,0), (12,8,-2), (20,6,5), (32,8,0), (40,8,-2), (48,4,5), (52,4,7), (56,6,0)],
        [(4,3,0), (7,1,3), (8,3,7), (11,1,3), (12,4,10), (16,2,5), (18,2,10), (20,3,12), (23,1,5), (24,2,12),
         (32,3,12), (35,1,7), (36,2,3), (38,2,7), (40,3,10), (43,1,5), (44,4,10),
         (48,2,12), (50,2,5), (52,2,7), (54,2,10), (56,6,12)]),
    # Dm – F – G – Am / Dm – F – G – Am – Dm
    2: (
        [(4,8,0), (12,4,3), (16,4,5), (20,6,7), (32,8,0), (40,8,3), (48,4,5), (52,4,7), (56,6,0)],
        [(4,3,7), (7,1,3), (8,2,0), (10,2,3), (12,4,7), (16,3,5), (19,1,12), (20,4,7), (24,2,10),
         (32,3,0), (35,1,3), (36,2,0), (38,2,7), (40,2,10), (42,1,7), (43,1,3), (44,2,7), (46,2,10),
         (48,3,12), (51,1,5), (52,2,7), (54,2,10), (56,6,12)]),
    # D – G – D – A / D – Bm – G – A – D
    3: (
        [(4,6,0), (10,6,5), (16,4,0), (20,6,7), (32,6,0), (38,6,-3), (44,4,5), (48,8,7), (56,6,0)],
        [(4,4,0), (8,2,4), (10,5,5), (15,1,9), (16,3,12), (19,1,7), (20,6,14),
         (32,5,12), (37,1,16), (38,4,9), (42,2,4), (44,4,5), (48,3,7), (51,1,14), (52,2,7), (54,2,11), (56,6,12)]),
    # D – E♭ – D / D – Gm – E♭ – Gm – D
    4: (
        [(4,8,0), (12,8,1), (20,6,0), (32,8,0), (40,8,5), (48,4,1), (52,4,5), (56,6,0)],
        [(4,3,7), (7,1,12), (8,3,7), (11,1,4), (12,2,8), (14,2,5), (16,2,1), (18,1,5), (19,1,1),
         (20,3,4), (23,1,7), (24,2,12), (32,3,12), (35,1,16), (36,2,12), (38,2,7), (40,2,8),
         (42,1,12), (43,1,8), (44,3,5), (47,1,8), (48,3,5), (51,1,1), (52,2,5), (54,2,12), (56,6,0)]),
}


def filt(x, hz, kind="low"):
    return sosfilt(butter(2, hz, kind, fs=SR, output="sos"), x, axis=0)


def ramp(t, length):
    return np.clip(t / length, 0, 1)


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def pitched(t, note, patch, rng):
    hz = 440 * 2 ** ((note - 69) / 12)
    phase_time = t
    if patch in ("brass", "lead"):
        bend = .0009 * sin(TAU * 5.6 * t) * ramp(t, .16)
        phase_time = t + np.cumsum(bend) / SR
    p = TAU * hz * phase_time
    if patch == "bass":
        return .66*sin(p) + .4*np.tanh(1.8*(sin(p) + .4*sin(2*p) + .19*sin(3*p)))
    if patch == "guitar":
        # 3本の弦の倍音を歪ませ、アンプの帯域に絞る。左右は別テイク。
        p *= rng.uniform(.9995, 1.0005)
        x = sum(sin(k*p + rng.uniform(-.3, .3)) * exp(-t * (k*.86 + 1.4)) / k**.8
                for k in [1, 1.5, 2, 3, 4, 4.5, 5, 6, 7, 8, 9, 11, 13])
        x += rng.standard_normal(len(t))*.42*exp(-t*88)
        return filt(np.tanh(x*4), (150, 4000), "band")
    if patch == "pluck":
        return sum(sin(k*p + .1*k*sin(p*2)) * exp(-t * (5 + k*3))/k**.67 for k in range(1, 10))
    # 微妙に異なる立ち上がりと音程のユニゾン。吹奏のアタックはフィルターを開く。
    wave = sum(((p*f/TAU + rng.random()) % 1) * 2 - 1 for f in [.9985, 1, 1.0015])
    brass = filt(wave, 870)*.64 + filt(wave, 4200) * (.35 + .83*ramp(t, .038)*exp(-t*2))
    if patch == "strings":
        return filt(wave, (280, 3200), "band") * ramp(t, .07)
    if patch == "lead":
        return .48*brass + .86*sin(p + .30*sin(2*p)) + .18*sin(2*p)
    return brass * ramp(t, .024)


def drum(t, name, rng):
    white = rng.standard_normal(len(t))
    if name == "kick":
        p = TAU * (55*t - 2.9*exp(-60*t) - .38*exp(-285*t))
        return np.tanh((sin(p) + .23*sin(2*p))*1.7*exp(-12*t) + .55*white*exp(-230*t))
    if name == "snare":
        rattle = filt(white, (1200, 11200), "band")
        return np.tanh(1.3*sin(TAU*(179*t-1.1*exp(-85*t)))*exp(-26*t) + 1.12*rattle*exp(-14*t))
    if name.startswith("tom"):
        p = TAU * ((110 if name == "tom" else 146.83)*t - .84*exp(-35*t))
        return np.tanh((sin(p)+.34*sin(1.5*p)+.19*sin(2*p))*exp(-10*t) + white*.3*exp(-68*t))
    metal = sum(np.sign(sin(TAU*f*t)) for f in (311,417,493,619,703,811)) / 4
    return filt(white + metal, 6800, "high") * exp((-3.8 if name == "crash" else -37)*t)


def render(which):
    duel = which == "duel"
    chapter = 2 if duel else which
    chords, melody = SCORES[chapter]
    rng = np.random.default_rng(chapter)
    t = clock(6.2)
    rhythm = np.zeros((len(t), 2))
    band = np.zeros_like(rhythm)
    solo = np.zeros_like(rhythm)

    def put(bus, tick, wave, level, pan=0):
        i = round(tick * SR / 10)
        n = min(len(wave), len(bus) - i)
        bus[i:i+n] += level * wave[:n, None] * np.sqrt([1-pan, 1+pan])

    def hit(tick, name, level, pan=0):
        time = clock(1.48 if name == "crash" else .45)
        wave = drum(time, name, rng)
        put(rhythm, tick, wave*ramp(time, .0006)*ramp(time[-1]-time, .025), level, pan)

    def note(bus, tick, length, midi, patch, level, pan=0):
        time = clock(length*.1)
        wave = pitched(time, midi, patch, rng)
        env = ramp(time, .004) * ramp(time[-1]-time, .052)
        put(bus, tick, wave*env, level, pan)

    for tick, length, step in chords:
        pitch = ROOT + step
        note(band, tick, length, pitch-12, "bass", .42)
        for side in (-1, 1):
            guitar = .115 if chapter == 2 else .068
            for start in range(0, length, 3 if chapter == 2 else length):
                note(band, tick+start+.035*(1+side), min(length-start,3), pitch, "guitar", guitar, side*.88)
            note(band, tick, length, pitch + (12 if side == -1 else 19), "strings", .075, .68*side)
        if chapter == 3:
            note(band, tick, length, pitch, "brass", .12)

    for tick, length, step in melody:
        chord = next(bass for beat, span, bass in chords if beat <= tick and tick + length <= beat + span)
        assert (step - chord) % 12 in (0, 3, 4, 7), (chapter, tick, chord, step)
        pitch = ROOT + 12 + step
        for side in (-1, 1):
            note(solo, tick+.055*(1+side), length, pitch, "lead", .119, .68*side)
        note(solo, tick, length, pitch-12, "brass", .086, -.34)
        if chapter in [1, 4]:
            note(solo, tick, length, pitch, "pluck", .26, .51)
            if length >= 3:
                note(solo, tick+1.5, 1, pitch-12, "pluck", .22, -.42)
        if chapter == 3:
            note(solo, tick, length, pitch+12, "brass", .048, .52)

    kicks = [4,10,12,18,20,23,32,38,40,46,48,51,54,56]
    if chapter == 2:
        kicks += [7,15,35,43]
    for tick in kicks:
        hit(tick, "kick", .78)
        band *= (1 - .63*exp(-np.maximum(0, t-tick*.1)*23)*(t >= tick*.1))[:,None]
    for tick in [8,16,24,36,44,52]:
        hit(tick, "snare", .49)
        hit(tick+.13, "snare", .18, -.62)
    for tick in [4,20,32,48,56]:
        hit(tick, "crash", .131, .46)
        hit(tick+.08, "crash", .103, -.55)
    for tick in range(4, 56, 2):
        if tick < 26 or tick >= 32:
            hit(tick, "hat", .19 if tick%4 else .1, -.4)
    for tick in [0, 1.5, 2, 2.75, 3.25, 25, 26, 27, 28, 28.5, 29, 29.5, 30]:
        hit(tick, "snare", .16 + .05*(tick%4), .5*sin(tick))
    if chapter in [1, 4]:
        for tick in [4, 7, 10, 12, 14, 18, 20, 24, 26, 27.5, 29, 32, 35, 38, 40, 43, 46, 48, 51, 52, 53, 54, 56]:
            hit(tick, "tom" if tick%4 == 0 else "tomHi", .36, .47*sin(tick))
    for tick, length in [(0,.4), (24, .76)]:
        noise = filt(rng.standard_normal(len(clock(length))), (1000, 9600), "band")
        put(rhythm, tick, noise*ramp(clock(length), length)**2, .25)

    # 音程を持つ反復は外し、短い初期反射で広がりを付ける。
    mix = band + solo + rhythm
    mix *= (.84+.16*ramp(t-2.52,.68))[:,None]
    hall = clock(.44)
    for i in range(2):
        ir = filt(rng.standard_normal(len(hall)), (400, 6000), "band") * exp(-hall*12) * ramp(hall, .027)
        wet = fftconvolve((solo+.4*band+.45*rhythm)[:, i], ir/np.linalg.norm(ir))
        mix[:,i] += .13*wet[:len(t)]
    if duel:
        mix = mix[round(2.68*SR):round(5.88*SR)]
    t = clock(len(mix)/SR)
    mix *= (ramp(t,.012)*ramp(t[-1]-t, .25))[:,None]
    mix = np.tanh(filt(mix, 30, "high") * .412)
    peak = maximum_filter1d(abs(mix).max(axis=1), round(.034*SR))
    mix *= (.86 / np.maximum(peak, .82))[:,None]
    ff = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
    subprocess.run(ff + ["-b:a", "192k", str(OUT / f"score-{which}.mp3")],
                   input=mix.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for key in [*SCORES, "duel"]:
        render(key)
