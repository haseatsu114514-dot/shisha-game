# 寝る前の家シーシャの「研究ノート」の部品（HSN09・2026-12-04）

オーナー「あとまだUIとかがCSSくさいから↑のコンセプト（家シーシャはリラックスと研究）でAPIとか挟んで見た目整えて」。縦画面の寝る前の家シーシャ（`remake/js/looks/vertical/home.js`・`remake/css/look-vertical-home.css`）の下半分を、暗い紫の札（CSSの角丸と縁）から「夜の机の上の研究ノート」に描き直すための部品を、OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high・images/generations）で描いた。

- 部品（ゲームでの置き場 → `remake/img/ui/home-lab/*.webp`）
  - 机の天板 `desk`（`desk_01.png` を採用）: 下の操作の背景。上ほど暗く沈めて上の絵から続ける
  - 研究ノートの頁 `notebook`（`notebook_01.png`）: 方眼・左に綴じ目。CSS の `border-image` で9分割して伸ばす（今夜の一服・レシピ帳・レシピの確認の頁、葉を詰める段の頁の切れ端と選んだ葉の段）
  - 12gの目盛りを置く真鍮の盆 `tray`（`tray_01.png`）: 盆の平らな帯に12の札（SVG）を重ね、真ん中にボウル
  - 葉の缶の棚板 `shelf`（`shelf_02.png`）: 4列で1枚の板に見えるよう、列ごとに絵の位置をずらす
  - クラフト紙の札 `plate-kraft`（`plate_kraft_01.png`）: ふつうの札・葉の名前の値札・割合の札
  - 真鍮の銘板 `plate-brass`（`plate_brass_01.png`）: 主な札（葉を選んで作る・これで吸う）と合計の札
  - 真鍮のつまみ `knob`（`knob_01.png`）: −／＋ と、缶の肩の入れたグラム数
- 原画は `originals/`（無加工。記録は `originals/log.jsonl`）。不採用の 02 などもそのまま残した
- 描き方: `python3 gen.py <prompt名> [--size 1024x1536] [--n 2]`（`OPENAI_API_KEY` を使う。共通の画風は `prompts/_style_ui.txt`、机だけ `--style _style_texture`）。部品は黒い地（#000）の上に描かせ、`python3 make_game.py` で地を抜いて（丸い物は円で切り抜き）縮め、`game/*.png` と `remake/img/ui/home-lab/*.webp` に書き出す
- シーシャ台・ボウル・炭・ホースは描いていない（ボウルは縦の作る場面の既存の絵を使う）ので、[画像生成の必須手順](../../docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)の対象外
- 見比べ（縦画面 390×844）
  - [`compare/before_after.png`](compare/before_after.png): 前＝HSN01〜03 の版（#4749）、後＝この版。今夜の一服・葉を詰める（12g）・レシピ帳
  - [`compare/after_research.png`](compare/after_research.png): 研究ノートにある組み合わせを詰めた時の頁の切れ端・見つけた夜の会話・レシピの確認
  - [`compare/after_many.png`](compare/after_many.png): 葉が11種類のとき
