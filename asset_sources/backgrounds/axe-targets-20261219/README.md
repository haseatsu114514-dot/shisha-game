# 斧投げの背景の的を、ゲームの的にそろえる（2026-12-19）

オーナー「あと斧投げの背景、的がミニゲームないの者と違う　ちゃんと揃えた的にして」（台帳 MGX06）。

背景の絵に描かれていた的は、黒い輪と赤い中心だけのただの同心円だった。ゲームの中の的（`remake/js/axe-rush/board.js`：1〜4点の輪と数字、5つの赤、四隅の青のキルショット）と同じ図柄に描き替えた。新しく絵を生成せず、元の絵の木目・金網・柱・照明はそのまま残してある。

## 直した絵

| 絵 | 写っている所 | 直し方 |
|---|---|---|
| `remake/axe-rush/lane.webp` | 斧投げの試合の画面とタイトル（AXE RUSH）の、左右の隣のレーンの的 | 古い輪を消し、ゲームの的を同じ大きさ（1単位＝128px。本編の板と同じ）で描く。左は「LANE 01」、右は「LANE 03」 |
| `remake/img/backgrounds/bg_axe_lounge_night.webp` | 斧投げBar の受付・会話の背景の、奥の2つの的 | 右の正面の板は板の幅から1単位＝74px、左の金網の奥の的は1単位＝64px。遠い的ほど薄い元の絵の濃さに合わせる |
| `remake/axe-rush/menu.webp`・`aim.webp`・`hit2.webp` | タイトルの EXTRA の斧投げの紹介の画面写真 | 写真の中の lane.webp の位置（拡大率と位置）を合わせ、新旧の lane の差だけを重ねる。上に重なる人物・字は元のまま。menu の「レク 部門」は今の画面と同じ「初級」に（MGX01） |

ドット絵・写真の画風（`remake/img/backgrounds/dot|photo|photo2/bg_axe_lounge_night.webp`、デバッグメニューの切り替え）は別の構図の絵なので、今回は直していない。古い操作の試作ページ（`axe-throw.html`）だけが使う `bg_axe_lane*.webp` も対象外。

## 作り方

元の絵は直す前のコミット（git の履歴）から取り出す。必要なもの: Node と Playwright（`remake/tools/serve_preview.py` で配信中のゲーム）、Python の `opencv-contrib-python-headless`（4.10。`cv2.xphoto` を使う）と Pillow。

```sh
W=作業フォルダ
# 1) ゲームの的の層（木目なし・透明）。board.js の timber()/paint() と同じ寸法・色・書体。1単位＝512px
node render_marks.mjs $W/marks_01.png 'L A N E   0 1'
node render_marks.mjs $W/marks_03.png 'L A N E   0 3'
node render_marks.mjs $W/marks_plain.png ''
# 2) 隣のレーン（lane.webp）とバーの背景
python3 lane_compose.py $W $W/lane_orig.webp $W/lane_new.png
python3 lounge_compose.py $W $W/lounge_orig.webp $W/lounge_new.png
# 3) EXTRA の画面写真（拡大率・左上の位置は写真ごと。ずれは中で小数の画素まで詰める）
python3 shot_patch.py $W/lane_orig.webp $W/lane_new.png $W/aim.webp  $W/aim_new.png  1.0   -54  -212
python3 shot_patch.py $W/lane_orig.webp $W/lane_new.png $W/hit2.webp $W/hit2_new.png 1.6   -321 -550
python3 shot_patch.py $W/lane_orig.webp $W/lane_new.png $W/menu.webp $W/menu_wall.png 1.152 -121 -370
# 4) menu の小さな字。今の AXE RUSH タイトル（EXTRA、縦390×844・2倍）の画面写真から「初級」を写す
python3 label_patch.py $W/title_now.png $W/menu_wall.png $W/menu_new.png
```

最後に WebP へ書き出す（元のファイルの大きさに近い品質: lane 90、バー 78、menu 86、aim・hit2 87。`method=6`）。

- 古い輪の消し方: 板目だけの正面の板は、帯の明るさを周りから滑らかに補い、細かな木目を同じ列の上から写す（`colfill.fill_columns`）。四角い金網の奥は、針金の縦の周期（小数）でずらして金網の模様を写す（`colfill.fill_mesh`）。ひし形の金網（lane.webp）は OpenCV の shift-map で、柱と柱のあいだごとに埋める。
- 塗りの重ね方: 塗料の色を「同じ照明の木」に対する比で掛ける。金網と照明の明暗はそのまま残る。
