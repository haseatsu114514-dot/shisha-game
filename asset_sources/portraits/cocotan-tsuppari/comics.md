# 読み込み漫画3話のココタン差し替え

## 初版の参照と制作方針
既存の各2コマの絵を順に参照し、はじめ、場面、セリフ、オチを維持。ココタンは採用したツッパリ版の原画 exec-d2b8e2cb-0b9a-4a66-8a4f-b1e1e7da6e75.png を参照。参考写真 coal.jpg は角炭の立方体の形状と細かい穴のみの確認用。素材そのものはゲームに含めない。機材を使わない番外編であり、シーシャ台、ホース、ボウル、炭の設置作業や喫煙を描かない。トレードマークの白いリーゼントは髪型の意匠。

### 制作前の構図
- remake/img/loading/pakki-droplet-finals-1.webp　c5c050f97427889e22de917c07696bb3e98076b8e0a01e2a07f17f51ecf139ce
- remake/img/loading/pakki-droplet-finals-2.webp　85ea809279217282b44e156c473be0ac0423cf317151523ccd8e75e7f6a38150
- remake/img/loading/pakki-gum-bubble-1.webp　8cf0b8df02e0d9a45aadba025cf192a216bcad1852a7911e3881adf51d95aa13
- remake/img/loading/pakki-gum-bubble-2.webp　055eec68ed8ad77f109112773cfa433bdfb404c1cfd4de0d6cebb5b7602f971b
- remake/img/loading/pakki-kendama-1.webp　5f37df73017c8625505f0b925639de18a9f6e9e1abe052a1e116f88a037ce676
- remake/img/loading/pakki-kendama-2.webp　5f2f0ac6a0d9c925487117bb6b16524fe9ac0bf64b03ac63d672df9a05a420a5

#### droplet-finals

- 人物　hajime、pakki（ココタン）
- 場面　番外編
- 台の型　なし
- HMD　なし
- 炭　機材としてはなし。マスコットの輪郭のみ
- ホース　なし
- 吸い口　なし
- 構図　大会の休憩中。はじめが手を添えたグラスに寄る。ココタンは右から二滴の水滴の競走を実況。

#### gum-bubble

- 人物　hajime、pakki（ココタン）
- 場面　番外編
- 台の型　なし
- HMD　なし
- 炭　機材としてはなし。マスコットの輪郭のみ
- ホース　なし
- 吸い口　なし
- 構図　昼の公園。左のベンチのはじめがガムを渡し、ココタンが大きな風船ガムで宙に浮く。

#### kendama

- 人物　hajime、pakki（ココタン）
- 場面　番外編
- 台の型　なし
- HMD　なし
- 炭　機材としてはなし。マスコットの輪郭のみ
- ホース　なし
- 吸い口　なし
- 構図　楽屋。はじめがけん玉を差し出し、ココタンは糸に絡まって逆さまに。


## 初版の生成と検品

内蔵 image_gen で各話1回生成。出力は各1086×1448。ImageMagick の -crop 1086x724+0+0 と -crop 1086x724+0+724 で上下に分割し、+repage と -resize で各ファイルの元の画素数に統一。WebP は -strip -define webp:method=6 -quality 90。色合成や文字の後入れなし。水滴の回は上下の紙色の余白をなくし、絵をコマいっぱいに表示。原画および縮小見本で人物の左右、セリフの話者、黒い角炭、白いリーゼント、赤い眼鏡、マイク、各話のオチを確認。文字は原作どおり。ゲーム用の6枚は読み込み可能で、寸法は旧画像と一致。

### 共通プロンプト

Edit both first and second attached Japanese chibi comics. Return ONE 3:4 PORTRAIT page, full bleed, containing exactly TWO equally sized stacked horizontal panels. Upper half of page is image 1, lower half is image 2. Each panel has landscape aspect 3:2. The horizontal division is exactly at 50% of height, one thin straight black separating line. Absolutely NO blank margin, NO gutter, NO captions or marks, full bleed art to all four edges. Each panel will be cut out as a standalone game illustration. Keep all balloons and faces inside each panel, clear of its outer 5%.
Goal: keep these original panels, same jokes, poses, atmosphere, props, backgrounds, speech balloons with the exact original Japanese lettering. Keep the young adult human on the left as in images 1 & 2, the same cute chibi anime man Hajime in a black baseball cap with three wavy lines, black hair, black zip hoodie, cargo pants. ONLY replace the old fluffy white mascot on right in BOTH panels with the new mascot character shown in IMAGE THREE, exactly that design, illustrated to fit into the same beautiful warm and colorful Japanese chibi manga environment. New character is an anthropomorphic black CUBE of coconut charcoal with stippled texture, slight orange edge, white curled rockabilly pompadour with a spiral tip, pointed red cat-eye sunglasses, red bowtie, thin cartoon limbs, white gloves and pointed black shoes, gold wireless microphone. No separate torso. Do NOT draw the original white puff character. Image 4 is ONLY a texture reference for the cube's charcoal shape and pores, do NOT copy anything else from this photograph or draw extra charcoal anywhere. No other characters, flames, smoke, smoking equipment or brands. Use the original bold Japanese gothic lettering in white balloons with simple black outline and correct tails, exact text below (without quotes).

### droplet-finals

出力 `exec-0c733d59-b45b-42b7-aa4d-af2dc076451e.png`。既存の `pakki-droplet-finals-1.webp` と `pakki-droplet-finals-2.webp`、ココタン原画、角炭の写真をこの順に参照。

Ignore the original empty beige letterbox bars. The colorful art fills the whole panel. TOP: inside the same neon-lit venue on a break, Hajime on the left smiling with his hand setting down a chilled glass of water in the center on the counter, says "ちょっと休憩です" with a balloon whose tail points to him. New charcoal mascot on right watches with fascination, gold sparkles. BOTTOM: Same punchline as original! In foreground gigantic close-up water glass on cork coaster center with two clear racing droplets of condensation rolling down its outer surface, LEFT drop winning the race because it is LOWER than the right one. Hajime tiny in background on left, mouth open in shock. The charcoal mascot on right leans down to counter level, gold mic in hand and announces excitedly at the droplets "左が抜いたァッ！" in large white bubble with tail pointed at him. No extra text.

### gum-bubble

出力 `exec-4afdc335-dc6b-4d43-aa2c-95185afd9988.png`。既存の `pakki-gum-bubble-1.webp` と `pakki-gum-bubble-2.webp`、ココタン原画、角炭の写真をこの順に参照。

TOP: bright outdoor park bench. Hajime seated at left holds out a small silvery gum stick in its wrapper and asks "ガム、いる？" in upper left bubble. On right the rockabilly charcoal mascot is seated on same bench delighted, holding a golden microphone, exclaims "大好物ですッ！" in lower right bubble. BOTTOM: same bench, wider shot. Hajime still on bench left reaches up towards the mascot exclaiming "浮いてる！" in only balloon. On right the same rockabilly charcoal mascot is drifting up into the clear blue summer sky lifted by a huge glossy pink bubblegum bubble, connected to his puckered lips, like the original second panel. The pink gum bubble is MUCH larger than him, extending from his mouth to the upper left of him like a balloon but absolutely no string. He keeps his golden microphone in one hand and red shades clearly visible. Feet suspended, shadow on the pavement far below. No extra text.

### kendama

出力 `exec-66541dfa-584c-48fb-9fec-b695e1ca9f1a.png`。既存の `pakki-kendama-1.webp` と `pakki-kendama-2.webp`、ココタン原画、角炭の写真をこの順に参照。

TOP: warm dressing room. Hajime on left offers a wooden kendama toy with a bright red ball perched on top and asks "けん玉、できる？" in upper left bubble. Right, the new charcoal mascot confidently announces into gold mic "名人ですッ！" in right balloon. BOTTOM: dressing room, same as original punchline. Hajime on left stares and points, only balloon says "絡まってる。" at top left. New charcoal mascot on right is fully UPSIDE DOWN, accidentally tangled around body with several loops of the thin white string of the kendama game. His black shoes point UP in the air, then bowtie, his open mouth is ABOVE his iconic red sunglasses, and his white rolled pompadour at BOTTOM balances precariously on a single little red ball on floor, just like original. Still clutching gold mic. Keep face visible; silly classic cartoon slapstick. The wooden kendama handle lies on floor, attached by the string. No extra text.

### 初版の生成出力とゲーム画像の SHA-256

```
c058c015bbf091bde8ef27d630fc3f85f3e33d76eba14f9a055a3975850cb186  exec-0c733d59-b45b-42b7-aa4d-af2dc076451e.png
bfe6df08947d0a5b461edc53e737a62c9a3289795825f47e9835c39027e64ac4  exec-4afdc335-dc6b-4d43-aa2c-95185afd9988.png
26579c992d1746997a8b0e6da49441544e59cf3d0ee772e702c0c5a1b7186945  exec-66541dfa-584c-48fb-9fec-b695e1ca9f1a.png
33208f22debc61f2f3f9771ea3f9ca09ca793ded7090f988cd4d8d39538cef81  pakki-droplet-finals-1.webp
7a79620c21befe29342d9a57730f8bea0dc3ddc2631b3f619a4f98a85e28573a  pakki-droplet-finals-2.webp
4269fb677a16f89c333b2e2fe52a22764218cf9540fc68f8dc83a0b9ad360909  pakki-gum-bubble-1.webp
8b0cf801386ed75fd396a094ba52f94fc19998b914e586fcd2e5cb9f5b896adf  pakki-gum-bubble-2.webp
9c11c20902817ae28e2b8891f30e6f83d1b2afb6869d9d075e267083edc38997  pakki-kendama-1.webp
9c4e6b6b86db188be2f7da43552b0d553bbd5c950b0cae78e352dd943252f30b  pakki-kendama-2.webp
```

## 最終版の修正方針

3話の6コマに描かれたココタンの顔と側面を、穴や点描のない黒い面と細いオレンジの縁に統一。リーゼントと金のマイクも点描を外す。ガムとけん玉の1コマ目はココタンの語尾を「だぜッ！」に合わせる。各話の人物・場面・台の型・HMD・炭・ホース・吸い口・構図は上記各話の8項目を維持する。

参照順は各話の初版の2コマ原画、ツッパリ版ココタンの新しい通常立ち絵（variants-a/normal.png）、はじめの正規立ち絵（assets/sprites/character_variants/new/hajime/chr_hajime_normal.png）、角炭の写真（coal.jpg）。写真は輪郭だけを参照。機材は登場しない。

### 画像編集の共通指示

Surgical edit of image 1, an existing two-panel Japanese chibi manga. Return that same portrait 3:4 page, full bleed, with two landscape 3:2 panels stacked vertically separated by one horizontal black rule exactly at 50 percent of image height.
In BOTH the upper and lower panel, change the finish of the mascot on the right to match image 2 precisely. Replace all the holes, pores, polka dots and stippling with a clean unbroken matte near-black surface across its whole face and sides. Use a simple black side and charcoal-black front with smooth plain flat cel shading, and crisp thin straight orange piping along the softened square edges. The white curled pompadour has simple light gray shading. The golden microphone where present is shiny, smooth, solid gold. No dots or spots anywhere on the mascot or its accessories. Keep all the poses and angles, sizes, expressions, action and props of image 1. Retain red cat-eye glasses, white gloves and red bow tie. Leave the left chibi character, his clothes, the settings, composition and speech bubble placement exactly as in image 1. Preserve the bold black Japanese typeface with clean legible exact text without quotation marks. Image 3 is for the identity of Hajime only, keep the exact chibi style of image 1. Image 4 is for the basic cube silhouette only and must have no influence on texture, background, number or scale of characters.

### 各話の追加指示

- droplet-finals　Keep TOP text "ちょっと休憩です" and BOTTOM text "左が抜いたァッ！" unchanged. Keep the two racing droplets on the glass, the left one leading the right one in the lower panel.
- gum-bubble　In the top panel right bubble replace the lettering with exactly "大好物だぜッ！" (だぜ). Keep TOP left text "ガム、いる？" and BOTTOM text "浮いてる！" unchanged. Keep the speech bubbles and the pink gum bubble attached to his lips as in image 1.
- kendama　In the top panel right bubble replace the lettering with exactly "名人だぜッ！" (だぜ). Keep TOP left text "けん玉、できる？" and BOTTOM text "絡まってる。" unchanged. In the bottom panel keep the mascot upside down tangled in the toy string, balanced on the red kendama ball.

### 機材の補足

In this particular comic there is NO hardware, no actual loose coals, no smoking or smoke. The following general equipment guide is included solely for reference to the cube silhouette which inspired the mascot and would apply only if any equipment was visible. No such equipment is shown in this scene. No text except the specified speech bubbles.

この後に docs/shisha_reference.md §4.2 の英語の規定文をそのまま加え、末尾に以下を追加。

Again the entire scene is as in image 1, free of equipment or actual coals. The mascot is a smooth unperforated black cube with no dots, exactly like image 2, in both panels.

### 出力と2コマ目の仕上げ

各話の初版原画を image_gen で編集。以下の3枚は各1086×1448。上下の分割は初版と同じ。

- droplet-finals　`exec-eb0f3f2c-81ca-4455-bb40-45f2fe63e076.png`
- gum-bubble　`exec-62997085-0a11-4f97-a4ca-93861c819384.png`
- kendama　`exec-68e53c90-a067-4929-b231-bc04ec8cdfd7.png`

下記2コマは小さな影が残ったため、それぞれ分割後の下半分を1枚目の参照にし、残りの3枚は共通のまま image_gen で再度編集。各1536×1024。共通指示に各場面の文と上記の機材の補足を続けた。

Return image 1 unchanged except for a tiny color correction on the black cube mascot. A single landscape Japanese chibi comic panel, original 3:2 dimensions with one speech bubble. Fill in any small dark flecks on the mascot with the exact same smooth dark charcoal color as its surrounding black surface. The mascot's face and sides should be absolutely smooth, matte, even and unmarked, exactly like image 2. No holes, dimples, dotted textures, flecks, gradients, grain or spots. Keep all the original crisp black line art, clean shading, color balance, clothes, composition, props and expressions. Keep the smooth white curled pompadour exactly the same and the metallic gold microphone untextured. Image 3 only for the identity of the young man Hajime, preserving his original cartoon chibi form as in image 1. Image 4 is the cube silhouette reference only, ignore the photo's texture.

- gum-bubble 2　`exec-5507f53b-ffc0-4009-a7b8-6f14baf78bf8.png`　On the narrow black side panel of the flying mascot on the right, between the orange edge line and his gloved hand holding the microphone (69 percent across and 56 percent down), fill in the small black spot with plain uniform dark charcoal color. Keep the bubblegum as in image 1. Leave the only speech bubble reading exactly "浮いてる！".
- kendama 2　`exec-1a7ad8bf-24fc-491d-b86f-a552a94c414a.png`　In the area between white strands, just to the right of the mouth near the orange border on the right side of the picture (66 percent across, 46 percent down), remove even the two faint oval black spots from his face. The mascot remains upside down, caught in the toy string, as drawn. Leave the only speech bubble reading exactly "絡まってる。".

各コマを ImageMagick で元の寸法（水滴は751×501、ガムとけん玉は1440×960）にリサイズし、初版と同じWebP設定で保存。原寸で炭の表面、リーゼント、赤い眼鏡、マイク、話者、各話のオチを確認。ゲーム内の代替テキストにも「大好物だぜッ！」「名人だぜッ！」を反映。

### 最終版の参照立ち絵・生成出力・ゲーム画像の SHA-256

```
167eb4e607d5b024efd61ba3a6d73ec350643ad97c3886e9d802642b5663fba1  variants-a/normal.png
f946965890609c330972ed5c400ea28c0bb9096f314f09ad0bcd9ed793ea599a  exec-eb0f3f2c-81ca-4455-bb40-45f2fe63e076.png
e4b942b018ef671a8e0cde4fbb40fc32c75e09279f260522a88dad073e6ecb87  exec-62997085-0a11-4f97-a4ca-93861c819384.png
3acb22564386f3f41788f33b32340dd0a015f57ccf01b83120580cb606cbd521  exec-68e53c90-a067-4929-b231-bc04ec8cdfd7.png
a06c4d53ef68b229c164ce60918b630c79dab4fd43f559010aec9c2fcaa94976  exec-5507f53b-ffc0-4009-a7b8-6f14baf78bf8.png
fa6ae5a3d5be3e5d4abace8a8c262a4dbcf1dff358fbcf81f4c6a6a66e6c3756  exec-1a7ad8bf-24fc-491d-b86f-a552a94c414a.png
281796e105e5d58f64261707a0e914246906ecf85a94940104124181ff4e5814  pakki-droplet-finals-1.webp
443ee1dc15555b82dc24c510101f2c4b42cdf25bffb0b2710602be16c429ed48  pakki-droplet-finals-2.webp
bc832ca8299503870a569b314e9c46666e93f4e781ba8d4d67bb22cfac8e3bc2  pakki-gum-bubble-1.webp
23327c606c1c1037b8a881e032d44d2a514f8b3a5669705bd0ff8ca61f7eb5a8  pakki-gum-bubble-2.webp
256194264215bd226967a57c114ec6ed704e486b5519beb12be1331888a130fd  pakki-kendama-1.webp
93f62f8348949b7eb66760bbb1646c1e0874a1d55651060cc6866eb005b9bf17  pakki-kendama-2.webp
```
