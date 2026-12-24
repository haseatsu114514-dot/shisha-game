# 水煙前線　人物の持ち物と店の道具

Blender 4.3 の Cycles で制作した静物画 17 点。縦横比は横 4、縦 5。劇中で使う寄りの画面です。窓の影と金色の反射光を重ね、金属の曇りや革の擦れ、木目を描いています。絵に描いた数値や品名は小道具の意匠です。セーブデータや獲得状況は絵に含めません。

| ファイル名 | 造形 |
|---|---|
| tsumugi | 焦げとひびがある横長のタブレット、ペン、夜の街に描いた煙の尾の猫 |
| adam | リンゴの香水瓶と手押しのゴム球、ダブルアップル 10 缶を並べた EDEN の棚 |
| minto | 旧喫茶店の色あせたコーヒーカップ柄のコースター、コーヒー、スプーン、ミント |
| naru | 菓子のレシピ帳、使い込んだ計量スプーン 3 本 |
| sumi | 木製の道具箱、銀メダルと大会の半券 |
| ageha | デコレーションした折りたたみ携帯とクマのチャーム |
| volk | 温湿度計、フィールドノート、ペン |
| steve | キッチンタイマーと手書き風のレシピカード |
| robot | SHISHA-9000 の光学センサー、配線、アクチュエーター、冷却部 |
| mouthpieces | 仕切りのあるマウスピースケース |
| equipment | 機材のアタッシュケース |
| journal | はじめの革の手帳 |
| trophies | 大会カップとメダル |
| pass | ネックストラップ付き出場証 |
| cards | EDEN、tonari、MELTY PUFF のショップカード |
| samples | フレーバーのサンプル瓶と陳列台 |
| receipt | 卓番号入りの会計伝票とクリップボード |

ケース 2 点は正射影。内寸は画像の横 10〜90%、縦 10〜90%。マウスピース用は 4 列 5 段、機材用は 2 列 2 段で、各枠の中央に装備の絵を重ねます。表示中に画像の上下左右を切り落とすと重ね位置がずれます。

## 再制作

公式版 bpy 4.3.0 と Cycles の OpenImageDenoise を使っています。光源、材質、被写界深度、ノイズ除去の設定をそれぞれの原本に保存しました。編集用の `source/*.blend` では、文字はすべて曲線に変換してあります。文字列を変更する場合は `keepsakes.py` の各場面の関数を編集します。生成時は Linux の DejaVu Sans、Serif、Sans Mono と URW Base35 の Z003 を使用し、見つからない場合は Blender の内蔵フォントに替わります。

このフォルダで Python 3.11 の環境から実行します。出力先を別にすると、手元で編集した原本を残して比較できます。次の設定で今回の書き出しサイズとサンプル数を再現できます。

```sh
python -m pip install bpy==4.3.0
export ART_OUT="$PWD/build"
ART_SIZE=640 ART_SAMPLES=5 python keepsakes.py -- tsumugi adam minto pass journal naru samples
ART_SIZE=720 ART_SAMPLES=7 python keepsakes.py -- equipment mouthpieces volk robot steve trophies sumi receipt ageha cards
python finish.py
```

`ART_OUT/source` が編集用、`ART_OUT/web` がゲーム用の WebP です。`ART_OUT` を省略すると、このフォルダに書き出します。全点を同じ設定で作るには `python keepsakes.py` を実行します。初期値は横 720 px、縦 900 px、7 サンプルです。試し刷りには `ART_SIZE=320 ART_SAMPLES=3`、原本だけを書き出すときは `ART_NO_RENDER=1` を指定します。

`python finish.py` は原本と画像を開いてカメラ、ラベルの曲線化、寸法とファイル形式を確認します。手作業で調整した原本から絵をもう一度書き出す場合は `python finish.py --render tsumugi adam` のように場面名を指定します。場面名を省略すると全件を処理します。
