# メルティプリの待機画面の絵（#6042）

プリ機（MELTY PUFF）の待機画面で使う絵と書体の作り方。どれも Python で描いた SVG で、写真や画像生成は使っていない。人物は出さず、モデルは店のクマ。

| 置き場所 | 中身 | 作る道具 |
|---|---|---|
| `remake/img/purikura/attract/logo.svg` | 機種ロゴ（メルティプリ・MELTY PUFF） | `build_logo.py` |
| `remake/img/purikura/attract/sample-*.svg` | 流れるシール見本5枚。背景はゲームの背景の柄と同じ模様 | `build_samples.py` |
| `remake/img/purikura/attract/step-*.svg`・`leopard.svg`・`touch.svg`・`price.svg` | あそびかた4コマ・ヒョウ柄の地紋・タッチする手・料金の札 | `build_parts.py` |
| `remake/fonts/MochiyPopOne-Purikura.woff2` | 待機画面の見出しとボタンの書体 | `build_font.py` |

`parts.py` は、クマ・リボン・ハートなど共通の部品。

## 作り直す時

```bash
mkdir fonts && cd fonts
npm pack @fontsource/cherry-bomb-one@5.3.1 @fontsource/mochiy-pop-one@5.3.1
mkdir cherry mochiy && tar xzf fontsource-cherry-*.tgz -C cherry && tar xzf fontsource-mochiy-*.tgz -C mochiy && cd ..
pip install fonttools brotli skia-pathops
OUT=remake/img/purikura/attract; SRC=asset_sources/ui/purikura-attract-20261224
python3 $SRC/build_logo.py fonts/cherry/package/files $OUT/logo.svg
python3 $SRC/build_samples.py fonts/cherry/package/files fonts/mochiy/package/files $OUT
python3 $SRC/build_parts.py $OUT
python3 $SRC/build_font.py fonts/mochiy/package/files remake/fonts/MochiyPopOne-Purikura.woff2
```

待機画面の文や題名（`ch2-purikura.js`）に新しい漢字を足したら、`build_font.py` の `KANJI` にも足して書体を作り直す。足りない字は基本ゴシックで出る。

## 使った書体

どちらも SIL Open Font License 1.1。

- Cherry Bomb One（Copyright 2019 The Cherry Bomb Project Authors）: 字の輪郭を変形してロゴと見本の落書きの絵にした。書体そのものは同梱しない。
- Mochiy Pop One（Copyright 2020 The MochiyPop Project Authors）: 必要な字だけを取り出して同梱。ライセンス文は `remake/fonts/OFL-MochiyPopOne.txt`。
