# 現行資料の参照ガイド（2026-10-30）

## 正本と優先順位

1. 最新の明示的なオーナー指示と取得済み承認。依頼された仕様変更に再承認を求めない。結果を大きく変える曖昧さだけ確認する。
2. 開発・Git安全ルール: `AGENTS.md` が唯一の正本。Claude Code は `CLAUDE.md` から読み込む。作業別の詳細手順は [tools/agent_rules_reference.md](tools/agent_rules_reference.md)、自動チェックの担保範囲は [tools/checks_index.md](tools/checks_index.md)。
3. 実際に動く現行コード・データ: `remake/`（[起動](../remake/README.md#起動)・[テスト](../remake/README.md#テスト)の節だけ読む）、`data/`（台詞・共有データ）、`assets/`（素材）。
4. 仕様・オーナー要望: [master_spec.md](master_spec.md)（採用済みの最新仕様を新しい順に。2026-06 の第1〜4部は `archive/` へ移した）と [owner_requests.md](owner_requests.md)（2026-10 以降の新しい順の台帳。冒頭の「読み方」から。2026-09 以前は `archive/`）。どちらも全体は読まず、題材の見出し・台帳ID・Issue番号で検索した節だけ読む。
5. 物語・人物: [brand/](../brand/README.md)（`story_and_structure.md`・`character_profiles.md`）と `data/characters.json`・`data/story_routes.json`。
6. ゲームの規則・台詞の書き方: [gameplay_agent_reference.md](gameplay_agent_reference.md)。画像・素材: [asset_ai_guidance.md](asset_ai_guidance.md)。シーシャの工程・機材・用語の参照先一覧: [shisha_reference.md](shisha_reference.md)。
7. 成長（経験値・レベル・心得の盤）: 決定は [stat-design/ADDENDUM-BOARD-LAYOUT.md](stat-design/ADDENDUM-BOARD-LAYOUT.md)、実装仕様は [stat-design/SPEC.md](stat-design/SPEC.md)（第2版）。心得の盤は通常プレイで有効。見える能力と成長の現在の扱いは [実装メモ](stat-design/README.md) と `gameplay_agent_reference.md` を参照。
8. レビュー範囲: [review_scope.md](review_scope.md)。

### 同じ事実を何か所でも確かめない

- 事実ごとの正本は [設定の一元管理の表](gameplay_agent_reference.md#1-設定の一元管理single-source-of-truth) の1か所（人物は `data/characters.json` と `brand/character_profiles.md` の該当人物、章の筋は `brand/story_and_structure.md` の該当章、機能は `spec/` の該当仕様）。正本と現行コード・台本が一致していれば、`master_spec.md` と台帳を追加で開かない。
- 正本どうし、または正本と現行コードが食い違うとき、正本に書かれていない決定を探すときだけ、題材のキーワード・台帳ID・Issue番号で `master_spec.md` と `owner_requests.md` を検索し、当たった行と節だけ読む。より新しい日付のオーナー決定を優先し、古い側の正本を直す（設定の変更を伴うならオーナーに確認する）。
- 「どの資料が上か」は資料ごとに書き分けない。この節を唯一の基準にする。

## 現行設定の確認

ゲームの設定を引用するレビュー、紹介文、小説、画像指示にも適用する。

1. GitHub の `main` の SHA を確認する。ユーザーが特定の版や作業ブランチを指定したときは、その ref を使う。手元の `HEAD` や `origin/main` と差がある場合は、GitHub から該当ファイルをその ref で読む。
2. 人物の現在の表示名・本名・所属は [人物データ](../data/characters.json)、外見は同データの外見設定と採用済み立ち絵、章の大筋は [物語構成](../brand/story_and_structure.md) を参照する。場面の描写・口調・名乗る順番は、その場面を実際に再生する [台本](../data/dialogue/) と呼び出し元を確認する。初対面、再訪、大会前夜などは場面ごとに照合する。
3. 過去の要望欄・レビュー・候補の画像プロンプトで見つけた名称や設定は、採用決定と現在の正本で照合する。旧名を直すときは `python3 tools/check_legacy_terms.py` で横断確認し、会話ID・素材キー・旧セーブ変換などは用途を個別に調べる。

## UIの表示基準（#1352）

- 本編UIの確認は実機・自動ブラウザとも `remake/` を縦画面（標準390×844）で開く。横画面・DS風は対象外。[現行の画面仕様](master_spec.md#2026-11-28-縦持ちが基本vpo)
- 起動時や通信エラー時の操作にも、ゲーム共通の文字・単色の枠を使う。金の飾り枠を焼き込んだ旧ボタン画像は廃止。
- 本文・通常の操作表示・数字・通貨は `remake/css/base.css` の `--font` を使う。数字の整列は実際の字幅で確認し、`tabular-nums` の指定だけを等幅の証拠にしない。
- ドット体は `--font-dot` を介して使う。登録された実体は400のみなので、ドット体の太さを上げて強調したことにしない。会話用の明朝と制作画面用の明朝は用途を分け、収録字・数字・記号を確認してから使う。
- 12px未満の文字は読ませる情報に使わない。12〜13pxの文字はウェイト700以上・字間0.02em以下を目安とし、長文や重要な操作文は大きくする。対象場面をプレイヤーが使う向きで開き、実際の表示寸法で読みやすさを確認する。
- 操作の印は `remake/js/core/ui-icons.js`、報酬の印は `remake/js/core/reward-marks.js`、押している間の見え方・角の丸み・ゲージの高さは `remake/css/look-vertical.css` の先頭（`--vt-press`・`--vt-press-dark`・`--vt-round`・`--vt-gauge-h`）を使い、画面ごとに描いたり値を作ったりしない（#6372）。外部素材の出典は [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。
- Georgia は見出しや演出数字などの飾りに限る例外。通常UIや購買情報には使わない。装飾が情報を担う場合は、読みやすい本文書体の表示も確保する。

## 二次資料・履歴の扱い

- [archive/](archive/README.md) は日付付きの引き継ぎ・計画・記録の**履歴**。ブランチ名・SHA・CI結果・「未接続」「予約待ち」は当時の状態で、新しい台詞・設定・実装の根拠にしない。`docs/qa/` は検証記録。どちらも `.claudeignore` で自動参照から外してあり、必要なときだけ開く。
- `docs/reports/` と `docs/design/` は調査・検証記録と提案。採用状況は当時の記録と最新のオーナー判断を照合する。決まった内容は正本へ反映し、役目を終えた資料は `archive/` へ移す。
- 改稿前の台本（旧 `data/dialogue/_legacy/`）・旧設定資料集は2026-11-02に削除した。旧 `web/`・Godot版は廃止済みで、`docs/master_spec.md` に残る `web/js/` 等のパスは履歴。
- `asset_sources/` の生成時プロンプトや候補メモは、画像の出典を追うための記録。作り直すときは現行のキャラ設定・採用画像・台本を先に確認し、旧プロンプトから設定や名前を引き継がない。
- 旧資料の整理・削除は、参照先と失われる情報を確認したうえで行う。日付付きの新規MDは必要な場合だけ作り、`docs/` 直下に増やさず `archive/` か該当する正本へ。

## docs/ の構成（2026-11-02 整理）

直下に残すのは入口と正本の7本だけ。ほかは用途ごとのフォルダに置き、`docs/` 直下に新しいファイルを足さない。

| 場所 | 中身 | 例 |
|---|---|---|
| `docs/` 直下 | 入口と正本 | 本書、`master_spec.md`、`owner_requests.md`、`gameplay_agent_reference.md`、`asset_ai_guidance.md`、`shisha_reference.md`、`review_scope.md` |
| [spec/](spec/) | 機能ごとの現行仕様・決定・作業基準（実装済みと承認済み未実装を含む） | `pakki_slot_spec.md`、`axe_throw.md`、`trpg_preview.md`、`hiyori_implementation.md`、`chapter_parity_audit.md`、`open_questions_ch4_ch5.md`、[大会進行の共通契約](spec/tournament-common-contract-2031.md) |
| [stat-design/](stat-design/SPEC.md) | 成長（経験値・レベル・心得の盤）の決定と仕様 | `ADDENDUM-BOARD-LAYOUT.md`、`SPEC.md` |
| [prompts/](prompts/) | 画像・音・レビューの発注書とガイド（人やAIに渡す文面） | `asset_gen_prompts.md`、`image_generation_guide.md`、`bgm_suno_prompts.md`、`cg_production_plan.md`、`story_review_prompt.md` |
| [marketing/](marketing/) | SNS・集客の運用ルール、外部の方に見せる企画資料 | `sns_operation.md`、シーシャ経験者向けの企画資料 `shisha_reviewer_brief.html`（章ごとの詳しいあらすじ・恋愛と修羅場・人物の話し方と背景・人物どうしのつながり・街と店と意見の欄。2026-12-08 時点の正本から作成し、正本ではない） |
| [tools/](tools/) | ツール・開発者コンソールの手引き（任意の試作ツールの説明もここ） | `text_editor_manual.md`、`dev_inspector.md`、`remake_browser_checks.md`、`sequential_merge.md`、`agent_rules_reference.md`、`checks_index.md` |
| [design/](design/)・[reports/](reports/) | オーナー未決定の提案・設計案・調査（採用扱いにしない） | |
| [archive/](archive/README.md) | 日付付きの引き継ぎ・計画・記録・二次資料（履歴。根拠にしない） | |
| `qa/` | テストが読む基準ファイルだけ（検証記録は2026-11-02に削除。過去の記録はgit履歴にある） | |

## 日常の作業で読むもの

通常の作業開始時は `AGENTS.md` だけ。必要になったときにこの表から参照先を選ぶ。一覧の文書を一括で開かない。長い資料は章名・キャラID・`dialogue_id`・画面名で探し、該当する見出しと前後だけ読む。現行仕様・台本の確認には、過去ログを先に開かない。

| 作業 | 最初に読む |
|---|---|
| 第2〜5章・キャラの作り込み（第1章に揃える） | [chapter_parity_audit.md](spec/chapter_parity_audit.md)（第1章の基準チェックリストと章・キャラごとの不足） |
| 台詞・会話イベントの追加・編集 | `dialogue-edit` と該当台本。必要に応じて `text-style`、[台詞JSONの規則](gameplay_agent_reference.md#dialogue-json-スキーマ)、好感度なら[交流の時系列](gameplay_agent_reference.md#交流の時系列ルール必須)。シーシャの描写は `shisha_reference.md` の該当箇所 |
| 設定の矛盾点検・ストーリー改善 | `.claude/skills/canon-check`、`story-review`、`review_scope.md`。`brand/` は対象の章・人物の節だけ |
| 画像・CG・立ち絵 | `.claude/skills/codex-image-prompt`、`portrait-fix`、`character-portrait-remaster`、`asset_ai_guidance.md`。立ち絵の頭身・顔アイコン・画風・参照画像は [portrait_standard.md](portrait_standard.md)、背景の画素数・画風・台帳は [background_standard.md](background_standard.md)。シーシャ機材が写るなら [shisha_reference.md §4](shisha_reference.md#4-画像生成の必須手順機材の形と構造) |
| ゲーム画面・HUD・メニュー・会話窓の設計と見た目の改善 | [game-ui-frontend](../.claude/skills/game-ui-frontend/SKILL.md)（採用済みの画面方針・素材・既存実装を優先） |
| 実画面の視認性・操作感・スクリーンショット比較 | [game-playtest](../.claude/skills/game-playtest/SKILL.md)（既存プレビュー・Playwrightで対象場面を確認） |
| BGM | `.claude/skills/suno-bgm-prompt`、`prompts/bgm_suno_prompts.md` |
| Xの一問一答カード | [x-qa](../.claude/skills/x-qa/SKILL.md)（素材と原稿は `asset_sources/x-qa/`。本編には入れない） |
| オーナーの要望・バグ報告 | `.claude/skills/owner-request`。台帳 `owner_requests.md` は冒頭の「読み方」と、題材・ID・Issue番号で検索した行だけ（全体で約70万字） |
| Issueの完了済み・残件・保留の整理 | `.claude/skills/issue-triage`（本文・最新コメント・関連PR・mainを照合） |
| 既存PRのレビュー対応からマージまで | `.claude/skills/pr-to-merge`（依存順・現HEADのCIと指摘・保留を確認） |
| Issueのタスク分解から実装・PR・マージまで | `.claude/skills/issue-to-merge`（`issue-triage` と `pr-to-merge` をつなぎ、要望は `owner-request`、検証は `web-build-test` を再利用） |
| テスト・CI | `web-build-test`、[起動とテスト](../remake/README.md#テスト)、CI調査は[CIの内部仕様](tools/agent_rules_reference.md#ciの内部仕様)。対象のテストだけ `tools/ci/suites.json` で探す |
| 開発者コンソールの補助 | `tools/dev_inspector.md`、`tools/dev_event_preview.md`、`tools/dev_event_rehearsal.md`、`tools/remake_browser_checks.md` |

## AI間の引き継ぎ

- 進行中の作業は GitHub の Issue / PR を直接見る（スナップショット文書は作らない）。Issue予約（claim / release / handoff）は2026-10-23に撤廃済みで、過去資料に残る予約手順は無効。
- 作業開始: 現在のブランチと関連する正本を確認。過去の引き継ぎを丸ごと読み込まない。保存済みPRは既存ブランチで継続する。
- 作業終了: PR本文に変更内容・テスト・未完了事項・次の一手を記載。長期に残すべき確定仕様だけ該当する正本へ反映する。
