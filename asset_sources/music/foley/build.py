"""CC0 の録音と既存SEから、試聴で選んだ44音を再現する。"""

import argparse
import hashlib
import io
import json
import subprocess
import urllib.request
import wave
from pathlib import Path

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RATE = 44_100


def decode(key, item):
    if 'file' in item:
        raw = (ROOT / item['file']).read_bytes()
    else:
        with urllib.request.urlopen(item['download_url'], timeout=40) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != item['sha256']:
        raise ValueError(f'{key} の原音が台帳と一致しません')
    pcm = subprocess.check_output([
        'ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', str(RATE),
        '-f', 'f32le', 'pipe:1'
    ], input=raw)
    data = np.frombuffer(pcm, '<f4')
    return data if key == 'roof' else data.astype(float)


def fade(x, tail, attack):
    x = x.copy()
    for y, duration in ((x, attack), (x[::-1], tail)):
        size = min(len(y), round(duration * RATE))
        y[:size] *= np.linspace(0, 1, size)
    return x


def energy(x):
    """低域を抑えて測った、最も大きな50ミリ秒の実効値。"""
    def highpass(samples, hz):
        filt = signal.butter(2, hz, fs=RATE, btype='high', output='sos')
        return signal.sosfilt(filt, samples)

    y = highpass(x, 75)
    y += .52 * highpass(y, 1500)
    width = RATE // 20
    total = np.cumsum(np.pad(y*y, (width, 0)))
    return np.sqrt((total[width:] - total[:-width]).max() / width)


def normalize(x):
    return x * min(.089 / energy(x), .69 / abs(x).max())


def rain(x):
    # 3.0〜13.5秒の両端を0.5秒重ねる。接続点の前後に無音を挟まない。
    n = RATE // 2
    y = x[3*RATE:13*RATE+n].copy()
    theta = np.linspace(0, np.pi / 2, n)
    y[:n] = np.cos(theta) * y[-n:] + np.sin(theta) * y[:n]
    return y[:-n]


def render(s):
    def cut(key, start=0, duration=12, rate=1, tail=.016, attack=.0003):
        data = s[key][round(start * RATE):round((start + duration) * RATE)]
        if rate != 1:
            data = signal.resample(data, int(len(data) / rate))
        return fade(data, tail, attack)

    def layer(key, delay=0, gain=1, rate=1, duration=12, start=0, tail=.016):
        return round(delay * RATE), normalize(cut(key, start, duration, rate, tail)) * gain

    def mix(*parts):
        sounds = [layer(*part) for part in parts]
        combined = np.zeros(max(t + len(y) for t, y in sounds))
        for t, y in sounds:
            combined[t:t + len(y)] += y
        return combined

    s['cat'] = cut('cat', 4.6, 1.30, 1, .09, .04)
    s['Course1'] = cut('Course1', .01, .59, 1, .08, .012)
    s['bowl1'] = cut('bowl1', 0, .32, 1, .08)
    s['bowl3'] = cut('bowl3', .714, .70, 1, .13, .008)
    s['bowl6'] = cut('bowl6', 1.50, .32, 1, .065, .01)
    s['Metal1'] = cut('Metal1', .526, .236, 1, .052, .004)
    s['turn'] = cut('turn', .715, .65, 1, .072, .008)
    s['pages'] = cut('pages', .65, .35, 1, .054, .01)
    s['pencil'] = cut('pencil', 0, .23)
    s['glass'] = cut('glass', 0, .25, 1, .03, .00008)

    # 徐々に強くするロール。最後の230ミリ秒にスネアを一打重ねる。
    roll = cut('roll', 2.25, 5.5, 1, .04, .062)
    roll *= np.linspace(.22, 1, len(roll)) ** 1.4
    end = normalize(cut('sn', 0, .23)) * .74
    roll[-len(end):] += end * energy(roll) / .089
    s['roll'] = roll
    for key in 'vi low vc tu qt drum sn ch tam tri mar brake rat tick1 tick2'.split():
        s[key] = cut(key, 0, 1.1 if key in ('ch', 'mar') else .55, 1, .115)

    # 各組は layer の順に、素材名／遅延秒／音量／再生速度／長さ秒／開始秒／末尾フェード秒。
    return {
        'phoneReceive': mix(('glass', 0, 1, 0.93), ('soft', 0.034, 0.42)),
        'drumroll': s['roll'],
        'camelPerfect': mix(('qt', 0, 1, 1.12, 0.26), ('tam', 0.008, 0.8, 1.14, 0.24)),
        'purr': s['cat'],
        'mixGram': cut('mar', 0, .099, 1, .04),
        'coalReady': mix(('fire', 0, 1, 1.1), ('tongs', 0.055, 0.94), ('tri', 0.069, 0.63, 0.85, 0.29)),
        'waterSpill': mix(('water', 0, 1, 1.16, 0.31, 0.68, 0.065), ('drops', 0.136, 0.62, 1.2, 0.37, 0.064, 0.065)),
        'chekiShutter': cut('shut', 0.018, 0.24, 1.05, 0.04),
        'chekiPrint': mix(('turn', 0, 1, 1.27), ('rat', 0.008, 0.55, 1.09, 0.18)),
        'bookStamp': mix(('hard', 0, 1, 0.78), ('soft', 0.067, 0.36, 1.04, 0.092)),
        'phoneSend': cut('pencil', 0, 0.12, 1.16, 0.022),
        'goldenMix': mix(('bowl3', 0, 0.92), ('glass', 0.104, 0.54, 1.13), ('ch', 0.108, 0.68, 1.12, 0.86)),
        'boardCommit': mix(('fire', 0, 0.94), ('fire2', 0.104, 0.84, 1.1), ('drum', 0.03, 0.69, 0.87)),
        'textAdvance': cut('soft', 0, .09, 1.35),
        'error': mix(('hard', 0, 0.86, 0.98), ('drum', 0.074, 1, 0.72, 0.215)),
        'loadingReady': mix(('pages', 0, 0.8, 1.32), ('mar', 0.096, 0.8, 1.34, 0.4)),
        'dateCard': s['turn'],
        'sceneWipe': cut('swish', 0, 0.3, 1.17, 0.04),
        'retry': mix(('switch', 0, 0.98, 0.94), ('vc', 0.038, 0.66, 1.22, 0.27)),
        'champion': mix(('sn', 0, 0.83, 0.95), ('sn', 0.106, 1, 1.06), ('tam', 0.099, 0.95), ('cheer', 0.129, 0.78, 1, 1.46, 0, 0.38)),
        'catBrush': cut('Course1', 0, 0.56, 1.39, 0.085),
        'drink': mix(('glass', 0, 0.85, 0.79), ('water', 0.033, 0.84, 1.2, 0.34, 0.62, 0.07)),
        'bill': mix(('tri', 0, 0.78), ('ch', 0.006, 0.87, 1.46, 0.82)),
        'axeHit': cut('wood', 0.045, 0.35),
        'axeKill': mix(('wood', 0, 1, 0.94, 0.35, 0.045), ('brake', 0.036, 0.83, 1.2), ('tri', 0.039, 0.52)),
        'camelGood': cut('qt', 0, 0.27, 1.12, 0.05),
        'near': cut('air', 0.029, 0.24, 1.35, 0.045),
        'fall': mix(('hard', 0, 1, 0.64), ('tu', 0.024, 0.85, 0.76), ('Course1', 0.042, 0.96, 1.05)),
        'clap': cut('clap', 0.01, 0.27, 1, 0.055),
        'kilnResult': mix(('bowl1', 0, 0.82, 0.89), ('bowl3', 0.135, 1, 1.12), ('bowl6', 0.214, 0.43, 1.11)),
        'kilnWash': mix(('water', 0, 1, 1.35, 0.29, 0.58, 0.09), ('drops', 0.063, 0.68, 1.12)),
        'prizeLock': mix(('Metal1', 0, 0.89), ('brake', 0.061, 0.79, 1.22), ('tam', 0.092, 0.85)),
        'slotLever': mix(('rat', 0, 0.77, 0.85), ('switch', 0.109, 0.95, 0.84)),
        'success': mix(('vc', 0, 0.72), ('vi', 0.074)),
        'mixed': mix(('low', 0, 0.88), ('soft', 0.042, 0.53)),
        'trouble': mix(('low', 0, 0.84, 0.83), ('vc', 0.128, 1, 0.7)),
        'die': mix(('dice', 0, 1, 1.1, 0.35), ('hard', 0.012, 0.62, 0.76)),
        'rain': rain(s['roof']),
        'cardPlace': mix(('card', 0, 0.76, 1.09, 0.105), ('soft', 0.079, 1, 0.89, 0.14)),
        'titleCursor': cut('tick1', 0, 0.085, 1.25),
        'titleDecide': mix(('tick2', 0, 0.74, 0.88, 0.13), ('bowl3', 0.023, 0.72, 1.15, 0.29)),
        'specialAward': mix(('pages', 0, 0.69, 1.05), ('hard', 0.119, 0.86), ('mar', 0.124, 0.85, 0.97, 0.48)),
        'ringComplete': mix(('tongs', 0, 0.74), ('bowl3', 0.05, 0.91, 1.15), ('tri', 0.052, 0.47, 1.12)),
        'overtake': mix(('swish', 0, 0.93, 1.3, 0.35), ('drum', 0.091, 0.7, 1.38, 0.22)),
    }


def encode(name, samples):
    y = normalize(samples)
    if name != 'rain':
        y = fade(y, .004, .00008)
    if name == 'textAdvance':
        y *= .64
    data = io.BytesIO()
    with wave.open(data, 'wb') as wav:
        wav.setparams((1, 2, RATE, len(y), 'NONE', 'not compressed'))
        wav.writeframes((y * 32767).astype('<i2').tobytes())
    return data.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='生成済みWAVを通信なしで検査する')
    args = parser.parse_args()
    game = json.loads((HERE / 'game_files.json').read_text(encoding='utf-8'))
    sources = json.loads((HERE / 'sources.json').read_text(encoding='utf-8'))['sources']
    if {key for item in game for key in item['sources']} != set(sources):
        raise ValueError('素材の参照と出典が一致しません')
    if not args.check:
        samples = render({key: decode(key, item) for key, item in sources.items()})
    for item in game:
        path = ROOT / item['file']
        raw = path.read_bytes() if args.check else encode(path.stem, samples[path.stem])
        if hashlib.sha256(raw).hexdigest() != item['sha256']:
            raise ValueError(f'{path.name} の内容が台帳と一致しません')
        if not args.check:
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(raw)
    print(f'{len(game)} ファイルの SHA-256 が一致しました')


if __name__ == '__main__':
    main()
