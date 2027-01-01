# アワード（トロフィー）の絵（#4619・2026-12-02）

オーナー「一旦おすすめのを全部作って　そして獲得した時の表示とかも作って　API使って」。#4619 の提案のアワード23個の絵と、等級の杯4つを OpenAI の画像生成 API（`gpt-image-2.6-sunburst`・high・1024×1024）で描いた。

- 画風: 大会の冠の紋章（`remake/img/ui/tournament-show/crest-gold.webp`）に合わせ、深い紫の地にラベンダーの煙と金。共通の指示は `prompts/_style_icon.txt`（アワードの絵）と `prompts/_style_cup.txt`（等級の杯・透明背景）、絵ごとの指示は `prompts/<id>.txt`
- 人物・顔・文字・シーシャ台（ボウル・ホース・炭）は描かせていない（[画像生成の必須手順](../../docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)の対象外にするため）
- 原画: `originals/<id>_01.png`（無加工。記録は `originals/log.jsonl`）。一覧: [`compare/sheet_01.png`](compare/sheet_01.png)。ゲームの画面での見え方: [`compare/ingame_overview.png`](compare/ingame_overview.png)（撮影は `shoot.mjs`）
- 描き方: `python3 gen.py <id>...`（`OPENAI_API_KEY` を使う。並列 `--jobs`）
- ゲーム用: `python3 process.py` → `remake/img/ui/awards/<id>.webp`（256×256）と `cup-<等級>.webp`（透明部分を詰めて 128×128。一覧と知らせの杯は #6372 で共通の印に替え、ゲームに残るのは `cup-gold.webp` だけ）。条件を締めた2つ（AWD07）は絵をそのまま使い、ゲーム用のファイル名だけ新しい ID にした（`camel_podium_01.png` → `camel_win.webp`、`axe_pro_01.png` → `axe_ace.webp`）
- 人ごとのアワードの枠（2026-12-02 追加・AWD06）: `prompts/frame_bond.txt`（金の輪とハート5つ）・`prompts/frame_lover.txt`（リボンとハートの輪）、共通 `prompts/_style_frame.txt`（真ん中を透明に）。2案ずつ描いて 01 を採用（lover の 02 は上に薄い曇りが残った）。ゲーム用は `frame-bond.webp`（256×256）。恋人の枠（frame_lover）は、恋人のアワードを♥5に一本化した（2026-12-03・AWD06）のでゲームでは使っていない（原画だけ残す）。人ごとのアワードの顔は、ゲームの顔アイコンをそのまま後ろに置く（顔は生成しない）
- 等級の外枠（2026-12-03 追加・AWD08）: `prompts/tierframe_<等級>.txt`、共通 `prompts/_style_tierframe.txt`（四角い豪華な枠・真ん中を透明に）。2案ずつ描いて 01 を採用。ゲーム用は `tierframe-<等級>.webp`（256×256）。どのアワードの絵にも重ねる。見本: [`compare/tierframes.png`](compare/tierframes.png)
- 追加の7枚（2026-12-03・AWD10〜AWD12）: 煙の一つ星・二つ星（`craft_s`・`craft_ss`。三つ星と同じ並び）、両手に花・三つ巴・八方美人（`lovers_2`・`lovers_3`・`lovers_8`）、十九人の絆（`bonds_all`）、煙のすべて（`all_awards`）。指示は `prompts/<id>.txt`。報酬の受け取りの画面は `compare/ingame_menu_awards.png`・`ingame_awards_claim.png`・`ingame_awards_claimed.png`
- さらに3枚（2026-12-03・AWD14）: 孤高の煙・女の敵・八股の大団円（`solo_clear`・`womanizer_clear`・`harem_clear`）。見本: [`compare/clear_awards.png`](compare/clear_awards.png)
- さらに8枚（2026-12-03・AWD15）: B級映画の常連・心得を灯しきる・フロアの頂点・砂丘の好敵手・霧の晴れた朝・てつこの親友・凍りつくリール・ラストワン（`cinema_all`・`board_all`・`dj_ace`・`desert_rival`・`trpg_finale`・`tetsuko_heart`・`slot_freeze`・`kuji_lastone`）。見本: [`compare/play_awards.png`](compare/play_awards.png)
- スロットの4枚（2026-12-03・AWD19）: はじめてのプカ・天井の向こう側・プカの常連・ボクにまかせて（2026-12-04 AWD29 で「パッキーの話し相手」に改名。絵はそのまま）（`slot_first`・`slot_ceiling`・`slot_big10`・`slot_six`）。見本: [`compare/slot_awards.png`](compare/slot_awards.png)。くじの無料券の行: `compare/ingame_kuji_free.png`
- 凍りつくリールの描き直し（2026-12-03・AWD20）: 1枚目は図柄が金の鳥で本編に無いので、本編の図柄の赤い7（`remake/img/ui/pakki-slot/symbols-premium.webp`）が3つ並んで凍る絵に。`prompts/slot_freeze.txt` を書き直し、`slot_freeze_02.png`・`03.png` を描いて 02 を採用（`process.py` の `PICK`）。見本: [`compare/slot_awards.png`](compare/slot_awards.png)
- エントリー完了（2026-12-04・AWD31）: はじめてのアワード。大会の申込みの札（金の王冠の封蝋・紫のリボン・金のペン）。`prompts/first_entry.txt` で2枚描いて 01 を採用（スロットの絵にはしない。オーナー「最初のアワードはスロット関連は嫌だ」）

## 常連図鑑の専用画像（2026-12-06）

**引き継ぎ状態（オーナー指示）**: このブランチへ反映するのはコード・プロンプト・生成記録のみ。生成済みのゲーム用WebP3枚と無加工原画PNG3枚は、オーナー経由でミューズへ渡す。ミューズが `remake/img/ui/awards/guest_book_<10|30|60>.webp` と `asset_sources/awards-4619/originals/guest_book_<10|30|60>_01.png` にGit LFSで配置し、PR化を引き継ぐ。画像・LFSポインター・比較見本はこのコード引き継ぎコミットには含めない。画像の再生成と検証のやり直しは不要とのオーナー指示。

生成時の既存検証記録: `node remake/test/awards.mjs` は成功。全68件の参照切れ0、非人物49件の専用画像不足0を生成済みファイルのある作業環境で確認し、既存枠との静的合成を128px・64px・40pxで確認済み。Chromium本体がないため実ブラウザ撮影は未実施。この引き継ぎでは再実行していない。

`main` の `6ee4505a894fa3b357f856279b12d6e3bcec4380` を基準に、`awards-data.js` の全68件を画像・原画・プロンプトと照合した。物・場面の49件のうち46件には専用画像があり、下の3件だけが `three_shops.webp`（3店の鍵）を共用していた。参照先そのものの欠落は0件。人物19件は既存の顔アイコンと輪で表示するため、生成対象外。

| ID | 名前・等級 | 共用画像から置き換えた図案 |
| --- | --- | --- |
| `guest_book_10` | 顔を覚えた・ブロンズ | 星の刻印としおり1本が付いた、閉じた薄い図鑑 |
| `guest_book_30` | いつもの顔ぶれ・シルバー | 星の記録欄と3色のしおりが付いた、開いた図鑑 |
| `guest_book_60` | 店番の顔なじみ・シルバー | 2冊の図鑑と、星・月桂樹の認定章 |

- 3枚とも ChatGPT の内蔵 `image_gen` で制作。参照画像は `cup-gold.webp`（金属色・陰影）、`purikura_book.webp`（紫の地・帳面）、`trpg_finale.webp`（本の造形）。既存の紫・ラベンダーの煙・金の配色に合わせた。
- 原画は `originals/guest_book_<10|30|60>_01.png`、実際に使用した全プロンプトは `prompts/guest_book_<10|30|60>.txt`。生成方法・参照・原画のハッシュ・出力設定は既存の `originals/log.jsonl` に追記。
- ゲーム用は既存の `process.py` と同じ RGB・256×256 WebP・quality 84・method 6。既存の絵は再変換せず、新規原画3枚だけを処理した。
- 文字・数字・人物・顔・手・シーシャ機材は描いていない。外枠も原画へ焼き込まず、`award-art.js` が既存のブロンズ／シルバー枠を重ねる。
- `FLOOR_GUEST_AWARDS` の共用 `icon` 指定を外し、既存の `<id>.webp` という規則で専用画像を参照するようにした（画像の配置は引き継ぎ待ち）。獲得条件・等級・報酬はそのまま。

ゲームでの使い方は `remake/js/core/awards-data.js`（一覧の正本）・`core/awards.js`（判定と記録）・`core/award-notice.js`（獲得の知らせ）・`scenes/gallery.js`（ギャラリーのアワード）。
