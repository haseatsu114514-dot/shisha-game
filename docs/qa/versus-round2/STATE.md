# 水煙VS 第2回の進捗

- 前回の [#6300](https://github.com/haseatsu114514-dot/shisha-game/pull/6300) は未マージ、Ready。前回の評価は引き継がず、先端 bc333c4d9778f2bcae2d33acdaca3aaf8504543f に対して第2回の差分を分離する。既存の記録・本編・ゲームルール・判定・数値は対象外。マージしない。
- 先に3タイトルとSFC版2作品の実画面を取得し目視。[REF.md](REF.md) に引用元と観察、[SCORE.md](SCORE.md) に基準を固定。次は撮影・並置と初回採点。比較資料は /workspace/refs、撮影補助は /workspace/scratch にある。画像は資料に限って引用する。

## R0

3d9cfcedで参考・基準を固定。Chromiumタッチ、DPR1、390×844、初期設定X。R0は比較用17組。素材はLFS取得後、未読込で空の顔が出た写真や入場・判定を通過した写真は破棄。共通の動画時刻を保証できないため、登場は390/1450ms、完全勝利は795/1710msにCSSを一時停止。開票と入場の進行にはPlaywrightの時計を併用。制御は撮影環境だけ。

- /workspace/scratch の story.cjs（タイトル→設定→店主→入場、4店済みの再開）、results.cjs（初戦なるにチョコとコーラ各6g、重い、93.7と44.2点。博士はレモン・ミント・コーラ各4g、98.4点。既存judgeとannounce、result、記念カード18分9秒）、duel.cjs（あげは対なる、シード77からmakeCpuEntry、compareEntries、前2戦1勝1敗、showDuelResult、半分先生も確認）、craft.cjs（あげは撃破後のなる再挑戦、堅実、コーラ4・チョコ5・ピーチ3、ノーマル、24穴、5分→回避→提供）。ブラウザ内でのみ表示関数を呼び出せるようにしている。
- サーバーはリポジトリ直下から python3 remake/tools/serve_preview.py --port 8123 --test-source-stage と、同じファイルに撮影用関数の公開を加えた scratch/serve.cjs の8124。/remake/versus.html?look=vertical を使用。短時間の動きを実時間で撮り逃したため一時停止で再撮影。ゲーム側の時計や計算は変更しない。
- 最低点順に制作文字と演出、画面外周、選択・開票・結果の視線誘導を直す。次回は同じ画面を撮影し、比較と再採点。
