# ハガル3タイプの原型

`hagal-bases.blend` に、同じ照明とカメラ角度で見比べるシーンと、各ハガルの単体シーンを収録しています。単体シーンは背景透過でレンダリングできます。詰め方シーンもこの基本形のメッシュを共有しています。

| シーン | 原型 |
|---|---|
| 01 ファンネル | 80feetを参考にした浅い釉薬の器。中央の立ち上がりに1穴 |
| 02 ストレート | コスモボウルのターキッシュ・クラシックを参考にした赤土の器。厚い縁と底の5穴 |
| 03 シリコン | マットなシリコンの一体成形。丸い段付きリムと中央の立ち上がりに1穴 |

色を変えるときは対象のマテリアルの色を調整します。器の外周に柄を入れるときは `Wrap UV` を指定した画像テクスチャを `Optional pattern` の下側の色入力につなぎ、合成量を調整します。原型の外周、器の口、台に差す脚の位置を保てば、制作画面のパーツを同じ位置に重ねられます。

## 刻み葉と詰め方を編集する

- `07 刻み葉｜素材` では刻み葉だけを観察・編集できます。オーナー提供の写真を基準に、赤褐色の葉がシロップでつながる表面と、上から見える細かな葉の折り目を作っています。詰め方によって塊の凹凸と高さが変わります。
- `04 詰め方｜ファンネル`、`05 詰め方｜ストレート`、`06 詰め方｜シリコン` では、Blender上部のビューレイヤーで「空」「ふんわり」「ノーマル」「デンスパック」を切り替えられます。器と葉は別オブジェクトです。
- 刻み葉を選んで **Shading** を開き、`刻み葉｜共通の色・湿り気` ノードグループに入ると、`葉の色` と `湿り気（0〜1）` を調整できます。湿り気は葉の粗さと表面の反射を一緒に変え、個々の葉には色の差と繊維の凹凸があります。

`render-packed.py` は、編集した詰め方シーンから9枚の透過PNGを書き出します。

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/render-packed.py -- /tmp/hagal-packs
```

空の器だけのBlenderプロジェクトに同じ編集シーンを作るには `build-studio.py` を実行します。生成先に別の .blend ファイルを指定します。

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/build-studio.py -- /tmp/craft-studio.blend
```

ゲームが配信するWebPと絵の外接範囲は、`assets/ui/making` に採用したPNGを入れて `remake/tools/build_manifest.py --making-only` で生成します。

## 熱管理器とアルミの組み合わせ

- `08〜10` にタヌキッシュ・アマバースト・ロートスの単体を入れています。タヌキッシュは外径約7.8cm、斜めの縁の両端で高さ約6.0〜7.7cmの研磨ステンレス製の筒です。斜めの口を外に巻き、たぬき印の左右には葉形の通気口と小穴を並べました。段付きの下口がアルミを巻いたハガルの縁にかぶさります。アマバーストは蓋に炎形の通気穴が3つあり、蓋と受け皿に深紅の炎形グリップが付きます。ロートスは蓋の肩を六弁にふくらませ、大小の花びら形の通気口と低い調整プレートを組み合わせています。
- `11 ファンネル｜アルミ＋タヌキッシュ` と `12 ストレート｜アルミ＋アマバースト` に、口に張って縁へ折り込んだアルミを入れています。`13 シリコン｜ロートス直載せ` はハガルの段付きリムにロートスが直接載る構成です。
- アルミ・器・熱管理器・炭は編集用に分かれています。熱管理器は単体シーンの部品を組み合わせシーンでも参照するので、単体を調整すると組み上がった状態にも反映されます。

単体と装着見本の制作記録（`tanukish_lid`・`lotos_hagal` と各 `_set`、上位仕上げは同じ原型）。形と接続は `hmd-turkishLid-bowlFit-01`、`hmd-lotus-kaloud-silver-01`、`hmd-onPhunnel-01`、全体の比率は `stand-russian-03` で確認。提供時の組み合わせは `../blender-rigs/heat.py` に記載。

```
人物    なし
場面    単体は機材選択、装着見本は炭を置く直前
台の型  ステンレスのステムとガラスベースの業務用。台は別レイヤー
HMD     タヌキッシュは80beatにアルミを巻いてかぶせ、ロートスはシリコンに直載せ
炭      なし。提供時に各HMDの内側に入る
ホース  台側の側面ポートからハンドルまで1本。単体と装着見本には写らない
吸い口  なし
構図    単体と装着見本それぞれの正射影カメラを固定。透過で器までを収める
```

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/build-heat-management.py -- /tmp/craft-hmd
```

### タヌキッシュ系の持ち手

本編の持ち手は `tanukish-grip.blend` のC案を使います。通常版は原色、ビッグは琥珀色、金環は深い藍色です。輪郭はラティス、通常色はマテリアルの「地色」と「先端」、上位色は `render-tanukish-grip.py` の `PALETTES` で調整します。

装備・装着見本・提供の正面と俯瞰を作り直すときは、共通原型の書き出し後に持ち手だけを合成します。入力には差し替え前の画像を使います。初回の原画はコミット `b3a0e6494163` の `remake/img/shop/equipment-v2/`、`remake/img/ui/served/`、`remake/img/ui/making/`、`assets/ui/making/` 配下の該当画像です。Git LFS の実体を同じディレクトリ構成で用意してください。

```sh
# Blender 4.3、ImageMagick 7。第1引数は入力ルート、第2引数は別の出力先。
blender -b asset_sources/hagal-bases/tanukish-grip.blend \
  --python-exit-code 1 -P asset_sources/hagal-bases/render-tanukish-grip.py -- original output
```

出力先の `grips/` に透過レイヤー、`assets/` と `remake/` に合成画像ができます。本体・器・炭の色を保つため、各画像の元の画素を使い、WebP は可逆圧縮で保存します。

## 大会台・炭・店の機材

- シーン14と15はショップ・装備・くじに使う上位HMDです。ビッグタヌキッシュは金色の胴に七宝と菱形の象嵌、ロートスプラスは青い金属に金縁を組み合わせています。初期のロートスとシリコンボウルには使い込んだ擦れがあります。
- シーン16の大会公式モデルは、ゲームの採用原画をもとにした銀色のステムと金彩のベル形ガラスです。ガラス、ステム、受け皿の各コレクションを個別に編集できます。
- シーン17と18はフラット炭とキューブ炭です。実物の寸法をもとに底面を25×25mm、高さを15mmと25mmにしました。未着火、縁の着火、全面の赤熱、灰が広がる状態、白い灰の5種類を同じ形から書き出します。全面の赤熱では熱の高い割れ目、暗い炭化面、底側の強い光を別々に調整できます。
- シーン19は金環リッドです。提供用と同じ王冠の刻印を使い、宵藍リッドはこの単体画像をゲーム側で着色します。シーン20の極光ロートスと21の博士の試作HMDは、地金、調整プレート、ゴムの取っ手を別々の材質で描画します。

単体の色違いは `build-tournament-equipment.py` でレンダリングし、512px角の透過WebP（14・15は品質87、19〜21は品質85、いずれもmethod 6）を `remake/img/shop/equipment-v2/` に保存します。`shop-equipment-art.js` の切り抜き範囲はアルファ値が20を超える領域の左端、上端、幅、高さです。

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/build-tournament-equipment.py -- /tmp/tournament-equipment
```

参考写真と構造の確認に使用した資料。ゲーム内の名称は80beatハガルなどの既存名を使います。

- [HookahJohnの80 Feet Bowl](https://hookahjohn.com/blogs/news/ultimateguideforhookahjohnbowls)
- [コスモボウル ターキッシュ・クラシック](https://shop.cloud-jp.net/products/cosmo-bowl-turkish-classic)
- [Shisha Martのシリコンファンネル](https://www.shisha-mart.com/product/1345)
- [AMY Deluxeのシリコンファンネル](https://www.amydeluxe.de/ufo-silikon-set-ufo001-set)
- [CLOUDのFUMARIの葉とシロップの実物写真](https://media.cloud-shisha.com/fumari-flavor-packing/)
- [CLOUDのダブルアップルの葉とボウルを写した取材写真](https://media.cloud-shisha.com/brotalkstudio-yellow/)
- [EGG SHISHAの熱管理器3種の紹介と写真](https://www.official-eggshisha.com/posts/best-shisha-hmd-devices-japan)
- [パイプミュージアムのターキッシュリッドの装着寸法](https://www.pipe-m.com/product/4206)
- [Dr.Shishaのアマボーストの構造と装着写真](https://drshisha.jp/products/amabost)
- [Kaloudのロータス I+の蓋と通気口](https://kaloud.com/collections/prime/products/kaloud-lotus-i-1?variant=39620086464589)
- [Shisha Martの本体・持ち手の材質](https://www.shisha-mart.com/product/4752)

- [KINGCOのフラット・キューブ炭](https://shop.kemuri.site/view/item/000000000026)
- [赤熱したシーシャ炭の実物写真](https://www.tirakita.com/gnj_pipe/gnj_flav_272.shtml)
