# #5951 「2. つむぎ・りおの旧デザイン」残り5枚の候補（Grok Bot）

画像はすべて Grok の画像生成で作りました。今の絵・立ち絵・参照する背景を参照画像として渡し、Issue に書かれた所だけを直しています。加筆・描き込みはしていません。
採否と本編への反映はオーナー側で行います。`remake/img/` は変えていません。

## main の確認（2026-12-23、origin/main 215e2ab95）

「2.」の12枚のうち、[x] の7枚（`cg_tsumugi_confession`・`cg_tsumugi_lover_bathpeek`・`cg_tsumugi_lover_peek`・`cg_tsumugi_lover_rain`・`cg_rio_lover_desk`・`cg_rio_lover_lv3b`・`cg_ch5_shuraba_rio`）は #5953 で差し替え済みのため作業していません。
残りの [ ] 5枚は、#5953（867e8df99）で人物が新デザインになっていました。ただ、下の表の問題は main の絵にまだ残っていたので、5枚とも候補を作りました。

| スチル | main の絵の問題 | 候補で直した所 | サイズ |
|---|---|---|---|
| cg_bond_tsumugi | 背景が昼の白い窓とカーテン | 夜の tonari（モザイクランプ、夜の街の窓、緑のソファ、観葉植物）にした。横向きに座る姿勢・服・手はそのまま | 1024x1536 |
| cg_ch1_tsumugi_heart_art | 背景がぼけた色とりどりのランプだけ | 夜の tonari が分かる背景にした（ランプ・夜の窓・緑のソファ・床）。タブレットの絵とひび、手前のはじめの手はそのまま | 1024x1536 |
| cg_ch5_tsumugi_serves_hajime（**没**） | 前掛けが腰巻きだけ。背景がぼけた色の光 | バイト姿の立ち絵と同じ胸当てつきの前掛け（肩ひも・ボタン・腰のリボン・ポケット）にした。背景は夜の tonari にした | 1024x1536 |
| cg_bond_rio | 背景が暗い事務所とランプ | Dr.fookah の売り場（シーシャの棚、ホースの有孔ボード、フレーバーの箱、木の床、スポットライト）にした。目を閉じて聞く姿勢はそのまま | 1024x1536 |
| cg_rio_epilogue | はじめの袖がスーツで、白いシャツの袖口が見える | 黒いパーカーの袖（リブの袖口）にした。手・紙・りお・背景はそのまま | 720x1280 |

## オーナーの判断（2026-12-23）

- **cg_ch5_tsumugi_serves_hajime: 没。** オーナー「このつむぎがホース渡してるやつは没」、続けて「ホース渡しはスチルにしない」。候補を採用しないだけでなく、**この場面はスチルにしない**という判断です。候補ファイルは記録として残していますが、`remake/img/` には入れません。本編からこのスチルを外す作業は、この Draft PR ではしていません（`data/`・`remake/` は変えていません）。
- **cg_bond_tsumugi:** オーナー「一番上のやつは窓際がいい」。前回の候補（v1）は部屋の中に座り、窓が後ろに遠くなっていたので、今の絵（main）と同じく**窓のすぐそばに座る**構図で v2・v3 を作りました。

| 候補 | 内容 | サイズ |
|---|---|---|
| cg_bond_tsumugi_v2 | 今の絵と同じ窓際の構図。木枠の窓がすぐ右にあり、ガラスの向こうに夜の街の灯り。左奥にモザイクランプと緑のソファ。右端にカーテン | 1024x1536 |
| cg_bond_tsumugi_v3 | v2 と同じ窓際の構図。窓に桟があり、夜空と街の灯りが多めに見える。左奥にランプ、緑のソファ、額 | 1024x1536 |

どちらも横向きに座る姿勢・顔・髪・紫のカーディガン・紺のスカートは今の絵のままです。ピアスはありません。比較: compare/bond_tsumugi_window.jpg（main / v1 / v2 / v3）

## オーナーの判断（2026-12-23 2回目）: cg_bond_tsumugi を壁際のソファに

オーナー「普通に壁際のソファに座って窓を見てる感じがいいかも」。あわせて「トナリって2か3Fの設定だったけどなんかひよりの扉のとか1Fに見える」との指摘がありました。

- 場面: `data/dialogue/ch1_bonds.json` の `ch1_tsumugi_bond_finale`（つむぎの♥5の締めくくり）。背景は夜の tonari（`bg_tonari_inside_night`）。
- 階: `docs/owner_requests.md` MSV06 に「tonari は**2階**の角部屋（2面の窓とベランダの手すり…）」とあります。`docs/archive/street_city_design.md` にも、4階建ての古いビルの2階とあります。
- 店内の背景 `remake/img/backgrounds/bg_tonari_inside_night.webp` に合わせました。クリーム色の壁、木の飾り、たくさんのモザイクランプ、つり下げた観葉植物、木の肘かけのついた緑のソファ、ピンクのクッション。窓の外は、向かいの建物の明かりのついた窓と、外の手すりです。

| 候補 | 内容 | サイズ |
|---|---|---|
| cg_bond_tsumugi_v4 | 少し寄りの構図。壁際の緑のソファに、背もたれにもたれて普通に座り、右の窓のほうを見ている（斜め向き）。上にモザイクランプとつり下げた植物。窓の外は夜の向かいの建物の窓と手すり | 720x1280 |
| cg_bond_tsumugi_v5 | 少し引いた構図。ソファ全体、木の肘かけ、壁の額、ランプ、手前のテーブルとろうそくが見える。横向きで窓を見ている。窓の外は、2階から見た夜の向かいの建物とベランダの手すり | 720x1280 |

どちらも顔・髪・紫のカーディガン・生成りのTシャツ・紺のスカートは今の絵のままです。ピアスはありません。ひざを抱えていません。比較: compare/bond_tsumugi_wall_sofa.jpg（main / v2 / v4 / v5）

## 採否と本編への反映（2026-12-24）

オーナー「判定どおり進める」。台本・背景・立ち絵と並べて決めた。

| スチル | 採否 | 理由 |
|---|---|---|
| cg_bond_tsumugi | **v4 を採用** | 「普通に壁際のソファに座って窓を見てる感じ」に合う。窓の外が上の階の眺めで、店内も `bg_tonari_inside_night` と同じ |
| cg_ch1_tsumugi_heart_art | 描き直し | 一度採用にしたが、オーナー「背景は窓にしたい」。窓の候補A・Bも「どちらも描き直し」。決まるまで本編は #5953 の絵のまま |
| cg_bond_rio | 採用 | 場面どおり Dr.fookah の売り場になった |
| cg_rio_epilogue | **showroom_a を採用** | 最初の候補（袖の直し）は #5991（PR 6017）で反映済み。背景は、オーナー「任せます」→ 台詞「ショールームを閉めたあと」に合うA。差し出す紙が台詞の枠に隠れないよう、上110px・下90pxを切って 2:3（1024x1536）にした |
| cg_ch5_tsumugi_serves_hajime | 没 | 上の判断どおり、本編・ギャラリー・素材からも外した（STS02） |

一覧のサムネイルが古い横の絵のままだった `cg_ch5_shisha_9000`・`cg_ch4_dubai_arrival` も、採用した絵（#6031・#5987）から作り直した。

## オーナーの判断（2026-12-24）と描き直し

オーナー「つむぎのホース渡してる三つ目のやつはゲーム内で使わないので没　一番上のは背景が変　背景は窓にしたい」「りおの4枚目はいい5枚目は背景が暗いけどちゃんと参考にしてる？」

- `cg_bond_rio`: OK（確認済み）
- `cg_bond_tsumugi`: v4 で OK（確認済み）
- `cg_ch5_tsumugi_serves_hajime`: 没（確認済み）。#5988 の d79bc3c9d で本編・ギャラリー・素材から外し済み
- `cg_ch1_tsumugi_heart_art`: 背景を窓にする

### cg_ch1_tsumugi_heart_art 窓の候補

場面は `data/dialogue/ch1_tsumugi.json` の `ch1_tsumugi_fifth`（閉店前の tonari、「そろそろ閉店だけど」）。夜の場面です（`remake/js/daily/spots.js` の NIGHT_STORIES）。台詞に「ほら、窓のそば」があります。

| 候補 | 内容 | サイズ |
|---|---|---|
| cg_ch1_tsumugi_heart_art_window（A） | つむぎの後ろ全体が、木枠の大きな窓。窓の外は夜の向かいの建物の窓と夜空（2階からの眺め）。左にモザイクランプとつり下げた植物、緑のソファの端 | 720x1280 |
| cg_ch1_tsumugi_heart_art_window_b（B） | 右後ろに木枠の窓（外は夜の建物と手すり）。左はクリーム色の壁とモザイクランプ | 720x1280 |

どちらも、つむぎの顔・髪・服、タブレット（ひび・画面の絵）、タブレットを持つ手、手前のテーブルとはじめの手は前回の候補のままです。目は落ち着いた茶色で、ピアスはありません。比較: compare/heart_art_window_compare.jpg（変更前 / 前回の候補 / A / B）

### cg_rio_epilogue の背景の確認

- 場面: `data/dialogue/ending.json` の `epilogue_rio`。「ショールームを閉めたあと、凛想さんが小さな紙を差し出した。」
- 背景: `remake/js/chapters/ch5-progress.js` の `epilogue_rio: "bg_fookah_showroom"`。
- `bg_fookah_showroom`（`remake/img/backgrounds/bg_fookah_showroom.webp`）は、明るい Dr.fookah の売り場です。白い天井、スポットライト、明るい木の床、シーシャの棚、ホースを掛けた有孔ボード、フレーバーの箱。
- 今の main の `cg_rio_epilogue`（#6017 で入った絵。#5988 の候補を元にしている）の背景は、暗いラウンジです。黒い棚にシーシャ、革のソファ、じゅうたん。場面の背景とは違います。
- #6017 は胸もとを少し直しただけで、背景は変えていません。
- 比較: compare/rio_epilogue_bg_check.jpg

## cg_rio_epilogue 売り場の背景の候補（2026-12-24）

オーナーが、明るい Dr.fookah の売り場（`bg_fookah_showroom`）の背景での描き直しを承認した。

元にした絵は、今の main の `cg_rio_epilogue`（#6017 で入った絵）。参考にした背景は `remake/img/backgrounds/bg_fookah_showroom.webp`。Grok の画像生成だけで描き、手元での描き足しはしていない。

| 候補 | 内容 | サイズ |
|---|---|---|
| cg_rio_epilogue_showroom_a | 閉店後の売り場。灯りを少し落とし、暖かい明かり。左にシーシャの棚とガラスのショーケース、後ろにホースを掛けた有孔ボードとフレーバーの箱、天井にスポットライト、明るい木の床 | 720x1280 |
| cg_rio_epilogue_showroom_b | 売り場の明るい灯り。`bg_fookah_showroom` と同じ明るさで、床に光が差している。棚・有孔ボード・フレーバーの箱・スポットライトは A と同じ | 720x1280 |

どちらも、凛想の顔・青い目・長い黒髪・体つき、白いシャツと黒いタンクトップ、差し出した紙、左下から伸びるはじめの手は今の main のまま。比較: compare/rio_epilogue_showroom_compare.jpg（今の main / 場面の背景 / A / B）

`cg_ch1_tsumugi_heart_art` は、オーナー「どちらも描き直し」。どこを直すかを確認中なので、ここでは描き直していない。

## サイズについて

生成は 9:16（720x1280）です。1024x1536（2:3）の4枚は、今の絵を上下にマゼンタの帯を足した 9:16 の参照画像にして生成し、帯を切り落として 2:3 に戻し、1024x1536 に拡大しました。引き伸ばしはしていません。`cg_rio_epilogue` は元から 720x1280 です。

## ファイル

- originals/<id>.webp … 今の本編の絵（main から）
- candidates/<id>.webp … 候補
- raw/ … 生成したままの画像（帯つき）
- compare/<id>_before_after.jpg … 左が今の絵、右が候補
- compare/overview_s2.jpg … 5枚の一覧（今の絵・候補・参照した背景）
- candidates/cg_bond_tsumugi_v2.webp, cg_bond_tsumugi_v3.webp … 窓際にした cg_bond_tsumugi
- compare/bond_tsumugi_window.jpg … cg_bond_tsumugi の main / v1 / v2 / v3
- candidates/cg_bond_tsumugi_v4.webp, cg_bond_tsumugi_v5.webp … 壁際のソファに座って窓を見る cg_bond_tsumugi（720x1280）
- compare/bond_tsumugi_wall_sofa.jpg … cg_bond_tsumugi の main / v2 / v4 / v5

## 確かめたこと

- 顔・耳・目の色・髪・服を立ち絵と拡大して見比べた。つむぎにピアスはない
- 手と指を今の絵と拡大して見比べた
- 幅390pxに縮めて、背景の場所が分かることを確かめた
