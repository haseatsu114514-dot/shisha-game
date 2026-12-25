# 第1章「煙がつなぐ街」 タイトルコール候補

[選定時の旧版と5案の比較](preview/art.jpg) ／ [縦画面で比較](preview/titles.jpg) ／ [本編の演出で再生](preview/opening.mp4)

最初の大会へ向かうはじめと、なる・アダム・みんとの4人を描いた。ここにある5案は選定時のもの。本編は **B「扉の向こう」** のみんとの口元を描き直し、[小さな八重歯を見せた版](../series/ch1.png)を使う。[全章の画面と書き出し手順](../series/README.md)も参照。

| 案 | 見どころ | 動画の開始 |
| --- | --- | ---: |
| [A　思わず笑う](webp/A.webp) | はじめは帽子のつばの下で、なるの挑発につい笑い返す。 | 0.0 秒 |
| [B　扉の向こう](webp/B.webp) | はじめの肩越しに3人がこちらを見る。みんとだけが一歩近い。 | 4.8 秒 |
| [C　受けて立つ](webp/C.webp) | 上の3コマで対戦相手の表情を見せ、下の赤いコマではじめが帽子のつばを上げる。 | 9.6 秒 |
| [D　一斉に、走れ](webp/D.webp) | 大会の課題のレモンを太陽に見立てて、4人で駆け出す。 | 14.4 秒 |
| [E　煙がつなぐ街](webp/E.webp) | 青地を横切る白い煙が、街並みとはじめ、3人の好敵手をつなぐ。 | 19.2 秒 |

## 素材と表示

現行の立ち絵4点を参照して OpenAI ImageGen で制作。生成指示と参照元は [prompts.json](prompts.json)、採用したB案の原画は [originals/B.png](originals/B.png) に、[選定時の全5案](https://github.com/haseatsu114514-dot/shisha-game/tree/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/chapter-title/ch1-opening/originals)は整理前の版にある。各原画を ImageMagick の `-resize 1024x1024 -quality 85` で WebP に変換した。本編の対象は `remake/img/ui/chapters/ch1-title-square.webp` の1点。

縦画面の確認では、ブラウザ内でこの画像のリクエストだけを各案に差し替え、`playCh1Title()` を再生した。画面写真と動画は 390×844。320×568 でも表示を確認した。動画は A〜E の順に各4.8秒の画面収録をつなぎ、章頭の効果音 `assets/audio/se/cue/chapter_call.wav` を各案の冒頭に合わせている。
