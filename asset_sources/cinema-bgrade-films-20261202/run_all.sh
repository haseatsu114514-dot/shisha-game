#!/bin/bash
# 作品ごとに1枚目を描き、その絵を参考に残り2枚を描く（人物・小道具・画風をそろえる）。作品どうしは並列。
cd "$(dirname "$0")"
film() {
  local first=$1; shift; local sfx=""
  case $first in hose_*|champ_*) sfx="_hookah";; esac
  python3 gen.py film_$first --model gpt-image-2.6-sunburst --size 2048x1152 --style _style_film$sfx >/dev/null || { echo "FAIL $first"; return; }
  for s in "$@"; do
    python3 gen.py film_$s --model gpt-image-2.6-sunburst --size 2048x1152 --style _style_film_ref$sfx --edit originals/film_${first}_01.png >/dev/null || echo "FAIL $s"
  done
  echo "done $first"
}
film kungfu_alley kungfu_burst kungfu_lid &
film mascot_threat mascot_slip mascot_milk &
film sandshark_dune sandshark_camel sandshark_cart &
film zombie_kick zombie_coins zombie_bow &
film hose_pull hose_wrestle hose_receipt &
film onsen_fin onsen_soak onsen_cucumber &
film catfish_rise catfish_window catfish_bow &
film champ_ring champ_clash champ_water &
wait
