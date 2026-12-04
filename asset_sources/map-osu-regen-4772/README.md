# 橙須の地図の作り直し（#4772・要望台帳 MSV01〜03）

縦画面の地図（`bg_osu_map_day` / `bg_osu_map_night`）を、ピンの場所がその店らしく見える1枚の絵として生成し直した記録。
地図の一部を描き替えて合成する方法は使わない（2026-12-04 オーナー「重ねて合成ではなくてマップ自体を」）。

## 作り方（`regen.py`）

キーは環境変数 `OPENAI_API_KEY`。モデルは `gpt-image-2.6-sunburst`（images/edits・quality high）、出力 2048x1152。

1. `python3 regen.py guide` … 前の地図（main 8f595ebc の昼版）に、店や施設のアイコンを白い札に載せて「ここに建てる」位置へ貼る → `guide/guide_day.png`
2. `python3 regen.py day --n 2` … 下絵から地図全体を描かせる → `originals/day_01.png`〜`day_03.png`
3. `python3 regen.py fix day_01.png --n 2` … 描いた地図の店と駅を、街の斜めの格子に向きをそろえて描き直す → `originals/day_04.png`・`day_05.png`
   （day_01 は店が正面向きの箱で街から浮いていた。2026-12-04 オーナー「斜めになってるスポットが多いので自然に　駅も自然に」）
4. `python3 regen.py fit day_05.png --n 3` … 店の建物を、周りの建物1棟ぶん（2〜3階建て）の大きさに縮めて描き直す → `originals/day_06.png`〜`day_08.png`
   （day_05 は店がアーケードや周りの建物の2〜3倍あり、街に馴染まなかった。2026-12-04 オーナー「アーケードに対して店がやけに大きいとかへん」）
5. `python3 regen.py night day_07.png --n 2` … 採用した昼を、前の夜版の照明で夜にする → `originals/night_05.png`・`night_06.png`
6. `python3 regen.py export day_07.png night_06.png` … 1920x1080 に縮めて `assets/backgrounds/bg_osu_map_{day,night}.png` へ。
   続けて `python3 remake/tools/build_images.py`（webp）と `python3 tools/background_catalog.py sync`

各回のプロンプト・入力・所要時間は `originals/log.jsonl`。

## 採用

- 昼: `day_07.png`（day_05 の店を街の縮尺に縮めた版。店は周りと同じ向き、駅はホームの屋根・改札・バスとタクシーの駅前広場）
- 夜: `night_06.png`
- 不採用: day_01〜03（店が正面向き）、day_04（駅前が狭い）、day_05（店が大きすぎる）、day_06（下の段の店がまだ大きい）、day_08（KEMURIYA がまだ大きい）、
  night_01〜04（前の昼から作った夜）、night_05（明るすぎる）

## 描き方の決まり

- 名所は前の地図の位置のまま: 線路と川（左上）・テレビ塔と楕円のガラス屋根の広場（右上）・観音堂と鳥居（左）・十字のアーケードと招き猫（中央）・神社（中央右）・右の賃貸マンション＝家
- 店の建物は周りの建物1棟ぶんの大きさ（2〜3階建て）で、周りと同じ等角の向き。店先を通りに向け、色・日よけ・店先・小さな飾り一つで何の店か分かるようにする
- ピンの看板は店の屋根の上に足を立て、店先が看板の下に見えるようにする
- 文字・ロゴ・ピン・アイコンは描かせない。シーシャ・フーカー・水たばこの道具は描かせない（描くときは `docs/shisha_reference.md` の手順が要る）
- ピンは出来上がった地図で建物の位置を測って `remake/js/looks/vertical/map-places.js` の `HOME_PINS` に置く。1章の7か所（Dr.fookah・KEMURIYA・tonari・家・観音堂・PEPPERMINT・EDEN）が地図の全体に散るようにした

## ドット風の試作（MSV03・オーナーの選択待ち）

- `python3 regen.py pixel day_07.png` … 同じ構図のままドット絵に描き直す → `originals/pixel_02.png`（pixel_01 は前の day_05 から）
- 見比べた段: 元の絵／粗くするだけ（升目3px・4px。縮めて減色し、最近傍で戻す）／ドット絵に描き直し（`pixel_02` を升目3px・4px にそろえる）
