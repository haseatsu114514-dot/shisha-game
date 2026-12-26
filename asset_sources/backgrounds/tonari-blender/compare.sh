#!/bin/bash
set -eu
T=$(realpath "$1")
cd "$(dirname "$0")"
mkdir -p evidence
function compare_views {
    local left=$1 right=$2 name=$3 subtitle=$4
    local label1=${5:-旧アニメ版} label2=${6:-Blender 試作}
    local w h error
    w=$(magick identify -format '%w' "$left")
    h=$(magick identify -format '%h' "$left")
    test "$(magick identify -format '%wx%h' "$right")" = "${w}x$h"
    magick -size "$((2*w+44))x$((h+94))" 'xc:#f7f2e8' \
      -font Noto-Serif-CJK-JP-Bold -pointsize 20 -fill '#30221d' -annotate +16+33 'tonari   昼' \
      -font Noto-Sans-CJK-JP -pointsize 14 -fill '#665048' -gravity NorthEast -annotate +16+13 "$subtitle" -gravity NorthWest \
      -stroke '#d3c5ad' -draw "line 16,46 $((2*w+28)),46" -stroke none \
      -font Noto-Sans-CJK-JP-Bold -pointsize 15 -fill '#422d23' -annotate +16+51 "$label1" -annotate +$((w+28))+51 "$label2" \
      "$left" -geometry +16+78 -composite "$right" -geometry +$((w+28))+78 -composite -strip "PNG24:evidence/$name.png"
    error=$(magick "evidence/$name.png" -crop "${w}x${h}+16+78" +repage "$left" -metric AE -compare -format "%[distortion]\n" info:)
    test "$error" = 0
    error=$(magick "evidence/$name.png" -crop "${w}x${h}+$((w+28))+78" +repage "$right" -metric AE -compare -format "%[distortion]\n" info:)
    test "$error" = 0
}
magick ../../../remake/img/backgrounds/bg_tonari_inside_day.webp -crop 720x940+476+0 +repage "$T/trace.png"
compare_views "$T/trace.png" render/tonari-day.webp full "縦原寸　720 × 940"
node measure.cjs "$T/trace.png" render/tonari-day.webp 720
for w in 390 320; do
    if [ "$w" = 390 ]; then h=844; else h=568; fi
    for scene in background opening sumi; do
        case $scene in
          background) title=背景の表示範囲;;
          opening) title=会話の冒頭;;
          sumi) title=スミさんの立ち絵;;
        esac
        n="$scene-$w"
        compare_views "$T/official/$n.png" "$T/pilot/$n.png" "$n" "$title　$w × $h"
        echo "$n"
        node measure.cjs "$T/official/$n.png" "$T/pilot/$n.png" "$w"
    done
done
if [ -e "$T/anchor/background-390.png" ]; then
  compare_views "$T/anchor/background-390.png" "$T/pilot/background-390.png" style '採用済み背景との対照　390 × 844' 'KEMURIYA　現行' 'tonari　試作'
fi
