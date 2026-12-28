# 第5章の縦地図　補修線だけを原寸で重ねる検証（#6320）

**統合保留。** 東京とドバイの元画像を表示し、各2区画に透明な描画面を重ねた。単独計測で初回の遅れは現行比最大 +2.30 ms、装着時のメモリ増分は最大 +1.96 MiB。原寸の絵は以前の全面合成と一致した。一方、実画面の全体表示で4条件中3条件が平均1fpsの許容幅を超えた。320×568で見たドバイの柵と花にも差がある。本編・第4章・旧Draftのファイルは変更していない。

[6軸の採点](SCORE.md) ・ [画面ごとの数値](DATA.md) ・ [原寸と縮小の比較](pixels/PIXELS.md) ・ [水面と操作範囲](display/README.md) ・ [初回・再入場・PSS](quiet/MEASUREMENTS.md)

|見る場所|390×844|320×568|原画の拡大|
|---|---|---|---|
|東京 昼と夜|[札と判定](display/tokyo-390.jpg)|[札と判定](display/tokyo-320.jpg)|[窓・車輪・駅前](pixels/detail-tokyo.png)|
|ドバイ 昼と夕|[札と判定](display/dubai-390.jpg)|[札と判定](display/dubai-320.jpg)|[花壇・柵](pixels/detail-dubai.png)|
|拡大時の縮小処理|[5方式](pixels/fit-390.png)|[5方式](pixels/fit-320.png)|[RGBAの照合](pixels/pixels.json)|
|反射と雨天|[水面の動画](display/water.mp4)・[雨](display/rain-390.jpg)|[雨](display/rain-320.jpg)|[時刻別の比較](display/water.png)|

## 参照版と比較対象

[Issue #6320](https://github.com/haseatsu114514-dot/shisha-game/issues/6320) と [Draft #6304](https://github.com/haseatsu114514-dot/shisha-game/pull/6304) の比較画像、[全面合成の記録](https://github.com/haseatsu114514-dot/shisha-game/blob/7e17c1c2342f7bfabdd11cbfee8a815b0a346002/experiments/map-ch3-5/ch45/bake/MAP.md)・[採点](https://github.com/haseatsu114514-dot/shisha-game/blob/7e17c1c2342f7bfabdd11cbfee8a815b0a346002/experiments/map-ch3-5/ch45/bake/SCORE.md)を起点にした。基準は main f64ea779b。作業中に更新された ec095c65e までの差分は水煙VSだけ。地図・背景・札の変更はなく、[判定修正 #6369](https://github.com/haseatsu114514-dot/shisha-game/pull/6369) を含む。

|記号|比較するもの|
|---|---|
|A|現行。WebP 1枚を img で表示|
|B|同じ背景と透明な2面。描画なし、反射なし|
|C|[今回の候補](regions.js)。B と同じ2面で原寸の補修線を描画。選択時の反射あり|
|S|C のうち水面の反射だけを停止|
|G|作業中に #6304 に追加された [2区画案](https://github.com/haseatsu114514-dot/shisha-game/blob/c858f0e10b4dfe8989df6402c07c095f135b8e76/experiments/map-ch3-5/ch45/tiles/MAP.md) と[その採点](https://github.com/haseatsu114514-dot/shisha-game/blob/c858f0e10b4dfe8989df6402c07c095f135b8e76/experiments/map-ch3-5/ch45/tiles/SCORE.md)。対応時は OffscreenCanvas と ImageBitmap を使用|
|E・F|縮小の追加比較。E は両区画に地図と共通の倍率を指定。F は E に最近傍補間を追加|

各計測の D は補助的な対照。単体の負荷計測では「B に元背景の該当範囲だけを転写」、画素検査では「#6304 の全面合成」。測定目的と集計を分けた。#6304 内の A〜D はその資料独自の記号。

## 実装と選定理由

- C は元の img を読み出さず、#6304 の車、白線、花壇、柵を透明な2D Canvasに描く。2048角の全面保持は16 MiB相当。今回の原寸2面は東京が120×90と144×144、計31,536画素で約123 KiB。ドバイが87×72と324×372、計126,792画素で約495 KiB。数値はRGBA換算。実測したプロセスのメモリ増分とは別に記す。
- 全体表示では両区画とも見える。地図を確定するときに1回描き、拡大やパンでは背景と共通の親で移動し、表示枠で切り取る。見えない区画の再描画はしない。地図全体の再圧縮は #6304 で対象外画素が変わり、東京昼が74,844 B増えたため除外。
- 補修面は入力対象から外した。第5章の公園またはクリークの札と背景の種類・寸法が一致した場合だけ作る。別の地域、時刻への移行時と退出時は呼び出し側が解放関数を実行。2面を0×0に戻し親ごと外す。本編の処理には接続していない。
- G は東京18,128画素、ドバイ93,912画素。C より小さい一方、G の記録では全面合成と比べて原寸で東京230〜234画素、ドバイ728〜732画素が異なる。C は両区画内も含め4枚すべてで差0。既存Draftにこちらのコードを重ねない。

## 初回表示と解放

単独実行した Chromium 156、タッチ有効、縦390×844、DPR 1。画像展開完了から2回目の描画コールバックまでの中央値。各背景・各方式4周で順序を交代した。画像取得・展開時間は[別列](quiet/MEASUREMENTS.md)。PSS は同じ背景を保持し、各方式を装着する前後で測ったプロセス群の増分。

|地域|初回 ms A / B / C|再入場 ms A / B / C|PSS MiB A / B / C|
|---|---:|---:|---:|
|東京昼|13.3 / 15.3 / 12.6|31.3 / 29.7 / 29.1|+0.30 / +0.87 / +1.01|
|東京夜|15.7 / 17.1 / 12.0|29.8 / 28.4 / 29.6|+0.07 / +1.56 / +0.33|
|ドバイ昼|18.5 / 13.2 / 17.2|28.3 / 29.2 / 30.1|+0.07 / +0.13 / +1.96|
|ドバイ夕|11.5 / 9.8 / 13.8|30.3 / 30.7 / 29.0|+0.07 / +0.09 / +1.95|

- 旧全面合成の記録では初回134.7〜276.3 ms、PSS 約53〜55 MiB増。実行時期と手順が異なる。同条件で転写の影響を見ると、元画像から2区画だけを drawImage した試行でも初回133.3〜169.6 ms、+15.86〜16.64 MiB。転写を省くことが有効だった。確保された内部バッファの内訳までは不明。
- C は10回着脱後も、強制GCの前には画像のみのときより約3〜4 MiB大きかった。GC後は外した96面の参照がすべて消え、PSS は画像単体時以下。長時間の自然回収、スマホのGPUメモリと実際の画面への提示時刻は未確認。
- [並行作業時の試験](lab/MEASUREMENTS.md)では C の初回38.0〜93.3 ms、現行比最大 +78.70 ms。単独試験とは合算しない。低負荷時の値だけでは初回の遅れを解決済みとは扱えない。
- 追加の画像取得は単独68試行で0件。候補本体は6,957 B、gzipレベル9で3,446 B。実験コード・比較画像・計測補助は本編に配信しない。組み込み時に必要な呼び出し側のコード量は未計測。

## 再現

Linux、Node.js 24、Playwright 1.62.1、Chromium 156、Python 3。ゲームの背景・札・プレビュー用LFS実体がある作業ツリーで実施する。計測結果が同名ファイルに出るので、再実行には別の作業コピーを使う。

1. ルートから `python3 remake/tools/serve_preview.py --test-source-stage --port 8320` を起動。別シェルで比較元の2ファイルを用意する。旧Draftは読み取りだけで使用する。

```sh
git fetch origin refs/pull/6304/head
refdir=$(mktemp -d)
export MAP_6304="$refdir/flatten.js" MAP_TILES="$refdir/patches.js"
git show 7e17c1c2342f7bfabdd11cbfee8a815b0a346002:experiments/map-ch3-5/ch45/bake/flatten.js > "$MAP_6304"
git show c858f0e10b4dfe8989df6402c07c095f135b8e76:experiments/map-ch3-5/ch45/tiles/patches.js > "$MAP_TILES"
cd experiments/map-regions-6320
```

2. 同時に録画や他のブラウザ操作を行わず、以下を順番に実行する。計測はテスト用の自由行動状態を使い、章を進めたセーブは不要。計測用ページの設定は [scene.cjs](scene.cjs) に記載。

```sh
node quiet/lab.cjs
node quiet/summarize.cjs
node bench.cjs fps
node bench.cjs settled
node verify-extra.cjs
node verify-extra.cjs repeat
node control.cjs
python3 summarize.py
python3 tables.py
```

3. [画素照合](pixels/PIXELS.md) と[撮影](display/README.md)はそれぞれのディレクトリで行う。記録した過去の試行や並行負荷までは再現できない。実機では同じ順序で初回・再入場・反射の1周期を確認し、メモリは強制回収しない状態でも時系列で比較する。
