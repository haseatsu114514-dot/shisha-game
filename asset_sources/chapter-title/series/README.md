# 縦画面の章タイトル

[本編の画面](titles.jpg) ／ [第1〜5章の動画](chapters.mp4) ／ [第2〜5章の原画比較](variants.jpg) ／ [第3・4章のD・E案を縦画面で比較](ch34-screen.jpg)

第1章の「扉の向こう」を基準に、人物の輪郭に強弱をつけ、陰を墨と網点で描いた。章の詩と横長のコマは変更していない。

| 章 | 本編 | 比較用 |
| --- | --- | --- |
| 煙がつなぐ街 | [B　扉の向こう・八重歯版](ch1.png) | [選定時のB案](../ch1-opening/originals/B.png) |
| 才能の壁 | [王冠を背に振り返るあげは](ch2.png) | [前髪の陰と笑み](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch2.png) |
| 嘘つきたちの夜 | [D　ふたりの内緒](ch3.png) | [E　クレヨンのケーキ](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch3-E.png) |
| 継承の煙 | [D　肩に残る手](ch4.png) | [E　夕陽の向こう](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch4-E.png) |
| 機械仕掛けの神 | [SHISHA-9000の前に立つはじめ](ch5.png) | [機械と歯車の光輪](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch5.png) |

## 絵にした瞬間

- 第1章は、はじめの肩越しに3人の対戦相手が見える。手前でウインクするみんとの口元に、立ち絵に合わせて小さな八重歯を描いた。選定時のB案から変更した範囲は、1254×1254の原画で口元の72×54ピクセル以内。
- 第2章は詩のコマで片目が陰に隠れ、章絵になるとあげはの両目が見える。
- 第3章はましろが口元に指を立て、綾取は屈託なく笑う。夜の街に東京タワーの赤が浮かび、ましろの前髪には斜めに影が落ちる。綾取が勝負で見せる表情は本番まで伏せる。E案はましろが缶に残したクレヨンの絵（`ch3_ayatori_mashiro_tea_tin`）で幼なじみの二人を結んだ。
- 第4章はスミさんの前で準備した日々（`ch4_strategy`）と、前夜祭でまだ顔を見せない王者（`ch4_wang_reception`）を重ねた。はじめの肩に手を置くスミさんは記憶の中の姿。前腕から手首をまっすぐにつなぎ、指を肩の丸みに沿わせた。E案は師弟の横顔を背中合わせに置き、夕陽を背にした王者の影を描いた。
- 第5章は、はじめの背中を通して対戦相手を見上げる第1章の構図に戻る。

[はじめの帽子](../../../docs/asset_ai_guidance.md#はじめの帽子)のマークは本人の右側。第3章D案と第4章E案で白い2本線が見える。後ろ向きの構図では調整ベルトが見える。

## 本編用の書き出し

原画は OpenAI ImageGen で制作。[参照元と生成指示](prompts.json)に使用した立ち絵と原画を記録した。別案はゲームから読み込まない。画像は文字なしの正方形で、章名とロゴは縦画面側で表示する。このフォルダから次のコマンドで本編用の画像を書き出せる。

```sh
ui=../../../remake/img/ui/chapters
for n in 1 2 3 4 5; do
  magick "ch$n.png" -resize 1024x1024 -quality 85 "$ui/ch$n-title-square.webp"
done
```

画面写真と動画は縦画面 390×844 で収録。動画は本編の表示を章順に並べ、共通の効果音 `assets/audio/se/cue/chapter_call.wav` を各章の開始に合わせた。

## 王者の影を第5章で見せる別案

[第5章に置いた動画](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch5-silhouette/chapters.mp4)では、第4章に前夜祭の「王者の空席」、第5章に「肩に残る手」を使った。章名と物語は本編と同じ。[差し替え用の2枚](https://github.com/haseatsu114514-dot/shisha-game/tree/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/series/alternatives/ch5-silhouette)は本編から読み込まない。第4章の「王者の空席」の原画と指示はコミット `75a707973` の `ch4.png` と `prompts.json` にある。
