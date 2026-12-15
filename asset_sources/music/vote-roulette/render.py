"""Render the original vote roulette score and mechanical sounds. Requires NumPy, SciPy and ffmpeg."""
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal

RATE = 44100
OUT = Path(__file__).resolve().parents[3] / "assets/audio/se/vote-roulette"
rng = np.random.default_rng(5374)


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def pitch(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def wave(freq):
    return np.sin(2 * np.pi * np.cumsum(freq) / RATE)


def band(t, low, high):
    sos = signal.butter(2, (low, high), btype="bandpass", fs=RATE, output="sos")
    return signal.sosfilt(sos, rng.standard_normal(t.size))


def drum(seconds, root, weight=1):
    t = clock(seconds)
    skin = wave(root * (1 + 1.6 * np.exp(-28 * t)))
    upper = .38 * wave(1.56 * root * (1 + .25 * np.exp(-20 * t)))
    strike = band(t, 620, 3100) * np.exp(-85 * t)
    return weight * ((skin + upper) * np.exp(-6 * t / seconds) + .8 * strike)


def metal(seconds, root, decay):
    t = clock(seconds)
    return sum(np.sin(2*np.pi*root*ratio*t) * amp * np.exp(-decay*ratio**.55*t)
               for ratio, amp in [(1,.4), (1.47,.33), (2.38,.26), (3.91,.18), (5.42,.09)])


def brass(t, freq, side):
    # A small ensemble. Players settle onto the note at slightly different rates.
    voice = np.zeros(t.size)
    for cents, onset in [(-5 - side*2, .031), (1, .043), (7 + side*2, .05)]:
        f = freq * 2**(cents / 1200) * (1 - .018*np.exp(-t/onset) + .0014*np.sin(2*np.pi*4.6*t + side))
        phase = 2*np.pi*np.cumsum(f)/RATE
        for harmonic in range(1, 13):
            brightness = np.exp(-harmonic * (.09 + .15*(1-np.exp(-3*t))))
            voice += brightness * np.sin(harmonic*phase) / harmonic**.86
    return voice / 3


def choir(t, freq, side):
    # A wordless "ah" moving to "oh", with breath and vibrato in each stereo voice.
    phase = 2*np.pi*np.cumsum(freq*(1+.0026*np.sin(2*np.pi*5.1*t+side)))/RATE
    return sum((.09/n + .31*np.exp(-((freq*n-700+120*t)/170)**2)
                + .18*np.exp(-((freq*n-1160)/210)**2)) * np.sin(n*phase)
               for n in range(1, 20))


class Cue:
    def __init__(self, seconds):
        self.mix = np.zeros((len(clock(seconds)), 2))

    def add(self, sound, at=0, pan=0):
        i = round(at*RATE)
        n = min(len(sound), len(self.mix)-i)
        sound = sound[:n]
        # Every splice ends at zero, including the short metallic teeth during braking.
        env = np.minimum(1, np.arange(n)/65) * np.minimum(1, np.arange(n)[::-1]/260)
        for side in range(2):
            gain = np.cos((1 + pan if side == 0 else 1 - pan)*np.pi/4)
            self.mix[i:i+n, side] += (sound if sound.ndim == 1 else sound[:,side])*env*gain

    def save(self, name, peak, room=.15):
        dry = self.mix.copy()
        for ms, amount in [(37,.70), (59,.46), (91,.36), (145,.29), (213,.18), (337,.10)]:
            offset = round(RATE*ms/1000)
            if offset < len(dry):
                self.mix[offset:] += dry[:-offset, ::-1] * amount * room
        self.mix = np.tanh(self.mix * 1.22)
        self.mix *= peak / np.max(np.abs(self.mix))
        self.mix[-256:] *= np.linspace(1, 0, 256)[:, None]
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le",
                        "-ar", str(RATE), "-ac", "2", "-i", "-", "-codec:a", "libmp3lame",
                        "-b:a", "128k", str(OUT / (name + ".mp3"))],
                       input=self.mix.astype("<f4").tobytes(), check=True)


def mechanism():
    windup = Cue(.87)
    t = clock(.85)
    windup.add(.5 * band(t, 350, 6400) * (t/.85)**2, pan=-.24)
    windup.add(.38 * wave(85 * 2**(2.4*t)) * (t/.85)**1.6)
    for i, at in enumerate([0,.32,.53,.66,.76]):
        windup.add(drum(.12, 107+i*8, .30+.05*i), at, .18*(-1)**i)
    windup.save("windup", .72)

    # The paw reaches the cap 55 ms into its stroke. The motor follows on a separate cue.
    press = Cue(.49)
    press.add(drum(.42, 65), .055)
    press.add(metal(.28, 345, 18), .055, pan=-.15)
    press.add(band(clock(.12), 1400, 7200) * np.exp(-65*clock(.12)), .055, pan=.24)
    press.save("press", .91)

    motor = Cue(2.40)
    t = clock(2.40)
    rotation = 70 + 200 * (1 - np.exp(-1.65*t))
    phase = 2*np.pi*np.cumsum(rotation)/RATE
    engine = sum(np.sin(phase*h + .58*np.sin(phase*.49)) / h**1.35 for h in range(1, 7))
    motor.add(.30 * engine * np.minimum(1, t/.52) * (.85+.15*np.sin(phase/25)))
    motor.add(.20 * band(t, 420, 3400) * (1-np.exp(-1.8*t)), pan=.34)
    # Syncopated low tom and plucked fifths under the onscreen teeth.
    for i, at in enumerate([0,.45,.72,1.08,1.30,1.52,1.73,1.89,2.04,2.18,2.30]):
        motor.add(drum(.24, [73,110,146][i%3], .57), at, .33*(-1)**i)
    motor.save("spin", .79, .10)

    brake = Cue(1.04)
    t = clock(.95)
    shaft = wave(400*np.exp(-1.8*t)) + .34*wave(601*np.exp(-1.8*t))
    brake.add((.44*shaft + .32*band(t, 820, 4900)) * np.exp(-3.8*t))
    brake.save("brake", .65)

    tick = Cue(.079)
    tick.add(metal(.065, 973, 73))
    tick.add(drum(.045, 265, .58))
    tick.save("tick", .47, .04)

    stop = Cue(.43)
    stop.add(drum(.32, 88, .87))
    stop.add(metal(.35, 258, 12), pan=.22)
    stop.save("stop", .75)


def victory():
    cue = Cue(2.48)
    cue.add(drum(.75, 69, 1.2))
    cue.add(metal(1.1, 411, 3.7)*.47, pan=-.42)
    t = clock(1.5)
    cue.add(.54 * band(t, 3100, 14700) * np.exp(-3.5*t), pan=.44)
    # Short D/A brass attack, answering upper fifth, then an open D6/9 voicing.
    for at, dur, notes, level in [(0,.23,[50,57,62,69],.29), (.24,.14,[57,64,69],.24),
                                  (.40,1.6,[50,57,62,66,71,76],.32)]:
        t = clock(dur)
        env = (1-np.exp(-t/.025))*np.minimum(1,(dur-t)/min(.52,dur*.4))**2
        for i, midi in enumerate(notes):
            section = np.column_stack([brass(t, pitch(midi), side) for side in [0,1]])
            cue.add(section * (env*level)[:,None], at + .004*i, .22*(-1)**i)
    for i,midi in enumerate([62,69,74]):
        t = clock(1.7)
        voices = np.column_stack([choir(t,pitch(midi)*2**(side*.004),side) for side in [-1,1]])
        env = (1-np.exp(-5*t))*np.minimum(1, (1.7-t)/.68)**2
        cue.add(voices * (env*.24)[:,None], .42, .32*(i-1))
    for at, root in [(.225,136),(.322,165),(.4,74)]:
        cue.add(drum(.41,root,.72), at)
    for i, midi in enumerate([81,86,90]):
        cue.add(.21*metal(.74,pitch(midi),5), .42+i*.073, -.36+i*.36)
    cue.save("reveal", .94, .24)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    mechanism()
    victory()
