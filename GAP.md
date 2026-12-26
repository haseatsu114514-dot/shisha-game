# 水煙前線　対策後の初回転送量順

[予算・各ラウンドと合計](STATE.md) ／ [上位5件と再訪の内訳](docs/qa/mobile-loading/after.csv) ／ [公開物の棚卸し](docs/qa/mobile-loading/report.md)。同じパスの受信量は合算。表は採用した対策後の初回 B の降順。

| 画面 | 初回 B | 基準比 B | 最大の転送 | 予算 |
|---|---:|---:|---|---|
| 制作試遊・開始 | 5,820,959 | -1,051,130 | `remake/js-0a25d4e/bundle/astra.js` 1,093,323 | 内 |
| タイトル | 5,511,747 | -5,591,952 | `assets/audio/bgm/title.mp3` 721,503 | 内 |
| 作業台・配合 | 5,265,161 | +0 | `assets/audio/craft/seam.mp3` 3,325,633 | 内 |
| 一台勝負 | 5,030,816 | +430 | `assets/audio/bgm/bgm_judging.bgm` 1,308,557 | 内 |
| 水煙VS・対戦相手選択 | 4,971,531 | -1,159,154 | `remake/js-0a25d4e/bundle/versus.js` 1,060,082 | 内 |
| 5章・商店街 | 4,137,030 | -1,435,703 | `assets/audio/bgm/tonari.mp3` 2,330,157 | 内 |
| 道具店・商品 | 3,995,631 | -1,875,003 | `assets/audio/bgm/kansetsu_shomei_to_black_coffee.bgm` 2,899,309 | 内 |
| 4章・ドバイ到着 | 3,641,547 | -3,160,019 | `assets/audio/bgm/bgm_dubai.mp3` 955,961 | 内 |
| 砂漠ライド | 3,524,385 | +447 | `assets/audio/bgm/bgm_sand_title.mp3` 2,133,100 | 内 |
| 2章・到着 | 2,446,768 | +0 | `assets/audio/bgm/bgm_yuzugaya.mp3` 1,237,050 | 内 |
| 水煙VS・タイトル | 2,384,067 | -1,745,622 | `remake/fonts/NotoSansJP-Core.woff2` 233,753 | 内 |
| 地図 | 2,295,941 | -4,061,719 | `remake/img/backgrounds/bg_osu_map_tall_station_rain_day.webp` 1,116,926 | 内 |
| tonari店内 | 2,261,610 | -1,025,740 | `assets/audio/bgm/tonari.mp3` 2,305,850 | 内 |
| シーンミックス診断 | 2,087,536 | +0 | `remake/fonts/NotoSansJP-Bold.woff2` 738,321 | 内 |
| 大会・4人入場 | 1,673,650 | +0 | `remake/img/ui/character_intros/graphic/master_hookah.webp` 603,931 | 内 |
| AXE・練習 | 1,611,133 | +83,892 | `remake/fonts/NotoSansJP-Bold.woff2` 738,321 | 内 |
| 道具店・来店会話 | 1,242,309 | +0 | `remake/img/ui/character_intros/graphic/bg_rio.webp` 350,511 | 内 |
| 道具店・機材 | 1,239,418 | -1,695,342 | `assets/audio/se/cue/chapter_call.wav` 344,274 | 内 |
| 一対一の対戦演出 | 931,051 | +0 | `assets/ui/store_logos/tonari.webp` 204,375 | 内 |
| ラクダレース | 763,813 | +18 | `remake/camel-astra/cover.webp` 248,729 | 内 |
| 1章・なる初対面 | 571,136 | +0 | `remake/img/backgrounds/kemurikusa.webp` 322,435 | 内 |
| 3章・準備 | 526,369 | -35,293 | `remake/img/backgrounds/bg_ch3_saku_video.webp` 175,241 | 内 |
| ギャラリー | 383,420 | -1,928,025 | `remake/img/backgrounds/bg_street_night.webp` 208,663 | 内 |
| メニュー・予定 | 303,639 | +50,052 | `remake/img/ui/neo/band-smoke.webp` 107,983 | 内 |
| LIME | 183,840 | +0 | `assets/ui/lime/naru-baking.png` 105,042 | 内 |
| 持ち物 | 182,029 | +0 | `remake/img/ui/scene_props/shisha_home_pro.webp` 65,204 | 内 |
| 装備・ボウル選択 | 97,432 | +0 | `remake/img/ui/making/bowl_empty_phunnel.webp` 30,800 | 内 |
| 絆 | 92,797 | +0 | `remake/img/ui/face_icons/new/face_naru.webp` 31,734 | 内 |
| ステータス | 85,319 | +0 | `remake/img/ui/conversation_cutin/hajime_resolve.webp` 70,108 | 内 |
| 設定 | 26,046 | +0 | `remake/img/ui/paper/panel.webp` 26,046 | 内 |

### 残る大容量ファイルと判断

- 配信のみの原画・同一物は111件除外。立ち絵・背景など残る同一画像100組には別の場面名で呼ぶ用途がある。ファイル名を動的に組み立てるものは、文字列検索だけで未使用と決めない。
- 残る上位の曲・現在表示している背景や立ち絵・作業台の図版・遊びに必要なコードは維持。音楽は再生区間やキャッシュの挙動で転送が変動する。タイトル・VS選択曲は元の録音から必要な区間だけ取得する。
- **判断待ち**　絵の縮小や再圧縮、音源の差し替えは実施しない。採用物の比較漏れはない。
- **保留**　VS選択の自動操作を含む時間は初回7,480 ms・再訪5,243 ms。表示時間の超過が残るため、自動操作込みの数値は保留。採用値は基準版と同じく画面内計時の中央値（STATEのR15）。
- **保留**　フレーバー診断の外部商品写真3件は接続先制限。表示される代替名と取得済みの通信だけを記録した。

# 水煙前線　読み込み改善の優先順位

基準版 `0a25d4e3c4`、予算は [STATE.md](STATE.md) の R0 固定表。公開物と各プレイ時の転送量は別指標として扱う。

1. 公開容量は原画と表示用画像の二重配信を確認する。特に縦地図の昼夜原画、ラクダ、砂漠の原画を先に調べる。
2. 通信量の最大はタイトル。章再開・ギャラリー・店でも共通する効果音の一括取得と後で使う書体の取得時機を調べる。
3. 制作試遊の起動 JS、VS の未開始の対戦コード、店の下方にある商品の絵、地図の未選択の店とスロット用の絵を見直す。
4. 実際に再生する音楽と表示する絵は原本を守る。転送量の上位でも安易に低ビットレート化・縮小はしない。

## R0　初回転送量の降順、単位 B

同じパスの複数リクエストは合算した。上位は初回と再訪で各5件まで。末尾の外部写真ありの診断だけ参考値。

| 場面 | 初回合計 | 初回上位 | 再訪合計 | 再訪上位 |
|---|---:|---|---:|---|
| タイトル | 11,103,699 | `assets/audio/bgm/title.mp3` 2,293,508<br>`remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/js-0a25d4e/bundle/main.js` 377,847<br>`assets/audio/se/cue/chapter_call.wav` 344,274 | 1,898,124 | `assets/audio/bgm/title.mp3` 1,891,092<br>`remake/cloud-save-config.json` 475<br>`remake/build.json` 363<br>`remake/data/manifest.json` 163<br>`data/characters.json` 163 |
| 制作試遊・開始 | 6,872,089 | `remake/js-0a25d4e/bundle/astra.js` 2,148,937<br>`remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/fonts/NotoSansJP-Core.woff2` 233,753<br>`remake/img/ui/making/astra-start.webp` 215,603<br>`remake/img/ui/making/bench_base.webp` 210,513 | 363 | `remake/build.json` 363 |
| 4章・ドバイ到着 | 6,801,566 | `assets/audio/bgm/tonari.mp3` 2,305,850<br>`assets/audio/bgm/bgm_dubai.mp3` 955,961<br>`assets/audio/se/cue/chapter_call.wav` 344,274<br>`remake/img/backgrounds/bg_dubai_airport_day.webp` 302,595<br>`remake/img/cgs/portrait/cg_ch4_dubai_arrival.webp` 281,363 | 3,295,118 | `assets/audio/bgm/tonari.mp3` 2,305,850<br>`assets/audio/bgm/bgm_dubai.mp3` 986,497<br>`data/dialogue/ch4_main.json` 163<br>`data/dialogue/ch4_spots.json` 163<br>`data/dialogue/ch4_arrival_daily.json` 163 |
| 地図 | 6,357,660 | `remake/img/backgrounds/bg_osu_map_tall_station_rain_day.webp` 1,116,926<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/img/ui/pakki-slot/symbols-premium.webp` 563,473<br>`remake/img/backgrounds/bg_kannon_rain_day.webp` 381,461<br>`remake/img/ui/chapters/ch1-title-square.webp` 328,629 | 0 | 0 B |
| 水煙VS・対戦相手選択 | 6,130,685 | `assets/audio/bgm/bgm_vs_select.mp3` 1,784,507<br>`remake/js-0a25d4e/bundle/versus.js` 1,058,555<br>`remake/fonts/NotoSansJP-Core.woff2` 233,753<br>`remake/img/ui/making/smoke_thick.webp` 226,513<br>`remake/img/ui/versus/wall-minto.webp` 180,725 | 1,828,974 | `assets/audio/bgm/bgm_vs_select.mp3` 1,784,507<br>`assets/audio/se/versus/lock.mp3` 18,773<br>`assets/audio/se/versus/pick.mp3` 10,709<br>`assets/audio/se/versus/confirm.mp3` 10,193<br>`assets/audio/se/versus/cursor.mp3` 4,429 |
| 道具店・商品 | 5,870,634 | `assets/audio/bgm/kansetsu_shomei_to_black_coffee.bgm` 2,899,309<br>`remake/img/shop/flavors.webp` 450,447<br>`remake/img/shop/character-flavors/sheet-nine.webp` 343,999<br>`remake/img/shop/character-flavors/sheet-three.webp` 307,013<br>`remake/img/shop/character-flavors/nightside-blast-mint.webp` 225,885 | 0 | 0 B |
| 5章・商店街 | 5,572,733 | `assets/audio/bgm/tonari.mp3` 2,307,086<br>`assets/audio/se/cue/chapter_call.wav` 344,274<br>`remake/img/backgrounds/bg_street_day.webp` 246,465<br>`assets/audio/se/water_draw.wav` 176,728<br>`assets/audio/se/shop_bell.wav` 167,908 | 2,208,505 | `assets/audio/bgm/tonari.mp3` 2,207,853<br>`data/dialogue/ch5_main.json` 163<br>`data/dialogue/ending.json` 163<br>`data/dialogue/relationship_conflicts.json` 163<br>`data/dialogue/ch5_shops.json` 163 |
| 作業台・配合 | 5,265,161 | `assets/audio/craft/seam.mp3` 3,325,633<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/img/atelier/tonari-rain.webp` 160,487<br>`remake/img/backgrounds/bg_tonari_inside_overcast_day.webp` 109,395<br>`remake/img/ui/neo/band-smoke.webp` 107,983 | 50,496 | `remake/pwa-icon-512.png` 50,496 |
| 一台勝負 | 5,030,386 | `assets/audio/bgm/bgm_judging.bgm` 1,308,557<br>`remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/img/ui/title_arts/title_art_minto_01_cafe_welcome.webp` 408,445<br>`remake/img/ui/title_arts/title_art_samechan_05_rainy_splash.webp` 387,109 | 363 | `remake/build.json` 363 |
| 水煙VS・タイトル | 4,129,689 | `remake/js-0a25d4e/bundle/versus.js` 1,058,555<br>`remake/fonts/NotoSansJP-Core.woff2` 233,753<br>`remake/img/ui/making/smoke_thick.webp` 226,513<br>`remake/img/ui/versus/wall-minto.webp` 180,725<br>`remake/img/ui/character_intros/graphic/ageha.webp` 168,277 | 14,985 | `assets/audio/se/versus/confirm.mp3` 10,193<br>`assets/audio/se/versus/cursor.mp3` 4,429<br>`remake/build.json` 363 |
| 砂漠ライド | 3,523,938 | `assets/audio/bgm/bgm_sand_title.mp3` 2,133,100<br>`remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/img/ui/sandboard_astra/dunes.webp` 223,489<br>`remake/img/sprites/character_variants/new/handdrawn/noor/chr_noor_normal.webp` 92,552<br>`remake/img/ui/conversation_cutin/hajime_resolve.webp` 70,108 | 2,133,100 | `assets/audio/bgm/bgm_sand_title.mp3` 2,133,100 |
| tonari店内 | 3,287,350 | `assets/audio/bgm/tonari.mp3` 2,305,850<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/img/atelier/tonari-rain.webp` 160,487<br>`remake/img/backgrounds/bg_tonari_inside_overcast_day.webp` 109,395<br>`remake/pwa-icon-512.png` 50,496 | 1,899,783 | `assets/audio/bgm/tonari.mp3` 1,899,783 |
| 道具店・機材 | 2,934,760 | `assets/audio/se/cue/chapter_call.wav` 344,274<br>`assets/audio/se/water_draw.wav` 176,728<br>`assets/audio/se/shop_bell.wav` 167,908<br>`assets/audio/se/cue/loading_ready.wav` 123,772<br>`assets/audio/se/water_loop.wav` 113,190 | 0 | 0 B |
| 2章・到着 | 2,446,768 | `assets/audio/bgm/bgm_yuzugaya.mp3` 1,237,050<br>`assets/backgrounds/bg_widehanga_map_day.webp` 720,209<br>`assets/backgrounds/bg_widehanga_station_day.webp` 379,193<br>`remake/pwa-icon-512.png` 50,496<br>`data/dialogue/ch2_deliveries.json` 14,967 | 1,237,539 | `assets/audio/bgm/bgm_yuzugaya.mp3` 1,237,050<br>`data/dialogue/ch2_city.json` 163<br>`data/dialogue/remake_ch2.json` 163<br>`data/dialogue/ch2_deliveries.json` 163 |
| ギャラリー | 2,311,445 | `remake/img/backgrounds/bg_street_night.webp` 208,663<br>`assets/audio/se/water_draw.wav` 176,728<br>`remake/img/backgrounds/bg_cafe_night.webp` 174,757<br>`assets/audio/se/shop_bell.wav` 167,908<br>`assets/audio/se/water_loop.wav` 113,190 | 0 | 0 B |
| シーンミックス診断 | 2,087,536 | `remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/fonts/NotoSansJP-Core.woff2` 233,753<br>`remake/img/backgrounds/bg_title.webp` 226,847<br>`remake/img/ui/neo/band-smoke.webp` 107,983 | 526 | `remake/build.json` 363<br>`data/recipes.json` 163 |
| 大会・4人入場 | 1,673,650 | `remake/img/ui/character_intros/graphic/master_hookah.webp` 603,931<br>`remake/img/ui/character_intros/graphic/sheikh.webp` 434,409<br>`assets/audio/se/versus/score-4.mp3` 194,016<br>`remake/img/backgrounds/bg_tournament_dubai_dusk.webp` 190,249<br>`assets/ui/store_logos/ch4-longlong.webp` 176,411 | 0 | 0 B |
| AXE・練習 | 1,527,241 | `remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/axe-rush/lane.webp` 535,115<br>`remake/axe-rush/arms.webp` 112,463<br>`remake/img/sprites/character_variants/new/hiyori/chr_hiyori_axe_normal.webp` 83,676<br>`remake/img/sprites/character_variants/new/hajime/chr_hajime_serious.webp` 72,598 | 0 | 0 B |
| 道具店・来店会話 | 1,242,309 | `remake/img/ui/character_intros/graphic/bg_rio.webp` 350,511<br>`remake/fonts/NotoSansJP-Intro.woff2` 304,429<br>`remake/img/atelier/tonari-day.webp` 163,271<br>`remake/img/backgrounds/bg_shop.webp` 163,171<br>`remake/img/ui/character_intros/graphic/rio.webp` 138,233 | 0 | 0 B |
| 一対一の対戦演出 | 931,051 | `assets/ui/store_logos/tonari.webp` 204,375<br>`assets/audio/se/versus/score-duel.mp3` 199,493<br>`remake/img/ui/character_intros/graphic/naru.webp` 112,123<br>`remake/img/ui/character_intros/graphic/hajime.webp` 97,276<br>`remake/pwa-icon-512.png` 50,496 | 0 | 0 B |
| ラクダレース | 763,795 | `remake/camel-astra/cover.webp` 248,729<br>`remake/camel-astra/sunset.webp` 138,553<br>`remake/camel-astra/title.webp` 94,750<br>`remake/camel-astra/suv.webp` 86,386<br>`remake/img/sprites/character_variants/new/handdrawn/faris/chr_faris_smile.webp` 84,146 | 0 | 0 B |
| 1章・なる初対面 | 571,136 | `remake/img/backgrounds/kemurikusa.webp` 322,435<br>`remake/img/sprites/character_variants/new/handdrawn/naru/chr_naru_normal.webp` 97,840<br>`remake/img/sprites/character_variants/new/handdrawn/naru/chr_naru_smile.webp` 92,864<br>`remake/pwa-icon-512.png` 50,496<br>`remake/img/atelier/lamps/tungsten.webp` 7,501 | 0 | 0 B |
| 3章・準備 | 561,662 | `remake/img/backgrounds/bg_ch3_saku_video.webp` 175,241<br>`assets/audio/bgm/tonari.mp3` 98,596<br>`remake/pwa-icon-512.png` 50,496<br>`data/dialogue/ch3_rivals.json` 28,933<br>`data/dialogue/ch3_main.json` 25,912 | 61,878 | `assets/audio/bgm/tonari.mp3` 59,596<br>`data/story_routes.json` 163<br>`data/dialogue/ch3_prologue.json` 163<br>`data/dialogue/ch3_main.json` 163<br>`data/dialogue/ch3_double_apple.json` 163 |
| メニュー・予定 | 253,587 | `remake/img/ui/neo/band-smoke.webp` 107,983<br>`remake/img/sprites/character_variants/new/hajime/chr_hajime_excited.webp` 81,840<br>`remake/img/atelier/journal.webp` 57,866<br>`remake/img/ui/menu-notebook/shisha.webp` 4,029<br>`remake/img/ui/menu-notebook/agenda.webp` 1,869 | 0 | 0 B |
| LIME | 183,840 | `assets/ui/lime/naru-baking.png` 105,042<br>`assets/ui/lime/adam-double-apple.png` 78,798 | 0 | 0 B |
| 持ち物 | 182,029 | `remake/img/ui/scene_props/shisha_home_pro.webp` 65,204<br>`remake/img/atelier/equipment.webp` 41,238<br>`remake/img/shop/equipment-v2/flat_charcoal.webp` 33,460<br>`remake/img/shop/equipment-v2/lotos_hagal.webp` 25,574<br>`remake/img/ui/making/bowl_empty_silicone.webp` 13,988 | 0 | 0 B |
| 装備・ボウル選択 | 97,432 | `remake/img/ui/making/bowl_empty_phunnel.webp` 30,800<br>`remake/img/ui/making/bowl_empty_clay.webp` 26,388<br>`remake/img/mouthpieces/bond_minto_a.webp` 20,546<br>`remake/img/shop/equipment-v2/silicone_bowl_seikan.webp` 19,698 | 0 | 0 B |
| 絆 | 92,797 | `remake/img/ui/face_icons/new/face_naru.webp` 31,734<br>`remake/img/ui/face_icons/new/face_adam.webp` 29,046<br>`remake/img/ui/face_icons/new/face_tsumugi.webp` 11,924<br>`remake/img/ui/face_icons/new/face_minto.webp` 10,290<br>`remake/img/ui/face_icons/new/face_rio.webp` 9,803 | 0 | 0 B |
| ステータス | 85,319 | `remake/img/ui/conversation_cutin/hajime_resolve.webp` 70,108<br>`remake/img/ui/growth_board/hidane_body.webp` 11,344<br>`remake/img/ui/growth_board/icons/skill_K04.webp` 3,867 | 0 | 0 B |
| 設定 | 26,046 | `remake/img/ui/paper/panel.webp` 26,046 | 0 | 0 B |
| フレーバー診断（参考） | 2,057,973 | `remake/fonts/NotoSansJP-Bold.woff2` 738,321<br>`remake/fonts/ZenOldMincho-Name-Bold.woff2` 654,429<br>`remake/fonts/NotoSansJP-Core.woff2` 233,753<br>`remake/img/backgrounds/bg_title.webp` 226,847<br>`remake/img/ui/neo/band-smoke.webp` 107,983 | 363 | `remake/build.json` 363 |

---

# 斧投げ Bar の縦画面比較

対象は main 63d81f8 の本編 /remake/?look=vertical。旧単体版は別実装。比較は Google Play の公開画面で行った。操作の遅延や演出時間はストア画像からは測れないため、以下の操作基準は本作で検証する。

- [Archery Battle 3D](https://play.google.com/store/apps/details?id=com.cg.archery&hl=en) の画像2・4は得点と残りラウンドを上辺に固定し、狙う場所と手元を空けている。画像5では獲得物、進捗、解放を明度と大きさで区別。達成したものと次の目標を一緒に見せる。
- [The Archers 2](https://play.google.com/store/apps/details?id=com.byv.TheArchers2&hl=en) の画像2は指と軌跡だけで操作を示し、画像5では着弾地点に光を集中。説明を読み進める画面を増やさず、入力に合わせて次の操作を示す。
- 本作でも構える→横→縦でボタンの動詞と的の針が切り替わり、着弾でブルの帯が出る。ここは維持。追加の確認タップや待ち時間を設けずに報いる。

## 改修前の差分
390×844、before0.png、beforeend.png。6・2・6点で A。初投でブル達成、合計12点を最終投で達成したが、どちらも投げた直後はランクの案内のみ。

- [x] P1 G1 達成した投で目標名と達成を伝える。同じ達成を再通知しない。
- [x] P1 G2 称号が平均点と同じ重さ。結果にランクと称号をまとめ、獲得の瞬間を作る。
- [x] P1 G3 何件達成したか数え直す必要がある。未達の横棒も判別しづらい。
- [x] P1 G4 結果で次のランクに必要な点数が消える。最高ランクは達成済みと示す。
- [x] P2 G5 投ごとの数字が裸で並び、得点履歴と分かりにくい。10投でも収める。
- [x] P1 G6 basereward.png で確定後の成績通知が顔に重なる。店内で記録と再挑戦の条件を確認できるようにする。

## R1 検品から
- [x] G7 「中止」では投げ直しと成績の破棄を区別しにくい。
- [x] G8 初投の達成時に次ランクまでの差が消える。短い目標名と併記する。
- [x] G9 未達の文字が白く、達成より強く見える。
- [x] G10 320×568では結果の高さに余裕がない。称号・達成行を保ちつつ間隔を詰める。

## R2 検品から
- [x] G11 「達成！ Bまであと4点」はランク達成と誤読できる。達成ラベルに対象を含める。
- [x] G12 店の成績欄でランクの文字が単独。点と組にして読む形にする。
- [x] G13 初回の記録確定と更新の区別が弱い。確定した事実と更新を明示する。
- [x] G14 結果で未達の目標にどの程度届いていたか不明。回数・合計点の目標は進捗を残す。
- [x] G15 全達成も通常の集計と同じ配色。全達成だけ見出しを強調する。

## R3 検品から
- [x] G16 10投の段解放が別のボーナス演出と同時に流れる。解放を参加券の下に残し、読み逃しを防ぐ。
- [x] G17 10投と3投の記録が同じ文頭。新しく確定した種目を明示する。
- [x] G18 店内の達成数「達成 2/3」は何を達成したか曖昧。結果と同じ名称に揃える。
- [x] G19 一投のレッスンと対戦には個人記録がなく、破棄の文言が合わない。従来の中止を維持する。
- [x] G20 10投の数字が等間隔で前後半の切れ目を読みにくい。5投ずつ分ける。

## R4 検品から
- [x] G21 経験値の帯が一時的に顔を覆う。390×844 の店内で顔と台詞の間に寄せる。
- [x] G22 解放と記録の行が同色。中級解放を金で優先表示する。
- [x] G23 省略した「更新！」では自己ベストの更新と分からない。
- [x] G24 確定行の括弧内にランクだけ残る。点とランクを一組で示す。
- [x] G25 店の結果に約物が多い。情報ごとに間隔を取り、小画面で折り返さないか再点検する。

## R5 検品から
- [x] G26 達人の認定通知が顔を隠す。斧投げの達人だけ店の成績欄で伝える。
- [x] G27 認定が数秒で消え、記録を開かないと確認できない。
- [x] G28 達人に近づいた回数も同様に消える。Aを取った時の進み具合を示す。
- [x] G29 解放と認定を別の場所に探しに行く必要がある。同じ行で読み取れるようにする。
- [x] G30 更新時の種目が省略される。更新と種目を一緒に示す。

## R6 の後の投擲レビュー（390×844）
実際の通常投を撮影し、16ms刻みで振りかぶりから着弾までを照合。前回の画面と得点の評価とは別に、投げる感覚の軽さを重点的に改善する。

- [x] G31 頭上で刃が見切れる。上に振ったときの視点と斧の軌道を合わせる。
- [x] G32 振りかぶりから振り下ろしまでが軽い。重い斧頭が手首の後を追うように溜めと加速をつける。
- [x] G33 振り抜いた腕が空中で透ける。指を開いてから画面外に抜けるまで実体を保つ。
- [x] G34 通常投の飛行が216msで回転を追いづらい。離手と刺さる位置を固定して飛行を見せる。
- [x] G35 着弾の軽さを、刃が食い込んで止まる動き・柄の反動・風と木の音で改善する。

## R7 の後の投擲レビュー
- [x] G36 振りかぶると背景に対して的だけが下がり、着弾時にも揺れる。プレイヤーが狙い始めてから得点が出るまで的の位置と大きさを固定し、腕の振りと刺さった柄の反動で重さを出す。

## R8 の後の着弾レビュー
- [x] G37 着弾から32msでブルの高音が重なり、木が鳴る音が埋もれる。刃が繊維を裂く音と板の低い響きを重ね、得点音まで間を空ける。
- [x] G38 刺さった瞬間は木片も静止し、得点の帯が先に出る。命中と同時に木片を飛ばし、刃の位置を保ったまま柄が振れてから得点を見せる。

## R9 の後の着弾レビュー
- [x] G39 まだ着弾が軽く、木の響きより得点の高音が残る。低く響く打撃と繊維が裂ける音を重ね、得点と連続命中の電子音を外す。低域を削った試聴でも衝撃が残るようにする。
- [x] G40 共通ステージの高さが未指定のとき、投げた後の「次の一投へ」が画面外へ出る。ステージの実寸を既定値に使い、照準からスワイプへ移っても的の位置と大きさが変わらないことを既存の検査で確認する。

## R10 の後の飛行レビュー
- [x] G41 手を離れると斧頭がすぐ的の中央近くに出て、柄だけが回って見える。離手位置・重心・奥行きと影を調整し、着弾まで鉄の塊が移動する様子を見せる。風切り音を離手と半回転に合わせる。
- [x] G42 小さな的の右下をタップする検査が、狙い始める前に青を宣言してしまう。検査では中央をタップし、実際の青の判定は維持する。

## R11 の後の投げ心地
- [x] G43 短くゆっくり投げても同じ距離を飛ぶ。指の移動量と速さで届くかを判定し、弱いときは的の手前で斧頭から落とす。投げる前に必要な動きを知らせ、触れただけなら投数を使わない。
- [x] G44 手を離れる瞬間と当たった瞬間の手応えがない。対応スマホでは離手と衝突で振動を変える。床では斧頭と柄が順に跳ねる動きと音を合わせる。

## R12 の後のキルショット
- [x] G45 キルショットの特別感が着弾まで出ない。宣言先の7・8点が確定した投げに限り、離手後の緩急と青い軌跡、着弾時の衝撃波で見せる。的は固定し、外れや手前で落ちる投げと区別する。

## 水煙VS・対戦の審査員
- [x] V1 特別席の抽選・専用採点・段階別の講評と攻略表示。
- [x] V2 常連の影絵・好み・開票のひとこと。合言葉の席を同期する。
- [x] V3 縦390×844での対戦、出現率と勝率・平均点の検証、既存回帰。
- [x] V4 欠点探しで、黒一色のフィルターに低音の鉄のヘッドホンが埋まる、通常のB席と特別席の違いが音声読み上げでは分からない、等分だけに注目すると他の二票を落としやすい、の3点を再検証。
- [x] V5 低得点でも票が入るのに「失格」と言う矛盾を「大減点」に修正。旧版の投票理由と勝敗を比較。
- [x] V6 半分先生をレア枠に変更し、好み以外の大幅減点、表示、開票、対策と勝率を再確認。
