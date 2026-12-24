# シリーズの台

[トング](../tong-designs/README.md)・[ホース](../hose-designs/README.md)と同じ意匠を、ステムとガラスの両方に使用。
持ち物の「シーシャ用品」から台の外観を単独で選んだり、入手済みの部位をまとめて装備したりできる。
自分の台と大会の支給台が対象。店の台と借りた卓上台は元の外観を保つ。

| 白桃 | 若草 | 砂金 |
| --- | --- | --- |
| ![白桃](../../remake/img/ui/served/bare_stand_custom_peach.webp) | ![若草](../../remake/img/ui/served/bare_stand_custom_lime.webp) | ![砂金](../../remake/img/ui/served/bare_stand_custom_gold.webp) |
| 夜藤 | 宵藍 | 孔雀 |
| ![夜藤](../../remake/img/ui/served/bare_stand_custom_lilac.webp) | ![宵藍](../../remake/img/ui/served/bare_stand_custom_azure.webp) | ![孔雀](../../remake/img/ui/served/bare_stand_custom_cyan.webp) |
| 極光 | 紅玉 | 黒宵（漆夜） |
| ![極光](../../remake/img/ui/served/bare_stand_custom_aurora.webp) | ![紅玉](../../remake/img/ui/served/bare_stand_custom_ruby.webp) | ![漆夜](../../remake/img/ui/served/bare_stand_custom_shitsuya.webp) |

## 造形の記録

参照した実写は siryou の stand-russian-05 と stand-russian-01（高さ、皿とポートの位置）、
stand-glassBase-smoke-01 と stand-russian-crystal-01（吹きガラスの厚み）、
hose-silicone-handle-01（握りとホース）。形状と意匠は Blender 上で作成。
docs/shisha_reference.md §4 の確認項目は下記の通り。全9種 × 5場面に適用する。

| ID | 台の型と意匠 |
| --- | --- |
| lilac 夜藤 | 銀の三日月、四芒星、薄紫のガラス |
| azure 宵藍 | 藍の波、銀の波頭と真珠、泡色のガラス |
| ruby 紅玉 | 金の爪留めと赤いカット石、王冠の飾り |
| aurora 極光 | 陽極酸化チタンを模した多色の風切羽 |
| cyan 孔雀 | 七宝の目玉模様を扇状に並べた尾羽 |
| shitsuya 黒宵「漆夜」 | 黒漆の稜線、深紅の下地と細い真鍮環 |
| peach 白桃 | 紅白の桜、花びら、淡い桃色のガラス |
| lime 若草 | 節と笹の葉、若竹色のガラス |
| gold 砂金 | 透かしの歯車、青い軸受け、琥珀色のガラス |

```
人物      なし
場面      準備中（bare 未装着、water 水入れ）、完成（served 卓上、held 吸引中、tray 炭調整）
台の型    日本のバーのステンレス台。細い芯、皿まで51 cm、広いガラス底。water はガラスと受け口のみ
HMD       準備中はなし。完成時のハガルとHMDは既存の装備レイヤーで合成
炭        準備中はなし。完成時は選択したHMD内の既存レイヤーで表現
ホース    完成時は右のポートから奥に垂れ、左手前に回る黒い一本。held は画面外の手元へ。bare・water・tray には描かない
吸い口    served は銀の軸と黒い握り。個別のチップとハンドルはゲーム側で重ねる
構図      正射影。正面10度俯瞰、tray は32度の皿拡大。透過背景、煙なし。水入れの水面は別レイヤー
```

## 再生成

Blender 4.3 の Cycles で描画し、同じディレクトリの denoise.py で仕上げる。
リポジトリ直下で実行。Blender の引数の末尾に ID を並べると対象を絞れる。
`RIG_VIEWS=bare,water` のように場面も指定できる。tray は水面用の透過処理を省く。
投影は特注台に合わせたまま解像度を抑え、透明背景で WebP に書き出す。

```sh
work=$(mktemp -d)
src=asset_sources/blender-rigs
blender -b -t 4 --python-exit-code 1 -P "$src/series.py" -- "$work/raw"
mkdir "$work/trays"
mv "$work/raw"/tray_*.png "$work/trays/"
python3 "$src/denoise.py" "$work/raw" "$work/frames" --glass
python3 "$src/denoise.py" "$work/trays" "$work/frames"
for file in "$work/frames"/*.png; do
  ffmpeg -loglevel error -y -i "$file" -c:v libwebp -quality 95 -compression_level 4 \
    "remake/img/ui/served/$(basename "$file" .png).webp"
done
```
