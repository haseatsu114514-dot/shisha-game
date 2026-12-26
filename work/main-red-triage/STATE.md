# main のテスト棚卸し

## R1 — 2026-12-26

main 0a25d4e3。CI #51946848028 を main に対して suites 指定なしで起動。ローカルでも同じ SHA の plan と quick を実行。
初回 quick 135/136。E1 は履歴取得のみで単独成功。plan --all はローカル・CI ともに226スイート、16組。
E1 の履歴取得後、ローカル quick 再実行と全件 CI の quick がともに136/136成功。

[全件 CI #51946848028](https://github.com/haseatsu114514-dot/shisha-game/actions/runs/51946848028) の browser 全16組のログを照合し、226/226、再試行なし。CI / result を含む全19ジョブ成功。

## R2 — 2026-12-26

R1 実行中に main が dc92142e4d8183d533969fb33af5347fe4b10d48 に進んだ。R1 からの33ファイルを git diff --name-only で列挙し、plan --changed が選んだ62スイートを別ツリーで2組に分けて実行。push CI #51948973631 はキャンセルのため quick もローカルで再検査。
quick 136/136 成功。B1 は3回失敗して未分類へ戻し、他の検査を継続。

- browser は2組で並行実行。初回53/62、自動再試行で4件成功し57/62。失敗5スイートを直列に戻し4件成功。残る chapter-titles は表示時刻を追加計測した。ケース別の再現と判定は [CLUSTERS.md](CLUSTERS.md) に記録。
- 再現には Node 22 と remake/test/browser の npm ci を使用。`python3 remake/tools/serve_preview.py --port 8123 --test-source-stage --test-no-cloud-save` で起動し、`node tools/ci/run.mjs --kind browser --suites <対象ID>` で実行。単独比較は CASE_FILTER で該当ケースを指定した。
- 監査対象は上記2つの main SHA。後続の main への取り込みと個別の PR は集計外。ルートの STATE.md は斧投げの検品記録なのでそのまま維持した。
- 合計15件（E1、B1〜B14）。全件が環境起因。未分類・実バグ・テスト側・判断待ちは各0件。ゲームとテストの修正なし。
