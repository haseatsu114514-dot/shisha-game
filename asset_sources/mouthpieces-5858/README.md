# マウスピース　｜　シーシャゲーム #5858

## 交流の贈り物（選定用の試作、19人・各2本）

### 画像で選定する

[選定画面一式](Bond-Selection.zip) を展開して `index.html` を開くと、キャラごとに2本を比較できます。画像を押すと拡大し、全体・吸い出し・口から離した時を切り替えられます。各案について「採用」「不採用」「作り直し」を選びます。「取消」で未選定に戻せます。修正メモは判定を変えても残ります。

選定結果はブラウザ内に保存します。「結果を見る」から「保存」でJSONをダウンロードし、別のブラウザで「読込」できます。「全結果をコピー」は判定とメモを全38案分まとめてコピーします。ゲームのセーブや [選定表 #5922](https://github.com/haseatsu114514-dot/shisha-game/issues/5922) は自動更新しません。

ローカルファイルの表示・保存に制限がある場合は、展開先で `python3 -m http.server 8934 --bind 127.0.0.1` を実行し、ブラウザで `http://127.0.0.1:8934/` を開いてください。編集時は [画面のソース](source/bond-selection.html) を展開先の `index.html` にコピーし、`data.js`、`art/`、`faces/`、`pose/`、`collection.mp4` と一緒に再圧縮します。選定データは配布物に含めません。

### 本編の試作と素材

[前半10人](Bond-1.jpg) と [後半9人](Bond-2.jpg) に各人物の二本を並べました。試作では好感度5の締めくくりを最後まで読むと、両方を入手します。見た目だけの着せ替えで、現在の装着は変えません。以前の贈り物の専用ハガルを所持している場合もその人の二本が選べます。

[本編の受け取り画面](Bond-Presentation.jpg) と [比較動画（57秒）](Bond-Preview.mp4) で見え方を確認できます。動画はキャラごとに上が単体、下が本編の吸い出しと口を離した時の拡大です。[Blender ファイル一式](Bond-Models.zip) を展開すると、単体と装着版で各38本を編集できます。番号01・02がスミさんのA・B、37・38がひよりのA・Bです。

再生成にはこのフォルダを別名で隣に複製し、複製先で下記の手順の前に `export COLLECTION=bond` を実行します。B賞専用の `node source/catalog.mjs` と `node source/handle-sheet.mjs` は省きます。モデル名の末尾の a と b はそれぞれ一覧の A と B に対応します。どちらのシリーズも同じ銀軸と長さ32 mmの黒ゴムを使います。

## くじのB賞（20種類）

吸い口の形が異なる20種類です。下部は全種共通の無地の黒いシリコンゴムです。銀色のハンドル先端にゴムをかぶせます。ゲーム用の見た目を比較するモデルで、実物での適合は検証していません。

## 形のバリエーション

色を隠しても区別できるように、15種類の上部を立体で作り直しました。01・06・11・14・20 は従来の形です。全種とも吸い口の中心、通り穴、ゴムと銀軸の接続位置は共通です。スキンのIDと名前を維持しているため、既に装着中のものも同じIDで新しい絵になります。

| 番号 | 造形 |
| --- | --- |
| 02〜05 | 猫のフロート、葉の付いた柚子の輪切り、群生する結晶、種とヘタのある苺 |
| 07〜10 | 耳付きのロボット、尾翼付きのロケット、羽のある機械蜂、軸の外を回るらせん |
| 12・13・15 | 笹と竹にしがみつくパンダ、両側に持ち手のある紅葉の提灯、螺鈿の扇 |
| 16〜19 | 羽を広げた孔雀、六枝の雪の結晶、アーチ付きの王冠、尾を伸ばした蝶 |

形の調査では [Dr.Shisha](https://drshisha.jp/products/drshisha-original-mouse-piece) の細い口元とゴムの比率、[UPTAIL](https://shisha.jp/view/item/000000002602) の開いた縁とくびれ、[RASEN](https://www.shisha-mart.com/product/4971) の螺旋と肩の膨らみ、[立体成形の例](https://5starhookah.com/products/3-d-printed-mouth-tips) の吸い口と飾りの位置関係を確認しました。商品写真やロゴは素材に使っていません。

## ゲームでの入手と装備

B賞を引くと、従来の景品に加えて未入手のマウスピースを1種類ずつ獲得します。[くじの設定](../../data/kuji.json) の各 bMouthpieces が入手順です。残りの玉の順番・補充時の景品の入れ替えはそのままです。引き途中の箱にも適用し、補充や周回後も所持済みの分は配りません。

| くじ | 一覧の番号 |
| --- | --- |
| 本店のシーシャくじ | 01〜05 |
| 柚ヶ谷店の機材くじ | 06〜08 |
| 東京店の上級機材くじ | 09〜11 |
| ドバイ店の特注台くじ | 12〜17 |
| 第5章の本店の限定台くじ | 18〜20 |

「持ち物 → シーシャ用品 → 着せ替え」から選択できます。標準に戻しても所持品は残ります。ホースやトングの色は独立して選べます。吸い出し、提供、家シーシャの見た目だけが変わります。

## 見比べ方

[全20案の一覧](Catalog.jpg) と [ハンドルに装着した一覧](Mounted.jpg) で形を確認できます。本編の[吸い出し表示](../../remake/js/looks/vertical/craft/mouthpiece.js)で試着時の合成処理を使用しています。以下の Blender ファイルや透過素材は、このフォルダのスクリプトから生成できます。

- **Catalog.png** でマウスピース全体、**Mounted.png** で装着状態を確認できます。
- **Mouthpieces.blend** には各案の上部、口金、ゴムを収録しています。
- **Mounted.blend** では全20案を銀の軸に装着し、グリップ、ホースアダプター、ホースの一部を追加しています。各案の Handle + hose を非表示にするとマウスピースだけを確認できます。
- **png/** は一覧用、**side/** は吸い出し用、**rest/** は口から離したときの透過画像です。離したときは穴が少し見える角度で別にレンダリングしました。
- **home/** は家シーシャの手元用です。筒の中心と高さはそのままに、左右の飾りが収まるように横幅を 216 px に広げました。
- **render-preview.json** に透過画像の左上基準の座標を記載しました。口側が end、上下の継ぎ目が joint、ゴムの下端が connection です。

## 吸い出しの位置合わせ

縦画面の原画は 798 × 1200 px です。次の座標は試着動画で使った位置です。金属の軸と口側の中心を通る直線に沿って装着します。

| ポーズ | 口側 | 継ぎ目 | ゴム下端の中心 | 縦方向の傾き |
| --- | --- | --- | --- | --- |
| 吸い出し | 440.50, 351.20 | 467.45, 393.70 | 492.52, 433.23 | 約32.4° |
| 口を離す | 532.10, 374.00 | 554.91, 415.10 | 576.13, 453.33 | 約29.0° |

標準の黒い吸い口は、スキン装着中だけマスクします。ゴムの下端は銀の筒の輪郭より少し太くし、筒の手前に重ねて接触する部分に影を落とします。煙の発生位置は口元のままです。

## Blender で編集する

Blender 4.3.2 で作成しました。「00」は一覧シーンです。シーン選択で各番号を開き、テンキー 0 でカメラ表示、F12 でレンダリングできます。ソリッド表示は簡易色です。Shift + Alt + Z でオーバーレイを切り替えられます。全体を動かす際は番号付きの親 Empty を選択します。共通のマテリアルや装着図のハンドルはデータを共有しています。案ごとに変更する場合は先に複製してください。

1 BU は 1 cm です。上下の継ぎ目が原点です。上部は Z 0 から +3.44、長さ 32 mm のゴムは Z −3.20 から 0 で、全長は 66.4 mm です。内側には半径 3.4 mm の通り穴があります。銀軸はゴムの下端から 27.6 mm 入ります。ホースは接続部の見本として途中で切ってあります。

## 素材を再生成する場合

このフォルダで実行します。出力は上書きされるため、編集済みの .blend ファイルは別に保存してください。

```sh
MODE=blend blender -b -t 4 --python-exit-code 1 -P source/build.py
blender -b Mouthpieces.blend --python-exit-code 1 -P source/check.py
MOUNT_SAMPLES=6 blender -b -t 4 --python-exit-code 1 -P source/mounted.py
blender -b Mounted.blend --python-exit-code 1 -P source/check.py
MODE=portrait SAMPLES=12 blender -b -t 4 --python-exit-code 1 -P source/build.py
MODE=side blender -b -t 4 --python-exit-code 1 -P source/build.py
MODE=rest blender -b -t 4 --python-exit-code 1 -P source/build.py
bash source/polish.sh renders/*.png
TARGET=side bash source/polish.sh raw-side/*.png
TARGET=rest bash source/polish.sh raw-rest/*.png
TARGET=polished bash source/polish.sh handles-raw.png
node source/catalog.mjs
node source/handle-sheet.mjs
python source/validate.py
bash source/web.sh
blender -b Mounted.blend -t 4 --python-exit-code 1 -P source/home.py
TARGET=home-clean bash source/polish.sh home-raw/*.png
mkdir -p ../../remake/img/mouthpieces/home
mogrify -path ../../remake/img/mouthpieces/home -format webp -quality 94 -define webp:method=6 home-clean/*.png
```

後処理は ImageMagick の convert と Intel Open Image Denoise 2.x の oidnDenoise、図鑑の生成は Node.js、Inkscape、Noto Sans CJK JP、Noto Serif CJK JP、Noto Sans、Noto Serif Display を使います。画像の検査には Python と Pillow が必要です。
