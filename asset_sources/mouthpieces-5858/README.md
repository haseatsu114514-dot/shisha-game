# マウスピース試着　｜　シーシャゲーム #5858

吸い口の形が異なる20案です。下部は全種共通の無地の黒いシリコンゴムです。銀色のハンドル先端にゴムをかぶせます。ゲーム用の見た目を比較するモデルで、実物での適合は検証していません。

## 見比べ方

[全20案の一覧](Catalog.jpg) と [ハンドルに装着した一覧](Mounted.jpg) で形を確認できます。比較用のモジュールと組み込み方は [comparison](comparison/README.md) にあります。以下の Blender ファイルや透過素材は、このフォルダのスクリプトから生成できます。

- **Catalog.png** でマウスピース全体、**Mounted.png** で装着状態を確認できます。
- **Mouthpieces.blend** には各案の上部、口金、ゴムを収録しています。
- **Mounted.blend** では全20案を銀の軸に装着し、グリップ、ホースアダプター、ホースの一部を追加しています。各案の Handle + hose を非表示にするとマウスピースだけを確認できます。
- **png/** は一覧用、**side/** は吸い出し用、**rest/** は口から離したときの透過画像です。離したときは穴が少し見える角度で別にレンダリングしました。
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
```

後処理は ImageMagick の convert と Intel Open Image Denoise 2.x の oidnDenoise、図鑑の生成は Node.js、Inkscape、Noto Sans CJK JP、Noto Serif CJK JP、Noto Sans、Noto Serif Display を使います。画像の検査には Python と Pillow が必要です。
