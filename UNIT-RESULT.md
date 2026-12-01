# Issue #4566 作業記録

## 2026-12-01 初期調査

- 済: `./tools/check_git_safety.sh` は OK（hooksPath と canonicalRoot の WARN）。`git lfs install --skip-repo` 実施。作業 branch は `muse/nightlyci-4566-1201`、HEAD は `424d3a19b`。既存の未追跡 `PROMPT.md` は触らない。
- 直近確認できた nightly は [run 46326967801](https://github.com/haseatsu114514-dot/shisha-game/actions/runs/46326967801)（2026-11-30 00:07 UTC、head `e1014ee88ac369983918c2dc91b84fad33d879aa`、failure）。GitHub 連携の job 一覧で plan/quick/browser 6 が success、browser 3/5/7 が failure、browser **1/2/4/8 が cancelled** と確認。Issue #1787 の当該 run 記録には90分超過とある。`gh run list` は sandbox の proxy 接続拒否で失敗し、この後の run の有無は未確認。
- 既知クラスタ #33/#35/#36: Issue 本文では修正済みとあるが、この run は修正前の head で、kannondo-day3 / ch1-visual-quality / title-review / playthrough-direct などの失敗が残る。最新 head の nightly で消えたかは未確認。
- 分割数は `tools/ci/lib.mjs` の `shard(suites, { maxShards = 8, target = 12 })`、呼び出しは `tools/ci/plan.mjs`。`.github/workflows/ci.yml` の browser matrix は plan の JSON を動的に使う。ジョブ上限90分は workflow 側。したがって分割数だけなら workflow 変更不要。
- 現 checkout の manifest は全318件（quick 112、browser 206）。Issue 記載の317件（quick 111）と1件違うため後で差分を調べる。現行8分割の見積もり合計551分、各約68.8〜68.9分。現実に90分超過するシャードがあり、weight は実時間の安全な上限ではない。
- 次: nightly ログから実測時間を拾い、分割数と見積もりを調整する。重いスイートの範囲を確認し、局所的な軽量化を検討する。
- 実行テスト: 初期調査のみ。browser 通し実行は未実施。

## 2026-12-01 分割実装と局所確認

- 済: `tools/ci/lib.mjs` の最大シャードを8→16へ変更。`tools/ci/test_ci.mjs` に各グループの見積もり50分未満という回帰条件を追加。workflow は変更していない。
- 済: `text-editor` の `text_wrap.mjs` は既存 quick `audio-and-text` と同一コマンドの重複だったため、browser 側から外した。対象と理由を削除前に `PR-BODY.md` へ記載。assert の変更なし。
- quick 移行調査: `tools/test_text_editor_server.py` はブラウザを使わないが、画像とフォントの allowlist 実在確認が必要。quick の sparse checkout は `remake/img/ui/lounge/` を含まないので、workflow 変更なしの移行は CI を壊す。試験的な移行は取り消し、元の browser 実行を維持。`poem-panel-cut` は Pillow が quick に無く移行不可。多くの `remake/test/*.mjs` はファイル名が browser 外でも Playwright を使う。状態効果の安全な VM 移行はこの変更では未実施。
- `node tools/ci/plan.mjs --all`: 成功、browser 206件を16シャードへ重複なく配置、各見積もり34.3〜34.6分。
- `node tools/ci/test_ci.mjs`: 7件中6件成功、1件失敗。既存 manifest の `ichidai-rules` が参照する `remake/tools/build_ichidai_art.py` はこの checkout の sparse 対象外で、`existsSync` 検査に失敗。CI の quick checkout は `.py` を含むため環境差。
- `python3 tools/test_text_editor_server.py`: 2件中1件成功、1件失敗（6 subtest）。この checkout の sparse 対象外であるフォント4件と `remake/img/ui/lounge/` の画像2件が無いため。
- `git diff --check`: 成功。browser 通し実行は未実施。次: 限定的な CI 自己テストを再実行し、成果物を仕上げる。

## 2026-12-01 仕上げ確認

- `node --test --test-name-pattern='sharding|measured runtimes' tools/ci/test_ci.mjs`: 成功。分割対象は全206件を一度ずつ含み、16グループ全ての見積もりが50分未満。全件自己テストの既知の sparse 欠損は上記のとおり。
- `node remake/test/text_wrap.mjs`: 成功（34,954件）。重複削減後も quick `audio-and-text` に同コマンドが1件あることを manifest で確認。
- manifest: 全318件、quick 112、browser 206。作業前と件数は同じ。夜間実走と cancelled 解消の実証は未実施で、次の CI に委ねる。
- 次: Git safety を再確認し、commit/push/PR の可否を試す。

## 2026-12-01 保存経路

- `./tools/check_git_safety.sh`: OK、hooksPath と canonicalRoot は WARN。
- `./tools/enable_git_hooks.sh`: exit 255。共有 `/home/hatch/workspace/shisha-game/repo/.git/config` の lock を Read-only file system で作れない。
- `git add -- PR-BODY.md UNIT-RESULT.md tools/ci/lib.mjs tools/ci/suites.json tools/ci/test_ci.mjs`: exit 128。共有 `.git/worktrees/wt-nightlyci-1201/index.lock` が Read-only file system。したがって **commit/push/PR は未実施**。差分はこの worktree に残した。既存の未追跡 `PROMPT.md` は触れていない。
- 次: 本体レーンでこの worktree の差分を stage/commit/push し、`PR-BODY.md` を本文にして PR 化。変更後 nightly の全16シャードの完走と既知クラスタの解消を確認する。
