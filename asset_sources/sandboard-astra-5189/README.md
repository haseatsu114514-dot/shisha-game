# DESERT RIDE / #5189

縦画面試遊版だけで使う生成原画。2026-12-12 に OpenAI の画像生成で新規制作。本編の立ち絵・CGは変更しない。

- key.png は、はじめ、ヌール、なるの順に `remake/img/ui/face_icons/face_{id}.webp` と `remake/img/ui/desert_ride/spin_{id}_{180,045}.webp` を並べた参照表から作成。ボードの下から見上げる構図、3人の顔・衣装・髪の色を維持し、上段に DESERT RIDE のロゴを指定。タイトルでの相手の顔はこの絵の一部を CSS で表示する。
- canyon.png、oasis.png、sunset.png は空と砂丘を描いたパノラマ。順に砂岩のアーチ越しに見る湖と街、ヤシに囲まれた黄金の宮殿と滝、ドバイの街並みと湾に沈む太陽。実在のコースの再現ではない。道とキャラクターは絵に含めない。
- props.png は岩塔、ナツメヤシ、金色の旗柱の透過素材。world.js の roadside で分け、2種類の解像度に縮小してから走り始める。

配信用の WebP はリポジトリ直下で以下のように作る。

```sh
for name in key canyon sunset oasis props; do
  q=88
  if [ "$name" = oasis ]; then q=87; fi
  if [ "$name" = props ]; then
    convert "asset_sources/sandboard-astra-5189/$name.png" -quality 86 "remake/img/ui/sandboard_astra/$name.webp"
  else
    convert "asset_sources/sandboard-astra-5189/$name.png" -resize '1200x1600>' -quality "$q" "remake/img/ui/sandboard_astra/$name.webp"
  fi
done
```
