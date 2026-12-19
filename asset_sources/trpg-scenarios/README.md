# TRPG シナリオの背景と選択肢の絵（Codexへの指示書）

`python3 tools/trpg_art_prompts.py` が各シナリオのJSONから自動で書き出す。調査地点の位置（x%, y%）を背景の指示に焼き込むので、画面の光る輪が絵の物の上に来る。

## 受け取ったあと

1. 背景: 原画 `assets/backgrounds/trpg_<id>_room.png`（1280×720）→ 配信 `remake/img/backgrounds/trpg_<id>_room.webp`（品質90）。JSONの `presentation.image` に `"../../img/backgrounds/trpg_<id>_room.webp"`。
2. 選択肢: 原画 `assets/ui/trpg/choices-<id>.png`（透過・3列×5行・**1マスは正方形＝全体ぴったり3:5**。ゲームは1マスを正方形で切り出すので、2:3などで作ると絵が伸びる。3:5で作れない生成ツールでは、1〜3行目を正方形1枚・4〜5行目を3:2の1枚で作り、同じ幅にそろえて縦に重ねる）→ 配信 `remake/img/ui/trpg/choices-<id>.webp`（lossless）。JSONの `presentation.choiceArt` に `{"src": "../../img/ui/trpg/choices-<id>.webp", "rowCount": 5, "rows": {...}}`（下の行番号のとおり）。
3. 新規画像は Git LFS（`git lfs ls-files` で確認）。`node tools/validate_trpg_scenario.mjs` で画像の存在を検査し、`remake/trpg-preview.html?scenario=<id>` で輪と物の位置を目視する。
4. 生成日・SHA-256・目視QAを `asset_sources/trpg-scenarios/generation.json` に残す。
5. 人物: 役ごとの似顔絵・見た目の絵は使わない（#3050）。卓の顔は、その役を演じる本人の立ち絵。本人の顔＋役のコスプレ差分は別途試作中で、採用が決まるまで組み込み先は作らない。

## R1 閉店後の港町（`regular-harbor`）

- 背景: 済 / 選択肢の絵: 旧3列×3行あり（思わぬ展開の手だけ文字のカード）。3列×5行で作り直すと全部が絵になる
- 行番号: `aroma`=0, `seat`=1, `approach`=2, `tactic`=3, `hypotheses`=4

```
--- choices atlas: choices-regular-harbor.png ---
Create a production videogame sprite atlas on a TRANSPARENT background, EXACTLY 3 equal columns by 5 equal rows (15 equal SQUARE cells, so the whole canvas is a 3:5 portrait, e.g. 1536x2560), no grid lines, no frame, no paper panels, no lettering or numbers. Each cell has ONE centered independent detailed hand-painted storybook object vignette with a 15% clear margin inside its own cell, never crossing a cell boundary. Cohesive premium illustrated adventure style matching the scenario's background palette: tactile brushwork, crisp silhouettes, a little magical realism. Not flat UI icons, not photorealistic, no people's faces, no text. NO hookah/shisha/waterpipe hardware (no bowls, stems, hoses, charcoal): when an item mentions a shisha ('一台'), show its scent instead, such as a wisp of fragrant smoke, fruit, flowers or a teacup. Paint each item as an evocative object or tiny diorama (no people's faces). Row 1 (一台の香り), left to right: (1) 穏やかな紅茶 — 温かい飲み物を思わせる、落ち着いた香り。; (2) やわらかい果実 — 甘さが少し残る、店のいつもの香り。; (3) 香ばしいスパイス — 印象に残る、少し華やかな香り。 Row 2 (過ごす席), left to right: (4) 雨を眺める窓辺 — 店の会話から少し離れた、静かな席。; (5) 人と話せるカウンター — 店番や、隣の客の顔が見える席。; (6) 古いメニューのそば — 昔の写真や店の記録を眺められる席。 Row 3 (添える言葉), left to right: (7) 声を添えて、少し離れる — 『どうぞ、ごゆっくり』。必要なら呼んでもらう。; (8) いつもの香りの話をする — 旅人の好きなものや、思い出をゆっくり聞く。; (9) 今日のことを聞いてみる — 『長い道のりでした？』。話すきっかけを作る。 Row 4 (来客への対応), left to right: (10) 漁師たちを奥の席へ — 賑やかさを奥にまとめ、手前を静かに保つ。; (11) 旅人と漁師を引き合わせる — オルに漁師たちを紹介して、話すきっかけを作る。; (12) 灯りを落として、静かに — 灯りを落として、親方たちに声を抑えてもらう。 Row 5 (guesses), left to right: (13) 静かに休みたいのかも — 人の声から少し離れ、雨を眺められる時間。; (14) 懐かしい時間が欲しいのかも — 旅先で、いつもの香りや暮らしを思い出す時間。; (15) 誰かと話したいのかも — 一人で過ごした道のりのあと、会話がある時間。
```

## R2 眠りの城の常連煙屋（`regular-mail`）

- 背景: 未生成（いまは backdrop の色で代用） / 選択肢の絵: 未生成（いまは文字のカードで代用）
- 行番号: `aroma`=0, `place`=1, `call`=2, `tactic`=3, `hypotheses`=4

```
--- background: trpg_regular-mail_room.png ---
Finely finished premium visual-novel game background, single landscape 16:9 image (1280x720), wide cinematic composition, carefully painted anime environment concept art with tactile brush detail, restrained colors, high-quality polished indie game art. NO people, NO silhouettes of people, NO hookah/shisha/waterpipe, NO smoking apparatus, NO text, NO logos, NO watermarks, NO UI. Interior or scene must stay well lit and readable. Not a photograph, not a 3D render, not flat vector art. Scene: 茨に囲まれた夕暮れの城。茨の門、宴の広間、塔の糸車、薔薇の庭、城の厨房、姫の寝室。 Setting: 茨の城 / 夕暮れの城下. Mood: 夕暮れの城。茨のすき間から、薔薇の香り。. Fictional place from a tabletop story (おとぎ話ファンタジー). Concrete click-investigation objects, each a distinct readable prop at its position: 茨の門 clearly visible around x14% y72%; 宴の広間 clearly visible around x40% y56%; 塔の糸車 clearly visible around x24% y18%; 薔薇の庭 clearly visible around x82% y74%; 城の厨房 clearly visible around x62% y44%; 姫の寝室 clearly visible around x72% y20%. Keep the upper-center area slightly calm for a title. Believable scale and clean perspective.
```

```
--- choices atlas: choices-regular-mail.png ---
Create a production videogame sprite atlas on a TRANSPARENT background, EXACTLY 3 equal columns by 5 equal rows (15 equal SQUARE cells, so the whole canvas is a 3:5 portrait, e.g. 1536x2560), no grid lines, no frame, no paper panels, no lettering or numbers. Each cell has ONE centered independent detailed hand-painted storybook object vignette with a 15% clear margin inside its own cell, never crossing a cell boundary. Cohesive premium illustrated adventure style matching the scenario's background palette: tactile brushwork, crisp silhouettes, a little magical realism. Not flat UI icons, not photorealistic, no people's faces, no text. NO hookah/shisha/waterpipe hardware (no bowls, stems, hoses, charcoal): when an item mentions a shisha ('一台'), show its scent instead, such as a wisp of fragrant smoke, fruit, flowers or a teacup. Paint each item as an evocative object or tiny diorama (no people's faces). Row 1 (目覚めの香り), left to right: (1) 薔薇 — 庭いちばんの赤い薔薇。甘く、少しだけ切ない香り。; (2) ラベンダー — 野に咲く紫の花。落ち着いた、静かな香り。; (3) はちみつ菓子 — 宴の夜に焼いた菓子の、甘くあたたかい香り。 Row 2 (水煙管を置く場所), left to right: (4) 枕もと — 姫のすぐそばで、香りを近くに届ける。; (5) 庭の見える窓辺 — 窓を開けて、庭の風と一緒に香りを流す。; (6) 宴の広間 — 眠る城の人たちのいる広間から、城じゅうへ流す。 Row 3 (声のかけ方), left to right: (7) 名前を呼ぶ — 『姫様』ではなく、名前で呼びかける。; (8) 『おはよう』と言う — いつもの朝のように、挨拶をする。; (9) そばで静かに待つ — 声はかけない。香りの中で、目覚めを待つ。 Row 4 (茨を抜ける手), left to right: (10) 煙を通す — 水煙管の煙を、茨のすき間に流す。; (11) 庭師に頼む — 茨の扱いを知る、庭師のおじいさんを呼ぶ。; (12) 茨にお願いする — 通してほしいと、茨に向かって声をかける。 Row 5 (guesses), left to right: (13) 時を止めておきたい — 城のだれも、いなくならないように。姫は城ごと眠らせた。; (14) 夢の庭にいたい — 夢の薔薇の庭が、起きると消えてしまう。; (15) 名前で呼ばれたい — 『姫様』ではなく、名前で呼んでくれる人を待っている。
```

## 01 世界一普通の一台（`ordinary-cup`）

- 背景: 済 / 選択肢の絵: 旧3列×3行あり（思わぬ展開の手だけ文字のカード）。3列×5行で作り直すと全部が絵になる
- 行番号: `aroma`=0, `seat`=1, `approach`=2, `tactic`=3, `hypotheses`=4

```
--- choices atlas: choices-ordinary-cup.png ---
Create a production videogame sprite atlas on a TRANSPARENT background, EXACTLY 3 equal columns by 5 equal rows (15 equal SQUARE cells, so the whole canvas is a 3:5 portrait, e.g. 1536x2560), no grid lines, no frame, no paper panels, no lettering or numbers. Each cell has ONE centered independent detailed hand-painted storybook object vignette with a 15% clear margin inside its own cell, never crossing a cell boundary. Cohesive premium illustrated adventure style matching the scenario's background palette: tactile brushwork, crisp silhouettes, a little magical realism. Not flat UI icons, not photorealistic, no people's faces, no text. NO hookah/shisha/waterpipe hardware (no bowls, stems, hoses, charcoal): when an item mentions a shisha ('一台'), show its scent instead, such as a wisp of fragrant smoke, fruit, flowers or a teacup. Paint each item as an evocative object or tiny diorama (no people's faces). Row 1 (一台の香り), left to right: (1) 穏やかな紅茶 — 温かい飲み物を思わせる、落ち着いた香り。; (2) やわらかい果実 — 甘さが少し残る、店のいつもの香り。; (3) 香ばしいスパイス — 印象に残る、少し華やかな香り。 Row 2 (過ごす席), left to right: (4) 雨を眺める窓辺 — 店の会話から少し離れた、静かな席。; (5) 人と話せるカウンター — 店番や、隣の客の顔が見える席。; (6) 古いメニューのそば — 昔の写真や店の記録を眺められる席。 Row 3 (添える言葉), left to right: (7) 声を添えて、少し離れる — 『どうぞ、ごゆっくり』。必要なら呼んでもらう。; (8) いつもの香りの話をする — 旅人の好きなものや、思い出をゆっくり聞く。; (9) 今日のことを聞いてみる — 『長い道のりでした？』。話すきっかけを作る。 Row 4 (来客への対応), left to right: (10) 漁師たちを奥の席へ — 賑やかさを奥にまとめ、手前を静かに保つ。; (11) 旅人と漁師を引き合わせる — せっかくの縁。同じ卓で話してもらう。; (12) 灯りを落として、静かに — 店の灯りを一段落とし、夜の店にする。 Row 5 (guesses), left to right: (13) 静かに休みたいのかも — 人の声から少し離れ、雨を眺められる時間。; (14) 懐かしい時間が欲しいのかも — 旅先で、いつもの香りや暮らしを思い出す時間。; (15) 誰かと話したいのかも — 一人で過ごした道のりのあと、会話がある時間。
```

## 02 サメは閉店を待たない（`shark-last-order`）

- 背景: 済 / 選択肢の絵: 旧3列×3行あり（思わぬ展開の手だけ文字のカード）。3列×5行で作り直すと全部が絵になる
- 行番号: `tool`=0, `route`=1, `finale`=2, `tactic`=3, `hypotheses`=4

```
--- choices atlas: choices-shark-last-order.png ---
Create a production videogame sprite atlas on a TRANSPARENT background, EXACTLY 3 equal columns by 5 equal rows (15 equal SQUARE cells, so the whole canvas is a 3:5 portrait, e.g. 1536x2560), no grid lines, no frame, no paper panels, no lettering or numbers. Each cell has ONE centered independent detailed hand-painted storybook object vignette with a 15% clear margin inside its own cell, never crossing a cell boundary. Cohesive premium illustrated adventure style matching the scenario's background palette: tactile brushwork, crisp silhouettes, a little magical realism. Not flat UI icons, not photorealistic, no people's faces, no text. NO hookah/shisha/waterpipe hardware (no bowls, stems, hoses, charcoal): when an item mentions a shisha ('一台'), show its scent instead, such as a wisp of fragrant smoke, fruit, flowers or a teacup. Paint each item as an evocative object or tiny diorama (no people's faces). Row 1 (仕掛けに使う道具), left to right: (1) 柑橘の香り箱 — 店のフレーバーを箱ごと、おとりに使う。; (2) 密閉と防振のセット — 香りを閉じ、滑り止めで床の振動を減らす。; (3) 点滅する救難灯 — 光を遠くへ運ぶ、小さな浮き仕掛け。 Row 2 (脱出する経路), left to right: (4) 救助艇の来る桟橋 — 表の桟橋を通って救助艇に乗り込む。三つの中でいちばん近い。; (5) 屋根からのロープ — 屋根まで上がり、救助艇へロープを渡す。; (6) 裏の保守水路 — 光を遮る壁沿い。回り道でも見つかりにくい。 Row 3 (最後の作戦), left to right: (7) 香りを遠くへ流す — 取っておいた柑橘を流し、背びれを沖へ誘う。; (8) 全員、静かに移動する — 音を立てずに移動する。合図は手で伝える。; (9) 海上に光の見せ場を作る — 電池式の救難灯を沖に流し、背びれが追う間に艇へ渡る。 Row 4 (停電への手), left to right: (10) みんなで水をかき出す — 床の水を減らし、足場を守る。; (11) 椅子とテーブルで足場を作る — 高いところを渡れるようにする。; (12) 非常用の無線を直す — 救助艇と、もう一度連絡を取る。 Row 5 (guesses), left to right: (13) 柑橘の甘い香りを追っている — 保管箱の中身を、こちらの逃げ道から離せそう。; (14) 低い振動を追っている — 音を止め、床を揺らさずに移動するべきかも。; (15) 点滅する光を追っている — 光を別の場所に置けば、こちらを見失いそう。
```

## 03 荊姫は、まだ起きたくない（`thorn-princess`）

- 背景: 未生成（いまは backdrop の色で代用） / 選択肢の絵: 未生成（いまは文字のカードで代用）
- 行番号: `aroma`=0, `place`=1, `call`=2, `tactic`=3, `hypotheses`=4

```
--- background: trpg_thorn-princess_room.png ---
Finely finished premium visual-novel game background, single landscape 16:9 image (1280x720), wide cinematic composition, carefully painted anime environment concept art with tactile brush detail, restrained colors, high-quality polished indie game art. NO people, NO silhouettes of people, NO hookah/shisha/waterpipe, NO smoking apparatus, NO text, NO logos, NO watermarks, NO UI. Interior or scene must stay well lit and readable. Not a photograph, not a 3D render, not flat vector art. Scene: 茨に囲まれた夕暮れの城。茨の門、宴の広間、塔の糸車、薔薇の庭、城の厨房、姫の寝室。 Setting: 茨の城 / 夕暮れの城下. Mood: 夕暮れの城。茨のすき間から、薔薇の香り。. Fictional place from a tabletop story (おとぎ話ファンタジー). Concrete click-investigation objects, each a distinct readable prop at its position: 茨の門 clearly visible around x14% y72%; 宴の広間 clearly visible around x40% y56%; 塔の糸車 clearly visible around x24% y18%; 薔薇の庭 clearly visible around x82% y74%; 城の厨房 clearly visible around x62% y44%; 姫の寝室 clearly visible around x72% y20%. Keep the upper-center area slightly calm for a title. Believable scale and clean perspective.
```

```
--- choices atlas: choices-thorn-princess.png ---
Create a production videogame sprite atlas on a TRANSPARENT background, EXACTLY 3 equal columns by 5 equal rows (15 equal SQUARE cells, so the whole canvas is a 3:5 portrait, e.g. 1536x2560), no grid lines, no frame, no paper panels, no lettering or numbers. Each cell has ONE centered independent detailed hand-painted storybook object vignette with a 15% clear margin inside its own cell, never crossing a cell boundary. Cohesive premium illustrated adventure style matching the scenario's background palette: tactile brushwork, crisp silhouettes, a little magical realism. Not flat UI icons, not photorealistic, no people's faces, no text. NO hookah/shisha/waterpipe hardware (no bowls, stems, hoses, charcoal): when an item mentions a shisha ('一台'), show its scent instead, such as a wisp of fragrant smoke, fruit, flowers or a teacup. Paint each item as an evocative object or tiny diorama (no people's faces). Row 1 (目覚めの香り), left to right: (1) 薔薇 — 庭いちばんの赤い薔薇。甘く、少しだけ切ない香り。; (2) ラベンダー — 野に咲く紫の花。落ち着いた、静かな香り。; (3) はちみつ菓子 — 宴の夜に焼いた菓子の、甘くあたたかい香り。 Row 2 (水煙管を置く場所), left to right: (4) 枕もと — 姫のすぐそばで、香りを近くに届ける。; (5) 庭の見える窓辺 — 窓を開けて、庭の風と一緒に香りを流す。; (6) 宴の広間 — 眠る城の人たちのいる広間から、城じゅうへ流す。 Row 3 (声のかけ方), left to right: (7) 名前を呼ぶ — 『姫様』ではなく、名前で呼びかける。; (8) 『おはよう』と言う — いつもの朝のように、挨拶をする。; (9) そばで静かに待つ — 声はかけない。香りの中で、目覚めを待つ。 Row 4 (茨を抜ける手), left to right: (10) 煙を通す — 水煙管の煙を、茨のすき間に流す。; (11) 庭師に頼む — 茨の扱いを知る、庭師のおばあさんを呼ぶ。; (12) 茨にお願いする — 通してほしいと、茨に向かって声をかける。 Row 5 (guesses), left to right: (13) 時を止めておきたい — 城のだれも、いなくならないように。姫は城ごと眠らせた。; (14) 夢の庭にいたい — 夢の薔薇の庭が、起きると消えてしまう。; (15) 名前で呼ばれたい — 『姫様』ではなく、名前で呼んでくれる人を待っている。
```

## 04 怪盗と原点の林檎（`apple-thief`）

- 背景: 済 / 選択肢の絵: 3列×5行で済
- 行番号: `trap`=0, `post`=1, `confront`=2, `tactic`=3, `hypotheses`=4

## 11 月光花の古城と、終わらないアンコール（`moonflower-encore`）

- 背景: 済 / 選択肢の絵: 3列×5行で済
- 行番号: `stage`=0, `scent`=1, `finale`=2, `tactic`=3, `hypotheses`=4

## 12 盛れない勇者と、プリ帳の魔王（`purikura-hero`）

- 背景: 済 / 選択肢の絵: 3列×5行で済
- 行番号: `deco`=0, `light`=1, `pose`=2, `tactic`=3, `hypotheses`=4

## 06 朝霧の王国と、最後の一台（`mist-kingdom`）

- 背景: 済 / 選択肢の絵: 3列×5行で済
- 行番号: `flavor`=0, `place`=1, `words`=2, `tactic`=3, `hypotheses`=4

