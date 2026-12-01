# #4576 用語集廃止・ボタン拡大 作業結果

## 変更

- `data/glossary.json`、`remake/js/vn/glossary.js` を削除。`remake/js/core/data.js` の起動時取得と DB 保持を削除。
- 会話バー、縦画面チップ、余白ボタン、日常 MENU、第三章の各 MENU から用語集の導線と処理を削除。会話バーは LOG／AUTO／SKIP／設定の順にし、4列均等で各操作幅を約104pxに拡大。縦画面チップの4項目用最大幅を拡大。
- 日常 MENU のシステム項目を2列・高さ88px以上に変更。章 MENU は2列・高さ64px以上に変更。
- DAY2 の案内が共用していた表示 CSS を案内専用のクラス名に変更。正本 CSS と生成バンドル3ファイルを更新。生成スクリプトは sparse checkout に無いため、変更した10個の正本 CSS に該当するバンドル区間を差し替え、一致を検証。
- 旧用語集を前提とするテストと現行資料 `docs/gameplay_agent_reference.md`、`docs/shisha_reference.md`、`docs/review_scope.md` を更新。
- 新規 import なし。セーブ処理のスキーマや既存フラグは変更せず、未知フラグを許す既存の移行処理を維持。

## 洗い出し

- 導線: `remake/js/vn/engine.js`、`remake/js/looks/vertical/talk.js`、`remake/js/core/side-area.js`、`remake/js/daily/menu.js`、`remake/js/core/chapter-menu.js` と第三章3箇所。
- データ・表示: `data/glossary.json`、`remake/js/core/data.js`、`remake/js/vn/glossary.js`。用語集専用の解放フラグ・セーブ項目は見当たらず、未知フラグは既存セーブ移行が保持する。
- テスト: `remake/test/ch3_menu_bgm.mjs`、`illness.mjs`、`samechan_story.mjs`、`ui_polish.mjs`、ブラウザの `side_area.mjs`、`look_neo.mjs`、`conversation_ui.mjs`、`mobile_doubletap.mjs` を更新。TRPG の `.trpg-help-glossary` は別のゲーム内ヘルプであり対象外。
- `data/dialogue` の台詞を検索したが、用語集へ誘導する文面は該当なし。

## 検証（終了コード）

- `node --check`（変更した現存 JS/MJS 全件）: **0**。初回は削除した `glossary.js` も対象に含めて **1**、現存ファイルのみに絞って再実行。
- `node --experimental-vm-modules remake/test/ch3_menu_bgm.mjs`: **0**。
- `node --experimental-vm-modules remake/test/illness.mjs`: **0**。初回は VM フラグなしで **1**、フラグ付きで再実行。
- `node remake/test/samechan_story.mjs`: **1**（sparse checkout に `remake/data/manifest.json` がなく ENOENT）。
- `node remake/test/browser/{look_neo,side_area,conversation_ui,mobile_doubletap}.mjs`: 各 **1**（Playwright 不在で起動不可）。
- `node remake/test/ui_polish.mjs`: **1**（Playwright 不在で起動不可）。
- 正本 CSS 10件と生成バンドル区間の一致検査: **0**。`git diff --check`: **0**。
- `./tools/check_git_safety.sh`: **127**（sparse checkout にスクリプトなし）。`python3 remake/tools/build_css_bundles.py`: **2**（同じくスクリプトなし）。
- 縦画面ブラウザ確認・スクリーンショット: **未実施**。この sparse checkout には素材と Playwright がなく、本体が PR 化時に確認する。

## 残件

- 本体で素材・Playwright の揃った環境から縦画面の会話／MENU の押しやすさをスクリーンショットで確認し、関連ブラウザテストと CI result を確認する。
- `git add -u`: **128**（共有 `.git/worktrees/wt-glossary-1201/index.lock` を Read-only file system で作成できず）。**commit/push/PR 未実施（.git 書き込み不可）**。変更は作業ツリーに残し、`PR-BODY.md` に本文案を作成済み。
