# main の失敗一覧

R1・R2 合計15件。環境起因15件（履歴不足1件、browser 14件）、実バグ0件、テスト側0件、未分類0件、判断待ちなし。集計単位は失敗ケースまたはスイートの時間切れ。時間切れで強制終了されたケースの閉鎖エラーは同じ1件に含めた。

## R1 — 2026-12-26、main 0a25d4e3c4ef710dc44feed0509b5e3ed1c91503

このパスの過去の記録は main とパス別コミット履歴に見つからず、この版から集計を開始した。
[全件 CI](https://github.com/haseatsu114514-dot/shisha-game/actions/runs/51946848028) の初回失敗も含め、スイート・コマンド・失敗箇所が同じ再発は1件と数える。
全件 CI は plan 成功、quick 136/136、browser 226/226、再試行なし。以下はローカルでのみ観測した失敗。

### E1 環境起因（ローカル、解消）

- quick / game-logic / `node remake/test/coal_training.mjs` 107–110行。署名は `git show 5facee3dccd98727cd6f40cc8b361438c9bc9b4b^:remake/js/craft/coals.js` の `fatal: invalid object name '5facee3dccd98727cd6f40cc8b361438c9bc9b4b^'.`（exit 1）。
- depth 1 のローカルで全件実行と単独実行の両方が同所で失敗。#694 前の温度曲線の比較元が欠けていた。HEAD・ソース・期待値を固定し、`git fetch --no-tags --filter=blob:none --depth=2 origin 5facee3dccd98727cd6f40cc8b361438c9bc9b4b` で親 5b2b7818 を取得後、単独で温度曲線比較まで成功。[同一 SHA の push CI](https://github.com/haseatsu114514-dot/shisha-game/actions/runs/51945283053/job/160607795016) でも当該比較を含め 136/136 成功。

## R2 — main dc92142e

R1 からの差分に対する追加検査。B1〜B14 はすべて環境起因。R1 と同じ署名を重複集計しない。

### B1 第5章の打ち上げから地図への復帰

- ch5-full-flow-2 / `node remake/test/browser/ch5_full_flow.mjs --part=2/2` / cold-party-retry、962行。縦320×568。署名は `locator.waitFor: Timeout 10000ms exceeded`、再試行タップ後の `[data-test="vt-pin-tonari"]` 可視待ち。
- ローカル2組並行の初回、自動再試行、同時に CASE_FILTER=cold-party-retry で絞った実行で同所に3回。初回は「マップを準備しています…」、絞り込み時は日付演出。意図した最初の503以外に初回の pageerror・リソース失敗なし。絞り込み時は再取得した story_routes.json と ch5_party.json が13:08:36 UTC に200。R1 CI の browser 7 は同ケースを含め初回成功。
- 打ち上げ・地図・このテストは33ファイルの変更外。3回時点では未分類（要追加調査）とし、後述の単独実行で分類を確定した。

### B2・B3 成長画面の実行上限

- B2 growth-levelup-browser-1 / `growth_levelup.mjs --part=1/2`。5分で `Timed out` が2回。最終成功は tokyo-daily-mukai-shift-exp、次は dubai-mosque-lights-board。終了処理による Target page, context or browser has been closed は tokyo-daily-visit-person-exp、dubai-mosque-lights-board、perk-totals-no-numbers に波及。R1 CI は2.7分。
- B3 growth-levelup-browser-2 / 同 --part=2/2。初回は LOAD-before-lesson-import-finishes 成功後に5分上限。終了時に FESTA-revisits-stay-free-without-action-XP、chapter-five-tokyo-shrine-and-dubai-mosque が同じ閉鎖エラー。再試行は時間内に終了し B4 のみ失敗。R1 CI は3.9分。

### B4 成長画面の寸法

growth-levelup-browser-2 / touch-gauge-chip-night / growth_levelup.mjs:1022、support.mjs:155。`.lvup-plate` で `Clipped control: LEVEL UPLv.1 →Lv.3×4`、visible・contained は true、textFits は false。初回は同ケース成功、再試行で失敗。単独で寸法を観測すると client と scroll はどちらも557×138、次の札は500×138で成功。対象は従来舞台844×390。変更範囲に当該CSSと成長処理なし。

### B5 セーブ復帰

save-load / chapter-retry-distinguishes-dialogue-503-from-stale-import / save_load.mjs:176。`vt-text`「入口に洞吹がいた」の可視待ちで Timeout 10000ms。並行時の初回失敗、変更なしの自動再試行で成功。R2 にこの台詞・復帰処理の変更なし。

### B6 デバッグ画面

debug-tools / debug_tools.mjs。2回とも5分の `Timed out`。minigames-stop-title-bgm-and-restore-on-close 成功後、part2 の vt-title-new 可視待ちで終了処理による Target page, context or browser has been closed。R1 CI は3.1分。

### B7 炭の準備表示

craft-scenes / craft_readiness.mjs:199 / cube-coals-keyboard-and-automatic-removal。heat_cube_lit.webp を保留して craft-loading 可視待ちが Timeout 10000ms。session.js の waitForBenchAssets が素材待ち中のみ出す表示。並行時の初回のみ失敗、同じ条件で再試行成功。R1 CI は2.3分で成功。

### B8〜B10 章タイトルの経過時間

chapter-titles / ch1_title_motion.mjs。R1 CI は5.6分で全件成功。R2 の変更に章タイトルの実装・素材・検査なし。

- B8 pc-4800ms-original-pixels-and-input-guard、109行の総時間 4780ms 以上5400ms 未満に対し6068.7 / 6159.8ms。表示後は4800.6 / 4800.8ms。
- B9 touch-4800ms-original-pixels-and-input-guard、同じ行で5531.6 / 5763.9ms。表示後は4800.8 / 4800.5ms。B8・B9とも画像 ready、ジングル1回。超過は表示開始前。
- B10 reduced-motion-static-and-readable、158行の 1680ms 以上2400ms 未満。初回成功、再試行で範囲外。ログに実測値なし。

### B11・B12 斧投げ

axe-throw-main / axe_throw.mjs の stopGaugeOnFrame（46行）。PC のボタンが有効かつ描画フレームの値が目標±0.009に入るのを12秒待つ。いずれも同一実行の再試行で成功。R2 の axe-pull-input はフリックの離し判定と表示、axe-bar は店の練習入口の変更。両ケースは単体起動のPCで、フリックより前の照準ゲージ待ち。

- B11 flight-ui-pc、169行 `Visible gauge never reached 0.96`。
- B12 rules-pc、203行 `Visible gauge never reached 0.5`。

### B13 夜のスロット

progression-recovery-daily / play_feedback.mjs:202 / slot-1-spin-before-next-map-or-morning。`.reel-night .rw-strip.spinning` 可視待ち Timeout 30000ms。並行時の初回失敗、同一条件の自動再試行成功。R2 の変更にリール・日送りなし。

### B14 画像を遅らせたときの章タイトル

chapter-titles / ch1_title_motion.mjs:167 / delayed-image-keeps-previous-scene-and-full-reading-time。直列の初回で `Date.now() - drawnAt >= 4700` が偽。並行2回と直列再試行は成功。計測用コピーで同じ失敗を観測した回は、Playwright が表示を検知してから終了を確認するまで4392ms、ページ内の画像追加から終了まで4813.9ms。表示時間自体は保たれ、待機処理が表示を検知するまでの遅れで差が生じた。

### 単独実行による分類根拠

dc92142e、Node 22.24.0、Playwright 1.62.1。並行の2組が終わってから、同じサーバー・SHA・検査・制限時間で実行した。判定、待機上限、ゲームの変更なし。

- B1 は ch5-full-flow-2 が6.8分で成功。再試行後の通信回数2、打ち上げ済み、席 minto、51日目の昼まで通った。
- B2〜B4 は growth-levelup-browser-1 が3.6分、同2が3.1分で全ケース成功。B6 は debug-tools が4.2分で全ケース成功。5分の制限内で閉鎖エラーも解消。
- B5・B7・B11〜B13 は自動再試行に加え、CASE_FILTER で各ケースを単独実行して全件成功。
- B8〜B10 は画像読み込みも総時間に含む。ゲームは ch1-title-motion.js の begin で画像を配置してから通常4800ms、動きを減らす場合1700msを計る。直列でも B8 は5525.9 / 5614.4ms、B9 は5535.2msの後4971.6msで成功。B10 は直列2回成功。計測用コピーで Resource Timing を読むと、PC は画像取得777.1ms、表示4800.5ms、総計5625.8ms。タッチは取得566.8ms、表示4801.2ms、総計5405.6ms。Playwright 同梱の通常版 Chromium で同じ検査を実行すると PC は4909.4msで成功し、タッチは5744.3msで失敗した。画像取得時間と表示検知の揺れは残るため、章タイトルのローカル実行を全件成功とは扱わない。
