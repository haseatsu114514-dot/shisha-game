# brand/ — 物語・人物の正本

ゲームの世界観・物語・人物設定の正本を置く。台詞を書く・設定を確認する前にここを読む。

| ファイル | 内容 | 併せて見るデータ |
|---|---|---|
| [story_and_structure.md](story_and_structure.md) | 作品の主題（空・縁起・分人）、舞台の街、第1〜5章の筋、大会と時系列、ヒロインとの関係と後日談 | `data/story_routes.json`（正式ヒロイン名簿・後半台本の再生順） |
| [character_profiles.md](character_profiles.md) | 人物の補足設定（年齢・外見・口調・呼称・審査員システム・恋愛描写の方針） | `data/characters.json`（基本情報の正本） |
| [chant_poems.md](chant_poems.md) | 巻頭ポエム集（序詩を兼ねる第1章の詩＋第2〜5章の章頭詩）。本家の巻頭詩を調べた結果・採点の物差し・評価・コマ絵の場面とCodex用プロンプトも収める。一行ナレーション10本は素材のみ | `docs/owner_requests.md` OSP01〜10 |

- 正式タイトルは **「水煙前線 -EN:CODE-」**。旧タイトル「煙の向こう側」「ケムリの向こう側」は使わない。
- 人物の基本情報は `data/characters.json` が正本。各ファイルは対象の章・人物の節だけ読む。`docs/master_spec.md` と台帳をいつ開くか、食い違ったときにどちらを優先するか（より新しい日付のオーナー決定）は [現行資料ガイド](../docs/current_documentation_guide.md#同じ事実を何か所でも確かめない) に従う。
- 矛盾の点検は `.claude/skills/canon-check`、台詞の追加・編集は `.claude/skills/dialogue-edit` を使う。
