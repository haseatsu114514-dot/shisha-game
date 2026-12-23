# アダムの作業絵 4枚の生成プロンプト（#6050）

## 2026-12-24 の試作は「仮」（オーナー判断）

`kari/` の13枚（通常服の作業絵4枚、サンタ服の作業絵4枚と表情5枚）は**仮**。品質が足りないので、差し替える前提で置いてある。本番の絵として組み込まない。

- 筋肉がつきすぎている。立ち絵と同じ体格にし、腕や胸を盛らない
- 絵柄が、ゲーム内の絵やはじめの作業絵と違う。次は、はじめの作業絵の線の太さ・塗り・影の量に合わせる（下の指示文は、画風の見本がみんととあげはの立ち絵のまま。作り直す前に見直す）

そのままコピペで使える。1回に1枚ずつ、1→4の順に作る。4枚目には、できあがった3枚目も添付する。

**3・4枚目は位置が命。** ゲームがホースと吸い口を決まった位置に重ねて描くので、はじめの絵を下敷きにして人物だけ差し替える。手とハンドルがずれたら作り直し。

3・4枚目はホースが写るので、非公開リポジトリ `siryou` にある「手でハンドルを持っている実写」を1枚足し、「形と大きさだけ参考にする」と書き添える。

受け取ったら見る所:

- 髪の左右（画面の左が赤、右が緑）
- 指の本数と、ハンドルの握り
- ハンドルとホースが1本でつながっているか
- はじめの絵と重ねて、口・手・ハンドルの位置が合っているか
- マゼンタの色残り

```
--- 1/4: adam-coal.png ---
Draw one game character cutout for a Japanese 2D visual-novel game.

CHARACTER: Adam, 28, Japanese man, 178 cm, exactly the same build as in Image 1, not more muscular: fit, with relaxed arms, few muscle lines and loosely fitting clothes. Short messy hair split down the middle: as seen by the viewer, SCREEN LEFT half is apple red and SCREEN RIGHT half is apple green (his own left is green, his own right is red). When the head turns, keep the colors on the same sides of his own head. Plain white short-sleeved crew-neck T-shirt, long black waist apron tied at the front, black trousers, bare forearms, no cap. Match Image 1 exactly for face, hair, build, clothes and colors.

REFERENCES (attach all, in this order):
Image 1 = the person: assets/sprites/character_variants/new/adam/chr_adam_normal.png
Image 2 = remake/previews/portrait-stage/img/craft-coal-hajime.webp
Use Image 2 for pose, crop and canvas only. CROP: exactly like Image 2, a large three-quarter portrait: the top of the hair is near the top edge, the picture is cut off at mid-thigh by the bottom edge, and the knees, lower legs and feet are NOT visible. Do not copy the face, cap, hair, hoodie or colors of the person in Image 2.
Image 3 = head-to-body target only: assets/sprites/character_variants/new/sui/chr_sui_normal.png. Do not copy face, hair, build or clothes.
Images 4 and 5 = drawing style only: assets/sprites/character_variants/new/minto/chr_minto_normal.png and assets/sprites/character_variants/new/ageha/chr_ageha_normal.png. Do not copy the characters.

SCENE: He waits beside a charcoal burner that is off-screen, watching the coals. Standing, three-quarter view, head tilted slightly down, eyes looking down. One hand holds plain stainless steel tongs pointing down, the other hand rests on his hip. Serious craftsman with a faint proud smile. Do not draw charcoal, a burner, a hookah or fire.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall). For the petite cast (Tsumugi, Mashiro, Ageha, Same-chan) it is about 5.8 heads tall instead.

OUTPUT: PNG, portrait 2:3, 1024x1536. One person only, on a completely flat solid magenta background (#FF00FF) with no shadow, no floor and no gradient. No text, logo, numbers, gauge, UI, frame, smoke, steam, sparks, glow or watermark: the game draws those. Clean hard edges, no magenta spill on hair or skin.
SAVE AS: asset_sources/ui/adam-short-6050/adam-coal.png
```

```
--- 2/4: adam-steam-wait.png ---
Draw one game character cutout for a Japanese 2D visual-novel game.

CHARACTER: Adam, 28, Japanese man, 178 cm, exactly the same build as in Image 1, not more muscular: fit, with relaxed arms, few muscle lines and loosely fitting clothes. Short messy hair split down the middle: as seen by the viewer, SCREEN LEFT half is apple red and SCREEN RIGHT half is apple green (his own left is green, his own right is red). When the head turns, keep the colors on the same sides of his own head. Plain white short-sleeved crew-neck T-shirt, long black waist apron tied at the front, black trousers, bare forearms, no cap. Match Image 1 exactly for face, hair, build, clothes and colors.

REFERENCES (attach all, in this order):
Image 1 = the person: assets/sprites/character_variants/new/adam/chr_adam_normal.png
Image 2 = assets/ui/making/hajime_steam_wait.png
Use Image 2 for pose, crop and canvas only. Keep the head at the same place and size. Do not copy the face, cap, hair, hoodie or colors of the person in Image 2.
Image 3 = head-to-body target only: assets/sprites/character_variants/new/sui/chr_sui_normal.png. Do not copy face, hair, build or clothes.
Images 4 and 5 = drawing style only: assets/sprites/character_variants/new/minto/chr_minto_normal.png and assets/sprites/character_variants/new/ageha/chr_ageha_normal.png. Do not copy the characters.

SCENE: He waits for the hookah to heat up, meditating while standing. Front view, full body from hair to shoe soles, arms folded, both eyes closed, mouth closed. Completely sincere, as if performing an ancient ritual. No hookah and no props.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall). For the petite cast (Tsumugi, Mashiro, Ageha, Same-chan) it is about 5.8 heads tall instead.

OUTPUT: PNG, portrait 3:4, 1200x1600. One person only, on a completely flat solid magenta background (#FF00FF) with no shadow, no floor and no gradient. No text, logo, numbers, gauge, UI, frame, smoke, steam, sparks, glow or watermark: the game draws those. Clean hard edges, no magenta spill on hair or skin.
SAVE AS: asset_sources/ui/adam-short-6050/adam-steam-wait.png
```

```
--- 3/4: adam-pull.png ---
Draw one game character cutout for a Japanese 2D visual-novel game.

CHARACTER: Adam, 28, Japanese man, 178 cm, exactly the same build as in Image 1, not more muscular: fit, with relaxed arms, few muscle lines and loosely fitting clothes. Short messy hair split down the middle: as seen by the viewer, SCREEN LEFT half is apple red and SCREEN RIGHT half is apple green (his own left is green, his own right is red). When the head turns, keep the colors on the same sides of his own head. Plain white short-sleeved crew-neck T-shirt, long black waist apron tied at the front, black trousers, bare forearms, no cap. Match Image 1 exactly for face, hair, build, clothes and colors.

REFERENCES (attach all, in this order):
Image 1 = the person: assets/sprites/character_variants/new/adam/chr_adam_normal.png
Image 2 = remake/previews/portrait-stage/img/craft-pull-hajime.webp
Use Image 2 as the base picture and replace only the person. Keep the canvas, crop, head position, mouth position, right-hand side hand, rigid handle, mouthpiece and hose at EXACTLY the same place, angle and size: the game overlays its own hose and mouthpiece on fixed coordinates. Do not copy the face, cap, hair, hoodie or colors of the person in Image 2.
Image 3 = head-to-body target only: assets/sprites/character_variants/new/sui/chr_sui_normal.png. Do not copy face, hair, build or clothes.
Images 4 and 5 = drawing style only: assets/sprites/character_variants/new/minto/chr_minto_normal.png and assets/sprites/character_variants/new/ageha/chr_ageha_normal.png. Do not copy the characters.
Image 6 = a real photo of a hand holding a hose handle. Use it only for how the fingers wrap around the rigid handle and for the thickness of the handle. Do not copy its background, decoration or colors.

SCENE: He draws on a hookah to test the taste. The mouthpiece touches his lips, eyes half closed and focused. The hose hangs from the lower end of the handle and leaves the picture at the bottom edge. The other hand rests at his apron pocket. No smoke.

HOOKAH RULES:
Draw the hookah with correct structure. From top to bottom: a few small cube charcoals (about fingertip size, grey ash with a little red glow, no flames) → a heat management device (HMD), a separate low metal cup sitting on the bowl's rim, holding the coals → the ceramic tobacco bowl (a cup on a slim neck) → a wide ash tray → a vertical stem → a glass base with water only in its lower part. The stem goes straight down into the mouth of the base through a rubber grommet; the base is not an aquarium. Exactly one hose: it starts at the hose port on the side of the stem above the base, sags naturally with gravity, and connects to the base of a rigid handle held in the hand. The hose never forks, breaks, floats, loops around the character, or comes out of the purge valve, bowl, tray or base bottom. In a finished/smoking setup, coals sit inside the HMD, never directly on foil. Use one coherent HMD model; do not mix lids, chimneys or handles from different models. Keep the hookah to real scale: the whole hookah is 60–80 cm tall (on the floor its top reaches a seated person's chest or shoulder). The bowl is a small cup about 6–8 cm tall, with a mouth narrower than an adult's palm; the HMD has the same diameter as the bowl mouth and is only two fingers tall. Bowl + HMD + coals together are only 10–12 cm tall: about 1/6 to 1/7 of the hookah's height and about half the height of the character's face. The tray is about 2.5× the HMD width; coals are fingertip-sized. Do NOT draw an oversized bowl or HMD: the hookah is a modest prop, the character is the subject. Place the hookah at the same depth as the character, with the tray and the upper stem in frame, not in the foreground. Smoke comes from the character's mouth, not from the HMD or hose. If a neck-worn personal mouthpiece is shown, draw a real small mouthpiece body on the chain, not just a chain. Base the hookah and the room on present-day Japanese shisha bars: a slim stainless-steel stem with a wide glass base and a small tray, a silicone bowl with a lotus-type HMD (or another HMD named in the scene), in a Japanese shisha café or bar interior (sofa seating, bright café style or dim indirect lighting). No ornate Middle-Eastern engraved hookah unless asked. Colors and finishes are free; no real brands, logos or text.
IN THIS PICTURE only the rigid handle, its mouthpiece and the single hose are visible. The hookah body, bowl, HMD, tray, base and coals are off-screen: do not draw them.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall). For the petite cast (Tsumugi, Mashiro, Ageha, Same-chan) it is about 5.8 heads tall instead.

OUTPUT: PNG, portrait 2:3, 1024x1536. One person only, on a completely flat solid magenta background (#FF00FF) with no shadow, no floor and no gradient. No text, logo, numbers, gauge, UI, frame, smoke, steam, sparks, glow or watermark: the game draws those. Clean hard edges, no magenta spill on hair or skin.
SAVE AS: asset_sources/ui/adam-short-6050/adam-pull.png
```

```
--- 4/4: adam-pull-exhale.png ---
Draw one game character cutout for a Japanese 2D visual-novel game.

CHARACTER: Adam, 28, Japanese man, 178 cm, exactly the same build as in Image 1, not more muscular: fit, with relaxed arms, few muscle lines and loosely fitting clothes. Short messy hair split down the middle: as seen by the viewer, SCREEN LEFT half is apple red and SCREEN RIGHT half is apple green (his own left is green, his own right is red). When the head turns, keep the colors on the same sides of his own head. Plain white short-sleeved crew-neck T-shirt, long black waist apron tied at the front, black trousers, bare forearms, no cap. Match Image 1 exactly for face, hair, build, clothes and colors.

REFERENCES (attach all, in this order):
Image 1 = the person: assets/sprites/character_variants/new/adam/chr_adam_normal.png
Image 2 = remake/previews/portrait-stage/img/craft-pull-hajime-exhale.webp
Use Image 2 as the base picture and replace only the person. Keep the canvas, crop, head position, mouth position, right-hand side hand, rigid handle, mouthpiece and hose at EXACTLY the same place, angle and size: the game overlays its own hose and mouthpiece on fixed coordinates. The face, clothes and coloring must match picture 3/4 (attach the finished adam-pull.png as Image 6). Do not copy the face, cap, hair, hoodie or colors of the person in Image 2.
Image 3 = head-to-body target only: assets/sprites/character_variants/new/sui/chr_sui_normal.png. Do not copy face, hair, build or clothes.
Images 4 and 5 = drawing style only: assets/sprites/character_variants/new/minto/chr_minto_normal.png and assets/sprites/character_variants/new/ageha/chr_ageha_normal.png. Do not copy the characters.
Image 7 = a real photo of a hand holding a hose handle. Use it only for how the fingers wrap around the rigid handle and for the thickness of the handle. Do not copy its background, decoration or colors.

SCENE: The moment after a puff: the mouthpiece is away from his lips, his mouth is slightly open to breathe out, eyes half closed, tasting. Do not draw the smoke itself.

HOOKAH RULES:
Draw the hookah with correct structure. From top to bottom: a few small cube charcoals (about fingertip size, grey ash with a little red glow, no flames) → a heat management device (HMD), a separate low metal cup sitting on the bowl's rim, holding the coals → the ceramic tobacco bowl (a cup on a slim neck) → a wide ash tray → a vertical stem → a glass base with water only in its lower part. The stem goes straight down into the mouth of the base through a rubber grommet; the base is not an aquarium. Exactly one hose: it starts at the hose port on the side of the stem above the base, sags naturally with gravity, and connects to the base of a rigid handle held in the hand. The hose never forks, breaks, floats, loops around the character, or comes out of the purge valve, bowl, tray or base bottom. In a finished/smoking setup, coals sit inside the HMD, never directly on foil. Use one coherent HMD model; do not mix lids, chimneys or handles from different models. Keep the hookah to real scale: the whole hookah is 60–80 cm tall (on the floor its top reaches a seated person's chest or shoulder). The bowl is a small cup about 6–8 cm tall, with a mouth narrower than an adult's palm; the HMD has the same diameter as the bowl mouth and is only two fingers tall. Bowl + HMD + coals together are only 10–12 cm tall: about 1/6 to 1/7 of the hookah's height and about half the height of the character's face. The tray is about 2.5× the HMD width; coals are fingertip-sized. Do NOT draw an oversized bowl or HMD: the hookah is a modest prop, the character is the subject. Place the hookah at the same depth as the character, with the tray and the upper stem in frame, not in the foreground. Smoke comes from the character's mouth, not from the HMD or hose. If a neck-worn personal mouthpiece is shown, draw a real small mouthpiece body on the chain, not just a chain. Base the hookah and the room on present-day Japanese shisha bars: a slim stainless-steel stem with a wide glass base and a small tray, a silicone bowl with a lotus-type HMD (or another HMD named in the scene), in a Japanese shisha café or bar interior (sofa seating, bright café style or dim indirect lighting). No ornate Middle-Eastern engraved hookah unless asked. Colors and finishes are free; no real brands, logos or text.
IN THIS PICTURE only the rigid handle, its mouthpiece and the single hose are visible. The hookah body, bowl, HMD, tray, base and coals are off-screen: do not draw them.

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall). For the petite cast (Tsumugi, Mashiro, Ageha, Same-chan) it is about 5.8 heads tall instead.

OUTPUT: PNG, portrait 2:3, 1024x1536. One person only, on a completely flat solid magenta background (#FF00FF) with no shadow, no floor and no gradient. No text, logo, numbers, gauge, UI, frame, smoke, steam, sparks, glow or watermark: the game draws those. Clean hard edges, no magenta spill on hair or skin.
SAVE AS: asset_sources/ui/adam-short-6050/adam-pull-exhale.png
```
