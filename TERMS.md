# 本編・水煙VS 表記点検

前回（#6327）の保留5件を `d1eac0563` で再確認した。店名の記録を1か所直し、残る4件は既存の使い分けを確認した。**要判断は残り0件**。

## 明確な修正（累計3語・4か所）

| 対象 | 変更前 → 変更後 | 場所 | 根拠 |
|---|---|---|---|
| みんとの店 | ぺぱーみんと → PEPPERMINT | data/dialogue/ending.json:1644 | 話者なしの結末の地の文。#1251 の英字方針、data/characters.json:156 の所属。 |
| みんとの肩書き | ぺぱーみんと → PEPPERMINT | remake/js/minigames/ichidai-cards.js:52 | 「一台勝負」の紹介。#1350 と data/characters.json:186 の登場肩書き、水煙VSの remake/js/versus/rules.js:109 に合わせた。 |
| 博士の研究所の説明 | シーシャ9000 → SHISHA-9000 | remake/js/chapters/ch5-daily.js:89 | data/characters.json:206 と同ファイル102行の対戦相手名。初期値のみで、地図では103行の期限案内が優先される。 |
| ヴォルクの最初の店（今回） | ナイトサイド → NIGHTSIDE | data/relationship_digests.json:1635 | 「夜の側の店」の話題欄。元の店名は brand/character_profiles.md:214 と data/dialogue/ch3_volk.json:1213 で英字。#1251 に沿って店名だけを修正した。 |

「ぺぱーみんと」は仮名で書くときの正形。台詞（data/dialogue/ch2_city_guests.json:20、bond_after.json:767）、本人の私信（remake/data/casual_lime.json:118）、設定解説（data/characters.json:158,177）は残した。ペパーミントシェークは別の商品（data/flavors.json:1128）。水煙VS側の置換は0件。

## 確定した読み（変更なし）

主人公は **逢縁（あぶち）はじめ**。オーナーに再確認し、NM12（#5854）の決定を維持する。人物名と登場時のルビ（data/characters.json:5,27）は、テストの期待値（remake/test/intro_cutin.mjs:106–108）と一致している。

## 前回の保留5件をどう扱ったか

| 対象 | 結論 | 場所と根拠 |
|---|---|---|
| NIGHTSIDE／ナイトサイド | 「交流の記録」の店名だけを英字に修正。はじめの発話、メーカーの和名、商品名は維持。 | data/dialogue/ch3_volk.json:1213,1223 では店主の命名と聞き返す発話が並ぶ。docs/dialogue-selection/coverage/01.md:1042 と 02.md:1042 が両表記の使い分けを確認。data/flavors.json:619,623 でも商品名はカナ、メーカーの説明は英字。 |
| 祝札のぺぱーみんと／PEPPERMINT | 「祝開店 ぺぱーみんと」は札に書かれた文字の引用なので維持。 | data/dialogue/samechan.json:1785 は docs/owner_requests.md の REL03 と一致。docs/dialogue-selection/coverage/03.md:803 に署名は仕様と明記。 |
| ダ・シルヴァ太陽／ダ・シルヴァ・太陽 | 通常の短名は「ダ・シルヴァ太陽」。初登場時は本名からエンリケを省いた「ダ・シルヴァ・太陽」。 | data/characters.json:850,872 と #2626。通常の審査員名は remake/test/browser/ch4_full_flow.mjs:613、登場時は remake/test/intro_cutin.mjs:164 でそれぞれ固定。 |
| ハガル／ボウル | 同じ器の呼び名。シリコンボウル、80beatハガルなどの商品名と、水煙VSの項目「ハガル」を維持。 | docs/shisha_reference.md:9、data/equipment.json:7,20。remake/js/looks/vertical/craft/pack.js:27 で「ボウルとも呼ぶ」と説明。remake/js/versus/duel-result.js:172,234 も両方の語尾に対応。 |
| アルミ／フォイル | 同じシートを指す。工程名「アルミ穴あけ」と台本の「フォイル」を維持。 | #6099 に「アルミ（フォイル）」と明記。#4471 で「ホイル」を「フォイル」に修正済み。remake/js/craft/session.js:75、data/dialogue/ch1_tournament.json:1925、data/dialogue/ch5_shops.json:240,242,320,321,331,345。 |

## 明確な使い分け（変更なし）

- 店名は EDEN、KEMURIYA、MELTY PUFF、SHISHARK。「エデンの園」は言葉遊び、「ケムリヤさん」「メルティパフ」は発話。「シーシャーク」は読みの説明（data/dialogue/samechan.json:145）。Железный Дым／鉄の煙は正式名と和名（data/characters.json:322）。
- tonari／TONARI、mukai／MUKAI は店名と作業台ラベル。data/characters.json:10,891、remake/js/craft/worker.js:23、remake/js/chapters/ch3-service.js:17,23、remake/js/vn/conversation-preview.js:77、docs/dialogue-selection/coverage/07.md:220。王 煙楼／王煙楼も人物欄の姓と名の区切りと本文の違い。コロンブレ／コロちゃんは本名と愛称。SHISHA-9000 登場後の「9000」は略称（data/dialogue/ch5_main.json:2246,2317,2937 など）。
- BLUE HAYVEN は缶の英字（#6040、docs/owner_requests.md の AIU42）。本文に BLUE HAVEN の誤記なし。表示名ブルーヘイヴン、内部ID blue_haven は data/flavors.json:2491–2496 のまま。アルファヘブンは旧入力の変換式だけ（remake/js/daily/shop-display.js:4）。出力はアルファーヘブン。
- 水煙VS／シーシャバーサスは題名と読み。熱管理器／HMD／ヒートマネジメントシステムは説明・略称・正式名。吸い感は採点欄、吸い心地は講評や独白（remake/js/versus/duel-result.js:115,120,126、script.js:117）。ホオジロは札の名前、ホホジロは映画題名「空飛ぶホホジロ」で別の引用。
- LIME（アプリ）とライム（果物）、ムカイさん（人）と mukai（店）、アフサールとフラグ名中の afsahr は一括置換しない。

## 走査・検証記録

### 保留5件の再点検（基準 `d1eac0563`）

- 前回と同じ範囲の1,662ファイル、633,150行を再走査し、下の索引を更新。対象の5組について台本・UI・説明文を既存の決定と照合した。
- 置換前に remake/test/ 全体で「ナイトサイド」「NIGHTSIDE」と要約の前後の文を grep。旧文を固定する期待値はない。変更は「夜の側の店」の talk 内1語のみ。台詞・内部ID・保存データ・テストは変更なし。
- 交流の記録514件を変更前と照合し、上記1語のみの差分と確認。索引の1,745か所も元ファイルの行と照合した。
- Node 11本合格（relationship_digests、relationship_memory_coverage、affection_fill、data_loading、ch3_aftermath、ch3_deliveries、shop_tokyo_nightside、flavor_data_contract、versus_duel、text_of_br、text_wrap 38,834件）。Python 5本合格（check_story_canon、check_char_consistency、check_legacy_terms、check_typo_regressions、lint_dialogue）。台詞 ERROR 0、WARN 220。
- Chromium 縦390×844・320×568で「夜の側の店」を開き、店名が一行に収まり、話題が2行で読めることと一覧へ戻る操作を確認。remake/test/browser/relationship_digests.mjs はローカルに不足していた画像を取得して失敗分を再実行し、全9ケース合格。

### 初回（#6327、基準 `57a103f`）

- Git 管理の data/ と remake/ の JSON・JS・MJS・HTML・CSS・webmanifest・SVG・テキスト資料（md、txt、csv）計1,661ファイル、631,959行を走査。remake の test、tools、vendor、fonts は本文集計外。プレビュー、台本、説明、代替テキスト、VSの共有文も含む。画像に焼き込まれた字・音声は対象外。
- 人物・所属・商品・機材の正本、英字の大小・空白・記号、仮名と長音、カタカナ語の1字違い、旧名・既知誤字を照合。候補は話者・用途と決定履歴で判定。全ファイルの機械走査であり、全場面の実機通読ではない。
- 置換前に remake/test/ 全体を grep。旧店名の一致はコメント、シーシャ9000 は rival_battle.mjs:36 の失敗時メッセージ。肩書き・結末・研究所の旧文を固定する期待値なし。置換後に3ファイルを基準版に指定の置換だけ適用した結果と照合し、全JSON・webmanifestを再解析。
- Node 28本合格。remake/test/ の text_wrap（38,821件）、text_of_br、versus_duel、ch5_*.mjs 16本、ichidai_*.mjs 4本、flavor_data_contract、shop_display_775、story_routes、rival_battle、lime_names。VM が必要な4本は --experimental-vm-modules で再実行。ichidai_duel はカード画像を取得して再実行。
- Python 7本合格。tools/ の check_legacy_terms、check_char_consistency、check_story_canon、check_dialogue_links、check_speakers、check_typo_regressions、lint_dialogue。人物・設定検査は brand/ を取得して再実行。台詞 ERROR 0、WARN 222。tidy_dialogue_text.py --dry-run の候補131行と警告は変更前の出力と一致。句読点の自動整形は未適用。
- Chromium 縦390×844・320×568。ichidai.html?look=vertical&hero=minto&foe=adam で対戦開始、肩書き一行とスキップ操作を確認。結末は組版と台本の検査、研究所は第5章の回帰で確認。

## 出現箇所索引

修正後のファイルと行。各表記の文字列を含む行を列挙し、同一行の重複はまとめた。行頭コメント、設定専用の comment・setting・下線始まりのキー行を除く。参照資料・行末コメントや部分一致も含むため、画面での表示回数ではない。修正前の行番号は冒頭の表と同じ。

### 人名・読み

<details>
<summary>あぶち（2行）</summary>

- `data/characters.json:5,27`

</details>

<details>
<summary>SHISHA-9000（23行）</summary>

- `data/characters.json:206,685,823`
- `data/dialogue/ch5_main.json:2246,5257`
- `data/dialogue/chapter_poems.json:157`
- `remake/img/ui/character_intros/crests/shisha_9000.svg:2`
- `remake/js/chapters/ch5-daily.js:89,102`
- `remake/js/chapters/ch5.js:68,414,625,893`
- `remake/js/core/loading-comics.js:779,781,782,794,795,1341,1342`
- `remake/js/looks/vertical/duel-card.js:40`
- `remake/js/scenes/result.js:75`
- `remake/previews/portrait-stage/stills.mjs:37`

</details>

<details>
<summary>ダ・シルヴァ太陽（7行）</summary>

- `data/characters.json:850`
- `data/dialogue/growth_lessons.json:1656`
- `remake/img/ui/character_intros/crests/da_silva.svg:2`
- `remake/js/chapters/ch4-standings.js:16`
- `remake/js/core/awards-data.js:87`
- `remake/js/judge-introduction-preview.js:19`
- `remake/js/minigames/ichidai-data.js:121`

</details>

<details>
<summary>ダ・シルヴァ・太陽（2行）</summary>

- `data/characters.json:850,872`

</details>

<details>
<summary>王 煙楼（7行）</summary>

- `data/characters.json:417`
- `remake/js/chapters/battle-versus.js:41`
- `remake/js/chapters/ch4-standings.js:15`
- `remake/js/chapters/tournament-entrance.js:40`
- `remake/js/looks/vertical/duel-card.js:63`
- `remake/js/scenes/rule-sheet.js:150,151`

</details>

<details>
<summary>王煙楼（191行）</summary>

- `data/characters.json:440`
- `data/dialogue/bond_after.json:1644,1656,1670,1681,1722`
- `data/dialogue/ch2_city.json:852`
- `data/dialogue/ch4_dubai_daily.json:507`
- `data/dialogue/ch4_longlong.json:38,67,110,187,194,220,270,290,360,376,406,466,541,566,586,718,763,828,833,863,873,918,934,949,993,1023,1043,1090,1128,1138,1158,1169,1189,1194,1199,1220,1256,1276,1322,1367,1469,1514,1542,1585,1589,1629,1639,1653,1668,1743,1785,1798,1807,1811,1819,1859,1898,1905,1916`
- `data/dialogue/ch4_main.json:1210,1276,1306,1328,1362,1431,1582,1587,1629,1705,1758,1892,1902,2007,2198,2261,2346,2351,2366,2575,3359`
- `data/dialogue/ch4_morning.json:123,150`
- `data/dialogue/ch5_main.json:665,4470,4505,4549,4554,4564,4586,4596,4626,4651,5545`
- `data/dialogue/ch5_shops.json:1453,1464,1486,1508,1519,1636,1639,1646,1681`
- `data/dialogue/ending.json:1866`
- `data/dialogue/growth_lessons.json:1741,1771`
- `data/dialogue/mix_ideas.json:1597`
- `data/dialogue/roaming_guests.json:6696,6706,6723,6743,6785,6874,6911,6982,7009,7031,7061,7066,7076`
- `data/dialogue/visit_chains.json:3603,3623,3628,3633,3638,3678,3783,3818,3905,3930,3972,4000,4008,5300,5375,5414,5422,5455,5472,5492,5507,5512,5542,5552,5651,5691`
- `data/equipment.json:626,632`
- `data/lime_messages.json:3978`
- `data/relationship_digests.json:1764,1783,1793,2639,2640,2641,2657,2684,2693,2702,2711`
- `data/relationship_memories.json:319`
- `remake/README.md:50`
- `remake/data/broadcast.json:731,737`
- `remake/data/friends.json:2696`
- `remake/img/ui/character_intros/crests/master_hookah.svg:2`
- `remake/js/chapters/ch4-dubai-daily.js:231`
- `remake/js/chapters/ch5-progress.js:64`
- `remake/js/chapters/ch5-shops.js:339`
- `remake/js/core/awards-data.js:87`
- `remake/js/core/carry.js:393,593`
- `remake/js/core/growth-board-data.js:302`
- `remake/js/core/loading-comics.js:349,351,352,1261,1263,1264`
- `remake/js/core/purikura-character-stamps.js:240,246`
- `remake/js/daily/floor-venues.js:282`
- `remake/js/daily/relationship-status.js:166`
- `remake/previews/portrait-stage/stills.mjs:51`

</details>

<details>
<summary>コロンブレ（10行）</summary>

- `data/characters.json:1374,1384`
- `data/dialogue/ch2_main.json:1939,1944`
- `data/dialogue/samechan.json:93,541`
- `data/relationship_digests.json:958,968,978`
- `remake/js/core/tool-skins.js:165`

</details>

<details>
<summary>コロちゃん（293行）</summary>

- `data/characters.json:1374`
- `data/dialogue/bond_after.json:949,960,962,987,992`
- `data/dialogue/ch2_home.json:3129,3159,3659,3801,4839,5241`
- `data/dialogue/ch2_main.json:1904,1934`
- `data/dialogue/ch2_tournament.json:396,401,426`
- `data/dialogue/ch3_ch4_home.json:231,532,552`
- `data/dialogue/ch3_home_calls.json:295`
- `data/dialogue/ch3_visits.json:447`
- `data/dialogue/ch4_beach.json:248,259,1295,1311`
- `data/dialogue/ch4_companion.json:1142,1147,1193`
- `data/dialogue/ch4_morning.json:826`
- `data/dialogue/ch4_tour.json:188,987`
- `data/dialogue/ch4_visitors.json:15,71,76,81`
- `data/dialogue/ch5_catering.json:2156`
- `data/dialogue/ch5_party.json:163,167,304,306,309`
- `data/dialogue/ch5_shops.json:865,868`
- `data/dialogue/confession.json:1268,1351,1390`
- `data/dialogue/ending.json:216,684,689,1943`
- `data/dialogue/growth_lessons.json:952`
- `data/dialogue/lover_events.json:4761,4851,4919,4968,5076,5107,5139,5170,5240,5256,5343,5364,5440`
- `data/dialogue/lover_strain.json:916,931,994,1060,1108,1565,1612`
- `data/dialogue/petit_shuraba.json:116,118,127,130,139,145`
- `data/dialogue/relationship_conflicts.json:775,824,1370,1381,1436,1825`
- `data/dialogue/roaming_guests.json:2814,3000,3056,3084`
- `data/dialogue/samechan.json:93,189,246,423,547,567,614,911,916,972,1035,1051,1069,1146,1227,1238,1437,1447,1506,1527,1621,1651,1679,1745,1831,2107,2150,2252,2324,2351,2451,2497,2586,2607,2693,2769,2829,2921,2977,3005,3033`
- `data/dialogue/shop_guest_pairs.json:105`
- `data/dialogue/tournament_dates.json:1058,1106,1171`
- `data/dialogue/trpg_fading_familiar.json:682,716,1487,1630,2087,2178,2395,2686,2983`
- `data/dialogue/trpg_fox_market.json:775,815,1492,2944`
- `data/dialogue/trpg_mist_kingdom.json:610,1320,2303,2730,2764`
- `data/dialogue/trpg_shark.json:633,2356,3367`
- `data/dialogue/trpg_shark_island.json:520,529,717,1050,1085,1089,1120,1613,1680,1801,1928,2235,2552,2603,2648,2699`
- `data/dialogue/trpg_smoke_robot.json:577,586,959,2023,2032,2140,2149`
- `data/dialogue/trpg_stage_ghost.json:643,677,739,1160,1201,1205,1581,1585,1702,2325,2377,2449,2542`
- `data/dialogue/visit_chains.json:4356,4371`
- `data/lime_messages.json:714,743,760,2989,3033,3053,3089,3150,3160,3161,3193,3210,6636,6843,7084`
- `data/relationship_digests.json:872,873,882,891,893,910,912,940,3050,3066,3067,3068,3069,3085,3103,3932,3958,3960,4590,4619,4628,4638,4655`
- `data/tokyo_visits.json:52,54,59,60`
- `remake/README.md:340`
- `remake/data/casual_lime.json:562,570`
- `remake/data/friends.json:2030,2068,2103,2170`
- `remake/data/lime_media.json:270,280`
- `remake/data/lover.json:127,443,916,1048,1058,1059,1911,1920,1931,1934,1937,1941,1947,2003,2043,2047,2057,2428,2606,2689,2791`
- `remake/data/manifest.json:4811,4821`
- `remake/data/photo-selection.json:39,184`
- `remake/img/ui/character_intros/crests/samechan.svg:2,3`
- `remake/js/chapters/continue-lovers.js:131,139,144`
- `remake/js/core/loading-comics.js:1001`
- `remake/js/core/purikura-character-stamps.js:108`
- `remake/js/daily/date-scene.js:98`
- `remake/js/daily/floor-chats.js:534,537,538,680,683`
- `remake/js/daily/tonari-floor-data.js:403`
- `remake/js/minigames/axe-companions.js:34`
- `remake/js/trpg/play-record.js:47,48`
- `remake/js/trpg/view.js:492,564,581,1030,2256`
- `remake/js/versus/guests.js:35,38`
- `remake/js/vn/engine.js:584`

</details>

### 店名・所属

<details>
<summary>PEPPERMINT（94行）</summary>

- `data/characters.json:151,156,158,180,181,186`
- `data/dialogue/bond_after.json:723,739`
- `data/dialogue/ch1_events.json:526`
- `data/dialogue/ch1_main.json:266,1947`
- `data/dialogue/ch1_minto.json:240,441,470,807,1296,1990,2125,2240,2303,2539,2672,2786,3499`
- `data/dialogue/ch1_spots.json:679,726,3714`
- `data/dialogue/ch2_home.json:2234,3173,3302,4511,4987`
- `data/dialogue/ch2_isolation.json:662,782`
- `data/dialogue/ch3_ch4_home.json:71`
- `data/dialogue/ch5_shops.json:104,144,169,744`
- `data/dialogue/confession.json:210`
- `data/dialogue/ending.json:1644`
- `data/dialogue/growth_lessons.json:35`
- `data/dialogue/lover_events.json:868`
- `data/dialogue/remake_ch1.json:1769,1786,1796,1841,1853,2248,4021`
- `data/dialogue/venue_hours.json:339`
- `data/lime_messages.json:117`
- `data/relationship_digests.json:489`
- `remake/README.md:33,116,261,262,263,270,271`
- `remake/css/bundle-neo.css:1034`
- `remake/css/look-neo.css:1031`
- `remake/data/casual_lime.json:101`
- `remake/data/lover.json:1081`
- `remake/js/chapters/ch2-story-data.js:77`
- `remake/js/chapters/ch5-shop-stamps-model.js:48`
- `remake/js/core/keepsakes.js:10`
- `remake/js/core/minto-cheki-data.js:12`
- `remake/js/core/store-logos.js:10`
- `remake/js/daily/calendar.js:501`
- `remake/js/daily/invitations.js:30,31`
- `remake/js/daily/relationship-status.js:18,54,56`
- `remake/js/daily/spots.js:73`
- `remake/js/looks/vertical/frame.js:492`
- `remake/js/minigames/ichidai-cards.js:52`
- `remake/js/minigames/ichidai-panel.js:14`
- `remake/js/scenes/day2-guide.js:15`
- `remake/js/versus/rules.js:109`
- `remake/previews/motion-direction/index.html:262`
- `remake/previews/portrait-layouts/app.mjs:33,137`
- `remake/previews/portrait-stage/app.mjs:110,123,244,354,411,2366`
- `remake/previews/portrait-stage/cheki.mjs:262,290`
- `remake/previews/portrait-stage/lime.mjs:28`
- `remake/previews/shop-walk/shops.js:14`

</details>

<details>
<summary>ぺぱーみんと（9行）</summary>

- `data/characters.json:158,177`
- `data/dialogue/bond_after.json:767`
- `data/dialogue/ch2_city_guests.json:20`
- `data/dialogue/samechan.json:1785`
- `remake/README.md:346`
- `remake/data/casual_lime.json:118`
- `remake/js/core/carry.js:549,764`

</details>

<details>
<summary>KEMURIYA（69行）</summary>

- `data/characters.json:84,87`
- `data/dialogue/bond_after.json:247,276`
- `data/dialogue/ch1_events.json:427`
- `data/dialogue/ch1_main.json:266,1906`
- `data/dialogue/ch1_naru.json:29,1153,1468`
- `data/dialogue/ch1_spots.json:664,716,862,3378,3520`
- `data/dialogue/ch1_tournament.json:1603`
- `data/dialogue/ch2_ageha_story.json:1474`
- `data/dialogue/ch2_home.json:4380,4485,5596`
- `data/dialogue/ch2_isolation.json:13,270,782`
- `data/dialogue/ch2_story_extra.json:176`
- `data/dialogue/ch3_main.json:2729`
- `data/dialogue/ch4_dubai_story.json:966`
- `data/dialogue/ch4_main.json:3949`
- `data/dialogue/ch5_main.json:598`
- `data/dialogue/ch5_shops.json:7,31,54,1531`
- `data/dialogue/growth_lessons.json:195`
- `data/dialogue/remake_ch1.json:1631,3264`
- `data/dialogue/venue_hours.json:264,279`
- `data/relationship_digests.json:271,272,281,282`
- `remake/README.md:260,270`
- `remake/css/bundle-neo.css:907`
- `remake/css/look-neo.css:904`
- `remake/data/friends.json:203`
- `remake/data/lover.json:1069`
- `remake/js/chapters/ch1.js:82,455,456,753,759`
- `remake/js/chapters/ch2-story-data.js:19,72,108`
- `remake/js/chapters/ch5-shop-stamps-model.js:48`
- `remake/js/core/store-logos.js:8`
- `remake/js/daily/calendar.js:448`
- `remake/js/daily/menu.js:761`
- `remake/js/daily/phone.js:994`
- `remake/js/daily/planner.js:36`
- `remake/js/daily/relationship-status.js:17`
- `remake/js/daily/spots.js:69`
- `remake/js/looks/vertical/frame.js:492`
- `remake/js/minigames/ichidai-panel.js:28`
- `remake/js/versus/rules.js:52`
- `remake/previews/portrait-layouts/app.mjs:31`
- `remake/previews/portrait-stage/app.mjs:108`
- `remake/previews/shop-walk/shops.js:18`

</details>

<details>
<summary>ケムリヤ（3行）</summary>

- `data/dialogue/ch5_shops.json:520,640,645`

</details>

<details>
<summary>EDEN（76行）</summary>

- `data/characters.json:121,123,134`
- `data/dialogue/bond_after.json:419,470,479`
- `data/dialogue/ch1_adam.json:258,265,429,1265,1502`
- `data/dialogue/ch1_bonds.json:794,890`
- `data/dialogue/ch1_main.json:266,1924`
- `data/dialogue/ch1_spots.json:669,721`
- `data/dialogue/ch1_tournament.json:991`
- `data/dialogue/ch2_ageha_story.json:1484`
- `data/dialogue/ch2_city_guests.json:105,220`
- `data/dialogue/ch2_home.json:2360,2510,4109,4232,4707,5129`
- `data/dialogue/ch2_isolation.json:553`
- `data/dialogue/ch3_ch4_home.json:291`
- `data/dialogue/ch3_home_calls.json:1430`
- `data/dialogue/ch4_home_calls.json:75`
- `data/dialogue/ch5_main.json:4343`
- `data/dialogue/ch5_shops.json:359,964`
- `data/dialogue/growth_lessons.json:115`
- `data/dialogue/remake_ch1.json:1694,1769,1786,1796,4021`
- `data/dialogue/roaming_guests.json:1479,1612`
- `data/dialogue/venue_hours.json:309`
- `data/dialogue/visit_chains.json:4621`
- `data/lime_messages.json:2888,2954`
- `data/relationship_digests.json:376,395,2007`
- `remake/README.md:33,261,262,270`
- `remake/data/casual_lime.json:79`
- `remake/data/friends.json:401,405,415`
- `remake/data/lover.json:1075`
- `remake/img/ui/character_intros/crests/adam.svg:2`
- `remake/js/chapters/ch2-story-data.js:48`
- `remake/js/chapters/ch5-progress.js:63,193`
- `remake/js/chapters/ch5-shop-stamps-model.js:48`
- `remake/js/core/purikura-character-stamps.js:49`
- `remake/js/core/store-logos.js:9`
- `remake/js/daily/calendar.js:502,607`
- `remake/js/daily/relationship-status.js:17`
- `remake/js/daily/spots.js:71`
- `remake/js/looks/vertical/frame.js:492`
- `remake/js/minigames/ichidai-cards.js:54`
- `remake/js/minigames/ichidai-panel.js:40`
- `remake/js/scenes/day2-guide.js:15`
- `remake/js/versus/rules.js:90`
- `remake/previews/portrait-layouts/app.mjs:32`
- `remake/previews/portrait-stage/app.mjs:109`

</details>

<details>
<summary>エデン（5行）</summary>

- `data/dialogue/ch1_adam.json:393,837,1300`
- `remake/data/casual_lime.json:86`
- `remake/data/friends.json:532`

</details>

<details>
<summary>MELTY PUFF（74行）</summary>

- `data/characters.json:555`
- `data/dialogue/bond_after.json:1152`
- `data/dialogue/ch1_ageha.json:212,457`
- `data/dialogue/ch2_ageha_story.json:141,1251,1852`
- `data/dialogue/ch2_city.json:226`
- `data/dialogue/ch2_deliveries.json:15,1804`
- `data/dialogue/ch2_home.json:2116`
- `data/dialogue/ch2_preparation.json:1420`
- `data/dialogue/ch2_tonari_talks.json:211`
- `data/dialogue/ch2_tournament.json:21,158,170,278,463,1405`
- `data/dialogue/ch3_ch4_home.json:708`
- `data/dialogue/ch3_main.json:3643`
- `data/dialogue/ch4_ageha_dubai.json:20,161`
- `data/dialogue/ch4_arrival_daily.json:651`
- `data/dialogue/ch5_shops.json:223,236,249,315,340`
- `data/dialogue/ending.json:1911`
- `data/dialogue/growth_lessons.json:701,783`
- `data/dialogue/lover_events.json:2684`
- `data/dialogue/remake_ch2.json:301`
- `data/dialogue/roaming_guests.json:3434,3446`
- `data/dialogue/venue_hours.json:354,369`
- `data/equipment.json:427,1083,1095`
- `data/kuji.json:1836,1841`
- `data/tokyo_visits.json:103`
- `data/trpg_catalog.json:1243`
- `remake/README.md:73,116`
- `remake/data/broadcast.json:573`
- `remake/data/friends.json:1821`
- `remake/js/chapters/ch2-city-data.js:14`
- `remake/js/chapters/ch2-tournament.js:502`
- `remake/js/chapters/ch3-aftermath-progress.js:12`
- `remake/js/chapters/ch3-aftermath.js:258`
- `remake/js/chapters/ch5-shop-stamps-model.js:52`
- `remake/js/chapters/continue-lovers.js:99`
- `remake/js/chapters/tournament-entrance.js:21`
- `remake/js/core/keepsakes.js:9`
- `remake/js/core/store-logos.js:15`
- `remake/js/core/tool-skins.js:87`
- `remake/js/daily/menu.js:768`
- `remake/js/daily/phone.js:1521`
- `remake/js/daily/purikura-attract.js:31`
- `remake/js/daily/purikura-studio.js:741`
- `remake/js/daily/relationship-status.js:18,229,230,262`
- `remake/js/daily/roamers.js:160,161`
- `remake/js/minigames/ichidai-panel.js:31`
- `remake/js/scenes/staff-roll-memories.js:16`
- `remake/js/versus/rules.js:71`
- `remake/previews/portrait-stage/purikura.mjs:329,356`

</details>

<details>
<summary>メルティパフ（2行）</summary>

- `data/dialogue/ch2_city.json:238`
- `remake/README.md:73`

</details>

<details>
<summary>SHISHARK（59行）</summary>

- `data/background_catalog.json:1209`
- `data/characters.json:1372,1374`
- `data/dialogue/bond_after.json:926`
- `data/dialogue/ch2_home.json:3053,3592,3720,4798,5210,5271`
- `data/dialogue/ch2_main.json:1949,1984`
- `data/dialogue/ch2_tournament.json:383`
- `data/dialogue/ch3_ch4_home.json:231,511`
- `data/dialogue/ch5_party.json:173`
- `data/dialogue/ch5_shops.json:182,194,211,854`
- `data/dialogue/confession.json:1238`
- `data/dialogue/growth_lessons.json:952`
- `data/dialogue/lover_events.json:5051,5195`
- `data/dialogue/samechan.json:7,59,145,342,418,498,2436`
- `data/equipment.json:406`
- `data/lime_messages.json:3015,3150`
- `data/relationship_digests.json:891,901`
- `remake/README.md:50,190,340,341`
- `remake/data/friends.json:2007,2011`
- `remake/data/lover.json:2024`
- `remake/js/chapters/ch5-shop-stamps-model.js:49`
- `remake/js/chapters/continue-lovers.js:129`
- `remake/js/core/affinity-stages.js:102,104`
- `remake/js/core/store-logos.js:33`
- `remake/js/daily/phone.js:1523`
- `remake/js/daily/relationship-status.js:18,257`
- `remake/js/daily/weather.js:134,140,141`
- `remake/js/judge-introduction-preview.js:14`
- `remake/js/minigames/ichidai-panel.js:22`
- `remake/js/motions/shark.js:234`
- `remake/js/versus/guests.js:34`
- `remake/previews/motion-direction/index.html:262`

</details>

<details>
<summary>シーシャーク（4行）</summary>

- `data/characters.json:1374`
- `data/dialogue/samechan.json:145`
- `remake/js/core/data.js:20,51`

</details>

<details>
<summary>鉄の煙（81行）</summary>

- `data/characters.json:322,324,325`
- `data/dialogue/bond_after.json:1546`
- `data/dialogue/ch3_deliveries.json:25,185,236,359`
- `data/dialogue/ch3_outings.json:3591,3667,3766,3871,3942,4008,4048,4068`
- `data/dialogue/ch3_volk.json:411,418,425,1183,1358,1457,1521,1577,1599,1778,1867,1992`
- `data/dialogue/ch4_guests_dubai.json:441`
- `data/dialogue/ch4_home_calls.json:977`
- `data/dialogue/ch5_main.json:3557`
- `data/dialogue/ch5_tokyo.json:193,289,530`
- `data/dialogue/ending.json:1854`
- `data/dialogue/growth_lessons.json:1482`
- `data/dialogue/roaming_guests.json:4116`
- `data/relationship_digests.json:1599`
- `remake/README.md:50`
- `remake/data/friends.json:2540,2543,2557,2565,2573`
- `remake/js/chapters/battle-versus.js:27`
- `remake/js/chapters/ch3-aftermath-progress.js:35,36,37,38,40,42,44,46,50,148,182`
- `remake/js/chapters/ch3-aftermath.js:145`
- `remake/js/chapters/ch3-map-model.js:13`
- `remake/js/chapters/ch3-outing-progress.js:56`
- `remake/js/chapters/ch3-scenes.js:19`
- `remake/js/chapters/ch3-story-wiring.js:173,174,175,178,182,209,212,217`
- `remake/js/chapters/ch3-tokyo-daily.js:60,108`
- `remake/js/chapters/ch3.js:603,663,680`
- `remake/js/chapters/ch5-shop-stamps-model.js:54`
- `remake/js/chapters/ch5-tokyo.js:70`
- `remake/js/chapters/tournament-entrance.js:29`
- `remake/js/core/carry.js:273,292`
- `remake/js/core/store-logos.js:44`
- `remake/js/daily/relationship-status.js:20`
- `remake/js/looks/vertical/duel-card.js:19`

</details>

<details>
<summary>Железный Дым（3行）</summary>

- `data/characters.json:322`
- `data/dialogue/ch3_volk.json:425`
- `remake/js/core/store-logos.js:44`

</details>

<details>
<summary>NIGHTSIDE（24行）</summary>

- `data/characters.json:322,325,518,520`
- `data/dialogue/ch1_rio.json:211,399,1365,2517,2561,2691`
- `data/dialogue/ch3_volk.json:1213`
- `data/dialogue/ch5_shops.json:432`
- `data/dialogue/ch5_tokyo.json:308`
- `data/equipment.json:43`
- `data/flavors.json:623,655`
- `data/kuji.json:366,755,1207,1734,2339`
- `data/relationship_digests.json:1635`
- `remake/js/daily/shop-catalogs.js:29,33`

</details>

<details>
<summary>ナイトサイド（36行）</summary>

- `data/characters.json:322,324,325,326,327,520`
- `data/dialogue/ch3_ch4_home.json:478`
- `data/dialogue/ch3_main.json:1540`
- `data/dialogue/ch3_volk.json:147,172,430,437,444,544,1223`
- `data/dialogue/ch4_guests_dubai.json:436`
- `data/dialogue/ch4_rio_dubai.json:152`
- `data/dialogue/ending.json:1855`
- `data/equipment.json:34,606`
- `data/flavors.json:318,319,322,619,651,2074`
- `data/kuji.json:427,1369,1447,1495,1505,2334`
- `remake/js/craft/flavor-card.js:27`
- `remake/js/craft/served-eval.js:9`
- `remake/js/craft/temperature-model.js:379`
- `remake/previews/rokuro/README.md:117`

</details>

### 商品・機材・採点

<details>
<summary>ブルーヘイヴン（4行）</summary>

- `data/flavors.json:2492,2493,2496`
- `remake/js/core/loading-flavors.js:210`

</details>

<details>
<summary>アルファーヘブン（74行）</summary>

- `data/flavors.json:173,259,347,351,406,410,455,459,483,511,515,538,542,565,569,592,596,680,710,740,744,785,789,812,816,863,867,890,950,954,1004,1008,1079,1158,1188,1267,1294,1321,1351,1355,1583,1587,1640,1644,1667,1755,1759,2098,2102,2184,2188,2324,2328,2463,2467`
- `remake/js/core/loading-flavors.js:8`
- `remake/js/craft/flavor-card.js:26`
- `remake/js/craft/temperature-model.js:356`
- `remake/js/daily/kuji.js:351`
- `remake/js/daily/shop-display.js:4,9`
- `remake/js/minigames/ichidai-data.js:13,14,15,16,17,18,19,21,22,23,25,29,31`

</details>

<details>
<summary>ハガル（127行）</summary>

- `data/dialogue/ch2_ageha_story.json:846`
- `data/dialogue/ch2_home.json:1004,5631`
- `data/dialogue/ch2_isolation.json:28,275`
- `data/dialogue/ch2_kumicho.json:1302`
- `data/dialogue/ch2_main.json:118`
- `data/dialogue/ch2_tournament.json:805`
- `data/dialogue/ch3_kumogama.json:12,13`
- `data/dialogue/ch5_shops.json:261`
- `data/dialogue/ending.json:1282`
- `data/dialogue/roaming_guests.json:723,770`
- `data/dialogue/sheikh_bond.json:782`
- `data/equipment.json:20,26,34,50,82,133,193,218,243,268,294,320,375,400,421,446,471,497,523,549,574,600,626,652,678,704,721,738,806`
- `data/kuji.json:33,38,56,79,427,432,445,459,477,904,909,1288,2334,2339`
- `remake/README.md:126,328,449`
- `remake/data/friends.json:2189,2304`
- `remake/js/chapters/ch3-tokyo-daily.js:111`
- `remake/js/chapters/ch5-tokyo.js:79`
- `remake/js/core/carry.js:43`
- `remake/js/core/purikura-doodle.js:62`
- `remake/js/core/purikura-photo.js:88`
- `remake/js/core/rokuro.js:56`
- `remake/js/craft/bench-ui.js:37`
- `remake/js/craft/equipment-preview.js:23`
- `remake/js/craft/flavor-guide.js:141,142`
- `remake/js/craft/session.js:671`
- `remake/js/craft/steps.js:144,166,357,919`
- `remake/js/craft/temperature-model.js:480,539,567,661`
- `remake/js/craft/worker-scenes.js:9,10`
- `remake/js/daily/kuji.js:622`
- `remake/js/daily/menu.js:1145`
- `remake/js/daily/rokuro-workshop.js:102`
- `remake/js/daily/shop.js:442`
- `remake/js/looks/vertical/craft/equipment.js:20`
- `remake/js/looks/vertical/craft/pack.js:27`
- `remake/js/looks/vertical/home.js:96`
- `remake/js/looks/vertical/loadout.js:17,203,294`
- `remake/js/looks/vertical/shisha-photo.js:38`
- `remake/js/minigames/ichidai-data.js:39,40,41,46`
- `remake/js/minigames/ichidai-rules.js:215`
- `remake/js/versus/craft.js:70`
- `remake/js/versus/duel-result.js:172,234`
- `remake/js/versus/equipment.js:45,98`
- `remake/js/versus/script.js:167`
- `remake/previews/motion-direction/index.html:265,374`
- `remake/previews/rokuro/README.md:1,3,47,54,72,92,109,140,164,167,178`
- `remake/previews/rokuro/app.mjs:1105`
- `remake/previews/rokuro/index.html:4,70,79,83,150,162,167`

</details>

<details>
<summary>ボウル（186行）</summary>

- `data/background_catalog.json:1753,1767,1781,1795,1809,1847,1861,1875,1889`
- `data/dialogue/bond_after.json:436`
- `data/dialogue/ch1_adam.json:602`
- `data/dialogue/ch1_events.json:437,1188`
- `data/dialogue/ch1_main.json:64,234,286,414,608,735`
- `data/dialogue/ch1_naru.json:128,1374`
- `data/dialogue/ch1_rio.json:1225,1230`
- `data/dialogue/ch1_spots.json:295,1030,1144,1196,3033`
- `data/dialogue/ch1_sumi.json:9,282,349,821`
- `data/dialogue/ch1_tournament.json:112,1880,1940`
- `data/dialogue/ch1_tsumugi.json:2570`
- `data/dialogue/ch2_main.json:1714`
- `data/dialogue/ch3_activities.json:113`
- `data/dialogue/ch3_double_apple.json:293`
- `data/dialogue/ch3_main.json:3528`
- `data/dialogue/ch3_mashiro.json:39,383,408,438,1480,1500,1540,1575`
- `data/dialogue/ch3_mukai.json:1465`
- `data/dialogue/ch3_outings.json:845,2007,2037,3962`
- `data/dialogue/ch3_rivals.json:2632,2712,3558`
- `data/dialogue/ch3_volk.json:25,283`
- `data/dialogue/ch4_dubai_daily.json:165,506,622,670,717,919,969,998,1000,1004,1374`
- `data/dialogue/ch4_dubai_story.json:208,406,565`
- `data/dialogue/ch4_main.json:837,3515,3979,4824,4834`
- `data/dialogue/ch4_prep_home.json:28,60`
- `data/dialogue/ch4_spots.json:129`
- `data/dialogue/ch5_main.json:161,568,973,2932,3689,4378,5334,5557,5588,6272`
- `data/dialogue/ch5_shops.json:7,321`
- `data/dialogue/ch5_tokyo.json:277`
- `data/dialogue/growth_lessons.json:145,170,195,245,302,641,1089,1856`
- `data/dialogue/hiyori.json:1938,2403`
- `data/dialogue/lover_events.json:3590,3615,3640`
- `data/dialogue/remake_ch1.json:363,830,1156,3823`
- `data/dialogue/samechan.json:649`
- `data/dialogue/tournament_craft.json:499,1031`
- `data/dialogue/venue_hours.json:264`
- `data/dialogue/visit_chains.json:735,918,1211,1220,1225,1235,1265,1276,1306,1316,1321,3255,3335`
- `data/equipment.json:7,69,828,848,1013`
- `data/kuji.json:436,876,1310`
- `data/lime_messages.json:2110,4149`
- `data/relationship_digests.json:1535,1989`
- `data/relationship_memories.json:55,337`
- `remake/README.md:81`
- `remake/css/bundle-craft-paper.css:431,432`
- `remake/css/craft-paper.css:428,429`
- `remake/data/broadcast.json:524,568`
- `remake/js/chapters/ch4-dubai-daily.js:898`
- `remake/js/chapters/visit-chains.js:103`
- `remake/js/craft/bench-ui.js:9,37`
- `remake/js/craft/steps.js:395`
- `remake/js/craft/temperature-model.js:480,481,514,550,556,562,567,573,579,585,591,597,602,713`
- `remake/js/daily/kuji.js:305`
- `remake/js/daily/menu.js:481`
- `remake/js/daily/shop.js:66`
- `remake/js/looks/vertical/craft/pack.js:27`
- `remake/js/minigames/ichidai-data.js:20,21,26,27,38,120`
- `remake/js/minigames/ichidai-rules.js:370,432,737`
- `remake/js/versus/duel-result.js:172`
- `remake/js/vn/shisha-diagram.js:10,12`
- `remake/opening-preview.html:28`
- `remake/previews/portrait-stage/shop-data.mjs:31`
- `remake/previews/rokuro/README.md:37`

</details>

<details>
<summary>熱管理器（5行）</summary>

- `remake/js/daily/menu.js:1182`
- `remake/js/looks/vertical/craft/serve.js:31`
- `remake/js/versus/duel-result.js:235`
- `remake/js/versus/equipment.js:44,98`

</details>

<details>
<summary>HMD（77行）</summary>

- `data/characters.json:324,325`
- `data/dialogue/ch1_events.json:34`
- `data/dialogue/ch1_spots.json:320,1201`
- `data/dialogue/ch1_tournament.json:277`
- `data/dialogue/ch2_city.json:161`
- `data/dialogue/ch2_deliveries.json:2133`
- `data/dialogue/ch2_home.json:2665`
- `data/dialogue/ch2_isolation.json:55`
- `data/dialogue/ch2_main.json:925,961,1166`
- `data/dialogue/ch3_outings.json:3771`
- `data/dialogue/ch3_volk.json:132,137,789`
- `data/dialogue/ch5_main.json:4586,5349`
- `data/dialogue/growth_lessons.json:1861`
- `data/dialogue/roaming_guests.json:758,1893,4342,5668,5715`
- `data/dialogue/tournament_craft.json:1509`
- `data/dialogue/visit_chains.json:1321`
- `data/equipment.json:63,133,821,828,930,1005`
- `data/kuji.json:459,858,863,1292,1832,1881,1917,1923`
- `data/lime_messages.json:156`
- `remake/css/bundle-2.css:10`
- `remake/css/loading.css:7`
- `remake/img/ui/vn-lounge/controls.svg:9`
- `remake/img/ui/vn-lounge/dialogue.svg:4`
- `remake/img/ui/vn-lounge/narration.svg:4`
- `remake/js/core/growth-board-data.js:304,305,306`
- `remake/js/core/purikura-doodle.js:63`
- `remake/js/core/purikura-photo.js:89`
- `remake/js/craft/flavor-guide.js:140`
- `remake/js/craft/preview.js:115`
- `remake/js/craft/steps.js:144,166`
- `remake/js/craft/temperature-model.js:57,58,250,481,538,551`
- `remake/js/daily/kuji.js:305`
- `remake/js/daily/shop.js:66,177`
- `remake/js/looks/vertical/craft/serve.js:31`
- `remake/js/looks/vertical/loadout.js:18,209`
- `remake/js/minigames/ichidai-art.js:79,80`
- `remake/js/minigames/ichidai-data.js:44,45,188`
- `remake/js/minigames/ichidai-rules.js:46,738`
- `remake/previews/portrait-stage/shop-data.mjs:31`
- `remake/previews/rokuro/README.md:113`

</details>

<details>
<summary>ヒートマネジメント（2行）</summary>

- `data/characters.json:685`
- `remake/js/craft/temperature-model.js:481`

</details>

<details>
<summary>アルミ（44行）</summary>

- `data/dialogue/ch2_deliveries.json:2060`
- `data/dialogue/ch2_home.json:984`
- `data/dialogue/ch4_dubai_daily.json:506,972`
- `data/dialogue/ch4_main.json:837`
- `data/dialogue/craft_inner_voice.json:6`
- `data/dialogue/growth_lessons.json:506`
- `data/dialogue/remake_ch1.json:885`
- `data/dialogue/sheikh_bond.json:812`
- `data/equipment.json:69,828`
- `data/kuji.json:863,1923`
- `remake/css/bundle-craft-paper.css:431`
- `remake/css/bundle-craft-stage.css:1290,1340`
- `remake/css/craft-paper.css:428`
- `remake/css/craft-phone.css:586,636`
- `remake/data/broadcast.json:447,480,489,600,754`
- `remake/js/chapters/ch2-tournament.js:224,251`
- `remake/js/chapters/ch3-tournament.js:86,316`
- `remake/js/craft/equipment-preview.js:29`
- `remake/js/craft/flavor-guide.js:147`
- `remake/js/craft/holes.js:288,297`
- `remake/js/craft/preview.js:115`
- `remake/js/craft/result.js:356`
- `remake/js/craft/session.js:75`
- `remake/js/craft/temperature-model.js:550,556`
- `remake/js/craft/worker-scenes.js:10`
- `remake/js/craft/worker.js:27`
- `remake/js/daily/station-rumors.js:14`
- `remake/js/looks/vertical/craft/equipment.js:19,97`
- `remake/js/looks/vertical/craft/holes.js:90`
- `remake/previews/portrait-stage/app.mjs:2362`

</details>

<details>
<summary>フォイル（7行）</summary>

- `data/dialogue/ch1_tournament.json:1925`
- `data/dialogue/ch5_shops.json:240,242,320,321,331,345`

</details>

<details>
<summary>吸い感（83行）</summary>

- `data/characters.json:331`
- `data/dialogue/ch1_spots.json:498,684`
- `data/dialogue/ch2_deliveries.json:1938`
- `data/dialogue/ch2_home.json:739`
- `data/dialogue/remake_ch1.json:3851,3856,3872`
- `remake/README.md:139,141`
- `remake/css/look-vertical-craft.css:36,39`
- `remake/css/versus-craft.css:1268`
- `remake/data/broadcast.json:12,34,77,99,121`
- `remake/js/astra/tournament.js:43`
- `remake/js/chapters/ch1.js:1186`
- `remake/js/chapters/first-brew.js:17`
- `remake/js/core/judge-preferences.js:2`
- `remake/js/craft/bench-ui.js:7,25,34,37,38`
- `remake/js/craft/draw-gauge.js:6,28`
- `remake/js/craft/feedback.js:213`
- `remake/js/craft/flavor-guide.js:53`
- `remake/js/craft/holes.js:139,311,878,887,892`
- `remake/js/craft/preview.js:159`
- `remake/js/craft/result.js:281,588`
- `remake/js/craft/water-view.js:30,159,188,320`
- `remake/js/daily/station-rumors.js:11`
- `remake/js/judge-introduction-preview.js:79,116,147`
- `remake/js/looks/vertical/craft/holes.js:67,69,95,98`
- `remake/js/looks/vertical/craft/pack.js:28,92,97`
- `remake/js/looks/vertical/craft/water.js:122,225,370`
- `remake/js/looks/vertical/tournament-result.js:120`
- `remake/js/minigames/ichidai-field.js:11`
- `remake/js/minigames/ichidai-guidebook.js:74,141`
- `remake/js/minigames/ichidai-review.js:9`
- `remake/js/scenes/rule-sheet.js:42`
- `remake/js/versus/craft.js:54,55,69,72`
- `remake/js/versus/duel-panel.js:8`
- `remake/js/versus/duel-result.js:114,115,146,155,167,224`
- `remake/js/versus/duel-rules.js:75`
- `remake/js/versus/judges.js:100,142,149`
- `remake/js/versus/rules.js:303`
- `remake/js/versus/script.js:160,192,206,229`

</details>

<details>
<summary>吸い心地（27行）</summary>

- `data/dialogue/ch3_main.json:1416,3828`
- `data/dialogue/ch4_dubai_daily.json:568`
- `data/dialogue/ch4_staff_work.json:483,535,594,840`
- `data/dialogue/remake_ch1.json:854`
- `data/flavors.json:1162`
- `remake/README.md:141`
- `remake/js/chapters/ch4-staff-work.js:65`
- `remake/js/chapters/ch4-tournament.js:121`
- `remake/js/chapters/ch4-verdict.js:44,56`
- `remake/js/craft/feedback.js:113,115,148`
- `remake/js/craft/result.js:589`
- `remake/js/craft/score.js:43`
- `remake/js/craft/steps.js:818,820`
- `remake/js/daily/station-rumors.js:24`
- `remake/js/mix-quiz/quiz.js:115`
- `remake/js/scenes/rule-sheet.js:41`
- `remake/js/versus/duel-result.js:120,126`
- `remake/js/versus/script.js:117`

</details>

### その他

<details>
<summary>ホオジロ（1行）</summary>

- `data/dialogue/bond_after.json:944`

</details>

<details>
<summary>ホホジロ（2行）</summary>

- `remake/js/core/cinema-discovery.js:36`
- `remake/js/daily/station-rumors.js:36`

</details>

<details>
<summary>水煙VS（23行）</summary>

- `remake/img/ui/versus/logo.svg:1`
- `remake/js/chapters/continue-view.js:114`
- `remake/js/core/gift-code.js:23`
- `remake/js/versus/card-art.js:33,122`
- `remake/js/versus/card.js:20,178`
- `remake/js/versus/entry.js:175`
- `remake/js/versus/story-guests.js:74`
- `remake/js/versus/trailer.js:16,21,238,261`
- `remake/versus.html:8,12,17,19,28,104,113,131`
- `remake/versus.webmanifest:2,3`

</details>

<details>
<summary>シーシャバーサス（9行）</summary>

- `remake/img/ui/versus/logo.svg:1`
- `remake/js/versus/card-art.js:121`
- `remake/js/versus/card.js:20`
- `remake/js/versus/entry.js:175`
- `remake/versus.html:8,12,104,113`
- `remake/versus.webmanifest:2`

</details>
