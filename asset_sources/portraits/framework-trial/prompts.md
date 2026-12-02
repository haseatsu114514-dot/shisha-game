# 外部プロンプト（enadorry/-character_prompt.md）でシーシャゲームのキャラを描く Codex 用プロンプト

使い方：Codex（画像生成）に、まず外部の `character-prompt.md` の全文を貼る。
https://raw.githubusercontent.com/enadorry/-character_prompt.md/main/character-prompt.md
次に、下の「--- n/3 ---」のブロックを1つだけ続けて貼る（1回の生成で1枚）。
参照画像は各ブロックに書いたファイルを添付する。

---

--- 1/3: はじめ 立ち絵（全身） / asset_sources/portraits/framework-trial/hajime_fullbody_raw.png ---

USER REQUEST (overrides Section 8 composition and Section 21 "profile icon" framing; all other sections apply):

Subject: Hajime (はじめ), the 22-year-old male protagonist of a Japanese shisha-bar visual novel. 172 cm, slim ordinary build. A likable, polite, hard-working young man who works at a small local shisha bar. Honest and quietly earnest; not cool-guy, not brooding.
Expression: calm, slightly shy, gentle closed-mouth half-smile; eyes looking toward the viewer.

Identity to preserve (attach reference image 1: assets/sprites/character_variants/new/hajime/chr_hajime_normal.png — identity only, redraw from scratch):
- Short messy black hair under a black baseball cap (small faint gray smoke-swirl mark on the front panel).
- Dark gray eyes.
- Black zip-up hoodie worn open with white drawstrings, black crew-neck T-shirt, thin cord necklace with a small silver cylinder pendant.
- Black cargo pants with side pockets, a dangling black strap at the right hip, black chunky sneakers.
- Both hands in the hoodie pockets, weight on one leg, slight head tilt.

Composition: FULL-BODY standing portrait (visual-novel sprite), from the top of the cap to the shoe soles, nothing cropped. Portrait orientation 3:4 (e.g. 1536x2048), the figure at least 1300 px tall, centered, with even margin above the head and below the shoes. About 7 heads tall. No shisha equipment, no props, no scenery.
Background: genuine transparency; if unavailable, pure white #FFFFFF.
No text, logos, watermark, frame, UI.

--- 2/3: みんと 立ち絵（全身・コンカフェ姿） / asset_sources/portraits/framework-trial/minto_fullbody_raw.png ---

USER REQUEST (overrides Section 8 composition and Section 21 "profile icon" framing; all other sections apply):

Subject: Minto (みんと), the solo owner-and-only-cast of a small concept café "Peppermint" in a Japanese shisha-bar visual novel. 156 cm. Really 29 but insists she is 20. Playful little-devil host persona with an adult's calm and calculation underneath.
Expression: teasing confident smile, one eye slightly narrowed as if about to wink, a hint of a small fang.

Identity to preserve (attach reference image 1: assets/sprites/character_variants/new/minto/chr_minto_normal.png — identity only, redraw from scratch):
- Very long straight black hair with blunt bangs; green eyes.
- Small black devil horns and small black bat wings on the head.
- Black off-shoulder mini dress with neon-green frill trims, a large light-green bow with a heart buckle on the chest, puffed short sleeves with green frills.
- Black choker with a green heart pendant; black thigh-high stockings with garter straps; black platform Mary-Jane shoes with green stripes and heart straps.
- Right index finger touching her cheek, left arm behind her back, weight on one leg.

Composition: FULL-BODY standing portrait (visual-novel sprite), from the top of the hair (horns excluded) to the shoe soles, nothing cropped. Portrait orientation 3:4 (e.g. 1536x2048), the figure at least 1300 px tall, centered. About 7 heads tall. Keep neon green limited to trims and accents (Section 11). Keep it non-sexualized: natural pose, no emphasis on chest or legs.
Background: genuine transparency; if unavailable, pure white #FFFFFF.
No text, logos, watermark, frame, UI.

--- 3/3: はじめ SNS用アイコン（framework標準の1:1） / asset_sources/portraits/framework-trial/hajime_icon.png ---

USER REQUEST (use the framework as written, Section 8 square profile icon):

Subject: Hajime (はじめ), 22-year-old male shisha-bar staff, protagonist of a Japanese visual novel. Same identity as the attached reference (assets/sprites/character_variants/new/hajime/chr_hajime_normal.png): short messy black hair, black baseball cap with a faint gray smoke-swirl mark, dark gray eyes, open black hoodie with white drawstrings over a black T-shirt, thin cord necklace with a small silver cylinder pendant.
Expression: small honest smile, slightly surprised and pleased, as if a regular customer just praised his shisha.
Optional touch: a single soft wisp of pale smoke drifting past one shoulder (one simple shape, no particles, no glow). No shisha pipe in frame.
Composition: square 1:1, head-and-upper-body, readable at 64 px and as a circular crop.
Background: genuine transparency; if unavailable, pure white #FFFFFF.
No text, logos, watermark, frame, UI.

---

## 生成の記録（2026-12-02・#4628）

- 経路: OpenAI 画像API（images/edits）、モデル `gpt-image-2.5-sunburst`（`tools/picker_refill_generate.py` の既定）、quality high。
- プロンプト: 外部 `character-prompt.md` 全文＋上の各ブロック。参照画像は各ブロックの現行立ち絵1枚。
- 出力: `hajime_fullbody_raw.png`・`minto_fullbody_raw.png`（1024x1536）、`hajime_icon.png`（1024x1024）。いずれも透過RGBA。`preview_sheet.png` は明るい背景に重ねた比較用。
- 試作扱い。ゲームの立ち絵は差し替えていない（画風・解像度が [立ち絵の規格](../../../docs/portrait_standard.md) と異なる。全身の原画は人物の高さ約1500px（帽子・角を含む）で、規格の1300px以上は満たす）。
- 気づいた点: アイコンは顔の周りに半透明の白いにじみが残る。みんとはウインクと八重歯を指示どおり描いたが、脚が規格の基準絵より長め。

## 第1章キャラの追加（2026-12-02）

- `prompts_ch1.md` の6本（スミさん・なる・アダム・ひより・サメちゃん・凛想）を同じ経路・設定（1024x1536、quality high、参照は現行の通常立ち絵1枚）で生成した。はじめ・みんとは上の1・2を使う。
- `preview_ch1.png`：第1章の8人を同じ高さに並べた比較用。全員が画像の高さいっぱいに描かれているので、並びの身長差は設定どおりではない（ゲームでは `spriteScale` で決まる）。
- 訂正（同日）: 最初の生成は参照に旧版 `assets/sprites/characters/` を渡していた。なる・アダムは衣装が新バージョンと違ったので、新バージョン（`character_variants/new/`）を参照に作り直した。ほかの6人は新旧で衣装がほぼ同じなので、旧版を参照にした生成のまま。
