# 立ち絵の Blender 版と差し替え候補（#6270）

[前回の制作記録](https://github.com/haseatsu114514-dot/shisha-game/issues/6270#issuecomment-8109250264)にある残り161点を保存しています。ゲームは引き続き従来の画像を表示します。

| 対象 | 通常・固有 | 水着 | バイト | 合計 |
| --- | ---: | ---: | ---: | ---: |
| 第2章以降の22人 | 105 | 24 | 0 | 129 |
| 既存7人の追加衣装 | 0 | 23 | 9 | 32 |

[モデル](models)は人物ごとの29ファイル、[透過PNG](renders)は表情ごとの161点です。第1章で別途試作した105点は含みません。[一覧](list.json)では `id` がモデル名、`face` がシーン名、`render` が候補、`path` が現行の元絵、`delivery` が表示用画像です。たとえば [サメちゃん](models/samechan.blend) の通常表情は [normal.png](renders/samechan/normal.png) です。

## 色と表情を調整する

Git LFS でこのディレクトリのモデル、PNG、マスクを取得し、リポジトリ直下から次を実行します。ブラウザで [調整画面](http://127.0.0.1:3100/editor/) を開けます。

```sh
dir=asset_sources/portraits/blender-6270
python3 -m http.server 3100 --bind 127.0.0.1 --directory "$dir"
```

- 人物を選び、髪・肌・瞳・服・装飾の色見本と強さを調整します。色は同じモデル内の全表情・衣装に共通です。項目名か「範囲を表示」で対象部分をピンクで確認できます。
- 左右の目・眉・口の位置と縦の伸縮は表情ごとに独立しています。左右は画面基準です。動かせる範囲は横と縦が各±3画素、伸縮は±35%です。顔が隠れるポーズなど、対象領域がない項目は表示しません。
- 長押しで調整前を確認できます。「設定を保存」で人物ごとの JSON を保存し、「読込」で続きを編集できます。再読み込みで未保存分は消えます。[サメちゃんの設定例](example-samechan.json) は髪を紫にし、通常表情だけ口を2画素上げます。
- ブラウザの PNG は確認用です。原画への着色と陰影の順序やサンプリングが Blender と異なります。採用前に Blender の結果を確認してください。

### 設定から編集版を作る

Blender 4.3.2、Python、Pillow、NumPy を使います。以下はリポジトリ直下での例です。編集版は新規フォルダに保存します。設定、編集後のモデル、全表情の透過 PNG、検査結果が入ります。ゲームや保存済みのモデルは変更しません。

```sh
dir=asset_sources/portraits/blender-6270
bash "$dir/apply.sh" "$dir/example-samechan.json" ../samechan-edit
# 編集版から通常表情だけゲーム用のパスと形式に変換する
python3 "$dir/prepare.py" ../samechan-ready samechan normal --renders ../samechan-edit
```

Blender で直接調整する場合は、正面のメッシュを選び、Portrait 材質のシェーダーエディターを開きます。共通の `COLORS` を選んで Tab で入り、各色と強さ（0～1）を指定します。`FACE` の eyeL、eyeR、browL、browR、mouth は、X が右方向、Y が下方向の移動量、Z が縦の伸縮です。初期値はすべて0です。ソリッド表示は編集前の絵なので、F12 で確認します。

### 検査の範囲

`apply.sh` と `prepare.py --renders` は、指定した色と顔の範囲の外で変化した画素や、透明度の変化が1画素でもあればエラーで終了します。[検査結果](qa-edit.csv) は初期状態161点、編集例161点、サメちゃんの通常表情で各操作を単独で試した10点です。再検査はこのディレクトリで実行します。

```sh
blender -t 4 -b --factory-startup --python-exit-code 1 -P scripts/probe.py --
python3 scripts/check_edits.py
```

[マスク](masks) は R に色の区分、G に顔の部位、B に移動の強さを記録したデータです。未指定は0です。[顔のガイド](maps/faceA.json) は faceA～C の3ファイルに分かれ、原寸で中心座標、横と縦の半径、角度を指定します。色の範囲は形状、元絵の色、ガイドから推定します。髪とフード、肌と服など境界の誤判定は検査で拾えません。顔も元絵の一部を伸縮するため、細い線の歪みや色残りを等倍で確認してください。

## 採用したい画像を取り出す

Git LFS で対象の候補と元絵を取得します。以下はリポジトリ直下から実行します。画像の準備には Python 3.10 以降と Pillow が必要です。Blender は不要です。

```sh
dir=asset_sources/portraits/blender-6270
# サメちゃんの通常表情だけを新規フォルダに出力
python3 "$dir/prepare.py" ../samechan-preview samechan normal
# つむぎの追加衣装をまとめて出力
python3 "$dir/prepare.py" ../tsumugi-preview tsumugi
# 全161点を出力
python3 "$dir/prepare.py" ../portrait-preview all
```

- 出力先はリポジトリの外にある未作成のフォルダを指定します。元絵の SHA-256 が制作時と異なる場合は停止します。Git LFS の取得状況と元絵の変更履歴を確認してください。
- 143点は縦表示が直接読む手描き版のパスに合わせて可逆 WebP を書き出します。洞吹 陣の `ayatori → saku`、黒羅雨℃の `kuraudo → rei` も一覧のパスに従います。
- つむぎ11点、てつこ5点、りお2点は元PNGと [本編の変換処理](../../../remake/tools/build_images.py) で作った配信用 WebP を対で書き出します。全体では179ファイルになります。
- 本編への反映時は新しいブランチで、出力フォルダの中身を同じ相対パスへコピーします。対象の PNG と WebP を揃えてください。既存名を維持するので登録の追加は不要です。縦390×844で該当表情を確認し、差分を確認してから採用します。元に戻す場合は差し替えコミットを revert します。

## 編集・再生成

Blender 4.3.2 で対象のファイルを開き、右上のシーン一覧で表情を選びます。F12 で正面をレンダーします。画像はファイルに格納済みです。Cycles 正投影、896×1200、RGBA の設定を保ち、編集版を保存する場合は対応する PNG も更新してください。

正面用のレリーフです。部位別の輪郭と厚みを持たせ、元絵を Front UV に投影して面の向きで陰影を付けました。Palette235 は補助の頂点色です。裏面や重なりは推定で、横から見ると継ぎ目が現れます。共通リグはありません。前回のモデルから編集を継承したものではなく、当時の記録と元絵から再制作しました。

造形を再計算する場合だけ、別の Python 環境で次を実行します。元絵の SHA-256 を照合し、リポジトリの隣に新しい作業フォルダを作ります。保存済みのモデルは上書きしません。人物IDを省略すると全員が対象です。編集機能を組み込む前のモデルを base-models に、機能を組み込んだモデルを models に出力します。マスクの区分を変えた場合は、全員分の再生成後に作業フォルダで `python3 scripts/areas.py` を実行し、調整画面用の areas.json も更新します。

```sh
dir=asset_sources/portraits/blender-6270
python3 -m pip install -r "$dir/requirements.txt"
bash "$dir/rebuild.sh" samechan
```

[ガイド](maps)の group ファイルには人物と表情ごとに部位名、前後位置、厚み、軸の座標と半径を記録しています。224×300の座標系で、重なる箇所は先の部位が優先されます。phase.json は輪郭の継ぎ目にサンプル点が来るのを避けるための1画素未満のカメラ補正です。
