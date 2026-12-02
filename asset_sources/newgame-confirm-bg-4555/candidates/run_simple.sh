#!/bin/bash
cd "$(dirname "$0")"
for n in p01_flat p02_riso p03_linocut p04_oneline p05_gouache p06_papercut p07_chalk p08_midcentury p09_pencil p10_tinydot; do
  (python3 gen.py $n --model gpt-image-2.6-sunburst --size 1152x2048 --style _style_simple >/dev/null 2>&1 || echo FAIL $n) &
done
wait; echo done
