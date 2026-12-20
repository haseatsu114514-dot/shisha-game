# 勝者発表の顔ドット絵（#5374）

第1〜4章の大会と一台勝負の結果発表で、ライバル12人にだけ使う。はじめとパッキーには通常の顔絵を表示する。

縦画面の顔絵（`assets/ui/face_icons/new/`）をもとに、OpenAI の画像生成でルーレット用に描き起こした。`kuraudo` は `rei`、`ayatori` は `saku`、`dr_charcoal` は `dr_kemuri` の顔絵を参照した。

- `players.png` は初版の原画。先頭のはじめと、描き直した2人を除く10人を書き出す。
- `ayatori-dr_charcoal.png` は洞吹陣（左）とチャコール博士（右）の原画。小さいマスでも区別できるよう、陣は明るい茶髪で正面寄りの笑顔、博士は濃い茶髪で右向きにした。

## ゲーム用PNGの書き出し

リポジトリのルートで Bash と ImageMagick 7 を使う。`-` は飛ばすマスを示す。

```bash
export_faces() {
  local source=$1 size=$2 stride=$3 cols=$4 i=0 id
  shift 4
  for id in "$@"; do
    if [[ $id != - ]]; then
      magick "asset_sources/ui/winner-roulette/$source.png" \
        -crop "${size}x${size}+$((i%cols*stride))+$((i/cols*stride))" +repage \
        -define filter:blur=0.65 -filter Box -resize 64x64 -strip "remake/img/ui/winner-roulette/$id.png"
    fi
    i=$((i+1))
  done
}
export_faces players 323 324 5 - naru adam minto ageha kumicho kuraudo - steve volk sheikh master_hookah
export_faces ayatori-dr_charcoal 362 362 2 ayatori dr_charcoal
```
