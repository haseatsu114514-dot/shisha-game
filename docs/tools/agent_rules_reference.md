# AGENTS.md 参照レイヤー（必要時だけ読む詳細）

毎回読む共通ルールは `AGENTS.md`。ここは該当作業の節だけ開く。`@AGENTS.md` が展開されない連携では、作業対象と同じrefの `AGENTS.md` を直接読む。

## 資料の詳細マップ

- 資料の正本と作業ごとの入口は [現行資料ガイド](../current_documentation_guide.md#日常の作業で読むもの)。
- 素材の実物構造・ライセンス・QA確認は省略しない（詳細は `docs/asset_ai_guidance.md`）。
- 公式プロモーションサイトは `promo/`（ゲーム本体と独立した静的ページ）。作り・更新・載せる範囲は `promo/README.md` に従う。

## シーシャ機材が写る画像の生成・修正

- シーシャ台・ハガル・HMD・炭・ホースが写る画像を生成・修正するときは（Codexアプリで直接生成する場合も）、[画像生成の必須手順](../shisha_reference.md#4-画像生成の必須手順機材の形と構造)を実行する: 貼る文をプロンプトに入れ、参考写真を見て（渡せるツールなら渡し）、生成後チェックで検品してから採用する。
- 参考写真と機材の資料は**非公開リポジトリ `siryou`**（https://github.com/haseatsu114514-dot/siryou ）の `shisha-hardware-reference/`（PCではゲームのリポジトリと同じ階層に `git clone https://github.com/haseatsu114514-dot/siryou ../siryou`）。機材と内装は日本のシーシャバーの写真（`web-refs/images/`）を基準にし、海外の写真（`photos/`）は構造の確認だけに使う。
- 資料の写真をゲームのリポジトリへ入れない（検知の自動化は [checks_index.md](checks_index.md) の対応表で管理）。

## PR運用の細則

- 同じファイルを変更する未マージPRがある場合は、その完了を待つか、別の作業を選ぶか、そのPRのbranchで続きをする。
- 保存済みPRの続きは既存branchで行う。`main` より遅れているだけでは毎回mergeせず、競合解消・必要な依存変更があるときだけ取り込む。
- 同じHEADの成功結果を再利用する。無関係な変更で過去の検証を失効扱いしない。
- CI待ちだけになったら、対象PR・現HEAD・残る必須checkを一度確認する。同じ「実行中」「マージ保留」の報告や短間隔の再照会を繰り返さず、待機中は他の有益な作業を進める。成功・失敗・timeout・cancelなど判断材料が変わった時だけ報告・対応する。セッションを終える場合は保留理由と次に確認する条件を一度だけ残す。古いHEADの失敗や、再実行で成功に置き換わった結果を停止理由にしない。
- AIの交代は、変更をpushしたうえでPRかIssueに DONE / TODO / TEST / NEXT を書くだけでよい。後任はそのbranchで続ける（保存の核ルールは `AGENTS.md`）。

## CIの内部仕様

- quick（ブラウザ不要の検査）は毎回すべて動く。PRのbrowser（Chromium）は変更ファイルに関係するスイートを実行時間の見積もり（`estimatedMinutes`、未設定時は `weight`）で最大16グループに分けて動かす。全件は毎晩mainで動かす。
- 「関係するスイート」は、`suites.json` の `paths` に当たるものと、テスト自身が変更ファイルを名指ししているもの（`import` や読み込み先）、テストが見る画面の部品（`data-test` やclass名）を変更ファイルが作っているもの。後の2つは `tools/ci/lib.mjs` が毎回テストと `remake/js` から読み取る。`paths` には、テストが名指ししないもの（CSS・台詞・画像など）だけを書けばよい。起動や全体に効く共通ファイルは `always_all` に置き、変えたPRでは全件を動かす。手書きの `paths` だけに頼っていた時は、書き漏れた変更が検査を壊しても夜まで気づけなかった（#1787）。
- ファイルを消す・改名する時は、それを指す `paths` も直す（何にも当たらない条件は `tools/ci/test_ci.mjs` が検知する）。
- `weight` が5を超えるスイートは作らない（PRで動かず、壊れたことに夜まで気づけないため。`tools/ci/test_ci.mjs` が検知する）。長くなったら `suites.json` の `parts` で分ける。1ファイルが長い時は `remake/test/browser/part.mjs` の `onlyPart` を通し、`--part=1/2` のように登録順で分ける。CIの記録で所要時間が `timeout` の7割を超えたスイートも、`timeout` は延ばさず同じように分ける（CIの機械が遅い日に、時間切れで落ちるため）。
- Draft PRではbrowserを動かさない。結果が必要になったら Ready for review にする（その時点のheadで動く）。mainへのpushはquickだけ。browserの全テストは毎晩（03:17 JST）mainで動く（夜間の失敗の扱いは `AGENTS.md` の最優先ルール）。
- テストの追加は `tools/ci/suites.json` に1件足す。手元では、プレビューサーバーを先に起動して `node tools/ci/run.mjs --kind quick` / `--kind browser --suites <id>` で同じものを動かせる。起動とテスト入口の詳細は `remake/README.md`。
- CIのcheckoutは必要なフォルダだけ（約0.7GB）にし、ファイル一式を取らない。新規画像（Git LFS）はキャッシュ経由で取得する。
- workflowファイルの増設禁止は [checks_index.md](checks_index.md) 経由で `tools/check_agent_docs.py` が検知する。

## GitHub連携（API経路）の手順

- checkoutを持たない連携経路では、最新mainのSHA・作業branchのhead・既存PRの変更ファイルをAPIで確認する。ローカルのroot/hooks検査は「対象外」とし、実行済みとは報告しない（結果の区別記録は `AGENTS.md` の核ルール）。
- API保存は最新mainを親に別branchを作り、対象ファイルの現在blob SHAまたは親treeを確認してcommitする。無関係なtreeを置き換えず、ref更新でforceを使わない。

## リポジトリ取得の詳細

- 既存の作業場所では、ファイルを展開するコマンドごとに `GIT_LFS_SKIP_SMUDGE=1` を付ける（例 `GIT_LFS_SKIP_SMUDGE=1 git switch <ブランチ>`）。他の作業者と共有するcheckoutやworktreeでは共通のGit設定を変えない。
- AI専用の新しいcloneを作る場合は、git-lfsを用意し、次のように最初の展開から自動取得を止める。`--local` の設定はこのcloneとそこから作るworktreeに限られる。

  ```bash
  GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 --filter=blob:none --sparse https://github.com/haseatsu114514-dot/shisha-game.git
  cd shisha-game
  git lfs install --local --skip-repo --skip-smudge
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout set --no-cone '/*' '!/*/' '/remake/' '/data/' '/assets/' '/promo/' '/tools/' '/brand/' '/experiments/' \
    '/.claude/' '/.agents/' '/.github/' '/.githooks/' '/docs/' '!/docs/archive/' '!/docs/qa/*/' '/asset_sources/' '!/asset_sources/*/' '/asset_sources/shisha-hardware-reference/'
  ./tools/enable_git_hooks.sh
  ./tools/check_git_safety.sh
  ```

- `asset_sources/` や `docs/qa/` の特定フォルダが要るときは `GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add '/asset_sources/<フォルダ>/'` で対象を広げる。範囲外に新しいファイルを足すときは `git add --sparse <パス>`。
- リポジトリのルートで `git lfs pull --include="<必要なファイルのパス>"` を使う。上限超過時に範囲を広げて再試行しない。
- 一問一答の書き出しでは `asset_sources/x-qa/` を作業対象に含め、`git lfs pull --include="asset_sources/x-qa/illust/*.webp"` で挿絵を揃える。ロゴは通常Gitの `promo/img/logo.webp`。フォルダ全体のLFS取得例があっても、原画・過去の出力・ZIPの取得は不要。
- ポインタのままの素材で画面を判定しない。本編の画像・DJ音声が一式必要な検証では `bash tools/ci/lfs_images.sh fetch` を使う。取得できなければ不足パスと実施できなかった検証を明記する。

## 画像と Git LFS の運用詳細

- `asset_sources/` の画像（png/jpg/jpeg/webp/gif）・動画（mp4/webm/mov）・zip・pdf は、既存分も含めて Git LFS（2026-11-11 オーナー決定で一括変換。履歴は書き換えていない）。例外は、CIが中身を読むフォルダ（`tools/ci/suites.json` の `sparse` にある `asset_sources/…`）と `asset_sources/shisha-hardware-reference/` で、同じ生成ブロックで通常Gitのまま。
- LFSの送信は `.githooks/pre-push` が担う。`--skip-smudge` は自動ダウンロードだけを止める。上限超過時もフックやLFS属性を外して送信しない。
- 規定以外の一括LFS変換は、オーナーの依頼があるときだけ行う。
- 生成した画像・音声は、使う素材を `assets/` 等の所定位置、原画・元データを `asset_sources/` に置いてcommitする。選定中の候補、保存指定のある比較画像、配布用ZIP、検査入力も残す。
- 同じ入力から作り直せる試し書き出しや一時ZIPは作業用フォルダに出し、必要なファイルだけパスを指定して追加する。既存の追跡ファイルはこの判断で削除しない。

## 任意ツール（必須手順にしない）

- 既存の試作ツール（`tools/pr_change_preflight.py`、`tools/sequential_merge/`、job checkpoint 等）は任意で、必須の手順にしない。
- 利用枠残量は公式に見える場合だけ参照し、推測しない。Macでは任意で `python3 tools/agent_quota_guard.py check codex|claude` を使える（[詳細](agent_quota_guard.md)）。
