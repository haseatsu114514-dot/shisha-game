# tonari　旧アニメ版に合わせた昼の店内

| 対象 | 状態 | 判定 |
| --- | --- | --- |
| tonari 昼・通常の縦会話 | 完了 | 試作の比較と仮当てを通過。採用は未決定、本編未反映 |
| tonari 夜・天候差分・冒頭の夕方 | 未着手 | 昼の試作に対する判断を待つ |
| 他の店舗 | 未着手 | 棚卸しのみ。承認後に制作を検討 |

[旧アニメ版と Blender 版](evidence/background-390.png)　[立ち絵付き](evidence/sumi-390.png)　[塗りを外した形状](evidence/geometry.png)　[編集用 .blend](render/tonari-day.blend)　[WebP](render/tonari-day.webp)　[制作手順](STYLE.md)

## 正本の確定

依頼者の訂正に従い、#6081 が入る直前の本編 `57ff8406694e36d72b0e2a3bf38d3df06afb0316` を起動した。第 1 章 DAY5、slot 0、weatherSeed 3、通常画質、`tonari_floor_first` の冒頭とスミさんの登場後が基準。昼の追加レイヤーが入った版と前回の試作は比較の左側にも使っていない。

[台帳](../../../data/background_catalog.json)の `bg_tonari_inside_day.png` は、[画像解決](../../../remake/js/core/data.js)を経て [bg_tonari_inside_day.webp](../../../remake/img/backgrounds/bg_tonari_inside_day.webp) になる。旧版と比較ベース `21879428dd2cde6d30f4b45b7a71eade95c2a080` でこの画像の Git blob は同じ `fb25e9ca93cc53a84a32711c745a40f23354663e`。現行では [frame.js](../../../remake/js/looks/vertical/frame.js) から [tonariRoom](../../../remake/js/looks/vertical/background-details.js) を追加して覆うため、現行の完成画面は正本と異なる。

| 縦画面 | 背景枠の CSS 実測 | 旧画像で見える x | 試作で見える x |
| --- | --- | --- | --- |
| 390×844 | 390×623.078 | 541.8〜1130.2 | 65.8〜654.2 |
| 320×568 | 320×427.344 | 484.1〜1187.9 | 8.1〜711.9 |

両方とも y は 0〜940。`cover`、`50% 40%`、背景フィルターなし。画面の上下の暗がりと下部の `.vt-amb` は本編のまま。旧絵の x 476 以上 1196 未満をカメラの縦枠にした。横版の新規出力なし。

## 照合した位置と個数

座標は [縦原寸の比較](evidence/full.png) の各画像左上が原点。左が旧アニメ版、右が試作。

| 部分 | 目視で照合した内容 |
| --- | --- |
| 天井 | モザイクの笠は画角端を含め 14 灯。青は x351、赤は x236 と x530、緑は x462。390 幅では左と右の見切れ方、320 幅では右端の小さな断片まで一致。左右のレールと左のスポットを確認 |
| 壁と窓 | 左の細い額と正面の太陽の絵の計 2 枚。左側の窓 2 か所、右窓の縦桟と手すり、棚 1 本。左から差す光が額、壁、ソファ、床を横切る向きと明るさを照合 |
| 植物 | 左の大鉢 1、棚上の鉢 5、卓上の鉢 3。鉢と葉が重なる位置、つるの先端、窓際の明るい縁を確認 |
| 客席 | 緑のソファは左・正面・右の 3 組。正面のクッションは左 2、右 1。左席の淡色の 1 個と左端で切れる 1 個も維持。手前左の一角を含む卓 4 台、キャンドル 3 個、ラグ 1 枚。縦枠外のシーシャや追加版のカウンター・看板は入れていない |
| 質感 | ランプの色片、ソファの陰の縁、絨毯の模様、床板の日だまりに目視で分かるずれや新しい光沢なし。[採用済み KEMURIYA と並べた確認](evidence/style.png)でも表面の硬さや写実的な反射は見られない |

## 実画面での仮当て

Chromium 154、DPR 2、CSS 等倍。[撮影スクリプト](capture.cjs)で現行の tonari 昼の被せ絵だけをブラウザ内で外した。旧版と、この状態で元 WebP を使った現行版の撮影結果は、下記 6 枚すべてで相違画素 0。そこから同じ URL の応答だけを候補 WebP に置き換えた。応答の SHA-256 と読み込まれた寸法も確認した。通常の立ち絵と会話 UI を本編で描画し、背景単体の撮影時だけ HUD と会話欄を隠した。

各リンク先では左に旧版、右に試作を並べた。数値は 0〜255 の RGB 各成分の平均絶対差と、同じスケールの輝度平均絶対差。輝度の計算は `0.2126R + 0.7152G + 0.0722B`。

| 場面 | 390×844　RGB / 輝度 | 320×568　RGB / 輝度 |
| --- | --- | --- |
| 背景 | [0.78 / 0.49](evidence/background-390.png) | [0.57 / 0.34](evidence/background-320.png) |
| 地の文 | [0.55 / 0.34](evidence/opening-390.png) | [0.41 / 0.24](evidence/opening-320.png) |
| スミさん | [0.36 / 0.22](evidence/sumi-390.png) | [0.29 / 0.17](evidence/sumi-320.png) |

スミさんの帽子と青いランプの重なり、肩と葉の境、黒いシャツと窓の明度差、名前と台詞の読みやすさを 2 サイズで確認。背景だけが硬く見える箇所や人物の縁の浮きは見当たらない。原寸での RGB 平均絶対差は 1.26、輝度平均絶対差は 0.81。領域別の輝度平均絶対差はランプ 0.83、棚の葉 0.78、壁の日差し 0.77、右窓 0.96、左の大鉢 0.89、ソファ 0.84、卓上 0.88、ラグ 0.95、床 0.66。

## 制作履歴と再現性

- 初回は無彩色の形状確認で左奥の窓を背壁が覆い、手前の卓の奥脚が短かった。開口を切り、上部をふさぐまぐさを加えた。途中で検出した天井側の空白 314 画素を解消。
- 次に右窓の上下の壁を一体化し、卓の脚の底を床面に合わせ、笠と布の面法線を整えた。最終の可視判定で空白 0。品質 98 の書き出しは約 199 KB だったため複数の圧縮設定を比較し、94 で再撮影した。最後の立体調整の前後で、この WebP の SHA-256 は不変。
- 最終データは 66 メッシュ、57,841 頂点、52,918 面、662 頂点グループ。64 枚の部品別テクスチャを内蔵し、枠外の右ソファの背と座の 2 点には単色を使用。画像を貼った全画面の板やコンポジターによる差し戻しはない。**固定視点用**で、見えない裏側の描き込みと別方向からの照明は対象外。
- .blend 単体を別の場所で開き、Blender 4.3.0 と 4.3.2 の CPU で出力した。どちらも同じ WebP。圧縮前のレンダーを可逆保存して元絵の縦枠と照合すると相違画素 0。ゲーム用ファイルには非可逆圧縮による小差がある。

| ファイル | 寸法 | バイト | SHA-256 |
| --- | --- | ---: | --- |
| 旧 WebP | 1672×940 | 125,086 | `ffe15405633678a46810d23df6ef952c143bfe5ce9303d6a61ff51ef8503d721` |
| 試作 WebP | 720×940 | 138,102 | `21113173062906674862978deb622eda2d56d6919c3abf19f47c5532c494c23b` |

## 既存の Blender 素材

| 対象 | 判断 |
| --- | --- |
| [blender-world](../../blender-world/README.md) の Blender-Models.zip 収録表、[interiors.py](../../blender-world/room/interiors.py)、作業フォルダの前回試作 `edf7e9f7f` | 立て看板、カウンター、ランプ、カメラが旧絵と異なる。造形・色は流用せず、前回の本編撮影手順と比較用の枠だけ再利用した |
| [Shop-Parts.zip の照明](../../blender-world/shops/README.md)、[店内の発光](../../../remake/js/looks/vertical/shop-lights.js) | 追加版の opal 5 点が旧絵のモザイクと合わない。重ねると二重になるため除外 |
| [parts](../../blender-world/parts/README.md)、personal、places、motion、blender-rigs、hagal-bases、axe-lane、rokuro-blender | 部分合成、私物、看板、演出、機材、斧投げ、陶芸用。旧絵の客席に対応する形状がない |
| [接写](../../../remake/js/looks/vertical/object-cuts.js)、[演出](../../../remake/js/core/atelier.js)、[店番](../../../remake/js/looks/vertical/floor-scene.js) | 炭や手元のカット、段階点灯、店番用の正方形の背景は表示先が異なるため対象外 |

## 店舗の棚卸し

台帳 183 件から店舗の客席・接客空間を `place` で抽出。[日常](../../../remake/js/daily/spots.js)、[柚ヶ谷](../../../remake/js/chapters/ch2-city-data.js)、[東京](../../../remake/js/chapters/ch3-tokyo-daily.js)、[第 5 章](../../../remake/js/chapters/ch5-shops.js)、[縦の店内小物](../../../remake/js/looks/vertical/shop-details.js)と照合した。昼夜・天候を含む台帳上の候補は 48 件、異なる画像は 46 点。tonari 無印と昼、C.STATION 昼とロビーがそれぞれ同一。実際の縦版の枚数は重ね絵や共用の有無で異なる。

| 区分 | 件数 | place |
| --- | ---: | --- |
| tonari | 5 | tonari_inside |
| 店舗とラウンジ | 28 | kemurikusa、eden_shop、peppermint、c_station、c_station_lobby、ageha_shop、ch2_ageha_entry、ch2_kumicho_entry、ch2_rei_entry、ch2_ageha_closed、yuzugaya_c_station、hideaway、mukai_shop、steve_shop、volk_shop、yohaku_shop、dubai_alley_cafe、dubai_cafe、dubai_cafe_salim、longlong_shop |
| 物販 | 5 | shop、fookah_showroom、fookah_tokyo、fookah_dubai、yuzugaya_shop |
| 飲食・遊技・工房 | 10 | cafe、ramen_counter、ageha_cafe、axe_lounge、yuzugaya_trpg、club_seam、kumogama_studio |

旧名 eden と ryuji_shop は解決先で数えた。店頭、屋外、裏口、階段、物置、大会、研究室、接写、ミニゲーム専用の画面を店内全景と分けた。別店舗は現行画風の参照と台帳照合のみ。

<details>
<summary>台帳 ID ごとの状態</summary>

| 台帳 ID | 状態 |
| --- | --- |
| `bg_tonari_inside.png` | 昼と同一素材。独立した場面は未着手 |
| `bg_tonari_inside_day.png` | 完了（試作） |
| `bg_tonari_inside_night.png` | 未着手 |
| `bg_tonari_inside_overcast_day.png` | 未着手 |
| `bg_tonari_inside_overcast_night.png` | 未着手 |
| `kemurikusa.png` | 未着手 |
| `bg_eden_shop.png` | 未着手 |
| `peppermint.png` | 未着手 |
| `bg_c_station_day.png` | 未着手 |
| `bg_c_station_night.png` | 未着手 |
| `bg_c_station_overcast_day.png` | 未着手 |
| `bg_c_station_overcast_night.png` | 未着手 |
| `bg_c_station_lobby.png` | 未着手 |
| `bg_ageha_shop.png` | 未着手 |
| `bg_ch2_ageha_entry.webp` | 未着手 |
| `bg_ch2_kumicho_entry.webp` | 未着手 |
| `bg_ch2_rei_entry.webp` | 未着手 |
| `bg_ch2_ageha_closed_night.png` | 未着手 |
| `bg_yuzugaya_c_station.webp` | 未着手 |
| `bg_yuzugaya_c_station_night.webp` | 未着手 |
| `bg_hideaway.png` | 未着手 |
| `bg_mukai_shop.png` | 未着手 |
| `bg_mukai_shop_day.png` | 未着手 |
| `bg_steve_shop.png` | 未着手 |
| `bg_steve_shop_day.png` | 未着手 |
| `bg_volk_shop.png` | 未着手 |
| `bg_volk_shop_day.png` | 未着手 |
| `bg_yohaku_shop.png` | 未着手 |
| `bg_yohaku_shop_day.png` | 未着手 |
| `bg_dubai_alley_cafe_night.png` | 未着手 |
| `bg_dubai_cafe_day.png` | 未着手 |
| `bg_dubai_cafe_salim_day.png` | 未着手 |
| `bg_longlong_shop.png` | 未着手 |
| `bg_shop.png` | 未着手 |
| `bg_fookah_showroom.png` | 未着手 |
| `bg_fookah_tokyo.png` | 未着手 |
| `bg_fookah_dubai.png` | 未着手 |
| `bg_yuzugaya_shop.webp` | 未着手 |
| `bg_cafe_day.png` | 未着手 |
| `bg_cafe_night.png` | 未着手 |
| `bg_cafe_overcast_day.png` | 未着手 |
| `bg_ramen_counter_night.png` | 未着手 |
| `bg_ageha_cafe_day.png` | 未着手 |
| `bg_axe_lounge_night.png` | 未着手 |
| `bg_yuzugaya_trpg.webp` | 未着手 |
| `bg_club_seam.png` | 未着手 |
| `bg_kumogama_studio_day.png` | 未着手 |
| `bg_kumogama_studio_night.png` | 未着手 |

</details>

## 終了前の自己監査

- [x] 今回の判定対象は tonari の通常昼 1 背景。直前のアニメ調の本編を正本にし、過去の試作と区別した。
- [x] 形状、色、明暗、小物の数、画風、容量を照合した。両画面サイズで並列比較、地の文、立ち絵の証拠にリンクした。比較画像から左右を切り出し、撮影結果と画素差 0 も確認した。
- [x] 手順書と生成コードがあり、.blend 単独でも同じ出力を再現した。保留は 0 件。
- [x] 制作資料のフォルダだけに追加した。元ファイルの削除、ゲームへの差し替え、他背景の制作、マージはしていない。全店舗の作業は未完了で、依頼者の OK まで進めない。
