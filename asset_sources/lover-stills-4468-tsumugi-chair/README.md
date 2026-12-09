# つむぎ `lover_tsumugi_lv2_b`（閉店後・椅子の背をなでる）縦スチル グロック新案（Issue #4468）

2026-12-09。オーナー承認「2のつむぎ椅子なでスチルを作って」を受けて、グロック（Grok GenerateImage）で作り直した候補3案。**採用はオーナー選択待ち。ゲーム素材・台本への配線はしていない。**

## 台本（`data/dialogue/lover_events.json` の `lover_tsumugi_lv2_b`）
- 閉店後のtonari。つむぎは椅子の背を一つずつ撫でて回っていた。席を移るたび、カウンターにいる俺の顔をじっと見た
- 「……明日も、同じ場所で、ここが待っててくれるか、確かめてました」
- テーブルのスケッチブックには、椅子の数だけ俺の横顔が並んでいた
- スイッチに手を伸ばすと、つむぎの指が窓際の椅子で止まった。「……あと、三十秒だけ」（表情 evil）
- 「……店に、嫉妬しそうでした。……いえ、嘘です。半分です」（表情 evil）

## 12/5 の旧案が採用されなかった理由（推定）
- 旧A: 椅子の背が画面左端に少し見えるだけで、「椅子をなでる」動作が読みにくい
- 旧B: 椅子が写っていない。目にハイライトがなく怖く見える。画面下に机の縁の帯がある
（12/8 の採用表に tsumugi_lv2b は入っていない）

## 新案
| 案 | ファイル | 内容 |
|---|---|---|
| 新A | `grok_4468_tsumugi_lv2b_A.webp` | 全身。椅子の背に手を置く。左の机に横顔の鉛筆スケッチが並んだスケッチブック（台本の「椅子の数だけ俺の横顔」に対応） |
| 新B | `grok_4468_tsumugi_lv2b_B.webp` | 寄り。両手を椅子の背の上桟に置き、なでている。目にはハイライトがあり、静かで少し重い表情 |
| 新C | `grok_4468_tsumugi_lv2b_C.webp` | 椅子の背に腕を回し、頬を寄せてこちらを見る。「あと、三十秒だけ」の甘え・執着寄り。手前に机が大きい |

- 比較表: `contact_4468_tsumugi_chair.png`（新A/B/C と 12/5 旧A/B）
- 耳の拡大: `ear_check_4468_tsumugi_chair.png`（3案とも素の耳たぶ、ピアスなし）
- 12/5 旧案: `prev_1205_tsumugi_lv2b_A.jpg` / `prev_1205_tsumugi_lv2b_B.jpg`

## 生成
- 参照: 現行の手描き立ち絵 `remake/img/sprites/character_variants/new/handdrawn/tsumugi/chr_tsumugi_{normal,evil}.webp`、背景 `assets/backgrounds/bg_tonari_inside_night.png`、採用済みの縦スチル `remake/img/cgs/portrait/cg_tsumugi_lover_lv4b.webp`（画風）
- プロンプトに `NO earrings, NO piercings, bare earlobes` を入れた
- 720×1280 WebP（品質84、形式変換のみ。塗り・トーン調整・減色なし）
- はじめの姿はどの案にも出していない（新Aのスケッチブックの鉛筆画だけ、台本どおりの横顔）
