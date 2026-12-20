# クラウドの絵から薔薇をなくす（2026-12-19・CLD10）

オーナー「そもそもクラウドからは薔薇要素はなくしたい　被るので」「漫画は置いといて登場カットインとかの薔薇も作り直したい」「店内も変えたい　クラウドの　クラウド関連でバラがあるのは変更イシューへ」（2026-12-19）。
漫画も含めた全部の一覧と進み具合は #5730。オーナーが店内（6）を名指ししたので、組み込みは店内から始める。
薔薇はつむぎの花に一本化した（TSG40）ので、クラウドからは外す。紋章はすでに爆煙の堕天使に描き直した（CLD08・`remake/img/ui/character_intros/crests/kuraudo.svg`）。

**薔薇の代わり**は紋章と同じ、堕天使の黒い羽・垂れた黒い翼・爆煙・銀の十字と鎖・カシスの実。色は今の黒・深い赤・銀のまま。

- **タトゥー**: 首・手・手首の薔薇の柄を、**煙のタトゥー**（渦を巻いて立ちのぼる煙に、小さな羽を1〜2枚）にする。人物設定ではもともと「煙のタトゥー」（`data/characters.json` の `kuraudo.background_secret`）で、絵だけが薔薇になっていた。
- **コートの刺繍**: 赤い花の刺繍を、赤と銀の唐草と羽の刺繍にする。花びら・花は描かない。赤い裏地はそのまま。
- **入れない物**: ロード画面の2コマ漫画（`kuraudo-shadow-rose`・`rei-castle-cake`）は、オーナーの指示で今回は触らない。

## 作る物（上から順に）

縦画面で目に入る順に並べた。ゲームで出るのは縦画面なので、1〜4 を先にする。

| 順 | 作る物 | 今の絵（編集の元にする） | 置き場所 | 大きさ |
|---|---|---|---|---|
| 1 | 登場カットインの人物（グラフィック） | `asset_sources/character-intros/graphic-20261031/replacements/2026-11-18-cloud-chin/rei-source.png` | 取り込み後 `remake/img/ui/character_intros/graphic/rei.webp` | 原画 1049×1500 |
| 2 | 登場カットインの背景（グラフィック） | `remake/img/ui/character_intros/graphic/bg_rei.webp` | `tools/intro_graphic_import.py` で取り込み → 同じ場所 | 1672×941 |
| 3 | 会話の立ち絵（既定の手描き版）7枚 | `remake/img/sprites/character_variants/new/handdrawn/rei/chr_rei_<表情>.webp` | 同じ場所に上書き | 896×1200 |
| 4 | 会話の立ち絵（設定の「前の絵」）7枚 | `assets/sprites/character_variants/new/rei/chr_rei_<表情>.png` | 同じ場所に上書き → `remake/img/sprites/character_variants/new/rei/` | 896×1200 |
| 5 | 一枚絵（CG）4枚 | `remake/img/cgs/portrait/cg_bond_kuraudo.webp`・`cg_ch3_kuraudo_live.webp`・`cg_ch2_rei_earphone.webp`、横の `assets/cgs/cg_ch2_rei_earphone.png` | 同じ場所に上書き | 1024×1536、横は 1672×941 |
| 6 | 店の背景 | `asset_sources/ch2-interiors/rei/source.png` | `assets/backgrounds/bg_ch2_rei_entry.webp` | 配布は 1280×720 |
| 7 | TRPGの役衣装「ノクターン」2枚 | `asset_sources/trpg-costumes/backing/purikura-hero/rei_nocturne.webp`・`regularb_nocturne.webp` | 同じ場所 → `tools/trpg_costume_cutout.py` | 896×1200 |
| 8 | TRPG「月光花のアンコール」の選択肢の絵2マス | `assets/ui/trpg/choices-moonflower-encore.png` の2マス | 同じ画像の2マスを差し替え | 1マス 340×340 |
| 9 | 旧絵柄の登場カットイン背景（横） | `assets/ui/character_intros/rei.png` | 同じ場所に上書き → `remake/img/ui/character_intros/rei.webp` | 1672×941 |

立ち絵の表情は `normal`・`sad`・`serious`・`smile`・`surprise`・`swim_normal`・`swim_smile` の7枚。1回の生成で1枚ずつ頼む。
従来版の立ち絵（`assets/sprites/characters/rei/`）と七海版（`character_variants/nanami/rei/`）は縦画面に出ないので、今回は頼まない。

**作り直した絵から作る物**（依頼文は要らない）:

- 顔アイコン・心得の盤の顔: `python3 tools/make_face_icons.py --style new kuraudo`。立ち絵の位置が同じでも、先に `python3 tools/portrait_metrics.py grid kuraudo --style new` で顔の位置の記録を確かめる（記録が古いと作らずに止まる。直し方はその表示のとおり）
- 店番の来客の顔 `remake/img/ui/tonari-floor/visitors/kuraudo.webp`: 首のタトゥーが写るので、新しい立ち絵から同じ寸法で作り直す
- 公式サイトの人物画像 `promo/img/chara/rei-*.webp`: `promo/tools/build_images.py`（元の絵の対応は `promo/img/sources.json`）

## 依頼文

どの依頼も「今の絵を添付して、薔薇の所だけを描き換える」修正依頼。顔・髪・ポーズ・構図・色・画風は今の採用絵のまま残す。

### 1 と 3〜5・7 の共通（人物）

今の絵を1枚添付し、下の `<この絵だけの指定>` を置き換えて送る。

```text
EDIT the attached image. It is an approved, finished game illustration of the same character, so keep it exactly as it is: same face and expression, same hair (black with irregular deep crimson streaks), same pose, proportions and hands, same framing, canvas size and position on the canvas, same line style, shading, colors and finish, same accessories (silver ear piercings, cross earring, chains, buttons). Do not restyle, do not redraw the face, do not add makeup, tattoos, jewelry or decorations.

Change ONLY these rose elements. This character must have NO roses anywhere: no rose flowers, buds, petals or rose leaves, and no other flowers instead.
- TATTOOS on his neck, hands, wrists and any visible skin: replace the rose / floral tattoo designs with SMOKE TATTOOS in the same ink color and covering the same areas: flowing, curling smoke plumes and wisps rising and swirling, with one or two small feathers among them. No flowers, no petals, no leaves, no letters or writing.
- EMBROIDERY on the black coat (lapels, front edges, cuffs, hem): replace the red floral embroidery with crimson and silver baroque scroll embroidery and small FEATHER motifs, the same density and placement as now. No flowers or petals. Keep the red lining.

<この絵だけの指定>

No text, no logo, no watermark.
```

`<この絵だけの指定>` に入れる文:

```text
--- 1/9: 登場カットインの人物（rei-source.png） ---
Keep the flat contemporary anime graphic-poster style of the attached image (pure white skin, sharp black geometric shadows, black / white / crimson palette, no gradients) and its fully TRANSPARENT background. The tattoos are drawn as flat crimson and black graphic shapes, so the smoke tattoos must also be flat crimson and black shapes. Keep the eyes hidden under the hair exactly as now.

--- 3/9 と 4/9: 会話の立ち絵（chr_rei_<表情>） ---
Keep the fully TRANSPARENT background and the exact 896x1200 canvas with the figure in the same place, so the edited sprite lines up with the other expressions. Keep this expression exactly as in the attached image.
(swim_normal と swim_smile だけ、次の1文を足す) The black swim shorts have one rose print on the leg: replace it with one small black feather and a thin crimson curl of smoke, the same size and place.

--- 5/9: 一枚絵（cg_*） ---
Keep the whole scene, background, lighting, other people and objects exactly as they are. Only the tattoos and coat embroidery of the black-and-crimson-haired man change.

--- 7/9: TRPGの役衣装 ノクターン（rei_nocturne・regularb_nocturne） ---
Keep the flat cream backing color (RGB 239,229,207) and the exact 896x1200 canvas. He wears a red ROSE boutonniere on the left chest: replace it with a boutonniere of two or three glossy BLACK FEATHERS pinned with a small round deep-crimson jewel, the same size and place. Keep the lyre and the costume embroidery exactly as they are except for flowers. (regularb_nocturne is a different person wearing the same costume: keep that person's face and hair; this image has no tattoos to change.)
```

### 2 と 9 の共通（登場カットインの背景）

今の背景を1枚添付して送る。2 は `graphic/bg_rei.webp`、9 は `assets/ui/character_intros/rei.png`（LFS。`git lfs pull --include=assets/ui/character_intros/rei.png`）。

```text
--- 2/9: graphic/bg_rei（取り込み前の原画）・9/9: assets/ui/character_intros/rei.png ---
EDIT the attached background. It is an approved character-introduction background for a Japanese game, so keep it exactly as it is: the same landscape 16:9 composition and layout, the same black, crimson and cream palette, the same rendering style (bold flat screen-print shapes, halftone dots, crisp edges), the checkerboard, the curtain folds, the paint drips, the electric guitar, the silver chains, the stacked CD cases and the dice, and the dark calm lower-right area where a white quote is overlaid later. The upper-right stays the main motif showcase.

Replace ONLY the roses. Every rose flower, bud, petal and rose leaf, and the grey rose damask pattern, becomes this character's new motif, a FALLEN ANGEL and EXPLOSIVE SHISHA SMOKE: large and small BLACK FEATHERS and part of a drooping black wing, billowing curling SMOKE plumes drawn as bold flat graphic shapes, and a few small clusters of dark cassis (blackcurrant) berries with crimson highlights. The grey damask pattern becomes a damask of feathers and curling smoke scrolls in the same grey. No roses or any other flowers anywhere.

Background only: no people, no faces, no text, no letters, no numbers, no logo, no watermark, no sparkles or four-point stars.
```

### 6 店の背景

`asset_sources/ch2-interiors/rei/source.png` を添付して送る（元の指示は同じフォルダの `prompt.txt`）。

```text
--- 6/9: assets/backgrounds/bg_ch2_rei_entry.webp ---
EDIT the attached Japanese visual-novel interior background of a black and wine-red shisha lounge where visual-kei music fans gather. Keep it exactly as it is: the same 16:9 viewpoint and perspective, the red velvet booth and stools, the small rear stage with closed burgundy curtains and speakers, the CD jewel-case display, the two electric guitars, the fan-merch shadowbox, the wall lights, the empty central floor and the calm lower quarter, the same detailed 2D anime background rendering and lighting. Empty preparation-time room: no people, no hookahs or shisha hardware, no smoke in the air, no readable text, logos or watermarks.

Replace ONLY the roses:
- The large framed painting on the left wall shows a red rose: make it a dark painting of a single drooping BLACK WING with curling crimson smoke on a deep wine-red ground. No figure, no face, no text.
- The rose-shaped black metal wall grilles and lattice screens: make them black wrought-iron lattice screens with FEATHER and curling SMOKE-SCROLL motifs, the same size and place, still with the red backing behind.
- Any abstract roses on the CD jacket art: make them abstract wings, smoke and silver cross graphics.
No roses or any other flowers anywhere.
```

### 8 TRPG「月光花のアンコール」の選択肢の絵2マス

`assets/ui/trpg/choices-moonflower-encore.png` の1行目の左（花びら）と2行目の中（薔薇と紅茶）を描き直す。参考に今の選択肢の絵の全体を添付し、1マスずつ正方形で作る。

```text
--- 8/9 (a): 選択肢「黒い羽」（1行目・左） ---
Create ONE square game choice icon on a TRANSPARENT background, matching the attached sprite sheet's style exactly: hand-painted storybook object vignette, tactile brushwork, crisp silhouette, gothic old-castle concert hall palette (deep crimson velvet, warm candle gold, moonlit blue). The object: from a crimson stage curtain, glossy BLACK FEATHERS drift down onto a dark stage floor, a few already lying on the boards, with faint moonlight and soft gold dust. Centered with a 15% clear margin on every side. No roses, no petals, no flowers. No people, no faces, no text, no frame, no hookah hardware.

--- 8/9 (b): 選択肢「カシスと紅茶」（2行目・中） ---
Create ONE square game choice icon on a TRANSPARENT background, matching the attached sprite sheet's style exactly (same as above). The object: an elegant white porcelain teacup and saucer with gold rim, filled with dark ruby tea, a sprig of glossy black-purple CASSIS (blackcurrant) berries with two green leaves resting beside the saucer, and a soft curl of fragrant steam rising. Centered with a 15% clear margin on every side. No roses, no petals, no flowers. No people, no faces, no text, no frame, no hookah hardware.
```

## 受け取った後

1. **カットインの人物（1）**: 原画を `replacements/2026-11-18-cloud-chin/` に新しい名前で保存し、同じ README の手順（縦1500pxを1024pxへ縮小・左右に透明の余白を足して 1024×1024）で `graphic/rei.webp` を作る。頭の位置が動いたら `heads.json` の `rei` を測り直し、`python3 tools/intro_graphic_frames.py` を走らせる。
2. **カットインの背景（2）**: `python3 tools/intro_graphic_import.py rei <原画.png> --background`（先に `--dry-run`）。
3. **立ち絵（3・4）**: 896×1200 のまま上書きし、ほかの表情と並べて位置がずれていないかを見る（`portrait-fix` スキル）。4 は `python3 remake/tools/build_images.py` で WebP を作る。そのあと顔アイコンと店番の来客の顔（上の「作り直した絵から作る物」）。
4. **CG（5）・旧絵柄の背景（9）**: PNG を上書きして `python3 remake/tools/build_images.py`。縦長の CG は WebP を同じ寸法で上書き。
5. **店の背景（6）**: 原画を `asset_sources/ch2-interiors/rei/` に保存し、`asset_sources/ch2-interiors/README.md` と同じく 1280×720 の可逆 WebP にして上書き。`asset_sources/ch2-interiors/metadata.json` も直す。
6. **役衣装（7）**: `backing/` に置いて `python3 tools/trpg_costume_cutout.py purikura-hero/rei_nocturne.webp`（regularb も）。手順は `asset_sources/trpg-costumes/README.md`。
7. **選択肢の絵（8）**: 2マスを 340×340 に縮めて PNG の該当マスへ貼り、`remake/img/ui/trpg/choices-moonflower-encore.webp`（可逆）を作り直す。
8. 新しい画像は Git LFS（`git lfs ls-files` で確認）。`python3 remake/tools/build_manifest.py`。
9. 縦 390×844（`/remake/?look=vertical`）でクラウドの登場カットイン・会話・店・TRPG を見て、薔薇が残っていないこと、顔と髪が今の絵のままなことを確かめる。`node remake/test/intro_cutin.mjs`・`node remake/test/browser/recent_intros.mjs`・`python3 tools/check_face_icons_fresh.py`。

## 絵と一緒に変える文

絵に描かれている物を説明している文は、今の絵と食い違わないよう、絵を差し替えるときに一緒に変える（文だけ先に変えた分は台帳 CLD09）。

| 絵 | 文の場所 | 今 | 変えた後（案） |
|---|---|---|---|
| 店の背景（6） | `data/dialogue/ch2_city.json` `ch2_city_arrival` | 薔薇のポスター | 黒い羽のポスター |
| 店の背景（6） | 同 `ch2_city_kuraudo` | 黒と赤のポスターに、薔薇の意匠と細い銀の文字で「イエス」。 | 黒と赤のポスターに、黒い羽の意匠と細い銀の文字で「イエス」。 |
| 店の背景（6） | 同 `ch2_city_kuraudo_inside` | 薔薇の格子の隣に、黒と赤のギター。 | 羽の意匠の格子の隣に、黒と赤のギター。 |
| 店の背景（6） | `brand/character_profiles.md` クラウドの店 | 黒とワインレッド、薔薇の格子 | 黒とワインレッド、羽と煙の意匠の鉄格子 |
| 店の背景（6） | `asset_sources/ch2-interiors/README.md` の表 | 薔薇の格子 | 羽と煙の意匠の鉄格子 |
| 水着（3・4） | `data/dialogue/ch4_beach.json` | 黒い水着に、薔薇の柄が一輪だけ入っている。 | 黒い水着に、黒い羽の柄が一枚だけ入っている。 |
| 役衣装（7） | `data/dialogue/trpg_purikura_hero.json` クラウドの役ノクターン（`roles` と `sheets` の3か所） | 特技「黒薔薇のフィナーレ」・「薔薇を一輪携えた、夜の歌い手。」・好き「薔薇の香り。夜に開く花の歌」 | 「黒羽のフィナーレ」・「黒い羽を一枚携えた、夜の歌い手。」・「カシスの香り。夜に開く花の歌」 |
| 役衣装（7） | 同 自己紹介の台詞 | 薔薇を一輪、持ってる。歌は……夜にしか歌わない | 黒い羽を一枚、持ってる。歌は……夜にしか歌わない |
| 役衣装（7） | 同 ゴーレムを切り抜ける手 `twist_petal`（ID はそのまま） | 薔薇の花びらで、目をくらます／外套を翻し、薔薇の花びらを門の前に舞わせる／薔薇の花びらで、門番の目をそらす | 黒い羽を舞わせて、目をくらます／外套を翻し、黒い羽を門の前に舞わせる／舞う黒い羽で、門番の目をそらす |
| 選択肢の絵（8） | `data/dialogue/trpg_moonflower_encore.json` 舞台の選択肢 `petals`（ID はそのまま） | 薔薇の花びら／終演の舞台から、客席へ花びらを降らせる。 | 黒い羽／終演の舞台から、客席へ黒い羽を降らせる。 |
| 選択肢の絵（8） | 同 手がかり「花びらの跡」と、その台詞 | 舞台の床に、色あせた薔薇の花びら。 | 舞台の床に、色あせた黒い羽。（題も「羽の跡」） |
| 選択肢の絵（8） | 同 香りの選択肢 `rosetea`（ID はそのまま）と、選んだときの台詞 | 薔薇と紅茶／薔薇の華やかさに、紅茶の渋みを重ねた香り。 | カシスと紅茶／カシスの甘酸っぱさに、紅茶の渋みを重ねた香り。 |
| 選択肢の絵（8） | 同 約束の手がかり（カップ・婦人の髪飾り・鍵）と、その台詞・答え | 薔薇模様のカップ／薔薇の髪飾りの婦人／薔薇の飾りの鍵 | カシスの実の模様のカップ／黒いリボンの髪飾りの婦人／月光花の飾りの鍵 |
| 選択肢の絵（8） | 同 最前列の婦人の名前「ロゼ」（10か所ほど） | ロゼ | 薔薇から来た名前なので変えるかを決める（変えるなら、香り「カシスと紅茶」と結びつく名前に） |

「月光花のアンコール」は推理の筋（婦人の手がかり → 香り「薔薇と紅茶」）が薔薇でつながっているので、選択肢の絵と同じ PR で筋ごと通して直し、TRPG の検査（`remake/test/trpg_*.mjs`・`remake/test/browser/trpg_*.mjs`）のうち関係するものを通す。
