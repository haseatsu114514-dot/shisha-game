# tonari 昼の制作手順

[旧アニメ版と試作](evidence/background-390.png)　[立ち絵](evidence/sumi-390.png)　[形状](evidence/geometry.png)　[検品記録](STATE.md)

会話画面に使う固定カメラの背景を作る。旧アニメ版を色・線・影のテクスチャ源として使う。家具、植物、ランプ、壁などを立体にして、各部品に見えている分の絵を割り当てる。カメラから隠れた面には近くの色を延ばす。別アングル、家具移動、時刻を変える再照明に使う場合は、隠れていた面と落ち影を描き足す必要がある。

## 1　出力を再現する

[tonari-day.blend](render/tonari-day.blend) は Blender 4.3 用。テクスチャは内蔵済み。開くと縦のカメラに入る。ソリッド表示で形を確認し、F12 で彩色済みの画像を見る。コマンドで WebP に書き出す場合はこのフォルダで実行する。

```sh
blender -b render/tonari-day.blend --python-expr 'import bpy; bpy.context.scene.render.filepath="//check.webp"; bpy.ops.render.render(write_still=True)'
sha256sum render/check.webp render/tonari-day.webp
```

形状と塗りを最初から生成し直す場合は、リポジトリ内で次を実行する。Linux、Python 3.11、CPU で確認。Pillow と SciPy はメッシュ別テクスチャの作成に使う。最終画像は Blender Cycles から直接書き出す。生成先はこのフォルダの `render/` と `evidence/geometry.png`。編集した .blend を残す場合は別名で保存しておく。

```sh
cd asset_sources/backgrounds/tonari-blender
V=$(mktemp -d)
uv venv --python 3.11 "$V/env"
uv pip install --python "$V/env/bin/python" bpy==4.3.0 numpy==1.26.4 scipy==1.17.1 pillow==13.0.0
"$V/env/bin/python" -B build.py
```

## 2　画面を測る

1. [台帳](../../../data/background_catalog.json)の place、時間、天気を[画像解決](../../../remake/js/core/data.js)と[縦画面](../../../remake/js/looks/vertical/frame.js)で追う。表示中のレイヤー、重ね絵、明度、吹き出しとの境界も実機相当の画面で調べる。今回は #6081 直前の昼を使う。素材名と SHA-256 は [STATE.md](STATE.md) に固定した。
2. `.vt-bgimg` の矩形を測る。cover の倍率は「枠幅÷元幅」と「枠高÷元高」の大きい方。横の開始位置は「元幅−枠幅÷倍率」に背景位置の 0.5 を掛ける。縦は同様に 0.4 を使う。2 サイズの表示範囲の和を囲うように切り出す。tonari は左端 476、上端 0、幅 720、高さ 940。横長のレンダーは作らない。
3. ゲームが後から加える上下の暗がり、下地のぼかし、文字、立ち絵は塗りに含めない。表示枠を通した結果で比較する。

## 3　カメラと造形を合わせる

[build.py](build.py) の `camera` で縦センサー 36 mm、焦点距離 850 px、主点 (360, 350) にする。座標は切り出し左上から右へ x、下へ y、カメラから奥へ d。Blender 座標は `((x−360)d/850, d, (350−y)d/850)`。奥行きは単眼の絵から決めた近似値。投影した輪郭と前後関係を優先する。

- [room.py](room.py) で開口、窓枠、梁、壁面の絵、棚、床板、ラグを分ける。卓は四隅で天板を決め、厚み、幕板、脚を付ける。ソファの背・座・クッションは両面の格子を中央で膨らませ、縁を絞って閉じる。
- [lanterns.py](lanterns.py) の `_SHADES` には各灯の中心、奥行き、金具、複数の高さで測った半径を左から入れる。回転体と鎖の輪、吊り紐を作る。右端の見切れまで残す。
- [plants.py](plants.py) で鉢の縁と胴を回転させ、枝に沿って反りとねじれのある葉を並べる。棚のつるが額や背もたれに触れない位置を合わせる。
- `Geometry.mesh` の第 1 引数がオブジェクト、第 2 引数が編集対象の頂点グループ。新しい部品も同じ単位で分ける。全体を単色にした `clay` で、窓の抜け、クッションの重なり、脚と床の接地、植木の透き間を検査する。検査光は完成色に含めない。

## 4　塗りを固定する

1. `visibility` では各メッシュ固有の番号を単色で描画する。1 サンプル、Box、Raw、ディザー 0。空白画素が 0 であることを確認する。8 bit の番号 1〜255 を使う。画角内に必要な部品が `Hidden` になったら、色を貼る前に形状と奥行きを直す。
2. `paint` で各番号の可視部分を原画から同じ座標で抜く。外接矩形の各辺に最大 1 px の余白を置く。輪郭のすぐ外側まで筆の色を残し、さらに外は所属画素の最近傍色で埋める。シーン全体を覆う画像、カメラ背景、コンポジター合成は使わない。
3. 部品の矩形内の正規化座標を u、v とし、頂点属性 `InkUVQ` に (u×d, v×d, d) を格納する。シェーダー内で補間した後に d で割る。傾いた机や丸いランプでも模様が伸びにくい。`Paint guide` は編集時の参照用。画像ごとにパックして部品に持たせる。
4. **陰影**は原画に描かれた日向・地色・落ち影の境界とその中の筆むらを残す。追加の陰影は 0 段。新たに三値化しない。**輪郭**は原画の線幅と色を使い、追加線幅 0 px。黒の一律アウトライン、ベベル光、反射、発光のにじみを足さない。**質感**はモザイク片、鎖の抜き、葉脈、布目、節、ラグの模様を元解像度のまま使う。
5. **色**はデコード済み RGB を Non-Color → Closest / Extend → Emission 強度 1 → Raw で保持する。露出 0、ガンマ 1、Look なし。カラー用ライト、AO、デノイズ、色調補正は使わない。Cycles CPU、1 サンプル、Box、ディザー 0、720×940、RGB WebP 品質 94。圧縮前に元の座標と画素が一致していることを確認する。

## 5　表示と検品を再現する

元のゲーム本体と素材がそろった 2 つのチェックアウトで、別々にプレビューを起動する。旧版は `57ff8406694e36d72b0e2a3bf38d3df06afb0316` でポート 8124。現行の比較ベースは `21879428dd2cde6d30f4b45b7a71eade95c2a080` でポート 8123。

```sh
# 各チェックアウトのルートで片方ずつ実行
python3 remake/tools/serve_preview.py --port 8124 --test-no-cloud-save
python3 remake/tools/serve_preview.py --port 8123 --test-no-cloud-save
```

Node.js 24、Playwright 1.62.1、Chromium 154、ImageMagick 7、Noto Sans / Serif CJK JP で確認した。Chromium のパスは `CHROME_EXECUTABLE_PATH` で指定できる。次はこの手順書のあるフォルダで実行する。

```sh
T=$(mktemp -d)
npm install --prefix "$T" playwright@1.62.1
export NODE_PATH="$T/node_modules"
node capture.cjs "$T/official"
node capture.cjs "$T/control" --current
node capture.cjs "$T/pilot" "$PWD/render/tonari-day.webp" --current
for f in "$T"/official/*.png; do
    magick compare -metric AE "$f" "$T/control/$(basename "$f")" null:
done
bash compare.sh "$T"
```

[撮影](capture.cjs)では本編の会話を進め、スミさんが登場して文字送りが終わった時点で呼吸の位相を固定する。現行側で追加の tonari 昼レイヤーをページ内だけ外す。対照 6 枚の差が 0 なら、同じ条件で WebP 応答だけを候補に変えた 6 枚と比べる。[比較](compare.sh)は左右の大きさと合成後の画素を確認し、[計測](measure.cjs)は符号付き色差と絶対差を出す。補助の画風比較は `$T/anchor/background-390.png` がある場合に更新する。今回は本編の `setBg(bgUrl("kemurikusa","day"), {instant:true})` で店内に切り替え、照明 5 点を読み込んだ状態で撮影した。

最後に等倍でランプと棚、布の境界、日差し、机と鉢、文字窓の上下を目視する。立ち絵の輪郭と肌の明度も見る。数値だけで合否を決めない。差があれば修正して両方を撮り直す。5 回の作り直しでも届かなければ理由とともに保留し、元絵を維持する。手法を変えた場合はこの手順を更新し、tonari 昼で再検証する。
