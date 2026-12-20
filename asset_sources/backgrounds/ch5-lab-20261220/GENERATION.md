# 第5章　博士の研究所（#5525、2026-12-20）

Codex の内蔵画像生成で、同じ研究所の昼と朝を描いた。初回は肘をついてトングのばねを確かめ、勝負前はトングを置いて顔を上げる。装甲と机に同じ木漏れ日を落とし、手とガラスの底に接地影を入れた。準備中の台はホース、ボウル、炭を外している。

| 場面 | 使用した指示 | 原画の SHA-256 |
|---|---|---|
| 初訪問、ガラス越しの横顔 | [LAB1 描き直し](bg_doctor_lab_paint.txt) → [引きの構図](bg_doctor_lab_wide.txt) | [`9c918aeec49e7dab1b9e1b29ecf3649192aa0af7cbdf58c4c4212ebb831ecea8`](originals/bg_doctor_lab.png) |
| 挑戦と期限の朝、こちらを向く機体 | [LAB2 描き直し](bg_shisha9000_paint.txt) | [`74fea14790643f99d5dcf952c870329a91f18b0f30fe86c4f18f93aa1b695c3d`](originals/bg_shisha9000.png) |

## 参照画像

描き直しの1枚目は、LAB1 では `062728e1f` の `bg_doctor_lab.png`、引きの構図では直前の生成結果、LAB2 では今回の LAB1 完成画。続けて以下の3枚を同じ順で参照した。LAB2 のみ最後に `062728e1f` の `bg_shisha9000.png` を添えた。

1. 機体の設定画 `assets/sprites/character_variants/new/shisha_9000/chr_shisha_9000_normal.png`
2. 台の形と縮尺 `haseatsu114514-dot/siryou` の `shisha-hardware-reference/web-refs/images/stand-russian-03.jpg`。接続部は同資料の `photos/stand-modern-steel-01.jpg` も目視で確認。写真は同梱しない。
3. 塗りの基準 `assets/backgrounds/bg_tonari_inside_day.png`

## 組み込み

[背景の規格](../../../docs/background_standard.md)に従い、内蔵生成で得た原寸 1672×941 の PNG を拡大せず `originals/` と `assets/backgrounds/` に保存した。ゲーム用の WebP は次のコマンドで生成した。

```sh
python3 remake/tools/build_manifest.py --backgrounds-only bg_doctor_lab.png bg_shisha9000.png
```

初訪問、挑戦、期限の電話では、絵の手前に博士の立ち絵を重ねず話者名と台詞を出す。Chromium の `/remake/?look=vertical` で 390×844 と 320×568 を確認。初回の地の文と期限の朝のカードで、顔と台の上端、ガラスの底までが画面に収まる。
