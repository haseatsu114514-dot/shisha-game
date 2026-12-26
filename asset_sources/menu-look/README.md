# MENU とアワードの一覧の見た目（AWD28）

2026-12-04 オーナー「メニューの見た目を整えたい　生成していいのでAPIで」。対象は縦画面の MENU（ステータス・人間関係・持ち物・システム・アワード）とアワードの一覧。

- `prompts/` — 画像生成のプロンプト（`_style.txt` を各プロンプトの前に付ける）。
- `gen.py` — OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high）で `originals/` に原画を作る。`*_frame` は透過の 1024 角、それ以外は 1024×1536。記録は `originals/log.jsonl`。
- `process.py` — 採用した原画をゲーム用の webp に縮めて置く。
  - `menu_bg_01` → `remake/img/ui/vertical/menu-bg.webp`（MENU の地・720×1080）
  - `menu_frame_02` → `remake/img/ui/vertical/menu-frame.webp`（MENU と一覧の額縁・512 角。CSS の `border-image` で9分割して伸ばす）
  - `awards_bg_01` → `remake/img/ui/awards/showcase-bg.webp`（一覧の地・720×1080）
- `shoot.mjs before|after` — 縦画面（390×844。`H=664` で背の低い縦）で MENU の各札と一覧を撮る。`before/`・`after/`・`after_short/` に出力する。[変更当時の撮影結果](https://github.com/haseatsu114514-dot/shisha-game/tree/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/menu-look)は整理前の版を参照。プレビューは `python3 remake/tools/serve_preview.py --port 8123 --test-source-stage`。

見た目の規則は `remake/css/look-vertical.css`（`.vt-shell[data-sheet="menu"] .vt-sheet-host`）と `remake/css/awards.css`（`.gal-awards-menu`）。
