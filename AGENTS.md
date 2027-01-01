# AGENTS.md — 共通AI開発ルール（唯一の入口）

Codex / Claude Code 共通。Claude Code は `CLAUDE.md` の `@AGENTS.md` から読む。**本書を起点に、今回の作業に必要な資料だけ参照する。** 本書は核ルールだけを置き、特定作業向けの詳細手順は [参照レイヤー](docs/tools/agent_rules_reference.md)、自動チェックの担保範囲は [自動チェック台帳](docs/tools/checks_index.md) に分けてある（2026-11-15 最適化。1ルール1か所）。

## 対象・優先順位

- 本編の実装・起動・公開は `remake/`。フォルダ案内は [現行資料ガイド](docs/current_documentation_guide.md)。
- 最新の明示的なユーザー指示を、古い仕様・Issueコメント・引き継ぎ・スキルの担当メモより優先する。依頼された仕様変更や、すでに指示された結論・得た承認に再承認を求めない。
- UIを設計・改修するときは [game-ui-frontend](.claude/skills/game-ui-frontend/SKILL.md)、実画面・操作・視認性の確認には [game-playtest](.claude/skills/game-playtest/SKILL.md) を読む。
- 永続ルールは既存の正本へまとめる。過去の引き継ぎ・テスト記録は履歴。

## 着手前

- Issueの予約は廃止。旧手順には従わず、予約待ちで止めない。関連Issueと開いているPRに同じ変更がないかだけ確認する。

## 作業の進め方

- 依頼には必要な調査・実装・関連調整・検証・commit/push・PR作成を含む。細部は自律的に判断する。
- 確認するのは、依頼外の重大な仕様変更・結果を大きく変える曖昧さ・破壊的操作・新しい権限や公開範囲のときだけ。
- WARN・旧資料との差・CLI不在・利用枠不明だけで止めず、事実を確認してCLIか[認証済みGitHub連携](docs/tools/agent_rules_reference.md#github連携api経路の手順)で進める。権限拒否は別アカウントや別経路で迂回しない。
- 変更は依頼範囲に収める。設定・台詞・素材・報酬・改行は現行の正本とスキーマに合わせる。[資料の選び方・現行設定の確認](docs/current_documentation_guide.md#現行設定の確認)と、[検査の一覧](docs/tools/checks_index.md)を必要時に読む。
- 好感度イベントを追加・変更・接続するときは、全章共通の[交流の時系列ルール](docs/gameplay_agent_reference.md#交流の時系列ルール必須)を必ず守る。好感度と大会進行・面識を同一視せず、大会後に遅れて読む場合の分岐を実装・検証する。
- シーシャ台・ハガル・HMD・炭・ホースが写る画像を生成・修正するときは、[画像生成の必須手順](docs/shisha_reference.md#4-画像生成の必須手順機材の形と構造)を実行する（参考資料の運用は [参照レイヤー](docs/tools/agent_rules_reference.md)）。
- 新規作業は最新 `origin/main` からbranchを作る。保存済みPRの続きは既存branchで行う。

### 流れを止めない（2026-10-23 オーナー方針）

- mainのCIが赤いときは、その修正を最優先にする（夜間の全件実行の失敗も同じ）。
- 1つのPRは小さな変更にする。大きなIssueは検証できる単位に分ける。
- pushは区切りごとにまとめる。小さな修正を何度もpushしない（pushのたびにCIが最初からやり直しになる）。
- 予約・引き継ぎ・CI・事前チェックなどの仕組みは、オーナーの依頼があるときだけ増やす。ゲームの作業中に自分で仕組みを足さない。

## 検証・PR・マージ

- 起動は [remake/README.md#起動](remake/README.md#起動)、テスト入口は [同#テスト](remake/README.md#テスト)（README全体は読まない）。変更箇所と危険度に応じ、局所再現→関連回帰の順に確認する。表示・文言の小変更に全章通しや全種類の総当たりを要求しない。保存・進行・共通基盤には必要な境界回帰を残す。ゲームデータを編集したら関連リンタ・テストを確認する。
- 現行必須checksの無断省略、失敗の隠蔽、assertion・判定の緩和は禁止。成功・失敗・timeout・cancel・未実施を区別して記録する。
- **ゲームUIは縦画面のみ。** 新設・改修は `/remake/?look=vertical` をスマホ縦サイズで開き、実画面と操作入口を確認。`remake/css/look-vertical*.css` と `remake/js/looks/vertical/`、状態・処理を変えるなら参照先の共通コードもたどる。単体の試遊・全画面を含め、横向きプレイを実装・復活させない（[縦持ちの仕様](docs/master_spec.md#2026-11-28-縦持ちが基本vpo)）。DS風は対象外。
- **縦画面の二重描画を防ぐ（#5186）**。縦の外枠が表示を担当する間は、`#stage` の描画を再開しない。共通の進行・判定・保存と、舞台自体を縦に組む場面の変更は可。`look-default` と `look-vertical` の関連ケースで確認する。
- **画面写真・比較は縦390×844。** 操作が詰まりやすい画面は320×568でも主要ボタンを押して戻るまで確認。PR・検品記録に縦画面のサイズと確認範囲を書く。
- 未完の実装はDraft PR、完成したらReady for review にする。**CI待ちだけでDraftに留めない**。
- マージは、競合なし・現HEADの `CI / result` が成功・未解決の指摘なしを確認して行う。条件を満たすPRは速やかにmergeする（CI待ち・PR運用の細則は [参照レイヤー](docs/tools/agent_rules_reference.md)）。

### CI

- **新しいテストは、セーブや進行が壊れる恐れがあるときだけ足す**（2026-12-23 オーナー決定・#5195）。見た目・文言・寸法の変更は実画面で確かめ、テストにしない。足すときは既存ファイルへのケース追加を先に考え、縦画面・5分以内で書く。
- PRで待つ必須チェックは `CI / result`。workflowは `ci.yml`・`deploy-pages.yml`・`sequential-merge.yml` のみ。勝手に増やさない。
- CI失敗の調査・テスト追加時は [CIの内部仕様](docs/tools/agent_rules_reference.md#ciの内部仕様) を読む。

## Git Safety

checkout開始時・切替後（worktree含む）・commit/push前に `./tools/check_git_safety.sh` を実行する。hooksもcommit/pushで検査する。WARNなら続行、ERRORならそのcheckoutでの編集を止めて原因を報告する。検査項目は [自動チェック台帳](docs/tools/checks_index.md)。

### Hard rules

- mainへの直pushをしない（PRを使う）
- `git push --force` を使わない。既存履歴の書き換え（`git lfs migrate import` 等）をしない
- `--allow-unrelated-histories` を使わない
- 回避目的でdefault branchを変更しない
- 他担当の未マージbranch・未コミット変更を上書きしない

## 画像と Git LFS

- `assets/`・`remake/img/` の png/jpg/jpeg/webp/gif は、`.gitattributes` により**新規追加分だけ** Git LFS。既存画像は `.gitattributes` 末尾の生成ブロック（`tools/gen_lfs_legacy_attributes.sh`）で通常Gitに固定してあり、手で消さない。
- AIは既存の作業場所とキャッシュを再利用する。clone・worktree作成・ブランチ切替・sparse対象の展開には `GIT_LFS_SKIP_SMUDGE=1` を付ける。文書だけの作業で素材を一括取得しない。加工・検証に必要な実体は[取得手順](docs/tools/agent_rules_reference.md#リポジトリ取得の詳細)に沿って取る。
- 新規素材の追加前にgit-lfsとリポジトリのhooksを用意し、`git add` 後は `git lfs ls-files` でLFS対象を確認する。原画・納品物は残し、[再出力できる一時ファイル](docs/tools/agent_rules_reference.md#画像と-git-lfs-の運用詳細)を一緒に追加しない。

## 保存・終了・引き継ぎ

- 正本は GitHub `haseatsu114514-dot/shisha-game` のmainと作業ブランチ。区切りと終了時に変更をcommit/pushし、PRに変更・検証・残件・次の一手を書く。ローカルや添付だけに残さない。pushできなければ迂回せず、未保存の差分と再開方法を報告する。
- 終える前に `git status` と `git log @{u}..HEAD`（またはAPIのremote head照合）で、自分の未保存・未pushがないことを確認する。
- 利用枠が残り少ない・セッション終了が近いときは、大きな新規作業を始めず保存とPR整理を優先する。オーナーが望む小さな作業は続けてよい。
- オーナーが「止めてマージ」「終了整理」と言ったら、新しい実装を止め、push → 条件を満たすPRをmerge → 未完をIssue/PRに記録 → 短く報告する。
- 終了報告は結果・残件・次の一手を短く書く。
