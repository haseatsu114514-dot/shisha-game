# 本編のフレーバー箱絵（#6360）

#6145 の96種のうち、新しい図柄はドバジ14種、ジビィエール9種、ナイトサイド1種、ONE PAN 1種。残る71種は従来の図柄を使う。販売時期は #6368 で管理する。

## 原画の配置

画像生成で作成した透過PNGを保存。複数点のシートは左上、右上、左下、右下の順。配信用は `remake/img/shop/` 以下の透過512角。ONE PAN は同フォルダのSVGが原本を兼ねる。

| 原画 | 商品ID |
|---|---|
| dobaj-teas | oolong, green_tea, hojicha, matcha |
| dobaj-sweets | butter, brown_sugar, pancake, peanut_butter |
| dobaj-natural | yuzu, cucumber, cactus, sansho |
| dobaj-flower（横2点） | linden_tea, kashmir |
| jibier-yogurt | yogurt（ジビィエールの基準） |
| jibier-almond-maple-lemon-mastic | almond_tofu, maple_syrup, lemon_cake, mastic |
| jibier-osmanthus-bergamot-chocolate-tiramisu | osmanthus, bergamot, white_chocolate, tiramisu |
| nightside-hibiscus-tea | nightside_hibiscus_tea |
| onepan/chili_sauce.svg | chili_sauce |

## 向きと表示範囲

- AHの `af-master/lemon.webp` を基準に、天面と細い右側面が見える向きに統一。512角で正面の四隅は左上から時計回りにおよそ (105,69)、(377,76)、(377,457)、(105,447)。
- ドバジは各商品の正面絵をこの形に投影。天面は `dobaj-geometry.png`、右側面は変更前のコーラを共用し、影は画像に焼き込まない。既存18点には旧在庫用のヘーゼルナッツを含む。ジビィエールは黒と金の配色に、作中独自の子鹿と枝角の飾り枠、味ごとの色のリボンを組み合わせた。両社とも表示範囲は [104, 51, 306, 408]。
- `cherry.png` は既存のレッドチェリーの向きを調整したもの。アフサールの下に登録し、旧NF04の原本と生成物を保つ。表示範囲は [104, 51, 306, 408]。
- 正式品のハイビスカスティーは [101, 50, 310, 413]。ブラストミントとアールグレイは既存の切り出しを維持。ONE PAN の銀箱は既存3種を含め [105, 51, 304, 406]。
