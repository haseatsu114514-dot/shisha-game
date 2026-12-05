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

- `08〜10` にタヌキッシュ・アマバースト・ロートスの単体を入れています。タヌキッシュは外径約7.8cmの筒で、段付きの下口がアルミを巻いたハガルの縁にかぶさります。アマバーストの受け皿と蓋には赤銅色の炎形グリップ、ロートスの蓋には曲がった3つの通気口と低い円形の調整プレートがあります。
- `11 ファンネル｜アルミ＋タヌキッシュ` と `12 ストレート｜アルミ＋アマバースト` に、口に張って縁へ折り込んだアルミを入れています。`13 シリコン｜ロートス直載せ` はハガルの段付きリムにロートスが直接載る構成です。
- アルミ・器・熱管理器・炭は編集用に分かれています。熱管理器は単体シーンの部品を組み合わせシーンでも参照するので、単体を調整すると組み上がった状態にも反映されます。

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/build-heat-management.py -- /tmp/craft-hmd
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
