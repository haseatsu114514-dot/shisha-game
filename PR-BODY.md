# Issue #4566 nightly CI の browser シャード分割

## 変更点

- `tools/ci/lib.mjs` の browser 最大シャード数を8→16に変更。workflow の matrix は `plan.mjs` の出力を動的に使うので、`.github/workflows/ci.yml` は変更不要。ジョブ上限90分は維持。
- quick 移行候補として text editor server の Python unit test を調べたが、preview 配信の allowlist が `remake/img/ui/lounge/*.webp` を含む。quick の sparse checkout にはその画像がなく、workflow を変えずに移すと失敗するため、browser スイート内での実行を維持。
- browser `text-editor` から `remake/test/text_wrap.mjs` の重複実行を削除。**削除対象と理由**: `text_wrap.mjs` は既存 quick `audio-and-text` が毎回同じコマンドで実行するため、browser 側の同一実行だけが重複。組版の assert と quick 側の実行は維持する。

## 件数とシャード

- 起点 checkout `424d3a19b`: 全318件 = quick 112、browser 206（Issue 本文の317件は起点より前の数値）。変更後も全318件 = quick 112、browser 206。quick で既に走る組版検査の browser 側重複コマンドを1本削減。
- nightly の browser 構成: 最大8→16シャード。`plan.mjs --all` の合計見積もり551分を16で均すと約34.4〜34.5分/シャード。起点の8シャード約68.8〜68.9分の半分。90分制限まで約55分の余裕を設ける。
- 根拠: [2026-11-30 nightly run 46326967801](https://github.com/haseatsu114514-dot/shisha-game/actions/runs/46326967801) の browser 1/2/4/8 は90分で cancelled、成功した browser 6 は実測約61.5分（見積もり68.8分）。失敗スイートのリトライで `ch1-presentation` 49.5分、`axe-throw` 34.3分、`relationships` 28.0分と増えた。16分割により通常見積もりを約35分へ抑え、リトライ分を足しても90分以内を狙う。実際の完走は変更後の nightly で要確認。

## テスト結果と残件

- `node tools/ci/test_ci.mjs`: 7件中6件成功、1件失敗。失敗はこの checkout の sparse 対象外 `remake/tools/build_ichidai_art.py` が存在しない既存環境差。
- `node tools/ci/plan.mjs --all`: 成功。全206件を16シャードへ一度ずつ配置、各34.3〜34.6分見積もり。
- `python3 tools/test_text_editor_server.py`: この checkout では失敗（sparse 対象外のフォント4件・画像2件）。この結果により quick 移行は取り消した。元の browser 配置なら browser checkout に必要ファイルがある。
- `git diff --check`: 成功。
- `node --test --test-name-pattern='sharding|measured runtimes' tools/ci/test_ci.mjs`: 成功（絞り込み実行）。`node remake/test/text_wrap.mjs`: 成功（34,954件）。
- browser 全件は PC 負荷を考慮して未実施。変更後 nightly の全シャード完走・既知クラスタ #33/#35/#36 の解消は CI で確認する。
- `gh run list` は sandbox の proxy 接続拒否。GitHub 連携で取得できた最新 run が上記で、それ以後の run の有無は未確認。
- この worktree の共有 `.git` は書き込み不可。`git add` が index.lock の Read-only file system で失敗したため commit/push/PR は本体レーンに引き継ぐ。差分と作業記録は `UNIT-RESULT.md` に保存済み。
