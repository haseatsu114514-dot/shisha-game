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

背景は会場の絵と器の間で切り替える。Dは室内の陰影、Cは窓の斜光、Bは左右から高さをずらして立ち上がる青い波、Aは左右に巻く紫煙、Sは金の逆光、SSは金と紫の交差、SSSは虹色の光輪とオーロラ。光の形は `rank-smoke.js` で段が変わる時だけ描き、煙に既存の `ui/neo/band-smoke.webp` を使用。動きを抑える設定でも各段の形は残す。

## 本編のランクコール

通常の昇格コール（C〜SSS）は、#5738 で採用した①明るめと②クールの中間の声（`assets/audio/se/craft_rank/ice-blend/` の6音）。開始時のDは従来の `ice/D.mp3` を使う。`remake/craft-rank-preview.html` のボタンでも各段を試聴できる。別の声を試すには、例えば `/remake/?look=vertical&rankVoice=edge` で開く。指定はこのURLだけに有効で、セーブには残らない。

| rankVoice | プリセット | 音作り |
|---|---|---|
| blend（既定） | Alice と Emma | Kokoro-82M の2人の話者ベクトルを1対1で平均し、ICEの打音と氷の響きを合わせた。DはCosette。 |
| ice | Cosette | 若い女性声。語頭の強い発声に空気を切る音と短い打音を合わせ、S以上に氷の響きを加えた。 |
| edge | Jean | 低い声から三連の強い発声へ。短いステレオディレイ、歪ませた五度和音と打音を加えた。 |
| growl | Javert | 低い唸りと息のざらつきを加え、上位ではギター風の和音を強めた。 |
| original | Javert | 従来の男性声。短い室内の反射と発声に合わせた低音。指定が候補外の時もこの声を使う。 |

ICE・edge・growl・original は [Kyutai Pocket TTS の英語プリセット](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning) と [KevinAHM の ONNX 版](https://huggingface.co/KevinAHM/pocket-tts-onnx)（モデルは [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）でローカル合成。英語版 `english_2026-04` の int8、4ステップ。短い文章の末尾からコールだけを切り出した。参考録音の音声や声のクローンは使っていない。

[プリセットの対応表](https://github.com/kyutai-labs/pocket-tts/blob/046e5cbb9fe36424d36922533b6f93a05ea68aaf/pocket_tts/utils/utils.py#L20-L24) と [Kyutaiの音源台帳](https://huggingface.co/kyutai/tts-voices) によると、Cosette の出典は [Expresso](https://speechbot.github.io/expresso/)、Jean は [EARS](https://sp-uhh.github.io/ears_dataset/)（いずれも元の録音は [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)）、Javert は Voice Donations（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）。スタッフロールのライセンス名はモデルと元の録音についての情報。ゲームに同梱する合成・加工済みコール自体の利用条件と同一とは限らず、商用利用時は別途確認する。

### ICEのテイクと効果音

D・Aは「Now...」（temperature 0.84、seed 880）、Bは「Final rank...」（0.84、881）、Cは「And now...」（0.85、2399）、Sは「Ultra...」（0.93、3216）に続けたテイク。ICEのSSは「Bring it on!」（0.96、639）に続く「Smooth Smokin'!」、SSSは「Ready!」（0.96、638）に続く「Super Smooth Smokin'!」を使用。絵の中の英字名を最後まで読み、SSは速度、SSSは抑揚と速度を調整した。声を中央に置き、歯擦音と音量を整えて約229ミリ秒間隔で減衰する反響を左右に加えた。

最初の打音の位置はDから順に114、160、180、198、209、230、203ミリ秒。SSの639ミリ秒とSSSの954ミリ秒で「Smokin'」の強勢に合わせて打音と背景の光を重ね、SSSは絵も金から虹に切り替わる。効果音はノイズと金属の共鳴、低音を重ねた独自合成で、声と一緒に48 kHzステレオ、160 kbpsのMP3に収録。

### 女性の話者を切り替える試遊（#5738）

`/remake/craft-preview.html?look=vertical&step=full&mode=rehearsal&iceTrial=blend` で一台を作りながら「旧ICE・①明るめ・中間・②クール」を試せます。初期値は「中間」です。水入れ画面上部の「声 中間」を開き、話者またはC〜SSSを押すとその場で聴けます。末尾を `iceTrial=cast` にすると従来の「旧ICE・①明るめ・②クール・③力強め」に戻り、初期値は③です。

選んだ声はその後初めて到達するランクにも使われます。試聴では採点や到達ランクは変わらず、話者はセーブされません。初期Dと昇降専用の効果音は現行のままです。

| ボタン | 話者 | `assets/audio/se/craft_rank/` 内のフォルダー |
|---|---|---|
| 旧ICE | ICE（Cosette） | `ice/` |
| ①明るめ | Alice（`bf_alice`） | `ice-cast-1/` |
| 中間 | AliceとEmmaの話者ベクトルを1対1で平均 | `ice-blend/` |
| ②クール | Emma（`bf_emma`） | `ice-cast-2/` |
| ③力強め | Sarah（`af_sarah`） | `ice-cast-3/` |

3人とも [Kokoro-82M v1.0](https://github.com/hexgrad/kokoro) の英語プリセット。[ONNX版と話者データ](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1) でランク絵の英語名をローカル合成し、発声の長さと位置を打音に合わせ、③は上位ランクの抑揚も調整しました。声のクローンは使っていません。

本編に採用した「中間」は各コールの音素列の長さに対応する `bf_alice` と `bf_emma` の話者ベクトルを1対1で平均し、速度1.16で1人の発声として合成しました。打音・氷の響き・反響は①と②と同じ処理です。

ICEは声と効果音が同じファイルに入っているため、[UVR-MDX-NET-Inst_HQ_3](https://github.com/TRvlvr/model_repo/releases/tag/all_public_uvr_models) と帯域・時間の絞り込みで各ランクの打音や氷の響きを取り出しました。新しい声に約229ミリ秒間隔で左右に減衰する反響を付け直しています。声と重なる箇所では元の効果音と一部差があります。各MP3は48 kHzステレオ、192 kbps。長さとラウドネスは同じランクのICEに合わせています。

### ICEの力強さを切り替える試遊（#5738）

`/remake/craft-preview.html?look=vertical&step=full&mode=rehearsal&iceTrial=1` で本編と同じ一台を作れます。画面上部の「声 30%」を開き、旧ICE・30%・60%・100%から選びます。ランクを押すとその場で試聴でき、次の昇格も選んだ声で鳴ります。選択は一台限りで、セーブや通常のプレイには反映されません。

`assets/audio/se/craft_rank/ice-{30,60,100}/` は各C〜SSSの6音。上記ICEを基に、[試聴③の生成手順](https://github.com/haseatsu114514-dot/shisha-game/blob/26bc2de9088a40fb22e8e76dc1518fa3479cc053/asset_sources/music/rank-voice-5738/prepare.py)で作った `ice/` のWAVを使用。旧ICE（末尾0）に③（末尾3）との差分を各割合で足し、四捨五入して48 kHzステレオ、192 kbps MP3に変換しました。声と効果音は同じファイルに入っているため、有声区間の中央成分を中心に加工し、打音の瞬間と残響の末尾を避けています。Dと昇降専用の効果音は現行のままです。

### 旧コールと昇降の効果音

`original` は `assets/audio/se/craft_rank/` 直下の7音（48 kHz・ステレオ・128 kbps MP3）。temperature 0.93、D・B・S〜SSSは「That was...」に続けたテイク（seed 323）、Cは「Oh yeah...」（322）、Aは「Whoa!」（321）。

同じディレクトリの `surge.mp3`（大幅加点）、`leap.mp3`（大幅な昇格）、`fall.mp3`（降格）は帯域別のノイズ、金属の非整数倍の共鳴、低い打撃、ガラスの響きと短い反射を重ねた独自合成。

## 独立試遊版

`remake/astra.html` は開始時のDに上記の `original` を使う。C〜SSSの初回昇格には旧版のコール（[Kokoro-82M v1.0](https://github.com/hexgrad/kokoro) にリング変調とボコーダーを適用）を加工した `assets/audio/se/astra_rank/` を使う。語尾に合わせた打音の位置は `remake/js/astra/promotion.js` の `ACCENT` にミリ秒で記載。
