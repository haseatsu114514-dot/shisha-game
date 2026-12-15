# 縦画面の章タイトル

[本編の画面](titles.jpg) ／ [第1〜5章の動画](chapters.mp4) ／ [第2〜5章の原画比較](variants.jpg) ／ [第3・4章の6案を縦画面で比較](ch34-screen.jpg)

第1章は「扉の向こう」の [B 案](../ch1-opening/webp/B.webp) をそのまま使う。第2〜5章も同じ漫画の続きに見えるよう、人物の輪郭に強弱をつけ、陰を墨と網点で描いた。各章の詩と横長のコマは変更していない。

画面写真と動画は縦画面 390×844 で収録。動画は本編の表示を章順に並べ、共通の効果音 `assets/audio/se/cue/chapter_call.wav` を各章の開始に合わせた。

| 章 | 本編 | 別案 |
| --- | --- | --- |
| 才能の壁 | [王冠を背に振り返るあげは](ch2.png)。詩では片目が陰に隠れ、章絵になると両目が見える。 | [前髪の陰と笑み](alternatives/ch2.png) |
| 嘘つきたちの夜 | [3A　あはっ、動いた！](ch3.png) | [3B　半分のレモンケーキ](alternatives/ch3-B.png) ／ [3C　「だけ」って顔じゃないよ](alternatives/ch3-C.png) |
| 継承の煙 | [4A　王者の空席](ch4.png) | [4B　ふたりの日本代表](alternatives/ch4-B.png) ／ [4C　ここが、全部埋まる](alternatives/ch4-C.png) |
| 機械仕掛けの神 | [SHISHA-9000の前に立つはじめ](ch5.png)。第1章の扉の前と同じ後ろ姿で締めくくる。 | [機械と歯車の光輪](alternatives/ch5.png) |

原画は OpenAI ImageGen で制作。[参照元と生成指示](prompts.json) の旧版画像はコミットを指定している。別案はゲームから読み込まない。

## 第3・4章の場面

| 案 | 絵にした瞬間 | 台本の会話ID |
| --- | --- | --- |
| 3A | はじめが手を伸ばすと、綾取の震えが止まる。目を見開いて笑う顔に汗が一滴残る。 | `ch3_national_adjustment` |
| 3B | ましろが茶缶にしまっていた黄色いケーキの絵。離れていた二人を、折り目で切れた画用紙の両側に置いた。 | `ch3_ayatori_mashiro_tea_tin` |
| 3C | 全国大会前夜、店を出た三人。軽口をたたく綾取の手に力が残っていることに、ましろが気づく。 | `ch3_tournament_eve` |
| 4A | 前夜祭で王煙楼が龍の煙を披露する。なるの白いシャツ越しに、翌日まで顔を見せない王者の席を照らす。 | `ch4_wang_reception` |
| 4B | ドバイで再会した二人が、空港の出口の熱気に同時に顔をしかめる。 | `ch4_opening` |
| 4C | 世界大会の舞台で照明が点く。舞台の端に並んだ二人が、明るい舞台から暗い客席の広さを見上げる。 | `ch4_story_venue` |

[はじめの帽子](../../../docs/asset_ai_guidance.md#はじめの帽子)のマークは本人の右側。3A・3C・4Bで白い2本線が見える。4A・4Cでは後ろの調整ベルトが見える。3Bにははじめは登場しない。

## 本編用の書き出し

このフォルダで次を実行する。正方形の絵は文字なしの 1024×1024 px。章名とロゴは縦画面側で表示する。

```sh
ui=../../../remake/img/ui/chapters
cp ../ch1-opening/webp/B.webp "$ui/ch1-title-square.webp"
for n in 2 3 4 5; do
  magick "ch$n.png" -resize 1024x1024 -quality 85 "$ui/ch$n-title-square.webp"
done
```
