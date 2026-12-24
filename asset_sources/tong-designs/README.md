# 着せ替え用のトング

各デザインの片側をミリ単位で作り、左右一対にして折り返しを付ける。着せ替え用と炭焼き用で同じ部品を使い、開きと傾きを変えている。

| デザイン | モチーフ | 着せ替えでの全体像 |
| --- | --- | --- |
| 極光 | 虹色のチタン、風切羽の透かし | ![極光](../../remake/img/tongs/aurora.webp) |
| 紅玉 | 赤い革のループ、爪留めを思わせる黒い縁 | ![紅玉](../../remake/img/tongs/ruby.webp) |
| 砂金 | 透かし窓の歯車、青い軸受け | ![砂金](../../remake/img/tongs/gold.webp) |
| 宵藍 | 銀の波頭、泡を描く真珠 | ![宵藍](../../remake/img/tongs/azure.webp) |
| 黒弦 | 弓と弦、ブラックウォールナットの握り | ![黒弦](../../remake/img/tongs/kokugen.webp) |

## 再生成

Blender 4.3 の Cycles を使用する。リポジトリのルートで実行する。

```sh
blender -b -t 4 --python-exit-code 1 -P asset_sources/tong-designs/render.py -- remake/img
```

末尾に `aurora ruby` のように ID を並べると対象を絞れる。試作時は出力先を別のディレクトリにし、環境変数 `SAMPLES=8` で短縮できる。`BLEND_OUT` にディレクトリを指定すると、全体像のシーンも .blend で保存する。

- `tongs/<id>.webp` は着せ替えとトング専用の景品表示に使う全体像。
- `ui/vertical-craft/craft-coal-tongs-<id>.webp` は炭焼きで立ち絵と指の間に重ねる 800×1200 の透過レイヤー。原点を合わせるため余白を残す。

標準と残りの色は [coal_tongs.py](../blender-rigs/coal_tongs.py) で再生成する。[designs.py](designs.py) に登録した色は汎用形の一括生成から外れる。専用の形を追加する場合は、着せ替えの [tongPreview](../../remake/js/looks/vertical/craft/heat-tongs.js) でも同じ ID を指定する。
