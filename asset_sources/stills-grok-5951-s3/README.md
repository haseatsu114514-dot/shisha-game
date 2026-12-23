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

## 採否（2026-12-24 オーナー承認）

台本の場面と突き合わせて決めました。

| スチル | 結果 | 理由 |
|---|---|---|
| cg_ageha_lover_lv3b | 採用 | 閉店後のあげはの店のソファ。台本どおり |
| cg_bond_kumicho・cg_bond_noor・cg_mashiro_lover_lap・cg_ch5_shisha_9000・cg_ch3_volk_jam | 採用 | 場所が台本と合う。上下の端に2〜3pxのピンクの線が残っていたので、上下6px・左右4pxを切り落として 1024×1536 に戻したものを本編に入れた（`candidates/` は元のまま） |
| cg_ch5_cocreation_notes | 描き直し | 場所が違う。台本 `ch5_doctor_cocreation` は tonari ではなく決勝の部屋（`bg_smoke_lab_duel_day`）で、片づけが済んで客席の灯りが半分落ちた場面 |
| cg_bond_naru | 描き直し | 台本は2場面とも「拳を合わせる」。絵はしゃがんでノートを見ている |
