# #5951 3. 背景が本編と違う場所に見える：Grok 描き直し候補

- 対象 Issue: #5951「3. 背景が本編と違う場所に見える」（9枚）
- 候補はここにだけ置いています。`remake/img/` と `data/` は変えていません。マージ前に確認をお願いします。
- 生成: Grok GenerateImage のみ。人物・ポーズ・構図・小物は今の絵のまま、背景だけを正しい場所に描き直しました。
- サイズ: 本編と同じ（`cg_ageha_lover_lv3b` は 720×1280、ほかは 1024×1536）。

## 候補（8枚）

| スチル | 候補 | 直した背景 |
|---|---|---|
| cg_ch5_cocreation_notes | candidates/cg_ch5_cocreation_notes.webp | 紫の研究室 → 閉店後の tonari・夜（モザイクランプ、緑のソファ、2階の窓から夜景） |
| cg_bond_naru | candidates/cg_bond_naru.webp | 屋外のコンクリート壁 → KEMURIYA の店内。はじめの顔と帽子の印は今のまま |
| cg_ageha_lover_lv3b | candidates/cg_ageha_lover_lv3b.webp | ベージュのソファと茶色の棚 → 閉店後のあげはの店（ピンク） |
| cg_bond_kumicho | candidates/cg_bond_kumicho.webp | 暗い無地の壁 → 侠煙堂（木の壁、肖像画、黒革ソファ、大理石の床） |
| cg_bond_noor | candidates/cg_bond_noor.webp | ぼけた茶色の室内 → サリムの店・石畳の屋外席（昼） |
| cg_mashiro_lover_lap | candidates/cg_mashiro_lover_lap.webp | ソファとチェックのクッション → ムカイの屋根裏（梁、畳、布団） |
| cg_ch5_shisha_9000 | candidates/cg_ch5_shisha_9000.webp | 青紫のぼけた背景 → 決勝の部屋（クリーム色） |
| cg_ch3_volk_jam | candidates/cg_ch3_volk_jam.webp | ほかの客がいるぼけたカフェ → ヴォルクの店（時計・計器の並ぶ壁） |

## 作業していないもの

- cg_naru_after_hours: Draft PR #5987（`asset_sources/stills-grok-5946/`）に候補があるため、ここでは作業していません。

## 前後比較

- compare/s3_compare_1.jpg（前半4枚）
- compare/s3_compare_2.jpg（後半4枚）

## 気づいた点

- cg_ch5_cocreation_notes: 博士のペンの色が黒から赤に変わっています。
- cg_bond_naru・cg_mashiro_lover_lap・cg_ch3_volk_jam: 今の絵より少し引いた構図で、人物が少し小さくなっています。
- cg_ageha_lover_lv3b: 今の絵より少し引いた構図で、頭の上に背景が少し広く見えます。

## オーナー確認の結果と、あげはの描き直し候補（2026-12-24）

オーナーが比較画像（compare/s3_compare_1.jpg・s3_compare_2.jpg）を見て決めた結果です。

| # | スチル | オーナーの判断 |
|---|---|---|
| ① | cg_ch5_cocreation_notes | 没（採用しない）。本編は今の絵のまま |
| ② | cg_bond_naru | 没（採用しない）。本編は今の絵のまま |
| ③ | cg_ageha_lover_lv3b | 背景を描き直し。「なんか別の場所に背景が見える」「あまり店内の矛盾ない感じに」「4枚目と同じで背景がちょっと違う」 |
| ④ | cg_bond_kumicho | 採用 |
| ⑤ | cg_bond_noor | 採用 |
| ⑥ | cg_mashiro_lover_lap | 採用 |
| ⑦ | cg_ch5_shisha_9000 | 採用 |
| ⑧ | cg_ch3_volk_jam | 採用 |

### 注意：このPRはすでにマージ済み

このPR #6031 は 2026-12-24 02:07（日本時間）にマージされ（マージコミット b062e9ca7）、③〜⑧の6枚が本編に入っています。
そのため、③ cg_ageha_lover_lv3b の前回候補が今の本編 remake/img/cgs/portrait/cg_ageha_lover_lv3b.webp になっています。
ここでは remake/img/ を変えていません。描き直し候補を選んでもらってから、別のPRで差し替えます。

### ③ cg_ageha_lover_lv3b の新しい候補

- 参照背景: bg_ch2_ageha_closed_night（閉店後のあげはの店。台本 lover_ageha_lv3_b の背景指定）
- 生成: Grok GenerateImage。元の絵（originals/）と参照背景を参考にして、背景だけを描き直しました。720×1280。

| 候補 | ファイル | 背景 |
|---|---|---|
| A | redraw_ageha/cg_ageha_lover_lv3b_redraw_A.webp | 左に大きなオーロラ色のハートの壁飾りと星、ハートの飾りが下がる深紅のカーテンの入口、右上にミラーボール、後ろにピンクのヒョウ柄ソファと白いクマ、右に小さな丸テーブル |
| B | redraw_ageha/cg_ageha_lover_lv3b_redraw_B.webp | 左奥にピンクのベルベットの曲線ソファとヒョウ柄クッション・白いクマ・丸テーブル、壁に大きなオーロラ色のハートと星、上にミラーボール、右に深紅のカーテンの入口 |

- 比較: compare/s3_ageha_redraw_compare.jpg（元の本編／今の本編＝前回候補／新候補A／新候補B／参照背景）
- A・Bの選択待ちです。
