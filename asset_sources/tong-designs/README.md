# 着せ替え用のトング

標準と着せ替え11色の全体像を、持ち物で見比べられる。着せ替えのトングは片腕をミリ単位で設計し、二本を曲げたばね板でつないでいる。持ち物、はじめの手元、炭をつかむ瞬間で同じ造形を使う。

| デザイン | モチーフ | 持ち物の全体像 |
| --- | --- | --- |
| 標準 | 吊り輪、波形の銀の先端 | ![標準](../../remake/img/tongs/silver.webp) |
| 夜藤 | 三日月と星座 | ![夜藤](../../remake/img/tongs/lilac.webp) |
| 白桃 | 紅白の桜と金のおしべ | ![白桃](../../remake/img/tongs/peach.webp) |
| 柚葉 | 柚子の輪切り、金の葉脈 | ![柚葉](../../remake/img/tongs/mint.webp) |
| 蜜柑 | 車の吸気口、白いライン | ![蜜柑](../../remake/img/tongs/orange.webp) |
| 宵藍 | 銀の波頭、泡を描く真珠 | ![宵藍](../../remake/img/tongs/azure.webp) |
| 若草 | 若竹の節、笹の葉 | ![若草](../../remake/img/tongs/lime.webp) |
| 砂金 | 透かし窓の歯車、青い軸受け | ![砂金](../../remake/img/tongs/gold.webp) |
| 孔雀 | 扇形の尾羽、青い七宝 | ![孔雀](../../remake/img/tongs/cyan.webp) |
| 紅玉 | 赤い革のループ、大粒の石 | ![紅玉](../../remake/img/tongs/ruby.webp) |
| 極光 | 虹色のチタン、風切羽の透かし | ![極光](../../remake/img/tongs/aurora.webp) |
| 黒弦 | 弓と弦、ブラックウォールナットの握り | ![黒弦](../../remake/img/tongs/kokugen.webp) |

## 再生成

Blender 4.3 の Cycles を使用する。リポジトリのルートで実行する。

```sh
# 着せ替えの全11色
blender -b -t 4 --python-exit-code 1 -P asset_sources/tong-designs/render.py -- remake/img

# 標準の銀のみ
blender -b -t 4 --python-exit-code 1 -P asset_sources/blender-rigs/coal_tongs.py -- remake/img/ui/vertical-craft

# マイシーシャ用の卓上全12本（標準を含む）
blender -b -t 4 --python-exit-code 1 -P asset_sources/tong-designs/table.py -- remake/img/tongs/table
```

[render.py](render.py) は末尾に `aurora ruby` のように ID を並べると対象を絞れる。試作時は出力先を別のディレクトリにし、環境変数 `SAMPLES=8` で短縮できる。`BLEND_OUT` にディレクトリを指定すると全体像のシーンも .blend で保存する。

| 環境変数 | 出力先（remake/img 以下） | 用途 |
| --- | --- | --- |
| `POSE=product` | `tongs/<id>.webp` | 持ち物とトング専用の景品札。1280×456。 |
| `POSE=held` | `ui/vertical-craft/craft-coal-tongs-<id>.webp` | はじめの立ち絵と指の間に重ねる。原画に合うよう800×1200の余白を残す。 |
| `POSE=jaw` | `tongs/jaws/<id>.webp` | 開閉する片腕。256×64 mm の範囲を512×128で出力し、[heat-tongs.js](../../remake/js/looks/vertical/craft/heat-tongs.js) で両側に使う。 |

`POSE` を省略すると3種類をまとめて生成する。標準の [coal_tongs.py](../blender-rigs/coal_tongs.py) は元絵の波形を保つため別のモデルを使い、全体像と立ち絵用だけを生成する。標準で炭をつかむときは従来のステンレスの SVG を使う。

## マイシーシャの卓上

[table.py](table.py) は同じ原型を卓に寝かせ、台の撮影用の照明と俯角10度の正射影カメラを使う。長さ約24cm（紅玉は革ひも込み約27cm）のトングを卓上で26度斜めに向け、卓に触れる部分の影を透過画像に含める。出力は1本につき幅32cm・高さ9cmの範囲を収めた704×198のWebP。[撮影画面](../../remake/js/looks/vertical/shisha-photo.js)では台と同じ縮尺で配置する。末尾に `silver ruby` などのIDを付けると指定した種類だけを撮影できる。
