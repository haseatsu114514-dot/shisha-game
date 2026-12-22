# 柚ヶ谷・東京・ドバイの地図（#5959）

橙須（[../map-osu-oblique-5959](../map-osu-oblique-5959/README.md)）と同じ斜め見下ろし・まっすぐな格子の街で、第2章以降の街の縦画面の地図を描き直した原画と作り方。要望台帳 MPG12〜。

- オーナー（2026-12-22）「この調子で2章以降も」「気持ちもう少しだけ散らしてもいいかも　でもいい感じ」「観音堂とか外観出してるようなのは見た目合わせたい」

## 絵の決まり

- 角度・まっすぐな道・建物の向き・看板の間隔は橙須と同じ。押す所は横・縦とも20〜80%の内側に置き、どの2か所も11.3%（全体表示で44px）以上離す。
- 外観の絵がゲームにある物は、その絵を手本に渡して同じ見た目にする。内装の絵しか無い店は、内装の色と素材から外観を決める。手本の一覧は `cities.json` の `exteriors`。

| 街 | 性格 | 外観を合わせた絵 |
|---|---|---|
| 柚ヶ谷 | 渋谷と名駅を合わせた大きな駅の街。ガラス屋根の駅、大きな交差点、2本のタワー、線路の裏に銭湯 | `bg_widehanga_station_day`（駅・タワー・大きな画面のビル）、`bg_ch2_kumicho_landing`（侠煙堂の外階段と黒い扉）、`bg_ch2_venue_bench_night`（県大会ホールの入口） |
| 東京 | 秋の都心。れんがの駅と駅前広場、れんがのアーチの高架、高架ぞいの池の公園、右上はビル街、左下は小さな店と瓦屋根の家 | `bg_tokyo_station_day`（駅）、`bg_tokyo_park_day`（公園と高架）、`bg_tokyo_benten_day`（弁天堂と橋）、`bg_club_seam_entrance`（蔦と、地下へ下りる紫の階段）、`bg_mukai_backdoor_day`（mukaiの壁） |
| ドバイ | まっすぐなクリークの左が砂色の旧市街と高いビル、右が街の中心・大会会場・空港、左下の角が砂漠 | `bg_dubai_street_night`（街の家並み）、`bg_dubai_souq_day`（スーク）、`bg_dubai_camel_track_morning`（レース場）、`bg_dubai_dunes_day`（砂漠と車）、`bg_dubai_festa`（FESTA） |

## 作り方

1. `python3 <街>.py` … 立体の下絵 `<街>_blockout.png` と看板の足の位置 `<街>_pins.json`（部品は `iso.py`）
2. `python3 regen.py day <街> --n 3` … 下絵を街の絵にする（手本は橙須の昼と、上の外観の絵）
3. `python3 regen.py sky <街> <昼>` … 同じ構図のまま夜（ドバイは夕景）にする
4. `python3 regen.py export <街> <昼> <夜>` … ゲーム用の画像へ書き出す。東京は `assets/` に PNG を置き、`remake/tools/build_images.py` が WebP にする

街ごとの指示は `cities.json`、各回のプロンプトと入力は `originals/log.jsonl`。キーは環境変数 `OPENAI_API_KEY`、モデルは `gpt-image-2.6-sunburst`（images/edits・quality high・2048×2048）。

## 採用

- 柚ヶ谷: 昼 `yuzugaya_day_03.png`、夜 `yuzugaya_night_01.png`（昼と同じ構図）。不採用は day_01（侠煙堂の外階段が短く、扉が見えない）と day_02（駅の屋根が線路と平行で、背景の絵と向きが違う）。原画は採用分だけ残した。
- 東京: 昼 `tokyo_day_03.png`、夜 `tokyo_night_01.png`。3枚とも道と建物は下絵どおりで、雲窯（瓦屋根の工房）と煙幕（濃い灰色の壁）がいちばん見分けやすい03にした。
- ドバイ: 昼 `dubai_day_03.png`、夕景 `dubai_night_01.png`。スークと路地裏のカフェがいちばん見分けやすい03にした（01・02はカフェが周りの家と似ている）。行き先の場所は台本の「場所」に合わせた: FESTA は大会会場の前庭、ラクダの待ち合わせは Dr.fookah の店先の広場、レース場は砂漠。
