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
