# 寝る前の家シーシャの卓（HSN02・2026-12-03）

オーナー「このゲームで家シーシャパートの見た目が今簡易的すぎるので魅力的にしたい　API使うのもいいから」。寝る前の一服（`remake/js/daily/home-shisha.js`）の会話と、縦画面の家シーシャの場面（`remake/js/looks/vertical/home.js`）の上の絵に使う、窓辺のローテーブルの寄りの背景を OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high・2048×1152・images/edits）で描いた。

- 描いたもの: 自室（`bg_home_night`）と同じ部屋の、窓辺のローテーブルの寄り。夜の街の窓・左にランプ・右にノートとペンとマグ。**シーシャ台は描かせていない**（天板の真ん中を空けた）。台はゲームが、その夜に家シーシャで使う台の絵を重ねる（`remake/js/core/scene-art.js` の `HOME_SHISHA_BG`。選び方は `core/home-rig-pick.js` で家シーシャと共通）。台・ボウル・炭・ホースを描かないので、[画像生成の必須手順](../../docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)の対象外
- 縦画面で見える所（横の 415〜865、縦の 0〜540＝会話の帯の上）に、ランプ・台を置く天板・ノートが入るよう、指示に割合で書いた（`prompts/desk_night_v2.txt`）。最初の案（`desk_night_01/02`）はランプとマグが縦画面の外に出て、天板が会話の帯の下に隠れたので、02 を下敷きに描き直した
- 原画（無加工。記録は `originals/log.jsonl`）
  - 絵の版: `desk_night_v2_01.png` を採用（02 はランプが小さい）→ `assets/backgrounds/bg_home_shisha_night.png`（1920×1080）と `remake/img/backgrounds/bg_home_shisha_night.webp`（`remake/tools/build_manifest.py`）
  - ドット版: 採用した絵の版と、自室のドット版（`remake/img/backgrounds/dot/bg_home_night.webp`）を参照にして描き直した `dot_desk_night_01.png` を採用（02 は窓の街が崩れた）→ `game/bg_home_shisha_night_dot.png` → `remake/img/backgrounds/dot/bg_home_shisha_night.webp`（1280×720・可逆）。ゲームの既定はドット版（`core/dot-art.js` の一覧に追加）
- 共通の画風の指示: `prompts/_style_painted.txt`（絵の版）・`prompts/_style_dot.txt`（ドット版）
- 描き方: `python3 gen.py <prompt名> --style _style_painted --edit <参照画像> --n 2`（`OPENAI_API_KEY` を使う。ドット版は `--style _style_dot`）。ゲーム用: `python3 make_game.py`（絵の版を 1920×1080 へ。ドット版は 640×360 に縮めて128色に減色し、ニアレストで2倍）→ 配信用の WebP は `remake/tools/build_manifest.py`
- 見比べ（縦画面 390×844）: [`compare/before_after.png`](compare/before_after.png)（前＝今までの縦画面、後＝この版。今夜の一服・葉を詰める・寝る前の会話）、[`compare/after_more.png`](compare/after_more.png)（レシピ帳・葉が11種類のとき・レシピの確認）
- 煙は足していない（家シーシャの大きな煙は 2026-11-13 にくどいとして外した・要望台帳 KMR26）
