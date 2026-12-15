# 制作ランクの絵（D〜SSS）

オーナーが以前に選んだ7枚（#2473「⑩路線・密着①」）。2026-11-10 にオーナーが原画を渡した（`shisha-rank-D-to-SSS-originals.zip`）。CSL10。

- 原画（無加工）: `raw/rank-*.png`（1536×1024・RGBA）
- 採用: `assets/ui/craft-rank/rank-*.png`（alpha≥8 の外接範囲＋余白12pxで切り出し、完全透明画素のRGBを黒に）
- 配信: `remake/img/ui/craft-rank/rank-*.webp`（幅512）

| ランク | 補助名（絵の中の文字） | 原画 bytes | SHA-256 | 切り出し範囲（x0,y0,x1,y1） |
|---|---|---:|---|---|
| D | Dull | 1374210 | `b40e0d1481225152053595d06d003998cf7c715aa4e57e6eb13f95a5b615a99f` | 414,137,1140,896 |
| C | Chill | 1082883 | `3169ccf4430c9249a7981b8cfe8a78fece0eedf56ed70249035a92183e53bb04` | 488,197,1028,859 |
| B | Balanced | 1425802 | `e6d910ef986af92f2adb1cb9fb208978673c2ed01555394113b711ffa0456afa` | 412,168,1118,849 |
| A | Aromatic | 1629817 | `bded3c750a5c0ba9b942bf07badf5624f5f4c37146f5674eefb31a81cdc0eb0a` | 337,93,1219,926 |
| S | Smokin' | 1813058 | `ecc289aea2c4a8a441289855af61efb2250156eaa0675f172443b7ec0dd0def4` | 327,71,1215,947 |
| SS | Smooth Smokin' | 1762888 | `6ddba3e87616434ea948efffe5ff1fd5aaf6567fc6e3dc68fb791089ad0759b3` | 324,83,1239,940 |
| SSS | Super Smooth Smokin' | 2097385 | `3aa838177313c56c3dd0a8d663691728bc60b51aa2e8eeec16fdf235a3607dc6` | 199,47,1352,973 |

縦画面では、昇格の前後を通して右上に表示する。文字を下から染め終えてから、Sまでは次の絵を段ごとに違う方向から開く。SSとSSSは中央を揃え、英字と大文字をまとめて表示する。SSは中心から左右へ光を走らせ、SSSは金から虹色に変わる。大幅加点と飛び級では枠内に光を走らせ、降格では直前の文字を割って落とす。

## 本編のランクコール

通常は `assets/audio/se/craft_rank/ice/` の英語コール7音を使う。`remake/craft-rank-preview.html` のボタンでも各段を試聴できる。別の声を試すには、例えば `/remake/?look=vertical&rankVoice=edge` で開く。指定はこのURLだけに有効で、セーブには残らない。

| rankVoice | プリセット | 音作り |
|---|---|---|
| ice（既定） | Cosette | 若い女性声。語頭の強い発声に空気を切る音と短い打音を合わせ、S以上に氷の響きを加えた。 |
| edge | Jean | 低い声から三連の強い発声へ。短いステレオディレイ、歪ませた五度和音と打音を加えた。 |
| growl | Javert | 低い唸りと息のざらつきを加え、上位ではギター風の和音を強めた。 |
| original | Javert | 従来の男性声。短い室内の反射と発声に合わせた低音。指定が候補外の時もこの声を使う。 |

[Kyutai Pocket TTS の英語プリセット](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning) と [KevinAHM の ONNX 版](https://huggingface.co/KevinAHM/pocket-tts-onnx)（モデルは [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）でローカル合成。英語版 `english_2026-04` の int8、4ステップ。短い文章の末尾からコールだけを切り出した。参考録音の音声や声のクローンは使っていない。

### ICEのテイクと効果音

D・Aは「Now...」（temperature 0.84、seed 880）、Bは「Final rank...」（0.84、881）、Cは「And now...」（0.85、2399）、Sは「Ultra...」（0.93、3216）、SSとSSSは「Now...」（0.91、順に475と490）に続けたテイク。声は中央に置き、歯擦音と音量を整えて約229ミリ秒間隔で左右へ減衰する反響を加えた。SSはひと息で言い切り、SSSは最後の「Smokin'」を強調。両方とも前半の反響を抑えた。

最初の打音の位置はDから順に114、160、180、198、209、180、178ミリ秒。SSSは虹色へ変わる途中の890ミリ秒にも低い打音を合わせた。効果音はノイズと金属の共鳴、低音を重ねた独自合成で、声と一緒に48 kHzステレオ、160 kbpsのMP3に収録。

### 旧コールと昇降の効果音

`original` は `assets/audio/se/craft_rank/` 直下の7音（48 kHz・ステレオ・128 kbps MP3）。temperature 0.93、D・B・S〜SSSは「That was...」に続けたテイク（seed 323）、Cは「Oh yeah...」（322）、Aは「Whoa!」（321）。

同じディレクトリの `surge.mp3`（大幅加点）、`leap.mp3`（大幅な昇格）、`fall.mp3`（降格）は帯域別のノイズ、金属の非整数倍の共鳴、低い打撃、ガラスの響きと短い反射を重ねた独自合成。

## 独立試遊版

`remake/astra.html` は開始時のDに上記の `original` を使う。C〜SSSの初回昇格には旧版のコール（[Kokoro-82M v1.0](https://github.com/hexgrad/kokoro) にリング変調とボコーダーを適用）を加工した `assets/audio/se/astra_rank/` を使う。語尾に合わせた打音の位置は `remake/js/astra/promotion.js` の `ACCENT` にミリ秒で記載。
