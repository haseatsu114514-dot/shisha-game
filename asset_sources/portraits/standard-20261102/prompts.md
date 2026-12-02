# 規格そろえ：生成プロンプト

[立ち絵の規格](../../../docs/portrait_standard.md)に合わせて、頭の大きさと画風だけを直す依頼文。
顔・表情・ポーズ・衣装・色・全身の高さは変えない。

参照画像はリポジトリのファイルを、エージェントが自分で読み込んで渡す（オーナーに保存・添付を頼まない）。

- ① 対象の表情の現行PNG `assets/sprites/characters/<id>/chr_<id>_<face>.png`（表情差分では、②の前に合格済みの新しい通常原画 `asset_sources/portraits/<id>-remaster-v2/normal-source.png` も入れ、顔の同一性と頭の大きさの基準にする）
- ② 千須 `assets/sprites/characters/sui/chr_sui_normal.png`（大人の男性の頭身の目標。6.93頭身）。女性（マキ・辻占のオババ）は、標準枠の女性の凛想 `assets/sprites/characters/rio/chr_rio_normal.png`（6.53頭身）を使い、文中の Sensu / he を Rio / she に直す
- ③ みんと `assets/sprites/characters/minto/chr_minto_normal.png`・④ あげは `assets/sprites/characters/ageha/chr_ageha_normal.png`（画風の目標）

## 生成後チェック（1枚ごと）

- [ ] `portrait_metrics.py grid --image` で原画を測り（頭身は縮小しても変わらない）、頭身が区分の規格内（標準6.4〜7.7）。各キャラの「目標」は書き方の目安で、合否は規格の範囲で決める
- [ ] 現行と並べて、顔・表情・手と肩の位置・衣装・小物・体格・色が変わっていない
- [ ] 線・影・ハイライト・描き込みの量が、みんと・あげはと原寸で並べて同じ作品に見える（規格3節）
- [ ] 原画の人物の高さが1300px以上。透過がきれい（手足の間も）。床・影・文字が無い

## 試作3人（通常）

規格外の向きと程度が違う3人で、頭の大きさの直し方と画風の寄せ方を試す。合格したら同じ書き方で残りへ広げる。

### 組長（神崎竜二）（`kumicho`）・normal

現在 6.29頭身 → 目標 6.7頭身（頭を約6%小さく）。参照：① `assets/sprites/characters/kumicho/chr_kumicho_normal.png` ／ ② 千須 ／ ③ みんと ／ ④ あげは

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body character sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, outfit, accessories and colors as image 1. Change ONLY two things: the head-to-body proportion below and the rendering style standard below.

Reference roles in order: (1) the current sprite of this exact expression: highest priority for identity, expression, pose, outfit and colors. (2) approved Sensu normal sprite: the TARGET head-to-body proportion of an adult man ONLY (not his face, hair, build or suit). (3) approved Minto normal sprite and (4) approved Ageha normal sprite: the TARGET rendering style ONLY. Never copy the faces, hair, bodies or outfits of images 2, 3 and 4.

Character: Kanzaki Ryuji 'the Shisha Kumicho', mature middle-aged Japanese man with stern authority, slicked-back salt-and-pepper hair, moustache, brown aviator sunglasses, beige windowpane double-breasted suit, black shirt, purple tie and pocket square, black leather shoes.
Expression and pose to keep exactly as image 1 (normal: stern composed expression, both hands in trouser pockets, confident stance)

HEAD SIZE CORRECTION: in image 1 the head is too LARGE for the body (about 6.3 heads tall). Make the whole head (face, hair and ears) about 6% SMALLER relative to the body so that he is about 6.7 heads tall, closer to image 2. Keep the same total height from the top of the hair to the shoe soles, the same stance, silhouette and body build; only the head changes scale relative to the body, and the neck and shoulders stay natural. He must still look like the same man of the same age.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.

Output: ONE complete full-body figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the top of the head (including any hat) to the bottom of the shoes. Include all hair tips, both hands and both entire shoes, with clean transparent margins on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid or watermark. Not a glossy 3D render, airbrush, photo, blur, added noise or coarse retro pixels. Preserve image 1's original local color palette, perceived saturation and light-dark range; do not lighten, desaturate or pastelize anything.
```

### スティーブ（`steve`）・normal

現在 8.04頭身 → 目標 7.4頭身（頭を約9%大きく）。参照：① `assets/sprites/characters/steve/chr_steve_normal.png` ／ ② 千須 ／ ③ みんと ／ ④ あげは

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body character sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, outfit, accessories and colors as image 1. Change ONLY two things: the head-to-body proportion below and the rendering style standard below.

Reference roles in order: (1) the current sprite of this exact expression: highest priority for identity, expression, pose, outfit and colors. (2) approved Sensu normal sprite: the TARGET head-to-body proportion of an adult man ONLY (not his face, hair, build or suit). (3) approved Minto normal sprite and (4) approved Ageha normal sprite: the TARGET rendering style ONLY. Never copy the faces, hair, bodies or outfits of images 2, 3 and 4.

Character: Steve A. Ash, 30-year-old white American man, clearly obese rounded silhouette with large capable hands, short slightly tousled dark brown hair, short beard, glasses, patterned retro teal-and-cream shirt with abstract motifs (no letters), dark practical apron, brown trousers and shoes, holding a tiny kitchen timer and a recipe card.
Expression and pose to keep exactly as image 1 (normal: warm focused small smile, timer held up in one hand, recipe card in the other)

HEAD SIZE CORRECTION: in image 1 the head is too SMALL for the body (about 8.0 heads tall). Make the whole head (face, hair and ears) about 9% LARGER relative to the body so that he is about 7.4 heads tall, like image 2. Keep the same total height from the top of the hair to the shoe soles, the same stance, silhouette and body build; only the head changes scale relative to the body, and the neck and shoulders stay natural. He must still look like the same man of the same age.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.

Output: ONE complete full-body figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the top of the head (including any hat) to the bottom of the shoes. Include all hair tips, both hands and both entire shoes, with clean transparent margins on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid or watermark. Not a glossy 3D render, airbrush, photo, blur, added noise or coarse retro pixels. Preserve image 1's original local color palette, perceived saturation and light-dark range; do not lighten, desaturate or pastelize anything.
```

### ヴォルク（`volk`）・normal

現在 9.04頭身 → 目標 7.4頭身（頭を約22%大きく）。参照：① `assets/sprites/characters/volk/chr_volk_normal.png` ／ ② 千須 ／ ③ みんと ／ ④ あげは

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body character sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, outfit, accessories and colors as image 1. Change ONLY two things: the head-to-body proportion below and the rendering style standard below.

Reference roles in order: (1) the current sprite of this exact expression: highest priority for identity, expression, pose, outfit and colors. (2) approved Sensu normal sprite: the TARGET head-to-body proportion of an adult man ONLY (not his face, hair, build or suit). (3) approved Minto normal sprite and (4) approved Ageha normal sprite: the TARGET rendering style ONLY. Never copy the faces, hair, bodies or outfits of images 2, 3 and 4.

Character: Volk Ivanov, adult Russian man, tall and broad-shouldered, angular masculine face, very short ash-blond hair, pale blue eyes, black turtleneck, long charcoal coat, belt, black trousers and boots.
Expression and pose to keep exactly as image 1 (normal: serious reserved expression, arms relaxed at his sides, upright stance)

HEAD SIZE CORRECTION: in image 1 the head is too SMALL for the body (about 9.0 heads tall). Make the whole head (face, hair and ears) about 22% LARGER relative to the body so that he is about 7.4 heads tall, like image 2. Keep the same total height from the top of the hair to the shoe soles, the same stance, silhouette and body build; only the head changes scale relative to the body, and the neck and shoulders stay natural. He must still look like the same man of the same age.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.

Output: ONE complete full-body figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the top of the head (including any hat) to the bottom of the shoes. Include all hair tips, both hands and both entire shoes, with clean transparent margins on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid or watermark. Not a glossy 3D render, airbrush, photo, blur, added noise or coarse retro pixels. Preserve image 1's original local color palette, perceived saturation and light-dark range; do not lighten, desaturate or pastelize anything.
```

## みんと営業姿（頭を私服に合わせる）

参照：① 対象の表情の現行PNG `assets/sprites/characters/minto/chr_minto_<face>.png` ／ ② みんと私服 `assets/sprites/characters/minto/chr_minto_ura_normal.png`（同じ人物の頭の大きさの目標）／ ③ あげは `assets/sprites/characters/ageha/chr_ageha_normal.png`（画風の確認だけ）。表情は normal・smile・sad・surprise・wink の5つ。営業姿はみんと自身が画風の基準なので、画風は変えない。

```
Redraw the attached CURRENT game sprite of Minto (image 1) as ONE higher-resolution full-body character sprite with a transparent background. This is NOT a redesign: keep the same face design, eyes, expression, pose, hands, outfit, accessories, colors and rendering style as image 1. Change ONLY the head size.

Reference roles in order: (1) the current sprite of this exact expression: highest priority for everything except head size. (2) the SAME woman in her casual outfit: the TARGET head size relative to her body ONLY (not her clothes or pose). (3) approved Ageha sprite: rendering-quality check only; never copy her face, hair or outfit.

Character: Minto, adult Japanese woman with a youthful idol-like face, long straight black hair with blunt bangs, mint-green eyes, small black devil horns and bat-wing hair accessories, black and neon-green off-shoulder concept-cafe dress with a large green ribbon and heart choker, black thigh-high stockings and platform shoes.

HEAD SIZE: in image 1 her head is smaller relative to her body than in image 2 (about 7.0 heads tall versus about 6.4). Make her whole head (face, hair, horns) about 10% LARGER relative to her body so that she matches image 2, about 6.4 heads tall. Keep the same total height from the top of the hair to the shoe soles, the same stance and the same slim build; the neck and shoulders stay natural.

Output: ONE complete full-body figure on a tall canvas about 1085x1450, the figure at least 1300 px tall. Include all hair tips, horns, both hands and both entire shoes, with clean transparent margins on every side. True RGBA transparent background. No floor, cast shadow, glow, border, text or watermark. Preserve image 1's original colors, saturation and light-dark range.
```

## 表情差分：サイ・クラウド・マキ・太陽（TS11）

2026-11-02 オーナー「推奨のをお願い」で、通常はサイB・クラウドC-v2・マキB・太陽Bに決まった。残りの表情を、この新しい通常と同じ頭の大きさで作る。全表情が合格したら、キャラ単位で組み込む。

参照画像（エージェントが自分で読み込んで渡す）：① 対象の表情の現行PNG `assets/sprites/characters/<id>/chr_<id>_<face>.png` ／ ② 合格した通常の原画 `asset_sources/portraits/<id>-remaster-v2/normal-source.png` ／ ③ 頭身の文脈（男性は千須、マキは凛想）／ ④ みんと ／ ⑤ あげは（画風だけ）。

合格の条件：②と同じ頭の大きさ（会話画面で±5%以内。`tools/portrait_metrics.py grid --image` で測る）、①の表情・手・ポーズのまま、髪・手・靴が切れていない。

### 六角サイ（`sai`）　②＝`sai-remaster-v2/normal-source.png（推奨B）`

#### smile

```
Identity-preserving redraw of a full-body visual-novel sprite: 六角サイ (sai) SMILE expression. Reference roles IN ORDER: image 1 is the current smile sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new sai normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Rokukaku Sai, 28-year-old Japanese male board-game cafe owner, slim tall adult, tidy black hair with a loose swept side part and a small curled lock, dark green waistcoat over an ivory shirt with rolled sleeves, long charcoal cafe apron with small brass fastenings, small hexagonal brass pin, short pencil in the apron pocket, dark trousers, brown leather shoes. No glasses. Kind, calmly unreadable; never a villain.
Expression and pose to keep from image 1 (smile): narrow closed smiling eyes (curved lines, no irises), a slightly wider gentle closed-mouth smile, both empty hands loosely clasped in front of the apron, listening head tilt. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### serious

```
Identity-preserving redraw of a full-body visual-novel sprite: 六角サイ (sai) SERIOUS expression. Reference roles IN ORDER: image 1 is the current serious sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new sai normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Rokukaku Sai, 28-year-old Japanese male board-game cafe owner, slim tall adult, tidy black hair with a loose swept side part and a small curled lock, dark green waistcoat over an ivory shirt with rolled sleeves, long charcoal cafe apron with small brass fastenings, small hexagonal brass pin, short pencil in the apron pocket, dark trousers, brown leather shoes. No glasses. Kind, calmly unreadable; never a villain.
Expression and pose to keep from image 1 (serious): eyes narrowly open with calm grey irises, composed small closed mouth, one hand raised palm-up at chest height as if explaining, the other hand resting at the apron. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### surprise

```
Identity-preserving redraw of a full-body visual-novel sprite: 六角サイ (sai) SURPRISE expression. Reference roles IN ORDER: image 1 is the current surprise sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new sai normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Rokukaku Sai, 28-year-old Japanese male board-game cafe owner, slim tall adult, tidy black hair with a loose swept side part and a small curled lock, dark green waistcoat over an ivory shirt with rolled sleeves, long charcoal cafe apron with small brass fastenings, small hexagonal brass pin, short pencil in the apron pocket, dark trousers, brown leather shoes. No glasses. Kind, calmly unreadable; never a villain.
Expression and pose to keep from image 1 (surprise): eyes open showing grey irises, small open mouth, one hand touching his chin, the other forearm across his waist. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### thinking

```
Identity-preserving redraw of a full-body visual-novel sprite: 六角サイ (sai) THINKING expression. Reference roles IN ORDER: image 1 is the current thinking sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new sai normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Rokukaku Sai, 28-year-old Japanese male board-game cafe owner, slim tall adult, tidy black hair with a loose swept side part and a small curled lock, dark green waistcoat over an ivory shirt with rolled sleeves, long charcoal cafe apron with small brass fastenings, small hexagonal brass pin, short pencil in the apron pocket, dark trousers, brown leather shoes. No glasses. Kind, calmly unreadable; never a villain.
Expression and pose to keep from image 1 (thinking): half-open eyes glancing aside, index finger resting on his lips, the other arm across his waist supporting that elbow. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### †黒羅雨℃†（`rei`）

再制作時の人物基準は [`data/characters.json`](../../../data/characters.json) の `rei.visual_concepts` と採用済みの通常立ち絵。TS11当時の生成原画・指示は制作記録として `rei-remaster-v2/` に保存。

#### sad

```
Identity-preserving redraw of a full-body visual-novel sprite: †黒羅雨℃† (rei) SAD expression. Reference roles IN ORDER: image 1 is the current sad sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new rei normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: クラウド, 25-year-old Japanese visual-kei cafe manager. Match the approved portrait: layered black hair with irregular deep burgundy streaks interspersed on both sides, an embroidered black long coat with red lining, and the existing silver accents, waist chain, and visible neck and hand tattoos. Keep the eye makeup restrained and the expression approachable. Use the character design in the approved portrait and `data/characters.json` (id: rei).
Expression and pose to keep from image 1 (sad): eyes lowered or closed, head tilted down, small downturned mouth, one hand gripping the coat front at his chest. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### serious

```
Identity-preserving redraw of a full-body visual-novel sprite: †黒羅雨℃† (rei) SERIOUS expression. Reference roles IN ORDER: image 1 is the current serious sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new rei normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: クラウド, 25-year-old Japanese visual-kei cafe manager. Match the approved portrait: layered black hair with irregular deep burgundy streaks interspersed on both sides, an embroidered black long coat with red lining, and the existing silver accents, waist chain, and visible neck and hand tattoos. Keep the eye makeup restrained and the expression approachable. Use the character design in the approved portrait and `data/characters.json` (id: rei).
Expression and pose to keep from image 1 (serious): level focused gaze, closed mouth, the same cuff-adjusting pose as the normal. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### smile

```
Identity-preserving redraw of a full-body visual-novel sprite: †黒羅雨℃† (rei) SMILE expression. Reference roles IN ORDER: image 1 is the current smile sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new rei normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: クラウド, 25-year-old Japanese visual-kei cafe manager. Match the approved portrait: layered black hair with irregular deep burgundy streaks interspersed on both sides, an embroidered black long coat with red lining, and the existing silver accents, waist chain, and visible neck and hand tattoos. Keep the eye makeup restrained and the expression approachable. Use the character design in the approved portrait and `data/characters.json` (id: rei).
Expression and pose to keep from image 1 (smile): soft small closed-mouth smile with slightly narrowed eyes, the same cuff-adjusting pose. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### surprise

```
Identity-preserving redraw of a full-body visual-novel sprite: †黒羅雨℃† (rei) SURPRISE expression. Reference roles IN ORDER: image 1 is the current surprise sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new rei normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: クラウド, 25-year-old Japanese visual-kei cafe manager. Match the approved portrait: layered black hair with irregular deep burgundy streaks interspersed on both sides, an embroidered black long coat with red lining, and the existing silver accents, waist chain, and visible neck and hand tattoos. Keep the eye makeup restrained and the expression approachable. Use the character design in the approved portrait and `data/characters.json` (id: rei).
Expression and pose to keep from image 1 (surprise): eyes wide, lips slightly parted, hands near the chest and cuff as in image 1. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### 斧崎マキ（`maki`）　②＝`maki-remaster-v2/normal-source.png（推奨B）`

#### excited

```
Identity-preserving redraw of a full-body visual-novel sprite: 斧崎マキ (maki) EXCITED expression. Reference roles IN ORDER: image 1 is the current excited sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new maki normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Rio is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Onozaki Maki, 34-year-old Japanese woman who runs an axe-throwing bar, tall athletic adult with broad shoulders and strong forearms, short swept-back dark auburn hair with a copper streak, amber eyes, freckles, rust-red rolled-sleeve work shirt over a charcoal undershirt, worn dark-brown leather work apron with brass rivets and a small axe-shaped pin, dark work trousers, sturdy lace-up boots. No axe or handheld weapon.
Expression and pose to keep from image 1 (excited): big open-mouth laugh, eyes open and bright, one fist raised beside her shoulder, the other fist lowered at her side, energetic lean. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### serious

```
Identity-preserving redraw of a full-body visual-novel sprite: 斧崎マキ (maki) SERIOUS expression. Reference roles IN ORDER: image 1 is the current serious sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new maki normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Rio is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Onozaki Maki, 34-year-old Japanese woman who runs an axe-throwing bar, tall athletic adult with broad shoulders and strong forearms, short swept-back dark auburn hair with a copper streak, amber eyes, freckles, rust-red rolled-sleeve work shirt over a charcoal undershirt, worn dark-brown leather work apron with brass rivets and a small axe-shaped pin, dark work trousers, sturdy lace-up boots. No axe or handheld weapon.
Expression and pose to keep from image 1 (serious): focused level look, closed mouth, one index finger raised as if making a point, the other hand on her hip. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### smile

```
Identity-preserving redraw of a full-body visual-novel sprite: 斧崎マキ (maki) SMILE expression. Reference roles IN ORDER: image 1 is the current smile sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new maki normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Rio is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Onozaki Maki, 34-year-old Japanese woman who runs an axe-throwing bar, tall athletic adult with broad shoulders and strong forearms, short swept-back dark auburn hair with a copper streak, amber eyes, freckles, rust-red rolled-sleeve work shirt over a charcoal undershirt, worn dark-brown leather work apron with brass rivets and a small axe-shaped pin, dark work trousers, sturdy lace-up boots. No axe or handheld weapon.
Expression and pose to keep from image 1 (smile): one eye closed in a laughing wink, teeth-showing grin, a thumbs-up with one hand, the other hand on her hip. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### surprise

```
Identity-preserving redraw of a full-body visual-novel sprite: 斧崎マキ (maki) SURPRISE expression. Reference roles IN ORDER: image 1 is the current surprise sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new maki normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Rio is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Onozaki Maki, 34-year-old Japanese woman who runs an axe-throwing bar, tall athletic adult with broad shoulders and strong forearms, short swept-back dark auburn hair with a copper streak, amber eyes, freckles, rust-red rolled-sleeve work shirt over a charcoal undershirt, worn dark-brown leather work apron with brass rivets and a small axe-shaped pin, dark work trousers, sturdy lace-up boots. No axe or handheld weapon.
Expression and pose to keep from image 1 (surprise): wide eyes, open mouth, both hands raised palms out at shoulder height. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### ダ・シルヴァ太陽（`da_silva`）　②＝`da_silva-remaster-v2/normal-source.png（推奨B）`

#### excited

```
Identity-preserving redraw of a full-body visual-novel sprite: ダ・シルヴァ太陽 (da_silva) EXCITED expression. Reference roles IN ORDER: image 1 is the current excited sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new da_silva normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Da Silva Taiyo, 28-year-old Brazilian man, tanned athletic adult, dark curly mid-short hair, warm brown eyes, red/yellow tropical floral dark-green short-sleeve shirt open over a white tank top, ivory wide trousers, brown crossed-strap leather sandals, green/yellow wristband. No props.
Expression and pose to keep from image 1 (excited): big open-mouth laugh with a wink, one arm raised high reaching outward with an open five-finger hand, the other fist pumped near his shoulder. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### serious

```
Identity-preserving redraw of a full-body visual-novel sprite: ダ・シルヴァ太陽 (da_silva) SERIOUS expression. Reference roles IN ORDER: image 1 is the current serious sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new da_silva normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Da Silva Taiyo, 28-year-old Brazilian man, tanned athletic adult, dark curly mid-short hair, warm brown eyes, red/yellow tropical floral dark-green short-sleeve shirt open over a white tank top, ivory wide trousers, brown crossed-strap leather sandals, green/yellow wristband. No props.
Expression and pose to keep from image 1 (serious): calm level gaze, closed mouth, arms folded across his chest. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### smile

```
Identity-preserving redraw of a full-body visual-novel sprite: ダ・シルヴァ太陽 (da_silva) SMILE expression. Reference roles IN ORDER: image 1 is the current smile sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new da_silva normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Da Silva Taiyo, 28-year-old Brazilian man, tanned athletic adult, dark curly mid-short hair, warm brown eyes, red/yellow tropical floral dark-green short-sleeve shirt open over a white tank top, ivory wide trousers, brown crossed-strap leather sandals, green/yellow wristband. No props.
Expression and pose to keep from image 1 (smile): confident teeth-showing smile, one arm reaching forward and down with an open hand, the other hand in his trouser pocket. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

#### surprise

```
Identity-preserving redraw of a full-body visual-novel sprite: ダ・シルヴァ太陽 (da_silva) SURPRISE expression. Reference roles IN ORDER: image 1 is the current surprise sprite: keep its exact expression, mouth, head angle, hand and shoulder positions, pose, clothing, accessories and colors. Image 2 is the APPROVED new da_silva normal original: use THIS SAME person's face design, age, head size and head-to-body ratio (about 7 heads tall), linework and figure scale, so that image 2 and this sprite can switch in the game without the head changing size. Image 3 Sensu is head-to-body proportion context only, never identity. Images 4 Minto and 5 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes.

Character: Da Silva Taiyo, 28-year-old Brazilian man, tanned athletic adult, dark curly mid-short hair, warm brown eyes, red/yellow tropical floral dark-green short-sleeve shirt open over a white tank top, ivory wide trousers, brown crossed-strap leather sandals, green/yellow wristband. No props.
Expression and pose to keep from image 1 (surprise): wide eyes, small open mouth, one arm reaching outward with a spread hand, the other hand in his trouser pocket. Match image 2's head size, NOT image 1's smaller head.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

## 作り直し：辻占のオババ・シェイク・王煙楼（TS12）

1回目（TS10）は「頭を約○%大きく」の指示で、頭が2〜9%しか大きくならず、規格（6.4〜7.7頭身）に届かなかった。フード・頭巾・長いひげで頭頂やあごが隠れているのが原因とみられる。今回は**画像の中の大きさをpxで**指定する。参照画像は①現行の通常、②千須（頭身の文脈だけ）、③みんと・④あげは（画風だけ）。

合格の条件：目の高さからあごまでの長さが、全身の高さ（頭・フードの上端〜靴底）の目安の値以上。全身1400pxなら、辻占のオババ 約85px・シェイク 約100px・王煙楼 約85px。顔・年齢・衣装・ポーズは①のまま。

### 辻占のオババ（`uranaishi`）・normal

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, clothing, accessories and colors as image 1. Change ONLY the head size and the rendering style standard below. Image 2 Sensu is ONLY adult head-to-body proportion context (about 7 heads tall), never his face, hair, build or clothes. Images 3 Minto and 4 Ageha are ONLY rendering-style references.

Character: the street fortune teller, an elderly woman with a warm knowing smile, silver hair with small braids, wrinkles, a deep purple layered hooded robe with burgundy sash and lining, gold ornaments and tassels, three tarot cards fanned in one hand, the other palm open and extended toward the viewer, brown shoes.

HEAD SIZE (the previous attempt failed because a percentage instruction barely changed the head): Under the hood the skull is hidden, so size the FACE: in a figure about 1400 px tall (hood top to soles), the distance from the eye line to the chin must be about 85 px (now it is about 67 px), and the face from the eyebrows to the chin about 125 px. Enlarge the whole face, hair, ears and hood opening together, not only the hood. Keep the total figure height, the robe silhouette, both hands, the cards and the stance. The character must still look like the same person of the same age.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### シェイク（`sheikh`）・normal

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, clothing, accessories and colors as image 1. Change ONLY the head size and the rendering style standard below. Image 2 Sensu is ONLY adult head-to-body proportion context (about 7 heads tall), never his face, hair, build or clothes. Images 3 Minto and 4 Ageha are ONLY rendering-style references.

Character: Sheikh Al-Ghariyan, a 52-year-old Emirati man with a calm composed face, tan skin, dark beard with grey, white ghutra headcloth with a black agal, white kandura with a gold-trimmed outer robe, ring and wristwatch, black and gold shoes, one hand lowered and the other near his abdomen.

HEAD SIZE (the previous attempt failed because a percentage instruction barely changed the head): The skull is hidden by the headcloth, so size the FACE: in a figure about 1400 px tall (headcloth top to soles), the distance from the eye line to the chin (under the beard) must be about 100 px (now it is about 79 px). Enlarge the whole face, beard, headcloth and agal together. Keep the total figure height, the robe silhouette, both hands and the stance. The character must still look like the same person of the same age.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### 王煙楼（`master_hookah`）・normal

```
Redraw the attached CURRENT game sprite (image 1) as ONE higher-resolution full-body sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, clothing, accessories and colors as image 1. Change ONLY the head size and the rendering style standard below. Image 2 Sensu is ONLY adult head-to-body proportion context (about 7 heads tall), never his face, hair, build or clothes. Images 3 Minto and 4 Ageha are ONLY rendering-style references.

Character: Wang Yanlou, a stern 58-year-old Chinese shisha master, white hair tied in a long braid, long white beard tied at the end, wrinkles, arms folded, crimson frog-button jacket with a half cape and gold cuffs, black trousers and shoes, one coiled hose with a rigid brass handle stored at the waist.

HEAD SIZE (the previous attempt failed because a percentage instruction barely changed the head): The chin is hidden by the long beard, so size the FACE: in a figure about 1400 px tall (hair top to soles), the distance from the eye line to the lower lip must be about 70 px, and to the estimated chin under the beard about 85 px (now about 65 px). Enlarge the whole head, hair, ears and beard together. Keep the total figure height, the folded arms, the cape and the stance. The stored hose is ONE continuous coiled hose with exactly two ends: a small metal connector at one end and a rigid brass handle with a mouthpiece at the other. It never forks, breaks, floats or shows a third end. It is stored, not connected to any hookah; draw no hookah, bowl, coal or smoke. Follow docs/shisha_reference.md section 4 and pass one hose-and-handle photograph from siryou web-refs as a structure-only reference. The character must still look like the same person of the same age.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

## ラクダレースの2人：ファーリス・ハリール（TS13）

第4章ドバイの任意イベント（ラクダレース・PR #2304／#2373）で増えた2人。通常の立ち絵は Codex の候補（ファーリスA-v2・ハリールB）をそのまま入れたので、**頭が小さい**（ファーリス 8.62頭身・ハリール 9.75頭身。規格は標準6.4〜7.7）。2026-11-02 オーナー「任せる」で、表情差分を作る前に通常を約7頭身で作り直すことにした（[asset_sources/ch4-camel-race/README.md](../../ch4-camel-race/README.md)）。

TS12 と同じく、頭の大きさは「○%大きく」ではなく**画像の中のpx**で指定する。ハリールは頭頂がグトラの下なので顔（目〜あご）で指定する。

参照画像（エージェントが自分で読み込んで渡す）：
- ① 採用した原画（887×1774。ゲーム用より大きい）：ファーリス `asset_sources/ch4-camel-race/originals/saif-normal-A-v2.png`・ハリール `asset_sources/ch4-camel-race/originals/rashid-normal-B.png`
- ② 千須 `assets/sprites/characters/sui/chr_sui_normal.png`（大人の男性の頭身の目標。6.93頭身）
- ③ みんと `assets/sprites/characters/minto/chr_minto_normal.png`・④ あげは `assets/sprites/characters/ageha/chr_ageha_normal.png`（画風だけ）

合格の条件（全身1400px＝髪・グトラの上端〜靴底に換算）：

| キャラ | いま | 目標 | 確かめ方 |
|---|---|---|---|
| ファーリス（`faris`） | 頭（頭頂〜あご）約162px・目〜あご約69px | 頭 約200px（7.0頭身。6.4〜7.7なら合格）・目〜あご 約85px | `portrait_metrics.py grid --image` → `calc` |
| ハリール（`khalil`） | 目〜あご 約73px（頭頂は推定） | 目〜あご 約100px（約7頭身） | 同上。頭頂はグトラの下を目〜あごの長さから推定 |

顔・年齢・表情・ポーズ・服・小物・色は①のまま。身長（`spriteScale`：ファーリス 1.05＝183cm、ハリール 1.0＝172cm）は変えない。原画は `asset_sources/portraits/<id>-remaster-v2/normal-source.png` に保存する。

### ファーリス（`faris`）・normal

```
Redraw the attached APPROVED game sprite (image 1) as ONE higher-resolution full-body sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, clothing, accessories and colors as image 1. Change ONLY the head size and the rendering style standard below. Image 2 Sensu is ONLY adult head-to-body proportion context (about 7 heads tall), never his face, hair, build or clothes. Images 3 Minto and 4 Ageha are ONLY rendering-style references.

Character: Faris, a 24-year-old Emirati young man, tall and slim, warm brown skin, short cropped black hair, a neat thin beard line along the jaw with a small chin beard, big friendly eyes, an easy relaxed smile. Black staff polo shirt (a tiny plain patch where a shop logo would be, no letters), sand-colored chinos, thin leather cord bracelets on one wrist, white sneakers. One hand holds a small round brass tobacco tin near his chest, the other hand rests in his trouser pocket; weight on one leg. Not a real person.

HEAD SIZE (a percentage instruction barely changes the head, so use pixels): in image 1 the head is too SMALL (about 8.6 heads tall). In a figure about 1400 px tall (top of the hair to the shoe soles), the head from the top of the hair to the chin must be about 200 px (now about 162 px), and the distance from the eye line to the chin about 85 px (now about 69 px), so that he is about 7 heads tall like image 2. Enlarge the whole head, hair, ears and beard together; keep the neck and shoulders natural. Keep the total figure height, the slim build, the stance, both hands and the tin. He must still look like the same young man.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the hair top to the soles. Entire hair, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### ハリール（`khalil`）・normal

```
Redraw the attached APPROVED game sprite (image 1) as ONE higher-resolution full-body sprite with a transparent background. This is NOT a redesign: keep the same person, face design, age, expression, pose, hand and shoulder positions, clothing, accessories and colors as image 1. Change ONLY the head size and the rendering style standard below. Image 2 Sensu is ONLY adult head-to-body proportion context (about 7 heads tall), never his face, hair, build or clothes. Images 3 Minto and 4 Ageha are ONLY rendering-style references.

Character: Khalil, a 56-year-old Emirati camel trainer, quiet and composed, sun-tanned face with deep wrinkles, short grey-streaked beard and moustache, a white-and-red checkered ghutra headcloth with a black agal worn casually with one end over the shoulder, a white ankle-length kandura, a worn sand-colored multi-pocket vest over it, dark brown leather shoes. One hand holds a small key-fob sized remote control with a short cord at chest height, the other hand rests in the vest pocket. Not a real person.

HEAD SIZE (a percentage instruction barely changes the head, so use pixels): The skull is hidden by the headcloth, so size the FACE: in a figure about 1400 px tall (headcloth top to soles), the distance from the eye line to the chin (under the beard) must be about 100 px (now about 73 px), so that he is about 7 heads tall like image 2. Enlarge the whole face, beard, headcloth and agal together; keep the neck and shoulders natural. Keep the total figure height, the kandura and vest silhouette, both hands, the remote control and the stance. He must still look like the same man of the same age.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. Preserve image 1's original local colors, saturation and light-dark range. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the headcloth top to the soles. The entire headcloth, both hands and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

### 表情差分（通常が合格してから）

会話で使う表情（`data/dialogue/ch4_camel_race.json`）：ファーリスは smile・surprise・excited・wink、ハリールは smile。①に**合格した新しい通常の原画** `asset_sources/portraits/<id>-remaster-v2/normal-source.png` を入れる（今の表情の絵は無い）。合格の条件は①と同じ頭の大きさ（会話画面で±5%以内）・同じ足元・同じ服と小物。全表情が合格してから、キャラ単位で組み込む。

共通の前文（各表情の英文の先頭に付ける。`<NAME>` はファーリスなら Faris、ハリールなら Khalil）：

```
Expression variant of the SAME character. Reference roles IN ORDER: image 1 is the APPROVED new <NAME> normal original: keep this exact person's face design, age, hair, skin tone, outfit, accessories, colors, head size and head-to-body ratio (about 7 heads tall), linework, figure height and standing position, so that image 1 and this sprite can switch in the game without the head changing size or the feet moving. Image 2 Sensu is head-to-body proportion context only, never identity. Images 3 Minto and 4 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes. Change only the facial expression and the small matching pose change described below. Do not add props that are not in image 1.

Japanese 2D visual-novel game art in the same artist's hand as the approved Minto, Ageha and Rio sprites: confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two or three clearly shaped cel-shadow steps; a few deliberate hair highlight bands and small eye catchlights. No skin gloss, airbrush gradients, rim light, glow, photographic texture, fabric micro-detail, dense ornamental noise or generic pretty-face drift.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the top of the hair or headcloth to the soles. Entire hair or headcloth, both hands (five fingers each) and both shoes visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.
```

各表情の行（前文の後に付ける）：

| キャラ | 表情 | 英文 |
|---|---|---|
| ファーリス | smile | `Expression: a big open friendly grin showing a little of the upper teeth, eyes narrowed by the smile, eyebrows relaxed; the tin hand and the pocket hand stay as in image 1.` |
| ファーリス | surprise | `Expression: genuine surprise: eyebrows raised high, eyes wide open, mouth open in a small round "oh"; the tin hand lifts slightly and the shoulders rise a little. Not comical.` |
| ファーリス | excited | `Expression: excitedly explaining something: eyebrows up, bright eyes, mouth open mid-sentence, leaning slightly forward; the tin is put away (not visible) and both empty hands are held in front of the chest about a tin's width apart, palms facing each other, as if showing the size of a small tobacco tin.` |
| ファーリス | wink | `Expression: a playful teasing wink: one eye closed as a curved line, the other open, a lopsided grin; the tin hand is raised a little closer to the face, the other hand stays in the pocket.` |
| ハリール | smile | `Expression: a rare, restrained smile: only the corners of the mouth relax under the beard, the eyes soften slightly; still reserved and quiet, not a grin, no teeth. Pose, remote control and headcloth exactly as image 1.` |

## 表情差分：ヌール（HSC09・#4640）

#4640 で Codex が足した悲しみ・真剣・照れは、現行（旧版）の枠に新バージョンの絵をそのまま入れていたため外した（2026-12-02 オーナー「全部外す」。外した6枚は PR #4659 のコミット `cb58e0c7` に残る）。作り直すのは**新バージョンの3表情だけ**。現行の画風を選んだ時は、無い表情が通常の顔になる（`remake/js/core/portrait-resolver.js`）ので、現行の枠には入れない。

参照（1回の生成で4枚・1表情。リポジトリのファイルを渡す）：
- ① 合格済みの新しい通常の原画 `asset_sources/portraits/noor-2703/new/normal-source.png`（本人・顔・服・頭の大きさ・足元・線の太さの基準）
- ② 凛想の新バージョン通常 `assets/sprites/character_variants/new/rio/chr_rio_normal.png`（女性の頭身の目安だけ）
- ③ みんとの新バージョン通常 `assets/sprites/character_variants/new/minto/chr_minto_normal.png`・④ あげはの新バージョン通常 `assets/sprites/character_variants/new/ageha/chr_ageha_normal.png`（画風の目標だけ）

保存と組み込み：原画は `asset_sources/portraits/noor-2703/new/<face>-source.png`、`asset_sources/portraits/noor-2703/fit.py` で通常と同じ 896×1200・同じ足元に置いて `assets/sprites/character_variants/new/noor/chr_noor_<face>.png`。`python3 tools/portrait_metrics.py faces noor` で通常との差を見る（頭の大きさ±5%以内・足元が動かない）。合格は会話画面で通常・笑顔・驚きと切り替えて、頭と足が動かないこと。依頼文と道具の記録は `asset_sources/portraits/noor-2703/prompts.json` に足す。

```
--- 1/3: assets/sprites/character_variants/new/noor/chr_noor_sad.png ---
--- 2/3: assets/sprites/character_variants/new/noor/chr_noor_serious.png ---
--- 3/3: assets/sprites/character_variants/new/noor/chr_noor_blush.png ---
（1回に1表情。下の共通文の後に、その表情の1行だけを付けて生成する）

Expression variant of the SAME character, Noor Salim (27, desert guide in Dubai). Reference roles IN ORDER: image 1 is the APPROVED new-style Noor normal original: keep this exact person's face design, age, tan skin, black fringe and loose low ponytail, sunglasses pushed up on the head, beige scarf, olive field shirt with rolled sleeves over a black top, tan cargo trousers, black hiking boots, adult athletic build, hand-on-hip pose, head size, figure height, outline weight and standing position, so that image 1 and this sprite can switch in the game without the head changing size or the feet moving. Image 2 Rio is female head-to-body proportion context only, never identity. Images 3 Minto and 4 Ageha are rendering-style context only; never copy their faces, hair, bodies or clothes. Change only the facial expression and the small matching pose change written below. Do not add props.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.

Output ONE complete figure on a tall canvas about 1085x1450, the figure at least 1300 px tall from the top of the hair to the soles. Entire hair, sunglasses, both hands (five fingers each) and both boots visible with a transparent margin on every side. True RGBA transparent background, also between the limbs. No floor, cast shadow, glow, border, text, labels, grid, watermark or extra objects.

sad:     Expression SAD: quietly sad and a little apologetic, not crying and no tears: inner ends of the eyebrows lifted, eyes looking slightly down, mouth closed in a small downward curve. The hand on the hip relaxes and that arm hangs loosely at her side; everything else exactly as image 1.
serious: Expression SERIOUS: earnest and focused, not angry: eyebrows level and slightly lowered, eyes steady and looking straight ahead, mouth closed in a straight line. Pose exactly as image 1, hand on hip.
blush:   Expression BLUSH: shy and happy: a light pink blush across both cheeks and the bridge of the nose drawn as a flat cel color (no airbrush), eyes glancing to the side, a small closed-mouth smile. The free hand lightly holds the end of the beige scarf near her collarbone; the hand on the hip stays as image 1.
```

## 試作1回目でわかったこと（2026-11-02）

Codex が上の3つの英文で各3案（計9案）を生成した。頭身は次のとおりで、指定した拡大率どおりにはならなかった。

| キャラ | 指定 | 結果（Codex の計測／Claude の計測） |
|---|---|---|
| 組長 | 6.29→6.7（頭を6%小さく） | A 7.17／7.41、B 7.45／7.17、C 7.10／6.75 |
| スティーブ | 8.04→7.4（頭を9%大きく） | A 6.89／6.80、B 6.99／6.98、C 6.88／6.74 |
| ヴォルク | 9.04→7.4（頭を22%大きく） | A 7.70／7.53、B 7.70／7.64、C 7.92／7.72 |

- 拡大率の指定は効かず、元の頭身にかかわらず約6.8〜7.7頭身に寄った。参照②（千須・6.93頭身）に引っ張られたとみられる。残りの人は拡大率を書かず、「image 2 と同じ約7頭身」と書くほうが確実。
- 頭頂・あごの読み取りには1枚あたり±4px（約±0.2頭身）の差が出る。境目の案は2人で測る。
- 頭身のほかに、余白の不足（スティーブA・ヴォルクAは足底が画像の端に接する）、透明度の低いノイズ、髪・靴の艶の残りがあった。

## 残りの人（試作の結果を見てから書く）

試作の書き方に、各キャラの人物の行（`Character:`）と表情の行を入れて作る。人物の行は下の既存プロンプトから写す。頭の大きさは「約○%大きく」ではなく「image 2 と同じ約7頭身に」と書く（下の「試作1回目でわかったこと」）。

| キャラ | 現在 | 頭の拡大 | 表情 | 人物の行の出典 |
|---|---:|---:|---|---|
| 六角サイ（`sai`） | 8.39 | 約13% | normal・smile・serious・surprise・thinking | asset_sources/venue-staff/sai/normal-prompt.txt |
| †黒羅雨℃†（`rei`） | 8.67 | 約17% | normal・smile・serious・surprise・sad | asset_sources/ch2-characters/rei/normal-prompt.txt |
| 斧崎マキ（`maki`） | 8.74 | 約18% | normal・smile・serious・surprise・excited | asset_sources/venue-staff/maki/normal-prompt.txt |
| 辻占のオババ（`uranaishi`） | 8.78 | 約19% | normal・smile・serious・surprise・sad | asset_sources/portraits/style-unify-20261026/uranaishi/normal-prompt.txt |
| シェイク（`sheikh`） | 8.88 | 約20% | normal・smile・serious・surprise・smug | asset_sources/portraits/expressions-5-20261102/sheikh/prompt.txt |
| 王煙楼（`master_hookah`） | 8.98 | 約21% | normal・smile・serious・surprise・sad・angry・laugh | （原画の記録なし。data/characters.json の外見メモから書く） |
| ダ・シルヴァ太陽（`da_silva`） | 9.08 | 約23% | normal・smile・serious・surprise・excited | asset_sources/portraits/expressions-5-20261102/da_silva/prompt.txt |

上園（6.38頭身）は測定の誤差の範囲の境目なので、オーナーが望むときだけ作り直す。みんとの私服（営業姿より頭が12%大きい）は、どちらに合わせるかオーナーに聞いてから決める。
