# 棘つむぎの登場カットイン（#5697、TSG60）

採用した人物は A2。立ち絵 v7 と同じく、ペンを握って小さなタブレットを抱える。前髪で目を隠し、口角を上げずに口をほんの少し開く。タブレットは左上の剥がれ、中央左の銀色の擦れ、斜めの傷、右上のカメラ周りのひびを立ち絵から拾った。細かいひびの枝分かれはこの絵に合わせて描き直した。

## 背景の制作指示

ひより・みんと・凛想の登場背景を版画調の見本にする。赤い薔薇を左上に配し、茨の枝が煙の線と交差する構図に。煙が消える前に線にしたい、というつむぎの言葉に合わせて、右に薔薇の線画と舞う花びらを描く。インクの濃淡と網点を重ね、髪とカーディガンの後ろに青みを帯びた紙の色を残す。人物・文字・猫・足跡を背景に描かない。

## 素材と表示

- [人物原画](tsumugi.png) は透過済み。背景の色抜きは不要。透過を保って 1024 角に縮小した。
- [背景原画](bg_tsumugi.png) は 1672 × 941。画面上の位置と色は `look-vertical.css` のつむぎの指定を参照。
- [縦画面](vertical.png) は 390 × 844、表示倍率 2 倍。頭頂・あご・顔の中心は `heads.json` に記録。縦の表示幅はペン先と両手が名前帯に隠れない大きさを上限にする。

リポジトリ直下からの変換手順

```sh
src=asset_sources/character-intros/graphic-20261031/replacements/2026-12-20-tsumugi
out=remake/img/ui/character_intros/graphic
magick "$src/tsumugi.png" -resize 1024x1024 -define webp:method=6 -quality 92 "$out/tsumugi.webp"
magick "$src/bg_tsumugi.png" -define webp:method=6 -quality 86 "$out/bg_tsumugi.webp"
```
