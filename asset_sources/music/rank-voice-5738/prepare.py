"""Render the three #5738 auditions. The original stereo MP3s stay untouched."""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

SOURCE = Path(__file__).resolve().parents[3] / "assets/audio/se"
RATE = 48000
GRADES = ("C", "B", "A", "S", "SS", "SSS")
SOURCES = {"ice": "craft_rank/ice", "astra": "astra_rank"}
# Voiced windows in ms. Exclude hits, trailing reflections and the ASTRA chimes.
WINDOWS = {
    "ice": {
        "C": [(179, 432)],
        "B": [(97, 175), (199, 516)],
        "A": [(112, 193), (217, 803)],
        "S": [(255, 454), (495, 693)],
        "SS": [(249, 453), (569, 634), (658, 790), (847, 1110)],
        "SSS": [(222, 335), (374, 545), (618, 791), (885, 949), (973, 1065), (1103, 1330)],
    },
    "astra": {
        "C": [(191, 574)],
        "B": [(92, 462)],
        "A": [(94, 483), (527, 678)],
        "S": [(181, 430), (446, 687)],
        "SS": [(164, 346), (425, 878)],
        "SSS": [(148, 393), (476, 711), (784, 1236)],
    },
}
ICE_TONES = {
    "S": [(209, [1320, 1975, 2290, 3050, 3960])],
    "SS": [(230, [2465, 2955, 3700]), (639, [1975, 2965, 3950])],
    "SSS": [(203, [1320, 1850, 2730, 4050, 5970]), (954, [990, 1975, 2965, 3950])],
}

# Frequency, then three curves in dB: light, mellow, emphatic.
KNOTS = [0, 175, 270, 410, 600, 840, 1180, 1650, 2500, 3400, 4700, 6100, 7200]
TONES = (
    (1.18, [-6, -6, -6, -5.5, -3, -1, 1, 2.5, 4, 5, 6, 6, 3]),
    (.845, [6, 6, 6, 5.5, 4, 1, -1.5, -3, -5, -4, -3, -2, -2]),
    (.945, [-2, -2, -2, -3, 4, 6, 1, -2, 6.5, 4, .5, -1, -2]),
)


def window(length, regions):
    ms = np.arange(length) * 1000 / RATE
    fade = [np.minimum(ms - start, end - ms) for start, end in regions]
    return .5 - .5 * np.cos(np.pi * np.clip(np.maximum.reduce(fade) / 17, 0, 1))


def k_weight(x):
    # ITU-R BS.1770 K-weighting, 48 kHz.
    return signal.sosfilt([[1.53512486, -2.69169619, 1.19839281, 1, -1.69065929, .73248077],
                           [1, -2, 1, 1, -1.99004745, .99007225]], x, axis=0)


def render(x, group, grade):
    win = window(len(x), WINDOWS[group][grade])
    # Only add a mono delta. Never process the stereo difference.
    mid = x.mean(axis=1)
    side = (x[:, 0] - x[:, 1]) * .5
    opts = dict(fs=RATE, nperseg=1536, noverlap=1344, nfft=2048)
    hz, times, z = signal.stft(mid, **opts)
    side_z = signal.stft(side, **opts)[2]
    cut = np.searchsorted(hz, 7800)
    f, a = hz[:cut], abs(z[:cut])
    central = ndimage.gaussian_filter(a * a, (.9, 1.2))
    diffuse = ndimage.gaussian_filter(abs(side_z[:cut])**2, (.9, 1.2))
    mask = central / (central + (8 if group == "ice" else 2.8) * diffuse + 1e-9)
    band = np.interp(f, [0, 135, 229, 4600, 6700], [0, 0, 1, 1, 0])
    mask *= band[:, None]
    if group == "ice" and grade in ICE_TONES:
        # Keep the high, sustained ice tones out of the processing path.
        t = times * 1000
        for hit, notes in ICE_TONES[grade]:
            for hz_note in notes:
                notch = np.interp(abs(f - hz_note), [35, 104], [0, 1])
                mask[:, (t > hit - 14) & (t < hit + 475)] *= notch[:, None]

    # Smooth across partials, then shift the spectral envelope without moving
    # individual harmonics. Phase, pitch and playback speed stay fixed.
    width = 158 if group == "ice" else 107
    envelope = ndimage.gaussian_filter(a * a, (width / f[1], 1.6))
    env = 10 * np.log10(envelope + 1e-9)

    def rebuild(curve):
        part = np.zeros_like(z)
        part[:cut] = z[:cut] * mask * curve
        return signal.istft(part, **opts)[1][:len(x)] * win

    power = (a * mask) ** 2
    dry = rebuild(1)
    weighted = k_weight(mid)
    rest = weighted - k_weight(dry)
    target = np.sum(weighted**2 - rest**2)
    for take, (scale, tone) in enumerate(TONES, 1):
        shifted = np.stack([np.interp(f / scale, f, frame) for frame in env.T], axis=1)
        shape = np.clip((shifted - env) * 1.15, -7, 7) + np.interp(f, KNOTS, tone)[:, None]
        gain = 10 ** (shape / 20)
        # Trim local level changes and match overall K-weighted energy using
        # only the selected vocal component. The remaining mix has unity gain.
        ratio = (power.sum(0) + 1e-10) / ((power * gain**2).sum(0) + 1e-10)
        gain *= ndimage.gaussian_filter1d(np.sqrt(ratio), 4)

        wet = rebuild(gain)
        if take == 3:
            # Add even and odd harmonics following the voiced part alone.
            base = rebuild(np.interp(f, [0, 160, 260, 560, 930], [0, 0, 1, 1, 0])[:, None])
            env_rms = np.sqrt(ndimage.uniform_filter1d(base * base, 1153).clip(0) + .002)
            vib = base / env_rms
            partials = (vib * vib - 1) + .9 * (vib - 1.8 * np.tanh(vib * 1.9))
            hp = signal.butter(3, 470, fs=RATE, btype="highpass", output="sos")
            wet += .33 * signal.sosfiltfilt(hp, env_rms * partials) * win
        w = k_weight(wet)
        cross = np.sum(w * rest)
        energy = np.sum(w * w)
        trim = (np.sqrt(cross**2 + energy * target) - cross) / energy
        yield wet * trim - dry


def samples(group, grade):
    path = SOURCE / SOURCES[group] / f"{grade}.mp3"
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-"
    ])
    x = np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float)
    base = np.rint(x * 32768)
    if not np.all(np.isfinite(base) & (base >= -32768) & (base <= 32767)):
        raise ValueError(f"Invalid PCM in {path}")
    yield base.astype("<i2")
    for delta in render(x, group, grade):
        # Round the delta once so the PCM stereo difference stays bit exact.
        pcm = base + np.rint(delta[:, None] * 32768)
        if not np.all(np.isfinite(pcm) & (pcm >= -32768) & (pcm <= 32767)):
            raise ValueError(f"Invalid PCM in {path}")
        yield pcm.astype("<i2")


def prepare(output):
    for group in SOURCES:
        folder = output / group
        folder.mkdir(parents=True, exist_ok=True)
        reel = []
        for grade in GRADES:
            for i, pcm in enumerate(samples(group, grade)):
                wavfile.write(folder / f"{grade}-{i}.wav", RATE, pcm)
                if grade in ("A", "SSS"):
                    if reel:
                        gap = .8 if i == 0 else .35
                        reel.append(np.zeros((round(RATE * gap), 2), dtype="<i2"))
                    reel.append(pcm)
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2",
            "-i", "-", "-c:a", "libmp3lame", "-b:a", "256k", str(output / f"{group}.mp3")
        ], input=np.concatenate(reel).tobytes(), check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Directory for comparison WAVs and MP3s")
    prepare(parser.parse_args().output)
