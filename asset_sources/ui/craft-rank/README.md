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

## スキャン音とランクコール

`assets/audio/se/craft_rank/` にD〜SSSの採用MP3を収録。制作を始めたときのDと昇格時に、絵と同じ補助名を機械声で告げる。D〜Aは声を先に出し、読み終わりに低音と短い和音を重ねる。Sからは走査音と確定音の音数が増える。

読みの素材はDにFlite、C〜SSSに[Kokoro-82M v1.0](https://github.com/hexgrad/kokoro)を使った。リング変調とボコーダーで加工し、効果音はシンセで制作した。各ランクは表示プレビューのボタンで試聴できる。

`remake/astra.html` では C〜SSS の初回昇格に `assets/audio/se/astra_rank/` を使う。上記の採用済み MP3 からコール部分を切り出し、音量と声の輪郭を調整し、短い反射音、低音、音階を上がるガラス風の合成音を重ねた。語尾に合わせた打音の位置は `remake/js/astra/promotion.js` の `ACCENT` にミリ秒で記載。開始時の D と本編の音源は従来どおり。

## 縦画面の染め上げ（第13案）

縦画面の制作ランクには、上記の7枚を元にした第13案を使う。Dは錫銀、Cは青灰。Bは片側に青い煙が走り、Aはアメシスト色の煙が左右に開く。Sで金、SSで紫煙に金の筋が入り、SSSで虹色の反射が加わる。

配信素材は `remake/img/ui/craft-rank/dye/`。染まる前後の絵は同じ寸法で、進捗は大文字の下端から上端までの高さに対応する。ランク名と煙は染まり量によらず表示する。配色・輪郭と動きの制作元は[第13案の操作見本](https://github.com/haseatsu114514-dot/shisha-game/blob/12179c6cce670a76a64e0a6a5da66ca2f7605759/docs/issue-media/rank-5399/v13/rank.html)。
