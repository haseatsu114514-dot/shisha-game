# DESERT RIDE / #5189

2026-12-12 に縦画面の試遊版用に作成した OpenAI 画像生成の原画。本編の立ち絵・CG・BGMは変更しない。

- key.png は、はじめとヌールだけを低い視点から見上げる縦長の漫画の表紙風。現行の顔・髪・衣装とボードの色は `remake/img/ui/face_icons/face_{id}.webp` と `remake/img/ui/desert_ride/spin_{id}_{180,045}.webp` の参照表に合わせた。隠しキャラは描かず、ロゴは絵から独立させた。
- dunes.png は砂丘と熱気球、oasis.png は砂漠の人工湖とキャンプ、sunset.png はドバイの街並みと湾に沈む太陽。下り坂から見下ろす架空のコースで、実在の場所の距離や地形の再現は意図していない。
- ride.png、grab.png、action.png は、はじめの現行の滑走姿6枚と回転姿4枚を並べた参照表から、それぞれ2列×2行で作成した透過素材。白いTシャツ、黒い髪とパンツ、オレンジの板は現行と共通。ride は直進2姿勢と左右のターン、grab は板をつかんだ空中の0〜135度、action は正面の180度と着地・加速・転倒。rider.js で各コマの軸を合わせ、後半の回転は反転で補う。対戦相手は現行のポーズと回転差分を利用。
- props.png は透過素材。world.js の roadside でナツメヤシと旗柱を切り出し、2種類の解像度に縮小する。左端の岩塔は使わない。
- `remake/previews/sandboard-astra/` の mark.svg は独自にパスを引いた英字ロゴ。ink.svg、swash.svg、grain.svg、wheel.svg はメニューや操作ボタン用の印刷網点と筆跡の図形。スタートの数字とチェッカーは start-signal.js にパスで記述。文字やタッチ領域は HTML 側に置く。

配信用の WebP はリポジトリ直下で以下のように作る。

```sh
for name in key dunes sunset oasis props; do
  if [ "$name" = props ]; then
    convert "asset_sources/sandboard-astra-5189/$name.png" -quality 86 "remake/img/ui/sandboard_astra/$name.webp"
  else
    convert "asset_sources/sandboard-astra-5189/$name.png" -resize '1200x1600>' -quality 88 "remake/img/ui/sandboard_astra/$name.webp"
  fi
done
for name in ride grab action; do
  convert "asset_sources/sandboard-astra-5189/$name.png" -resize 876x876 -quality 90 "remake/img/ui/sandboard_astra/$name.webp"
done
```
