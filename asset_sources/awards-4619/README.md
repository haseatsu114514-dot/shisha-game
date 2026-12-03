# アワード（トロフィー）の絵（#4619・2026-12-02）

オーナー「一旦おすすめのを全部作って　そして獲得した時の表示とかも作って　API使って」。#4619 の提案のアワード23個の絵と、等級の杯4つを OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high・1024×1024）で描いた。

- 画風: 大会の冠の紋章（`remake/img/ui/tournament-show/crest-gold.webp`）に合わせ、深い紫の地にラベンダーの煙と金。共通の指示は `prompts/_style_icon.txt`（アワードの絵）と `prompts/_style_cup.txt`（等級の杯・透明背景）、絵ごとの指示は `prompts/<id>.txt`
- 人物・顔・文字・シーシャ台（ボウル・ホース・炭）は描かせていない（[画像生成の必須手順](../../docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)の対象外にするため）
- 原画: `originals/<id>_01.png`（無加工。記録は `originals/log.jsonl`）。一覧: [`compare/sheet_01.png`](compare/sheet_01.png)
- 描き方: `python3 gen.py <id>...`（`OPENAI_API_KEY` を使う。並列 `--jobs`）
- ゲーム用: `python3 process.py` → `remake/img/ui/awards/<id>.webp`（256×256）と `cup-<等級>.webp`（透明部分を詰めて 128×128）

ゲームでの使い方は `remake/js/core/awards-data.js`（一覧の正本）・`core/awards.js`（判定と記録）・`core/award-notice.js`（獲得の知らせ）・`scenes/gallery.js`（ギャラリーのアワード）。
