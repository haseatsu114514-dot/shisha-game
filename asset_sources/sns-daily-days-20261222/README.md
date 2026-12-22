# X投稿「日常パート紹介」7枚（2026-12-22）

シーシャ作りパートの紹介（`../sns-craft-flow-20261219/`）に続く、日常パートの1投稿分。関連は Issue #5861。

- 投稿する画像：`out/s1.png`〜`s7.png`（1080×1350）。本文は `post.txt`、代替テキストは `alt.txt`。
- 見せ方：ゲーム内の手帳の「DAY」「大会まで あと○日」を使い、1枚ごとに大会へ近づく。最後は次の大会の DAY 1 に戻し、終わりに見せない。

| 枚 | 日付 | 見せるもの |
|---|---|---|
| 1 | DAY 1 | 表紙「14日間、なにする？」 |
| 2 | DAY 3 | 店番・買い物・心得の盤 |
| 3 | DAY 7 | 街のシーシャ屋との対戦 |
| 4 | DAY 9 | ミニゲームと寄り道の10画面 |
| 5 | DAY 13 | デートと選択肢 |
| 6 | DAY 14 | 大会当日。シーシャ作り（水・葉・炭・煙）と、なる・みんと・アダムとの掛け合い |
| 7 | DAY 1（次の大会） | 「勝ちは、始まりだった。次の舞台へ！」 |

## 直すとき

1. リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を起動する。
2. `slides.html`（文言・切り抜き）と `slides.css`（配置）を直す。
3. `node asset_sources/sns-daily-days-20261222/render.cjs`（`s3` のように番号を付けると1枚だけ）で `out/` へ書き出す。

見出しのフォントは使用字だけに絞ってある。新しい字を使ったら `make_font.py` で作り直す。

## 素材

- `shots/`：`/remake/?look=vertical` を390×844で撮影したゲーム画面。店番・斧投げ・ラクダレース・サンドボード・DJ・プリ・映画・選択肢は12月21日撮影の `../sns-daily-growth/` の素材、ほかは12月22日に撮影。
- `shots/craft-*.webp`：`/remake/craft-preview.html?look=vertical&mode=tournament` で撮影（水入れ・配合は `step=full`、炭は `step=heat`、吸い出しは `step=pull`）。
- `shots/talk-*.webp`：大会の会話を舞台背景つきで撮影。台詞は `data/dialogue/ch1_tournament.json` の `ch1_tournament_arrival`（なる・はじめ・みんと）と `ch1_tournament_r1_end`（アダム）から、口に出している台詞だけを抜き出した。
- 7枚目の絵は第2章の扉（`remake/img/ui/chapters/ch2-title-square.webp`）。「勝ちは、始まりだった。」は第1章クリア画面の言葉。
- 大会スチル `cg_ch1_tournament_battle` は使わない。縦版は顔とシーシャ機材の描写が理由で没（2026-12-22 オーナー指摘）、横版は黒い服の旧アダムが写っている。
- スチル・立ち絵・ロゴは `remake/img/` と `promo/img/` を直接参照する。
- フォント：Dela Gothic One、Archivo Black（どちらも SIL OFL 1.1。`fonts/OFL-*.txt`）。
