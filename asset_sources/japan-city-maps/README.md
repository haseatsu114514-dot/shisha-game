# 柚ヶ谷・東京の縦画面用地図

第2・3・5章で使う昼夜の正方形地図の描画原稿。ゲームには書き出した静止画のみを配信する。

## 場所の根拠

- 柚ヶ谷の駅前にはガラスの塔2棟、大型ビジョン、交差点と歩道橋がある。侠煙堂は大通りから一本入った路地の雑居ビル2階。1階の別店舗の脇から共用の外階段を上がると、外廊下に面した黒い鉄扉がある。扉の左には黒地に金文字の縦長の表札とインターホン、表札の上には防犯カメラ、扉の右には鉢植えがある（`data/dialogue/ch2_city.json`、`ch2_kumicho.json`）。
- 県大会ホールとC.STATIONは同じビルの別階。建物の右と左に看板を分けた。銭湯とTRPGバーは駅裏側（`ch2_deliveries.json`、`ch2_tournament.json`）。
- 東京のmukaiと屋根裏は高架沿いの同じ木造店。雲窯は公園へ抜ける路地。空港行きのバスは駅前、帰りの配送車は東京店の裏（`ch3_mashiro.json`、`ch5_tokyo.json`、`ch5_dubai.json`、`remake/js/core/rokuro.js`）。

## 描き直すとき

街区と店の配置は `cities.cjs`、道路と横断歩道は `streets.cjs`、投影式と色は `drawing.cjs` にある。昼夜で配置と投影式を共有し、白線も路面上の四隅から描く。個別の建物は `shops.cjs`、`civic.cjs`、駅と高架は `rail.cjs` で調整する。

制作時は Node.js 24、sharp 0.35.5、Noto Sans CJK JP を使用。リポジトリのルートで実行する。出力先の後に `widehanga-day`、`widehanga-night`、`tokyo-day`、`tokyo-night` のいずれかを指定すると、その地図だけを書き出せる。

```sh
out=$(mktemp -d)
node asset_sources/japan-city-maps/render.cjs "$out"
```

採用時は出力された東京のPNG、柚ヶ谷のWebPを `assets/backgrounds/` にコピーし、次を実行する。東京の配信用WebPは既存の画像ビルドで作る。

```sh
python3 remake/tools/build_manifest.py --backgrounds-only bg_tokyo_map_tall_day.png bg_tokyo_map_tall_night.png
python3 tools/background_catalog.py sync
```

出力時の座標は看板の足元の百分率。移動した場所は `remake/js/looks/vertical/map-places.js` の `SQUARE_PINS` に反映し、拡大時に店先が見えるかを確認する。東京の `room` と `attic`、`enmaku` と `saku` はそれぞれ同じ場所を指す。
