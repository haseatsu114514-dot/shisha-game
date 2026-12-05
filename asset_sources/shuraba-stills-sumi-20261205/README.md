# 第5章 修羅場の締め: スミさんの呆れスチル（2026-12-05）

Issue #4690。打ち上げの修羅場（またはスタッフロールの後の話し直し）の締めの場面
（`data/dialogue/relationship_conflicts.json` の `shuraba_sumi_cover`）で、
スミさんの台詞の間だけ縦の画面に出す一枚絵。はじめの視点で、カウンターの中のスミさんが呆れて長い息を吐く。
Codex の画像生成で作った（恋人8人のスチル `asset_sources/shuraba-stills-20261205/` とは生成経路が違う）。

- 候補3案（A: 水を注ぎ足す／B: 腕組みで長い息／C: グラスを拭きながら横目）を出し、
  **2026-12-05 にオーナーが B を採用**。地の文「スミさんは自分の分を一口飲んで、長く息を吐いた」の瞬間。
- 画風は縦スチルの正本 C案「色インク＋スクリーン印刷」（大きな影の面、影と背景だけ粒子、顔と手は明瞭）。
  背景は段階制 T1（カウンターの端、壁とカーテンの端だけ。場所は特定させない）。
  なお恋人8人のスチル（セル画＋オーラ背景）とは画風が異なる点は、採用時にオーナーへ提示済み。
- はじめの顔は出さない（後頭部・キャップ・背中だけ）。スミさんの外見は現行の new 版立ち絵に合わせた
  （黒ハンチング・黒縁眼鏡・髭・茶の腰エプロン）。
- `originals/sumi_akire_b.png` は生成したままの PNG（941×1672）。ゲームの WebP
  （`remake/img/cgs/portrait/cg_ch5_shuraba_sumi.webp`）は、既存8枚の形式に合わせて
  720×1280 に縮小し WebP 品質 90 にしたもの。
- 依頼文は生成単元（`work/codex-a-4690-sumi-still-1205/` と、その worktree の
  `asset_sources/shuraba-stills-sumi-20261205/prompts/`）に保存してある（common／candidate_a／candidate_b／candidate_c）。
- 縦の画面で出すため、id は `remake/js/looks/vertical/stills.js` の `PORTRAIT_STILLS` に載っている（`portrait_only`）。
  台本側は `shuraba_sumi_cover` の先頭の条件行の直後に `show_cg`、最後に `hide_cg`（分岐には置かない）。
- `screens/` は組み込み後の縦画面の表示確認。
