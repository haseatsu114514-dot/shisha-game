# X投稿「日常パート紹介」7枚（2026-12-22）

シーシャ作りパートの紹介（`../sns-craft-flow-20261219/`）に続く、日常パートの1投稿分。関連は Issue #5861。

- 投稿する画像：`out/s1.png`〜`s7.png`（1080×1350）。本文は `post.txt`、代替テキストは `alt.txt`。
- 見せ方：ゲーム内の手帳の「DAY」「大会まで あと○日」を使い、1枚ごとに大会へ近づく。最後は次の大会の DAY 1 に戻し、終わりに見せない。

| 枚 | 日付 | 見せるもの |
|---|---|---|
| 1 | DAY 1 | 表紙「14日間でシーシャ大会に備えろ」。7枚目もDAY 1で似て見えたため、上＝待ち構えるライバル3人（紫一色）、下＝炭火の光の中で備えるはじめ、の対決の構図で分けた。見出しのすぐ下に水入れ（左）と炭（右）を置く。写すのはシーシャの道具だけにし、DJなどは入れない（黄色の地は「安っぽい」、画面の敷きつめは「構図にこだわって」とオーナー指摘で不採用） |
| 2 | DAY 3 | 店番・買い物・心得の盤 |
| 3 | DAY 7 | 街のシーシャ屋との対戦 |
| 4 | DAY 9 | ミニゲームと寄り道の11画面。砂漠のボードを主役に大きく、ほかは大小をつけて並べる（TRPGはダイスの場面、りゅうじの店「侠煙堂」の前を含む） |
| 5 | DAY 13 | デート（サメちゃん・湯上がりのひより・凛想・ましろ・つむぎ）と選択肢。モザイク越しの修羅場「※デートは計画的に。」 |
| 6 | DAY 14 | 大会当日。シーシャ作り（水・葉・炭・煙）と、なる・みんと・アダムとの掛け合い |
| 7 | DAY 1（第3章・全国大会） | 電車・新幹線・飛行機と「勝ちは、始まりだった。次の舞台へ！」 |

## 直すとき

1. リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を起動する。
2. `slides.html`（文言・切り抜き）と `slides.css`（配置）を直す。
3. `node asset_sources/sns-daily-days-20261222/render.cjs`（`s3` のように番号を付けると1枚だけ）で `out/` へ書き出す。

見出しのフォントは使用字だけに絞ってある。新しい字を使ったら `make_font.py` で作り直す。

## 素材

- `shots/`：`/remake/?look=vertical` を390×844で撮影したゲーム画面。店番・斧投げ・ラクダレース・サンドボード・DJ・プリ・映画・選択肢は12月21日撮影の `../sns-daily-growth/` の素材、ほかは12月22日に撮影。
- `shots/craft-*.webp`：`/remake/craft-preview.html?look=vertical&mode=tournament` で撮影（水入れ・配合は `step=full`、炭は `step=heat`、吸い出しは `step=pull`）。
- `shots/talk-*.webp`：大会の会話を舞台背景つきで撮影。なる・みんとの台詞は `data/dialogue/ch1_tournament.json` の `ch1_tournament_arrival` から。アダムの「俺はもちろん単品だ」はこの投稿用のオーナー指定（2026-12-22）で、ゲーム内の台本にはない。
- `shots/tsumugi-rain.webp`・`shots/tsumugi-art.webp`：新デザイン（瞳のハイライトなし）のつむぎのスチル。PR #5953 の `cg_tsumugi_lover_rain`・`cg_ch1_tsumugi_heart_art` の写し。mainの同名の絵は、同PRのマージまで旧デザイン（茶髪・紫パーカー）なので使わない。
- `shots/rio-shop.webp`：新デザインの凛想のスチル（PR #5953 の `cg_bond_rio`）から人物を切り抜き、ぼけていた背景を、本編で同じ場面に使う `remake/img/backgrounds/bg_fookah_showroom.webp` に替えたもの。人物と機材は描き変えていない。投稿画像専用で、ゲームには入れない。mainの `cg_bond_rio` は、同PRのマージまで旧デザイン。
- `shots/trpg-dice.webp`：TRPGの判定演出（`remake/js/trpg/roll-show.js`）。合計の数字が出る前の場面を使う（補正込みの合計は、ぱっと見で足し算に見えないため）。`shots/kyoendo.webp`：第2章の会話 `ch2_city_kumicho`。
- `shots/ride-*.webp`：移動の演出 `trainRide`・`planeRide`。新幹線は到着場面の背景 `bg_ch3_train_arrival`。飛行機の行き先の文字は入れない。
- 7枚目の絵は第3章の扉（`ch3-title-square.webp`、オーナー指定）。「勝ちは、始まりだった。」は第1章クリア画面の言葉。
- `shots/shuraba-*.webp`：第5章の修羅場スチル（ましろ・ひより）を `make_mosaic.py` でモザイクにしたもの。第5章の中身は伏せるため、元の絵は使わない。
- **私服姿のみんと（「お姉さん」）は使わない。** みんととの同一人物はネタバレ（2026-12-22 オーナー指摘）。`cg_minto_casual`・`cg_minto_confession` などが当たる。
- 表紙のフレーバーの箱は、現行ショップの `remake/img/shop/flavor-cartons-3287/`・`new-flavors/` の絵。`remake/img/shop/packages/` は現行ショップで使っていない旧版なので使わない。
- 2枚目は、新デザインの凛想の立ち絵 `shots/rio-smile.webp`（PR #5953 の `new/rio/chr_rio_smile` の写し）を、第1章で凛想がいるショールーム `bg_fookah_showroom` に重ねたもの（`bg_fookah_tokyo` は第3章の別店舗なので使わない）。スミのスチル `cg_ch1_sumi_training` の横版は、棚に並ぶ台の見た目が不自然なので使わない（2026-12-22 オーナー指摘）。
- 大会スチル `cg_ch1_tournament_battle` は使わない。縦版は顔とシーシャ機材の描写が理由で没（2026-12-22 オーナー指摘）、横版は黒い服の旧アダムが写っている。
- スチル・立ち絵・ロゴは `remake/img/` と `promo/img/` を直接参照する。
- フォント：Dela Gothic One、Archivo Black（どちらも SIL OFL 1.1。`fonts/OFL-*.txt`）。
