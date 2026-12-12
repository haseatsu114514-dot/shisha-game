# 巻頭詩の候補画　#5278

オーナー選定用。第1・2・3・5章の詩の上に出る横長のコマが対象。詩の直後に出る正方形のタイトルコールにも旧衣装があったため、別に選べるように同じモチーフで揃えた。第4章と詩の本文は対象外。

| 章 | 詩のコマ | タイトルコールの別案 |
| --- | --- | --- |
| 煙がつなぐ街 | ![店の戸口で、はじめの前に立つなる](webp/poem_ch1.webp) | ![なる、アダム、みんとの待つ光の中へ一歩踏み出すはじめ](webp/ch1-title-square.webp) |
| 才能の壁 | ![はじめの行く手をふさぐあげはの大きな影](webp/poem_ch2.webp) | ![あげはの影がはじめの足元まで伸びる](webp/ch2-title-square.webp) |
| 嘘つきたちの夜 | ![綾取の赤茶のパーカーと白いフード。その向こうでましろが空席の隣に座っている](webp/poem_ch3.webp) | ![綾取の襟元で分かれる三人の視線](webp/ch3-title-square.webp) |
| 機械仕掛けの神 | ![博士を見下ろすSHISHA-9000の横顔](webp/poem_ch5.webp) | ![研究室で自作の機械を見上げる博士](webp/ch5-title-square.webp) |


## 縦画面で見比べる

[巻頭詩](preview/poems.jpg) ・ [章題](preview/titles.jpg) ・ [第1・2章の章題 A／B](preview/compare.jpg)

第1章は3人の強敵に向かって踏み出す一歩を全身で見せる A と、はじめの背中に寄る B。第2章は漫画のコマの前髪、片目と笑みを残し、影が足元に届く A と、顔を近づけた B を用意した。各章を個別に選べる。表の候補と A は `webp/`、B は `alternatives/` にある。対応する原画は A が `square-章番号.png`、B が `square-章番号b.png`。

## 採用する場合

- 横長は `remake/img/ui/poems/`、正方形は `remake/img/ui/chapters/` にそれぞれ選んだ WebP を同名で配置する。横長を採用した章では `data/dialogue/chapter_poems.json` の `metadata.panel_alt` も上表の画像説明に合わせる。
- 縦画面は #5277 の演出で確認。第1章の正方形は旧絵用の上下のぼかしでなるの目が隠れるため、プレビューに限り他章と同じ枠で表示した。採用時は `remake/js/looks/vertical/cover.js` の `TITLE_LIGHT` から第1章を外す。各画像を本編から読み込む変更はこの候補に含めない。

## 制作元

`assets/sprites/character_variants/new/` の立ち絵を参照。参照順と生成指示は `prompts.json`、原画は `originals/` に保存。横長は各シートから 1220×304 px を切り出し、正方形は 1024×1024 px に縮小。WebP の品質は横長が 90、正方形が 83。
