# 勝者発表の顔ドット絵（#5374）

`players.png` は第1〜4章の大会と一台勝負に出る13人の原画。縦画面の顔絵（`assets/ui/face_icons/new/`）を並べ、OpenAI の画像生成でルーレット用に描き起こした。上段左から順に、出場者IDをファイル名にしている。参照した顔絵のうち、`kuraudo` は `rei`、`ayatori` は `saku`、`dr_charcoal` は `dr_kemuri` に対応する。

## ゲーム用PNGの書き出し

リポジトリのルートで Bash と ImageMagick 7 を使う。原画は1619×971で、各マスの幅と高さは323px、間隔は1px。最終行の右2マスは空き。

```bash
i=0
for id in hajime naru adam minto ageha kumicho kuraudo ayatori steve volk sheikh master_hookah dr_charcoal; do
  magick asset_sources/ui/winner-roulette/players.png \
    -crop "323x323+$((i%5*324))+$((i/5*324))" +repage \
    -define filter:blur=0.65 -filter Box -resize 64x64 -strip "remake/img/ui/winner-roulette/$id.png"
  i=$((i+1))
done
```
