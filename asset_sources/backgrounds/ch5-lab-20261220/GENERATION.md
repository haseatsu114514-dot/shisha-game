# 第5章　博士の研究所（#5525、2026-12-20）

Codex の内蔵画像生成で初訪問と勝負前の2場面を個別に制作した。白い機体の顔とトング、作業台に置いた一台が縦長の画面でも同時に入る構図。準備中なので台はガラスベース、ステム、皿と接続部まで。ホース、ボウル、炭は未装着。

| 場面 | 初稿の指示 | 修正の指示 | 原画の SHA-256 |
|---|---|---|---|
| 初訪問、ガラス越しの横顔 | [LAB1](bg_doctor_lab.txt) | [修正](bg_doctor_lab_edit.txt) | [`f31e8d641575224e819d29018241aab3cffae1a25fd996a2b4add0411e65d596`](originals/bg_doctor_lab.png) |
| 挑戦と期限の朝、正面の機体 | [LAB2](bg_shisha9000.txt) | [修正](bg_shisha9000_edit.txt) | [`093247dde05e6a58992d9a0ed4925a3b61cf6fb03b1895911e9953def0e25960`](originals/bg_shisha9000.png) |

## 参照画像

初稿の添付順は以下のとおり。修正時は各初稿、下記の1、2、4をこの順で参照した。

1. 機体の設定画 `assets/sprites/character_variants/new/shisha_9000/chr_shisha_9000_normal.png`
2. 台の形と縮尺 `haseatsu114514-dot/siryou` の `shisha-hardware-reference/web-refs/images/stand-russian-03.jpg`。接続部は同資料の `photos/stand-modern-steel-01.jpg` も目視で確認。写真は同梱しない。
3. 研究所の内装 `assets/backgrounds/bg_smoke_lab_duel_day.png`
4. 塗りの基準 `assets/backgrounds/bg_tonari_inside_day.png`
5. 変更前の同名背景 `829553316` の `assets/backgrounds/bg_doctor_lab.png` または `assets/backgrounds/bg_shisha9000.png`

## 組み込み

[背景の規格](../../../docs/background_standard.md)に従い、内蔵生成で得た原寸 1672×941 の PNG を拡大せず `originals/` と `assets/backgrounds/` に保存した。ゲーム用の WebP は次のコマンドで生成した。

```sh
python3 remake/tools/build_manifest.py --backgrounds-only bg_doctor_lab.png bg_shisha9000.png
```

初訪問、挑戦、期限の電話では、博士の名前と台詞を出し、9000の手前に立ち絵を重ねない。縦画面では2枚とも中央を表示する。Chromium の `/remake/?look=vertical` で 390×844 と 320×568 を確認。初回の地の文と期限の朝のカードで、顔と台の上端、ガラスの底までが画面に収まる。
