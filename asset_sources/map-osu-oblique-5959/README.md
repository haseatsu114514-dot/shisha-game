# 橙須の地図の描き直し（#5959・要望台帳 MPG01〜12）

縦画面の橙須の地図 `remake/img/backgrounds/bg_osu_map_tall_station_{,overcast_,rain_}{day,night}.webp`（6枚・2048×2048）の原画と作り方。

- オーナー 2026-12-22「マップの端にあると押しずらい　端には押すスポット減らしたり遊びやすい配置に」「こういう角度のマップで新しいの作りたい」
  （見本は `originals/owner_reference.png`）「なんかマップがグネグネしてたり無理やり主要な建物がこっち向いてるのが気になる　自然にして欲しい」
- 同日、1回目の絵（#5989）を見て「気持ちもう少しだけ散らしてもいいかも　でもいい感じ　あと1章のはもう少し名古屋栄や大須の合体みたいなしたい　あと観音堂とか外観出してるようなのは見た目合わせたい」

## 決まり

- 道はまっすぐな2方向だけ。店も名所も駅も道と平行に建て、店だけを見る人の方へ向けない。店の大きさも周りの建物とそろえる。
- 右上は栄（テレビ塔の立つ緑の大通り・水の張ったガラスの楕円屋根・壁に観覧車の付いた商業ビル・高いビル）、左下は大須（観音堂・アーケード・招き猫・低い瓦屋根の店）。間を広い並木道で分ける。
- 外観の絵がゲームにある物は、その絵と同じ見た目にする。観音堂＝`bg_kannon_day`（2段の瓦屋根と大階段。鳥居は無い）、SHISHARK＝`bg_shishark`、KEMURIYA＝`bg_kemurikusa_outside_night`、
  大須の通り＝`bg_street_day`、駅舎＝`bg_station_walk_night`、招き猫・ガラス屋根・観覧車＝プリクラの背景 `osu-cat`・`sakae-oasis`・`sakae-wheel`。
- 押す店は横20〜80%・縦20〜80%の内側に置く。端は線路・ドーム・タワー・ガラス屋根・観覧車と家並みだけ。
- 店は街区のいちばん手前の角に建てる。手前の建物を低くして、店先を隠さない。
- 看板の足（`remake/js/looks/vertical/map-places.js` の `OSU_STATION_PINS`）は屋根の上。どの2か所も横か縦に11.3%以上離す（全体表示で指1本ぶん＝44px）。
  `pins.json` は下絵の上の値で、ゲームの値は採用した絵の屋根で測り直した。建物を持たない `ch5_call`（博士への連絡）と出張先は、右下の家並みの屋根に置いた。
- 絵を動かしたら、看板の足と、光の当たる目印（`map-lights.js` の `LANDMARKS.station`）も合わせる。

文章だけで描かせると、道が曲がり店が正面を向く。先に立体の下絵を作り、それをなぞらせると形が崩れない。

## 作り方

キーは環境変数 `OPENAI_API_KEY`。モデルは `gpt-image-2.6-sunburst`（images/edits・quality high・2048×2048）。各回のプロンプトと入力は `originals/log.jsonl`。

1. `python3 blockout.py` … 立体の下絵 `blockout.png` と、屋根の位置 `pins.json` を作る
2. `python3 regen.py day --n 3` … 下絵を街の絵にする（角度と描き込みの手本は `owner_reference.png`、外観の手本は上の7枚）
3. `python3 regen.py fix day_01.png --note "..."` … 看板の文字のような模様を消し、配送の倉庫を1軒にまとめる
4. `python3 regen.py sky day_05.png night overcast_day overcast_night rain_day rain_night` … 同じ構図のまま夜と天気を替える（光の手本は1回目の絵）
5. `python3 regen.py export day=day_05.png night=night_01.png …` … ゲーム用の webp へ（1枚1.15MBまで。昼の3枚は `GRADE` で少し鮮やかに明るくする）

## 採用

- 昼 `day_05.png`（`day_01.png` を直したもの）。夜・くもり・雨は `day_05.png` から作った各 `_01.png`。
- 不採用: day_02（配送車が屋根の上にある）、day_03（KEMURIYA に似た店が2軒ある）、day_04（倉庫の店先が別の建物に隠れる）。原画は 01・05 だけ残した。
- 配送の倉庫は、下絵の青灰色の箱ではなく右下の大きな区画に描かれたので、看板もそこへ置いた。下絵の箱の場所のビルは出張先に使う。
- 1回目の絵（#5989 の `day_08.png` ほか）はgitの履歴に残る。
