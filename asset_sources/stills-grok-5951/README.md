# #5951 スチル描き直し候補（Grok Bot）

Issue #5951「スチル48枚の描き直し」の候補置き場。採否は末尾を参照。
画像はすべて Grok の画像生成で、今の絵を参照にして指定箇所だけを直した。加筆・描き込みはしていない。

- originals/<id>.webp … 今の本編の絵（main から）
- candidates/<id>.webp … 候補
- compare/<id>_before_after.jpg … 左が今の絵、右が候補

## 1. 体と目の間違い（6枚）

| スチル | 今の問題 | 候補で直した所 | 候補サイズ |
|---|---|---|---|
| cg_noor_lover_lv5b | はじめのフードの中が空で、頭がない | フードの中に後頭部（短い黒髪）を描いた。顔は出していない。はじめの位置が少し大きく手前になった | 720x1280 |
| cg_ch4_beach_lover_minto | 目が濃い灰色 | 目をみんとの緑にした。服・構図はそのまま | 720x1280 |
| cg_ch4_beach_lover_samechan | 目が茶色 | 目をサメちゃんの青にした。構図はそのまま | 720x1280 |
| cg_noor_lover_hose | 目が紫。サーフボードに文字に見える模様 | 目を茶色にし、ボードの模様を縞にした | 720x1280（元は1024x1536。生成が9:16のため。採用時にサイズ合わせが必要） |
| cg_minto_lover_balcony | 缶に文字に見える模様。背景がぼけすぎ | 缶のラベルを無地の緑にし、背景の建物・窓が分かる程度にした | 720x1280（元は1024x1536。同上） |
| cg_ch5_shuraba_samechan | タイツがない | 立ち絵と同じ黒いタイツを描いた。膝をついた姿勢はそのまま | 720x1280 |

## 残り

2〜4（つむぎ・りおの旧デザイン、背景違い、ぼけすぎ）は未着手。

## 採否（2026-12-22 オーナー）

- 採用（`remake/img/cgs/portrait/` へ反映）: cg_ch4_beach_lover_minto・cg_ch4_beach_lover_samechan・cg_noor_lover_hose・cg_minto_lover_balcony・cg_ch5_shuraba_samechan
- 不採用: cg_noor_lover_lv5b。フードの開いた側から後頭部が見えて向きがおかしく、ヌールも小さくなった。描き直す
- ホースのヌールは retry/ の作り直し版、ベランダのみんとは candidates/cg_minto_lover_balcony_1024x1536.webp を使う（どちらも元と同じ 1024x1536）
- 星空のヌールの作り直し案は retry/ と lv5b-patterns/（A〜D）。未選定

## 星空のヌール（2026-12-23 オーナー）

- 採用: lv5b-patterns/cg_noor_lover_lv5b_pattern_C3.webp（C案の構図で、はじめを黒い帽子と黒いパーカーにしたもの）。remake/img/cgs/portrait/cg_noor_lover_lv5b.webp へ反映（#5984）
