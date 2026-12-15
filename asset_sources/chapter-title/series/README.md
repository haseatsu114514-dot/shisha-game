# 縦画面の章タイトル

[本編の画面](titles.jpg) ／ [第1〜5章の動画](chapters.mp4) ／ [第2〜5章の採用版と別案](variants.jpg)

第1章は「扉の向こう」の [B 案](../ch1-opening/webp/B.webp) をそのまま使う。第2〜5章も同じ漫画の続きに見えるよう、人物の輪郭に強弱をつけ、陰を墨と網点で描いた。各章の詩と横長のコマは変更していない。

画面写真と動画は縦画面 390×844 で収録。動画は本編の表示を章順に並べ、共通の効果音 `assets/audio/se/cue/chapter_call.wav` を各章の開始に合わせた。

| 章 | 本編 | 別案 |
| --- | --- | --- |
| 才能の壁 | [王冠を背に振り返るあげは](ch2.png)。詩では片目が陰に隠れ、章絵になると両目が見える。 | [前髪の陰と笑み](alternatives/ch2.png) |
| 嘘つきたちの夜 | [空席と雨の窓](ch3.png)。ましろ、窓に映る綾取、通りを行くはじめの視線を外した。 | [綾取を大きく描いた三人の肖像](alternatives/ch3.png) |
| 継承の煙 | [同じ方向を見るスミさんとはじめ](ch4.png)。二人の横顔を白い煙でつないだ。 | [夕日の競技場へ](alternatives/ch4.png) |
| 機械仕掛けの神 | [SHISHA-9000の前に立つはじめ](ch5.png)。第1章の扉の前と同じ後ろ姿で締めくくる。 | [機械と歯車の光輪](alternatives/ch5.png) |

原画は OpenAI ImageGen で制作。[参照元と生成指示](prompts.json) の旧版画像はコミットを指定している。別案はゲームから読み込まない。

## 本編用の書き出し

このフォルダで次を実行する。正方形の絵は文字なしの 1024×1024 px。章名とロゴは縦画面側で表示する。

```sh
ui=../../../remake/img/ui/chapters
cp ../ch1-opening/webp/B.webp "$ui/ch1-title-square.webp"
for n in 2 3 4 5; do
  magick "ch$n.png" -resize 1024x1024 -quality 85 "$ui/ch$n-title-square.webp"
done
```
