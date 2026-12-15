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

見せ方（オーナー「結構あれ文字細かいから上手く見せ方考えて」）: 制作中の上の帯では大きな文字だけが読める大きさの小さな絵、ランクが上がった瞬間だけ大きく出して補助名まで読ませる。

## 本編のランクコール

`assets/audio/se/craft_rank/` に上表の英語名を7音収録（48 kHz・ステレオ・128 kbps MP3）。Dは低く、Cは短く、BとAは強勢を立て、Sからは語数が増すごとに声を張る。各ランクは `remake/craft-rank-preview.html` のボタンで試聴できる。

[Kyutai Pocket TTS の英語プリセット Javert](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning) と [KevinAHM の ONNX 版](https://huggingface.co/KevinAHM/pocket-tts-onnx)（モデルは [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）でローカル合成。英語版 `english_2026-04` の int8、temperature 0.93、4ステップ。短い文章の末尾からコールだけを切り出した。D・B・S〜SSSは「That was...」に続けたテイク（seed 323）、Cは「Oh yeah...」（322）、Aは「Whoa!」（321）。

声は中央に置き、歯擦音と音量を整えて短い室内の反射を加えた。昇格の約300ミリ秒後に低音とガラスの響きを重ね、S以上は発声に合わせて高い音を足した。効果音は独自合成。ゲームでは完成したMP3だけを使う。

### 試聴用の3声と昇降の効果音

本編の作業台では、例として `/remake/?look=vertical&rankVoice=ice` で女性声を試せる。指定はこのURLだけに有効。省略時と候補外では上の本編コールを使う。3案とも上と同じPocket TTS英語版とONNX版で合成し、声のクローンや他作品の録音は使っていない。各フォルダのD〜SSSは48 kHzステレオ。

| rankVoice | プリセット | 音作り |
|---|---|---|
| ice | Eponine | D・Cは短く、上位ほど強く伸ばす。高域の短いスイープ、ガラス質の打音、左右に薄い声を重ねた。 |
| edge | Jean | 低い声から三連の強い発声へ。短いステレオディレイ、歪ませた五度和音と打音を加えた。 |
| growl | Javert | 低い唸りと息のざらつきを加え、上位ではギター風の和音を強めた。 |

同じディレクトリの `surge.mp3`（大幅加点）、`leap.mp3`（大幅な昇格）、`fall.mp3`（降格）は帯域別のノイズ、金属の非整数倍の共鳴、低い打撃、ガラスの響きと短い反射を重ねた独自合成。

## 独立試遊版

`remake/astra.html` は開始時のDだけ本編と共通。C〜SSSの初回昇格には旧版のコール（[Kokoro-82M v1.0](https://github.com/hexgrad/kokoro) にリング変調とボコーダーを適用）を加工した `assets/audio/se/astra_rank/` を使う。語尾に合わせた打音の位置は `remake/js/astra/promotion.js` の `ACCENT` にミリ秒で記載。
