# ハガル3タイプの原型

`hagal-bases.blend` に、同じ照明とカメラ角度で見比べるシーンと、各ハガルの単体シーンを収録しています。単体シーンは背景透過でレンダリングできます。

| シーン | 原型 |
|---|---|
| 01 ファンネル | 80feetを参考にした浅い釉薬の器。中央の立ち上がりに1穴 |
| 02 ストレート | コスモボウルのターキッシュ・クラシックを参考にした赤土の器。厚い縁と底の5穴 |
| 03 シリコン | マットなシリコンの一体成形。丸い段付きリムと中央の立ち上がりに1穴 |

色を変えるときは対象のマテリアルの色を調整します。器の外周に柄を入れるときは `Wrap UV` を指定した画像テクスチャを `Optional pattern` の下側の色入力につなぎ、合成量を調整します。原型の外周、器の口、台に差す脚の位置を保てば、制作画面のパーツを同じ位置に重ねられます。

3つの原型は `render-packed.py` で同じ原型に葉を載せて、ふんわり・ノーマル・デンスパックの透過PNGを出力できます。

```sh
blender --background asset_sources/hagal-bases/hagal-bases.blend \
  --python asset_sources/hagal-bases/render-packed.py -- /tmp/hagal-packs
```

ゲームが配信するWebPと絵の外接範囲は、`assets/ui/making` に採用したPNGを入れて `remake/tools/build_manifest.py --making-only` で生成します。

参考写真と構造の確認に使用した資料。ゲーム内の名称は80beatハガルなどの既存名を使います。

- [HookahJohnの80 Feet Bowl](https://hookahjohn.com/blogs/news/ultimateguideforhookahjohnbowls)
- [コスモボウル ターキッシュ・クラシック](https://shop.cloud-jp.net/products/cosmo-bowl-turkish-classic)
- [Shisha Martのシリコンファンネル](https://www.shisha-mart.com/product/1345)
- [AMY Deluxeのシリコンファンネル](https://www.amydeluxe.de/ufo-silikon-set-ufo001-set)
