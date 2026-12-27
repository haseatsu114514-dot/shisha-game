# 水煙VS　シーシャ作りの立ち絵

なる、あげは、みんと、アダム、博士の5人分を収録。1人につき4シーン、計20ポーズ。ゲーム内では正面からの見え方を優先した。

## Blender で見る

Blender 4.3.2 で `models` のファイルを開き、右上のシーン一覧から工程を選ぶ。テンキーの 0 でカメラに戻り、フレーム 1 で F12 を押すと、ゲーム用画像の元になった正面の透過 PNG を確認できる。3D ビューのソリッド表示は透明部分や陰影がレンダーと異なる。原画はすべてファイル内に格納済み。リポジトリから取得するときは Git LFS で実体を取得する。

| 人物 | ファイル |
| --- | --- |
| なる | [naru.blend](models/naru.blend) |
| あげは | [ageha.blend](models/ageha.blend) |
| みんと | [minto.blend](models/minto.blend) |
| アダム | [adam.blend](models/adam.blend) |
| 博士 | [dr_charcoal.blend](models/dr_charcoal.blend) |

| シーン | 工程 | 正面の解像度 |
| --- | --- | --- |
| 01-heat | 炭焼き、トング | 1254 × 1254 |
| 02-steam | 雑念弾幕、集中 | 1122 × 1402 |
| 03-pull | 吸い出し | 1254 × 1254 |
| 04-exhale | 吐煙 | 1254 × 1254 |

## 造形と呼吸

本編の [立ち絵制作手順](https://github.com/haseatsu114514-dot/shisha-game/tree/main/asset_sources/portraits/blender-6270) に合わせた正面用レリーフ。髪、顔、衣装、腕、手、装備など計398部位の輪郭と厚みを持つ。正面は原画を投影した Front UV とごく弱い陰影、側面には補助の頂点色 Ink を使う。側面、背面、重なりで隠れた部分は推定。カメラを回したり、腕や機材を大きく動かしたりすると継ぎ目が見える。ポーズごとに独立した造形で、共通の全身リグは持たない。

- 3D ビューで再生すると、30 fps、126フレームで4.2秒の呼吸を繰り返す。各部位のシェイプキー Breath で胸の奥行きと肩の高さを変化させる。1が基準、54が吸い切った位置、127で1に戻る。
- ゲームでは [renders](renders) のフレーム1を WebP にまとめ、共通の呼吸アニメーションで人物、機材、煙の起点を一緒に動かす。煙の描画はゲーム側で行う。ブラウザが Blender ファイルを読む処理はない。
- [list.json](list.json) に原画の相対パスと SHA-256 を収録。初回書き出しで透明度を掛けた RGB とアルファ値を原画と比較した。8ビットの各成分を対象とした画像ごとの二乗平均平方根誤差は 0.389〜0.535。ゲーム用圧縮前の計測値。

## 書き出しと再制作

このフォルダを別の作業場所にコピーしてから実行する。保存済みのモデルを開き、すべてのシーンを `renders` に上書きする。部位と頂点数の記録は `qa` に出力する。最後のコマンドには ImageMagick 6 の convert と WebP サポートが必要。

```sh
blender -b --factory-startup --python-exit-code 1 --python scripts/render.py --
bash scripts/pack.sh ../vs-webp
```

出力先は新しいフォルダを指定する。雑念弾幕は個別画像、残りは炭焼き、吸い出し、吐煙の順に 724 × 724 を3枚並べた画像。ゲームの配置先は `remake/img/ui/versus/poses/`。

原画を取り出す場合は次の1行を実行する。指定した新しいフォルダに、制作時のハッシュと一致する原画を保存する。

```sh
blender -b --factory-startup --python-exit-code 1 --python scripts/extract.py -- source
```

部位の境界を作り直す場合のみ、原画を取り出した作業用コピーで次を実行する。`models` の同名ファイルを上書きするため、Blender で編集したファイルは別に保管しておく。外部の Python 3.12 を使い、形状データは自分で作成したものだけを読み込む。

```sh
python3 -m pip install -r requirements.txt
python3 scripts/make.py
blender -b --factory-startup --python-exit-code 1 --python scripts/build.py --
```

[maps](maps) の各行は部位名、前後の位置、厚み、軸を定義する点の列。各点は左上原点、幅を300とした x、y、半径。高さは原画の縦横比に従う。重なる箇所は先の部位を優先する。造形とレンダーは、末尾に人物 ID を指定するとその人物だけを処理する。
