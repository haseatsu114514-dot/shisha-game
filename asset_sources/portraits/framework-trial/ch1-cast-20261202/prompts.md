# 第1章の立ち絵試作

前回の試作（#4634）と同じ[外部プロンプト](https://github.com/enadorry/-character_prompt.md/blob/a91d07a0232b475e77ff7cbee21768b202ddd020/character-prompt.md)の全文に、下記の全身指定とキャラ別指定を追加した。Codex の内蔵画像生成を使用し、各キャラの現行立ち絵を1枚ずつ参照した。

第1章のキャラ紹介と本編・任意イベントで専用立ち絵があるキャラを対象にした。あげはの名乗り前後は同じ姿を1枚にまとめ、みんとの私服は別に収録した。任意イベントで会う辻占のオババと斧崎マキも含む。

## 共通の全身指定

```text
User-specific override: Generate a new full-body standing visual-novel portrait, one character, portrait canvas 2:3, entirely visible from top of hair or accessories through both soles. This replaces the square profile-icon, crop, and icon-optimization instructions in sections 8, 20 and 21. The only attached image is the current game's identity and costume reference: redraw it independently with the framework's hand-drawn character construction and restrained 2–3-step matte cel colors. Use a compact silhouette, 5–8% clear margin at each end, no floor, genuine transparency throughout the negative space. Keep canonical proportions and apparent age. No text, symbols added as decoration, logos, watermark, frame, scenery, smoke or equipment.
```

## 顔の指定

つむぎ、みんと、お姉さん、あげは、ひより、サメちゃん、凛想、辻占のオババに追加。

```text
Highest-priority owner feedback: keep the source portrait's specific charm and degree of cuteness. Treat the supplied game portrait as the definitive face design, head and eye proportions, eye spacing and direction, upper eyelid, shortness of nose, cheek fullness, mouth corner shape, and silhouette. Preserve the same amount of expression, soft warmth, careful stylization, and sense of age. The change is in line quality and in switching to flat, matte restrained rendering. Do not mature, elongate, flatten, enlarge, masculinize, sharpen or generically redesign the face, or replace the source's distinctive expression with a generic smile. Retain the gentle visible highlights and the softness of the original cheeks. Preserve small color accents. Clothes stay as depicted. Only one character per image. Full body with shoes visible, no cut-offs.
```

はじめ、スミさん、なる、アダムに追加。

```text
Keep the official full-body reference's exact face construction, character-specific softness, age, and expression. Render like a warm hand-drawn indie-game portrait with muted graphite-colored contours and well-defined 2–3 step cel color groups. Keep delicate details where they contribute to expression. Do not make the face more conventionally heroic, angular, aggressive or mature. Preserve exact outfit and recognizable visual motifs. Keep pose close to the game reference for A/B review.
```

## キャラ別の指定

### はじめ

参照 `assets/sprites/character_variants/new/hajime/chr_hajime_normal.png`。

```text
Hajime, a softly handsome youthful 22-year-old Japanese man. Same dark warm eyes, slight bashful off-center gentle smile, round cheek transition, soft lower eyelids and baby-faced warmth as the supplied game sprite. His charcoal baseball cap has the source's SMALL discreet pair of naturally tapered light gray rising steam lines sewn into the front panel. Match the emblem scale and position visible in the reference, subtle and narrow. Tousled black hair, black open hoodie with pale drawstrings, silver pendant, black pants and shoes. Hands in hoodie pockets. He's an approachable young everyday protagonist with slightly tilted head and relaxed lowered shoulders.
```

### スミさん

参照 `assets/sprites/character_variants/new/sumi/chr_sumi_normal.png`。

```text
Sumi, warm easygoing 46-year-old sturdy Japanese bartender and mentor. Match the reference's kindly relaxed eyes behind thick black square glasses, broad round cheek planes, short black beard, long brown apron over rolled-sleeve charcoal shirt, black trousers and plain dark shoes, cap and pockets. Keep the original warmth and subtle amused look. Preserve his mature charm and original build, no added muscles or props.
```

### つむぎ

参照 `assets/sprites/character_variants/new/tsumugi/chr_tsumugi_normal.png`。

```text
つむぎ / 21-year-old art student. Preserve the endearing slightly guarded character of the normal portrait: big soft reddish brown eyes angled very slightly down, small round cheeks, a short little chin, level straight fringe, tiny closed lips almost neutral with the faintest hint of warmth, tiny blush. Keep her slightly tilted head, her cautious glance, cozy oversized plum floral hoodie, short layered chestnut bob, both arms holding the small black drawing tablet to her chest. Black pleated skirt and socks, chunky laced shoes. No additional embroidery away from the placements in the source portrait. Adult and gentle, never a posed wide smile.
```

### みんと

参照 `assets/sprites/character_variants/new/minto/chr_minto_normal.png`。

```text
みんと / Adult café owner in her green and black café outfit. Preserve the little-devil cuteness of the source: her bright slightly upturned green eyes with soft lower lids, round cheek shape, subtle warm teasing smile, the small inward head tilt, little finger-to-cheek gesture, green heart choker, tiny black horns and bat wing clips with their precise color and placement. Long straight black hair, oversized lime bow with cream frill, dark dress with lime frill, dark tights and chunky black/lime shoes. Stage softness and knowingly playful, never sultry. Preserve the reference's visual charm with clean, flat color groupings.
```

### お姉さん（みんとの私服）

参照 `assets/sprites/character_variants/new/minto/chr_minto_ura_normal.png`。

```text
お姉さん / Minto in her off-duty clothes, a 29-year-old Japanese woman. Preserve the source's gently rounded adult face, slightly upturned large green eyes with the same highlight and soft inside corners, small small closed-lip smile, fringe framing the cheeks, long straight black hair and relaxed tilt that make her charming. Ivory cardigan, black rib knit top, green pendant, calf-length dark bottle-green skirt, black tights and loafers, black shoulder bag with green heart charm. One hand holds the strap. Preserve the source's understated pretty softness and green accessories.
```

### なる

参照 `assets/sprites/character_variants/new/naru/chr_naru_normal.png`。

```text
Naru, 23-year-old Japanese man, the silver-ash-haired rival. Keep the original's golden amber eyes, compact gentle facial proportions, youthful features and warm side grin, tousled silver hair with the same asymmetric bangs and the small ear piercing. Preserve the exact cream-and-brown bomber, ribbed dark turtleneck, loose charcoal and brown paneled cargo pants and softly chunky sneakers, with the existing casual stance. Avoid sharpening to a sneer.
```

### アダム

参照 `assets/sprites/character_variants/new/adam/chr_adam_normal.png`。

```text
Adam, the 28-year-old Japanese double-apple craftsperson. Preserve the original's serious deadpan charm with youthful features, gently narrowed amber eyes, a short jaw and quiet posture seen in the supplied game portrait. Preserve the precise split-color design with apple red on the viewer's LEFT and rich apple green on viewer's RIGHT, compact swept hair, plain white crewneck, dark long waist apron and matching trousers and shoes. Sheer self-assurance with a touch of warmth, understated as in the source, no added props.
```

### 凛想

参照 `assets/sprites/character_variants/new/rio/chr_rio_normal.png`。

```text
凛想 / 27-year-old woman. Retain the source's quiet, subtle feminine charm: soft adult cheek curve, partially lidded downturned blue-gray eyes with small nuanced highlights, the restrained lopsided little smile and tiny gentle head tilt, exact close-to-cheek layers and long slate-dark wolf-cut hair. Small silver hoops and narrow rectangular pendant, the reference's tidy white button shirt, dark gray slacks and black low shoes, slim dark clipboard. Natural professional pose with a hand in her pocket. Preserve the intimate warmth at the mouth rather than making her severe or giving her a generic big-eyed smile.
```

### ひより

参照 `assets/sprites/character_variants/new/hiyori/chr_hiyori_normal.png`。

```text
ひより / 25-year-old office worker. Preserve the original's cute wistful look: warm golden eyes glancing down beneath thin soft lids, short rounded cheeks, slight blush and modest small closed lips, delicately tilted head, reddish-brown curled locks framing the cheeks, sweeping full high ponytail. She touches a lock by the ear and holds her little black bamboo-handle handbag. Follow the original cream buttoned lace-panel blouse, small earrings, watch, black high waisted cropped trousers and loafers. The mild wistful pose is put on with a touch of warmth; preserve exactly the understated face qualities.
```

### サメちゃん

参照 `assets/sprites/character_variants/new/samechan/chr_samechan_normal.png`。

```text
サメちゃん / 20-year-old adult shark enthusiast. Preserve source's especially cute rounded cheeks and short chin, luminous slightly drooping big cyan eyes, the goofy bold sharp-toothed open grin, blush, short black hair with strong cobalt curls and clover hair clip, iconic hood and outfit. Petite short silhouette and the same mischievous head tilt. Koro-chan is the blue-and-white crowned shark-puppet with bow tie and star, worn on the character's anatomical RIGHT hand (viewer-left in a frontal pose), visibly emerging from the sleeve. Her free hand makes the cute little claw wave as in source. Reproduce the black/cream/blue shark hood with fins and the reference's chunky matching sneakers. Warm lively expression. Fully covered in natural posture.
```

### あげは

参照 `assets/sprites/character_variants/new/ageha/chr_ageha_normal.png`。

```text
あげは / 22-year-old Japanese gyaru. Preserve the honey-amber eyed face and sweet bright smiling expression of the current portrait: soft full cheeks, very short chin and nose, small friendly curved smile, luminous rounded iris highlights, same eye shape and subtle warm blush, with a playful head tilt. Voluminous honey-blonde curly high twin tails, pink and cream bear clips with very simple facial shapes, little gold hoops, leopard-print cropped jacket with muted brown fur, pink top, belt, black pleated skirt, dark thigh-high tights and chunky pink-and-black sneakers. Slight hip shift and a hand at her waist. Keep the source's cute Heisei fashion energy.
```

### 鉄仮面さん

参照 `assets/sprites/character_variants/new/salaryman/chr_salaryman_normal.png`。

```text
Tekkamen-san, the poker-faced 41-year-old regular at tonari, 170 cm. Tidy heavy side-parted black hair, tired dark eyes, level brows, slightly long face, reserved mouth. Everyday charcoal two-piece suit, modest white dress shirt, dark subtly patterned brown-grey necktie, plain worn black oxfords. Quiet stance, arms at sides, slight exhaustion visible only around his eyes, mouth neutral. Give his commuter suit natural modest creasing; keep him distinct from a wealthy executive. No bag or phone.
```

### 千須 豪

参照 `assets/sprites/character_variants/new/sui/chr_sui_normal.png`。

```text
Go Sensu, the 45-year-old chairman and judge, 178 cm, solid upright build. Mature Japanese man, purposeful dark brows, handsome rugged face with a fine line at the brow, short black hair combed back with gray at the temples. Expensive charcoal-blue tailored three-piece suit, white shirt, dark navy tie, discreet silver pocket square and wristwatch, black polished leather shoes. Arms relaxed, assessing expression with a compressed mouth and a slightly softened gaze. Preserve the broad shoulder and vest from the reference, no pose or palette from the anonymous office worker.
```

### 上園 文太郎

参照 `assets/sprites/character_variants/new/maezono/chr_maezono_normal.png`。

```text
Buntaro Uezono (the reference filename is maezono), friendly 39-year-old Japanese judge and editor, 174 cm. Round, subtly plump build, friendly round face and round glasses, short mildly tousled dark-brown hair. Navy single-breasted blazer with a tiny plain pen and folded cream paper at the breast pocket, open-neck light blue shirt, beige chinos, brown belt and dark brown comfortable shoes. Warm smile, raises one open hand in genuine easygoing greeting, other hand rests in a trouser pocket. No press pass, microphone, paper in hand or shisha hardware.
```

### チャコール博士

参照 `assets/sprites/character_variants/new/dr_kemuri/chr_dr_kemuri_normal.png`。

```text
Dr. Charcoal (Riichi Hiura), 38-year-old Japanese researcher and tournament judge, 175 cm. Messy layered medium brown hair, black rectangular glasses, kind green eyes, short scruff on chin, open-collar pale shirt, long off-white lab coat with irregular small muted green and warm brown work stains near hem and forearms, three capped colored pens in the breast pocket, beige chinos with dark belt, bare feet in black sandals. Head slightly tilted with a mild curious, absent-minded smile. One hand in a pocket, other hand relaxed. No experiment, laptop, shisha hardware or props.
```

### パッキー

参照 `assets/sprites/character_variants/new/pakki/chr_pakki_normal.png`。

```text
Pakki is the game's upbeat tournament MC, a small, original non-human white smoke-puff mascot with a swooping single wisp curling above its head, scalloped sides, simple black oval eyes and pink cheek spots, open cheerful mouth and bright red bow tie. White mitt-like hands and two little paws. Keep the iconic rounded puff silhouette and character-specific lavender shadows. Use a small clearly recognizable handheld golden wireless stage microphone as the announcing prop. One hand holds the mic, the other is a relaxed mitten. The attached art establishes the mascot's appearance. One full mascot, vertically centered with generous alpha margin around the wisp and all limbs. Render in compact hand-inked shapes and soft matte two-tone cel coloring. No tubing, smoking, haze, typography, scenery or spotlight.
```

### 辻占のオババ

参照 `assets/sprites/character_variants/new/uranaishi/chr_uranaishi_normal.png`。

```text
辻占のオババ / an elderly Japanese tarot-reader. Preserve the distinctive charm of the approved normal portrait: softly wrinkled face, heavy-lidded sly smile, silver-white side braids and wisps under an enormous pointed draped plum hood, layered rich violet robes with an ocher stitched edge, wine-colored undersleeves, little hanging gold tassels and embroidered tiny motifs, black/dark brown rounded shoes. The original's small fan of three plain dark-backed tarot cards with simple gold motifs in one hand and proffered palm with the other. Keep her both inviting and just a little mischievous. Do not invent extra jewelry or furniture.
```


### 斧崎マキ

参照 `assets/sprites/character_variants/new/maki/chr_maki_normal.png`。

```text
Maki Onozaki, woman who runs the local axe-throwing bar that can be visited in chapter one. Use the supplied official full-body normal portrait to preserve her distinct warmth and cute exuberance: expressive almond-shaped amber eyes, confident asymmetric broad toothy smile, raised warm cheek, rust-red short windswept hair with a thin vivid orange stripe at the side, broad shoulders. Same brick-red rolled-sleeve blouse over a black top, thick dark chocolate-brown leather work apron with worker's brass rivets and small chest pins, dark utility trousers and plain walnut lace-up work boots. Same cheery posture and hands on hips pose, visibly strong adult with a friendly approachable personality. Stand on a transparent canvas with transparent padding around every edge, both entire boots visible with at least 5% margin under the soles. One original hand-drawn cel-shaded sprite, no other objects.
```

## 余白の再調整

みんと、なる、スミさんは、顔・衣装・立ち方を維持し、上下に透明な余白を入れて靴底全体が見えるように画像生成で調整した。



## みんととお姉さんの顔合わせ

店の衣装のみんとを顔の基準にし、お姉さんの私服姿を微調整した。目尻、虹彩の緑、頬から顎、口角の癖を揃えた。普段着と表情の違いは比較図で確認できる。

```text
Edit image 1, the full-body casual outfit portrait ("Oneesan"). Image 2 is the exact same adult woman (Minto) at work, and is the sole identity reference for the small face/near-face adjustment. Deliver a single full-body sprite of Oneesan in the existing pose and entire existing outfit from image 1. The desired narrative effect is that a player realizes this is the same person only when looking at her face closely. Make image 1's underlying face construction unmistakably image 2's under comparison: match the slightly upturned outer eyelids and longer outer black upper lash, equal eye spacing and iris size, precisely the same jade-to-lime green inner iris with its little highlight shape but lowered brightness consistent with everyday lighting, same low eyebrow arch, the curve of the left cheek into the same short soft tapered chin, the same tiny nose offset, and the same slight asymmetry of the closed smile. Keep her casual expression a little calmer and blush subtler. Match image 2's black hair with very subdued cool plum undertone and the same distinctive small uneven lock in the bangs just above the eye. Do not transfer the horns, bat-wing clips, café costume, choker, work makeup, or the cheek-touch gesture. Preserve image 1's existing cardigan, neckline, green clover pendant, small green earring, bag with green heart charm, hands, skirt, tights and shoes. Keep all of image 1 below the neck visually identical. No added clues or text, no new jewelry or facial marks. Original hand-drawn matte cel shading with genuine cutout transparency, full 1024x1536 composition. Keep at least a small transparent margin around her hair and both shoe soles.
```

## 肌色の調整

元の立ち絵と試作を並べ、肌が暗く、黄橙色に寄っていた14枚を補正した。キャラごとの肌の色味と陰影、顔立ちを基準に選んだ。比較画像は左から元絵・補正前・補正後。

### はじめ

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Match the original's noticeably airier light neutral peach with a subtle pink undertone, especially directly under the cap, cheeks, nose and neck. Lift the yellow-brown cast in the midtones so his face reads youthful and softly lit again. Preserve the tiny cap steam emblem verbatim.
```

### スミさん

```text
Edit the existing isolated full-body portrait. Maintain a perfectly clean alpha cutout as the top priority: every background pixel, all canvas corners, every edge and the gaps between limbs outside the silhouette are fully transparent with zero alpha. The art is a single isolated 1024 × 1536 RGBA sprite. Keep the original silhouette and padding as well as its exact art, composition, linework, hair, accessories, shadows and clothes. Change only exposed skin locally. The face and hands should retain a naturally tan peach-gold complexion (roughly #FABA84 in light areas), with a very slight lift and neutralization of orange. Preserve the bearded face and expressions, apron, glasses, shoes, and same pose. Clean original sprite rendering and true flat transparent background, no checkerboard drawn, no vignette, no gray or any background wash, no lighting or contact shadows in the empty background.
```

### つむぎ

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Keep the original's delicate pale peach-pink and the tiny muted cheek blush. Slightly lift shadow and reduce yellow-brown in the face, fingers and visible legs only. Do not change tablet or sleeve embroidery.
```

### みんと

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Use the off-duty portrait's same soft clear light peach-pink complexion. The official reference face is the skin palette: a lightly lit neutral-peach base with a whisper of cool pink, not bronzed. Leave her bright green irises, fringe, cheek-touch pose and cheek blush verbatim.
Pair continuity: Minto's café and casual image corrections both use the same clear peach-pink skin while preserving those existing nearly identical facial features.
```

### お姉さん（みんとの私服）

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

This is Minto off duty, the SAME person as the café outfit. Use that same soft light neutral peach and pink undertone per the official reference face. Preserve the deliberately synchronized eyes, shape and color of irises, uneven forelock, cheeks and one-corner smile. Lift only the skin midtone gently; no new makeup or blush.
Pair continuity: Minto's café and casual image corrections both use the same clear peach-pink skin while preserving those existing nearly identical facial features.
```

### アダム

```text
Edit this transparent 2:3 full-body PNG sprite without redrawing it. Only color-correct the man's exposed skin to a slightly less orange and slightly brighter warm peach while keeping his natural tan and existing skin shadow shapes. Preserve the exact drawing, eyebrow and eye shapes, outline, stance, shoes, white shirt, and red-left green-right hair. The background and every corner must have alpha 0, including transparent gaps between limbs. The bottom margin below the shoes remains entirely transparent. No added marks, lighting, or backdrop.
```

### 凛想

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Restore the source's gentle pale neutral pink-peach skin, particularly the face under the fringe, hands and upper chest. Make only a subtle lift and cool the brown cast, preserving the low-key expression and separate shadows under hair.
```

### ひより

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Restore the reference's softly lit neutral-rose peach. Address darker yellow midtone and cheek and jaw specifically. Preserve her wistful underslung gaze and rosy outer cheeks, and do not brighten the red hair.
```

### サメちゃん

```text
Edit the existing transparent 2:3 full-body PNG of Same-chan. Gently lighten the exposed face and hands to the clear tone of the original game character. Use #FCD0BA, a light pink peach, as representative lit-cheek color, with the existing shadow positions and adorable pink blush. Preserve the existing eyes, expression, fingers, identity, shark hood and puppet, colors on fabric, semitransparent dark tights design, and whole pose. Keep the original footwear fully inside the canvas without touching its lower edge. Background alpha exactly 0 outside the silhouette, all margins and corners clean, no added effect. No other visual changes.
```

### あげは

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Match the original's light clear neutral peach-pink illumined palette, with naturally rosy cheeks. Remove a tiny warm orange midtone cast, retain brightness, face shape and amber eyes. Make no change to hair, bear clips, outfit or dark hosiery.
```

### 千須 豪

```text
Precisely adjust ONLY existing skin colors in this full-body transparent PNG of chairman Sensu. Relative to the provided image, INCREASE midtone and diffuse-highlight brightness visibly but subtly, approximately +5/255 green and +5/255 blue and +1/255 red. The intended lit cheek is natural golden peach #F3BD8D. Keep the underlying tan, same hue family, skin shadow design and aged angular face. Do not lower exposed skin brightness anywhere. Keep all features, expression, hair, entire suit and accessories, stance, silhouette and transparent framing exactly. Return the same shape, 2:3 full body, zero-alpha background including all edges and empty spaces. No lighting outside the sprite.
```

### 上園 文太郎

```text
Edit the existing isolated full-body portrait. Maintain a perfectly clean alpha cutout as the top priority: every background pixel, all canvas corners, every edge and the gaps between limbs outside the silhouette are fully transparent with zero alpha. The art is a single isolated 1024 × 1536 RGBA sprite. Keep the original silhouette and padding as well as its exact art, composition, linework, hair, accessories, shadows and clothes. Change only exposed skin locally. The face and hands should retain the reference's light natural peach (#FBC395 as a representative mid-light cheek), shifting the golden cast slightly toward pink peach. Preserve the round glasses, airy smile, navy jacket and entire open-hand wave. Clean original sprite rendering and true flat transparent background, no checkerboard drawn, no vignette, no gray or any background wash, no lighting or contact shadows in the empty background.
```

### チャコール博士

```text
This is a precise color correction to image 1, a finished transparent full-body sprite. Keep image 1 as the editing canvas. Image 2 is that same character's official game sprite, used EXCLUSIVELY as the skin palette reference. Adjust ONLY the fills and subtle texture color inside the EXISTING exposed skin contours in image 1. Match the lightness and gentle hue of image 2's lit skin and midtones as closely as possible, with the same pink/peach/olive balance, slightly lifting any over-dark cast and neutralizing excess orange where indicated. Keep intentional blush, animated warm shading and the character's distinctive complexion. Leave the original face, pose, expression, eyes, body proportions, hair and fringes, accessories and colors outside the skin, clothing, linework, and composition of image 1 exactly in place. Do not copy image 2's drawing, face pose, outfit, linework or style. Preserve the thumbnail silhouette, hands and all fingers. Preserve 1024x1536 RGBA, real transparent alpha, no background or shadows outside the figure. The result should read as the identical image 1 with an art director's local skin color pass, one character only.

Match the official sprite's soft clear light peach-pink on cheeks, nose, neck, hands and toes. Slightly soften the ochre cast, without touching his brown hair, beard, green eyes, glasses, stained coat or sandals.
```

### 斧崎マキ

```text
Recolor only the skin of this current game sprite. Keep the identical character drawing, full-body standing pose, art style and silhouette. Match the existing sprite's warm peach skin but lighten the brown-orange overly dark cast slightly toward the original's lit cheek (#F4B898). Keep the exact wide smile and same jaw, all hair, clothes, shadows, colors outside the exposed skin. Output as a genuine transparent PNG. Exterior alpha is 0 at every background pixel, all four corners and all margins, no background wash, no shadow or fog outside the solid figure. Keep the original proportions and 2:3 framing, clear space between the drawing and the canvas boundaries.
```
