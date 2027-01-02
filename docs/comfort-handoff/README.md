# シーシャゲームと水煙VS　ドット絵の引き継ぎ

**作業中のDraftです。自動マージ・本番反映・公開はしないでください。** オーナーから利用枠の都合で途中保存と次のAIへの引き継ぎを依頼されました。続きはこのPRのブランチで行います。

## 採用基準
採用比較の右側（comfort）を使用。人物ははじめC5、ロボはダークメカC6。各素材の元の面色・陰影を維持し、輪郭と孤立した輝点だけを整える。会話の呼吸は4.2秒、身長の0.2%上下、拡縮なし。揺れ軽減は尊重。物語・台詞・一人称の見せ方とセーブには触れない。実画面で390×844と320×568、DPR1・2・3。初稿後に最低2巡の修正・再撮影・通常／拡大比較を行う。

## 次のAIの入口
- 作画と撮影の元は 6380c32550e0abce0d55bf553399be3fba1f5019。PR用の独立コピーは最新 main の cb399efa7c42b51b88e482aada1d5138fad9824a から作成。水煙VS会話のCSS・JSは更新されているので現行の演出を維持し、再撮影する。
- 既存の環境を再利用できる場合は /workspace/production/ledger/resume.md と ledger/decisions.json、ledger/extra-stage.json、notes/*.ok を先に確認。baseは保護、workは制作コピー。GitHubのPR用は /workspace/shisha-handoff。原本・別作業の変更を上書きしない。
- 最初の台帳は採用599・維持508の時点。ファイルの出力済みと照合済みは別。追加表情は200枚中105枚の両幅・3密度照合まで通過。続きは remaining-scenes.tsv と各コミットを参照。未検証の画像をまとめて採用しない。
- 要注意は、てつこ5表情の原画（build_manifest.py に従い new/tetsuko を優先）、挑戦状の ghost-portraits.js の別経路、サメちゃんの sad の代替、機材の旧版とv1・v2追加撮影、DPR別の組み込み再検証。初回の全体検査はまだ終わっていない。
- 取得時はリポジトリのAGENTS.mdに従ってGit LFSの画像を用意し、remake/tools/serve_preview.py --test-no-cloud-save でセーブと切り離して検証する。
