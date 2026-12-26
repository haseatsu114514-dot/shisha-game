# 炭を取る場面のはじめ（2026-12-26・VSF46）

オーナー「炭を取るシーンのはじめがなんか別人に見える　肌の色とか顔とか生成し直して」「太く見える　体」「トングのシーンはホースはいらない」「目が細く見える」「顔違和感　立ち絵参考にして」。

- 頭: 普段の立ち絵 `chr_hajime_normal.png` の頭を、そのまま大きく描き起こした。顔立ち・目線・髪は立ち絵と同じ。
- 体: 承認済みの吸い出しの絵 `hajime_craft_pull.webp` の体を使い、ホースを外して、両腕だけをトングを持つ姿勢にした。
- 濃さ: 服・髪・肌の明るい面と影の面を、立ち絵の測定値にそろえた。瞳は立ち絵の茶色。
- つなぎ目: 首の縁と襟だけを、体の線に重なるよう最大18px動かした。顔と髪は動かしていない。

原画は `hajime-coal.png`（1024×1536）。ゲームでは3枚に分け、間に装備中のトング（`craft-coal-tongs-*.webp`。800×1200）を挟む。

| ファイル | 大きさ | 中身 |
|---|---|---|
| `craft-coal-hajime-base.webp` | 1080×1440 | 体。左の120pxは、トングの絵より左へ出る袖のための余白 |
| `craft-coal-hajime-fingers.webp` | 960×1440 | トングの上に重なる指 |
| `craft-coal-hajime.webp` | 800×1200 | トング入りの一枚絵 |

置く位置は `remake/css/look-vertical-craft.css` の `.vtc-coal-hero`。絵とCSSはセットで替える。

生成は OpenAI の画像編集API（品質は high・背景透過）。

## 頭の指示文（1024×1024。入力は立ち絵の頭の拡大1枚）

> Image 1 is an enlarged crop of finished, approved artwork of the game character Hajime. It is only blurry because it was enlarged. TRACE IT EXACTLY at high resolution: the result must overlay image 1 line for line. Same canvas, same framing, same position and size of every shape.
>
> The face must stay the same person, feature by feature: the wide cheeks and the short, softly pointed chin; the tiny nose drawn ONLY as a short tick at the tip with a soft, flat triangular shadow on the bridge - there is NO line down the bridge of the nose; the mouth as a thin, wide line in two strokes with a small gap, placed close under the nose, with no shadow under the lip; large round dark brown irises; thick black eyebrows; the black bangs with their exact strand shapes; the ear; the black cap with two white curved smoke strokes.
> The eyes, irises, gaze and eyelids are traced exactly like everything else.
>
> Rendering: crisp, clean black outlines with the same weight as image 1, flat cel shading with the same two or three tones per area, exactly the same colors as image 1 (skin RGB(249,203,177), skin shadow RGB(192,133,114), black clothing RGB(60,54,57) with shadow RGB(22,21,23), hair near black). No gradients, no texture, no halo, no new details, no beautifying, no style change.
>
> The crop cuts the body at the bottom edge; keep that cut. Output: true RGBA transparent background, no text, no border.

## 体の指示文（1024×1536。入力は、吸い出しの体に右手を置いた下絵・立ち絵・手の握りの3枚）

> Image 1 is a rough collage made from an approved game sprite of Hajime. Turn it into one finished, natural drawing. Image 2 is his approved standing sprite (build, clothes, how his arms hang). Image 3 shows the grip: his right hand holding coal tongs.
>
> Scene: Hajime, a 22-year-old staff member of a shisha lounge, stands behind a low coal stove. He holds a pair of coal tongs in front of his hip and calmly watches the coals below, waiting for the right moment.
>
> KEEP EXACTLY AS IN IMAGE 1: the canvas and framing; the head, cap, hair, ear, neck, hood, shoulders, chest, drawstrings, both zips, T-shirt, pockets, hem and trousers (same position, size, proportions, line weight and shading). Do not make him thinner, wider, taller or younger; do not move or enlarge the head; do not lengthen the neck. Keep his right hand on the viewer's left (the loose fist in front of the pocket) at exactly the same pixel position, size and shape: back of the hand toward the viewer, four fingers curled down, thumb pointing to the viewer's right. It is EMPTY here, because the game inserts the tongs of image 3 as a separate layer.
>
> CHANGE:
> 1) Remove the hose and mouthpiece completely. Draw the T-shirt, zip, drawstring and hood that were behind it. His mouth is small, closed and relaxed.
> 2) His left arm (viewer's right): lower it. It hangs loosely at his side like the arms in image 2, elbow slightly bent, the same roomy sleeve with soft folds above the ribbed cuff, the relaxed hand beside his hip.
> 3) His right sleeve: finish it so the ribbed cuff wraps the wrist of the fist naturally. The upper arm and elbow stay where they are; the forearm comes forward from the elbow to that hand. The pocket under the hand is empty and closed.
> 4) Eyes: dark brown irises looking down at the coals (downward and slightly to the viewer's right), upper lids lowered a little, focused and calm.
>
> Fixed details: plain black baseball cap with two thin white smoke-like wavy strokes; open black zip hoodie, two white drawstrings, white zip teeth; plain black crew-neck T-shirt; black trousers. No necklace, no letters, no other logo. Light peach skin (base about RGB(249,205,181), shadow about RGB(215,160,136)); neutral charcoal cloth (about RGB(66,59,64), shadow about RGB(36,32,36)). Plain even light, no orange firelight; the game adds the glow of the stove with code.
>
> STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
>
> Output: one figure only, cut off by the bottom edge of the canvas as in image 1, true RGBA transparent background, clean anti-aliased edges without a white halo. No tongs, no coal, no stove, no hose, no smoke, no text, no border.
