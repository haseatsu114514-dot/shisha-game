# 第2〜4章の縦画面タイトルと巻頭詩

正規の立ち絵の上半身を参照して OpenAI ImageGen で制作。指示と参照元は `prompts.json`。2章は帽子の後ろを無地に直した版。3章の綾取の服は現行の立ち絵（saku）に合わせた。4章のスミさんは記憶の中の姿。コマは上から2、3、4章。第1・5章の原画は変更しない。

このディレクトリで ImageMagick から本編用 WebP を出す。

```sh
ui=../../../remake/img/ui
for n in 2 3 4; do
  convert "ch$n.png" -resize 1024x1024 -quality 88 "$ui/chapters/ch$n-title-square.webp"
done
convert panels.png -crop 1536x348+0+0 +repage -quality 90 "$ui/poems/poem_ch2.webp"
convert panels.png -crop 1536x317+0+361 +repage -quality 90 "$ui/poems/poem_ch3.webp"
convert panels.png -crop 1536x334+0+690 +repage -quality 90 "$ui/poems/poem_ch4.webp"
```
