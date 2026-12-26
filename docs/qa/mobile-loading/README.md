# モバイル読み込みの再計測

リポジトリのルートから実行する。Node.js 24.19.0、Python 3、Git LFS の実体と Chromium を使う。基準は Chromium 154.0.8037.57。異なる版は JSON の `browser` で区別できる。計測の対象と予算は [STATE.md](../../../STATE.md) に記載。

## 配信モデルの準備

変更前後でそれぞれ空の一時ディレクトリを使う。`stamp_deploy.py` が HTML や CSS を書き換えるため、作業ツリーへのリンクを作らず、実ファイルをコピーする。比較中は版と日時を固定する。

```bash
npm ci --prefix remake/test/browser
npm ci --prefix remake/tools
node remake/tools/build_js_bundle.mjs
stage=$(mktemp -d)
cp -RL remake data assets experiments icon.svg "$stage/"
mkdir -p "$stage/promo/img"
git show HEAD:promo/img/logo-s.webp > "$stage/promo/img/logo-s.webp"
python3 remake/tools/stamp_deploy.py "$stage" --build 0a25d4e --built-at '2026-12-26 21:16'
python3 remake/tools/serve_load_audit.py --directory "$stage" --port 8560
```

別の端末で、場面を呼び出すソース版も起動する。どちらもローカルで gzip・Range・600 秒キャッシュを有効にする。

```bash
python3 remake/tools/serve_load_audit.py --directory . --port 8561
```

## 計測

3つ目の端末で実行する。Chromium は `CHROME_EXECUTABLE_PATH`、`/usr/bin/chromium`、Playwright 管理の実行ファイルの順で探す。ポートを変える場合は `PUBLISHED_URL` と `SOURCE_URL` に末尾が `/remake/` の URL を指定する。

```bash
OUTPUT=../loading-full node docs/qa/mobile-loading/measure.cjs
# 一部だけ再計測する例
OUTPUT=../loading-recheck node docs/qa/mobile-loading/measure.cjs map shop,shopGear
```

- 引数なしで全31場面を実測順に処理する。カンマ区切りは同じページで続けて開く。個別に測り直すときも `measure.cjs` の `batches` と同じ組を指定する。初回と再訪は同じコンテキスト内の別ページ。画面は 390×844、下り 10 Mbps、上り 3 Mbps、遅延 70 ms、サービスワーカー無効。
- 直接起動は 8560 のナビゲーションから計時する。ゲーム内の遷移は 8561 の起動後、各章は通信の静止とフォントの準備から 2.2 秒、ほかはフォントの準備から 3.5 秒待って測り始める。準備中は帯域制限をかけない。
- 出力は場面ごとの JSON と初回の PNG。各行に初回・再訪の区別、対象 UI 到達 `domMs`、表示 `ms`、表示時の転送量 `readyBytes`、先読みを含む総転送量 `bytes`、転送量順の `files`、エラー `errors` を残す。未取得の LFS 画像や HTTP エラーは `issues.txt` にも追記する。試行ごとに新しい出力先を使う。
- フレーバー診断 `quiz` は外部写真に依存するため、30場面の合計とは別に扱う。

## VS相手選択の時刻を照合する

通常の `select` はタイトルを開いた後、Playwright の `locator.tap()` が要素の安定を待ち、操作完了の応答が戻った後に画面の準備を確認する。R11では画面側でも計測した。基準版と対策版の配信先を交互に指定し、下記を両版で3回ずつ実行する。計測に使うファイルは両版共通。出力先は実行ごとに変える。

```bash
VS_CLOCK=browser PUBLISHED_URL=http://127.0.0.1:8560/remake/ \
  OUTPUT=../vs-before-1 node docs/qa/mobile-loading/measure.cjs select
```

`.sv-title.sv-gallery-ready` の出現時に中央へタッチを送る。ナビゲーションからタッチ・クリックの受理、選択済みの札の出現、画面内の画像と書体の準備、さらに2フレーム後までの時刻が `rows[].info` に入る。両版でそれぞれ表示時間の中央値を選び、その回の受信量と一緒に集計する。[全42行と各回の上位5ファイル](vs-timing.csv) の時刻は各ページのナビゲーション開始からのミリ秒。転送量は同じファイルへの複数区間の要求を合算している。

[初回調査](before.csv)は当初の値のまま保存した。ブラウザー内計時による30場面の比較には、変更前の `select` の2行だけを上の `R0` の中央値に置き換える。変更後は[採用値](after.csv)をそのまま使う。従来の操作待ちを含む合計と差は [STATE.md](../../../STATE.md) のR11、R14、R15に併記した。

R0とR10の交互測定に続き、R10-recheck（同じ版で手順を再現）、R12、R13、R14、R15を各3回測った。初回と再訪を分けて計42行。R12、R13は不採用。R14以降はゲーム内で表示に必要な札の準備を優先し、すぐ勝負へ進む場合は対戦の準備を始める。採用したR15ではさらに報酬の箱を選択と同時に取得する。
