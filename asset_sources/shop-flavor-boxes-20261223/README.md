# 店のフレーバーの箱 9枚の依頼文（ナノバナナ3・2026-12-23）

オーナーが画像を作るための依頼文と見本です。依頼は [Issue #6040](https://github.com/haseatsu114514-dot/shisha-game/issues/6040)、決定は `docs/owner_requests.md` の AIU34〜AIU39。
見本 `ref/*.png` は、今の箱（`remake/img/shop/<メーカー>/<見本>.webp`、512px・透過）を1024pxにし、濃いピンク（#FF00FF）の背景に置いたもの。箱の位置は元の絵と同じなので、できた絵は縮めるだけで同じ枠に入る。

受け取った原画は `generated/*.png`（1024×1024、背景 `#FF00FF`）。背景を抜き、512×512 の WebP にして `remake/img/shop/` へ置いた（Issue #6040）。

ブルーヘイヴンだけは、受け取ったあとに缶の文字を「BLUE HAVEN」から **「BLUE HAYVEN」** へ直した（商標を避けるための綴り替え。2026-12-24 オーナー決定。ゲーム内の表示名「ブルーヘイヴン」は変わらない）。直した絵は `generated/blue_haven-hayven.png` で、ゲームに入っているのはこちら。元の文字をそのまま使って少し小さく並べ直し、増えた Y だけは近い書体 Spectral（SIL Open Font License 1.1）の字形で足した。文字のほかは受け取った原画と同じ。

| # | フレーバー | 箱 | 買える店 |
|---|---|---|---|
| 1 | レモングラス | フワリ・黒い袋 | 1章・地元 |
| 2 | カモミール | AH・黒い箱 | 1章・地元 |
| 3 | パンラズナ | アフサール・全面色の箱 | 2章・柚ヶ谷 |
| 4 | ドゥルセ | フォースフェクタ・黒い丸缶 | 2章・柚ヶ谷 |
| 5 | 激ミント | AH・黒い箱 | 3章・東京 |
| 6 | ブルーヘイヴン | フォースフェクタ・黒い丸缶 | 3章・東京 |
| 7 | フラワーミックス | ドバジ・クリーム色の箱 | 3章・東京 |
| 8 | ザクロ | アフサール・全面色の箱 | 4章・ドバイ |
| 9 | ドバイチョコ | アフサール・全面色の箱 | 4章・ドバイ |

## 作り方

1. ナノバナナ3を選び、比率は **1:1** にします。大きさを選べる画面なら **2K** にします。
2. 下の1つを選び、**見本の画像を1枚添付**して、**依頼文を全部貼ります**。1回に作るのは1枚です。
3. 直したい所があれば、同じ会話のまま、下の「直す時の一言」を送ります。

- 見本は、今ゲームで使っている同じメーカーの箱を、そのままの角度・大きさ・位置で1024pxにした画像です。
- **背景の濃いピンクは残したまま**で大丈夫です。こちらで切り抜きます。透過で出せた場合は、透過のままでもかまいません。

## 直す時の一言

| こうなった時 | 続けて送る文 |
|---|---|
| 箱が動いた・大きさや角度が変わった | `Return the package to exactly the same size, angle and position as in the first attached image. Do not change any other elements of the image.` |
| 背景が変わった・影がついた | `Make the whole background flat solid magenta #FF00FF and remove the shadow. Do not change any other elements of the image.` |
| 文字のつづりが違う | `Change the name on the package to exactly "DULCE". Do not change any other elements of the image.`（名前は作っている物に替える） |
| ロゴの形が崩れた | `Restore the emblem exactly as in the first attached image. Do not change any other elements of the image.` |

## 依頼文

### 1. レモングラス（`lemongrass.png`）

フワリ・黒い袋／レモングラスの束。見る所: ネギに見えない（切り口の輪と、淡い黄緑の根元）。

**見本（この画像を保存して添付する）**

<img src="ref/lemongrass.png" width="260" alt="レモングラスの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the black resealable pouch: its shape, seams, hanging hole, wrinkles, camera angle, size and position in the frame
- the light-blue swirl emblem and the thin vertical light-blue line: same drawing, same place, same size
- the white label strip near the bottom: same shape, tilt and place
- the look: satin black film, realistic painted flavor picture to the right of the line, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Replace the pistachios with a small tied bundle of fresh lemongrass: pale bulbous lower ends, long slim green blades, two stalks cut across to show the layered rings. About the same overall size and place as the pistachios.

TEXT:
The only text on the package is "LEMONGRASS", printed on the white label strip in the same bold black sans-serif capitals as before, fitted inside the strip. Spell it exactly like this. Remove the old name. No other letters or numbers.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 2. カモミール（`chamomile.png`）

アルファーヘブン・黒い箱／カモミールの花。見る所: マーガレットの花束ではなく、小さく素朴なハーブに見える。

**見本（この画像を保存して添付する）**

<img src="ref/chamomile.png" width="260" alt="カモミールの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the black carton: its shape, proportions, corners, camera angle, size and position in the frame
- the white winged-halo emblem: same drawing, same place, same size
- the layout: emblem at the top, one brush-stroke band across the middle, the flavor picture at the bottom
- the look: matte black board, thin light edge lines, crisp realistic painted flavor picture, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the brush-stroke band to soft butter yellow with a white lower edge. Keep its rough painted shape.
2. Replace the two roses with three chamomile flowers: small daisy-like heads with white petals and domed golden centers, on thin green stems with a few feathery leaves. About the same overall size and place as the roses.

TEXT:
No letters and no numbers anywhere on the package.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 3. パンラズナ（`panrazna.png`）

アフサール・全面色の箱／三角に折ったキンマの葉とスパイス。見る所: ジャスミンの淡い緑の箱と、遠目でも色で見分けがつく。

**見本（この画像を保存して添付する）**

<img src="ref/panrazna.png" width="260" alt="パンラズナの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the carton: its shape, proportions, corners, camera angle, size and position in the frame
- the gold calligraphy emblem: same drawing, same place, same size
- the layout: soft swirl lines in the upper left, emblem at the top, the flavor picture in the middle, one thin gold line, a plain band at the bottom
- the look: full-color printed carton with a soft glow in the center, realistic painted flavor picture resting on a faint reflective floor, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the carton color to deep betel-leaf green, with a lighter yellow-green glow in the center. The bottom band and the side are dark green.
2. Replace the jasmine with one glossy heart-shaped betel leaf folded into a neat triangle, resting on a flat heart-shaped betel leaf, with a few green cardamom pods, fennel seeds and two dark red rose petals beside it.

TEXT:
No letters and no numbers anywhere except the existing gold emblem.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 4. ドゥルセ（`dulce.png`）

フォースフェクタ・黒い丸缶／煮詰めたミルクジャムと木の匙。見る所: キャラメルの角切りではなく、とろりとしたジャムに見える。

**見本（この画像を保存して添付する）**

<img src="ref/dulce.png" width="260" alt="ドゥルセの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the round black tin with its lid and rim: its shape, proportions, camera angle, size and position in the frame
- the layout: artwork wrapping the lower half of the tin, a ring of matching artwork on the lid, the name in the center of the front
- the look: satin black metal, flat decorative illustration with fine outlines and soft shading, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Replace all the green mint and white cream artwork, on the front and on the lid, with thick glossy swirls of milk caramel spread in milky beige and light golden brown, and one wooden spoon lifting a ribbon of it. The spread is lighter and creamier than caramel candy.
2. Remove the small lettering on the lid.
3. No mint, no green, no caramel cubes.

TEXT:
The only text on the package is "DULCE", in the center of the front, in the same decorative serif lettering style as before, in pale cream. Spell it exactly like this. Remove the old name. No other letters or numbers.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 5. 激ミント（`geki_mint.png`）

アルファーヘブン・黒い箱／霜と氷のついたミントの葉。見る所: 今の「ミント」の箱と並べて、強いほうだと分かる。

**見本（この画像を保存して添付する）**

<img src="ref/geki_mint.png" width="260" alt="激ミントの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the black carton: its shape, proportions, corners, camera angle, size and position in the frame
- the white winged-halo emblem: same drawing, same place, same size
- the layout: emblem at the top, one brush-stroke band across the middle, the flavor picture at the bottom
- the look: matte black board, thin light edge lines, crisp realistic painted flavor picture, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the brush-stroke band to icy cyan with a frosty white lower edge, rougher and more forceful than before.
2. Replace the mint sprig with larger, darker mint leaves edged with white frost, bursting out between a few sharp clear ice shards. It must read as a much stronger mint than before, even at a small size.

TEXT:
No letters and no numbers anywhere on the package.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 6. ブルーヘイヴン（`blue_haven.png`）

フォースフェクタ・黒い丸缶／完熟ブルーベリーと静かな入り江。見る所: AHのブルーベリーの箱と形も色も違い、海の気配がある。

**見本（この画像を保存して添付する）**

<img src="ref/blue_haven.png" width="260" alt="ブルーヘイヴンの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the round black tin with its lid and rim: its shape, proportions, camera angle, size and position in the frame
- the layout: artwork wrapping the lower half of the tin, a ring of matching artwork on the lid, the name in the center of the front
- the look: satin black metal, flat decorative illustration with fine outlines and soft shading, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Replace the grey mountain and mist artwork, on the front and on the lid, with clusters of very ripe plump blueberries with a pale natural bloom and a few green leaves, in front of a calm deep-blue bay with soft indigo waves.
2. No mountains, no grey mist.

TEXT:
The only text on the package is "BLUE HAYVEN", on one line in the center of the front, in the same light serif capitals as before. Spell it exactly like this. Remove the old name. No other letters or numbers.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 7. フラワーミックス（`flower_mix.png`）

ドバジ・クリーム色の箱／いろいろな花の小さな花束。見る所: ホワイトムスクの白い花の箱と違い、何種類かの花だと分かる。

**見本（この画像を保存して添付する）**

<img src="ref/flower_mix.png" width="260" alt="フラワーミックスの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the cream carton with the black left panel and the black side label: its shape, proportions, corners, camera angle, size and position in the frame
- the white double-arch emblems on the front and on the side: same drawing, same place, same size
- the layout: a swoosh band rising from the lower left to the right edge, the flavor picture at the lower right in front of the band
- the look: smooth matte board, crisp realistic painted flavor picture, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the swoosh band to three soft layers: dusty rose, lilac and pale cream.
2. Replace the white flowers with one small bouquet of different flowers: one dusty-pink rose, a white gardenia, a few small white jasmine blossoms and two sprigs of lavender, with a few green leaves. Each flower is clearly a different kind.
3. Remove the thin white smoke wisp above the flowers.

TEXT:
No letters and no numbers anywhere on the package.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 8. ザクロ（`pomegranate.png`）

アフサール・全面色の箱／割れたザクロと赤い粒。見る所: ラズベリー・ライチの赤い箱と、色の深さと実の形で見分けがつく。

**見本（この画像を保存して添付する）**

<img src="ref/pomegranate.png" width="260" alt="ザクロの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the carton: its shape, proportions, corners, camera angle, size and position in the frame
- the gold calligraphy emblem: same drawing, same place, same size
- the layout: soft swirl lines in the upper left, emblem at the top, the flavor picture in the middle, one thin gold line, a plain band at the bottom
- the look: full-color printed carton with a soft glow in the center, realistic painted flavor picture resting on a faint reflective floor, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the carton color to dark garnet red, with a warm ruby glow in the center. The bottom band and the side are deep wine red. Clearly darker and less pink than the attached package.
2. Replace the raspberries with one whole pomegranate with its crown, one half broken open to show packed glossy ruby seeds, a few loose seeds in front and two narrow green leaves.

TEXT:
No letters and no numbers anywhere except the existing gold emblem.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

### 9. ドバイチョコ（`dubai_chocolate.png`）

アフサール・全面色の箱／割ったチョコから出るピスタチオと焼き生地。見る所: チョコレートの箱と違い、緑の断面が一覧の大きさでも見える。

**見本（この画像を保存して添付する）**

<img src="ref/dubai_chocolate.png" width="260" alt="ドバイチョコの見本の箱">

**依頼文**

```text
Edit the attached image. It shows a fictional flavor package from a video game. Make another flavor of the same product line.

KEEP EXACTLY AS IN THE ATTACHED IMAGE:
- the carton: its shape, proportions, corners, camera angle, size and position in the frame
- the gold calligraphy emblem: same drawing, same place, same size
- the layout: soft swirl lines in the upper left, emblem at the top, the flavor picture in the middle, one thin gold line, a plain band at the bottom
- the look: full-color printed carton with a soft glow in the center, realistic painted flavor picture resting on a faint reflective floor, same lighting
- the flat solid magenta (#FF00FF) background, the square frame and the empty margins around the package

CHANGE ONLY THIS:
1. Change the carton color to dark chocolate brown, with a soft pistachio-green glow in the center. The bottom band and the side are very dark chocolate brown.
2. Replace the pine tree with one thick milk-chocolate bar broken in half. The broken faces show a thick filling of bright green pistachio cream mixed with golden crispy shredded pastry strands. Two or three shelled pistachios lie in front. The chocolate surface is plain, with no printed pattern, no color splashes and no wrapper.

TEXT:
No letters and no numbers anywhere except the existing gold emblem.

Do not change any other elements of the image. Do not zoom, crop, rotate or move the package.
One package only, with clean complete edges. No drop shadow, no glow, no outline around it, and no magenta tint on it.
No other objects, people, hands, smoke, real brand names or watermark.
Output one square 1:1 image.
```

