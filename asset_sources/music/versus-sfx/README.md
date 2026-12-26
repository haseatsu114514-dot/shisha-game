# 大会名とVSの効果音

`python3 asset_sources/music/versus-sfx/build.py` で `assets/audio/se/versus/` の下記5音を再生成する。NumPy、SciPy、FFmpeg（libmp3lame）が必要。44.1 kHz、ステレオ、192 kbps。大会ごとの曲とは音量を別に調整できる。

| ファイル | 長さ | 使いどころと音の重ね方 |
|---|---:|---|
| charge.mp3 | 0.40秒 | 大会名の出る直前に、風切り音と逆再生した金属音がせり上がる |
| crest.mp3 | 1.55秒 | 専用曲のレとラに合わせた鐘と低音。鐘の直接音は0.47秒で切り、後半は左右からの歓声を残す |
| rush.mp3 | 0.25秒 | 選手の入場ごとに二種類の風切り音。重なっても濁らないよう低音は短く切る |
| impact.mp3 | 1.45秒 | VSの衝撃。低音は打撃の直後にラ（55 Hz）に落ち着き、左右の破砕音に雷鳴が続く |
| arc.mp3 | 0.26秒 | 再生速度を変えても旋律とぶつからないよう、低いうなりを削った二連の破裂音 |

## 使用素材

既存のゲーム用ファイルを加工した。録音素材はいずれも [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。各配布元とライセンスの記録は次の台帳にある。

- [ミニゲームの録音](../minigame-se/sources.json) — Jofae「Swing Woosh」、qubodup「Short Crowd Cheer」、craigsmith「R15-11-Axe Thuds」、Kenney「Impact Sounds」の金属部分。
- [ラクダレースの録音](../minigame-sfx-swap/sources.json) — Joseph Sardin「Whoosh #8」「Complete whip #1」。
- [本編の録音](../main-se-20261111/sources.json) — Till Behrend「Glass Break」。
- [自作の雷鳴と放電音](../desert-ride-boost-sfx/README.md) — thunder_full.wav、zap_1.wav。

低音、鐘の倍音、放電の追加成分、風と左右の残響は `build.py` で合成している。

## 水煙VSの対戦相手選択（#6142）

- 選択画面の専用曲 `assets/audio/bgm/bgm_vs_select.mp3` は MintoDog の [Cool Highway](https://opengameart.org/content/cool-highway)（[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)）。通常版140 BPM・52小節。配布OGGを48 kHzに変換し、頭0.5 msと末尾2 msのフェードを施し、音量を0.34倍にして160 kbpsで書き出した。全体をループする。
- `pick.mp3` は店主を移動する選択C「水滴」（361 ms）。`lock.mp3` は決定Aと、その220 ms後の入場A微調整版を重ねた700 msの音。いずれも48 kHzモノラル。通常のボタンや審査員切替の音とは別。
- SEは今回制作した合成音とSoundの新規生成素材を使用。選定済み音源から `python3 asset_sources/music/versus-sfx/selector.py` で書き出せる。参考ゲームの音声は含まない。
