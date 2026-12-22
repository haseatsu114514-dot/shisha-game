# 『水煙前線』着せ替え紹介（X投稿用）

シーシャの着せ替え（スキン）を、ゲーム画面で紹介する画像6枚。各1080×1350px。投稿は未実施で、どれを使うかは選定中。

![6枚の一覧](out/index.jpg)

| 画像 | 内容 |
| --- | --- |
| [s1](out/s1.png) | 表紙A。吸い出しの場面を3通りの着せ替えで並べる |
| [s2](out/s2.png) | 表紙B。マウスピースの一覧（31種と「？」9種） |
| [s3](out/s3.png) | 対応パーツ。マウスピース・ホース・トング・ハンドル |
| [s4](out/s4.png) | 入手経路。くじのA賞・B賞、交流の贈り物、最後の1玉 |
| [s5](out/s5.png) | 交流の贈り物。6人とそれぞれのマウスピース |
| [s6](out/s6.png) | 着せ替え画面と、吸い出し・家シーシャ・炭焼きへの反映 |

おすすめは s1 → s3 → s4 → s5 の4枚で1投稿。[投稿文](posts.txt)と[代替テキスト](alt.txt)も用意した。

## 載せる内容の決まり

- 人物と贈り物は第1〜2章の11人まで。第3章以降の8人の贈り物は「？」にした（[SNS運用ルール](../../docs/marketing/sns_operation.md)）。
- ラストワン賞の4種（各パーツに1つ）はゲーム内で「シークレット」なので、絵も名前も出さず「？」にした。
- 数字の根拠は [tool-skins.js](../../remake/js/core/tool-skins.js)（2026-12-22 時点）。マウスピース40（B賞20＋贈り物19＋シークレット1）。ホースとトングは10色＋シークレット1ずつ。ハンドルはシークレット1。標準も入れた組み合わせは 12×12×41×2＝11,808通り。スキンが増えたら画像の数字も直す。

## 直し方

文言・配置は [slides.js](slides.js)、見た目は [style.css](style.css)。[shots/](shots/) は縦画面（390×844）の実際の画面で、切り抜きの座標も390×844基準。`pull-*` と `home-samechan` は、必要な範囲だけを6倍で撮った。画面の上に足したのは、拡大の丸・番号・黄色い枠だけ。

```sh
git lfs pull --include="asset_sources/sns-skins-20261222,remake/img/mouthpieces,remake/img/sprites/character_variants/new,promo/img/logo.webp"
python3 remake/tools/serve_preview.py --port 8123   # 別の端末で動かしておく
node asset_sources/sns-skins-20261222/render.cjs s4 # 番号を省くと6枚すべて
```
