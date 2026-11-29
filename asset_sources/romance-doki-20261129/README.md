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

## 第3弾（2026-11-29 09:20・各ヒロイン+1本・RDK08）
オーナー「露出あるようなの増やしたり、まだないキャラは。逆にあるキャラは普通に可愛いの増やしたり」。露出の少なかった6人にはサービスショット寄り（浴衣・薄着・水着・湯上がり）、すでにあった凛想・あげはには素直にかわいい場面。全員成人・裸なし・透けなし。構図は既存10枚とも全て別（`contact_sheet_v3.png`＝縦画面の撮影8枚）。

| cg_id | 場面（台本・trigger） | 構図 | 種類 |
|---|---|---|---|
| `cg_tsumugi_lover_geta` | `lover_tsumugi_lv2_b` 花火の夜、切れた鼻緒と浴衣の襟 | 足元の低い視点・上に花火 | 露出（浴衣） |
| `cg_minto_lover_balcony` | `lover_minto_lv5_b` ベランダ、薄いワンピースで晩酌 | 斜め後ろ・夜景 | 露出（薄着の肩と背中） |
| `cg_mashiro_lover_summer` | `lover_mashiro_lv3_b` 真夏の屋根裏、薄着で氷 | 正面・目の高さ・逆光 | 露出（キャミ・短パン） |
| `cg_samechan_lover_pool` | `lover_samechan_lv4_b` 屋上のビニールプール（泳げない） | 水面の高さ・広角 | 露出（水着） |
| `cg_hiyori_lover_sento` | `lover_hiyori_lv4_b` 銭湯の湯上がり、コーヒー牛乳 | 真横・ベンチ全身 | 露出（湯上がり着） |
| `cg_noor_lover_hose` | `lover_noor_lv4_b` 宿の中庭でホース水かけ | 主人公の正面・広角・水の弧 | 露出（水着） |
| `cg_rio_lover_desk` | `lover_rio_lv2_b` 研究室で寝落ち | 机の高さ・頬杖 | かわいい |
| `cg_ageha_lover_aan` | `lover_ageha_lv4_b` クマのパンケーキであーん | フォークが手前（POV） | かわいい |

どれも恋人ルート専用の追加b台本（その段の本編の直後に一度だけ）。ひよりの銭湯は専用の背景が台本から引けないため `bg_street_night`（縦画面は絵が出る）。
