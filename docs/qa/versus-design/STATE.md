# 水煙VS 縦画面の意匠と視認性

## 引き継ぎ調査と開始点

- 再開時の /workspace は空。チャットの既存PR添付もなし。GitHub のブランチ45本、関連PR・Issue、main の STATE / SCORE と作業フォルダを調べた。同じ採点ループの作業ブランチ・採点表・途中の未マージPR・専用プレビューは見つからず、現行 origin/main の 9ccc97f8dc から codex/versus-portrait-polish を開始。ルートの STATE.md は別件の読み込み計測なのでこのフォルダに記録を分離。
- [#6265](https://github.com/haseatsu114514-dot/shisha-game/issues/6265) と [画面資料 06〜12](https://github.com/haseatsu114514-dot/shisha-game/tree/issue-media/suien-20261226/issue-media/suien-20261226) に以前の写真あり。#6294 の比較用作業フォルダは別マシン。過去の写真は現行版の点数に使わず再撮影する。公開入口は [versus.html](https://haseatsu114514-dot.github.io/shisha-game/remake/versus.html)。
- 引き継いだ実装は #6150 縦画面と記念カード、#6184 画面比率と提供、#6198 フリー対戦、#6252 スタンプ、#6262 手描き立ち絵、#6294 スタートと同格の対戦モード。これらはマージ済み。旧プレイテスト codex/suien-vs-playtest-b-6050、#6078 のBGM、#6225 の本編縦持ち対応は取り込まない。
- 未完は 390×844 での現状撮影、軸・市販基準の固定、採点と改善の反復、回帰確認、Ready PR。対象は単体版の表示のみ。本編・ゲームの仕様・進行・数値・計算には触れず、マージしない。
- 起動はリポジトリ直下から `python3 remake/tools/serve_preview.py --port 8123 --test-source-stage`、単体版 `/remake/versus.html?look=vertical`。実際の描画には Git LFS の画像、remake/previews/portrait-stage/ も必要。

## R0 完了

初期版は Chromium タッチエミュレーション、390×844、DPR 1、既定のX用設定。34枚。X用の内枠は390×690、画面によって全面表示。縦比率・設定の機能を維持する。全画像はリサイズなし、スクリーンショットをWebPに格納。実機確認ではない。

- タイトル→設定→なる→あげは→審査員表→なる→勝負→入店をタップ。開票は初戦のなる、チョコレートとコーラ各6g・重い・93.7点の入力で既存の judge と announce を実行。結果はブラウザ内だけで entry.js の表示関数を公開して同じ入力と44.2点の敗北、博士戦はレモン・ミント・コーラ各4g、重い、98.4点で描画。クリア時間18分9秒の記録でカードを表示。
- 制作は他店1勝後のなる再挑戦を game.fight から開始。堅実→適量まで注ぐ→コーラ4g・チョコレート5g・ピーチ3g→ノーマル→24穴（穴あけ実技だけ既存テスト補助 good）→炭→5分→回避→吸い出し→提供。
- CPU戦は選手と設定を操作、入場を撮影。開票以降はあげは対なる、既存 makeCpuEntry をシード72で2席分生成し compareEntries → showDuelResult を実行。3本勝負は前2試合1勝1敗を指定。3票目から約220msの表示と確定後を比較。
- 作業用再撮影スクリプトは /workspace/scratch の story.cjs、craft.cjs、duel.cjs（引数 r0 等）。得点や投票コードの変更なし。最初の重点はフリー逆転時の誤認、次に制作と中継の文字、操作優先度と画面の縁。

## R1 完了

- [再採点](SCORE.md#r1-再撮影と判定) と34枚を保存。演出のみ到達。次は「勝負」と会話送りの面、選択銘柄、回避の枠、詰めの光、立ち絵の重なり、開票の帯。共通CSSには変更を入れない。
- フリーの開票は表示文言とスタンプの取り付け先だけを変更。3票目の逆転で同票表示が残らない。スタンプ連打、受信切替・CPU受信、再戦、戻る、動き軽減と320×568の補助確認を実施。友達招待は入力と取消までで通信なし。
- versus_duel、rooms、steam_lifetime、typography_css、css_wrap_guard、natural_wrap、battle_trial の7スイート通過。最終回でブラウザテストと併せて再確認する。

## R2 完了

- [再採点](SCORE.md#r2-再撮影と判定) と42枚。前回の34場面に、登場約0.92秒、4人撃破後の再開・博士・4人の審査員、スタッフロールの17%・61%、公開版相当のタイトル2サイズを追加。ロールは位置を固定して撮影。版番号はローカルの dev では生成されないため、page-boot.js と同じ属性・インライン指定を使った表示用の例。公開日時を示すものではない。
- 制作で複数ブラウザの同時実行時に待機上限を超えた。撮影を分け、待機を延ばして提供まで完了。320×568の動き軽減でも審査員、味の絞り込み、左右反転、拡大を含めて確認。模擬友達戦で部屋終了後にスタンプが外れ、戻れることを確認。
- R2で判明した版番号、決勝、タイトルの縮小と機材、発言の色補間をR3で対処。採点基準そのものは変更なし。作業中に main が #6225 まで進んだため、PRの統合チェックも確認する。

## R3 完了

- [再採点](SCORE.md#r3-再撮影と判定) と61枚を保存。決勝、版表示、320×568の折り返し、発言の切替を確認。前回に加えて制作の補助5場面、3票目後の発表、VS内予告12カット・特典の拡大を確認した。予告は動き軽減で手送り。クリア特典の合言葉が出る画面の画像は掲載せず文字寸法のみ確認。
- 撮影が退場の幕と重なった登場場面は別の起動で約1.4秒後に再撮影。勝負の操作や待ち時間は変更していない。3票目の逆転の表示と会話、開票、終幕も目視した。
- 7スイートと look_vertical の versus-title-battle-mode、versus-mix-hold-keeps-next-leaf が通過。R4では残る2か所を直し、該当画面を撮り直して最終判定する。

## R4 完了・レビュー用

[最終判定](SCORE.md#r4-最終判定) は6軸すべて9/10、固定基準は各9。タイトルと単体版内の予告を19枚撮り直した。冒頭と、背景移動を約15.9秒の位置で止めた時点を比較。R0からの撮影枚数は34・34・42・61・19で計190枚。すべて390×844、WebPの寸法と参照先を検査。各回の同じ画像名で比較できる。最終版はR4にある名前を優先し、それ以外はR3。

- 変更は remake/versus.html、remake/css/versus*.css、remake/js/versus/duel-result.js とこの記録。既存の立ち絵を再利用。スタンプの表示先と開票の見出し以外に対戦中のJS変更なし。本編、進行、数値、審査と採点、通信は変更なし。
- 最終ローカル確認はすべて通過。リポジトリ直下から `node remake/test/versus_duel.mjs`、`node --test tools/versus-room/rooms.test.mjs`（10件）、`node --experimental-vm-modules --test remake/test/steam_lifetime.mjs`（31件）、remake/test/ 配下の typography_css、css_wrap_guard、natural_wrap、battle_trial の各 mjs をNodeで実行。
- 上記プレビューを起動し、`CHROME_EXECUTABLE_PATH=/usr/bin/chromium`、`BASE_URL=http://127.0.0.1:8123/remake/`、`BROWSER_TIMEOUT_MS=40000` で `node remake/test/browser/look_vertical.mjs` を実行。CASE_FILTER は versus-title-battle-mode と versus-mix-hold-keeps-next-leaf の各1回。スタンプの送受信・連打・再戦・終了後の片付けも再確認。
- 再開先は [作業ブランチのPR](https://github.com/haseatsu114514-dot/shisha-game/pulls?q=is%3Apr+head%3Acodex%2Fversus-portrait-polish)。次は現行HEADの CI / result とレビュー。オーナー指定でReadyのままマージしない。
