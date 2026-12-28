# リメイク版のブラウザ回帰検証

既存の `remake/test/*.mjs` は画面・工程ごとの検証に使う。本書の追加テストは、未完だった開発者ツールのブラウザ確認と、セーブ／ロード画面の回帰に対象を絞る。ゲームコード・シナリオ・恋愛データ・セーブ形式は変更しない。

## ローカル実行

本編の表示や操作を調べるときは、リポジトリのルートで通常のプレビューを起動する。

```bash
python3 remake/tools/serve_preview.py --port 8123 --test-no-cloud-save
```

下の手順で依存を入れたら、例えば `node remake/test/browser/ch2_main.mjs` で第2章初日の配達から翌朝までを確認できる。手で開くときは `/remake/?look=vertical` を使う。

旧舞台の操作を含む検査をまとめて実行する場合だけ、上のコマンドに代えて次を使う。

```bash
python3 remake/tools/serve_preview.py --port 8123 --test-source-stage --test-no-cloud-save
```

別のターミナルで依存を準備し、テストを実行する。

```bash
npm ci --prefix remake/test/browser
cd remake/test/browser
npx playwright install chromium
cd ../../..
node remake/test/browser/save_load.mjs
node remake/test/browser/save_transfer.mjs
```

Chromeが既にある環境では、ブラウザを追加ダウンロードせず指定できる。

```bash
CHROME_EXECUTABLE_PATH=/usr/bin/chromium node remake/test/browser/save_load.mjs
```

`BASE_URL`で確認対象サーバーを、`TEST_REF`でそのサーバーが配信しているコミットを記録できる。`TEST_REF`は報告用のラベルであり、配信コミットを自動検出するものではない。対象を変えるときは、サーバーの作業ツリーとSHAを照合する。テスト用ブラウザは各ケースで新しいコンテキストを作り、プレイヤーが普段使うブラウザや保存領域を開かない。

### 本編の縦画面と互換検査

- `support.mjs` の `suite` は、どちらのサーバーでも `?look=vertical&verticalOnly=1` を縦390×844、タッチありで開く。短い画面は個別のケースに `viewport: { width: 320, height: 568 }` を渡す。マウスを検査する場合は `isMobile` と `hasTouch` を両方 `false` にする。
- `sourceStageSuite` は旧舞台のボタンや状態を参照する既存の互換検査に使う。移行時は、進行や保存の条件を引き継ぎ、実際の縦画面のボタンを操作する。縦で同じ条件を検査している重複ケースは削除する。旧仕様の見た目に合わせて本編を変えない。
- 途中経過の撮影には `portrait.mjs` の `savePortrait(page, { path })` を使う。共通の成功・失敗時の撮影と同じく、横長のウィンドウや旧舞台の画像は保存しない。失敗時は検査結果のJSONとログを確認し、本編の縦画面で再現する。過去の画像と混ざらないよう、比較する実行ごとに `ARTIFACT_DIR` を分ける。

## ミューズ本体の週次確認（[#5636](https://github.com/haseatsu114514-dot/shisha-game/issues/5636)）

週1回、最新の `origin/main` と同じ SHA の検査用チェックアウトで実施する。実行日・SHA・Chromium の版を記録し、上の手順でテスト用サーバーと Playwright を準備する。以下はリポジトリのルートから直列に実行する。各コマンドの終了コードとログを残し、失敗しても独立した入口の確認は続ける。

```bash
node --experimental-vm-modules remake/test/vn_preload_queue.mjs
node tools/ci/run.mjs --kind quick --suites loading-prefetch
node tools/ci/run.mjs --kind browser --suites resume-loading-a01,venue-arrivals,cinema,dj-club,rokuro-workshop
node remake/test/browser/axe_bar_discovery.mjs
node remake/test/browser/ch1_opening_resume.mjs
node remake/test/browser/tournament_story.mjs
```

既存の通常ケースと省データ・通信障害のケースを分けて読む。全ケースが省データ設定になるわけではない。来店と映画館の通常ケースも省データで通すには、上記の後に次を実行する。

```bash
BASE_URL='http://127.0.0.1:8123/remake/?saveData=1' node remake/test/browser/venue_arrivals.mjs
BASE_URL='http://127.0.0.1:8123/remake/?saveData=1' node remake/test/browser/cinema.mjs
```

プレイヤー画面は別ポートで `--test-source-stage` なしで配信し、`/remake/?look=vertical` を縦390×844と320×568で開く。入口ごとに新規の Chromium コンテキストを使う。通常と省データを比較するときは、初回のページ遷移前に次を実行し、遷移後に値を読み戻す。クエリだけでは本編の通信設定は変わらない。

```js
await context.addInitScript(value => {
  Object.defineProperty(navigator.connection, "saveData", { value, configurable: true });
}, saveData);
```

| 入口 | 操作と判定 |
| --- | --- |
| 第1章 | はじめから → 冒頭会話 → 初回制作。保存し再読み込み → つづきから。ひよりの目撃・初対面、制作再開も確認。 |
| 来店 | 斧投げBar、ボドゲカフェの昼と夜、クラブSEAM、ラクダレース場へ。会話からメニューへ進み、戻っても同じ枠で既読や料金が増えないこと。 |
| 映画館 | サメちゃんからの紹介 → 地図から入場 → ポスター選択 → 上映 → 地図。失敗時は無料、成功時は1,000円・1行動だけ。 |
| 大会 | 大会当日の朝と制作途中の保存から再開。掛け合い・工程・結果が開き、再試行で在庫や挑戦回数が二重に減らないこと。 |

設定だけを変えた比較を先に行い、次に対象の台本だけの応答遅延、初回503、無応答を別々に試す。入口のタップから最初の操作可能時点までの秒数、該当リクエストの回数、画像欠け・文字切れ・操作不能の有無を記録する。極端な待ちは同条件で再測定し、通常時と前回の値を添える。Chromium の模擬結果を実機の測定と混同しない。

問題は #5636 に日時・SHA・端末条件・手順・期待と実際・再現回数・ログや画面写真を記録する。進行不能は重複を検索し、既存の個別 Issue に追記するか、新規に切り出して #5636 と相互リンクする。環境エラー・未実施・時間切れは成功と区別する。

## 対象と限界

`save_load.mjs` と `save_transfer.mjs` はテスト用サーバーでも `?look=vertical&verticalOnly=1` で本編の縦画面を開く。通常プレビューでも実行できる。

`save_load.mjs` は次を確認する。

- オートセーブと旧手動3枠（#4767で手動の枠は廃止。旧データの互換読み込み用）の状態保持、枠ごとに異なる保存内容、設定・無関係な保存キーの保持。
- スキーマ5の代表的な保存の移行。能力・経験値の端数・在庫・既存の恋人関係・進行の保持と、DAY15／所持金の正規化。全スキーマの全組合せを保証するものではない。
- 未保存・壊れたJSONを読んでも、現在の状態を変更しないこと。
- タイトルの「つづきから」と地図の MENU からの保存・再読み込み、会話ログの保持、別タブの更新、公開版の更新後の復帰。
- DAY11 は縦390×844でマウス、320×568でタッチを使う。固定の予定がある間の tonari の入店制限、家での休養、夜の提出、翌日の地図とオートセーブを確認する。
- 縦持ちから横向きにすると回転案内が出て、縦へ戻すとタイトルの各行が画面内に収まり、保存内容が変わらないこと。

`save_transfer.mjs` はタイトルの DATA からの引き継ぎ、別のブラウザ環境へのファイル・コードの移行、読み込みの確認とキャンセル、旧枠・壊れた保存の扱いを検査する。縦390×844と320×568でボタンの実寸や本文の収まりも確認する。

固定画像との比較や全画面の表示保証は行わない。タッチ設定を持つChromiumによる確認であり、iPhone実機・Safari・安全領域・実機性能の検証は別途必要。第1章の通しプレイは既存の `playthrough.mjs`を必要なときに使う。

## 開発者ツールの検証

対象ツールの実装があるブランチを**読み取り用の作業ツリー**で配信し、追加テストをそこへ向ける。既存PRのブランチを書き換えたり、未マージ機能をmainへコピーしたりする必要はない。

```bash
# #278相当
BASE_URL=http://127.0.0.1:8124/remake/ node remake/test/browser/dev_tools.mjs --tools=inspect
# #279相当
BASE_URL=http://127.0.0.1:8124/remake/ node remake/test/browser/dev_tools.mjs --tools=inspect,preview
# #280相当（引数を省略すると3機能すべてを検査）
BASE_URL=http://127.0.0.1:8124/remake/ node remake/test/browser/dev_tools.mjs
```

指定したツールが公開されていなければ失敗する。mainに未実装の機能を検証済みとして扱わない。

検証するのは、インスペクターのコピーと検索、台本プレビューのHTML非実行と開閉、隔離試写の2つのローカル分岐・再開始・終了・別イベント遷移の案内、sandboxによる親画面／localStorage／sessionStorageへのアクセス拒否。すべてについてゲーム状態・台本データ・保存内容が変わらず、保存APIへの書き込みと本番VNの行／選択肢フックが発火しないことを確認する。データはテストブラウザ内のDBに一時的に加え、ファイルには書かない。

**#279は静的な台本表示、#280は対話式の台本試写。** #280で確認できるのは1行ずつの表示と同じイベント内の選択肢分岐で、`next_id`は案内だけ表示する。本番VNエンジン、立ち絵、背景、BGM、条件の評価、報酬・フラグ処理、別イベントへの実遷移、台詞組版は再現しない。このテストの成功から本編の発火条件や演出の正しさを結論づけない。

既存の `__remake.dev`はセーブを書き換える操作を含む。このテストは#278〜#280の読み取り用APIだけを対象にし、既存のジャンプ機能が保存を保護するとは主張しない。

## CIと結果

CIは[1本のworkflow](../../.github/workflows/ci.yml)で、テストの一覧は[`tools/ci/suites.json`](../../tools/ci/suites.json)にある。Node 22・固定バージョンのPlaywright・Chromiumを使い、各グループ内でブラウザ検証を直列に実行する。開発者ツールのテスト（`dev-tools`）はチェックアウトにある実装を選択し、実装がなければ未実行と明記する。

JSON結果と各ケースの画面は `.codex/artifacts/remake-browser/`へ保存する。`ARTIFACT_DIR`で保存先を変えられる。GitHub Actionsでは各グループの`browser-<番号>`にサーバーログも含めて7日間保存する。失敗したケースは成功として集計せず、終了コードを非0にする。

再開時のPR／Issue／CIの照合結果と追加の軽量化候補は、この変更のPR本文に記録する。日時付きの状態一覧を複数の正本へ複製しない。
