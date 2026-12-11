"""Build the faucet loop from the bundled CC0 recording."""
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile


RATE = 24_000
HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[2] / "assets/audio/se/faucet_flow.wav"


def band(samples, low, high):
    filt = signal.butter(2, (low, high), btype="bandpass", fs=RATE, output="sos")
    return signal.sosfiltfilt(filt, samples)


def main():
    pcm = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(HERE / "pouring-water.mp3"),
        "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1",
    ])
    water = np.frombuffer(pcm, dtype="<f4")[int(.55 * RATE):int(2.25 * RATE)]
    # Keep the real splashes and bring out the lower sound of water inside the bottle.
    flow = band(water, 105, 6800) * .75 + band(water, 310, 1000) * .85
    flow = .2 * np.tanh(flow / .2)

    # Short, uneven bursts emulate air bubbles ringing inside the glass.
    for start, pitch, gain in [
        (.12, 390, .041), (.31, 465, .051), (.405, 330, .033),
        (.57, 420, .050), (.81, 365, .061), (.93, 490, .034),
        (1.15, 345, .053), (1.29, 445, .043), (1.48, 385, .052),
    ]:
        time = np.arange(int(.12 * RATE)) / RATE
        phase = 2 * np.pi * pitch * (time - .95 * time**2)
        envelope = (1 - np.exp(-time / .005)) * np.exp(-time / .025)
        bubble = gain * envelope * (np.sin(phase) + .28 * np.sin(phase * 2.13))
        offset = int(start * RATE)
        flow[offset:offset + len(bubble)] += bubble

    overlap = int(.08 * RATE)
    fade = np.linspace(0, 1, overlap)
    join = flow[-overlap:] * (1 - fade) + flow[:overlap] * fade
    loop = np.concatenate((join, flow[overlap:-overlap]))
    loop *= .049 / np.sqrt(np.mean(loop**2))
    wavfile.write(OUTPUT, RATE, np.rint(loop * 32767).astype("<i2"))


if __name__ == "__main__":
    main()
