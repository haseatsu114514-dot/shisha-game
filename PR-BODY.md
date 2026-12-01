# 第1章冒頭の BGM・背景・縦画面立ち絵を調整

関連: #4557 / #4558 / #4561。ドット背景の絵側の所見は #4484 に引き継ぐ。

## 変更

- 第1章の無音コールドオープン開始時に `tonari` BGM の読み込みを開始し、章題終了後にだけ再生する。ロード画面の待機は追加しない。
- 縦画面の冒頭2行目だけを右端へパンする CSS を削除し、同じ室内の視点を中央に固定した。
- 縦画面で1人表示の私服みんと `ura_smile` の横アンカーを可視範囲に合わせ、2人配置・大きさ・縦位置は維持した。

## 原因と確認

- BGM は場面入口の `playBgm` まで読み込みが始まらず、`tonari.mp3` の取得・メディア準備が場面表示と並走していた。台詞送り待ちはない。`preloadBgm` の `canplay` を活用し、無音場面の間に準備する。
- 背景の飛びは2行目の `portrait_shot: counter` と縦画面 CSS の右端寄せの組み合わせ。ドット・従来絵の両方に効いていた。
- ドット原画 `remake/img/backgrounds/dot/bg_tonari_inside_day.webp` の床に濃い三角形を確認。従来絵には同形がなく、原画側のため本 PR では画像を変更しない。#4484 向けの具体的な文案は `UNIT-RESULT.md` に記載。
- みんとの `ura_smile` は画像の可視範囲中心が幅の約46.5%で、共通アンカー約50%とずれていた。主要な1人場面に使う人物の原画も確認し、追加の画面確認候補を `UNIT-RESULT.md` に記載。ドット立ち絵の通常顔は同じ配置ロジックで、当該 `ura_*` 衣装にはドット差し替えがない。

## 検証

- `node --check remake/js/chapters/ch1.js`、`node --check remake/js/looks/vertical/talk.js`: 各終了コード 0。
- `bgm_readiness.mjs`、`bgm_packed_cache.mjs`、`bgm_gain.mjs`: 各終了コード 0。
- `bg_day_variants.mjs`、`portrait_style.mjs`（45/45）、`portrait_framing.mjs`、`conversation_cutin.mjs`: 各終了コード 0。
- ブラウザ系 `tonari_opening.mjs`、`look_vertical.mjs`、`portrait_framing.mjs`: 各終了コード 1。環境に `playwright` と Chromium がなく、実行前に停止。

### BGM の前後秒数と計測方法

場面表示→BGM `playing`: **修正前 未測定秒 / 修正後 未測定秒**。この疎な checkout に本編音源・背景の作業ファイルとブラウザ実行環境が揃わず、iPhone 相当の実測はできなかった。完了判定前に縦 390×844 で複数回、場面表示の `performance.now()` と BGM 要素の `playing` 時刻の差を計測する。Network Resource Timing の `responseEnd` と `canplay` も記録し、取得待ち・メディア準備・トリガー待ちを秒単位で分離する。前後の中央値、ポエム無音、他章冒頭を確認する。

## 残件

- 縦画面ブラウザで BGM の前後秒数（目標1秒以内）とロード画面の所要時間を実測する。
- 背景・立ち絵の修正前後スクリーンショットを同じ 390×844 で撮る。1人場面の追加候補とドット通常顔も確認する。
- #4484 に `UNIT-RESULT.md` の床の所見を引き継ぐ。

現時点では上記の実画面検証が残るため、PR を作る場合は Draft が妥当。
