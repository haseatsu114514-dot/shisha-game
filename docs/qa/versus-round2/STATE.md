# 水煙VS 第2回の進捗

- 前回の [#6300](https://github.com/haseatsu114514-dot/shisha-game/pull/6300) は未マージ、Ready。前回の評価は引き継がず、先端 bc333c4d9778f2bcae2d33acdaca3aaf8504543f に対して第2回の差分を分離する。既存の記録・本編・ゲームルール・判定・数値は対象外。マージしない。
- 先に3タイトルとSFC版2作品の実画面を取得し目視。[REF.md](REF.md) に引用元と観察、[SCORE.md](SCORE.md) に基準を固定。次は撮影・並置と初回採点。比較資料は /workspace/refs、撮影補助は /workspace/scratch にある。画像は資料に限って引用する。

## R0

3d9cfcedで参考・基準を固定。Chromiumタッチ、DPR1、390×844、初期設定X。R0は比較用17組。素材はLFS取得後、未読込で空の顔が出た写真や入場・判定を通過した写真は破棄。共通の動画時刻を保証できないため、登場は390/1450ms、完全勝利は795/1710msにCSSを一時停止。開票と入場の進行にはPlaywrightの時計を併用。制御は撮影環境だけ。

- /workspace/scratch の story.cjs（タイトル→設定→店主→入場、4店済みの再開）、results.cjs（初戦なるにチョコとコーラ各6g、重い、93.7と44.2点。博士はレモン・ミント・コーラ各4g、98.4点。既存judgeとannounce、result、記念カード18分9秒）、duel.cjs（あげは対なる、シード77からmakeCpuEntry、compareEntries、前2戦1勝1敗、showDuelResult、半分先生も確認）、craft.cjs（あげは撃破後のなる再挑戦、堅実、コーラ4・チョコ5・ピーチ3、ノーマル、24穴、5分→回避→提供）。ブラウザ内でのみ表示関数を呼び出せるようにしている。
- サーバーはリポジトリ直下から python3 remake/tools/serve_preview.py --port 8123 --test-source-stage と、同じファイルに撮影用関数の公開を加えた scratch/serve.cjs の8124。/remake/versus.html?look=vertical を使用。短時間の動きを実時間で撮り逃したため一時停止で再撮影。ゲーム側の時計や計算は変更しない。
- 最低点順に制作文字と演出、画面外周、選択・開票・結果の視線誘導を直す。次回は同じ画面を撮影し、比較と再採点。

## R1

- 先に制作の文字と斜め帯を修正、共通外周・選択・投票・勝敗を調整。R0と同じ経路で390×844を全58枚撮影。17組と工程帯2時点を保存。表示文字1,606件に寸法違反なし。
- 絵を広げたタイトルの歯車、結果の手とスチル、蒸らしの内訳の空きを次に調べる。R1とR0の条件を揃えるため、作業台の配合・決勝までの人数・判定は引き続き同じものを使用。

## R2

- R1の修正・採点を35fb0930で保存。タイトルの絵と下端、選手と席の操作、蒸らしの集計、判定と得点の間隔、勝者の手、半分先生の内訳が再調整の対象。R2の撮影はR0と同じ条件。小画面確認は別に実施する。
- 設定は起動時X用。攻略で開始した時は既存の自動全画面化で縦長に切り替わる。選手選択・作業台・開票・結果はX用のままでも撮る。全群とも撮影範囲は画面全体の390×844。

## R2 確認結果

- 390×844の58枚と補足8枚。追加の通常勝利は同じ配合で62点、2対1。通常宣言は260/1110ms、勝利報酬は180/740/1480ms。判定は8群の最低でA〜Gが各9/10。並置と減点、変更前後9組は [SCORE.md](SCORE.md) からたどれる。原図、引用元と観察は [REF.md](REF.md)。小画面用を除く採点写真で表示テキスト候補1,770件、寸法違反0。ゲーム内で参照する図版を追加したのは専用の外周SVGだけ。
- 320×568、動き軽減も確認。X用とフルの切替、みんと選択、審査員データの開閉、あげは選択と3本勝負、選手データの開閉とタイトルへの復帰。主要操作は画面内。スマートフォン実機・実回線の対人戦は含まない。
- 既存テストの変更なし。水煙VS専用の表示・見出しと個別の検品記録だけを変更。CPUの反応が髪にかかる場合、棚の長い銘柄の折返し、記念カード下端の密度は減点として残した。

### ローカル検証（全通過）

|範囲|実行内容|
|---|---|
|対戦と制作|node remake/test/versus_duel.mjs、node --test tools/versus-room/rooms.test.mjs（10件）、node --experimental-vm-modules --test remake/test/steam_lifetime.mjs（31件）、node remake/test/battle_trial.mjs|
|390×844 ブラウザ|remake/test/browser/look_vertical.mjs を CASE_FILTER で個別実行。versus-title-battle-mode はタイトル・招待・復帰・2モードの配置、versus-mix-hold-keeps-next-leaf は長押し解除時の銘柄維持。Chromiumのタッチ、DPR2、8123の開発用配信。|
|文字・表記|remake/test の typography_css、css_wrap_guard、natural_wrap、tools の check_legacy_terms.py と check_typo_regressions.py|
|ビルド・配信|変更JS4本の node --check、remake/tools/build_js_bundle.mjs --check、build_css_bundles.py --check、remake/test の slim_deploy と stamp_deploy、git diff --check|

次は #6300 のブランチに対する第2回のReady PR。作成後のチェック状況はPRの現HEADを参照。マージは行わない。
