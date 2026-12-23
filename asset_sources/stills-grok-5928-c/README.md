# #5928 タスクC: 十年後スチル2枚の微修正（Grok Bot・候補提出）

基準: origin/main `a1adc05d9`。`remake/img/` の本編素材は変更していません。採用判断・マージはしません。

## C-2 アップルランド・十年後（`remake/img/ending/park.webp`）

- 修正指示: アダム銅像の髪をブロンズ色にし、髪と銅像本体の材質・色味に不自然な差がないようにする。
- 会話側にだけあった微修正版は回収できませんでした。ただし、同じ修正が入った版がリポジトリに残っています。
  - 2026-12-13 採用の原画 `asset_sources/stills-1213/originals/cg_ending_future_adam_appleland.jpg`（README に「銅像の髪はブロンズ」と記載）
  - #5953（2026-12-22 マージ）の直前の `remake/img/ending/park.webp`（`git show 867e8df99^:remake/img/ending/park.webp`）。上の原画とほぼ同じ（平均差 約2.7/255、WebP変換の差のみ）
- 今の本編 `remake/img/ending/park.webp` は #5953 で `asset_sources/stills-grok-5928/originals/park.webp`（batch6/A「アダム像の髪もブロンズ色」）に差し替えられましたが、実際には銅像全体が暗く、髪は胴体より暗い茶色になっています（髪の平均色 約 (94,64,47)、修正前は 約 (138,88,40)）。
- 候補: `candidates/park_c2_bronze_hair.webp`（720×1280）= #5953 直前の版をそのまま置いたもの。新規生成はしていません。髪が胴体と同じブロンズで、構図・人物なし（顔出しなし）も同じです。
- 比較: `compare/c2_park_compare.jpg`（左: 今の本編、右: 候補、下: 銅像の拡大）

## C-1 なる・十年後（`remake/img/ending/sweets.webp`）

- 修正指示: 手から指輪を外す、シーシャを描かない、顔出しなし。
- 今の本編 `remake/img/ending/sweets.webp`（#5953 で batch6/A に差し替え）を確認しました。お菓子に触れる手に紙ナプキンがあり、指輪はなく、シーシャも描かれておらず、顔も出ていません。
- #5953 の直前の版も指輪なし・シーシャなしでした。
- 指示どおりのため、候補は作っていません（参考として `current/sweets_current.webp` を置きました）。
