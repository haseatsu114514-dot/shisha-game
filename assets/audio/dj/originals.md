# DJブースのオリジナル音源

SEAM用の9曲はいずれも4拍子、32小節のステレオ音源。先頭に50 ms、末尾に100 msの余白を付け、44.1 kHz、192 kbpsのMP3に収録した。音量は約−14 LUFS。ゲームでは最初の余白を除いた位置から128拍をループする。

| 曲名 | ジャンル | BPM | キー | 試聴開始拍 | 開始サンプル |
| --- | --- | ---: | --- | ---: | ---: |
| Glass Canal | House | 117.27 | A minor（8A） | 88 | 1987777 |
| Iron Pulse | Techno | 130.54 | D minor（7A） | 104 | 2110249 |
| Roller Rink | Disco | 122.56 | F minor（4A） | 92 | 1988432 |
| Solar Tide | Trance | 131.76 | E♭ major（5B） | 96 | 1930074 |
| Side Street | Breaks | 123 | G minor（6A） | 12 | 260351 |
| After Hours | Synthwave | 116.19 | G minor（6A） | 80 | 1824049 |
| Coast Light | EDM | 125.58 | C minor（5A） | 64 | 1350700 |
| High Wire | EDM | 130.73 | A minor（8A） | 64 | 1297577 |
| Prism Rush | EDM | 128 | A minor | 64 | 1325205 |

試聴FLACは編集済みMP3から3.5秒間（154,350サンプル）を切り出したもの。EDMは17小節目、それ以外はゲームの `previewBeat` が選んだ2小節の頭から始まる。開始拍と開始サンプルは0始まりで、サンプル位置には先頭の余白を含む。

## Sunoで再制作した8曲

制作日は2026-12-15。オーナー契約のSuno Proで、ゲーム同梱・商用利用が可能な条件で生成した。オーナー指定のテイクを編集し、ゲーム用の本編MP3と試聴FLACをこのリポジトリに収録する。フル尺の素材は収録対象外。

| 曲名と生成元 | 採用テイク | 使用区間（元MP3の先頭からの秒数、再生順） |
| --- | ---: | --- |
| [Glass Canal](https://suno.com/song/d5487ef2-3e20-40c3-81c7-739d496f2e31) | 1 | 0.141–49.244、16.498–32.870 |
| [Iron Pulse](https://suno.com/song/e6b3c2f1-44c3-4e5d-b131-f4bdfcac3fee) | 1 | 0.060–44.175、36.814–51.551 |
| [Roller Rink](https://suno.com/song/3b590ab4-ea9b-4272-a140-34947e7ba698) | 1 | 0.150–55.005、39.341–47.171 |
| [Solar Tide](https://suno.com/song/85b16e8b-629f-4491-87e9-ab4e51d7d480) | 2 | 166.242–224.557 |
| [Side Street](https://suno.com/song/7361e67d-5e3c-4f41-801e-669cf8f14bc2) | 1 | 15.730–78.175 |
| [After Hours](https://suno.com/song/759997eb-30da-4942-95c3-fdd3b9588b86) | 1 | 0.177–33.254、24.990–58.017 |
| [Coast Light（クラブ版）](https://suno.com/song/8c50127c-30d5-47f1-af58-0dc8613da1f4) | 1 | 30.640–91.792 |
| [High Wire（クラブ版）](https://suno.com/song/cb2d09aa-3176-4475-8ca8-c1c315114f88) | 2 | 46.557–105.313 |

収録区間の拍からテンポを測り、わずかな揺れを補正した。32小節に満たない4曲は同じテイクのフレーズを小節単位で繰り返した。キーは使用区間の推定で、括弧内はCamelot表記。Solar Tideは転調後の区間を使い、After Hoursのドリアン調の響きはG minorとして扱う。Iron Pulseは打楽器が主体で、長短の判別に幅がある。

## 合成音源

Prism Rush はゲーム用にコードで作曲・編曲し、波形とノイズから楽器とドラムを合成した。外部の楽曲、サンプル、ボーカル素材は使用していない。`remake/previews/dj/edm.mjs` の `renderEdm` で122 BPM再生時にA4が440 Hzになるよう調律し、24 kHzのステレオ合成結果を−0.52 dB調整して44.1 kHzのMP3に変換した。
