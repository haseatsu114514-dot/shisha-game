# DESERT RIDE / #5189

2026-12-12 に縦画面の試遊版用に作成した OpenAI 画像生成の原画。本編の立ち絵・CG・BGMは変更しない。

- 縦画面の会話に使われる `assets/sprites/character_variants/new/<id>/chr_<id>_normal.png` を本人の参照にした。key.png は、はじめとヌールが互いを見ながら砂丘を下るタイトル画。黒いキャップとパーカー、顔にかかる前髪、細身の体格を滑走姿とそろえた。隠しキャラは描かず、ロゴは絵から独立させた。
- はじめは2列×2行の透過原画3枚。ride.png は直進、踏み込みと左右のターン。grab.png は空中で板をつかむ4方向。action.png は加速、着地、踏み切り、転倒。オレンジ色の板を使う。
- noor.png と naru.png は各3列×3行。直進、加速、ターン、踏み切り、グラブ4方向、着地の順。ヌールのスカーフとなるのジャケット、青緑と紫の板で後ろ姿を見分けられる。rider.js で各コマの荷重点を合わせ、回転後半の3コマは反転で補う。
- shout_noor.webp と shout_naru.webp は本編の表情差分を各6枚切り出したもの。chatter.js の台詞と表情の対応順は通常、笑顔、驚き、真剣、悲しみ、照れ（なるは興奮）。練習の案内にも同じヌールを使う。
- dunes.png は砂丘と熱気球、oasis.png は砂漠の人工湖とキャンプ、sunset.png はドバイの街並みと湾に沈む太陽。下り坂から見下ろす架空のコースで、実在の場所の距離や地形の再現は意図していない。
- props.png は透過素材。world.js の roadside でナツメヤシと旗柱を切り出し、2種類の解像度に縮小する。左端の岩塔は使わない。
- `remake/previews/sandboard-astra/` の mark.svg は独自にパスを引いた英字ロゴ。ink.svg、swash.svg、grain.svg、wheel.svg はメニューや操作ボタン用の印刷網点と筆跡の図形。スタートの数字とチェッカーは start-signal.js にパスで記述。文字やタッチ領域は HTML 側に置く。

配信用の WebP はリポジトリ直下で以下のように作る。

```bash
src=asset_sources/sandboard-astra-5189
dest=remake/img/ui/sandboard_astra
convert "$src/key.png" -resize '1200x1600>' -quality 90 "$dest/key.webp"
convert "$src/props.png" -quality 86 "$dest/props.webp"
for name in dunes sunset oasis; do
  convert "$src/$name.png" -resize '1200x1600>' -quality 88 "$dest/$name.webp"
done
for name in ride grab action noor naru; do
  convert "$src/$name.png" -resize 876x876 -quality 90 "$dest/$name.webp"
done
for who in noor naru; do
  if [[ $who == noor ]]; then
    last=blush
    box=216x168+304+88
  else
    last=excited
    box=216x168+320+79
  fi
  convert assets/sprites/character_variants/new/$who/chr_${who}_{normal,smile,surprise,serious,sad,$last}.png \
    -crop "$box" +repage +append -quality 92 "$dest/shout_$who.webp"
done
```
