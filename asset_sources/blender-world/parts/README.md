# 背景の部分合成

`Background-Parts.zip` にある4点の編集用シーンと、ここにある制作スクリプトで背景の一部分を作ります。ゲーム内では透過WebPを12枚使います。原画自体は変更していません。

| 原本 | 映る場所と切り替え |
| --- | --- |
| home.blend | はじめの自室。鉢植え、マグ、手帳、ペンをローテーブルに置きます。DayとNightの2シーンで光を切り替えます。曇天や雨天は小物が描かれた原画を維持します。所持している台は小物の手前です。 |
| gauges.blend | 鉄の煙。青い文字盤は外気、右隣の赤い針は湿度です。通常は51%、雨の日の訪問回は68%に合わせます。計測をやめる交流回は計器の上に布を掛けます。 |
| disco.blend | クラブSEAM。鏡の小片と照明を設置して回転させた24コマを、毎秒16コマで繰り返します。 |
| noodles.blend | ひよりとの夜食。カウンターに合わせて丼を浅い角度で撮影し、白と朱の器で具とレンゲの向きを変えます。帰り際に器を食後のものに変えます。湯気は既存の透過素材を流用します。 |

## 配置と動き

`remake/js/looks/vertical/background-details.js` に背景ごとの基準寸法と合成座標を記載しています。元の絵を縦に切り抜く時と同じ倍率を使います。ドット絵と写真の背景には重ねません。針とミラーボールの動き、湯気は `remake/css/look-vertical.css` にあり、動きを減らす設定に従います。

湿度計の針は回転の中心を画像の中央にそろえて出力し、画面上で角度を変えます。雨の日の来店は `ch3_outing_volk_visit_b`、布を掛ける場面は `ch3_volk_bond_finale` です。食後の切り替えは `lover_hiyori_lv2` の13、14行目（0始まり）を使います。台本を編集するときは `dialogue-background.js` も確認してください。

## 再制作

Python 3.11、公式版 bpy 4.3.0、OpenImageDenoise、ImageMagick 7を使用します。計器を作る際は Linux の DejaVu Sans Bold を使います。フォントは原本に同梱し、利用条件はアーカイブ内の DejaVu-LICENSE.txt に記載しました。

4本の Python ファイルを新しい作業フォルダにコピーして実行してください。同じ場所に出力するため、手で編集した .blend は別途保管してください。

```sh
python -m pip install bpy==4.3.0 numpy==1.26.4
python home.py
python gauges.py
python disco.py
python noodles.py
```

計器のWebPは `web/`、ほかのWebPはスクリプトと同じ場所に出力されます。ミラーボールの中間ファイルは `frames/` です。台本と背景に合わせた4点の原本は、ゲーム本体の配信ファイルには含まれません。
