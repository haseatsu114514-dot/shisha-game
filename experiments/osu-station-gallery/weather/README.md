# 水煙前線 -EN:CODE-　高架駅の街と天気

**[第1章の11か所を描き込んだ街マップを見る](../chapter1/README.md)**　店先の拡大図、本編の背景との比較、晴れ・曇り・雨の昼夜6枚を掲載しています。

観音堂の左にtonari、北に青い屋根の橙須駅。商店街や線路の位置をそろえたまま、晴れの昼の黄みを抑え、曇りと雨を昼夜それぞれ描きました。晴れの夜は前回と同じです。

| 晴れ | 曇り | 雨 |
|:---:|:---:|:---:|
| [![晴れた昼](bg_osu_map_tall_day.webp)](bg_osu_map_tall_day.webp) | [![曇った昼](bg_osu_map_tall_overcast_day.webp)](bg_osu_map_tall_overcast_day.webp) | [![雨の昼](bg_osu_map_tall_rain_day.webp)](bg_osu_map_tall_rain_day.webp) |
| [![晴れた夜](bg_osu_map_tall_night.webp)](bg_osu_map_tall_night.webp) | [![曇った夜](bg_osu_map_tall_overcast_night.webp)](bg_osu_map_tall_overcast_night.webp) | [![雨の夜](bg_osu_map_tall_rain_night.webp)](bg_osu_map_tall_rain_night.webp) |

## 晴れの昼を見比べる

駅前の白い横断歩道とガラス屋根で、光の色の違いが分かります。日なたの黄みを取り、店の明かりとレンガには暖かい色を残しました。

| 修正前 | 修正後 |
|:---:|:---:|
| [![修正前の昼景](before.webp)](before.webp) | [![修正後の昼景](bg_osu_map_tall_day.webp)](bg_osu_map_tall_day.webp) |

![修正後の高架駅で停車してから発車する2両の電車](station-sun.gif)

## 曇りと雨

曇りは影をやわらかくし、夜は雲に映る街の明かりを加えました。雨の日は路面の反射と傘が目印です。背景には雨粒のアニメーションを焼き込まず、ゲーム側の演出を使います。

| 曇りの昼 | 雨の昼 |
|:---:|:---:|
| ![曇りの商店街](bg_osu_map_tall_overcast_day.webp) | ![雨の商店街](bg_osu_map_tall_rain_day.webp) |
| **曇りの夜** | **雨の夜** |
| ![曇りの夜の街](bg_osu_map_tall_overcast_night.webp) | ![雨の夜の街](bg_osu_map_tall_rain_night.webp) |

![雨の夜、駅前に映る光とホームを離れる2両の電車](station-rain-night.gif)

## 本編での見え方

第1章 DAY 5 のテスト画面です。6枚とも同じ行き先の座標を使っています。

| 晴れ | 曇り | 雨 |
|:---:|:---:|:---:|
| ![晴れの昼の縦画面](ui-sun.webp) | ![曇りの昼の縦画面](ui-cloud.webp) | ![雨の昼の縦画面](ui-rain.webp) |
| ![晴れの夜の縦画面](ui-sun-night.webp) | ![曇りの夜の縦画面](ui-cloud-night.webp) | ![雨の夜の縦画面](ui-rain-night.webp) |

390×844と320×568で第1章の11地点をタップし、全体表示と拡大、十字キーでの移動を確認しました。390×844では地図の上下の余白にも雨が降ります。

地図は1254×1254ピクセルの試作です。画像生成で光と天気を変えたため、窓や通行人など細部には差があります。電車は別に描画しています。ゲーム本体には未反映です。

[駅の配置と画風の比較に戻る](../README.md)
