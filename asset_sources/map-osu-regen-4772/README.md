# 橙須の地図の作り直し（#4772・#4800・要望台帳 MSV01〜08）

縦画面の地図（`bg_osu_map_day` / `bg_osu_map_night`）を、ピンの場所がその店らしく見える1枚の絵として生成し直した記録。
地図の一部を描き替えて合成する方法は使わない（2026-12-04 オーナー「重ねて合成ではなくてマップ自体を」）。

## 作り方（`regen.py`）

キーは環境変数 `OPENAI_API_KEY`。モデルは `gpt-image-2.6-sunburst`（images/edits・quality high）、出力は 1〜7 が 2048x1152、#4800 の決定からは 2560x1440（下の「画風とサイズ」）。

1. `python3 regen.py guide` … 前の地図（main 8f595ebc の昼版）に、店や施設のアイコンを白い札に載せて「ここに建てる」位置へ貼る → `guide/guide_day.png`
2. `python3 regen.py day --n 2` … 下絵から地図全体を描かせる → `originals/day_01.png`〜`day_03.png`
3. `python3 regen.py fix day_01.png --n 2` … 描いた地図の店と駅を、街の斜めの格子に向きをそろえて描き直す → `originals/day_04.png`・`day_05.png`
   （day_01 は店が正面向きの箱で街から浮いていた。2026-12-04 オーナー「斜めになってるスポットが多いので自然に　駅も自然に」）
4. `python3 regen.py fit day_05.png --n 3` … 店の建物を、周りの建物1棟ぶん（2〜3階建て）の大きさに縮めて描き直す → `originals/day_06.png`〜`day_08.png`
   （day_05 は店がアーケードや周りの建物の2〜3倍あり、街に馴染まなかった。2026-12-04 オーナー「アーケードに対して店がやけに大きいとかへん」）
5. `python3 regen.py blend day_07.png --n 3` … 店も周りと同じ格子・角度・造りの普通の建物にし、1階にだけ控えめな手がかり（日よけの色・店先）を残す
   → `originals/day_09.png`〜`day_11.png`（day_07 は店が斜めや正面を向き、造りも周りと違って浮いていた。
   2026-12-04 オーナー「店が斜めを向いてたりも変　ぱっと見で分からなくてもいいから街に馴染ませたい」）
6. `python3 regen.py night day_11.png --n 2` … 採用した昼を、前の夜版の照明で夜にする → `originals/night_07.png`・`night_08.png`
7. `python3 regen.py export day_11.png night_08.png` … `assets/backgrounds/bg_osu_map_{day,night}.png` へ（当時は 1920x1080。今は 2560x1440）。
   続けて `python3 remake/tools/build_images.py`（webp）と `python3 tools/background_catalog.py sync`

各回のプロンプト・入力・所要時間は `originals/log.jsonl`。採用した地図とその制作に使った下絵を残し、不採用案と比較用の別案36枚を整理した。以下は制作当時の記録で、削除した画像のファイル名も含む。再生成時は記録済みの番号を飛ばす。

## 採用（2048x1152 の段階。最終の採用は下の「画風とサイズ」）

- 昼: `day_11.png`（店は周りと同じ大きさ・角度・造りの普通の建物で、1階の日よけの色や店先だけが手がかり。SHISHARK は店先に小さなサメ）
- 夜: `night_08.png`
- 不採用: day_01〜03（店が正面向き）、day_04（駅前が狭い）、day_05（店が大きすぎる）、day_06〜08（店が斜めや正面を向き、造りが周りと違う）、
  day_09・10（day_11 とほぼ同じ。SHISHARK の手がかりが無い）、night_01〜07（前の昼から作った夜、または明るすぎる）

## 描き方の決まり

- 名所は前の地図の位置のまま: 線路と川（左上）・テレビ塔と楕円のガラス屋根の広場（右上）・観音堂と鳥居（左）・十字のアーケードと招き猫（中央）・神社（中央右）・右の賃貸マンション＝家
- 店の建物は周りの建物1棟ぶんの大きさ（2〜3階建て）で、周りと同じ等角の向き・同じ造り（屋上の室外機や窓の並び）にする。
  街に馴染むことを、ぱっと見で何の店か分かることより優先し、手がかりは1階の日よけの色や店先だけにする
- ピンの看板は店の屋根の上に足を立て、店先が看板の下に見えるようにする
- 文字・ロゴ・ピン・アイコンは描かせない。シーシャ・フーカー・水たばこの道具は描かせない（描くときは `docs/shisha_reference.md` の手順が要る）
- ピンは出来上がった地図で建物の位置を測って `remake/js/looks/vertical/map-places.js` の `HOME_PINS` に置く。1章の7か所（Dr.fookah・KEMURIYA・tonari・家・観音堂・PEPPERMINT・EDEN）が地図の全体に散るようにした

## 画風とサイズ（#4800 オーナー決定 2026-12-05・MSV03・MSV05・MSV06）

- 地図は 16:9・**2560×1440**（`--size 2560x1440` で直接生成できる。拡大はしない）。WebP は1枚1.2MB以下（`remake/tools/build_images.py` で地図だけ品質76）。
  昼夜は同じ画素数・同じ構図（夜は昼の原画から照明だけ変える）。
- 画風は**今までの手描き**（オーナー「今までの画風で頼む　サイズだけ今回のにして」）。採用までの流れ:
  1. `python3 regen.py hires day_11.png --size 2560x1440` → `hires_01`（day_11 を同じ構図のまま 2560 で描き直す）
  2. `python3 regen.py expand hires_01.png --size 2560x1440 --no-mask` → `expand_02`（街を0.85倍にして四方を描き足す。
     マスクを送った `expand_01`・`expand_03` は街を上へ3%ずらしたので不採用）
  3. `python3 regen.py shops expand_02.png --size 2560x1440 --n 2` → **`shops_02`（昼に採用。MSV08 で緑を減らした `terrace_01` に差し替え）**。店の外観を `SHOP_LOOKS`（内装の背景・台詞で決まっている姿）に合わせる
  4. `python3 regen.py night shops_02.png --size 2560x1440 --n 2` → **`night_11`（夜に採用。MSV08 で `night_15` に差し替え）**
  5. `python3 regen.py export shops_02.png night_11.png` → `python3 remake/tools/build_images.py` → `python3 tools/background_catalog.py sync`
- 下絵からのずれは、2〜4のどれも0px（縦横とも）だった。ピンは `新x = 7.5 + 0.85x`・`新y = 3.55 + 0.85y` で写した（`map-places.js`）。
- 決定3「パターンA（フラットベクター）」で作った `flat_01`〜`flat_03`・`night_09`・`night_10` は見比べに使い、不採用。
- セーフエリア（#4800 で正本）: 名所・店の建物は横4〜96%・縦10〜86%、ピンの足元は縦16〜94%・横5〜95%。

## 縦画面用の正方形の地図（MSV07）

オーナー「全体にしたときに縦幅の余白を埋めたい」（2026-12-05）。縦画面の地図だけ、16:9 の地図の上下に街を描き足した正方形を使う
（`bg_osu_map_tall_day` / `bg_osu_map_tall_night`。横画面・会話の背景は 16:9 のまま）。

1. `python3 regen.py tall shops_02.png --size 2048x2048 --n 2` → `tall_01`（昼に採用。MSV08 で `tall_06` に差し替え）・`tall_02`。
   採用した 16:9 の昼（`shops_02`）を、正方形の縦の真ん中（21.875〜78.125%＝`TALL_TOP`・`TALL_SPAN`）に置いて上下を描き足す（マスクなし）
2. `python3 regen.py night tall_01.png --size 2048x2048 --night-ref night_11.png --n 2` → `night_13`（夜に採用。MSV08 で `night_18` に差し替え。`night_14` は少し明るい）
3. `python3 regen.py export_tall tall_01.png night_13.png` → `python3 remake/tools/build_manifest.py --backgrounds-only bg_osu_map_tall_day.png bg_osu_map_tall_night.png`
   （`manifest.json` の並びが変わるので、足した2行だけを残す）→ `python3 tools/background_catalog.py sync`
- 真ん中の帯と `shops_02`・`night_13` と `tall_01` のずれは、どれも0px（縦横とも）。
- ピンは `HOME_PINS`（16:9 の割合）のまま置き、`remake/js/looks/vertical/map.js` の `TALL_BAND` で帯へ写す。帯の位置を変える時は両方を合わせる。
- WebP は品質58（`build_images.py`）。2048x2048 は 2560x1440 より画素が多く、品質76では1.2MBを超える。

## 謎植物を減らす（MSV08）

オーナー「謎植物多い」（2026-12-05）。同じ形の丸い木が道・交差点・広場・屋上・店先に散らばり、描き足した上下には柳・花の茂み・畑もあった。
緑の決まりは `regen.py` の `GREENERY`（木は公園・寺社の境内・川沿い・広い通りの並木だけ。生け垣と庭木は戸建ての塀の中だけ）。

1. `python3 regen.py plants shops_02.png --size 2560x1440 --n 3` → `plants_03`（`plants_01` はほとんど減らず、`plants_02` は通りの角に丸い木が残った）
2. `python3 regen.py terrace plants_03.png --size 2560x1440 --n 2` → **`terrace_01`（16:9 の昼に採用）**。
   plants で喫茶こはくのテラスの木まで消えたので、2本の木の木陰を戻す（ch1_spots「大きな窓の外はテラス席。木の葉ごしに」）
3. `python3 regen.py night terrace_01.png --size 2560x1440 --night-ref night_11.png --n 2` → **`night_15`（16:9 の夜に採用）**
4. `python3 regen.py tall terrace_01.png --size 2048x2048 --n 2`（2回）→ **`tall_06`（正方形の昼に採用）**。
   `tall_03`〜`tall_05` は街を上へ約2.6%ずらしたので不採用（帯の位置がピンと合わなくなる）
5. `python3 regen.py night tall_06.png --size 2048x2048 --night-ref night_15.png --n 2` → **`night_18`（正方形の夜に採用）**
6. `python3 regen.py export terrace_01.png night_15.png` と `python3 regen.py export_tall tall_06.png night_18.png` →
   `build_images.py` で WebP（夜は昼より品質を2つ下げる）→ `python3 tools/background_catalog.py sync`
- 採用した4枚と下絵のずれは0px（ピンはそのまま）。緑の面積は 16:9 で約3割、正方形で約半分に減った。

## ドット風の試作（MSV03・不採用）

- `python3 regen.py pixel day_11.png` … 同じ構図のままドット絵に描き直す → `originals/pixel_03.png`（pixel_01・02 は前の day_05・day_07 から）
- 見比べた段: 元の絵／粗くするだけ（升目3px・4px。縮めて減色し、最近傍で戻す）／ドット絵に描き直し（`pixel_03` を升目3px・4px にそろえる）
