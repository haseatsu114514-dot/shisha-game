# アワード（トロフィー）の絵（#4619・2026-12-02）

オーナー「一旦おすすめのを全部作って　そして獲得した時の表示とかも作って　API使って」。#4619 の提案のアワード23個の絵と、等級の杯4つを OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high・1024×1024）で描いた。

- 画風: 大会の冠の紋章（`remake/img/ui/tournament-show/crest-gold.webp`）に合わせ、深い紫の地にラベンダーの煙と金。共通の指示は `prompts/_style_icon.txt`（アワードの絵）と `prompts/_style_cup.txt`（等級の杯・透明背景）、絵ごとの指示は `prompts/<id>.txt`
- 人物・顔・文字・シーシャ台（ボウル・ホース・炭）は描かせていない（[画像生成の必須手順](../../docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)の対象外にするため）
- 原画: `originals/<id>_01.png`（無加工。記録は `originals/log.jsonl`）。一覧: [`compare/sheet_01.png`](compare/sheet_01.png)。ゲームの画面での見え方: [`compare/ingame_overview.png`](compare/ingame_overview.png)（撮影は `shoot.mjs`）
- 描き方: `python3 gen.py <id>...`（`OPENAI_API_KEY` を使う。並列 `--jobs`）
- ゲーム用: `python3 process.py` → `remake/img/ui/awards/<id>.webp`（256×256）と `cup-<等級>.webp`（透明部分を詰めて 128×128）。条件を締めた2つ（AWD07）は絵をそのまま使い、ゲーム用のファイル名だけ新しい ID にした（`camel_podium_01.png` → `camel_win.webp`、`axe_pro_01.png` → `axe_ace.webp`）
- 人ごとのアワードの枠（2026-12-02 追加・AWD06）: `prompts/frame_bond.txt`（金の輪とハート5つ）・`prompts/frame_lover.txt`（リボンとハートの輪）、共通 `prompts/_style_frame.txt`（真ん中を透明に）。2案ずつ描いて 01 を採用（lover の 02 は上に薄い曇りが残った）。ゲーム用は `frame-bond.webp`（256×256）。恋人の枠（frame_lover）は、恋人のアワードを♥5に一本化した（2026-12-03・AWD06）のでゲームでは使っていない（原画だけ残す）。人ごとのアワードの顔は、ゲームの顔アイコンをそのまま後ろに置く（顔は生成しない）
- 等級の外枠（2026-12-03 追加・AWD08）: `prompts/tierframe_<等級>.txt`、共通 `prompts/_style_tierframe.txt`（四角い豪華な枠・真ん中を透明に）。2案ずつ描いて 01 を採用。ゲーム用は `tierframe-<等級>.webp`（256×256）。どのアワードの絵にも重ねる。見本: [`compare/tierframes.png`](compare/tierframes.png)
- 追加の7枚（2026-12-03・AWD10〜AWD12）: 煙の一つ星・二つ星（`craft_s`・`craft_ss`。三つ星と同じ並び）、両手に花・三つ巴・八方美人（`lovers_2`・`lovers_3`・`lovers_8`）、十九人の絆（`bonds_all`）、煙のすべて（`all_awards`）。指示は `prompts/<id>.txt`。報酬の受け取りの画面は `compare/ingame_menu_awards.png`・`ingame_awards_claim.png`・`ingame_awards_claimed.png`
- さらに3枚（2026-12-03・AWD14）: 孤高の煙・女の敵・八股の大団円（`solo_clear`・`womanizer_clear`・`harem_clear`）。見本: [`compare/clear_awards.png`](compare/clear_awards.png)
- さらに8枚（2026-12-03・AWD15）: B級映画の常連・心得を灯しきる・フロアの頂点・砂丘の好敵手・霧の晴れた朝・てつこの親友・凍りつくリール・ラストワン（`cinema_all`・`board_all`・`dj_ace`・`desert_rival`・`trpg_finale`・`tetsuko_heart`・`slot_freeze`・`kuji_lastone`）。見本: [`compare/play_awards.png`](compare/play_awards.png)
- スロットの4枚（2026-12-03・AWD19）: はじめてのプカ・天井の向こう側・プカの常連・ボクにまかせて（2026-12-04 AWD29 で「パッキーの話し相手」に改名。絵はそのまま）（`slot_first`・`slot_ceiling`・`slot_big10`・`slot_six`）。見本: [`compare/slot_awards.png`](compare/slot_awards.png)。くじの無料券の行: `compare/ingame_kuji_free.png`
- 凍りつくリールの描き直し（2026-12-03・AWD20）: 1枚目は図柄が金の鳥で本編に無いので、本編の図柄の赤い7（`remake/img/ui/pakki-slot/symbols-premium.webp`）が3つ並んで凍る絵に。`prompts/slot_freeze.txt` を書き直し、`slot_freeze_02.png`・`03.png` を描いて 02 を採用（`process.py` の `PICK`）。見本: [`compare/slot_awards.png`](compare/slot_awards.png)
- エントリー完了（2026-12-04・AWD31）: はじめてのアワード。大会の申込みの札（金の王冠の封蝋・紫のリボン・金のペン）。`prompts/first_entry.txt` で2枚描いて 01 を採用（スロットの絵にはしない。オーナー「最初のアワードはスロット関連は嫌だ」）

ゲームでの使い方は `remake/js/core/awards-data.js`（一覧の正本）・`core/awards.js`（判定と記録）・`core/award-notice.js`（獲得の知らせ）・`scenes/gallery.js`（ギャラリーのアワード）。
