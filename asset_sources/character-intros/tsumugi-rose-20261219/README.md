# つむぎの登場カットイン背景の作り直し（紫 → ワインレッド・薔薇。2026-12-19）

オーナー「紫とかパープルやラベンダー要素も無くしていきたい」「当時カットインとかも変更が色々いるかも」（2026-12-19・#5684）。
台帳 TSG40（ローズに一本化）・TSG45（画面の色）・TSG47（絵）。絵の一覧は #5690。

今の背景は藤・ラベンダー・紫の葉耳の猫で描かれている。葉耳の猫は TSG15 でやめ、紫・ラベンダーも TSG40 でやめたので、2枚とも描き直す。
帯と名前の線の色は先に変えた（`remake/data/manifest.json` の `introArt.tsumugi` と `asset_sources/character-intros/ch1-v3/characters.json`）:
色 `#b8486a`（ワインレッド寄りのローズ）・薄い色 `#f3d9e1`（淡いローズ）・影 `#2a0f1a`（暗いワイン）。背景はこの3色に合わせる。

| 順 | 作る物 | 保存先 | 大きさ |
|---|---|---|---|
| 1 | 旧絵柄の背景（横） | `assets/ui/character_intros/tsumugi.png` | 1672×941（16:9。生成は2048×1152以上でよい） |
| 2 | グラフィック絵柄の背景（縦画面でも使う） | 原画を `python3 tools/intro_graphic_import.py tsumugi <原画.png> --background` で取り込む → `remake/img/ui/character_intros/graphic/bg_tsumugi.webp` | 取り込みで 1672×941 に切り出す |

人物のグラフィック絵（`graphic/tsumugi.webp`）も旧デザイン（紫のパーカー・茶色のボブ）だが、新しい立ち絵（オーナー作業中・TSG07）が届いてから作る。ここでは頼まない。

## 1/2 旧絵柄の背景

元の指示文（`ch1-v3/backgrounds/generation.json` の `earlier` の tsumugi）の前半はそのまま使い、人物の段落だけを差し替えた。

```text
--- 1/2: assets/ui/character_intros/tsumugi.png ---
Design a premium finished GRAPHIC BACKGROUND ONLY for a Japanese anime game character introduction card, landscape 16:9. This is a purpose-designed professional motion graphics / screen-print poster background, NOT a generic wallpaper, NOT a UI icon sheet. Craft a strong composition from big confident filled silhouettes, beautiful custom-drawn emblem motifs, 2-scale halftone print, layered geometric crops and clean intentional rhythm. Motifs should have developed contours and interior print detailing, rich but disciplined graphic design, no thin simplistic monoline icons. Flat 2D design, sophisticated Japanese game art direction, 4-5 harmonious ink colors with a near-black charcoal anchor, matte silkscreen texture. Planning: an existing anime standing portrait will be overlaid on left 0%-44%; a CREAM DIAGONAL NAME RIBBON will be added in code across middle y32%-67%; Japanese epithet goes at x49% y29%; a WHITE QUOTE will be overlaid on lower-right x50%-95%, y80%-87%, so that area must be near-black, understated and readable. Make the top-right x55%-100%, y0%-31% the main emblem showcase, motifs should remain strongly recognizable in this visible upper strip. Supporting subtle motifs/texture may flow around edges and behind left portrait. Full bleed, vibrant distinctive left color field and a beautifully composed upper-right hero graphic, dark bottom-right. Produce BACKGROUND ONLY: no humans, no anime person, no name, no words, no letterforms, no numbers, no text, no brand, no logo, no watermark. Absolutely NO sparkle stars, NO four-point shine symbols, NO generic starburst watermarks. Do not draw the cream name ribbon: it is composited later. Avoid glossy 3D, stock clip art, thin line icon patterns, excessive decorations. Deliver a refined coherent graphic background ready to layer with original portrait and Japanese title.

Character TSUMUGI, a reticent art-school illustrator who keeps drawing the things she does not want to lose. Dedicated WINE RED #b8486a, deep plum-wine #4a1426, pale rose #f3d9e1 and charcoal #161821, with very restrained dark rose-leaf green accents only in leaves. Absolutely NO purple, NO lavender, NO lilac, NO violet, NO wisteria, NO blue-violet tints anywhere. Hero motif: a beautifully custom-drawn THORNY ROSE VINE wrapped around a CRACKED DRAWING TABLET with a STYLUS PEN resting on it; one or two fully opened wine-red roses, crisp sharp thorns along the stems, the tablet's crack drawn as a clean graphic split line across its dark screen, and a soft curl of rose-red smoke rising from the roses like a single drawn line. Compose the roses, thorns, tablet and smoke together as a sophisticated hand-printed vignette in the upper-right strip. Use asymmetrical organic curved lines combined with FILLED rose and leaf silhouettes, textured paper ink, pencil hatching and cutout negative space. Supporting faint sketchbook marks around the edges: several small unfinished thumbnail sketches of ordinary things (a cup, a hand, a shop doorway), a subtle charcoal pencil curve, diverse motif sizes rather than one repeated icon. No cats, no animals, no leaf-eared creatures. No candles, no flames, no light rays, no glowing highlights. Poetic, quiet and slightly unsettling rather than cute. No moons, no stars, no sparkles. Quiet near-black lower-right for white quote.
```

## 2/2 グラフィック絵柄の背景

`graphic-20261031/background_prompt.txt` をそのまま使い、色の条件を足した。画像を4枚添付する。

- 画像1〜3（画風の見本）: 採用済みのグラフィック背景 `remake/img/ui/character_intros/graphic/bg_ageha.webp`・`bg_rio.webp`・`bg_samechan.webp`
- 画像4（中身の見本）: 1/2 で作った新しい `assets/ui/character_intros/tsumugi.png`（今の紫の背景は渡さない）

```text
--- 2/2: graphic/bg_tsumugi（取り込み前の原画） ---
Images 1-3 are STYLE references: bold Japanese graphic-poster character-intro backgrounds (flat screen-print look, large flat color shapes, halftone dots, strong diagonal composition, limited 2-3 color palette with one vivid accent, crisp edges, high contrast). Image 4 is the CONTENT reference: redraw THIS background with the same motif objects and the same layout (motif cluster in the upper-right area; the left third and the lower part stay dark and calm so a character and text can sit there), but fully in the bold flat graphic-poster style of Images 1-3. Replace realistic/photographic rendering, soft painterly blur and muddy dark tones with clean stylized flat shapes and stronger color. Keep this character's theme color as the main accent. No people, no faces, no text, no letters, no logo, no watermark.

This character's theme color is WINE RED #b8486a, with pale rose #f3d9e1 as the light accent and dark wine #2a0f1a as the dark field. The motifs are thorny wine-red roses, a cracked drawing tablet with a stylus pen, and a thin curl of rose-red smoke. Absolutely NO purple, NO lavender, NO lilac, NO violet, NO wisteria. No cats or animals. No flames, no light rays, no sparkles.
```

## 受け取った後

1. 1/2 の PNG を `assets/ui/character_intros/tsumugi.png` に上書きし、`python3 remake/tools/build_images.py` で `remake/img/ui/character_intros/tsumugi.webp` を作り直す（新しい画像は Git LFS。`git lfs ls-files` で確認）。
2. 2/2 の原画を `python3 tools/intro_graphic_import.py tsumugi <原画.png> --background` で取り込む（先に `--dry-run` で確認できる）。
3. `node remake/test/intro_cutin.mjs`（`SHOTS=<フォルダ>` で画面を保存）と、`/remake/?look=vertical` の縦 390×844 でつむぎの登場カットインを見る。左の人物・斜めの帯・右下の一言が読めること、紫が残っていないこと。

## ほかに紫が残る絵（#5690 に記録）

- てつこの裏口の猫「パープル」（`remake/img/ui/tetsuko/guest_lavender.webp`・`guest_lavender_act.webp`、原画 `asset_sources/tetsuko-care/originals/hometown_visitors_b.png`）: 紫と白の毛並み。ワインレッド寄りのローズと白の毛並み・薔薇の花びらの斑で描き直す。絵が届いたら、名前（パープル）・毛並みの文（`remake/js/minigames/tetsuko-visitors.js`）・土産話（`remake/js/daily/tetsuko-souvenirs.js`）・仕様（`docs/spec/tetsuko_time.md`）を一緒に直す。猫の ID `lavender` は保存のため残す。
- ヤンデレの演出のオーラ（`remake/img/vn/tsumugi-yandere-aura.webp`・`remake/css/vn.css` の「赤紫」）: 赤紫を暗いワインレッドに寄せるか確認する。
- タイトル絵 `remake/img/ui/title_arts/title_art_tsumugi_01_smoke_colors.webp`（一台のミニゲームの絵にも使う）: 紫が使われていないか確認する。
- 紋章（`remake/img/ui/character_intros/crests/tsumugi.svg`）は 2026-12-19 に作り直し済み（TSG48。猫とラベンダーをやめ、棘のつるが巻いたペンと薔薇・ひびの入ったタブレット・一筆の煙）。作図は `crest/crest.py`。
