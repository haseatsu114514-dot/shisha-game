#!/usr/bin/env python3
"""章タイトルコールとロード完了の効果音を作る（2026-12-01）。

オーナー「このゲームで章のタイトルコールだけど効果音とか出現の仕方とかなんかしょぼい」
「漫画が読めるロード画面、あそこはロード完了したらちょっとした効果音流したい」。

それまでの章タイトルの音は、UIの短いジングル（第2〜5章は ui_jingle.wav、第1章は TRPG の成功ジングル）を流用していて、
縦画面のタイトルコールの「光の線が走って絵が開く」動きと合っていなかった。ロード完了には音が無かった。

- chapter_call.wav  … 章タイトルコール（約3.9秒）。縦画面の演出と同じ時刻で組む:
    0.00〜0.50秒  光の線が走る  … 上がっていく風（帯域を上げる雑音）と、低い音のせり上がり
    0.50秒        絵が開く      … 低い「ドン」（携帯のスピーカーでも聞こえるよう倍音を足す）＋金属の打撃「ガァン」＋高い「パシッ」
    0.50〜3.9秒   余韻          … 静かな和音（D の sus2）がふくらんで消える
    1.05秒〜      章の名前が出る … 鈴の4音がきらめいて上がる
  全体に残響（作った減衰する雑音を畳み込む）をかける。
- loading_ready.wav … ロード完了（約1.4秒）。小さな鈴の粒が上がり、柔らかい2音の和音「シャラン」で止まる。
  ロード画面は何度も見る所なので、短く・控えめにする。

すべて numpy で合成（外部の音源なし）。乱数の種は固定（何度作っても同じ音）。
形式は既存の録音SEと同じ（モノラル 44.1kHz 16bit）。

使い方: python3 asset_sources/music/chapter-call-sfx/build.py
出力: assets/audio/se/cue/<名前>.wav と、このフォルダの台帳 game_files.json（SHA-256）。
"""
import hashlib
import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 44100
ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "assets/audio/se/cue"


def seconds(n):
    return np.arange(int(round(n * SR))) / SR


def one_pole_lp(x, fc):
    """一次のローパス（fc は数値か配列）。"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    a = np.exp(-2 * math.pi * np.minimum(fc, SR / 2.2) / SR)
    y = np.empty_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev = (1 - a[i]) * x[i] + a[i] * prev
        y[i] = prev
    return y


def svf(x, fc, q, mode="band"):
    """周波数を時間で動かせる状態変数フィルター（fc は配列）。"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    y = np.empty_like(x)
    low = band = 0.0
    damp = 1 / q
    for i in range(len(x)):
        f = 2 * math.sin(math.pi * min(fc[i], SR / 6) / SR)
        high = x[i] - low - damp * band
        band += f * high
        low += f * band
        y[i] = band if mode == "band" else (low if mode == "low" else high)
    return y


def env_exp(n_seconds, tau, attack=0.003):
    t = seconds(n_seconds)
    e = np.exp(-t / tau)
    a = np.minimum(1, t / max(attack, 1e-4))
    return e * a


def sine_sweep(n_seconds, f0, f1, curve="exp"):
    t = seconds(n_seconds)
    if curve == "exp":
        f = f0 * (f1 / f0) ** (t / n_seconds)
    else:
        f = f0 + (f1 - f0) * (t / n_seconds)
    return np.sin(2 * math.pi * np.cumsum(f) / SR)


def bell(freq, n_seconds, tau, rng, bright=1.0):
    """鈴（基音と、鐘らしい少しずれた倍音）。"""
    t = seconds(n_seconds)
    out = np.zeros_like(t)
    for ratio, amp, decay in [(1, 1.0, 1.0), (2.0, .32 * bright, .55), (2.76, .22 * bright, .42), (5.4, .09 * bright, .22), (8.93, .04 * bright, .12)]:
        phase = rng.uniform(0, 2 * math.pi)
        out += amp * np.sin(2 * math.pi * freq * ratio * t + phase) * np.exp(-t / (tau * decay))
    return out * np.minimum(1, t / .002)


def place(out, x, at):
    i = int(round(at * SR))
    end = min(len(out), i + len(x))
    out[i:end] += x[: end - i]


def saturate(x, drive):
    return np.tanh(x * drive) / np.tanh(drive)


def reverb(x, rt60, rng, mix, pre_delay=0.018, damp_hz=5200, width=1.0):
    """減衰する雑音を残響の型にして畳み込む（高い音ほど早く消えるよう、型を少しこもらせる）。"""
    n = int(rt60 * SR * 1.1)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-6.91 * t / rt60)
    ir = one_pole_lp(ir, damp_hz)
    ir *= np.minimum(1, t / 0.012)  # 立ち上がりを丸める
    ir = np.concatenate([np.zeros(int(pre_delay * SR)), ir])
    ir /= np.sqrt(np.sum(ir ** 2)) or 1
    size = 1 << int(math.ceil(math.log2(len(x) + len(ir))))
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return x * (1 - mix * .35) + wet * mix * width


def fade_tail(x, release):
    x = x.copy()
    r = int(release * SR)
    x[-r:] *= np.cos(np.linspace(0, math.pi / 2, r)) ** 2
    x[:32] *= np.linspace(0, 1, 32)
    return x


def normalize(x, peak_dbfs):
    return x / (np.max(np.abs(x)) or 1) * 10 ** (peak_dbfs / 20)


def chapter_call():
    rng = np.random.default_rng(20261201)
    total = 3.9
    out = np.zeros(int(total * SR))
    hit = 0.50

    # ── 光の線が走る（0〜0.5秒）: 上がっていく風。帯域を 260→5200Hz へ上げ、だんだん大きく。終わりは打撃の直前で切る
    n = hit
    t = seconds(n)
    swell = (t / n) ** 2.2
    air = svf(rng.standard_normal(len(t)), 260 * (5200 / 260) ** (t / n), 1.6) * swell
    air += svf(rng.standard_normal(len(t)), 900 * (9000 / 900) ** (t / n), 3.0) * swell * .35
    # 低い音のせり上がり（半音ずつではなく滑らかに。5度上がる）
    rise = sine_sweep(n, 98, 147) * swell * .5 + sine_sweep(n, 196, 294) * swell * .22
    lead = (air * .9 + rise) * np.minimum(1, (n - t) / .012)  # 打撃の前で 12ms で消す
    place(out, lead * .55, 0.0)

    # ── 絵が開く（0.5秒）: 低い「ドン」＋胴の鳴り＋金属の打撃＋高い「パシッ」
    boom_len = 2.2
    tb = seconds(boom_len)
    sub = np.sin(2 * math.pi * np.cumsum(34 + 44 * np.exp(-tb / .16)) / SR) * env_exp(boom_len, .62, .002)
    # 携帯のスピーカーは 150Hz より下がほとんど出ないので、胴の鳴り（165→92Hz）を飽和させて倍音で「ドン」を聞かせる
    body = np.sin(2 * math.pi * np.cumsum(92 + 73 * np.exp(-tb / .07)) / SR) * env_exp(boom_len, .2, .002)
    body = saturate(body * 1.0, 2.6)
    thump = one_pole_lp(rng.standard_normal(len(tb)), 900) * env_exp(boom_len, .05, .001) * 2.4
    metal = np.zeros(len(tb))
    # 鳴りは余韻の和音（D）と濁らない高さに置く（少しずつずらして金属らしいうなりを出す）
    for f, amp, tau in [(146.8, .55, .9), (220.5, .42, .75), (293.66 * 1.003, .3, .6), (441.5, .24, .5),
                        (659.3 * 1.004, .16, .38), (880.0, .1, .3), (1318.5 * 1.004, .07, .22), (1975.0, .05, .14)]:
        metal += amp * np.sin(2 * math.pi * f * tb + rng.uniform(0, 6.28)) * env_exp(boom_len, tau, .001)
    crack = svf(rng.standard_normal(len(tb)), 4200, .7, "high") * env_exp(boom_len, .028, .0005)
    impact = sub * 1.0 + body * .55 + thump * .45 + metal * .38 + crack * .5
    place(out, impact, hit)

    # ── 余韻の和音（D sus2: D3 A3 D4 E4 A4）。打撃から 0.25秒でふくらみ、ゆっくり消える
    pad_len = total - hit
    tp = seconds(pad_len)
    pad = np.zeros(len(tp))
    for f in [146.83, 220.0, 293.66, 329.63, 440.0]:
        for detune in (-.0035, .0035):
            ff = f * (1 + detune)
            # のこぎり波の倍音を少しだけ（柔らかい弦のような音）
            wave_ = sum(np.sin(2 * math.pi * ff * k * tp + rng.uniform(0, 6.28)) / k ** 1.6 for k in range(1, 6))
            pad += wave_
    pad_env = np.minimum(1, tp / .28) * np.exp(-tp / 1.5)
    pad = one_pole_lp(pad, 1800 + 2200 * np.exp(-tp / .6)) * pad_env
    place(out, pad * .055, hit + .02)

    # ── 章の名前が出る（1.05秒〜）: 鈴の4音が上がる（A5 D6 E6 A6）
    for i, f in enumerate([880.0, 1174.66, 1318.51, 1760.0]):
        place(out, bell(f, 2.4, .55, rng, bright=.8) * (.2 - i * .02), 1.05 + i * .085)
    # きらめきの粒（高い鈴を細かく）
    for i in range(9):
        f = 2637.0 * 2 ** (rng.choice([0, 2, 4, 7, 9, 12]) / 12)
        place(out, bell(f, .6, .16, rng, bright=.4) * .045, 1.12 + i * .055 + rng.uniform(0, .02))

    out = reverb(out, 2.4, rng, mix=.42)
    out = fade_tail(out, .35)
    return normalize(out, -1.0)


def loading_ready():
    rng = np.random.default_rng(20261202)
    total = 1.4
    out = np.zeros(int(total * SR))
    # 小さな鈴の粒が上がる（ペンタトニック）。すぐ後に、柔らかい2音の和音で止まる
    for i, semis in enumerate([0, 2, 4, 7, 9]):
        f = 1318.51 * 2 ** (semis / 12)
        place(out, bell(f, .5, .12, rng, bright=.35) * (.06 + i * .01), i * .032)
    # 「シャラン」の芯: G5 と D6（5度）。先に低い方、少し遅れて高い方
    place(out, bell(783.99, 1.3, .48, rng, bright=.6) * .3, .17)
    place(out, bell(1174.66, 1.2, .42, rng, bright=.6) * .24, .2)
    # ふわっとした空気（ごく小さく）
    t = seconds(.5)
    air = svf(rng.standard_normal(len(t)), 3800 + 2000 * t, 1.2) * np.sin(math.pi * np.minimum(1, t / .5)) * .05
    place(out, air, .0)
    out = reverb(out, 1.3, rng, mix=.3, damp_hz=6500)
    out = fade_tail(out, .25)
    return normalize(out, -3.0)


def write(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.wav"
    data = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    return path


def main():
    ledger = []
    for name, build in [("chapter_call", chapter_call), ("loading_ready", loading_ready)]:
        x = build()
        path = write(name, x)
        ledger.append({
            "file": str(path.relative_to(ROOT)),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "source": "自作（numpy で合成）",
        })
        print(f"{path.relative_to(ROOT)}  {len(x) / SR:.2f}s")
    (Path(__file__).resolve().parent / "game_files.json").write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
