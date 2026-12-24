# マイシーシャの撮影背景

台のスキンに合わせて作った原画。ImageGenで景色だけを生成し、4景を正方形にまとめた。文字、台、卓上の反射はゲーム側で重ねる。装備を変えても背景の組み合わせは自由。

| 原画 | 左上 | 右上 | 左下 | 右下 |
| --- | --- | --- | --- | --- |
| [studio](studio.png) | 公式・星の頂点 | ステンレス・氷晶回廊 | くるみ・琥珀書庫 | 特注・星時計 |
| [festival](festival.png) | MELTY PUFF・綿あめ雲 | 橙須・灯籠流し | 逢縁・花結び | 漆夜・緋の月 |
| [night](night.png) | 夜藤・月下藤 | 宵藍・海月の海 | 紅玉・薔薇の宮 | 極光・極北の空 |
| [journey](journey.png) | 孔雀・孔雀庭園 | 白桃・花吹雪 | 若草・竹の小径 | 砂金・銀河砂丘 |

## 配布用画像の書き出し

リポジトリのルートで ImageMagick 7 を使う。

```bash
for file in asset_sources/shisha-backdrops/*.png; do
  magick "$file" -quality 90 "remake/img/ui/my-shisha/$(basename "$file" .png).webp"
done
```

[台の外観と背景の対応](../../remake/js/core/tool-skins.js)で原画、区画、差し色と卓の色を指定する。[撮影画面](../../remake/js/looks/vertical/my-shisha.js)の一覧と[写真の出力](../../remake/js/looks/vertical/shisha-photo.js)はこの対応を共用する。最初から使える6景は既存のゲーム素材を使う。
