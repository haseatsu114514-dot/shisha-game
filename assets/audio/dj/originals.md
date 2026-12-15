# DJブースのオリジナル音源

この9曲はゲーム用にコードで作曲・編曲し、シンセサイザーの波形とノイズから楽器とドラムの音を合成した。外部の楽曲、サンプル、ボーカル素材は使用していない。

| 曲名 | ジャンル | BPM | キー | 試聴開始拍 | 開始サンプル |
| --- | --- | ---: | --- | ---: | ---: |
| Glass Canal | House | 118 | A minor | 92 | 2065188 |
| Iron Pulse | Techno | 126 | D minor | 92 | 1934205 |
| Roller Rink | Disco | 120 | F major | 96 | 2119005 |
| Solar Tide | Trance | 126 | A minor | 88 | 1850205 |
| Side Street | Breaks | 124 | D minor | 80 | 1709302 |
| After Hours | Synthwave | 116 | C major | 52 | 1188343 |
| Coast Light | EDM | 124 | C major | 64 | 1367882 |
| High Wire | EDM | 126 | A minor | 64 | 1346205 |
| Prism Rush | EDM | 128 | A minor | 64 | 1325205 |

各曲は32小節のステレオ音源。先頭に50 ms、末尾に100 msの余白を付け、44.1 kHz、192 kbpsのMP3に収録した。音量は約−14 LUFS。既存の収録曲と同じく、122 BPMで再生したときにA4が440 Hzになるよう、各曲の合成時に基準周波数を調整している。

EDMの3曲は `remake/previews/dj/edm.mjs` の `renderEdm` による24 kHzのステレオ合成結果を、上から順に −0.72、−1.92、−0.52 dB 調整し、44.1 kHz に変換してMP3にした。演奏時の合成待ちをなくすため、他の曲と同じ方法で読み込む。

試聴はEDMが17小節目、それ以外がゲームの `previewBeat` が選んだ2小節の頭から3.5秒間をFLACに変換したもの。開始拍と開始サンプルは0始まりで、サンプル位置には先頭の余白を含む。
