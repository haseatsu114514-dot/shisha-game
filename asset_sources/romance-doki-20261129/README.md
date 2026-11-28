# 恋愛イベントのドキドキ強化の試作スチル（2026-11-29・Issue #4468・RDK01〜RDK04）

| 場所 | 中身 |
|---|---|
| `originals/cg_samechan_lover_name.webp`・`cg_ageha_lover_no_photo.webp` | 追加の案2枚（2:3・1024×1536）。縦画面の試作 `remake/previews/portrait-stage/`（`?view=play&scene=stills&still=<cg_id>`）が読む。ゲーム側は `remake/img/cgs/portrait/<cg_id>.webp`（品質84）。 |
| `originals/doki_01〜03_*.webp` | 提案段階の試作3枚（凛想・ヌール・ひより）。**本編にも試作にも未接続**。場面そのものが未実装 |
| `prompts/` | 実際に渡した文面（参照画像の役割は文面内に記載） |
| `screens/` | 縦画面（390×844・2倍）の撮影 |
| `contact_sheet_trial.png` | 提案段階の3枚の一覧 |

作り方: `GenerateImage`（9:16・生成は720×1280）→ 1080×1920へ拡大 → 中央の2:3を切り出して1024×1536。参照は立ち絵と、既存の縦スチル1枚（画風だけ）。
生成の解像度が低いので、採用が決まったら `asset_sources/stills-portrait-20261128/generate.py` の1024×1536（API）で作り直す。
全員成人・非露骨・キスの絵は描かない（台本側のキスは暗転せず短く書くだけ）。主人公の顔は出さない。
