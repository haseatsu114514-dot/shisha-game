# 店舗の縦背景を旧アニメ版の画風で作る

[全 61 構図](gallery.html)　[全ファイルの再出力](reopened.tsv)

以下の 1〜5 は画風を確定した tonari 昼の手順。別の時刻や店も同じ投影・色・輪郭処理を使う。6〜8 に個別の寸法と仮当て方法を記した。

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

## 6　各店の縦構図を決める

`shops/<id>/` が 1 構図の作業単位。例として [こはく昼の配置](shops/cafe_day/scene.json)、[雨で窓に寄る雲窯](shops/kumogama_studio_day_rain/scene.json)、[tonari の曇り昼](shops/tonari_inside_overcast_day/scene.json) を参照する。

1. #6081 直前のゲームで [台帳](../../../data/background_catalog.json) の名前を [画像解決](../../../remake/js/core/data.js) に通す。`url` は `remake/` 基準。実際の WebP を `sha256sum` で固定する。天候で画角が変われば `_rain` を付け、`camera` に `{"indoor":true}` を指定。東京の夜補正は `{"tint":"night"}`、なるの会話は `{"dialogue":"ch1_naru_first"}`。雨と夜は両方を入れる。
2. 旧版の表示枠を [shoot.cjs](shoot.cjs) で撮影する。`NODE_PATH` と 8124 のプレビューは 5 の設定を使う。下記は通常時の例。末尾の `{}` に上のカメラ設定を渡せる。出力先は作業用の空フォルダにする。

```sh
VIEWS=$(mktemp -d)
printf '["cafe_day","img/backgrounds/bg_cafe_day.webp","%s",null,{}]\n' "$VIEWS" | node shoot.cjs
cat "$VIEWS/meta.json"
```

3. `views` の `picture` は CSS 左・上・幅・高さ、`crop` は元絵の左・上・右・下。左右 2 画面幅で必要な和集合を収める。`frame` は `[元絵の左端 x, 幅 w, 高さ h]` で y は 0。`w < h`、等倍のまま。元幅 W、横位置 p（例 79% は 0.79）とすると、`x = (W−w) × p` が整数になるよう幅を選ぶ。中央は [series.py](series.py) の `frame` を起点に偶数画素の整合も確認する。縦の正本自体が細い場合は原寸を使う。右寄せの会話では下部 8% も表示枠から除かれるため、中央の数値を流用しない。SVG では座標変換の逆行列で表示域を確認する。
4. 画角を変えた画像を別の場面の URL へ一括適用しない。雨天・会話専用の画面では、検品用に上の絵だけを差し替え、下部のぼかしは元の通常画像で描く。隠れ家のように別レイヤーにある小物はそのまま残す。雨粒、時刻の補正、曇天用の絵を区別し、同じ効果を二度かけない。

## 7　部品を配置して出力する

[layout.py](layout.py) と [props.py](props.py) の座標は、縦の切り出しを横 360、縦 470 として測った値。原寸の点 (X,Y) を `((X−x)×360/w, Y×470/h)` に換算する。`guideWidth` がある場合だけ旧採寸幅を中心合わせで使う。焦点距離と主点は `F=h×850/940`、`(w/2,h×350/940)`。`d` は奥ほど大きく、目安は壁 11、奥の棚 8〜9、客席 5〜7、手前の卓 2.5〜4。形の裏側と厚みは単眼の絵から近似している。

| `parts` の 1 行 | 使い方 |
| --- | --- |
| `["room",上,下,左,右]` | 正面の壁の天井・床・左右の角。左 0、右 370 なら側壁を付けない |
| `["quad",[x1,y1,x2,y2,x3,y3,x4,y4],[d1,d2,d3,d4]]` | 卓の天板や斜めのカウンター。輪郭に沿う順で指定。等深度は数値 1 個でよい |
| `["line",x1,y1,x2,y2,d,半径]` | 梁、手すり、吊り具など |
| `["chair",x,y,幅,高さ,d]` | 左上と外接寸法。`plant`、`pendant`、`hookah`、`bottle`、`pillow`、`table` なども同じ規約 |
| `["window",x,y,幅,高さ,d,列,段]` | 窓の桟、棚、書籍や容器の列。`sofa` の末尾は座数 |
| `["row","mug",個数,x,y,幅,高さ,d,間隔x,間隔y,倍率,奥行差]` | 繰り返す器や椅子。手前から奥へ小さくなる場合は倍率を 1 未満にする |

同じ店でも窓、家具、小物を原画ごとに数え、位置を測り直す。小さい文字や柄、棚の細物、透けて見える絵は所属面の塗りに残す。すべての細物を独立して動かせる造形ではない。tonari の差分は原寸 720×940 のまま `parts` の代わりに `tonari` を使う。キーは昼のオブジェクト名、値は `[移動x,移動y]` または `[移動x,移動y,基点x,基点y,倍率x,倍率y]`。

## 8　1 構図を通して検証する

1 と 5 の環境を使用する。`ANIME_GAME` は #6081 直前のチェックアウトの絶対パスにする。`remake/` と `assets/` の画像は LFS の実体を用意する。以下はこの手順書と同じ場所で実行する。`inspect_shop.py` は旧版の撮影、Blender の組み立てと描画、仮当て、比較図と数値の保存を順番に行う。同じ ID の成果物は更新されるため、手作業で編集したものは別に保管しておく。

```sh
export ANIME_GAME=/path/to/pre6081
export NODE_PATH="$T/node_modules"
ID=cafe_day
"$V/env/bin/python" -B inspect_shop.py "$ID"
```

- 造形のみ再生成する場合は `"$V/env/bin/python" -B series.py "$ID"`。検品済みにするには上の撮影も行う。`room.blend` は単体で開け、F12 で完成色を確認できる。`geometry.webp` は形状確認用の半分の解像度。彩色前に隙間 0、圧縮前に縦原寸の相違画素 0 を要求する。`hidden` には視野の外や別の部品に隠れた物体が出る。見えている物がここに入っていたら配置を直す。
- 4 の色と線を全店で固定する。候補 `portrait.webp` は原則品質 98 から 1 ずつ下げ、元の WebP の 114% 以下で最も高い品質を使う。`quality` がある場合は記録した値を上限にする。下限は 65。容量に収まらなければ採用しない。
- [撮影](shoot.cjs) はローカルブラウザ内で会話のカメラ指定を反映し、候補の URL 応答を一時的に差し替える。ゲームのファイルは変更しない。無限アニメーションの時刻を 800 ms にそろえ、候補のハッシュ、立ち絵、画角、天気、小物、文字が想定どおりか確認する。
- [比較処理](review.py) で `full.webp`、`game-390.webp`、`game-320.webp` を可逆保存。`inspection.json` に出力する縦原寸・両幅の背景・両幅の立ち絵の計 5 組で、RGB 平均絶対差 2.5 以下、輝度平均絶対差 1.75 以下、輝度の平均差の絶対値 0.25 以下、輝度絶対差の 99 パーセンタイル 9 以下を確認する。これらは見落としを防ぐ補助値。比較では壁から手前まで物の数、縁、色、描き込みを追い、立ち絵と UI が浮いて見えないことまで確認する。両方を満たすまで次の背景に進まない。
- 進捗は [STATE.md](STATE.md) に未着手、制作中、比較中、完了または保留で記録し、5 回の作り直しで見た目が一致しなければ保留の理由を残す。手法を変えた場合は先に tonari 昼を再確認する。
- 保存後は `"$V/env/bin/python" -B verify_blends.py` で全 .blend を 1 つずつ空フォルダにコピーして開く。内蔵画像、コンポジターの不使用、候補 WebP とのバイト一致を調べ、成功時に [reopened.tsv](reopened.tsv) を更新する。
