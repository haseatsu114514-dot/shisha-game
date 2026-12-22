# 第4章・宿の裏の砂浜（夕方）（2026-12-22）

オーナー「あとビーチの背景を作りたい」。水着回（`remake/js/chapters/ch4-beach.js`）は、街の夕景 `bg_dubai_map_dusk` を仮に使っていた。

- 使う絵: `assets/backgrounds/bg_dubai_beach_dusk.png`（1024×2048 の原寸。縦画面だけで見せるので縦長）
- `originals/bg_dubai_beach_dusk.webp`: 採用した絵。`originals/beach_v1.webp`: その元（3案のうち3案目）。台詞の「パラソルの下に…座っていた」に合わせて、閉じかけのパラソルを開かせた
- 指示文は `originals/*.prompt.txt`。OpenAI の images/edits で生成（部品は `../tournament-portrait-20261222/openai_edit.py`）
- 参照画像: 1枚目 `assets/backgrounds/bg_dubai_dunes_dusk.png`（塗りと夕方の色）、2枚目 `assets/backgrounds/bg_dubai_souq_day.png`（屋外の画風の基準）、3枚目 `cg_ch4_beach_lover_samechan` の左上の切り抜き（同じ砂浜の空・海・帆の形のホテル。人物は渡していない）
- 台詞と合わせた物: 夕日・パラソルと椅子（みんと・凛想）、監視台と帆の形のホテル（サメちゃん）、海の向こうのモスク（締めの場面）
- 構図: 目線の高さ。水平線は上から約43%、下の4割は会話の枠に隠れるので砂だけ
- 画面: `in_game.jpg`（390×844。左から導入・凛想・みんと）。320×568 でも確認した
