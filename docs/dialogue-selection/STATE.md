# 水煙前線・水煙VS　台詞の点検記録

[選別UI](index.html) ／ [カバー表](COVERAGE.md)

対象は `haseatsu114514-dot/shisha-game` の `c76c8e2cd2796a32591bf78f741a9ea09f1e31e4`。ゲームの台詞・データには変更を加えていない。

| 対象 | 場面 | 既読 | 案 | 誤字 | 変な部分 | ダレる | うち要確認 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 本編 | 7,848 | 7,848 | 1,687 | 133 | 1,505 | 49 | 87 |
| 水煙VS | 86 | 86 | 10 | 1 | 9 | 0 | 3 |
| 計 | 7,934 | 7,934 | 1,697 | 134 | 1,514 | 49 | 90 |

「要確認」は内数。採用、見送り、保留はオーナーが選別する。`index.html` は単体で使える。ブラウザで開き、同じ端末・同じブラウザ・同じ場所で選別を再開する。判断はブラウザに自動保存される。「選別結果を保存」で全案と判断を JSON に書き出せる。

## 進捗

全7,934場面、未読0件。7,934場面を再読。

- 最終の総点検は担当範囲ごとに全場面を再読し、新規案0件。追加案が出た範囲はもう一度点検した。
- カバー表の全場面と当初の台帳を照合。表示のない項目を分離し、接客・土産話・後日談・対戦の場面を分けて記録した。
- 選別UIに1,697件収録。原文と行番号、同じ箇所の重複、分類別・場面別の集計とUIの一致を確認。
- 390×844、320×568、1190×1300で並列表示、絞り込み、選別、再読込、結果保存を確認。

## 場面ごとの記録

既読累計はカバー表の通し順。案番号は選別UIと共通。各行の案の件数は重複と仕様を除いた選別対象の数。通読回数は初読、再読、総点検を含む。

## [水煙VS](coverage/00.md)

### `remake/css/versus-craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1 | `versus-craft` | 3 | 0 | 0 | — |

### `remake/css/versus.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2 | `versus` | 3 | 0 | 0 | — |

### `remake/js/versus/card-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3 | `card-art` | 5 | 0 | 0 | — |

### `remake/js/versus/card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4 | `card` | 5 | 0 | 0 | — |

### `remake/js/versus/craft.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5 | `craft` | 5 | 1 | 1 | 1107 |

### `remake/js/versus/entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6 | `entry` | 5 | 0 | 1 | — |

### `remake/js/versus/epithet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7 | `epithet` | 5 | 0 | 1 | — |

### `remake/js/versus/equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 8 | `equipment` | 5 | 0 | 1 | — |

### `remake/js/versus/game.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 9 | `game` | 5 | 0 | 1 | — |

### `remake/js/versus/guests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 10 | `naru.sumi.talk` | 5 | 0 | 1 | — |
| 11 | `naru.sumi.cheer` | 5 | 0 | 1 | — |
| 12 | `naru.samechan.talk` | 5 | 0 | 1 | — |
| 13 | `naru.samechan.cheer` | 5 | 0 | 1 | — |
| 14 | `naru.maki.talk` | 5 | 0 | 1 | — |
| 15 | `naru.maki.cheer` | 5 | 0 | 1 | — |
| 16 | `ageha.tsumugi.talk` | 5 | 0 | 1 | — |
| 17 | `ageha.tsumugi.cheer` | 5 | 0 | 1 | — |
| 18 | `ageha.sai.talk` | 5 | 0 | 1 | — |
| 19 | `ageha.sai.cheer` | 5 | 0 | 1 | — |
| 20 | `adam.mashiro.talk` | 5 | 0 | 1 | — |
| 21 | `adam.mashiro.cheer` | 5 | 0 | 1 | — |
| 22 | `adam.kumicho.talk` | 5 | 0 | 1 | — |
| 23 | `adam.kumicho.cheer` | 5 | 0 | 1 | — |
| 24 | `minto.hiyori.talk` | 5 | 0 | 1 | — |
| 25 | `minto.hiyori.cheer` | 5 | 0 | 1 | — |
| 26 | `minto.rio.talk` | 5 | 0 | 1 | — |
| 27 | `minto.rio.cheer` | 5 | 0 | 1 | — |
| 28 | `minto.steve.talk` | 5 | 0 | 1 | — |
| 29 | `minto.steve.cheer` | 5 | 0 | 1 | — |

### `remake/js/versus/judge-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 30 | `judge-data` | 5 | 0 | 1 | — |

### `remake/js/versus/judges-button.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 31 | `judges-button` | 5 | 0 | 1 | — |

### `remake/js/versus/judges.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 32 | `judges` | 5 | 0 | 1 | — |

### `remake/js/versus/opponent.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 33 | `opponent` | 5 | 0 | 1 | — |
| 34 | `FOES.naru` | 5 | 1 | 2 | 1108 |
| 35 | `FOES.ageha` | 5 | 0 | 2 | — |
| 36 | `FOES.adam` | 5 | 0 | 2 | — |
| 37 | `FOES.minto` | 5 | 0 | 2 | — |
| 38 | `FOES.dr_charcoal` | 5 | 0 | 2 | — |

### `remake/js/versus/part-call.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 39 | `part-call` | 5 | 0 | 2 | — |

### `remake/js/versus/rules.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 40 | `rules` | 5 | 1 | 3 | 1109 |
| 41 | `shops.naru` | 5 | 0 | 3 | — |
| 42 | `shops.naru.A` | 5 | 0 | 3 | — |
| 43 | `shops.naru.B` | 5 | 0 | 3 | — |
| 44 | `shops.naru.C` | 5 | 1 | 4 | 1110 |
| 45 | `shops.ageha` | 5 | 0 | 4 | — |
| 46 | `shops.ageha.A` | 5 | 0 | 4 | — |
| 47 | `shops.ageha.B` | 5 | 0 | 4 | — |
| 48 | `shops.ageha.C` | 5 | 0 | 4 | — |
| 49 | `shops.adam` | 5 | 0 | 4 | — |
| 50 | `shops.adam.A` | 5 | 0 | 4 | — |
| 51 | `shops.adam.B` | 5 | 0 | 4 | — |
| 52 | `shops.adam.C` | 5 | 0 | 4 | — |
| 53 | `shops.minto` | 5 | 0 | 4 | — |
| 54 | `shops.minto.A` | 5 | 0 | 4 | — |
| 55 | `shops.minto.B` | 5 | 0 | 4 | — |
| 56 | `shops.minto.C` | 5 | 0 | 4 | — |
| 57 | `FINAL` | 5 | 0 | 4 | — |
| 58 | `FINAL.naru` | 5 | 0 | 4 | — |
| 59 | `FINAL.ageha` | 5 | 0 | 4 | — |
| 60 | `FINAL.minto` | 5 | 0 | 4 | — |
| 61 | `FINAL.adam` | 5 | 0 | 4 | — |
| 62 | `SHARED` | 5 | 0 | 4 | — |

### `remake/js/versus/script.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 63 | `scenes.naru.intro` | 5 | 0 | 4 | — |
| 64 | `scenes.naru.win` | 5 | 0 | 4 | — |
| 65 | `scenes.naru.loss` | 5 | 0 | 4 | — |
| 66 | `scenes.ageha.intro` | 5 | 0 | 4 | — |
| 67 | `scenes.ageha.win` | 5 | 0 | 4 | — |
| 68 | `scenes.ageha.loss` | 5 | 1 | 5 | 1101 |
| 69 | `scenes.adam.intro` | 5 | 1 | 6 | 1102 |
| 70 | `scenes.adam.win` | 5 | 0 | 6 | — |
| 71 | `scenes.adam.loss` | 5 | 0 | 6 | — |
| 72 | `scenes.minto.intro` | 5 | 1 | 7 | 1103 |
| 73 | `scenes.minto.win` | 5 | 0 | 7 | — |
| 74 | `scenes.minto.loss` | 5 | 0 | 7 | — |
| 75 | `scenes.dr_charcoal.intro` | 5 | 1 | 8 | 1104 |
| 76 | `scenes.dr_charcoal.win` | 5 | 1 | 9 | 1105 |
| 77 | `scenes.dr_charcoal.loss` | 5 | 0 | 9 | — |
| 78 | `coach.hello` | 5 | 0 | 9 | — |
| 79 | `coach.vote` | 5 | 0 | 9 | — |
| 80 | `coach.win` | 5 | 1 | 10 | 1106 |
| 81 | `coach.loss` | 5 | 0 | 10 | — |

### `remake/js/versus/story.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 82 | `story` | 5 | 0 | 10 | — |

### `remake/js/versus/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 83 | `timer` | 5 | 0 | 10 | — |

### `remake/js/versus/trailer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 84 | `trailer` | 5 | 0 | 10 | — |

### `remake/js/versus/vote.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 85 | `vote` | 5 | 0 | 10 | — |

### `remake/versus.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 86 | `versus` | 5 | 0 | 10 | — |

## [本編 第1〜3章](coverage/01.md)

### `data/dialogue/ch1_adam.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 87 | `remake_delivery_adam_ramune` | 3 | 0 | 10 | — |
| 88 | `ch1_adam_first` | 3 | 2 | 12 | 1、2 |
| 89 | `ch1_adam_second` | 3 | 0 | 12 | — |
| 90 | `ch1_adam_third` | 3 | 0 | 12 | — |
| 91 | `ch1_adam_fourth` | 3 | 0 | 12 | — |
| 92 | `ch1_adam_fifth` | 3 | 1 | 13 | 3 |
| 93 | `ch1_adam_group_soutoku` | 3 | 0 | 13 | — |
| 94 | `ch1_adam_outing_dagurikura` | 3 | 0 | 13 | — |
| 95 | `ch1_adam_after_ch1` | 3 | 0 | 13 | — |
| 96 | `ch1_adam_after_ch1_firstshop` | 3 | 0 | 13 | — |

### `data/dialogue/ch1_ageha.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 97 | `ch1_ageha_encounter` | 3 | 0 | 13 | — |
| 98 | `ch1_ageha_gummy_share` | 3 | 0 | 13 | — |
| 99 | `ch1_ageha_floor_words` | 3 | 1 | 14 | 4 |
| 100 | `ch1_ageha_bear_seat` | 3 | 0 | 14 | — |
| 101 | `ch1_ageha_return_bag` | 3 | 0 | 14 | — |

### `data/dialogue/ch1_bonds.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 102 | `ch1_tsumugi_bond_question` | 3 | 0 | 14 | — |
| 103 | `ch1_rio_bond_question` | 3 | 0 | 14 | — |
| 104 | `ch1_minto_bond_question` | 3 | 0 | 14 | — |
| 105 | `ch1_sumi_bond_finale` | 3 | 1 | 15 | 5 |
| 106 | `ch1_naru_bond_finale` | 3 | 0 | 15 | — |
| 107 | `ch1_adam_bond_finale` | 3 | 1 | 16 | 6 |
| 108 | `ch1_tsumugi_bond_finale` | 3 | 2 | 18 | 7、8 |
| 109 | `ch1_minto_bond_finale` | 3 | 0 | 18 | — |
| 110 | `ch1_rio_bond_finale` | 3 | 0 | 18 | — |
| 111 | `battle_promise_naru` | 3 | 0 | 18 | — |
| 112 | `battle_promise_adam` | 3 | 0 | 18 | — |
| 113 | `battle_promise_minto` | 3 | 0 | 18 | — |
| 114 | `battle_promise_ageha` | 3 | 0 | 18 | — |
| 115 | `battle_promise_kumicho` | 3 | 0 | 18 | — |
| 116 | `battle_promise_kuraudo` | 3 | 0 | 18 | — |

### `data/dialogue/ch1_events.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 117 | `outing_naru_1` | 3 | 0 | 18 | — |
| 118 | `outing_adam_1` | 3 | 0 | 18 | — |
| 119 | `outing_minto_1` | 3 | 0 | 18 | — |
| 120 | `interaction_naru_night_01` | 3 | 0 | 18 | — |
| 121 | `interaction_minto_noon_01` | 3 | 1 | 19 | 9 |
| 122 | `outing_tsumugi_1` | 3 | 0 | 19 | — |
| 123 | `outing_rio_1` | 3 | 0 | 19 | — |
| 124 | `outing_hiyori_1` | 3 | 1 | 20 | 10 |
| 125 | `ch1_kuraudo_cameo` | 3 | 0 | 20 | — |
| 126 | `outing_ageha_1` | 3 | 0 | 20 | — |

### `data/dialogue/ch1_incognito.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 127 | `ch1_reviewer_cameo` | 3 | 1 | 21 | 11 |
| 128 | `ch1_uezono_cameo` | 3 | 0 | 21 | — |
| 129 | `ch1_reviewer_payoff` | 3 | 0 | 21 | — |

### `data/dialogue/ch1_interval.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 130 | `interval_day1_morning_win` | 3 | 0 | 21 | — |
| 131 | `interval_day1_naru_lime` | 3 | 0 | 21 | — |
| 132 | `interval_day2_adam_lime` | 3 | 0 | 21 | — |
| 133 | `interval_day3_sumi_call` | 3 | 0 | 21 | — |
| 134 | `interval_day5_eve` | 3 | 0 | 21 | — |

### `data/dialogue/ch1_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 135 | `ch1_opening` | 3 | 1 | 22 | 12 |
| 136 | `ch1_salaryman_regular` | 3 | 0 | 22 | — |
| 137 | `ch1_day5_sumi_story` | 3 | 0 | 22 | — |
| 138 | `ch1_day7_last_night` | 3 | 0 | 22 | — |
| 139 | `ch1_cold_open` | 3 | 1 | 23 | 13 |
| 140 | `ch1_tutorial_oneesan_dry` | 3 | 0 | 23 | — |
| 141 | `ch1_tutorial_oneesan` | 3 | 1 | 24 | 14 |
| 142 | `ch1_salaryman_nickname` | 3 | 0 | 24 | — |
| 143 | `ch1_meet_rivals` | 3 | 0 | 24 | — |
| 144 | `ch1_salaryman_change` | 3 | 0 | 24 | — |
| 145 | `ch1_tsumugi_sketch` | 3 | 0 | 24 | — |
| 146 | `ch1_tsumugi_departure` | 3 | 0 | 24 | — |

### `data/dialogue/ch1_minto.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 147 | `ch1_minto_first` | 3 | 0 | 24 | — |
| 148 | `ch1_minto_second` | 3 | 0 | 24 | — |
| 149 | `ch1_minto_identity_reveal` | 3 | 0 | 24 | — |
| 150 | `ch1_minto_third` | 3 | 1 | 25 | 15 |
| 151 | `ch1_minto_fourth` | 3 | 0 | 25 | — |
| 152 | `ch1_minto_phantom_smell` | 3 | 1 | 26 | 16 |
| 153 | `ch1_minto_fifth` | 3 | 1 | 27 | 17 |
| 154 | `ch1_minto_private_1` | 3 | 0 | 27 | — |
| 155 | `ch1_minto_after_ch1` | 3 | 0 | 27 | — |
| 156 | `ch1_minto_after_ch1_firstshop` | 3 | 0 | 27 | — |
| 157 | `ch1_minto_group_regulars` | 3 | 1 | 28 | 18 |
| 158 | `ch1_minto_side_seat` | 3 | 0 | 28 | — |
| 159 | `ch1_minto_quiet_hello` | 3 | 0 | 28 | — |
| 160 | `ch1_minto_timer_hand` | 3 | 1 | 29 | 19 |
| 161 | `ch1_minto_cheki_keep` | 3 | 0 | 29 | — |
| 162 | `ch1_minto_cool_mint` | 3 | 0 | 29 | — |
| 163 | `minto_cheki_ask` | 3 | 0 | 29 | — |
| 164 | `minto_cheki_take` | 3 | 0 | 29 | — |
| 165 | `minto_cheki_heart` | 3 | 0 | 29 | — |
| 166 | `minto_cheki_cheek_peace` | 3 | 0 | 29 | — |
| 167 | `minto_cheki_devil_horns` | 3 | 0 | 29 | — |
| 168 | `minto_cheki_mint_sprig` | 3 | 0 | 29 | — |
| 169 | `minto_cheki_finger_heart` | 3 | 0 | 29 | — |
| 170 | `minto_cheki_chin_rest` | 3 | 0 | 29 | — |
| 171 | `minto_cheki_salute` | 3 | 0 | 29 | — |
| 172 | `minto_cheki_cheek_heart` | 3 | 0 | 29 | — |
| 173 | `minto_secret_cheki_hush` | 3 | 1 | 30 | 20 |
| 174 | `minto_secret_cheki_blush` | 3 | 0 | 30 | — |
| 175 | `minto_twoshot_stiff_peace` | 3 | 0 | 30 | — |
| 176 | `minto_twoshot_drink` | 3 | 1 | 31 | 21 |
| 177 | `minto_twoshot_horns_prank` | 3 | 0 | 31 | — |
| 178 | `minto_twoshot_side_by_side` | 3 | 1 | 32 | 22 |

### `data/dialogue/ch1_naru.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 179 | `ch1_naru_cafe_intro` | 3 | 0 | 32 | — |
| 180 | `ch1_naru_first` | 3 | 1 | 33 | 23 |
| 181 | `ch1_naru_second` | 3 | 1 | 34 | 24 |
| 182 | `ch1_naru_third` | 3 | 0 | 34 | — |
| 183 | `ch1_naru_fourth` | 3 | 0 | 34 | — |
| 184 | `ch1_naru_fifth` | 3 | 0 | 34 | — |
| 185 | `ch1_naru_promise` | 3 | 0 | 34 | — |
| 186 | `ch1_naru_group_regulars` | 3 | 0 | 34 | — |
| 187 | `ch1_naru_after_return` | 3 | 0 | 34 | — |
| 188 | `ch1_naru_after_return_firstshop` | 3 | 0 | 34 | — |

### `data/dialogue/ch1_rio.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 189 | `ch1_rio_first` | 3 | 0 | 34 | — |
| 190 | `ch1_rio_second` | 3 | 1 | 35 | 25 |
| 191 | `ch1_rio_third` | 3 | 0 | 35 | — |
| 192 | `ch1_rio_fourth` | 3 | 0 | 35 | — |
| 193 | `ch1_rio_fifth` | 3 | 0 | 35 | — |
| 194 | `ch1_rio_sixth` | 3 | 1 | 36 | 26 |
| 195 | `ch1_rio_repeat` | 3 | 0 | 36 | — |
| 196 | `ch1_rio_repeat_b` | 3 | 0 | 36 | — |
| 197 | `ch1_rio_repeat_c` | 3 | 0 | 36 | — |
| 198 | `ch1_rio_repeat_d` | 3 | 0 | 36 | — |
| 199 | `ch1_rio_prototype_night` | 3 | 1 | 37 | 27 |
| 200 | `ch1_rio_blueberry_report` | 3 | 0 | 37 | — |
| 201 | `ch1_rio_lot_return` | 3 | 0 | 37 | — |
| 202 | `ch1_rio_name_blank` | 3 | 1 | 38 | 28 |
| 203 | `ch1_rio_unsigned` | 3 | 0 | 38 | — |
| 204 | `ch1_rio_practice_note` | 3 | 2 | 40 | 29、30 |
| 205 | `ch1_rio_strip_spill` | 3 | 0 | 40 | — |
| 206 | `ch1_rio_tired_nose` | 3 | 1 | 41 | 31 |
| 207 | `ch1_rio_recheck` | 3 | 0 | 41 | — |
| 208 | `ch1_shop_rio_first` | 3 | 1 | 42 | 32 |
| 209 | `ch1_shop_rio_return` | 3 | 0 | 42 | — |
| 210 | `ch1_shop_rio_errand` | 3 | 0 | 42 | — |
| 211 | `ch1_shop_rio_monitor` | 3 | 0 | 42 | — |
| 212 | `ch1_shop_clerk` | 3 | 0 | 42 | — |
| 213 | `ch1_shop_rio_delivery` | 3 | 0 | 42 | — |

### `data/dialogue/ch1_spots.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 214 | `ch1_choizap_first` | 3 | 0 | 42 | — |
| 215 | `ch1_kannon_visit` | 3 | 0 | 42 | — |
| 216 | `ch1_cafe_visit` | 3 | 0 | 42 | — |
| 217 | `ch1_c_station_visit` | 3 | 2 | 44 | 33、34 |
| 218 | `cs_staff_greeting` | 3 | 1 | 45 | 35 |
| 219 | `cs_customer_rumor` | 3 | 0 | 45 | — |
| 220 | `cs_stage_setup` | 3 | 1 | 46 | 36 |
| 221 | `cs_regular_chat` | 3 | 0 | 46 | — |
| 222 | `cs_sensu_glimpse` | 3 | 0 | 46 | — |
| 223 | `cs_kemuri_solo` | 3 | 1 | 47 | 37 |
| 224 | `cs_kemuri_sample` | 3 | 1 | 48 | 38 |
| 225 | `kannon_cat` | 3 | 0 | 48 | — |
| 226 | `kannon_sweep` | 3 | 0 | 48 | — |
| 227 | `kannon_pigeons` | 3 | 0 | 48 | — |
| 228 | `kannon_incense` | 3 | 0 | 48 | — |
| 229 | `kannon_steps` | 3 | 0 | 48 | — |
| 230 | `kannon_banners` | 3 | 0 | 48 | — |
| 231 | `cafe_herb_tea` | 3 | 0 | 48 | — |
| 232 | `cafe_counter_watch` | 3 | 0 | 48 | — |
| 233 | `cafe_crowd` | 3 | 0 | 48 | — |
| 234 | `cafe_baked` | 3 | 0 | 48 | — |
| 235 | `cafe_terrace` | 3 | 0 | 48 | — |
| 236 | `cafe_record` | 3 | 0 | 48 | — |
| 237 | `cafe_cold_brew` | 3 | 0 | 48 | — |
| 238 | `choizap_lesson` | 3 | 0 | 48 | — |
| 239 | `choizap_mirror` | 3 | 0 | 48 | — |
| 240 | `choizap_scenery` | 3 | 0 | 48 | — |
| 241 | `choizap_dumbbell` | 3 | 0 | 48 | — |
| 242 | `choizap_stretch` | 3 | 0 | 48 | — |
| 243 | `choizap_posture` | 3 | 0 | 48 | — |
| 244 | `kannon_adam` | 3 | 0 | 48 | — |
| 245 | `kannon_adam_pakki` | 3 | 0 | 48 | — |
| 246 | `kannon_growth_intro` | 3 | 0 | 48 | — |
| 247 | `kannon_oldman` | 3 | 0 | 48 | — |
| 248 | `kannon_rain` | 3 | 0 | 48 | — |
| 249 | `kannon_rain_drops` | 3 | 0 | 48 | — |
| 250 | `cafe_naru_break` | 3 | 0 | 48 | — |
| 251 | `cafe_master_quiz` | 3 | 0 | 48 | — |
| 252 | `cafe_window_rain` | 3 | 0 | 48 | — |
| 253 | `cafe_rain_full` | 3 | 0 | 48 | — |
| 254 | `choizap_oldman` | 3 | 0 | 48 | — |
| 255 | `choizap_minto` | 3 | 0 | 48 | — |
| 256 | `cs_uezono_taste` | 3 | 1 | 49 | 39 |
| 257 | `cs_pakki_rehearsal` | 3 | 0 | 49 | — |
| 258 | `cs_prep_line` | 3 | 1 | 50 | 40 |
| 259 | `cafe_uezono_break` | 3 | 0 | 50 | — |
| 260 | `choizap_naru` | 3 | 0 | 50 | — |
| 261 | `cafe_naru_followup` | 3 | 0 | 50 | — |
| 262 | `kannon_adam_followup` | 3 | 0 | 50 | — |
| 263 | `choizap_minto_followup` | 3 | 0 | 50 | — |
| 264 | `cafe_naru_rio` | 3 | 0 | 50 | — |
| 265 | `cafe_naru_rio_followup` | 3 | 0 | 50 | — |
| 266 | `cafe_naru_rio_followup_rio` | 3 | 0 | 50 | — |
| 267 | `kannon_adam_lunch` | 3 | 0 | 50 | — |
| 268 | `kannon_adam_lunch_followup` | 3 | 0 | 50 | — |
| 269 | `samechan_minto_followup` | 3 | 0 | 50 | — |
| 270 | `hiyori_minto_seat_followup` | 3 | 0 | 50 | — |

### `data/dialogue/ch1_sumi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 271 | `ch1_sumi_cube_coals` | 3 | 0 | 50 | — |
| 272 | `ch1_sumi_tutorial` | 3 | 0 | 50 | — |
| 273 | `ch1_sumi_basics` | 3 | 0 | 50 | — |
| 274 | `ch1_sumi_basics_followup` | 3 | 1 | 51 | 41 |
| 275 | `ch1_sumi_training` | 3 | 0 | 51 | — |
| 276 | `ch1_sumi_secret` | 3 | 0 | 51 | — |
| 277 | `ch1_sumi_closing` | 3 | 0 | 51 | — |
| 278 | `ch1_sumi_final` | 3 | 1 | 52 | 42 |
| 279 | `ch1_sumi_eve` | 3 | 1 | 53 | 43 |
| 280 | `ch1_sumi_home_rig` | 3 | 1 | 54 | 44 |
| 281 | `ch1_sumi_home_rig_homecoming` | 3 | 0 | 54 | — |
| 282 | `ch1_sumi_attack` | 3 | 0 | 54 | — |

### `data/dialogue/ch1_tournament.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 283 | `ch1_tournament_arrival` | 3 | 1 | 55 | 45 |
| 284 | `ch1_tournament_opening` | 3 | 1 | 56 | 46 |
| 285 | `ch1_tournament_match` | 3 | 0 | 56 | — |
| 286 | `ch1_tournament_served` | 3 | 0 | 56 | — |
| 287 | `ch1_tournament_judging` | 3 | 3 | 59 | 47、48、49 |
| 288 | `ch1_tournament_reveal` | 3 | 0 | 59 | — |
| 289 | `ch1_tournament_after` | 3 | 3 | 62 | 50、51、52 |
| 290 | `ch1_tournament_r1_end` | 3 | 1 | 63 | 53 |
| 291 | `ch1_tournament_r2_end` | 3 | 0 | 63 | — |
| 292 | `ch1_tournament_r3_end` | 3 | 0 | 63 | — |
| 293 | `ch1_tournament_defeat` | 3 | 1 | 64 | 54 |
| 294 | `ch1_craft_recognition_steady` | 3 | 0 | 64 | — |
| 295 | `ch1_craft_recognition_recovered` | 3 | 0 | 64 | — |
| 296 | `ch1_craft_recognition_care` | 3 | 0 | 64 | — |
| 297 | `ch1_craft_recognition_serve` | 3 | 0 | 64 | — |
| 298 | `ch1_craft_recognition_heat` | 3 | 0 | 64 | — |
| 299 | `ch1_craft_recognition_holes` | 3 | 0 | 64 | — |
| 300 | `ch1_craft_recognition_steam` | 3 | 0 | 64 | — |

### `data/dialogue/ch1_tsumugi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 301 | `ch1_tsumugi_first` | 3 | 1 | 65 | 55 |
| 302 | `ch1_tsumugi_second` | 3 | 0 | 65 | — |
| 303 | `ch1_tsumugi_third` | 3 | 0 | 65 | — |
| 304 | `ch1_tsumugi_fourth` | 3 | 0 | 65 | — |
| 305 | `ch1_tsumugi_fifth` | 3 | 0 | 65 | — |
| 306 | `ch1_tsumugi_smoke_color` | 3 | 0 | 65 | — |
| 307 | `ch1_tsumugi_eve` | 3 | 0 | 65 | — |
| 308 | `ch1_tsumugi_research` | 3 | 0 | 65 | — |
| 309 | `ch1_tsumugi_work_in_progress` | 3 | 0 | 65 | — |
| 310 | `ch1_tsumugi_one_ear` | 3 | 1 | 66 | 56 |
| 311 | `ch1_tsumugi_short_tail` | 3 | 0 | 66 | — |
| 312 | `ch1_tsumugi_window_line` | 3 | 1 | 67 | 57 |
| 313 | `ch1_tsumugi_pen_down` | 3 | 1 | 68 | 58 |
| 314 | `ch1_tsumugi_low_water` | 3 | 0 | 68 | — |
| 315 | `ch1_tsumugi_steam_color` | 3 | 1 | 69 | 59 |
| 316 | `ch1_tsumugi_pink_smoke` | 3 | 0 | 69 | — |

### `data/dialogue/ch2_ageha_story.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 317 | `remake_ch2_ageha_scout` | 3 | 2 | 71 | 60、61 |
| 318 | `remake_ch2_ageha_gyaru` | 3 | 0 | 71 | — |
| 319 | `remake_ch2_ageha_newcomer` | 3 | 1 | 72 | 62 |
| 320 | `ch2_ageha_bond_question` | 3 | 0 | 72 | — |
| 321 | `remake_ch2_ageha_magazine` | 3 | 0 | 72 | — |
| 322 | `remake_ch2_ageha_gummy` | 3 | 0 | 72 | — |
| 323 | `ch2_ageha_bond_finale` | 3 | 0 | 72 | — |
| 324 | `remake_ch2_ageha_badday` | 3 | 1 | 73 | 63 |
| 325 | `remake_ch2_ageha_tasting` | 3 | 5 | 78 | 64、65、66、67、68 |
| 326 | `remake_ch2_ageha_slump` | 3 | 1 | 79 | 69 |
| 327 | `remake_ch2_ageha_repeat_b` | 3 | 0 | 79 | — |
| 328 | `remake_ch2_ageha_repeat_c` | 3 | 0 | 79 | — |
| 329 | `remake_ch2_ageha_repeat_d` | 3 | 0 | 79 | — |
| 330 | `remake_ch2_ageha_repeat_g` | 3 | 0 | 79 | — |
| 331 | `remake_ch2_ageha_repeat_h` | 3 | 0 | 79 | — |
| 332 | `remake_ch2_ageha_repeat_i` | 3 | 0 | 79 | — |

### `data/dialogue/ch2_choice_echoes.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 333 | `remake_ch2_eve_choices` | 3 | 0 | 79 | — |

### `data/dialogue/ch2_city.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 334 | `ch2_city_arrival` | 3 | 1 | 80 | 70 |
| 335 | `ch2_city_ageha` | 3 | 0 | 80 | — |
| 336 | `ch2_city_ageha_farewell` | 3 | 0 | 80 | — |
| 337 | `ch2_city_kumicho` | 3 | 1 | 81 | 71 |
| 338 | `ch2_city_kumicho_farewell` | 3 | 0 | 81 | — |
| 339 | `ch2_city_kuraudo` | 3 | 0 | 81 | — |
| 340 | `ch2_city_kuraudo_farewell` | 3 | 0 | 81 | — |
| 341 | `ch2_city_c_station` | 3 | 1 | 82 | 72 |
| 342 | `ch2_city_return` | 3 | 1 | 83 | 73 |
| 343 | `ch2_city_ageha_inside` | 3 | 0 | 83 | — |
| 344 | `ch2_city_kumicho_inside` | 3 | 1 | 84 | 74 |
| 345 | `ch2_city_kuraudo_inside` | 3 | 0 | 84 | — |
| 346 | `ch2_commute_morning_regulars` | 3 | 1 | 85 | 75 |
| 347 | `ch2_commute_return_tonari` | 3 | 0 | 85 | — |
| 348 | `ch2_commute_morning_doze` | 3 | 0 | 85 | — |
| 349 | `ch2_commute_return_window` | 3 | 0 | 85 | — |
| 350 | `ch2_commute_morning_corner` | 3 | 0 | 85 | — |
| 351 | `ch2_commute_return_vocab` | 3 | 0 | 85 | — |
| 352 | `ch2_commute_morning_signs` | 3 | 1 | 86 | 76 |
| 353 | `ch2_commute_return_wake` | 3 | 0 | 86 | — |
| 354 | `ch2_commute_morning_scores` | 3 | 1 | 87 | 77 |
| 355 | `ch2_commute_return_reunion` | 3 | 1 | 88 | 78 |

### `data/dialogue/ch2_city_guests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 356 | `ch2_city_guest_ageha_first` | 3 | 0 | 88 | — |
| 357 | `ch2_city_guest_ageha_repeat` | 3 | 1 | 89 | 79 |
| 358 | `ch2_city_guest_kumicho_first` | 3 | 0 | 89 | — |
| 359 | `ch2_city_guest_kumicho_repeat` | 3 | 0 | 89 | — |
| 360 | `ch2_city_guest_kumicho_repeat_b` | 3 | 0 | 89 | — |
| 361 | `ch2_city_guest_kumicho_repeat_c` | 3 | 0 | 89 | — |
| 362 | `ch2_city_guest_kuraudo_first` | 3 | 0 | 89 | — |
| 363 | `ch2_city_guest_kuraudo_repeat` | 3 | 0 | 89 | — |
| 364 | `ch2_city_guest_kuraudo_repeat_b` | 3 | 0 | 89 | — |
| 365 | `ch2_city_guest_kuraudo_repeat_c` | 3 | 0 | 89 | — |

### `data/dialogue/ch2_deliveries.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 366 | `remake_ch2_delivery_offer` | 3 | 1 | 90 | 80 |
| 367 | `remake_ch2_delivery_ageha` | 3 | 0 | 90 | — |
| 368 | `remake_ch2_delivery_kumicho` | 3 | 0 | 90 | — |
| 369 | `remake_ch2_delivery_kuraudo` | 3 | 0 | 90 | — |
| 370 | `remake_ch2_kuraudo_trpg` | 3 | 0 | 90 | — |
| 371 | `remake_ch2_ageha_aquarium` | 3 | 0 | 90 | — |
| 372 | `remake_ch2_kumicho_sento` | 3 | 0 | 90 | — |
| 373 | `remake_ch2_aquarium_visit` | 3 | 0 | 90 | — |
| 374 | `remake_ch2_aquarium_repeat` | 3 | 0 | 90 | — |
| 375 | `remake_ch2_aquarium_repeat_b` | 3 | 0 | 90 | — |
| 376 | `remake_ch2_aquarium_repeat_c` | 3 | 0 | 90 | — |
| 377 | `remake_ch2_aquarium_repeat_d` | 3 | 0 | 90 | — |
| 378 | `remake_ch2_aquarium_repeat_e` | 3 | 0 | 90 | — |
| 379 | `remake_ch2_aquarium_repeat_f` | 3 | 0 | 90 | — |
| 380 | `remake_ch2_aquarium_repeat_g` | 3 | 1 | 91 | 81 |
| 381 | `remake_ch2_aquarium_repeat_h` | 3 | 0 | 91 | — |
| 382 | `remake_ch2_sento_visit` | 3 | 0 | 91 | — |
| 383 | `remake_ch2_sento_repeat` | 3 | 0 | 91 | — |
| 384 | `remake_ch2_sento_repeat_b` | 3 | 0 | 91 | — |
| 385 | `remake_ch2_sento_repeat_c` | 3 | 0 | 91 | — |
| 386 | `remake_ch2_sento_repeat_d` | 3 | 0 | 91 | — |
| 387 | `remake_ch2_sento_repeat_e` | 3 | 0 | 91 | — |
| 388 | `remake_ch2_sento_repeat_f` | 3 | 0 | 91 | — |
| 389 | `remake_ch2_sento_repeat_g` | 3 | 0 | 91 | — |
| 390 | `remake_ch2_sento_repeat_h` | 3 | 0 | 91 | — |
| 391 | `remake_ch2_aquarium_look` | 3 | 0 | 91 | — |
| 392 | `remake_ch2_sento_look` | 3 | 0 | 91 | — |
| 393 | `remake_ch2_ageha_purikura` | 3 | 0 | 91 | — |
| 394 | `remake_ch2_purikura_invite` | 3 | 0 | 91 | — |
| 395 | `remake_ch2_purikura_match` | 3 | 0 | 91 | — |
| 396 | `remake_ch2_purikura_choose` | 3 | 0 | 91 | — |
| 397 | `remake_ch2_purikura_solo` | 3 | 0 | 91 | — |
| 398 | `remake_ch2_purikura_solo_again` | 3 | 0 | 91 | — |
| 399 | `remake_ch2_purikura_pair` | 3 | 0 | 91 | — |
| 400 | `remake_ch2_purikura_guest` | 3 | 0 | 91 | — |
| 401 | `remake_ch2_ryuji_melty_greeting` | 3 | 0 | 91 | — |
| 402 | `remake_ch2_purikura_trio` | 3 | 0 | 91 | — |
| 403 | `remake_ch2_purikura_ryuji` | 3 | 0 | 91 | — |
| 404 | `remake_ch2_kuraudo_melty_greeting` | 3 | 0 | 91 | — |
| 405 | `remake_ch2_kuraudo_purikura_after` | 3 | 0 | 91 | — |
| 406 | `remake_ch2_chain_look` | 3 | 0 | 91 | — |
| 407 | `remake_ch2_chain_visit` | 3 | 0 | 91 | — |
| 408 | `remake_ch2_chain_repeat` | 3 | 0 | 91 | — |
| 409 | `remake_ch2_chain_repeat_b` | 3 | 1 | 92 | 82 |
| 410 | `remake_ch2_chain_repeat_c` | 3 | 1 | 93 | 83 |
| 411 | `remake_ch2_chain_repeat_d` | 3 | 0 | 93 | — |
| 412 | `remake_ch2_chain_repeat_e` | 3 | 0 | 93 | — |
| 413 | `remake_ch2_chain_repeat_f` | 3 | 1 | 94 | 84 |
| 414 | `remake_ch2_chain_repeat_g` | 3 | 0 | 94 | — |
| 415 | `remake_ch2_chain_repeat_h` | 3 | 0 | 94 | — |

### `data/dialogue/ch2_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 416 | `ch2_rest_notebook` | 3 | 1 | 95 | 85 |
| 417 | `cafe_ch2_commute` | 3 | 0 | 95 | — |
| 418 | `cafe_ch2_taste` | 3 | 0 | 95 | — |
| 419 | `kannon_ch2_wish` | 3 | 1 | 96 | 86 |
| 420 | `choizap_ch2_numbers` | 3 | 0 | 96 | — |
| 421 | `cs_ch2_haze` | 3 | 0 | 96 | — |
| 422 | `ch2_rio_taste` | 3 | 1 | 97 | 87 |
| 423 | `ch2_rio_strawberry` | 3 | 0 | 97 | — |
| 424 | `ch2_prep_basics_intro` | 3 | 0 | 97 | — |
| 425 | `ch2_prep_basics_end` | 3 | 0 | 97 | — |
| 426 | `ch2_prep_basics_failed` | 3 | 0 | 97 | — |
| 427 | `ch2_prep_midcheck_intro` | 3 | 1 | 98 | 88 |
| 428 | `ch2_prep_midcheck_good` | 3 | 0 | 98 | — |
| 429 | `ch2_prep_midcheck_rough` | 3 | 0 | 98 | — |
| 430 | `ch2_prep_midcheck_failed` | 3 | 2 | 100 | 89、90 |
| 431 | `ch2_prep_rehearsal_intro` | 3 | 0 | 100 | — |
| 432 | `ch2_prep_rehearsal_great` | 3 | 0 | 100 | — |
| 433 | `ch2_prep_rehearsal_good` | 3 | 1 | 101 | 91 |
| 434 | `ch2_prep_rehearsal_rough` | 3 | 0 | 101 | — |
| 435 | `ch2_prep_rehearsal_burnt` | 3 | 1 | 102 | 92 |
| 436 | `ch2_prep_rehearsal_drill` | 3 | 1 | 103 | 93 |
| 437 | `cafe_ch2_foam` | 3 | 0 | 103 | — |
| 438 | `cafe_ch2_clock` | 3 | 1 | 104 | 94 |
| 439 | `kannon_ch2_omikuji` | 3 | 1 | 105 | 95 |
| 440 | `kannon_ch2_incense` | 3 | 1 | 106 | 96 |
| 441 | `choizap_ch2_stairs` | 3 | 1 | 107 | 97 |
| 442 | `choizap_ch2_neck` | 3 | 0 | 107 | — |
| 443 | `cafe_ch2_rain` | 3 | 0 | 107 | — |
| 444 | `choizap_ch2_rain` | 3 | 0 | 107 | — |
| 445 | `cs_ch2_rain` | 3 | 0 | 107 | — |
| 446 | `ch2_rest_rain` | 3 | 0 | 107 | — |
| 447 | `ch2_rio_city_scent` | 3 | 1 | 108 | 98 |
| 448 | `ch2_minto_commute_frame` | 3 | 2 | 110 | 99、100 |
| 449 | `ch2_adam_dream_blueprint` | 3 | 0 | 110 | — |
| 450 | `ch2_adam_ticket_machine` | 3 | 0 | 110 | — |
| 451 | `cs_ch2_new_staff` | 3 | 1 | 111 | 101 |
| 452 | `cs_ch2_candy` | 3 | 1 | 112 | 102 |
| 453 | `cafe_ch2_uezono` | 3 | 0 | 112 | — |
| 454 | `ch2_samechan_resting_shark` | 3 | 0 | 112 | — |
| 455 | `ch2_minto_lost_pass` | 3 | 1 | 113 | 103 |
| 456 | `ch2_minto_mint_scale` | 3 | 1 | 114 | 104 |
| 457 | `ch2_rio_rush_hour` | 3 | 1 | 115 | 105 |
| 458 | `ch2_samechan_remora_seat` | 3 | 0 | 115 | — |
| 459 | `ch2_samechan_spare_teeth` | 3 | 0 | 115 | — |
| 460 | `ch2_hiyori_health_check` | 3 | 0 | 115 | — |
| 461 | `ch2_hiyori_capsule_toy` | 3 | 1 | 116 | 106 |
| 462 | `ch2_adam_yuzugaya_apples` | 3 | 2 | 118 | 107、108 |
| 463 | `ch2_adam_out_of_stock` | 3 | 1 | 119 | 109 |
| 464 | `ch2_naru_sign_light` | 3 | 0 | 119 | — |
| 465 | `ch2_minto_nickname_notes` | 3 | 0 | 119 | — |
| 466 | `ch2_rio_plain_lunch` | 3 | 1 | 120 | 110 |
| 467 | `ch2_adam_apple_errand` | 3 | 0 | 120 | — |
| 468 | `ch2_samechan_poster` | 3 | 1 | 121 | 111 |
| 469 | `ch2_hiyori_mirror_pose` | 3 | 0 | 121 | — |
| 470 | `ch2_minto_umbrella_day` | 3 | 1 | 122 | 112 |
| 471 | `ch2_rio_label_words` | 3 | 0 | 122 | — |
| 472 | `ch2_adam_peel_record` | 3 | 0 | 122 | — |
| 473 | `ch2_samechan_menu_letters` | 3 | 0 | 122 | — |
| 474 | `ch2_hiyori_commute_poem` | 3 | 0 | 122 | — |
| 475 | `ch2_tsumugi_charcoal_bread` | 3 | 0 | 122 | — |
| 476 | `ch2_tsumugi_train_cat` | 3 | 2 | 124 | 113、114 |
| 477 | `ch2_tsumugi_customer_seat` | 3 | 1 | 125 | 115 |
| 478 | `ch2_naru_montblanc` | 3 | 0 | 125 | — |
| 479 | `kannon_ch2_coin` | 3 | 0 | 125 | — |
| 480 | `kannon_ch2_temizu` | 3 | 1 | 126 | 116 |
| 481 | `choizap_ch2_aircon` | 3 | 0 | 126 | — |
| 482 | `choizap_ch2_balance` | 3 | 0 | 126 | — |
| 483 | `choizap_ch2_shoelace` | 3 | 0 | 126 | — |
| 484 | `cafe_ch2_shiori_walk` | 3 | 1 | 127 | 117 |
| 485 | `ch2_tsumugi_window_paper` | 3 | 0 | 127 | — |

### `data/dialogue/ch2_isolation.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 486 | `ch2_naru_warm` | 3 | 0 | 127 | — |
| 487 | `ch2_naru_confrontation` | 3 | 1 | 128 | 118 |
| 488 | `ch2_adam_distance` | 3 | 2 | 130 | 119、120 |
| 489 | `ch2_minto_warning` | 3 | 0 | 130 | — |
| 490 | `ch2_naru_window` | 3 | 1 | 131 | 121 |
| 491 | `ch2_tsumugi_color` | 3 | 0 | 131 | — |

### `data/dialogue/ch2_kumicho.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 492 | `ch2_kumicho_first` | 3 | 1 | 132 | 122 |
| 493 | `ch2_kumicho_second` | 3 | 0 | 132 | — |
| 494 | `ch2_kumicho_third` | 3 | 0 | 132 | — |
| 495 | `ch2_kumicho_fourth` | 3 | 0 | 132 | — |
| 496 | `ch2_kumicho_fifth` | 3 | 0 | 132 | — |
| 497 | `ch2_kumicho_sixth` | 3 | 0 | 132 | — |
| 498 | `outing_kumicho_1` | 3 | 1 | 133 | 123 |
| 499 | `ch2_kumicho_bond_finale` | 3 | 0 | 133 | — |
| 500 | `ch2_kumicho_after_ch2` | 3 | 0 | 133 | — |
| 501 | `ch5_kumicho_usual` | 3 | 0 | 133 | — |
| 502 | `ch2_kumicho_after_ch2_firstshop` | 3 | 0 | 133 | — |

### `data/dialogue/ch2_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 503 | `ch2_abyss_baito` | 3 | 0 | 133 | — |
| 504 | `ch2_slump_taste` | 3 | 1 | 134 | 124 |
| 505 | `ch2_sofa_burn` | 3 | 1 | 135 | 125 |
| 506 | `ch2_kumicho_greeting` | 3 | 1 | 136 | 126 |
| 507 | `ch2_pre_tournament_realisation` | 3 | 1 | 137 | 127 |
| 508 | `ch2_coal_together` | 3 | 1 | 138 | 128 |
| 509 | `ch2_lingering_smell` | 3 | 1 | 139 | 129 |
| 510 | `ch2_sumi_silence` | 3 | 0 | 139 | — |
| 511 | `ch2_strawberry_sample` | 3 | 1 | 140 | 130 |
| 512 | `ch2_strawberry_trial_intro` | 3 | 0 | 140 | — |
| 513 | `ch2_strawberry_trial_gentle` | 3 | 0 | 140 | — |
| 514 | `ch2_strawberry_trial_hot` | 3 | 0 | 140 | — |
| 515 | `ch2_strawberry_trial_thin` | 3 | 0 | 140 | — |
| 516 | `ch2_strawberry_trial_no_berry` | 3 | 0 | 140 | — |
| 517 | `ch2_title_customer_half` | 3 | 0 | 140 | — |
| 518 | `ch2_title_customer_back` | 3 | 0 | 140 | — |
| 519 | `ch2_kemuri_thermometer` | 3 | 1 | 141 | 131 |
| 520 | `ch2_samechan_tasting_seats` | 3 | 0 | 141 | — |

### `data/dialogue/ch2_preparation.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 521 | `remake_ch2_ageha_chat` | 3 | 0 | 141 | — |
| 522 | `remake_ch2_kumicho_chat` | 3 | 0 | 141 | — |
| 523 | `remake_ch2_kuraudo_chat` | 3 | 0 | 141 | — |
| 524 | `remake_ch2_ageha_repeat` | 3 | 0 | 141 | — |
| 525 | `remake_ch2_kumicho_repeat` | 3 | 0 | 141 | — |
| 526 | `remake_ch2_kumicho_repeat_b` | 3 | 0 | 141 | — |
| 527 | `remake_ch2_kumicho_repeat_c` | 3 | 0 | 141 | — |
| 528 | `remake_ch2_kumicho_repeat_d` | 3 | 0 | 141 | — |
| 529 | `remake_ch2_kuraudo_repeat` | 3 | 0 | 141 | — |
| 530 | `remake_ch2_kuraudo_repeat_b` | 3 | 0 | 141 | — |
| 531 | `remake_ch2_kuraudo_repeat_c` | 3 | 0 | 141 | — |
| 532 | `remake_ch2_kuraudo_repeat_d` | 3 | 0 | 141 | — |
| 533 | `remake_ch2_ageha_followup` | 3 | 0 | 141 | — |
| 534 | `remake_ch2_kumicho_followup` | 3 | 1 | 142 | 132 |
| 535 | `remake_ch2_kumicho_revisit` | 3 | 0 | 142 | — |
| 536 | `remake_ch2_kuraudo_followup` | 3 | 1 | 143 | 133 |
| 537 | `remake_ch2_kuraudo_revisit` | 3 | 1 | 144 | 134 |
| 538 | `remake_ch2_ageha_repeat_e` | 3 | 0 | 144 | — |
| 539 | `remake_ch2_ageha_repeat_f` | 3 | 1 | 145 | 135 |
| 540 | `remake_ch2_kumicho_repeat_e` | 3 | 1 | 146 | 136 |
| 541 | `remake_ch2_kumicho_repeat_f` | 3 | 0 | 146 | — |
| 542 | `remake_ch2_kumicho_repeat_g` | 3 | 0 | 146 | — |
| 543 | `remake_ch2_kumicho_repeat_h` | 3 | 0 | 146 | — |
| 544 | `remake_ch2_kumicho_repeat_i` | 3 | 1 | 147 | 137 |
| 545 | `remake_ch2_kuraudo_repeat_e` | 3 | 0 | 147 | — |
| 546 | `remake_ch2_kuraudo_repeat_f` | 3 | 0 | 147 | — |
| 547 | `remake_ch2_kuraudo_repeat_g` | 3 | 2 | 149 | 138、139 |
| 548 | `remake_ch2_kuraudo_repeat_h` | 3 | 0 | 149 | — |
| 549 | `remake_ch2_kuraudo_repeat_i` | 3 | 0 | 149 | — |

### `data/dialogue/ch2_rei.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 550 | `ch2_kuraudo_first` | 3 | 1 | 150 | 140 |
| 551 | `ch2_kuraudo_second` | 3 | 0 | 150 | — |
| 552 | `ch2_kuraudo_third` | 3 | 1 | 151 | 141 |
| 553 | `ch2_kuraudo_fourth` | 3 | 0 | 151 | — |
| 554 | `ch2_kuraudo_fifth` | 3 | 1 | 152 | 142 |
| 555 | `ch2_kuraudo_sixth` | 3 | 0 | 152 | — |
| 556 | `outing_kuraudo_1` | 3 | 0 | 152 | — |
| 557 | `ch2_kuraudo_bond_finale` | 3 | 1 | 153 | 143 |
| 558 | `ch2_kuraudo_group_concert_prep` | 3 | 2 | 155 | 144、145 |
| 559 | `ch3_prep_kuraudo_live` | 3 | 1 | 156 | 146 |

### `data/dialogue/ch2_story_extra.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 560 | `ch2_ent_clinic` | 3 | 1 | 157 | 147 |
| 561 | `ch2_naru_lunch` | 3 | 1 | 158 | 148 |
| 562 | `ch2_ageha_lesson` | 3 | 0 | 158 | — |
| 563 | `ch2_full_house_help` | 3 | 0 | 158 | — |
| 564 | `ch2_morning_notes` | 3 | 1 | 159 | 149 |
| 565 | `ch2_phone_score_sheet` | 3 | 1 | 160 | 150 |

### `data/dialogue/ch2_tonari_talks.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 566 | `ch2_shift_talk_fare` | 3 | 1 | 161 | 151 |
| 567 | `ch2_shift_talk_three_shops` | 3 | 2 | 163 | 152、153 |
| 568 | `ch2_shift_talk_receipts` | 3 | 0 | 163 | — |
| 569 | `ch2_shift_talk_tsumugi_board` | 3 | 0 | 163 | — |
| 570 | `ch2_shift_talk_student` | 3 | 0 | 163 | — |
| 571 | `ch2_shift_talk_supper` | 3 | 0 | 163 | — |
| 572 | `ch2_shift_talk_one_hose` | 3 | 0 | 163 | — |
| 573 | `ch2_shift_talk_lost_box` | 3 | 0 | 163 | — |
| 574 | `ch2_shift_talk_first_timer` | 3 | 2 | 165 | 154、155 |
| 575 | `ch2_shift_talk_cd_player` | 3 | 1 | 166 | 156 |
| 576 | `ch2_shift_talk_same_seat` | 3 | 0 | 166 | — |
| 577 | `ch2_shift_talk_burnt_finger` | 3 | 1 | 167 | 157 |
| 578 | `ch2_shift_talk_salaryman` | 3 | 0 | 167 | — |
| 579 | `ch2_shift_talk_tsumugi_ash` | 3 | 0 | 167 | — |
| 580 | `ch2_shift_talk_tsumugi_backs` | 3 | 0 | 167 | — |
| 581 | `ch2_shift_talk_tsumugi_hands` | 3 | 1 | 168 | 158 |
| 582 | `ch2_shift_talk_water_line` | 3 | 2 | 170 | 159、160 |
| 583 | `ch2_shift_talk_my_mouthpiece` | 3 | 0 | 170 | — |
| 584 | `ch2_shift_talk_short_one` | 3 | 0 | 170 | — |
| 585 | `ch2_shift_talk_early_coal` | 3 | 1 | 171 | 161 |
| 586 | `ch2_shift_talk_last_visit` | 3 | 0 | 171 | — |

### `data/dialogue/ch2_tournament.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 587 | `ch2_tournament_lobby` | 3 | 1 | 172 | 162 |
| 588 | `ch2_tournament_entrance` | 3 | 1 | 173 | 163 |
| 589 | `ch2_tournament_stations` | 3 | 1 | 174 | 164 |
| 590 | `ch2_tournament_rules` | 3 | 0 | 174 | — |
| 591 | `ch2_tournament_verdict` | 3 | 1 | 175 | 165 |
| 592 | `ch2_tournament_farewell` | 3 | 1 | 176 | 166 |
| 593 | `ch2_tournament_tasteless` | 3 | 1 | 177 | 167 |
| 594 | `ch2_tournament_ageha_heart` | 3 | 0 | 177 | — |

### `data/dialogue/ch3_activities.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 595 | `ch3_choizap_day` | 3 | 0 | 177 | — |
| 596 | `ch3_choizap_night` | 3 | 1 | 178 | 168 |
| 597 | `ch3_choizap_app` | 3 | 0 | 178 | — |
| 598 | `ch3_choizap_lunch` | 3 | 1 | 179 | 169 |
| 599 | `ch3_choizap_locker` | 3 | 0 | 179 | — |
| 600 | `ch3_choizap_mirror` | 3 | 0 | 179 | — |
| 601 | `ch3_choizap_cleaning` | 3 | 0 | 179 | — |
| 602 | `ch3_choizap_train` | 3 | 0 | 179 | — |
| 603 | `ch3_choizap_squat` | 3 | 0 | 179 | — |
| 604 | `ch3_choizap_regular` | 3 | 0 | 179 | — |
| 605 | `ch3_choizap_bottle` | 3 | 1 | 180 | 170 |
| 606 | `ch3_choizap_treadmill` | 3 | 1 | 181 | 171 |
| 607 | `ch3_choizap_plank` | 3 | 0 | 181 | — |
| 608 | `ch3_choizap_scale` | 3 | 1 | 182 | 172 |

### `data/dialogue/ch3_ch4_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 609 | `ch3_prep_adam` | 3 | 0 | 182 | — |
| 610 | `ch3_prep_minto` | 3 | 0 | 182 | — |
| 611 | `ch3_prep_rio` | 3 | 0 | 182 | — |
| 612 | `ch3_prep_samechan` | 3 | 0 | 182 | — |
| 613 | `ch4_prep_adam` | 3 | 0 | 182 | — |
| 614 | `ch4_prep_minto` | 3 | 0 | 182 | — |
| 615 | `ch4_prep_rio` | 3 | 0 | 182 | — |
| 616 | `ch4_prep_samechan` | 3 | 0 | 182 | — |
| 617 | `ch3_prep_tsumugi` | 3 | 0 | 182 | — |
| 618 | `ch3_prep_hiyori` | 3 | 0 | 182 | — |
| 619 | `ch3_prep_ageha` | 3 | 0 | 182 | — |
| 620 | `ch3_prep_kumicho` | 3 | 0 | 182 | — |
| 621 | `ch3_prep_kuraudo` | 3 | 0 | 182 | — |

### `data/dialogue/ch3_club.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 622 | `ch3_club_first` | 3 | 0 | 182 | — |
| 623 | `ch5_club_first` | 3 | 0 | 182 | — |
| 624 | `ch3_club_first_after` | 3 | 2 | 184 | 173、174 |
| 625 | `ch3_club_a_talk` | 3 | 0 | 184 | — |
| 626 | `ch3_club_floor_edge` | 3 | 0 | 184 | — |
| 627 | `ch3_club_shoes` | 3 | 0 | 184 | — |
| 628 | `ch3_club_low_corner` | 3 | 0 | 184 | — |
| 629 | `venue_yoru_greet` | 3 | 0 | 184 | — |
| 630 | `venue_yoru_return` | 3 | 0 | 184 | — |
| 631 | `venue_yoru_set_S` | 3 | 0 | 184 | — |
| 632 | `venue_yoru_set_A` | 3 | 0 | 184 | — |
| 633 | `venue_yoru_set_B` | 3 | 0 | 184 | — |
| 634 | `venue_yoru_set_C` | 3 | 0 | 184 | — |
| 635 | `ch3_club_request` | 3 | 0 | 184 | — |
| 636 | `ch3_club_last_set` | 3 | 0 | 184 | — |

### `data/dialogue/ch3_deliveries.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 637 | `ch3_delivery_offer` | 3 | 0 | 184 | — |
| 638 | `ch3_delivery_ayatori` | 3 | 1 | 185 | 175 |
| 639 | `ch3_delivery_steve` | 3 | 0 | 185 | — |
| 640 | `ch3_delivery_volk` | 3 | 1 | 186 | 176 |
| 641 | `ch3_delivery_return` | 3 | 1 | 187 | 177 |

### `data/dialogue/ch3_departure.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 642 | `ch3_prep_opening` | 3 | 1 | 188 | 178 |
| 643 | `ch3_prep_clinic` | 3 | 0 | 188 | — |
| 644 | `ch3_prep_farewell` | 3 | 0 | 188 | — |
| 645 | `ch3_train_departure` | 3 | 1 | 189 | 179 |

### `data/dialogue/ch3_double_apple.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 646 | `ch3_mukai_arrival` | 3 | 0 | 189 | — |
| 647 | `ch3_double_apple_incident` | 3 | 1 | 190 | 180 |
| 648 | `ch3_minto_small_lies` | 3 | 0 | 190 | — |
| 649 | `ch3_daily_cup_1` | 3 | 1 | 191 | 181 |
| 650 | `ch3_work_without_taste` | 3 | 1 | 192 | 182 |
| 651 | `ch3_taste_return` | 3 | 0 | 192 | — |
| 652 | `ch3_rest_before_recovery` | 3 | 1 | 193 | 183 |

### `data/dialogue/ch3_growth_party.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 653 | `ch3_growth_pizza_party` | 3 | 1 | 194 | 184 |

### `data/dialogue/ch3_home_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 654 | `ch3_home_call_sumi_fan` | 3 | 0 | 194 | — |
| 655 | `ch3_home_call_adam_exit` | 3 | 0 | 194 | — |
| 656 | `ch3_home_call_samechan_movie` | 3 | 0 | 194 | — |
| 657 | `ch3_home_call_rio_face` | 3 | 1 | 195 | 185 |
| 658 | `ch3_home_call_sumi_pocket` | 3 | 0 | 195 | — |
| 659 | `ch3_home_call_kumicho_bow` | 3 | 0 | 195 | — |
| 660 | `ch3_home_call_kuraudo_last_song` | 3 | 0 | 195 | — |
| 661 | `ch3_home_call_minto_frame` | 3 | 1 | 196 | 186 |
| 662 | `ch3_home_call_sumi_pudding` | 3 | 1 | 197 | 187 |
| 663 | `ch3_home_call_samechan_aquarium` | 3 | 0 | 197 | — |
| 664 | `ch3_home_call_tsumugi_reserved_seat` | 3 | 2 | 199 | 188、189 |
| 665 | `ch3_home_call_ageha_curtain` | 3 | 0 | 199 | — |
| 666 | `ch3_home_call_hiyori_umbrella` | 3 | 1 | 200 | 190 |
| 667 | `ch3_home_call_adam_menu_back` | 3 | 0 | 200 | — |
| 668 | `ch3_home_call_rio_attachment` | 3 | 0 | 200 | — |
| 669 | `ch3_home_call_kumicho_glasses` | 3 | 2 | 202 | 191、192 |
| 670 | `ch3_home_call_kuraudo_wrong_case` | 3 | 1 | 203 | 193 |
| 671 | `ch3_home_call_tsumugi_blue` | 3 | 0 | 203 | — |
| 672 | `ch3_home_call_adam_park` | 3 | 0 | 203 | — |

### `data/dialogue/ch3_kumogama.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 673 | `ch3_kumogama_first` | 3 | 0 | 203 | — |
| 674 | `ch3_kumogama_guide` | 3 | 0 | 203 | — |
| 675 | `ch3_kumogama_return` | 3 | 0 | 203 | — |
| 676 | `ch3_kumogama_firing` | 3 | 0 | 203 | — |
| 677 | `ch3_kumogama_drying` | 3 | 0 | 203 | — |
| 678 | `ch3_kumogama_pickup` | 3 | 0 | 203 | — |
| 679 | `ch3_kumogama_photo` | 3 | 0 | 203 | — |

### `data/dialogue/ch3_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 680 | `ch3_opening` | 3 | 1 | 204 | 194 |
| 681 | `ch3_registration` | 3 | 0 | 204 | — |
| 682 | `ch3_individuality_doubt` | 3 | 1 | 205 | 195 |
| 683 | `ch3_tokyo_shop_gap` | 3 | 2 | 207 | 196、197 |
| 684 | `ch3_abyss_recovery` | 3 | 2 | 209 | 198、199 |
| 685 | `ch3_naru_contact_before_tournament` | 3 | 0 | 209 | — |
| 686 | `ch3_naru_work` | 3 | 0 | 209 | — |
| 687 | `ch3_tournament_eve` | 3 | 2 | 211 | 200、201 |
| 688 | `ch3_tournament_day` | 3 | 2 | 213 | 202、203 |
| 689 | `ch3_national_craft` | 3 | 1 | 214 | 204 |
| 690 | `ch3_national_adjustment` | 3 | 2 | 216 | 205、206 |
| 691 | `ch3_national_result` | 3 | 2 | 218 | 207、208 |
| 692 | `ch3_abyss_hotel` | 3 | 1 | 219 | 209 |
| 693 | `ch3_mashiro_recovery` | 3 | 0 | 219 | — |
| 694 | `ch3_naru_reconcile` | 3 | 0 | 219 | — |
| 695 | `ch3_enmaku_cleanup` | 3 | 2 | 221 | 210、211 |
| 696 | `ch3_home_customer` | 3 | 1 | 222 | 212 |
| 697 | `ch3_tsumugi_result` | 3 | 1 | 223 | 213 |
| 698 | `ch3_ageha_reunion` | 3 | 1 | 224 | 214 |
| 699 | `ch3_national_defeat` | 3 | 0 | 224 | — |
| 700 | `ch3_strategy` | 3 | 1 | 225 | 215 |

### `data/dialogue/ch3_mashiro.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 701 | `ch3_mashiro_play_1` | 3 | 0 | 225 | — |
| 702 | `ch3_mashiro_play_2` | 3 | 1 | 226 | 216 |
| 703 | `ch3_mashiro_play_3` | 3 | 0 | 226 | — |
| 704 | `ch3_mashiro_practice` | 3 | 1 | 227 | 217 |
| 705 | `ch3_mashiro_black_tea` | 3 | 0 | 227 | — |
| 706 | `ch3_mashiro_bond_question` | 3 | 0 | 227 | — |
| 707 | `ch3_mashiro_bond_finale` | 3 | 0 | 227 | — |
| 708 | `ch3_mashiro_timer_side` | 3 | 0 | 227 | — |
| 709 | `ch3_mashiro_cup_warm` | 3 | 1 | 228 | 218 |
| 710 | `ch3_mashiro_glass_cloth` | 3 | 2 | 230 | 219、220 |
| 711 | `ch3_mashiro_leaf_rest` | 3 | 0 | 230 | — |
| 712 | `ch3_mashiro_bench_tea` | 3 | 0 | 230 | — |
| 713 | `ch3_mashiro_toolbox` | 3 | 0 | 230 | — |
| 714 | `ch3_mashiro_doze` | 3 | 0 | 230 | — |
| 715 | `ch3_mashiro_heavy_room` | 3 | 0 | 230 | — |
| 716 | `ch3_mashiro_star_tea` | 3 | 0 | 230 | — |
| 717 | `ch3_mashiro_star_tea_arrow` | 3 | 1 | 231 | 221 |
| 718 | `ch3_mashiro_mukai_syrup_shelf` | 3 | 1 | 232 | 222 |
| 719 | `ch3_mashiro_mukai_shelf_tags` | 3 | 0 | 232 | — |
| 720 | `mashiro_time_counter` | 3 | 0 | 232 | — |
| 721 | `mashiro_time_train` | 3 | 0 | 232 | — |
| 722 | `mashiro_time_errand` | 3 | 0 | 232 | — |
| 723 | `mashiro_time_braid` | 3 | 0 | 232 | — |
| 724 | `mashiro_time_cat` | 3 | 0 | 232 | — |
| 725 | `mashiro_time_towel` | 3 | 0 | 232 | — |
| 726 | `mashiro_time_jacket` | 3 | 1 | 233 | 223 |
| 727 | `mashiro_time_mug` | 3 | 0 | 233 | — |
| 728 | `mashiro_time_aries_cup` | 3 | 1 | 234 | 224 |
| 729 | `mashiro_time_sagittarius_cup` | 3 | 1 | 235 | 225 |
| 730 | `ch3_mashiro_curry` | 3 | 2 | 237 | 226、227 |

### `data/dialogue/ch3_mukai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 731 | `ch3_mukai_intro` | 3 | 1 | 238 | 228 |
| 732 | `ch3_cigarman_rumor` | 3 | 0 | 238 | — |
| 733 | `ch3_cigarman_shadow` | 3 | 1 | 239 | 229 |
| 734 | `ch3_mukai_latte_cat` | 3 | 0 | 239 | — |
| 735 | `ch3_mukai_no_hat` | 3 | 0 | 239 | — |
| 736 | `ch3_cigarman_trace` | 3 | 0 | 239 | — |
| 737 | `ch3_mukai_after_tournament` | 3 | 2 | 241 | 230、231 |
| 738 | `ch3_mukai_yoru_playlist` | 3 | 0 | 241 | — |
| 739 | `ch3_mukai_scale_coffee` | 3 | 1 | 242 | 232 |
| 740 | `ch3_mukai_tetsuko` | 3 | 0 | 242 | — |
| 741 | `ch3_mukai_sign_bulb` | 3 | 0 | 242 | — |
| 742 | `ch3_mukai_breaker` | 3 | 1 | 243 | 233 |
| 743 | `ch3_mukai_wrong_beans` | 3 | 0 | 243 | — |
| 744 | `ch3_mukai_ayatori_beans` | 3 | 1 | 244 | 234 |
| 745 | `ch3_mukai_birthday` | 3 | 2 | 246 | 235、236 |
| 746 | `ch3_mukai_chalkboard` | 3 | 0 | 246 | — |

### `data/dialogue/ch3_outings.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 747 | `ch3_outing_mukai_help_lost` | 3 | 1 | 247 | 237 |
| 748 | `ch3_outing_mukai_help` | 3 | 1 | 248 | 238 |
| 749 | `ch3_outing_mukai_help_lost_b` | 3 | 2 | 250 | 239、240 |
| 750 | `ch3_outing_mukai_help_lost_c` | 3 | 1 | 251 | 241 |
| 751 | `ch3_outing_mukai_help_b` | 3 | 1 | 252 | 242 |
| 752 | `ch3_outing_mukai_help_c` | 3 | 1 | 253 | 243 |
| 753 | `ch3_outing_mukai_help_lost_d` | 3 | 2 | 255 | 244、245 |
| 754 | `ch3_outing_mukai_help_lost_e` | 3 | 1 | 256 | 246 |
| 755 | `ch3_outing_mukai_help_lost_f` | 3 | 1 | 257 | 247 |
| 756 | `ch3_outing_mukai_help_d` | 3 | 1 | 258 | 248 |
| 757 | `ch3_outing_mukai_help_e` | 3 | 1 | 259 | 249 |
| 758 | `ch3_outing_mukai_help_f` | 3 | 2 | 261 | 250、251 |
| 759 | `ch3_outing_enmaku_notes` | 3 | 1 | 262 | 252 |
| 760 | `ch3_outing_enmaku_answer` | 3 | 1 | 263 | 253 |
| 761 | `ch3_outing_steve_timer` | 3 | 1 | 264 | 254 |
| 762 | `ch3_outing_mukai_steve` | 3 | 0 | 264 | — |
| 763 | `ch3_outing_park_walk_day` | 3 | 0 | 264 | — |
| 764 | `ch3_outing_park_walk_night` | 3 | 0 | 264 | — |
| 765 | `ch3_outing_tetsuko` | 3 | 1 | 265 | 255 |
| 766 | `ch3_outing_tetsuko_name` | 3 | 0 | 265 | — |
| 767 | `ch3_outing_tetsuko_brush` | 3 | 0 | 265 | — |
| 768 | `ch3_outing_tetsuko_wait` | 3 | 1 | 266 | 256 |
| 769 | `ch3_outing_tetsuko_trust` | 3 | 0 | 266 | — |
| 770 | `ch3_outing_tetsuko_lap` | 3 | 0 | 266 | — |
| 771 | `ch3_outing_tetsuko_belly` | 3 | 0 | 266 | — |
| 772 | `ch3_outing_tetsuko_door` | 3 | 0 | 266 | — |
| 773 | `ch3_outing_tetsuko_box` | 3 | 0 | 266 | — |
| 774 | `ch3_outing_tetsuko_sit` | 3 | 0 | 266 | — |
| 775 | `ch3_outing_tetsuko_tongue` | 3 | 0 | 266 | — |
| 776 | `ch3_outing_mukai_steve_b` | 3 | 0 | 266 | — |
| 777 | `ch3_outing_mukai_steve_c` | 3 | 0 | 266 | — |
| 778 | `ch3_outing_enmaku_visit` | 3 | 0 | 266 | — |
| 779 | `ch3_outing_enmaku_visit_b` | 3 | 0 | 266 | — |
| 780 | `ch3_outing_enmaku_visit_c` | 3 | 1 | 267 | 257 |
| 781 | `ch3_outing_steve_visit` | 3 | 0 | 267 | — |
| 782 | `ch3_outing_steve_visit_b` | 3 | 1 | 268 | 258 |
| 783 | `ch3_outing_park_walk_day_b` | 3 | 1 | 269 | 259 |
| 784 | `ch3_outing_park_walk_day_c` | 3 | 0 | 269 | — |
| 785 | `ch3_outing_park_walk_day_d` | 3 | 0 | 269 | — |
| 786 | `ch3_outing_park_walk_day_e` | 3 | 0 | 269 | — |
| 787 | `ch3_outing_park_walk_day_f` | 3 | 0 | 269 | — |
| 788 | `ch3_outing_park_walk_day_g` | 3 | 1 | 270 | 260 |
| 789 | `ch3_outing_park_walk_day_h` | 3 | 0 | 270 | — |
| 790 | `ch3_outing_park_walk_night_b` | 3 | 0 | 270 | — |
| 791 | `ch3_outing_park_walk_night_c` | 3 | 0 | 270 | — |
| 792 | `ch3_outing_park_walk_night_d` | 3 | 0 | 270 | — |
| 793 | `ch3_outing_park_walk_night_e` | 3 | 0 | 270 | — |
| 794 | `ch3_outing_park_walk_night_f` | 3 | 1 | 271 | 261 |
| 795 | `ch3_outing_park_walk_night_g` | 3 | 0 | 271 | — |
| 796 | `ch3_outing_park_walk_night_h` | 3 | 1 | 272 | 262 |
| 797 | `ch3_outing_enmaku_visit_d` | 3 | 1 | 273 | 263 |
| 798 | `ch3_outing_enmaku_visit_e` | 3 | 2 | 275 | 264、265 |
| 799 | `ch3_outing_enmaku_visit_f` | 3 | 0 | 275 | — |
| 800 | `ch3_outing_enmaku_visit_g` | 3 | 0 | 275 | — |
| 801 | `ch3_outing_enmaku_visit_h` | 3 | 0 | 275 | — |
| 802 | `ch3_outing_steve_visit_c` | 3 | 0 | 275 | — |
| 803 | `ch3_outing_steve_visit_d` | 3 | 0 | 275 | — |
| 804 | `ch3_outing_steve_visit_e` | 3 | 0 | 275 | — |
| 805 | `ch3_outing_steve_visit_f` | 3 | 0 | 275 | — |
| 806 | `ch3_outing_volk_visit` | 3 | 0 | 275 | — |
| 807 | `ch3_outing_volk_visit_b` | 3 | 2 | 277 | 266、267 |
| 808 | `ch3_outing_volk_visit_c` | 3 | 1 | 278 | 268 |
| 809 | `ch3_outing_volk_visit_d` | 3 | 0 | 278 | — |
| 810 | `ch3_outing_volk_visit_e` | 3 | 1 | 279 | 269 |
| 811 | `ch3_outing_volk_visit_f` | 3 | 0 | 279 | — |
| 812 | `ch3_outing_mukai_help_rain` | 3 | 1 | 280 | 270 |
| 813 | `ch3_outing_mukai_help_rain_b` | 3 | 0 | 280 | — |
| 814 | `ch3_outing_park_walk_day_rain` | 3 | 1 | 281 | 271 |
| 815 | `ch3_outing_park_walk_night_rain` | 3 | 1 | 282 | 272 |

### `data/dialogue/ch3_prologue.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 816 | `ch3_childhood_opening` | 3 | 0 | 282 | — |
| 817 | `ch3_ayatori_research` | 3 | 1 | 283 | 273 |
| 818 | `ch3_train_arrival` | 3 | 1 | 284 | 274 |

### `data/dialogue/ch3_rivals.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 819 | `ch3_ayatori_first` | 3 | 2 | 286 | 275、276 |
| 820 | `ch3_ayatori_bakery` | 3 | 0 | 286 | — |
| 821 | `ch3_ayatori_mukai_visit` | 3 | 2 | 288 | 277、278 |
| 822 | `ch3_ayatori_advice` | 3 | 2 | 290 | 279、280 |
| 823 | `ch3_steve_low_heat` | 3 | 2 | 292 | 281、282 |
| 824 | `ch3_emil_workshop` | 3 | 0 | 292 | — |
| 825 | `ch3_ayatori_lime` | 3 | 1 | 293 | 283 |
| 826 | `ch3_ayatori_bond_finale` | 3 | 2 | 295 | 284、285 |
| 827 | `ch3_steve_lime` | 3 | 1 | 296 | 286 |
| 828 | `ch3_steve_bond_finale` | 3 | 0 | 296 | — |
| 829 | `ch3_ayatori_mukai_served` | 3 | 1 | 297 | 287 |
| 830 | `ch3_ayatori_missed` | 3 | 0 | 297 | — |
| 831 | `ch3_ayatori_cleanup` | 3 | 1 | 298 | 288 |
| 832 | `ch3_ayatori_liar` | 3 | 1 | 299 | 289 |
| 833 | `ch3_ayatori_first_reply` | 3 | 1 | 300 | 290 |
| 834 | `ch3_steve_two_timers` | 3 | 1 | 301 | 291 |
| 835 | `ch3_steve_empty_seat` | 3 | 1 | 302 | 292 |
| 836 | `ch3_steve_smokehouse` | 3 | 0 | 302 | — |
| 837 | `ch3_steve_tongs` | 3 | 1 | 303 | 293 |
| 838 | `ch3_steve_watch` | 3 | 2 | 305 | 294、295 |
| 839 | `ch3_ayatori_steve_notes` | 3 | 2 | 307 | 296、297 |
| 840 | `outing_ayatori_1` | 3 | 0 | 307 | — |
| 841 | `outing_steve_1` | 3 | 0 | 307 | — |
| 842 | `ch3_ayatori_parcel` | 3 | 1 | 308 | 298 |
| 843 | `ch3_ayatori_owner_visit` | 3 | 0 | 308 | — |
| 844 | `ch3_ayatori_hoarse` | 3 | 0 | 308 | — |

### `data/dialogue/ch3_saku_mashiro.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 845 | `ch3_ayatori_mashiro_tea_tin` | 3 | 0 | 308 | — |
| 846 | `ch3_ayatori_mashiro_soon_back` | 3 | 0 | 308 | — |

### `data/dialogue/ch3_tokyo_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 847 | `ch3_tokyo_room_rest` | 3 | 0 | 308 | — |
| 848 | `ch3_tokyo_room_rest_b` | 3 | 0 | 308 | — |
| 849 | `ch3_tokyo_room_rest_c` | 3 | 0 | 308 | — |
| 850 | `ch3_tokyo_room_rest_d` | 3 | 0 | 308 | — |
| 851 | `ch3_tokyo_room_rest_e` | 3 | 0 | 308 | — |
| 852 | `ch3_tokyo_room_rest_f` | 3 | 0 | 308 | — |
| 853 | `ch3_tokyo_room_rest_g` | 3 | 0 | 308 | — |
| 854 | `ch3_tokyo_room_rest_h` | 3 | 1 | 309 | 299 |
| 855 | `ch3_tokyo_room_rest_i` | 3 | 0 | 309 | — |
| 856 | `ch3_tokyo_room_rest_j` | 3 | 0 | 309 | — |
| 857 | `ch3_tokyo_room_rest_k` | 3 | 0 | 309 | — |
| 858 | `ch3_tokyo_room_rest_rain` | 3 | 0 | 309 | — |

### `data/dialogue/ch3_trials.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 859 | `ch3_trial_ayatori_intro` | 3 | 0 | 309 | — |
| 860 | `ch3_trial_ayatori_end` | 3 | 1 | 310 | 300 |
| 861 | `ch3_trial_steve_intro` | 3 | 0 | 310 | — |
| 862 | `ch3_trial_steve_end` | 3 | 1 | 311 | 301 |

### `data/dialogue/ch3_tsumugi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 863 | `ch3_tsumugi_slump` | 3 | 0 | 311 | — |

### `data/dialogue/ch3_visits.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 864 | `ch3_visit_tsumugi_meetup` | 3 | 1 | 312 | 302 |
| 865 | `ch3_visit_tsumugi_date` | 3 | 1 | 313 | 303 |
| 866 | `ch3_visit_minto_meetup` | 3 | 0 | 313 | — |
| 867 | `ch3_visit_minto_date` | 3 | 0 | 313 | — |
| 868 | `ch3_visit_rio_meetup` | 3 | 1 | 314 | 304 |
| 869 | `ch3_visit_rio_date` | 3 | 0 | 314 | — |
| 870 | `ch3_visit_samechan_meetup` | 3 | 1 | 315 | 305 |
| 871 | `ch3_visit_samechan_date` | 3 | 0 | 315 | — |
| 872 | `ch3_visit_hiyori_meetup` | 3 | 0 | 315 | — |
| 873 | `ch3_visit_hiyori_date` | 3 | 0 | 315 | — |

### `data/dialogue/ch3_volk.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 874 | `ch3_volk_first` | 3 | 1 | 316 | 306 |
| 875 | `ch3_volk_second` | 3 | 1 | 317 | 307 |
| 876 | `ch3_volk_third` | 3 | 2 | 319 | 308、309 |
| 877 | `ch3_volk_fourth` | 3 | 1 | 320 | 310 |
| 878 | `ch3_volk_nightside` | 3 | 2 | 322 | 311、312 |
| 879 | `ch3_volk_after_ch3` | 3 | 0 | 322 | — |
| 880 | `ch3_volk_after_ch3_firstshop` | 3 | 0 | 322 | — |
| 881 | `ch3_volk_lime` | 3 | 0 | 322 | — |
| 882 | `ch3_volk_bond_finale` | 3 | 0 | 322 | — |
| 883 | `ch3_volk_fifth` | 3 | 1 | 323 | 313 |
| 884 | `ch3_volk_revisit` | 3 | 1 | 324 | 314 |
| 885 | `ch3_rival_volk_steve_greeting` | 3 | 1 | 325 | 315 |
| 886 | `ch3_rival_volk_steve_seat` | 3 | 0 | 325 | — |
| 887 | `outing_volk_1` | 3 | 0 | 325 | — |

### `data/dialogue/remake_ch1.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 888 | `remake_tutorial_offer` | 3 | 0 | 325 | — |
| 889 | `remake_repeat_sumi_0` | 3 | 0 | 325 | — |
| 890 | `remake_repeat_sumi_1` | 3 | 0 | 325 | — |
| 891 | `remake_repeat_sumi_2` | 3 | 0 | 325 | — |
| 892 | `remake_repeat_sumi_3` | 3 | 0 | 325 | — |
| 893 | `remake_repeat_tsumugi_0` | 3 | 0 | 325 | — |
| 894 | `remake_repeat_tsumugi_1` | 3 | 0 | 325 | — |
| 895 | `remake_repeat_tsumugi_2` | 3 | 0 | 325 | — |
| 896 | `remake_repeat_tsumugi_3` | 3 | 0 | 325 | — |
| 897 | `remake_repeat_naru_0` | 3 | 0 | 325 | — |
| 898 | `remake_repeat_naru_1` | 3 | 0 | 325 | — |
| 899 | `remake_repeat_naru_2` | 3 | 0 | 325 | — |
| 900 | `remake_repeat_naru_3` | 3 | 0 | 325 | — |
| 901 | `remake_repeat_adam_0` | 3 | 0 | 325 | — |
| 902 | `remake_repeat_adam_1` | 3 | 0 | 325 | — |
| 903 | `remake_repeat_adam_2` | 3 | 0 | 325 | — |
| 904 | `remake_repeat_adam_3` | 3 | 0 | 325 | — |
| 905 | `remake_repeat_adam_4` | 3 | 0 | 325 | — |
| 906 | `remake_repeat_minto_0` | 3 | 0 | 325 | — |
| 907 | `remake_repeat_minto_1` | 3 | 0 | 325 | — |
| 908 | `remake_repeat_minto_2` | 3 | 1 | 326 | 316 |
| 909 | `remake_repeat_minto_3` | 3 | 0 | 326 | — |
| 910 | `remake_tutorial_intro` | 3 | 0 | 326 | — |
| 911 | `remake_tutorial_intro_review` | 3 | 0 | 326 | — |
| 912 | `remake_tutorial_result` | 3 | 0 | 326 | — |
| 913 | `remake_tutorial_burnt` | 3 | 0 | 326 | — |
| 914 | `remake_midcheck` | 3 | 1 | 327 | 317 |
| 915 | `remake_rehearsal_intro` | 3 | 0 | 327 | — |
| 916 | `remake_rehearsal_great` | 3 | 0 | 327 | — |
| 917 | `remake_rehearsal_good` | 3 | 0 | 327 | — |
| 918 | `remake_rehearsal_rough` | 3 | 0 | 327 | — |
| 919 | `remake_rehearsal_burnt` | 3 | 0 | 327 | — |
| 920 | `remake_judging_intro` | 3 | 0 | 327 | — |
| 921 | `remake_defeat_follow` | 3 | 0 | 327 | — |
| 922 | `remake_sick_half` | 3 | 0 | 327 | — |
| 923 | `remake_sick_full` | 3 | 0 | 327 | — |
| 924 | `remake_rest` | 3 | 0 | 327 | — |
| 925 | `remake_rest_b` | 3 | 0 | 327 | — |
| 926 | `remake_rest_c` | 3 | 0 | 327 | — |
| 927 | `remake_rest_d` | 3 | 0 | 327 | — |
| 928 | `remake_rest_e` | 3 | 0 | 327 | — |
| 929 | `remake_rest_rain` | 3 | 0 | 327 | — |
| 930 | `remake_rest_day` | 3 | 0 | 327 | — |
| 931 | `remake_homecoming_0` | 3 | 0 | 327 | — |
| 932 | `remake_homecoming_1` | 3 | 0 | 327 | — |
| 933 | `remake_homecoming_2` | 3 | 0 | 327 | — |
| 934 | `remake_baito_start` | 3 | 0 | 327 | — |
| 935 | `tonari_floor_first` | 3 | 0 | 327 | — |
| 936 | `tonari_floor_start` | 3 | 0 | 327 | — |
| 937 | `remake_baito_end` | 3 | 0 | 327 | — |
| 938 | `remake_day1_errand_shop` | 3 | 0 | 327 | — |
| 939 | `remake_day1_errand_scout` | 3 | 1 | 328 | 318 |
| 940 | `remake_delivery_eden` | 3 | 0 | 328 | — |
| 941 | `remake_delivery_minto` | 3 | 0 | 328 | — |
| 942 | `remake_sumi_call_thanks` | 3 | 0 | 328 | — |
| 943 | `remake_sumi_after_shift` | 3 | 0 | 328 | — |
| 944 | `remake_sumi_axe_hint` | 3 | 0 | 328 | — |
| 945 | `remake_rain_opener` | 3 | 0 | 328 | — |
| 946 | `remake_repeat_tsumugi_rain` | 3 | 0 | 328 | — |
| 947 | `remake_round1_intro` | 3 | 0 | 328 | — |
| 948 | `remake_shuraba_minto_tsumugi` | 3 | 0 | 328 | — |
| 949 | `remake_shuraba_rio_tsumugi` | 3 | 0 | 328 | — |
| 950 | `remake_shuraba_minto_rio` | 3 | 0 | 328 | — |
| 951 | `remake_shuraba_all` | 3 | 0 | 328 | — |
| 952 | `remake_shuraba_hiyori_minto` | 3 | 1 | 329 | 319 |
| 953 | `remake_shuraba_hiyori_rio` | 3 | 0 | 329 | — |
| 954 | `remake_shuraba_hiyori_tsumugi` | 3 | 0 | 329 | — |
| 955 | `remake_shuraba_all_hiyori` | 3 | 0 | 329 | — |
| 956 | `remake_sick_tournament` | 3 | 0 | 329 | — |
| 957 | `remake_preparation_first` | 3 | 0 | 329 | — |
| 958 | `remake_preparation_first_end` | 3 | 0 | 329 | — |
| 959 | `remake_midcheck_intro` | 3 | 0 | 329 | — |
| 960 | `remake_round4_end` | 3 | 1 | 330 | 320 |
| 961 | `remake_delivery_minto_handoff` | 3 | 0 | 330 | — |
| 962 | `remake_preparation_review` | 3 | 1 | 331 | 321 |
| 963 | `remake_preparation_retry` | 3 | 0 | 331 | — |
| 964 | `remake_midcheck_review` | 3 | 0 | 331 | — |
| 965 | `remake_naru_duel_sendoff` | 3 | 0 | 331 | — |
| 966 | `remake_naru_duel_open` | 3 | 0 | 331 | — |
| 967 | `remake_naru_duel_result` | 3 | 0 | 331 | — |
| 968 | `remake_naru_duel_review` | 3 | 0 | 331 | — |
| 969 | `remake_naru_match_review` | 3 | 0 | 331 | — |
| 970 | `remake_preparation_failed` | 3 | 0 | 331 | — |
| 971 | `remake_preparation_failed_day3` | 3 | 0 | 331 | — |
| 972 | `remake_first_brew_order` | 3 | 0 | 331 | — |
| 973 | `remake_first_brew_assisted` | 3 | 0 | 331 | — |
| 974 | `remake_first_brew_response` | 3 | 0 | 331 | — |
| 975 | `remake_tutorial_retry` | 3 | 0 | 331 | — |
| 976 | `remake_delivery_report` | 3 | 0 | 331 | — |
| 977 | `remake_lemon_gift` | 3 | 0 | 331 | — |
| 978 | `remake_staff_practice` | 3 | 0 | 331 | — |
| 979 | `remake_first_brew_care_intro` | 3 | 0 | 331 | — |
| 980 | `remake_first_brew_care_dry` | 3 | 0 | 331 | — |
| 981 | `remake_first_brew_care_result` | 3 | 0 | 331 | — |

### `data/dialogue/remake_ch2.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 982 | `remake_ch2_departure` | 3 | 0 | 331 | — |
| 983 | `remake_ch2_day1_night` | 3 | 1 | 332 | 322 |
| 984 | `remake_ch2_eve_arrival` | 3 | 1 | 333 | 323 |
| 985 | `remake_ch2_eve_kuraudo` | 3 | 1 | 334 | 324 |

## [本編 第4〜5章・大会・エンディング](coverage/02.md)

### `data/dialogue/ch4_ageha_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 986 | `ch4_ageha_dubai_girlfriend` | 3 | 2 | 336 | 325、326 |
| 987 | `ch4_ageha_dubai_friend` | 3 | 0 | 336 | — |

### `data/dialogue/ch4_arrival_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 988 | `ch4_ageha_dubai_evening` | 3 | 1 | 337 | 327 |
| 989 | `ch4_minto_dubai_evening` | 3 | 0 | 337 | — |
| 990 | `ch4_rio_dubai_evening` | 3 | 0 | 337 | — |
| 991 | `ch4_tsumugi_dubai_evening` | 3 | 0 | 337 | — |
| 992 | `ch4_mashiro_dubai_evening` | 3 | 0 | 337 | — |
| 993 | `ch4_mashiro_dubai_friend_evening` | 3 | 0 | 337 | — |
| 994 | `ch4_tsumugi_dubai_friend_evening` | 3 | 0 | 337 | — |
| 995 | `ch4_minto_dubai_friend_evening` | 3 | 0 | 337 | — |
| 996 | `ch4_rio_dubai_friend_evening` | 3 | 0 | 337 | — |
| 997 | `ch4_ageha_dubai_friend_evening` | 3 | 1 | 338 | 328 |
| 998 | `ch4_samechan_dubai_friend_evening` | 3 | 0 | 338 | — |
| 999 | `ch4_hiyori_dubai_friend_evening` | 3 | 0 | 338 | — |

### `data/dialogue/ch4_beach.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1000 | `ch4_beach_open` | 3 | 0 | 338 | — |
| 1001 | `ch4_beach_group_open` | 3 | 1 | 339 | 329 |
| 1002 | `ch4_beach_group_many` | 3 | 0 | 339 | — |
| 1003 | `ch4_beach_join_tsumugi` | 3 | 0 | 339 | — |
| 1004 | `ch4_beach_join_minto` | 3 | 0 | 339 | — |
| 1005 | `ch4_beach_join_rio` | 3 | 0 | 339 | — |
| 1006 | `ch4_beach_join_ageha` | 3 | 0 | 339 | — |
| 1007 | `ch4_beach_join_mashiro` | 3 | 0 | 339 | — |
| 1008 | `ch4_beach_join_samechan` | 3 | 0 | 339 | — |
| 1009 | `ch4_beach_join_hiyori` | 3 | 0 | 339 | — |
| 1010 | `ch4_beach_join_noor` | 3 | 1 | 340 | 330 |
| 1011 | `ch4_beach_join_naru` | 3 | 0 | 340 | — |
| 1012 | `ch4_beach_join_adam` | 3 | 0 | 340 | — |
| 1013 | `ch4_beach_join_kumicho` | 3 | 0 | 340 | — |
| 1014 | `ch4_beach_join_kuraudo` | 3 | 0 | 340 | — |
| 1015 | `ch4_beach_join_ayatori` | 3 | 0 | 340 | — |
| 1016 | `ch4_beach_join_steve` | 3 | 0 | 340 | — |
| 1017 | `ch4_beach_join_volk` | 3 | 1 | 341 | 331 |
| 1018 | `ch4_beach_group_wave` | 3 | 0 | 341 | — |
| 1019 | `ch4_beach_wave_tsumugi` | 3 | 0 | 341 | — |
| 1020 | `ch4_beach_wave_minto` | 3 | 0 | 341 | — |
| 1021 | `ch4_beach_wave_rio` | 3 | 0 | 341 | — |
| 1022 | `ch4_beach_wave_ageha` | 3 | 0 | 341 | — |
| 1023 | `ch4_beach_wave_mashiro` | 3 | 0 | 341 | — |
| 1024 | `ch4_beach_wave_samechan` | 3 | 0 | 341 | — |
| 1025 | `ch4_beach_wave_hiyori` | 3 | 0 | 341 | — |
| 1026 | `ch4_beach_wave_noor` | 3 | 0 | 341 | — |
| 1027 | `ch4_beach_wave_naru` | 3 | 0 | 341 | — |
| 1028 | `ch4_beach_wave_adam` | 3 | 0 | 341 | — |
| 1029 | `ch4_beach_wave_kumicho` | 3 | 0 | 341 | — |
| 1030 | `ch4_beach_wave_kuraudo` | 3 | 0 | 341 | — |
| 1031 | `ch4_beach_wave_ayatori` | 3 | 0 | 341 | — |
| 1032 | `ch4_beach_wave_steve` | 3 | 0 | 341 | — |
| 1033 | `ch4_beach_wave_volk` | 3 | 0 | 341 | — |
| 1034 | `ch4_beach_group_dusk` | 3 | 0 | 341 | — |
| 1035 | `ch4_beach_lover_tsumugi` | 3 | 1 | 342 | 332 |
| 1036 | `ch4_beach_lover_minto` | 3 | 0 | 342 | — |
| 1037 | `ch4_beach_lover_ageha` | 3 | 0 | 342 | — |
| 1038 | `ch4_beach_lover_mashiro` | 3 | 0 | 342 | — |
| 1039 | `ch4_beach_lover_samechan` | 3 | 0 | 342 | — |
| 1040 | `ch4_beach_lover_hiyori` | 3 | 0 | 342 | — |
| 1041 | `ch4_beach_lover_noor` | 3 | 0 | 342 | — |
| 1042 | `ch4_beach_rio_lover` | 3 | 0 | 342 | — |
| 1043 | `ch4_beach_close` | 3 | 0 | 342 | — |
| 1044 | `ch4_beach_close_direct` | 3 | 0 | 342 | — |

### `data/dialogue/ch4_camel_race.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1045 | `ch4_camel_meet` | 3 | 0 | 342 | — |
| 1046 | `ch4_camel_invite` | 3 | 0 | 342 | — |
| 1047 | `ch4_camel_watch` | 3 | 1 | 343 | 333 |
| 1048 | `ch4_camel_result_win` | 3 | 0 | 343 | — |
| 1049 | `ch4_camel_result_place` | 3 | 0 | 343 | — |
| 1050 | `ch4_camel_result_last` | 3 | 0 | 343 | — |
| 1051 | `ch4_camel_replay` | 3 | 0 | 343 | — |
| 1052 | `ch4_camel_replay_best` | 3 | 0 | 343 | — |
| 1053 | `ch4_camel_replay_best_b` | 3 | 0 | 343 | — |
| 1054 | `ch4_camel_replay_best_c` | 3 | 0 | 343 | — |
| 1055 | `ch4_camel_replay_usual` | 3 | 0 | 343 | — |
| 1056 | `ch4_camel_replay_usual_b` | 3 | 1 | 344 | 334 |
| 1057 | `ch4_camel_replay_usual_c` | 3 | 0 | 344 | — |
| 1058 | `ch4_camel_replay_usual_d` | 3 | 0 | 344 | — |
| 1059 | `ch4_camel_name` | 3 | 1 | 345 | 335 |
| 1060 | `ch4_camel_master` | 3 | 0 | 345 | — |
| 1061 | `ch4_camel_stable_a` | 3 | 0 | 345 | — |
| 1062 | `ch4_camel_stable_b` | 3 | 0 | 345 | — |
| 1063 | `ch4_camel_stable_c` | 3 | 0 | 345 | — |

### `data/dialogue/ch4_companion.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1064 | `ch4_companion_tsumugi_1` | 3 | 0 | 345 | — |
| 1065 | `ch4_companion_tsumugi_2` | 3 | 1 | 346 | 336 |
| 1066 | `ch4_companion_tsumugi_3` | 3 | 0 | 346 | — |
| 1067 | `ch4_companion_tsumugi_4` | 3 | 0 | 346 | — |
| 1068 | `ch4_companion_minto_1` | 3 | 1 | 347 | 337 |
| 1069 | `ch4_companion_minto_2` | 3 | 1 | 348 | 338 |
| 1070 | `ch4_companion_minto_3` | 3 | 0 | 348 | — |
| 1071 | `ch4_companion_minto_4` | 3 | 1 | 349 | 339 |
| 1072 | `ch4_companion_rio_1` | 3 | 1 | 350 | 340 |
| 1073 | `ch4_companion_rio_2` | 3 | 1 | 351 | 341 |
| 1074 | `ch4_companion_rio_3` | 3 | 0 | 351 | — |
| 1075 | `ch4_companion_rio_4` | 3 | 1 | 352 | 342 |
| 1076 | `ch4_companion_ageha_1` | 3 | 1 | 353 | 343 |
| 1077 | `ch4_companion_ageha_2` | 3 | 1 | 354 | 344 |
| 1078 | `ch4_companion_ageha_3` | 3 | 0 | 354 | — |
| 1079 | `ch4_companion_ageha_4` | 3 | 1 | 355 | 345 |
| 1080 | `ch4_companion_mashiro_1` | 3 | 0 | 355 | — |
| 1081 | `ch4_companion_mashiro_2` | 3 | 1 | 356 | 346 |
| 1082 | `ch4_companion_mashiro_3` | 3 | 1 | 357 | 347 |
| 1083 | `ch4_companion_mashiro_4` | 3 | 1 | 358 | 348 |
| 1084 | `ch4_companion_samechan_1` | 3 | 1 | 359 | 349 |
| 1085 | `ch4_companion_samechan_2` | 3 | 1 | 360 | 350 |
| 1086 | `ch4_companion_samechan_3` | 3 | 0 | 360 | — |
| 1087 | `ch4_companion_samechan_4` | 3 | 1 | 361 | 351 |
| 1088 | `ch4_companion_hiyori_1` | 3 | 2 | 363 | 352、353 |
| 1089 | `ch4_companion_hiyori_2` | 3 | 2 | 365 | 354、355 |
| 1090 | `ch4_companion_hiyori_3` | 3 | 0 | 365 | — |
| 1091 | `ch4_companion_hiyori_4` | 3 | 1 | 366 | 356 |

### `data/dialogue/ch4_desert.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1092 | `ch4_noor_meet` | 3 | 0 | 366 | — |
| 1093 | `ch4_noor_talk2` | 3 | 1 | 367 | 357 |
| 1094 | `ch4_noor_cafe_3` | 3 | 1 | 368 | 358 |
| 1095 | `ch4_noor_invite` | 3 | 0 | 368 | — |
| 1096 | `ch4_noor_bond_question` | 3 | 0 | 368 | — |
| 1097 | `ch4_noor_cafe_4` | 3 | 1 | 369 | 359 |
| 1098 | `ch4_noor_cafe_chat_a` | 3 | 0 | 369 | — |
| 1099 | `ch4_noor_cafe_chat_b` | 3 | 0 | 369 | — |
| 1100 | `ch4_noor_cafe_chat_c` | 3 | 0 | 369 | — |
| 1101 | `ch4_noor_bond_finale` | 3 | 1 | 370 | 360 |
| 1102 | `ch4_desert_arrive` | 3 | 0 | 370 | — |
| 1103 | `ch4_desert_again` | 3 | 0 | 370 | — |
| 1104 | `ch4_desert_sunset_first` | 3 | 0 | 370 | — |
| 1105 | `ch4_desert_sunset_again` | 3 | 0 | 370 | — |
| 1106 | `ch4_desert_race_first_win` | 3 | 0 | 370 | — |
| 1107 | `ch4_desert_race_third_win` | 3 | 0 | 370 | — |
| 1108 | `ch4_desert_naru_arrive` | 3 | 0 | 370 | — |
| 1109 | `ch4_desert_naru_first_win` | 3 | 1 | 371 | 361 |
| 1110 | `venue_noor_result_S` | 3 | 0 | 371 | — |
| 1111 | `venue_noor_result_A` | 3 | 0 | 371 | — |
| 1112 | `venue_noor_result_B` | 3 | 0 | 371 | — |
| 1113 | `venue_noor_result_C` | 3 | 0 | 371 | — |
| 1114 | `venue_noor_race_win` | 3 | 0 | 371 | — |
| 1115 | `venue_naru_race_win` | 3 | 0 | 371 | — |
| 1116 | `venue_naru_race_lose` | 3 | 0 | 371 | — |

### `data/dialogue/ch4_dubai_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1117 | `ch4_souq_talk_b` | 3 | 0 | 371 | — |
| 1118 | `ch4_souq_talk_c` | 3 | 0 | 371 | — |
| 1119 | `ch4_souq_talk_d` | 3 | 0 | 371 | — |
| 1120 | `ch4_souq_talk_e` | 3 | 0 | 371 | — |
| 1121 | `ch4_souq_talk_f` | 3 | 0 | 371 | — |
| 1122 | `ch4_souq_talk_g` | 3 | 0 | 371 | — |
| 1123 | `ch4_festa_talk_b` | 3 | 0 | 371 | — |
| 1124 | `ch4_festa_talk_c` | 3 | 0 | 371 | — |
| 1125 | `ch4_festa_talk_d` | 3 | 0 | 371 | — |
| 1126 | `ch4_festa_talk_e` | 3 | 0 | 371 | — |
| 1127 | `ch4_festa_talk_f` | 3 | 0 | 371 | — |
| 1128 | `ch4_festa_talk_g` | 3 | 0 | 371 | — |
| 1129 | `ch4_festa_talk_h` | 3 | 1 | 372 | 362 |
| 1130 | `ch4_festa_talk_i` | 3 | 0 | 372 | — |
| 1131 | `ch4_cafe_talk_b` | 3 | 0 | 372 | — |
| 1132 | `ch4_cafe_talk_c` | 3 | 0 | 372 | — |
| 1133 | `ch4_cafe_talk_d` | 3 | 0 | 372 | — |
| 1134 | `ch4_cafe_talk_e` | 3 | 0 | 372 | — |
| 1135 | `ch4_cafe_talk_f` | 3 | 0 | 372 | — |
| 1136 | `ch4_alley_talk_c` | 3 | 0 | 372 | — |
| 1137 | `ch4_naru_dubai_1` | 3 | 0 | 372 | — |
| 1138 | `ch4_naru_dubai_2` | 3 | 0 | 372 | — |
| 1139 | `ch4_naru_dubai_3` | 3 | 0 | 372 | — |
| 1140 | `ch4_naru_dubai_4` | 3 | 0 | 372 | — |
| 1141 | `ch4_naru_dubai_5` | 3 | 0 | 372 | — |
| 1142 | `ch4_naru_dubai_6` | 3 | 1 | 373 | 363 |
| 1143 | `ch4_naru_dubai_7` | 3 | 0 | 373 | — |
| 1144 | `ch4_naru_dubai_8` | 3 | 0 | 373 | — |
| 1145 | `ch4_naru_dubai_9` | 3 | 0 | 373 | — |
| 1146 | `ch4_naru_dubai_10` | 3 | 0 | 373 | — |
| 1147 | `ch4_practice_hall_1` | 3 | 0 | 373 | — |
| 1148 | `ch4_practice_hall_2` | 3 | 0 | 373 | — |
| 1149 | `ch4_practice_hall_3` | 3 | 0 | 373 | — |
| 1150 | `ch4_practice_hall_4` | 3 | 0 | 373 | — |
| 1151 | `ch4_practice_hall_5` | 3 | 1 | 374 | 364 |
| 1152 | `ch4_practice_hall_6` | 3 | 0 | 374 | — |
| 1153 | `ch4_creek_walk_day` | 3 | 0 | 374 | — |
| 1154 | `ch4_creek_walk_night` | 3 | 0 | 374 | — |
| 1155 | `ch4_inn_trial_intro` | 3 | 0 | 374 | — |
| 1156 | `ch4_inn_trial_good` | 3 | 0 | 374 | — |
| 1157 | `ch4_inn_trial_rough` | 3 | 1 | 375 | 365 |
| 1158 | `ch4_inn_trial_failed` | 3 | 0 | 375 | — |
| 1159 | `ch4_rehearsal_intro` | 3 | 0 | 375 | — |
| 1160 | `ch4_rehearsal_great` | 3 | 1 | 376 | 366 |
| 1161 | `ch4_rehearsal_good` | 3 | 0 | 376 | — |
| 1162 | `ch4_rehearsal_rough` | 3 | 0 | 376 | — |
| 1163 | `ch4_rehearsal_burnt` | 3 | 0 | 376 | — |
| 1164 | `ch4_inn_rest` | 3 | 1 | 377 | 367 |
| 1165 | `ch4_dubai_taste_double_apple` | 3 | 0 | 377 | — |
| 1166 | `ch4_dubai_taste_double_apple_again` | 3 | 0 | 377 | — |
| 1167 | `ch4_dubai_taste_double_apple_again_b` | 3 | 0 | 377 | — |
| 1168 | `ch4_dubai_taste_double_apple_again_c` | 3 | 0 | 377 | — |
| 1169 | `ch4_dubai_taste_grape_mint` | 3 | 0 | 377 | — |
| 1170 | `ch4_dubai_taste_grape_mint_again` | 3 | 0 | 377 | — |
| 1171 | `ch4_dubai_taste_grape_mint_again_b` | 3 | 0 | 377 | — |
| 1172 | `ch4_dubai_taste_grape_mint_again_c` | 3 | 0 | 377 | — |
| 1173 | `ch4_dubai_taste_lemon_mint` | 3 | 0 | 377 | — |
| 1174 | `ch4_dubai_taste_lemon_mint_again` | 3 | 1 | 378 | 368 |
| 1175 | `ch4_dubai_taste_lemon_mint_again_b` | 3 | 0 | 378 | — |
| 1176 | `ch4_dubai_taste_lemon_mint_again_c` | 3 | 0 | 378 | — |
| 1177 | `ch4_dubai_taste_mint` | 3 | 0 | 378 | — |
| 1178 | `ch4_dubai_taste_mint_again` | 3 | 0 | 378 | — |
| 1179 | `ch4_dubai_taste_mint_again_b` | 3 | 0 | 378 | — |
| 1180 | `ch4_dubai_taste_mint_again_c` | 3 | 0 | 378 | — |
| 1181 | `ch4_cafe_culture_hose` | 3 | 0 | 378 | — |
| 1182 | `ch4_cafe_culture_coffee` | 3 | 0 | 378 | — |
| 1183 | `ch4_alley_culture_clay` | 3 | 0 | 378 | — |
| 1184 | `ch4_alley_culture_majlis` | 3 | 0 | 378 | — |
| 1185 | `ch4_alley_talk_d` | 3 | 0 | 378 | — |
| 1186 | `ch4_alley_talk_e` | 3 | 1 | 379 | 369 |
| 1187 | `ch4_alley_talk_f` | 3 | 0 | 379 | — |
| 1188 | `ch4_dubai_night_festa` | 3 | 0 | 379 | — |
| 1189 | `ch4_dubai_night_center_cafe` | 3 | 0 | 379 | — |
| 1190 | `ch4_dubai_night_alley_cafe` | 3 | 0 | 379 | — |
| 1191 | `ch4_dubai_night_longlong` | 3 | 0 | 379 | — |
| 1192 | `ch4_souq_stall_karak` | 3 | 0 | 379 | — |
| 1193 | `ch4_souq_stall_karak_b` | 3 | 0 | 379 | — |
| 1194 | `ch4_souq_stall_karak_c` | 3 | 0 | 379 | — |
| 1195 | `ch4_souq_stall_shawarma` | 3 | 0 | 379 | — |
| 1196 | `ch4_souq_stall_shawarma_b` | 3 | 0 | 379 | — |
| 1197 | `ch4_souq_stall_shawarma_c` | 3 | 0 | 379 | — |
| 1198 | `ch4_souq_stall_luqaimat` | 3 | 0 | 379 | — |
| 1199 | `ch4_souq_stall_luqaimat_b` | 3 | 0 | 379 | — |
| 1200 | `ch4_souq_stall_luqaimat_c` | 3 | 0 | 379 | — |
| 1201 | `ch4_inn_rest_b` | 3 | 0 | 379 | — |
| 1202 | `ch4_inn_rest_c` | 3 | 0 | 379 | — |
| 1203 | `ch4_inn_rest_d` | 3 | 0 | 379 | — |
| 1204 | `ch4_inn_rest_e` | 3 | 1 | 380 | 370 |
| 1205 | `ch4_sumi_call_b` | 3 | 0 | 380 | — |
| 1206 | `ch4_sumi_call_c` | 3 | 0 | 380 | — |
| 1207 | `ch4_sumi_call_d` | 3 | 0 | 380 | — |
| 1208 | `ch4_sumi_call_e` | 3 | 0 | 380 | — |
| 1209 | `ch4_souq_talk_h` | 3 | 1 | 381 | 371 |
| 1210 | `ch4_souq_talk_i` | 3 | 1 | 382 | 372 |
| 1211 | `ch4_cafe_talk_g` | 3 | 0 | 382 | — |
| 1212 | `ch4_cafe_talk_h` | 3 | 0 | 382 | — |
| 1213 | `ch4_alley_talk_g` | 3 | 1 | 383 | 373 |
| 1214 | `ch4_naru_dubai_11` | 3 | 1 | 384 | 374 |
| 1215 | `ch4_naru_dubai_12` | 3 | 0 | 384 | — |
| 1216 | `ch4_naru_dubai_13` | 3 | 0 | 384 | — |
| 1217 | `ch4_naru_dubai_14` | 3 | 0 | 384 | — |
| 1218 | `ch4_practice_hall_7` | 3 | 1 | 385 | 375 |
| 1219 | `ch4_practice_hall_8` | 3 | 0 | 385 | — |
| 1220 | `ch4_inn_rest_f` | 3 | 0 | 385 | — |
| 1221 | `ch4_inn_rest_g` | 3 | 0 | 385 | — |
| 1222 | `ch4_souq_talk_j` | 3 | 0 | 385 | — |
| 1223 | `ch4_cafe_talk_i` | 3 | 0 | 385 | — |
| 1224 | `ch4_alley_talk_h` | 3 | 1 | 386 | 376 |
| 1225 | `ch4_festa_talk_j` | 3 | 0 | 386 | — |
| 1226 | `ch4_inn_rest_h` | 3 | 0 | 386 | — |
| 1227 | `ch4_inn_rest_i` | 3 | 0 | 386 | — |

### `data/dialogue/ch4_dubai_story.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1228 | `ch4_story_briefing` | 3 | 1 | 387 | 377 |
| 1229 | `ch4_story_venue` | 3 | 0 | 387 | — |
| 1230 | `ch4_story_market` | 3 | 4 | 391 | 378、379、380、381 |
| 1231 | `ch4_story_sumi_call` | 3 | 2 | 393 | 382、383 |
| 1232 | `ch4_story_night_seats` | 3 | 2 | 395 | 384、385 |
| 1233 | `ch4_story_press` | 3 | 1 | 396 | 386 |
| 1234 | `ch4_story_yosegaki` | 3 | 0 | 396 | — |
| 1235 | `ch4_story_bench` | 3 | 0 | 396 | — |

### `data/dialogue/ch4_guests_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1236 | `ch4_adam_dubai` | 3 | 1 | 397 | 387 |
| 1237 | `ch4_kumicho_dubai` | 3 | 1 | 398 | 388 |
| 1238 | `ch4_kuraudo_dubai` | 3 | 1 | 399 | 389 |
| 1239 | `ch4_ayatori_dubai` | 3 | 1 | 400 | 390 |
| 1240 | `ch4_steve_dubai` | 3 | 1 | 401 | 391 |
| 1241 | `ch4_volk_dubai` | 3 | 1 | 402 | 392 |

### `data/dialogue/ch4_home_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1242 | `ch4_home_call_adam_apple` | 3 | 0 | 402 | — |
| 1243 | `ch4_home_call_rio_scent` | 3 | 0 | 402 | — |
| 1244 | `ch4_home_call_kumicho_coffee` | 3 | 0 | 402 | — |
| 1245 | `ch4_home_call_samechan_shark` | 3 | 0 | 402 | — |
| 1246 | `ch4_home_call_minto_mint` | 3 | 0 | 402 | — |
| 1247 | `ch4_home_call_kuraudo_sound` | 3 | 0 | 402 | — |
| 1248 | `ch4_home_call_hiyori_train` | 3 | 0 | 402 | — |
| 1249 | `ch4_home_call_ageha_gold` | 3 | 4 | 406 | 393、394、395、396 |
| 1250 | `ch4_home_call_tsumugi_sky` | 3 | 0 | 406 | — |
| 1251 | `ch4_home_call_mashiro_chai` | 3 | 0 | 406 | — |
| 1252 | `ch4_home_call_ayatori_menu` | 3 | 0 | 406 | — |
| 1253 | `ch4_home_call_steve_timer` | 3 | 0 | 406 | — |
| 1254 | `ch4_home_call_volk_door` | 3 | 1 | 407 | 397 |
| 1255 | `ch4_home_call_adam_bookmark` | 3 | 0 | 407 | — |
| 1256 | `ch4_home_call_rio_delivery` | 3 | 1 | 408 | 398 |
| 1257 | `ch4_home_call_minto_coaster` | 3 | 0 | 408 | — |
| 1258 | `ch4_home_call_samechan_shade` | 3 | 1 | 409 | 399 |
| 1259 | `ch4_home_call_kuraudo_sleeves` | 3 | 0 | 409 | — |
| 1260 | `ch4_home_call_hiyori_announcement` | 3 | 0 | 409 | — |
| 1261 | `ch4_home_call_ageha_clip` | 3 | 4 | 413 | 400、401、402、403 |

### `data/dialogue/ch4_longlong.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1262 | `ch4_longlong_first` | 3 | 2 | 415 | 404、405 |
| 1263 | `ch4_longlong_second` | 3 | 1 | 416 | 406 |
| 1264 | `ch4_longlong_third` | 3 | 1 | 417 | 407 |
| 1265 | `ch4_longlong_fourth` | 3 | 1 | 418 | 408 |
| 1266 | `ch4_longlong_fifth` | 3 | 1 | 419 | 409 |
| 1267 | `ch4_longlong_visit_b` | 3 | 0 | 419 | — |
| 1268 | `ch4_longlong_visit_c` | 3 | 0 | 419 | — |
| 1269 | `ch4_longlong_visit_d` | 3 | 0 | 419 | — |
| 1270 | `ch4_longlong_visit_e` | 3 | 0 | 419 | — |
| 1271 | `ch4_longlong_visit_f` | 3 | 0 | 419 | — |
| 1272 | `ch4_longlong_visit_g` | 3 | 0 | 419 | — |
| 1273 | `ch4_longlong_visit_h` | 3 | 0 | 419 | — |
| 1274 | `ch4_longlong_visit_i` | 3 | 1 | 420 | 410 |
| 1275 | `ch4_longlong_visit_j` | 3 | 0 | 420 | — |
| 1276 | `ch4_longlong_visit_k` | 3 | 0 | 420 | — |
| 1277 | `ch4_longlong_bond_finale` | 3 | 1 | 421 | 411 |

### `data/dialogue/ch4_lovers.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1278 | `ch4_lovers_inner_open` | 3 | 0 | 421 | — |
| 1279 | `ch4_lovers_inner_two` | 3 | 0 | 421 | — |
| 1280 | `ch4_lovers_inner_many` | 3 | 0 | 421 | — |
| 1281 | `ch4_lovers_inner_close` | 3 | 0 | 421 | — |
| 1282 | `ch4_petit_clash_open` | 3 | 0 | 421 | — |
| 1283 | `ch4_petit_clash_meet` | 3 | 0 | 421 | — |
| 1284 | `ch4_petit_clash_close` | 3 | 0 | 421 | — |
| 1285 | `ch4_petit_invite_tsumugi` | 3 | 0 | 421 | — |
| 1286 | `ch4_petit_invite_minto` | 3 | 0 | 421 | — |
| 1287 | `ch4_petit_invite_rio` | 3 | 0 | 421 | — |
| 1288 | `ch4_petit_invite_ageha` | 3 | 0 | 421 | — |
| 1289 | `ch4_petit_invite_mashiro` | 3 | 0 | 421 | — |
| 1290 | `ch4_petit_invite_samechan` | 3 | 0 | 421 | — |
| 1291 | `ch4_petit_invite_hiyori` | 3 | 0 | 421 | — |
| 1292 | `ch4_petit_look_tsumugi` | 3 | 0 | 421 | — |
| 1293 | `ch4_petit_look_minto` | 3 | 0 | 421 | — |
| 1294 | `ch4_petit_look_rio` | 3 | 0 | 421 | — |
| 1295 | `ch4_petit_look_ageha` | 3 | 0 | 421 | — |
| 1296 | `ch4_petit_look_mashiro` | 3 | 0 | 421 | — |
| 1297 | `ch4_petit_look_samechan` | 3 | 0 | 421 | — |
| 1298 | `ch4_petit_look_hiyori` | 3 | 0 | 421 | — |

### `data/dialogue/ch4_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1299 | `ch4_opening` | 3 | 0 | 421 | — |
| 1300 | `ch4_sumi_training` | 3 | 1 | 422 | 412 |
| 1301 | `ch4_festa` | 3 | 2 | 424 | 413、414 |
| 1302 | `ch4_stranger_first` | 3 | 0 | 424 | — |
| 1303 | `ch4_stranger_second` | 3 | 1 | 425 | 415 |
| 1304 | `ch4_stranger_third` | 3 | 1 | 426 | 416 |
| 1305 | `ch4_wang_reception` | 3 | 4 | 430 | 417、418、419、420 |
| 1306 | `ch4_tournament_start` | 3 | 1 | 431 | 421 |
| 1307 | `ch4_final` | 3 | 1 | 432 | 422 |
| 1308 | `ch4_result` | 3 | 1 | 433 | 423 |
| 1309 | `ch4_ending` | 3 | 2 | 435 | 424、425 |
| 1310 | `ch4_sumi_return` | 3 | 1 | 436 | 426 |
| 1311 | `ch4_defeat` | 3 | 1 | 437 | 427 |
| 1312 | `ch4_strategy` | 3 | 0 | 437 | — |
| 1313 | `ch4_sensu_old_rival` | 3 | 0 | 437 | — |
| 1314 | `ch4_two_tables` | 3 | 0 | 437 | — |
| 1315 | `ch4_arrival_inn` | 3 | 0 | 437 | — |
| 1316 | `ch4_festa_revisit` | 3 | 0 | 437 | — |
| 1317 | `ch4_alley_cafe_quiet` | 3 | 1 | 438 | 428 |
| 1318 | `ch4_stranger_first_forced_in` | 3 | 0 | 438 | — |
| 1319 | `ch4_wang_reception_forced_in` | 3 | 1 | 439 | 429 |
| 1320 | `ch4_dubai_souq_revisit` | 3 | 0 | 439 | — |
| 1321 | `ch4_dubai_cafe_revisit` | 3 | 0 | 439 | — |
| 1322 | `ch4_samechan_dubai_evening` | 3 | 0 | 439 | — |
| 1323 | `ch4_hiyori_dubai_evening` | 3 | 0 | 439 | — |
| 1324 | `ch4_inn_tool_care` | 3 | 0 | 439 | — |

### `data/dialogue/ch4_mashiro_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1325 | `ch4_mashiro_dubai_friend` | 3 | 0 | 439 | — |
| 1326 | `ch4_mashiro_dubai_girlfriend` | 3 | 0 | 439 | — |

### `data/dialogue/ch4_minto_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1327 | `ch4_minto_dubai_girlfriend` | 3 | 0 | 439 | — |
| 1328 | `ch4_minto_dubai_friend` | 3 | 1 | 440 | 430 |

### `data/dialogue/ch4_morning.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1329 | `ch4_tournament_morning_open` | 3 | 1 | 441 | 431 |
| 1330 | `ch4_tournament_morning_crowd` | 3 | 0 | 441 | — |
| 1331 | `ch4_tournament_morning_more` | 3 | 0 | 441 | — |
| 1332 | `ch4_tournament_morning_close` | 3 | 0 | 441 | — |
| 1333 | `ch4_morning_cheer_tsumugi` | 3 | 0 | 441 | — |
| 1334 | `ch4_morning_cheer_minto` | 3 | 0 | 441 | — |
| 1335 | `ch4_morning_cheer_rio` | 3 | 0 | 441 | — |
| 1336 | `ch4_morning_cheer_ageha` | 3 | 0 | 441 | — |
| 1337 | `ch4_morning_cheer_mashiro` | 3 | 0 | 441 | — |
| 1338 | `ch4_morning_cheer_samechan` | 3 | 0 | 441 | — |
| 1339 | `ch4_morning_cheer_hiyori` | 3 | 0 | 441 | — |
| 1340 | `ch4_morning_cheer_noor` | 3 | 1 | 442 | 432 |
| 1341 | `ch4_morning_cheer_adam` | 3 | 0 | 442 | — |
| 1342 | `ch4_morning_cheer_kumicho` | 3 | 0 | 442 | — |
| 1343 | `ch4_morning_cheer_kuraudo` | 3 | 0 | 442 | — |
| 1344 | `ch4_morning_cheer_ayatori` | 3 | 0 | 442 | — |
| 1345 | `ch4_morning_cheer_steve` | 3 | 0 | 442 | — |
| 1346 | `ch4_morning_cheer_volk` | 3 | 0 | 442 | — |
| 1347 | `ch4_tournament_after_open` | 3 | 0 | 442 | — |
| 1348 | `ch4_final_tsumugi_glance` | 3 | 0 | 442 | — |
| 1349 | `ch4_after_cheer_tsumugi` | 3 | 0 | 442 | — |
| 1350 | `ch4_after_cheer_tsumugi_lover` | 3 | 0 | 442 | — |
| 1351 | `ch4_after_cheer_minto` | 3 | 1 | 443 | 433 |
| 1352 | `ch4_after_cheer_minto_lover` | 3 | 1 | 444 | 434 |
| 1353 | `ch4_after_cheer_rio` | 3 | 0 | 444 | — |
| 1354 | `ch4_after_cheer_rio_lover` | 3 | 0 | 444 | — |
| 1355 | `ch4_after_cheer_ageha` | 3 | 0 | 444 | — |
| 1356 | `ch4_after_cheer_ageha_lover` | 3 | 0 | 444 | — |
| 1357 | `ch4_after_cheer_mashiro` | 3 | 0 | 444 | — |
| 1358 | `ch4_after_cheer_mashiro_lover` | 3 | 0 | 444 | — |
| 1359 | `ch4_after_cheer_samechan` | 3 | 0 | 444 | — |
| 1360 | `ch4_after_cheer_samechan_lover` | 3 | 0 | 444 | — |
| 1361 | `ch4_after_cheer_hiyori` | 3 | 0 | 444 | — |
| 1362 | `ch4_after_cheer_hiyori_lover` | 3 | 0 | 444 | — |
| 1363 | `ch4_after_cheer_noor` | 3 | 0 | 444 | — |
| 1364 | `ch4_after_cheer_adam` | 3 | 0 | 444 | — |
| 1365 | `ch4_after_cheer_kumicho` | 3 | 0 | 444 | — |
| 1366 | `ch4_after_cheer_kuraudo` | 3 | 0 | 444 | — |
| 1367 | `ch4_after_cheer_ayatori` | 3 | 1 | 445 | 435 |
| 1368 | `ch4_after_cheer_steve` | 3 | 0 | 445 | — |
| 1369 | `ch4_after_cheer_volk` | 3 | 0 | 445 | — |
| 1370 | `ch4_tournament_after_more` | 3 | 0 | 445 | — |
| 1371 | `ch4_tournament_after_close` | 3 | 0 | 445 | — |

### `data/dialogue/ch4_prep_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1372 | `ch4_prep_tsumugi` | 3 | 0 | 445 | — |
| 1373 | `ch4_prep_hiyori` | 3 | 1 | 446 | 436 |
| 1374 | `ch4_prep_ageha` | 3 | 0 | 446 | — |
| 1375 | `ch4_prep_kumicho` | 3 | 0 | 446 | — |
| 1376 | `ch4_prep_kuraudo` | 3 | 0 | 446 | — |

### `data/dialogue/ch4_rio_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1377 | `ch4_rio_dubai_girlfriend` | 3 | 1 | 447 | 437 |
| 1378 | `ch4_rio_dubai_friend` | 3 | 0 | 447 | — |

### `data/dialogue/ch4_spots.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1379 | `ch4_dubai_souq` | 3 | 0 | 447 | — |
| 1380 | `ch4_dubai_cafe` | 3 | 1 | 448 | 438 |
| 1381 | `ch4_creek_dhow` | 3 | 0 | 448 | — |
| 1382 | `ch4_creek_fishing` | 3 | 0 | 448 | — |
| 1383 | `ch4_creek_gulls` | 3 | 0 | 448 | — |
| 1384 | `ch4_creek_water_box` | 3 | 0 | 448 | — |
| 1385 | `ch4_creek_dinner_boat` | 3 | 0 | 448 | — |
| 1386 | `ch4_creek_call_home` | 3 | 0 | 448 | — |
| 1387 | `ch4_creek_abra` | 3 | 0 | 448 | — |
| 1388 | `ch4_creek_dhow_supper` | 3 | 0 | 448 | — |

### `data/dialogue/ch4_staff_work.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1389 | `ch4_staff_notice` | 3 | 0 | 448 | — |
| 1390 | `ch4_staff_preparation` | 3 | 0 | 448 | — |
| 1391 | `ch4_staff_prepared` | 3 | 0 | 448 | — |
| 1392 | `ch4_staff_break_prep` | 3 | 0 | 448 | — |
| 1393 | `ch4_staff_notebook` | 3 | 0 | 448 | — |
| 1394 | `ch4_staff_order` | 3 | 0 | 448 | — |
| 1395 | `ch4_staff_returned` | 3 | 1 | 449 | 439 |
| 1396 | `ch4_staff_break_service` | 3 | 1 | 450 | 440 |
| 1397 | `ch4_staff_match_echo` | 3 | 0 | 450 | — |
| 1398 | `ch4_staff_cleanup` | 3 | 0 | 450 | — |

### `data/dialogue/ch4_tour.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1399 | `ch4_tour_open` | 3 | 0 | 450 | — |
| 1400 | `ch4_tour_alone` | 3 | 0 | 450 | — |
| 1401 | `ch4_tour_choose` | 3 | 0 | 450 | — |
| 1402 | `ch4_tour_naru_leaves` | 3 | 0 | 450 | — |
| 1403 | `ch4_tour_ask_tsumugi` | 3 | 0 | 450 | — |
| 1404 | `ch4_tour_ask_minto` | 3 | 0 | 450 | — |
| 1405 | `ch4_tour_ask_rio` | 3 | 0 | 450 | — |
| 1406 | `ch4_tour_ask_ageha` | 3 | 0 | 450 | — |
| 1407 | `ch4_tour_ask_mashiro` | 3 | 0 | 450 | — |
| 1408 | `ch4_tour_ask_samechan` | 3 | 0 | 450 | — |
| 1409 | `ch4_tour_ask_hiyori` | 3 | 0 | 450 | — |
| 1410 | `ch4_tour_stay_tsumugi` | 3 | 0 | 450 | — |
| 1411 | `ch4_tour_stay_minto` | 3 | 0 | 450 | — |
| 1412 | `ch4_tour_stay_rio` | 3 | 1 | 451 | 441 |
| 1413 | `ch4_tour_stay_ageha` | 3 | 0 | 451 | — |
| 1414 | `ch4_tour_stay_mashiro` | 3 | 0 | 451 | — |
| 1415 | `ch4_tour_stay_samechan` | 3 | 0 | 451 | — |
| 1416 | `ch4_tour_stay_hiyori` | 3 | 0 | 451 | — |
| 1417 | `ch4_tour_with_naru` | 3 | 0 | 451 | — |
| 1418 | `ch4_tour_with_tsumugi` | 3 | 0 | 451 | — |
| 1419 | `ch4_tour_with_minto` | 3 | 1 | 452 | 442 |
| 1420 | `ch4_tour_with_rio` | 3 | 0 | 452 | — |
| 1421 | `ch4_tour_with_ageha` | 3 | 0 | 452 | — |
| 1422 | `ch4_tour_with_mashiro` | 3 | 0 | 452 | — |
| 1423 | `ch4_tour_with_samechan` | 3 | 0 | 452 | — |
| 1424 | `ch4_tour_with_hiyori` | 3 | 0 | 452 | — |

### `data/dialogue/ch4_tsumugi_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1425 | `ch4_tsumugi_dubai_girlfriend` | 3 | 0 | 452 | — |
| 1426 | `ch4_tsumugi_dubai_friend` | 3 | 0 | 452 | — |

### `data/dialogue/ch4_visitors.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1427 | `ch4_samechan_dubai_girlfriend` | 3 | 0 | 452 | — |
| 1428 | `ch4_hiyori_dubai_girlfriend` | 3 | 0 | 452 | — |
| 1429 | `ch4_samechan_dubai_friend` | 3 | 0 | 452 | — |
| 1430 | `ch4_hiyori_dubai_friend` | 3 | 0 | 452 | — |

### `data/dialogue/ch5_catering.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1431 | `ch5_catering_wedding_party_intro` | 3 | 1 | 453 | 443 |
| 1432 | `ch5_catering_wedding_party_best` | 3 | 0 | 453 | — |
| 1433 | `ch5_catering_wedding_party_ok` | 3 | 0 | 453 | — |
| 1434 | `ch5_catering_wedding_party_off` | 3 | 0 | 453 | — |
| 1435 | `ch5_catering_office_wrapup_intro` | 3 | 0 | 453 | — |
| 1436 | `ch5_catering_office_wrapup_best` | 3 | 0 | 453 | — |
| 1437 | `ch5_catering_office_wrapup_ok` | 3 | 3 | 456 | 444、445、446 |
| 1438 | `ch5_catering_office_wrapup_off` | 3 | 0 | 456 | — |
| 1439 | `ch5_catering_birthday_home_intro` | 3 | 1 | 457 | 447 |
| 1440 | `ch5_catering_birthday_home_best` | 3 | 1 | 458 | 448 |
| 1441 | `ch5_catering_birthday_home_ok` | 3 | 0 | 458 | — |
| 1442 | `ch5_catering_birthday_home_off` | 3 | 0 | 458 | — |
| 1443 | `ch5_catering_housewarming_intro` | 3 | 0 | 458 | — |
| 1444 | `ch5_catering_housewarming_best` | 3 | 0 | 458 | — |
| 1445 | `ch5_catering_housewarming_ok` | 3 | 0 | 458 | — |
| 1446 | `ch5_catering_housewarming_off` | 3 | 0 | 458 | — |
| 1447 | `ch5_catering_festival_rest_intro` | 3 | 0 | 458 | — |
| 1448 | `ch5_catering_festival_rest_best` | 3 | 0 | 458 | — |
| 1449 | `ch5_catering_festival_rest_ok` | 3 | 0 | 458 | — |
| 1450 | `ch5_catering_festival_rest_off` | 3 | 0 | 458 | — |
| 1451 | `ch5_catering_shotengai_cleanup_intro` | 3 | 0 | 458 | — |
| 1452 | `ch5_catering_shotengai_cleanup_best` | 3 | 0 | 458 | — |
| 1453 | `ch5_catering_shotengai_cleanup_ok` | 3 | 1 | 459 | 449 |
| 1454 | `ch5_catering_shotengai_cleanup_off` | 3 | 0 | 459 | — |
| 1455 | `ch5_catering_retirement_intro` | 3 | 1 | 460 | 450 |
| 1456 | `ch5_catering_retirement_best` | 3 | 0 | 460 | — |
| 1457 | `ch5_catering_retirement_ok` | 3 | 0 | 460 | — |
| 1458 | `ch5_catering_retirement_off` | 3 | 0 | 460 | — |
| 1459 | `ch5_catering_stargazing_intro` | 3 | 0 | 460 | — |
| 1460 | `ch5_catering_stargazing_best` | 3 | 1 | 461 | 451 |
| 1461 | `ch5_catering_stargazing_ok` | 3 | 0 | 461 | — |
| 1462 | `ch5_catering_stargazing_off` | 3 | 0 | 461 | — |
| 1463 | `ch5_catering_close_best_a` | 3 | 0 | 461 | — |
| 1464 | `ch5_catering_close_best_b` | 3 | 0 | 461 | — |
| 1465 | `ch5_catering_close_ok_a` | 3 | 0 | 461 | — |
| 1466 | `ch5_catering_close_ok_b` | 3 | 0 | 461 | — |
| 1467 | `ch5_catering_close_off_a` | 3 | 0 | 461 | — |
| 1468 | `ch5_catering_close_off_b` | 3 | 0 | 461 | — |
| 1469 | `ch5_catering_seaside_sunset_intro` | 3 | 0 | 461 | — |
| 1470 | `ch5_catering_seaside_sunset_best` | 3 | 0 | 461 | — |
| 1471 | `ch5_catering_seaside_sunset_ok` | 3 | 0 | 461 | — |
| 1472 | `ch5_catering_seaside_sunset_off` | 3 | 0 | 461 | — |
| 1473 | `ch5_catering_beach_house_closing_intro` | 3 | 0 | 461 | — |
| 1474 | `ch5_catering_beach_house_closing_best` | 3 | 0 | 461 | — |
| 1475 | `ch5_catering_beach_house_closing_ok` | 3 | 0 | 461 | — |
| 1476 | `ch5_catering_beach_house_closing_off` | 3 | 0 | 461 | — |
| 1477 | `ch5_catering_local_dj_intro` | 3 | 0 | 461 | — |
| 1478 | `ch5_catering_local_dj_best` | 3 | 1 | 462 | 452 |
| 1479 | `ch5_catering_local_dj_ok` | 3 | 0 | 462 | — |
| 1480 | `ch5_catering_local_dj_off` | 3 | 0 | 462 | — |
| 1481 | `ch5_catering_live_house_wrapup_intro` | 3 | 1 | 463 | 453 |
| 1482 | `ch5_catering_live_house_wrapup_best` | 3 | 0 | 463 | — |
| 1483 | `ch5_catering_live_house_wrapup_ok` | 3 | 0 | 463 | — |
| 1484 | `ch5_catering_live_house_wrapup_off` | 3 | 0 | 463 | — |
| 1485 | `ch5_catering_photo_exhibition_intro` | 3 | 0 | 463 | — |
| 1486 | `ch5_catering_photo_exhibition_best` | 3 | 0 | 463 | — |
| 1487 | `ch5_catering_photo_exhibition_ok` | 3 | 0 | 463 | — |
| 1488 | `ch5_catering_photo_exhibition_off` | 3 | 0 | 463 | — |
| 1489 | `ch5_catering_pottery_kiln_intro` | 3 | 0 | 463 | — |
| 1490 | `ch5_catering_pottery_kiln_best` | 3 | 1 | 464 | 454 |
| 1491 | `ch5_catering_pottery_kiln_ok` | 3 | 0 | 464 | — |
| 1492 | `ch5_catering_pottery_kiln_off` | 3 | 0 | 464 | — |
| 1493 | `ch5_catering_record_listening_intro` | 3 | 0 | 464 | — |
| 1494 | `ch5_catering_record_listening_best` | 3 | 1 | 465 | 455 |
| 1495 | `ch5_catering_record_listening_ok` | 3 | 0 | 465 | — |
| 1496 | `ch5_catering_record_listening_off` | 3 | 0 | 465 | — |
| 1497 | `ch5_catering_reading_circle_intro` | 3 | 0 | 465 | — |
| 1498 | `ch5_catering_reading_circle_best` | 3 | 0 | 465 | — |
| 1499 | `ch5_catering_reading_circle_ok` | 3 | 0 | 465 | — |
| 1500 | `ch5_catering_reading_circle_off` | 3 | 0 | 465 | — |
| 1501 | `ch5_catering_film_discussion_intro` | 3 | 0 | 465 | — |
| 1502 | `ch5_catering_film_discussion_best` | 3 | 0 | 465 | — |
| 1503 | `ch5_catering_film_discussion_ok` | 3 | 1 | 466 | 456 |
| 1504 | `ch5_catering_film_discussion_off` | 3 | 1 | 467 | 457 |
| 1505 | `ch5_catering_florist_anniversary_intro` | 3 | 0 | 467 | — |
| 1506 | `ch5_catering_florist_anniversary_best` | 3 | 0 | 467 | — |
| 1507 | `ch5_catering_florist_anniversary_ok` | 3 | 0 | 467 | — |
| 1508 | `ch5_catering_florist_anniversary_off` | 3 | 0 | 467 | — |
| 1509 | `ch5_catering_rooftop_reunion_intro` | 3 | 0 | 467 | — |
| 1510 | `ch5_catering_rooftop_reunion_best` | 3 | 0 | 467 | — |
| 1511 | `ch5_catering_rooftop_reunion_ok` | 3 | 0 | 467 | — |
| 1512 | `ch5_catering_rooftop_reunion_off` | 3 | 0 | 467 | — |
| 1513 | `ch5_catering_game_watch_intro` | 3 | 0 | 467 | — |
| 1514 | `ch5_catering_game_watch_best` | 3 | 0 | 467 | — |
| 1515 | `ch5_catering_game_watch_ok` | 3 | 0 | 467 | — |
| 1516 | `ch5_catering_game_watch_off` | 3 | 0 | 467 | — |
| 1517 | `ch5_catering_repeat_intro` | 3 | 0 | 467 | — |
| 1518 | `ch5_catering_repeat_best` | 3 | 1 | 468 | 458 |
| 1519 | `ch5_catering_repeat_ok` | 3 | 0 | 468 | — |
| 1520 | `ch5_catering_repeat_off` | 3 | 0 | 468 | — |

### `data/dialogue/ch5_catering_origin.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1521 | `ch5_catering_business` | 3 | 0 | 468 | — |
| 1522 | `ch5_catering_business_recall` | 3 | 1 | 469 | 459 |

### `data/dialogue/ch5_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1523 | `ch5_dubai_letter` | 3 | 0 | 469 | — |
| 1524 | `ch5_dubai_letter_again` | 3 | 0 | 469 | — |
| 1525 | `ch5_dubai_letter_again_b` | 3 | 0 | 469 | — |
| 1526 | `ch5_dubai_go` | 3 | 1 | 470 | 460 |
| 1527 | `ch5_dubai_leave` | 3 | 0 | 470 | — |
| 1528 | `ch5_dubai_back` | 3 | 0 | 470 | — |
| 1529 | `ch5_dubai_arrival` | 3 | 0 | 470 | — |
| 1530 | `ch5_dubai_sheikh` | 3 | 0 | 470 | — |
| 1531 | `ch5_dubai_sheikh_b` | 3 | 0 | 470 | — |
| 1532 | `ch5_dubai_sheikh_c` | 3 | 0 | 470 | — |
| 1533 | `ch5_dubai_souq` | 3 | 0 | 470 | — |
| 1534 | `ch5_dubai_souq_b` | 3 | 1 | 471 | 461 |
| 1535 | `ch5_dubai_souq_c` | 3 | 0 | 471 | — |
| 1536 | `ch5_dubai_alley` | 3 | 0 | 471 | — |
| 1537 | `ch5_dubai_alley_b` | 3 | 0 | 471 | — |
| 1538 | `ch5_dubai_alley_c` | 3 | 0 | 471 | — |
| 1539 | `ch5_dubai_guest_rest` | 3 | 0 | 471 | — |
| 1540 | `ch5_dubai_taiyo` | 3 | 0 | 471 | — |
| 1541 | `ch5_dubai_taiyo_b` | 3 | 0 | 471 | — |
| 1542 | `ch5_dubai_taiyo_c` | 3 | 0 | 471 | — |
| 1543 | `ch5_dubai_camel_again` | 3 | 1 | 472 | 462 |
| 1544 | `ch5_dubai_camel_photo` | 3 | 0 | 472 | — |
| 1545 | `ch5_dubai_dunes_again` | 3 | 0 | 472 | — |
| 1546 | `ch5_dubai_camel_meet` | 3 | 0 | 472 | — |
| 1547 | `ch5_noor_meet` | 3 | 0 | 472 | — |
| 1548 | `ch5_noor_cafe_again` | 3 | 0 | 472 | — |
| 1549 | `ch5_noor_dunes_cheese` | 3 | 0 | 472 | — |
| 1550 | `ch5_noor_dunes_honey` | 3 | 0 | 472 | — |
| 1551 | `ch5_noor_lover_welcome` | 3 | 0 | 472 | — |
| 1552 | `ch5_noor_lover_night` | 3 | 2 | 474 | 463、464 |
| 1553 | `ch5_noor_lover_farewell` | 3 | 0 | 474 | — |
| 1554 | `ch5_noor_lover_again` | 3 | 0 | 474 | — |
| 1555 | `ch5_noor_cafe_4` | 3 | 1 | 475 | 465 |
| 1556 | `ch5_noor_sunset_first` | 3 | 0 | 475 | — |
| 1557 | `ch5_dubai_guest_rest_b` | 3 | 0 | 475 | — |
| 1558 | `ch5_dubai_guest_rest_c` | 3 | 0 | 475 | — |
| 1559 | `ch5_dubai_taiyo_d` | 3 | 0 | 475 | — |
| 1560 | `ch5_dubai_taiyo_e` | 3 | 0 | 475 | — |
| 1561 | `ch5_dubai_taiyo_f` | 3 | 0 | 475 | — |
| 1562 | `ch5_dubai_taiyo_g` | 3 | 0 | 475 | — |
| 1563 | `ch5_dubai_taiyo_h` | 3 | 0 | 475 | — |
| 1564 | `ch5_dubai_sheikh_d` | 3 | 0 | 475 | — |
| 1565 | `ch5_dubai_sheikh_e` | 3 | 1 | 476 | 466 |
| 1566 | `ch5_dubai_sheikh_f` | 3 | 0 | 476 | — |
| 1567 | `ch5_dubai_sheikh_g` | 3 | 0 | 476 | — |
| 1568 | `ch5_dubai_sheikh_h` | 3 | 0 | 476 | — |
| 1569 | `ch5_noor_cafe_chat_d` | 3 | 0 | 476 | — |
| 1570 | `ch5_noor_cafe_chat_e` | 3 | 1 | 477 | 467 |
| 1571 | `ch5_noor_cafe_chat_f` | 3 | 1 | 478 | 468 |
| 1572 | `ch5_noor_cafe_chat_g` | 3 | 1 | 479 | 469 |
| 1573 | `ch5_noor_cafe_chat_h` | 3 | 0 | 479 | — |
| 1574 | `ch5_noor_desk_chat` | 3 | 1 | 480 | 470 |
| 1575 | `ch5_noor_desk_chat_b` | 3 | 1 | 481 | 471 |
| 1576 | `ch5_noor_desk_chat_c` | 3 | 0 | 481 | — |

### `data/dialogue/ch5_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1577 | `ch5_tsumugi_interview` | 3 | 0 | 481 | — |
| 1578 | `ch5_tsumugi_first_day` | 3 | 0 | 481 | — |
| 1579 | `ch5_tsumugi_lessons` | 3 | 0 | 481 | — |
| 1580 | `ch5_tsumugi_cough` | 3 | 3 | 484 | 472、473、474 |
| 1581 | `ch5_tsumugi_doctor` | 3 | 1 | 485 | 475 |
| 1582 | `ch5_tsumugi_look_first` | 3 | 1 | 486 | 476 |
| 1583 | `ch5_tsumugi_full_house` | 3 | 0 | 486 | — |
| 1584 | `ch5_tsumugi_third` | 3 | 0 | 486 | — |
| 1585 | `ch5_shop_hands` | 3 | 0 | 486 | — |
| 1586 | `ch5_opening` | 3 | 3 | 489 | 477、478、479 |
| 1587 | `ch5_timeout` | 3 | 0 | 489 | — |
| 1588 | `ch5_unrecorded_day` | 3 | 1 | 490 | 480 |
| 1589 | `ch5_copy_first_cup` | 3 | 2 | 492 | 481、482 |
| 1590 | `ch5_relationship_before_second_cup` | 3 | 0 | 492 | — |
| 1591 | `ch5_second_cup_result` | 3 | 0 | 492 | — |
| 1592 | `ch5_second_cup_defeat` | 3 | 1 | 493 | 483 |
| 1593 | `ch5_doctor_after_match` | 3 | 0 | 493 | — |
| 1594 | `ch5_doctor_after_match_loss` | 3 | 1 | 494 | 484 |
| 1595 | `ch5_doctor_after_match_loss_close` | 3 | 1 | 495 | 485 |
| 1596 | `ch5_doctor_after_match_tie` | 3 | 0 | 495 | — |
| 1597 | `ch5_sensu_after_match` | 3 | 0 | 495 | — |
| 1598 | `ch5_doctor_cocreation` | 3 | 3 | 498 | 486、487、488 |
| 1599 | `ch5_return_to_tonari` | 3 | 0 | 498 | — |
| 1600 | `ch5_bridge_after_return` | 3 | 0 | 498 | — |
| 1601 | `ch5_free_tonari_practice` | 3 | 0 | 498 | — |
| 1602 | `ch5_free_mashiro_visit` | 3 | 0 | 498 | — |
| 1603 | `ch5_free_mashiro_visit_lover` | 3 | 0 | 498 | — |
| 1604 | `ch5_free_mashiro_visit_lover_memory` | 3 | 0 | 498 | — |
| 1605 | `ch5_free_first_visitor` | 3 | 0 | 498 | — |
| 1606 | `ch5_free_eden_adam` | 3 | 0 | 498 | — |
| 1607 | `ch5_wang_tonari_visit` | 3 | 2 | 500 | 489、490 |
| 1608 | `ch5_second_cup_result_afterglow` | 3 | 0 | 500 | — |
| 1609 | `ch5_schedule_contact` | 3 | 1 | 501 | 491 |
| 1610 | `ch5_lab_intro` | 3 | 0 | 501 | — |
| 1611 | `ch5_lab_challenge` | 3 | 0 | 501 | — |
| 1612 | `ch5_deadline` | 3 | 0 | 501 | — |
| 1613 | `ch5_match_day_arrival` | 3 | 1 | 502 | 492 |
| 1614 | `ch5_prep_trial_heat` | 3 | 1 | 503 | 493 |
| 1615 | `ch5_prep_trial_pack` | 3 | 0 | 503 | — |
| 1616 | `ch5_prep_trial_aroma` | 3 | 0 | 503 | — |
| 1617 | `ch5_prep_adjust_heat` | 3 | 0 | 503 | — |
| 1618 | `ch5_prep_adjust_pack` | 3 | 0 | 503 | — |
| 1619 | `ch5_prep_adjust_aroma` | 3 | 0 | 503 | — |
| 1620 | `ch5_prep_keep` | 3 | 0 | 503 | — |
| 1621 | `ch5_prep_recall_heat_adjusted` | 3 | 0 | 503 | — |
| 1622 | `ch5_prep_recall_heat_kept` | 3 | 0 | 503 | — |
| 1623 | `ch5_prep_recall_pack_adjusted` | 3 | 0 | 503 | — |
| 1624 | `ch5_prep_recall_pack_kept` | 3 | 0 | 503 | — |
| 1625 | `ch5_prep_recall_aroma_adjusted` | 3 | 0 | 503 | — |
| 1626 | `ch5_prep_recall_aroma_kept` | 3 | 0 | 503 | — |
| 1627 | `ch5_prep_answer_heat_adjusted` | 3 | 0 | 503 | — |
| 1628 | `ch5_prep_answer_heat_kept` | 3 | 0 | 503 | — |
| 1629 | `ch5_prep_answer_pack_adjusted` | 3 | 0 | 503 | — |
| 1630 | `ch5_prep_answer_pack_kept` | 3 | 0 | 503 | — |
| 1631 | `ch5_prep_answer_aroma_adjusted` | 3 | 0 | 503 | — |
| 1632 | `ch5_prep_answer_aroma_kept` | 3 | 0 | 503 | — |
| 1633 | `ch5_sumi_trial_intro` | 3 | 1 | 504 | 494 |
| 1634 | `ch5_sumi_trial_great` | 3 | 0 | 504 | — |
| 1635 | `ch5_sumi_trial_holes` | 3 | 0 | 504 | — |
| 1636 | `ch5_sumi_trial_heat` | 3 | 0 | 504 | — |
| 1637 | `ch5_sumi_trial_steam` | 3 | 0 | 504 | — |
| 1638 | `ch5_sumi_trial_pull` | 3 | 0 | 504 | — |
| 1639 | `ch5_sumi_trial_failed` | 3 | 0 | 504 | — |
| 1640 | `ch5_sumi_trial_recall_great` | 3 | 0 | 504 | — |
| 1641 | `ch5_sumi_trial_recall_holes` | 3 | 0 | 504 | — |
| 1642 | `ch5_sumi_trial_recall_heat` | 3 | 1 | 505 | 495 |
| 1643 | `ch5_sumi_trial_recall_steam` | 3 | 1 | 506 | 496 |
| 1644 | `ch5_sumi_trial_recall_pull` | 3 | 0 | 506 | — |
| 1645 | `ch5_sumi_trial_recall_failed` | 3 | 0 | 506 | — |
| 1646 | `ch5_tsumugi_serving` | 3 | 0 | 506 | — |
| 1647 | `ch5_tsumugi_makes_for_hajime` | 3 | 0 | 506 | — |
| 1648 | `ch5_tsumugi_busy_night` | 3 | 0 | 506 | — |
| 1649 | `ch5_tsumugi_little_notes` | 3 | 0 | 506 | — |
| 1650 | `ch5_tsumugi_counsel` | 3 | 0 | 506 | — |
| 1651 | `ch5_tsumugi_menu_board` | 3 | 0 | 506 | — |

### `data/dialogue/ch5_noor_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1652 | `ch5_noor_call_morning` | 3 | 0 | 506 | — |
| 1653 | `ch5_noor_call_dusk` | 3 | 1 | 507 | 497 |
| 1654 | `ch5_noor_call_father_cup` | 3 | 0 | 507 | — |
| 1655 | `ch5_noor_call_toast` | 3 | 0 | 507 | — |
| 1656 | `ch5_noor_pick_filling` | 3 | 0 | 507 | — |
| 1657 | `ch5_noor_pick_cheese` | 3 | 0 | 507 | — |
| 1658 | `ch5_noor_pick_honey` | 3 | 0 | 507 | — |
| 1659 | `ch5_noor_call_wind` | 3 | 0 | 507 | — |
| 1660 | `ch5_noor_call_window` | 3 | 0 | 507 | — |
| 1661 | `ch5_noor_call_tea` | 3 | 0 | 507 | — |

### `data/dialogue/ch5_party.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1662 | `ch5_party_open` | 3 | 0 | 507 | — |
| 1663 | `ch5_party_seat_ask` | 3 | 0 | 507 | — |
| 1664 | `ch5_party_seat_sumi` | 3 | 0 | 507 | — |
| 1665 | `ch5_party_seat_friend` | 3 | 0 | 507 | — |
| 1666 | `ch5_party_seat_lover` | 3 | 0 | 507 | — |
| 1667 | `ch5_party_seat_away` | 3 | 0 | 507 | — |
| 1668 | `ch5_party_noor_call` | 3 | 0 | 507 | — |
| 1669 | `ch5_party_trigger_sumi` | 3 | 0 | 507 | — |
| 1670 | `ch5_party_trigger_friend` | 3 | 0 | 507 | — |
| 1671 | `ch5_party_trigger_minto` | 3 | 0 | 507 | — |
| 1672 | `ch5_party_trigger_tsumugi` | 3 | 0 | 507 | — |
| 1673 | `ch5_party_trigger_rio` | 3 | 0 | 507 | — |
| 1674 | `ch5_party_trigger_ageha` | 3 | 0 | 507 | — |
| 1675 | `ch5_party_trigger_mashiro` | 3 | 0 | 507 | — |
| 1676 | `ch5_party_trigger_samechan` | 3 | 0 | 507 | — |
| 1677 | `ch5_party_trigger_hiyori` | 3 | 0 | 507 | — |
| 1678 | `ch5_party_shuraba_open` | 3 | 3 | 510 | 498、499、500 |
| 1679 | `ch5_party_shuraba_close` | 3 | 1 | 511 | 501 |
| 1680 | `ch5_party_close` | 3 | 0 | 511 | — |

### `data/dialogue/ch5_shops.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1681 | `ch5_naru_shop` | 3 | 0 | 511 | — |
| 1682 | `ch5_naru_shop_b` | 3 | 0 | 511 | — |
| 1683 | `ch5_naru_shop_c` | 3 | 0 | 511 | — |
| 1684 | `ch5_c_station` | 3 | 0 | 511 | — |
| 1685 | `ch5_c_station_b` | 3 | 0 | 511 | — |
| 1686 | `ch5_c_station_c` | 3 | 0 | 511 | — |
| 1687 | `ch5_minto_shop` | 3 | 0 | 511 | — |
| 1688 | `ch5_minto_shop_b` | 3 | 0 | 511 | — |
| 1689 | `ch5_minto_shop_c` | 3 | 0 | 511 | — |
| 1690 | `ch5_samechan_shop` | 3 | 0 | 511 | — |
| 1691 | `ch5_samechan_shop_b` | 3 | 0 | 511 | — |
| 1692 | `ch5_samechan_shop_c` | 3 | 0 | 511 | — |
| 1693 | `ch5_ageha_shop` | 3 | 2 | 513 | 502、503 |
| 1694 | `ch5_ageha_shop_b` | 3 | 1 | 514 | 504 |
| 1695 | `ch5_ageha_shop_c` | 3 | 2 | 516 | 505、506 |
| 1696 | `ch5_ageha_first_lesson` | 3 | 0 | 516 | — |
| 1697 | `ch5_ageha_bond_question` | 3 | 0 | 516 | — |
| 1698 | `ch5_ageha_lover_two_hands` | 3 | 1 | 517 | 507 |
| 1699 | `ch5_ageha_lover_closing` | 3 | 1 | 518 | 508 |
| 1700 | `ch5_adam_shop` | 3 | 0 | 518 | — |
| 1701 | `ch5_kuraudo_next_live` | 3 | 0 | 518 | — |
| 1702 | `ch5_kuraudo_shop` | 3 | 1 | 519 | 509 |
| 1703 | `ch5_rio_shop` | 3 | 1 | 520 | 510 |
| 1704 | `ch5_rio_shop_b` | 3 | 0 | 520 | — |
| 1705 | `ch5_rio_shop_c` | 3 | 0 | 520 | — |
| 1706 | `ch5_rio_naru_tea` | 3 | 0 | 520 | — |
| 1707 | `ch5_rio_naru_order` | 3 | 0 | 520 | — |
| 1708 | `ch5_naru_shop_d` | 3 | 0 | 520 | — |
| 1709 | `ch5_naru_shop_e` | 3 | 0 | 520 | — |
| 1710 | `ch5_naru_shop_f` | 3 | 0 | 520 | — |
| 1711 | `ch5_naru_shop_g` | 3 | 0 | 520 | — |
| 1712 | `ch5_naru_shop_h` | 3 | 1 | 521 | 511 |
| 1713 | `ch5_minto_shop_d` | 3 | 1 | 522 | 512 |
| 1714 | `ch5_minto_shop_e` | 3 | 0 | 522 | — |
| 1715 | `ch5_minto_shop_f` | 3 | 1 | 523 | 513 |
| 1716 | `ch5_minto_shop_g` | 3 | 0 | 523 | — |
| 1717 | `ch5_minto_shop_h` | 3 | 0 | 523 | — |
| 1718 | `ch5_rio_shop_d` | 3 | 0 | 523 | — |
| 1719 | `ch5_rio_shop_e` | 3 | 1 | 524 | 514 |
| 1720 | `ch5_rio_shop_f` | 3 | 0 | 524 | — |
| 1721 | `ch5_rio_shop_g` | 3 | 0 | 524 | — |
| 1722 | `ch5_rio_shop_h` | 3 | 0 | 524 | — |
| 1723 | `ch5_samechan_shop_d` | 3 | 1 | 525 | 515 |
| 1724 | `ch5_samechan_shop_e` | 3 | 0 | 525 | — |
| 1725 | `ch5_samechan_shop_f` | 3 | 0 | 525 | — |
| 1726 | `ch5_samechan_shop_g` | 3 | 0 | 525 | — |
| 1727 | `ch5_samechan_shop_h` | 3 | 1 | 526 | 516 |
| 1728 | `ch5_ageha_shop_d` | 3 | 2 | 528 | 517、518 |
| 1729 | `ch5_ageha_shop_e` | 3 | 2 | 530 | 519、520 |
| 1730 | `ch5_ageha_shop_f` | 3 | 2 | 532 | 521、522 |
| 1731 | `ch5_ageha_shop_g` | 3 | 3 | 535 | 523、524、525 |
| 1732 | `ch5_ageha_shop_h` | 3 | 1 | 536 | 526 |
| 1733 | `ch5_adam_repeat` | 3 | 1 | 537 | 527 |
| 1734 | `ch5_adam_repeat_b` | 3 | 0 | 537 | — |
| 1735 | `ch5_adam_repeat_c` | 3 | 0 | 537 | — |
| 1736 | `ch5_adam_repeat_d` | 3 | 0 | 537 | — |
| 1737 | `ch5_adam_repeat_e` | 3 | 0 | 537 | — |
| 1738 | `ch5_adam_repeat_f` | 3 | 1 | 538 | 528 |
| 1739 | `ch5_adam_repeat_g` | 3 | 0 | 538 | — |
| 1740 | `ch5_adam_repeat_h` | 3 | 0 | 538 | — |
| 1741 | `ch5_kumicho_repeat` | 3 | 0 | 538 | — |
| 1742 | `ch5_kumicho_repeat_b` | 3 | 1 | 539 | 529 |
| 1743 | `ch5_kumicho_repeat_c` | 3 | 0 | 539 | — |
| 1744 | `ch5_kumicho_repeat_d` | 3 | 0 | 539 | — |
| 1745 | `ch5_kumicho_repeat_e` | 3 | 1 | 540 | 530 |
| 1746 | `ch5_kumicho_repeat_f` | 3 | 0 | 540 | — |
| 1747 | `ch5_kumicho_repeat_g` | 3 | 1 | 541 | 531 |
| 1748 | `ch5_kumicho_repeat_h` | 3 | 1 | 542 | 532 |
| 1749 | `ch5_kuraudo_repeat` | 3 | 0 | 542 | — |
| 1750 | `ch5_kuraudo_repeat_b` | 3 | 0 | 542 | — |
| 1751 | `ch5_kuraudo_repeat_c` | 3 | 0 | 542 | — |
| 1752 | `ch5_kuraudo_repeat_d` | 3 | 0 | 542 | — |
| 1753 | `ch5_kuraudo_repeat_e` | 3 | 0 | 542 | — |
| 1754 | `ch5_kuraudo_repeat_f` | 3 | 0 | 542 | — |
| 1755 | `ch5_kuraudo_repeat_g` | 3 | 0 | 542 | — |
| 1756 | `ch5_kuraudo_repeat_h` | 3 | 1 | 543 | 533 |
| 1757 | `ch5_tsumugi_oshi` | 3 | 2 | 545 | 534、535 |
| 1758 | `ch5_tonari_tsumugi` | 3 | 0 | 545 | — |
| 1759 | `ch5_tonari_tsumugi_b` | 3 | 0 | 545 | — |
| 1760 | `ch5_tonari_tsumugi_c` | 3 | 1 | 546 | 536 |
| 1761 | `ch5_tonari_tsumugi_d` | 3 | 0 | 546 | — |
| 1762 | `ch5_tonari_tsumugi_e` | 3 | 0 | 546 | — |
| 1763 | `ch5_tonari_tsumugi_f` | 3 | 1 | 547 | 537 |
| 1764 | `ch5_tonari_tsumugi_g` | 3 | 0 | 547 | — |
| 1765 | `ch5_tonari_tsumugi_h` | 3 | 0 | 547 | — |
| 1766 | `ch5_tonari_sumi` | 3 | 2 | 549 | 538、539 |
| 1767 | `ch5_tonari_sumi_b` | 3 | 1 | 550 | 540 |
| 1768 | `ch5_tonari_sumi_c` | 3 | 0 | 550 | — |
| 1769 | `ch5_tonari_sumi_d` | 3 | 0 | 550 | — |
| 1770 | `ch5_tonari_sumi_e` | 3 | 1 | 551 | 541 |
| 1771 | `ch5_tonari_sumi_f` | 3 | 1 | 552 | 542 |
| 1772 | `ch5_tonari_sumi_g` | 3 | 1 | 553 | 543 |
| 1773 | `ch5_tonari_sumi_h` | 3 | 1 | 554 | 544 |
| 1774 | `ch5_tonari_master_hookah` | 3 | 0 | 554 | — |
| 1775 | `ch5_tonari_master_hookah_b` | 3 | 0 | 554 | — |
| 1776 | `ch5_tonari_master_hookah_c` | 3 | 1 | 555 | 545 |
| 1777 | `ch5_tonari_master_hookah_d` | 3 | 1 | 556 | 546 |
| 1778 | `ch5_tonari_master_hookah_e` | 3 | 1 | 557 | 547 |
| 1779 | `ch5_tonari_master_hookah_f` | 3 | 1 | 558 | 548 |
| 1780 | `ch5_tonari_master_hookah_g` | 3 | 1 | 559 | 549 |
| 1781 | `ch5_tonari_master_hookah_h` | 3 | 1 | 560 | 550 |
| 1782 | `ch5_naru_bond_finale` | 3 | 1 | 561 | 551 |
| 1783 | `ch5_kumicho_bond_finale` | 3 | 0 | 561 | — |
| 1784 | `ch5_kuraudo_bond_finale` | 3 | 0 | 561 | — |
| 1785 | `ch5_phone_master_hookah_1` | 3 | 0 | 561 | — |
| 1786 | `ch5_phone_master_hookah_2` | 3 | 0 | 561 | — |
| 1787 | `ch5_phone_master_hookah_3` | 3 | 0 | 561 | — |
| 1788 | `ch5_phone_master_hookah_4` | 3 | 0 | 561 | — |
| 1789 | `ch5_phone_master_hookah_5` | 3 | 0 | 561 | — |

### `data/dialogue/ch5_tokyo.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1790 | `ch5_tokyo_van_first` | 3 | 0 | 561 | — |
| 1791 | `ch5_tokyo_go` | 3 | 0 | 561 | — |
| 1792 | `ch5_tokyo_back` | 3 | 1 | 562 | 552 |
| 1793 | `ch5_tokyo_arrival` | 3 | 0 | 562 | — |
| 1794 | `ch5_tokyo_breakfast` | 3 | 1 | 563 | 553 |
| 1795 | `ch5_tokyo_mukai_help` | 3 | 0 | 563 | — |
| 1796 | `ch5_tokyo_mukai_help_b` | 3 | 0 | 563 | — |
| 1797 | `ch5_tokyo_mukai_help_c` | 3 | 0 | 563 | — |
| 1798 | `ch5_tokyo_steve` | 3 | 1 | 564 | 554 |
| 1799 | `ch5_tokyo_steve_b` | 3 | 0 | 564 | — |
| 1800 | `ch5_tokyo_steve_c` | 3 | 0 | 564 | — |
| 1801 | `ch5_steve_bond_finale` | 3 | 0 | 564 | — |
| 1802 | `ch5_tokyo_volk` | 3 | 1 | 565 | 555 |
| 1803 | `ch5_tokyo_volk_b` | 3 | 1 | 566 | 556 |
| 1804 | `ch5_tokyo_volk_c` | 3 | 0 | 566 | — |
| 1805 | `ch5_tokyo_saku` | 3 | 0 | 566 | — |
| 1806 | `ch5_tokyo_ayatori_b` | 3 | 0 | 566 | — |
| 1807 | `ch5_tokyo_ayatori_c` | 3 | 1 | 567 | 557 |
| 1808 | `ch5_volk_bond_finale` | 3 | 0 | 567 | — |
| 1809 | `ch5_tokyo_park_day` | 3 | 0 | 567 | — |
| 1810 | `ch5_tokyo_attic_rest` | 3 | 0 | 567 | — |
| 1811 | `ch5_tokyo_gym_day` | 3 | 1 | 568 | 558 |
| 1812 | `ch5_tokyo_gym_night` | 3 | 1 | 569 | 559 |
| 1813 | `ch5_tokyo_attic_rest_b` | 3 | 1 | 570 | 560 |
| 1814 | `ch5_tokyo_attic_rest_c` | 3 | 0 | 570 | — |
| 1815 | `ch5_tokyo_saku_d` | 3 | 1 | 571 | 561 |
| 1816 | `ch5_tokyo_saku_e` | 3 | 0 | 571 | — |
| 1817 | `ch5_tokyo_saku_f` | 3 | 0 | 571 | — |
| 1818 | `ch5_tokyo_saku_g` | 3 | 0 | 571 | — |
| 1819 | `ch5_tokyo_saku_h` | 3 | 0 | 571 | — |
| 1820 | `ch5_tokyo_steve_d` | 3 | 0 | 571 | — |
| 1821 | `ch5_tokyo_steve_e` | 3 | 0 | 571 | — |
| 1822 | `ch5_tokyo_steve_f` | 3 | 0 | 571 | — |
| 1823 | `ch5_tokyo_steve_g` | 3 | 0 | 571 | — |
| 1824 | `ch5_tokyo_steve_h` | 3 | 0 | 571 | — |
| 1825 | `ch5_tokyo_volk_d` | 3 | 1 | 572 | 562 |
| 1826 | `ch5_tokyo_volk_e` | 3 | 0 | 572 | — |
| 1827 | `ch5_tokyo_volk_f` | 3 | 1 | 573 | 563 |
| 1828 | `ch5_tokyo_volk_g` | 3 | 0 | 573 | — |
| 1829 | `ch5_tokyo_volk_h` | 3 | 0 | 573 | — |
| 1830 | `ch5_tokyo_mashiro` | 3 | 0 | 573 | — |
| 1831 | `ch5_tokyo_mashiro_b` | 3 | 1 | 574 | 564 |
| 1832 | `ch5_tokyo_mashiro_c` | 3 | 0 | 574 | — |
| 1833 | `ch5_tokyo_mashiro_d` | 3 | 0 | 574 | — |
| 1834 | `ch5_tokyo_mashiro_e` | 3 | 0 | 574 | — |
| 1835 | `ch5_tokyo_mashiro_f` | 3 | 1 | 575 | 565 |
| 1836 | `ch5_tokyo_mashiro_g` | 3 | 0 | 575 | — |
| 1837 | `ch5_tokyo_mashiro_h` | 3 | 0 | 575 | — |
| 1838 | `ch5_ayatori_bond_finale` | 3 | 1 | 576 | 566 |

### `data/dialogue/chapter_poems.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1839 | `poem_ch1` | 3 | 0 | 576 | — |
| 1840 | `poem_ch2` | 3 | 0 | 576 | — |
| 1841 | `poem_ch3` | 3 | 0 | 576 | — |
| 1842 | `poem_ch4` | 3 | 0 | 576 | — |
| 1843 | `poem_ch5` | 3 | 0 | 576 | — |

### `data/dialogue/ending.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1844 | `ending_start` | 3 | 0 | 576 | — |
| 1845 | `ending_normal` | 3 | 0 | 576 | — |
| 1846 | `ending_relationship_pending` | 3 | 0 | 576 | — |
| 1847 | `epilogue_minto` | 3 | 1 | 577 | 567 |
| 1848 | `epilogue_tsumugi` | 3 | 0 | 577 | — |
| 1849 | `epilogue_ageha` | 3 | 0 | 577 | — |
| 1850 | `epilogue_mashiro` | 3 | 0 | 577 | — |
| 1851 | `epilogue_rio` | 3 | 0 | 577 | — |
| 1852 | `epilogue_samechan` | 3 | 0 | 577 | — |
| 1853 | `epilogue_hiyori` | 3 | 0 | 577 | — |
| 1854 | `epilogue_noor` | 3 | 0 | 577 | — |
| 1855 | `ending_daily_smoke` | 3 | 2 | 579 | 568、569 |
| 1856 | `ending_salaryman_name` | 3 | 1 | 580 | 570 |
| 1857 | `ending_ten_years` | 3 | 3 | 583 | 571、572、573 |
| 1858 | `ending_ten_years_rio` | 3 | 0 | 583 | — |
| 1859 | `ending_ten_years_ageha` | 3 | 0 | 583 | — |
| 1860 | `ending_ten_years_samechan` | 3 | 0 | 583 | — |
| 1861 | `ending_ten_years_hiyori` | 3 | 0 | 583 | — |
| 1862 | `ending_ten_years_mashiro` | 3 | 0 | 583 | — |
| 1863 | `ending_ten_years_noor` | 3 | 0 | 583 | — |
| 1864 | `ending_ten_years_tsumugi_extra` | 3 | 0 | 583 | — |
| 1865 | `ending_ten_years_minto_extra` | 3 | 0 | 583 | — |

### `data/dialogue/growth_lessons.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1866 | `baito_minto_calling` | 3 | 1 | 584 | 621 |
| 1867 | `lesson_minto_calling` | 3 | 1 | 585 | 622 |
| 1868 | `lesson_adam_single` | 3 | 1 | 586 | 623 |
| 1869 | `lesson_naru_watch` | 3 | 2 | 588 | 624、625 |
| 1870 | `lesson_tsumugi_lavender` | 3 | 0 | 588 | — |
| 1871 | `lesson_sumi_four` | 3 | 1 | 589 | 626 |
| 1872 | `lesson_sumi_cardamom` | 3 | 0 | 589 | — |
| 1873 | `lesson_kuraudo_layers` | 3 | 0 | 589 | — |
| 1874 | `lesson_ageha_zuboo` | 3 | 4 | 593 | 627、628、629、630 |
| 1875 | `lesson_kumicho_zero` | 3 | 0 | 593 | — |
| 1876 | `lesson_samechan_shark` | 3 | 0 | 593 | — |
| 1877 | `lesson_rio_blueberry` | 3 | 1 | 594 | 631 |
| 1878 | `lesson_hiyori_genki` | 3 | 0 | 594 | — |
| 1879 | `lesson_mashiro_blacktea` | 3 | 0 | 594 | — |
| 1880 | `lesson_ayatori_blank` | 3 | 0 | 594 | — |
| 1881 | `lesson_steve_pizza` | 3 | 1 | 595 | 632 |
| 1882 | `lesson_volk_precision` | 3 | 0 | 595 | — |
| 1883 | `lesson_sheikh_grape` | 3 | 0 | 595 | — |
| 1884 | `lesson_da_silva_festa` | 3 | 0 | 595 | — |
| 1885 | `lesson_master_hookah_dragon` | 3 | 0 | 595 | — |
| 1886 | `lesson_dr_charcoal_hmd` | 3 | 1 | 596 | 633 |

### `data/dialogue/growth_reflection.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1887 | `reflect_kannon` | 3 | 0 | 596 | — |
| 1888 | `reflect_tokyo_shrine` | 3 | 0 | 596 | — |
| 1889 | `reflect_dubai_mosque` | 3 | 0 | 596 | — |
| 1890 | `reflect_dubai_waterside` | 3 | 0 | 596 | — |
| 1891 | `reflect_inn_window` | 3 | 1 | 597 | 634 |
| 1892 | `reflect_eve` | 3 | 0 | 597 | — |
| 1893 | `reflect_eve_home` | 3 | 0 | 597 | — |
| 1894 | `reflect_eve_slept` | 3 | 0 | 597 | — |

### `data/dialogue/noor.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1895 | `ch4_noor_story_seat_edge` | 3 | 1 | 598 | 574 |
| 1896 | `ch4_noor_story_second_cup` | 3 | 0 | 598 | — |
| 1897 | `ch4_noor_story_map_corner` | 3 | 2 | 600 | 575、576 |
| 1898 | `ch4_noor_story_water_glass` | 3 | 0 | 600 | — |
| 1899 | `ch4_noor_story_tray_order` | 3 | 1 | 601 | 577 |
| 1900 | `ch4_noor_story_quiet_counter` | 3 | 1 | 602 | 578 |
| 1901 | `ch4_noor_story_empty_chair` | 3 | 0 | 602 | — |
| 1902 | `ch4_noor_story_board_angle` | 3 | 0 | 602 | — |
| 1903 | `ch4_noor_story_pencil_line` | 3 | 0 | 602 | — |
| 1904 | `ch4_noor_story_waiting_wind` | 3 | 0 | 602 | — |
| 1905 | `ch4_noor_story_pinky_gap` | 3 | 1 | 603 | 579 |
| 1906 | `ch4_noor_story_father_seat` | 3 | 1 | 604 | 580 |
| 1907 | `ch4_noor_story_return_mark` | 3 | 1 | 605 | 581 |
| 1908 | `ch4_noor_story_table_edge` | 3 | 0 | 605 | — |
| 1909 | `ch4_noor_story_unsaid_question` | 3 | 0 | 605 | — |
| 1910 | `ch4_noor_story_doorway` | 3 | 0 | 605 | — |
| 1911 | `ch4_noor_faris_seat` | 3 | 2 | 607 | 582、583 |
| 1912 | `ch4_noor_faris_seat_again` | 3 | 1 | 608 | 584 |

### `data/dialogue/sheikh_bond.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1913 | `ch5_sheikh_bond_1` | 3 | 0 | 608 | — |
| 1914 | `ch5_sheikh_bond_2` | 3 | 1 | 609 | 585 |
| 1915 | `ch5_sheikh_bond_3` | 3 | 0 | 609 | — |
| 1916 | `ch5_sheikh_bond_4` | 3 | 1 | 610 | 586 |
| 1917 | `ch5_sheikh_bond_5` | 3 | 1 | 611 | 587 |
| 1918 | `ch5_sheikh_bond_finale` | 3 | 1 | 612 | 588 |
| 1919 | `ch5_dubai_letter_bond_1` | 3 | 0 | 612 | — |
| 1920 | `ch5_dubai_letter_bond_2` | 3 | 0 | 612 | — |
| 1921 | `ch5_dubai_letter_bond_3` | 3 | 1 | 613 | 589 |
| 1922 | `ch5_sheikh_framed_reply` | 3 | 0 | 613 | — |

### `data/dialogue/taiyo_bond.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1923 | `ch4_festa_bond_1` | 3 | 1 | 614 | 590 |
| 1924 | `ch4_festa_bond_2` | 3 | 0 | 614 | — |
| 1925 | `ch4_festa_bond_3` | 3 | 0 | 614 | — |
| 1926 | `ch5_taiyo_bond_4` | 3 | 1 | 615 | 591 |
| 1927 | `ch5_taiyo_bond_5` | 3 | 2 | 617 | 592、593 |
| 1928 | `ch5_taiyo_bond_6` | 3 | 0 | 617 | — |
| 1929 | `ch5_taiyo_bond_finale` | 3 | 1 | 618 | 594 |

### `data/dialogue/tournament_craft.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1930 | `tournament_craft_opening_1` | 3 | 1 | 619 | 595 |
| 1931 | `tournament_craft_opening_2` | 3 | 0 | 619 | — |
| 1932 | `tournament_craft_packed_intro` | 3 | 0 | 619 | — |
| 1933 | `tournament_craft_pack_fluffy` | 3 | 0 | 619 | — |
| 1934 | `tournament_craft_pack_normal` | 3 | 0 | 619 | — |
| 1935 | `tournament_craft_pack_firm` | 3 | 0 | 619 | — |
| 1936 | `tournament_craft_mix_single` | 3 | 0 | 619 | — |
| 1937 | `tournament_craft_mix_blend` | 3 | 0 | 619 | — |
| 1938 | `tournament_craft_packed_end` | 3 | 0 | 619 | — |
| 1939 | `tournament_craft_waiting_1` | 3 | 1 | 620 | 596 |
| 1940 | `tournament_craft_waiting_2` | 3 | 1 | 621 | 597 |
| 1941 | `tournament_craft_crowd_0` | 3 | 0 | 621 | — |
| 1942 | `tournament_craft_crowd_1` | 3 | 0 | 621 | — |
| 1943 | `tournament_craft_crowd_2` | 3 | 0 | 621 | — |
| 1944 | `tournament_craft_tasting_intro` | 3 | 1 | 622 | 598 |
| 1945 | `tournament_craft_aroma_good` | 3 | 0 | 622 | — |
| 1946 | `tournament_craft_aroma_work` | 3 | 0 | 622 | — |
| 1947 | `tournament_craft_serve_good` | 3 | 1 | 623 | 599 |
| 1948 | `tournament_craft_serve_hot` | 3 | 0 | 623 | — |
| 1949 | `tournament_craft_serve_cold` | 3 | 0 | 623 | — |
| 1950 | `tournament_craft_care_steady` | 3 | 0 | 623 | — |
| 1951 | `tournament_craft_care_recovered` | 3 | 0 | 623 | — |
| 1952 | `tournament_craft_care_hot` | 3 | 0 | 623 | — |
| 1953 | `tournament_craft_care_cold` | 3 | 0 | 623 | — |
| 1954 | `tournament_craft_care_incomplete` | 3 | 1 | 624 | 600 |
| 1955 | `tournament_craft_tasting_end` | 3 | 0 | 624 | — |
| 1956 | `tournament_craft_aroma_unknown` | 3 | 0 | 624 | — |
| 1957 | `tournament_craft_opening_3` | 3 | 0 | 624 | — |
| 1958 | `tournament_craft_waiting_3` | 3 | 0 | 624 | — |
| 1959 | `tournament_craft_mix_single_3` | 3 | 0 | 624 | — |
| 1960 | `tournament_craft_mix_blend_3` | 3 | 0 | 624 | — |
| 1961 | `tournament_craft_crowd_2_3` | 3 | 0 | 624 | — |
| 1962 | `tournament_craft_aroma_good_3` | 3 | 0 | 624 | — |
| 1963 | `tournament_craft_aroma_work_3` | 3 | 0 | 624 | — |
| 1964 | `tournament_craft_aroma_unknown_3` | 3 | 0 | 624 | — |
| 1965 | `tournament_craft_interlude1_1` | 3 | 0 | 624 | — |
| 1966 | `tournament_craft_interlude2_1` | 3 | 0 | 624 | — |
| 1967 | `tournament_craft_interlude3_1` | 3 | 0 | 624 | — |
| 1968 | `tournament_craft_interlude1_2_ageha_first` | 3 | 0 | 624 | — |
| 1969 | `tournament_craft_interlude1_2_ageha_second` | 3 | 0 | 624 | — |
| 1970 | `tournament_craft_interlude1_2_ageha_none` | 3 | 0 | 624 | — |
| 1971 | `tournament_craft_interlude1_2_ageha_zero` | 3 | 0 | 624 | — |
| 1972 | `tournament_craft_interlude1_2_ageha_unknown` | 3 | 0 | 624 | — |
| 1973 | `tournament_craft_interlude1_2_mid` | 3 | 0 | 624 | — |
| 1974 | `tournament_craft_interlude1_2_hajime_good` | 3 | 0 | 624 | — |
| 1975 | `tournament_craft_interlude1_2_hajime_work` | 3 | 0 | 624 | — |
| 1976 | `tournament_craft_interlude1_2_hajime_hot` | 3 | 0 | 624 | — |
| 1977 | `tournament_craft_interlude1_2_hajime_cold` | 3 | 0 | 624 | — |
| 1978 | `tournament_craft_interlude2_2` | 3 | 2 | 626 | 601、602 |
| 1979 | `tournament_craft_interlude_pull_2` | 3 | 0 | 626 | — |
| 1980 | `tournament_craft_interlude3_2` | 3 | 0 | 626 | — |
| 1981 | `tournament_craft_interlude1_3` | 3 | 0 | 626 | — |
| 1982 | `tournament_craft_interlude2_3` | 3 | 0 | 626 | — |
| 1983 | `tournament_craft_roundend_2_served` | 3 | 1 | 627 | 603 |
| 1984 | `tournament_craft_roundend_2_care1` | 3 | 0 | 627 | — |
| 1985 | `tournament_craft_roundend_2_care2` | 3 | 1 | 628 | 604 |
| 1986 | `tournament_craft_opening_4` | 3 | 0 | 628 | — |
| 1987 | `tournament_craft_packed_intro_4` | 3 | 0 | 628 | — |
| 1988 | `tournament_craft_pack_fluffy_4` | 3 | 0 | 628 | — |
| 1989 | `tournament_craft_pack_normal_4` | 3 | 0 | 628 | — |
| 1990 | `tournament_craft_pack_firm_4` | 3 | 0 | 628 | — |
| 1991 | `tournament_craft_waiting_4` | 3 | 0 | 628 | — |
| 1992 | `tournament_craft_interlude1_4_lead` | 3 | 0 | 628 | — |
| 1993 | `tournament_craft_interlude1_4_chase` | 3 | 0 | 628 | — |
| 1994 | `tournament_craft_interlude1_4_naru` | 3 | 0 | 628 | — |
| 1995 | `tournament_craft_interlude1_4_naru_tie` | 3 | 1 | 629 | 605 |
| 1996 | `tournament_craft_interlude1_4_naru_ahead` | 3 | 0 | 629 | — |
| 1997 | `tournament_craft_interlude1_4_naru_level` | 3 | 0 | 629 | — |
| 1998 | `tournament_craft_interlude1_4_final` | 3 | 1 | 630 | 606 |
| 1999 | `tournament_craft_interlude1_4_final_naru` | 3 | 0 | 630 | — |
| 2000 | `tournament_craft_interlude2_4_final_naru` | 3 | 0 | 630 | — |
| 2001 | `tournament_craft_interlude1_4` | 3 | 1 | 631 | 607 |
| 2002 | `tournament_craft_interlude2_4_naru` | 3 | 0 | 631 | — |
| 2003 | `tournament_craft_interlude2_4_naru_tie` | 3 | 0 | 631 | — |
| 2004 | `tournament_craft_interlude2_4` | 3 | 0 | 631 | — |
| 2005 | `tournament_craft_prestart_1` | 3 | 0 | 631 | — |
| 2006 | `tournament_craft_serve_1` | 3 | 1 | 632 | 608 |
| 2007 | `tournament_craft_preresult_1` | 3 | 0 | 632 | — |
| 2008 | `tournament_craft_preresult_2` | 3 | 0 | 632 | — |
| 2009 | `tournament_craft_serve_3` | 3 | 0 | 632 | — |
| 2010 | `tournament_craft_preresult_3` | 3 | 0 | 632 | — |
| 2011 | `tournament_craft_serve_4` | 3 | 0 | 632 | — |
| 2012 | `tournament_craft_preresult_4` | 3 | 1 | 633 | 609 |
| 2013 | `tournament_craft_preresult_1_win` | 3 | 0 | 633 | — |
| 2014 | `tournament_craft_serve_2` | 3 | 0 | 633 | — |
| 2015 | `tournament_craft_prestart_3` | 3 | 0 | 633 | — |
| 2016 | `tournament_craft_prestart_4` | 3 | 0 | 633 | — |
| 2017 | `tournament_craft_interlude_pull_4` | 3 | 1 | 634 | 610 |
| 2018 | `tournament_craft_roundend_4_served` | 3 | 1 | 635 | 611 |
| 2019 | `tournament_craft_roundend_4_care1` | 3 | 0 | 635 | — |
| 2020 | `tournament_craft_stands_4_tsumugi` | 3 | 0 | 635 | — |
| 2021 | `tournament_craft_stands_4_minto` | 3 | 0 | 635 | — |
| 2022 | `tournament_craft_stands_4_rio` | 3 | 0 | 635 | — |
| 2023 | `tournament_craft_stands_4_ageha` | 3 | 0 | 635 | — |
| 2024 | `tournament_craft_stands_4_mashiro` | 3 | 0 | 635 | — |
| 2025 | `tournament_craft_stands_4_samechan` | 3 | 0 | 635 | — |
| 2026 | `tournament_craft_stands_4_hiyori` | 3 | 0 | 635 | — |
| 2027 | `tournament_craft_stands_4_noor` | 3 | 0 | 635 | — |
| 2028 | `tournament_craft_stands_4_adam` | 3 | 0 | 635 | — |
| 2029 | `tournament_craft_stands_4_kumicho` | 3 | 0 | 635 | — |
| 2030 | `tournament_craft_stands_4_kuraudo` | 3 | 1 | 636 | 612 |
| 2031 | `tournament_craft_stands_4_ayatori` | 3 | 0 | 636 | — |
| 2032 | `tournament_craft_stands_4_steve` | 3 | 0 | 636 | — |
| 2033 | `tournament_craft_stands_4_volk` | 3 | 0 | 636 | — |
| 2034 | `tournament_craft_interlude3_3` | 3 | 0 | 636 | — |
| 2035 | `tournament_craft_opening_2_guest` | 3 | 0 | 636 | — |
| 2036 | `tournament_craft_mix_single_guest` | 3 | 0 | 636 | — |
| 2037 | `tournament_craft_mix_blend_guest` | 3 | 0 | 636 | — |
| 2038 | `tournament_craft_waiting_2_guest` | 3 | 1 | 637 | 613 |
| 2039 | `tournament_craft_crowd_2_guest` | 3 | 0 | 637 | — |
| 2040 | `tournament_craft_aroma_good_guest` | 3 | 0 | 637 | — |
| 2041 | `tournament_craft_aroma_work_guest` | 3 | 0 | 637 | — |
| 2042 | `tournament_craft_aroma_unknown_guest` | 3 | 0 | 637 | — |
| 2043 | `tournament_craft_roundend_2_served_guest` | 3 | 1 | 638 | 614 |
| 2044 | `tournament_craft_roundend_2_care2_guest` | 3 | 1 | 639 | 615 |
| 2045 | `tournament_craft_serve_2_guest` | 3 | 0 | 639 | — |

### `data/dialogue/tournament_dates.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2046 | `tournament_date_tsumugi` | 3 | 0 | 639 | — |
| 2047 | `tournament_date_minto` | 3 | 2 | 641 | 616、617 |
| 2048 | `tournament_date_rio` | 3 | 1 | 642 | 618 |
| 2049 | `tournament_date_ageha` | 3 | 0 | 642 | — |
| 2050 | `tournament_date_mashiro` | 3 | 0 | 642 | — |
| 2051 | `tournament_date_samechan` | 3 | 0 | 642 | — |
| 2052 | `tournament_date_hiyori` | 3 | 1 | 643 | 619 |
| 2053 | `tournament_date_noor` | 3 | 1 | 644 | 620 |

### `data/dialogue/venue_arrivals.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2054 | `axe_bar_first_visit` | 3 | 0 | 644 | — |
| 2055 | `axe_bar_first_visit_after` | 3 | 0 | 644 | — |
| 2056 | `axe_arrival_whetstone` | 3 | 0 | 644 | — |
| 2057 | `axe_arrival_board` | 3 | 0 | 644 | — |
| 2058 | `axe_arrival_regulars` | 3 | 0 | 644 | — |
| 2059 | `axe_arrival_chalk` | 3 | 0 | 644 | — |
| 2060 | `axe_arrival_big_name` | 3 | 0 | 644 | — |
| 2061 | `axe_arrival_grip` | 3 | 0 | 644 | — |
| 2062 | `axe_arrival_quiet` | 3 | 0 | 644 | — |
| 2063 | `axe_arrival_shoulders` | 3 | 0 | 644 | — |
| 2064 | `axe_arrival_first_timers` | 3 | 0 | 644 | — |
| 2065 | `axe_regular_a` | 3 | 0 | 644 | — |
| 2066 | `axe_regular_b` | 3 | 0 | 644 | — |
| 2067 | `axe_regular_c` | 3 | 0 | 644 | — |
| 2068 | `axe_arrival_rain` | 3 | 0 | 644 | — |
| 2069 | `axe_arrival_own_axe` | 3 | 0 | 644 | — |
| 2070 | `axe_arrival_champion` | 3 | 0 | 644 | — |
| 2071 | `axe_arrival_after_record` | 3 | 0 | 644 | — |
| 2072 | `axe_arrival_after_record_b` | 3 | 0 | 644 | — |
| 2073 | `axe_arrival_after_miss` | 3 | 1 | 645 | 635 |
| 2074 | `axe_arrival_look` | 3 | 0 | 645 | — |
| 2075 | `axe_finish_record` | 3 | 1 | 646 | 636 |
| 2076 | `axe_finish_miss` | 3 | 0 | 646 | — |
| 2077 | `axe_finish_a` | 3 | 0 | 646 | — |
| 2078 | `axe_finish_b` | 3 | 0 | 646 | — |
| 2079 | `axe_finish_c` | 3 | 0 | 646 | — |
| 2080 | `venue_maki_menu_first` | 3 | 0 | 646 | — |
| 2081 | `venue_maki_menu` | 3 | 0 | 646 | — |
| 2082 | `trpg_cafe_first_visit_day` | 3 | 0 | 646 | — |
| 2083 | `trpg_cafe_first_visit_night` | 3 | 0 | 646 | — |
| 2084 | `trpg_cafe_first_visit_after` | 3 | 0 | 646 | — |
| 2085 | `trpg_cafe_first_visit_lead` | 3 | 1 | 647 | 637 |
| 2086 | `trpg_day_shelf` | 3 | 0 | 647 | — |
| 2087 | `trpg_day_dice` | 3 | 0 | 647 | — |
| 2088 | `trpg_day_family` | 3 | 0 | 647 | — |
| 2089 | `trpg_day_bands` | 3 | 0 | 647 | — |
| 2090 | `trpg_day_drawer` | 3 | 0 | 647 | — |
| 2091 | `trpg_day_career` | 3 | 0 | 647 | — |
| 2092 | `trpg_day_papers` | 3 | 0 | 647 | — |
| 2093 | `trpg_arrival_new_shoes` | 3 | 0 | 647 | — |
| 2094 | `trpg_night_lamp` | 3 | 1 | 648 | 638 |
| 2095 | `trpg_night_map` | 3 | 0 | 648 | — |
| 2096 | `trpg_night_tea` | 3 | 0 | 648 | — |
| 2097 | `trpg_night_chairs` | 3 | 1 | 649 | 639 |
| 2098 | `trpg_night_sheet` | 3 | 0 | 649 | — |
| 2099 | `trpg_night_other_table` | 3 | 0 | 649 | — |
| 2100 | `trpg_night_supper` | 3 | 0 | 649 | — |
| 2101 | `trpg_night_rumor` | 3 | 0 | 649 | — |
| 2102 | `trpg_night_rule` | 3 | 0 | 649 | — |
| 2103 | `trpg_day_two_boxes` | 3 | 0 | 649 | — |
| 2104 | `trpg_night_silence` | 3 | 1 | 650 | 640 |
| 2105 | `trpg_day_promise` | 3 | 0 | 650 | — |
| 2106 | `trpg_night_mood` | 3 | 0 | 650 | — |
| 2107 | `trpg_day_one_more` | 3 | 0 | 650 | — |
| 2108 | `trpg_night_candy` | 3 | 0 | 650 | — |
| 2109 | `trpg_day_regular_a` | 3 | 0 | 650 | — |
| 2110 | `trpg_day_regular_b` | 3 | 0 | 650 | — |
| 2111 | `trpg_day_regular_c` | 3 | 0 | 650 | — |
| 2112 | `trpg_night_regular_a` | 3 | 0 | 650 | — |
| 2113 | `trpg_night_regular_b` | 3 | 0 | 650 | — |
| 2114 | `trpg_night_regular_c` | 3 | 0 | 650 | — |
| 2115 | `trpg_night_regular_d` | 3 | 0 | 650 | — |
| 2116 | `trpg_day_regular_d` | 3 | 0 | 650 | — |
| 2117 | `trpg_night_regular_e` | 3 | 0 | 650 | — |
| 2118 | `trpg_night_idle` | 3 | 0 | 650 | — |
| 2119 | `trpg_arrival_rain` | 3 | 1 | 651 | 641 |
| 2120 | `trpg_arrival_own_dice` | 3 | 0 | 651 | — |
| 2121 | `trpg_arrival_first_member` | 3 | 0 | 651 | — |
| 2122 | `club_arrival_stairs` | 3 | 0 | 651 | — |
| 2123 | `club_arrival_tea` | 3 | 0 | 651 | — |
| 2124 | `club_arrival_first_dancer` | 3 | 0 | 651 | — |
| 2125 | `club_arrival_records` | 3 | 0 | 651 | — |
| 2126 | `club_arrival_soundcheck` | 3 | 0 | 651 | — |
| 2127 | `club_arrival_request` | 3 | 0 | 651 | — |
| 2128 | `club_regular_a` | 3 | 0 | 651 | — |
| 2129 | `club_regular_b` | 3 | 0 | 651 | — |
| 2130 | `club_regular_c` | 3 | 0 | 651 | — |
| 2131 | `club_arrival_rain` | 3 | 0 | 651 | — |
| 2132 | `club_arrival_headphones` | 3 | 0 | 651 | — |
| 2133 | `venue_yoru_menu` | 3 | 0 | 651 | — |
| 2134 | `camel_arrival_water` | 3 | 1 | 652 | 642 |
| 2135 | `camel_arrival_sand` | 3 | 0 | 652 | — |
| 2136 | `camel_arrival_ears` | 3 | 0 | 652 | — |
| 2137 | `camel_regular_a` | 3 | 0 | 652 | — |
| 2138 | `camel_regular_b` | 3 | 0 | 652 | — |

### `data/dialogue/venue_hours.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2139 | `venue_maki_greet` | 3 | 0 | 652 | — |
| 2140 | `venue_maki_return` | 3 | 0 | 652 | — |
| 2141 | `venue_maki_record` | 3 | 0 | 652 | — |
| 2142 | `venue_maki_miss` | 3 | 0 | 652 | — |
| 2143 | `venue_maki_finish` | 3 | 0 | 652 | — |
| 2144 | `venue_kannon_night` | 3 | 0 | 652 | — |
| 2145 | `venue_kannon_night_b` | 3 | 0 | 652 | — |
| 2146 | `venue_kannon_night_c` | 3 | 0 | 652 | — |
| 2147 | `venue_kannon_night_d` | 3 | 0 | 652 | — |
| 2148 | `venue_choizap_night` | 3 | 1 | 653 | 643 |
| 2149 | `venue_choizap_night_b` | 3 | 0 | 653 | — |
| 2150 | `venue_choizap_night_c` | 3 | 0 | 653 | — |
| 2151 | `venue_choizap_night_d` | 3 | 2 | 655 | 644、645 |
| 2152 | `venue_naru_day` | 3 | 0 | 655 | — |
| 2153 | `venue_naru_night` | 3 | 0 | 655 | — |
| 2154 | `venue_adam_day` | 3 | 0 | 655 | — |
| 2155 | `venue_adam_night` | 3 | 0 | 655 | — |
| 2156 | `venue_minto_day` | 3 | 0 | 655 | — |
| 2157 | `venue_minto_night` | 3 | 0 | 655 | — |
| 2158 | `venue_ageha_day` | 3 | 0 | 655 | — |
| 2159 | `venue_ageha_night` | 3 | 0 | 655 | — |
| 2160 | `venue_kumicho_day` | 3 | 0 | 655 | — |
| 2161 | `venue_kumicho_night` | 3 | 0 | 655 | — |
| 2162 | `venue_kuraudo_day` | 3 | 0 | 655 | — |
| 2163 | `venue_kuraudo_night` | 3 | 0 | 655 | — |
| 2164 | `venue_tonari_day` | 3 | 0 | 655 | — |
| 2165 | `venue_tonari_night` | 3 | 0 | 655 | — |

## [交流・来店・番外編](coverage/03.md)

### `data/dialogue/axe_bar_discovery.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2166 | `axe_bar_rumor` | 3 | 0 | 655 | — |
| 2167 | `axe_bar_sighting` | 3 | 0 | 655 | — |

### `data/dialogue/axe_tutorial.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2168 | `axe_tutorial_welcome` | 3 | 0 | 655 | — |
| 2169 | `axe_tutorial_welcome_tap` | 3 | 0 | 655 | — |
| 2170 | `axe_tutorial_first_welcome` | 3 | 0 | 655 | — |
| 2171 | `axe_tutorial_first_welcome_tap` | 3 | 0 | 655 | — |
| 2172 | `axe_tutorial_event_welcome` | 3 | 0 | 655 | — |
| 2173 | `axe_tutorial_event_welcome_tap` | 3 | 0 | 655 | — |
| 2174 | `axe_tutorial_target` | 3 | 1 | 656 | 646 |
| 2175 | `axe_tutorial_horizontal` | 3 | 0 | 656 | — |
| 2176 | `axe_tutorial_vertical` | 3 | 0 | 656 | — |
| 2177 | `axe_tutorial_power` | 3 | 0 | 656 | — |
| 2178 | `axe_tutorial_power_tap` | 3 | 0 | 656 | — |
| 2179 | `axe_tutorial_result` | 3 | 0 | 656 | — |
| 2180 | `axe_tutorial_finish` | 3 | 0 | 656 | — |
| 2181 | `axe_tutorial_finish_tap` | 3 | 0 | 656 | — |
| 2182 | `axe_tutorial_first_finish` | 3 | 0 | 656 | — |
| 2183 | `axe_tutorial_event_finish` | 3 | 0 | 656 | — |

### `data/dialogue/axe_versus.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2184 | `axe_versus` | 3 | 0 | 656 | — |
| 2185 | `axe_versus.adam` | 3 | 3 | 659 | 647、648、649 |
| 2186 | `axe_versus.maki` | 3 | 0 | 659 | — |

### `data/dialogue/bond_after.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2187 | `bond_after_kumicho_1` | 3 | 0 | 659 | — |
| 2188 | `bond_after_kumicho_2` | 3 | 0 | 659 | — |
| 2189 | `bond_after_kumicho_3` | 3 | 0 | 659 | — |
| 2190 | `bond_after_kumicho_4` | 3 | 1 | 660 | 650 |
| 2191 | `bond_after_kumicho_5` | 3 | 0 | 660 | — |
| 2192 | `bond_after_kumicho_short_a` | 3 | 0 | 660 | — |
| 2193 | `bond_after_kumicho_short_b` | 3 | 0 | 660 | — |
| 2194 | `bond_after_kumicho_short_c` | 3 | 0 | 660 | — |
| 2195 | `bond_after_kumicho_short_d` | 3 | 0 | 660 | — |
| 2196 | `bond_after_kuraudo_1` | 3 | 0 | 660 | — |
| 2197 | `bond_after_kuraudo_2` | 3 | 0 | 660 | — |
| 2198 | `bond_after_kuraudo_3` | 3 | 0 | 660 | — |
| 2199 | `bond_after_kuraudo_4` | 3 | 0 | 660 | — |
| 2200 | `bond_after_kuraudo_5` | 3 | 0 | 660 | — |
| 2201 | `bond_after_kuraudo_short_a` | 3 | 0 | 660 | — |
| 2202 | `bond_after_kuraudo_short_b` | 3 | 0 | 660 | — |
| 2203 | `bond_after_kuraudo_short_c` | 3 | 0 | 660 | — |
| 2204 | `bond_after_kuraudo_short_d` | 3 | 0 | 660 | — |
| 2205 | `bond_after_naru_1` | 3 | 0 | 660 | — |
| 2206 | `bond_after_naru_2` | 3 | 1 | 661 | 651 |
| 2207 | `bond_after_naru_3` | 3 | 0 | 661 | — |
| 2208 | `bond_after_naru_4` | 3 | 0 | 661 | — |
| 2209 | `bond_after_naru_5` | 3 | 1 | 662 | 652 |
| 2210 | `bond_after_naru_short_a` | 3 | 0 | 662 | — |
| 2211 | `bond_after_naru_short_b` | 3 | 0 | 662 | — |
| 2212 | `bond_after_naru_short_c` | 3 | 0 | 662 | — |
| 2213 | `bond_after_naru_short_d` | 3 | 0 | 662 | — |
| 2214 | `bond_after_adam_1` | 3 | 1 | 663 | 653 |
| 2215 | `bond_after_adam_2` | 3 | 0 | 663 | — |
| 2216 | `bond_after_adam_3` | 3 | 1 | 664 | 654 |
| 2217 | `bond_after_adam_4` | 3 | 0 | 664 | — |
| 2218 | `bond_after_adam_5` | 3 | 0 | 664 | — |
| 2219 | `bond_after_adam_short_a` | 3 | 0 | 664 | — |
| 2220 | `bond_after_adam_short_b` | 3 | 0 | 664 | — |
| 2221 | `bond_after_adam_short_c` | 3 | 0 | 664 | — |
| 2222 | `bond_after_adam_short_d` | 3 | 0 | 664 | — |
| 2223 | `bond_after_tsumugi_1` | 3 | 0 | 664 | — |
| 2224 | `bond_after_tsumugi_2` | 3 | 0 | 664 | — |
| 2225 | `bond_after_tsumugi_3` | 3 | 0 | 664 | — |
| 2226 | `bond_after_tsumugi_4` | 3 | 1 | 665 | 655 |
| 2227 | `bond_after_tsumugi_5` | 3 | 0 | 665 | — |
| 2228 | `bond_after_tsumugi_short_a` | 3 | 0 | 665 | — |
| 2229 | `bond_after_tsumugi_short_b` | 3 | 0 | 665 | — |
| 2230 | `bond_after_tsumugi_short_c` | 3 | 0 | 665 | — |
| 2231 | `bond_after_tsumugi_short_d` | 3 | 0 | 665 | — |
| 2232 | `bond_after_sumi_1` | 3 | 0 | 665 | — |
| 2233 | `bond_after_sumi_2` | 3 | 0 | 665 | — |
| 2234 | `bond_after_sumi_3` | 3 | 0 | 665 | — |
| 2235 | `bond_after_sumi_4` | 3 | 0 | 665 | — |
| 2236 | `bond_after_sumi_5` | 3 | 0 | 665 | — |
| 2237 | `bond_after_sumi_short_a` | 3 | 0 | 665 | — |
| 2238 | `bond_after_sumi_short_b` | 3 | 0 | 665 | — |
| 2239 | `bond_after_sumi_short_c` | 3 | 0 | 665 | — |
| 2240 | `bond_after_sumi_short_d` | 3 | 0 | 665 | — |
| 2241 | `bond_after_minto_1` | 3 | 0 | 665 | — |
| 2242 | `bond_after_minto_2` | 3 | 0 | 665 | — |
| 2243 | `bond_after_minto_3` | 3 | 0 | 665 | — |
| 2244 | `bond_after_minto_4` | 3 | 0 | 665 | — |
| 2245 | `bond_after_minto_5` | 3 | 0 | 665 | — |
| 2246 | `bond_after_minto_short_a` | 3 | 0 | 665 | — |
| 2247 | `bond_after_minto_short_b` | 3 | 0 | 665 | — |
| 2248 | `bond_after_minto_short_c` | 3 | 0 | 665 | — |
| 2249 | `bond_after_minto_short_d` | 3 | 0 | 665 | — |
| 2250 | `bond_after_rio_1` | 3 | 1 | 666 | 656 |
| 2251 | `bond_after_rio_2` | 3 | 0 | 666 | — |
| 2252 | `bond_after_rio_3` | 3 | 0 | 666 | — |
| 2253 | `bond_after_rio_4` | 3 | 0 | 666 | — |
| 2254 | `bond_after_rio_5` | 3 | 0 | 666 | — |
| 2255 | `bond_after_rio_short_a` | 3 | 0 | 666 | — |
| 2256 | `bond_after_rio_short_b` | 3 | 0 | 666 | — |
| 2257 | `bond_after_rio_short_c` | 3 | 0 | 666 | — |
| 2258 | `bond_after_rio_short_d` | 3 | 0 | 666 | — |
| 2259 | `bond_after_samechan_1` | 3 | 0 | 666 | — |
| 2260 | `bond_after_samechan_2` | 3 | 0 | 666 | — |
| 2261 | `bond_after_samechan_3` | 3 | 0 | 666 | — |
| 2262 | `bond_after_samechan_4` | 3 | 0 | 666 | — |
| 2263 | `bond_after_samechan_5` | 3 | 0 | 666 | — |
| 2264 | `bond_after_samechan_short_a` | 3 | 0 | 666 | — |
| 2265 | `bond_after_samechan_short_b` | 3 | 0 | 666 | — |
| 2266 | `bond_after_samechan_short_c` | 3 | 0 | 666 | — |
| 2267 | `bond_after_samechan_short_d` | 3 | 0 | 666 | — |
| 2268 | `bond_after_hiyori_1` | 3 | 0 | 666 | — |
| 2269 | `bond_after_hiyori_2` | 3 | 0 | 666 | — |
| 2270 | `bond_after_hiyori_3` | 3 | 0 | 666 | — |
| 2271 | `bond_after_hiyori_4` | 3 | 0 | 666 | — |
| 2272 | `bond_after_hiyori_5` | 3 | 0 | 666 | — |
| 2273 | `bond_after_hiyori_short_a` | 3 | 0 | 666 | — |
| 2274 | `bond_after_hiyori_short_b` | 3 | 0 | 666 | — |
| 2275 | `bond_after_hiyori_short_c` | 3 | 0 | 666 | — |
| 2276 | `bond_after_hiyori_short_d` | 3 | 0 | 666 | — |
| 2277 | `bond_after_ageha_1` | 3 | 0 | 666 | — |
| 2278 | `bond_after_ageha_2` | 3 | 0 | 666 | — |
| 2279 | `bond_after_ageha_3` | 3 | 1 | 667 | 657 |
| 2280 | `bond_after_ageha_4` | 3 | 1 | 668 | 658 |
| 2281 | `bond_after_ageha_5` | 3 | 0 | 668 | — |
| 2282 | `bond_after_ageha_short_a` | 3 | 0 | 668 | — |
| 2283 | `bond_after_ageha_short_b` | 3 | 0 | 668 | — |
| 2284 | `bond_after_ageha_short_c` | 3 | 0 | 668 | — |
| 2285 | `bond_after_ageha_short_d` | 3 | 0 | 668 | — |
| 2286 | `bond_after_mashiro_1` | 3 | 0 | 668 | — |
| 2287 | `bond_after_mashiro_2` | 3 | 1 | 669 | 659 |
| 2288 | `bond_after_mashiro_3` | 3 | 0 | 669 | — |
| 2289 | `bond_after_mashiro_4` | 3 | 0 | 669 | — |
| 2290 | `bond_after_mashiro_5` | 3 | 0 | 669 | — |
| 2291 | `bond_after_mashiro_short_a` | 3 | 0 | 669 | — |
| 2292 | `bond_after_mashiro_short_b` | 3 | 0 | 669 | — |
| 2293 | `bond_after_mashiro_short_c` | 3 | 1 | 670 | 660 |
| 2294 | `bond_after_mashiro_short_d` | 3 | 0 | 670 | — |
| 2295 | `bond_after_ayatori_1` | 3 | 1 | 671 | 661 |
| 2296 | `bond_after_ayatori_2` | 3 | 0 | 671 | — |
| 2297 | `bond_after_ayatori_3` | 3 | 0 | 671 | — |
| 2298 | `bond_after_ayatori_4` | 3 | 1 | 672 | 662 |
| 2299 | `bond_after_ayatori_5` | 3 | 1 | 673 | 663 |
| 2300 | `bond_after_ayatori_short_a` | 3 | 0 | 673 | — |
| 2301 | `bond_after_ayatori_short_b` | 3 | 0 | 673 | — |
| 2302 | `bond_after_ayatori_short_c` | 3 | 0 | 673 | — |
| 2303 | `bond_after_ayatori_short_d` | 3 | 0 | 673 | — |
| 2304 | `bond_after_steve_1` | 3 | 0 | 673 | — |
| 2305 | `bond_after_steve_2` | 3 | 1 | 674 | 664 |
| 2306 | `bond_after_steve_3` | 3 | 0 | 674 | — |
| 2307 | `bond_after_steve_4` | 3 | 0 | 674 | — |
| 2308 | `bond_after_steve_5` | 3 | 0 | 674 | — |
| 2309 | `bond_after_steve_short_a` | 3 | 0 | 674 | — |
| 2310 | `bond_after_steve_short_b` | 3 | 0 | 674 | — |
| 2311 | `bond_after_steve_short_c` | 3 | 0 | 674 | — |
| 2312 | `bond_after_steve_short_d` | 3 | 0 | 674 | — |
| 2313 | `bond_after_volk_1` | 3 | 0 | 674 | — |
| 2314 | `bond_after_volk_2` | 3 | 0 | 674 | — |
| 2315 | `bond_after_volk_3` | 3 | 0 | 674 | — |
| 2316 | `bond_after_volk_4` | 3 | 0 | 674 | — |
| 2317 | `bond_after_volk_5` | 3 | 0 | 674 | — |
| 2318 | `bond_after_volk_short_a` | 3 | 0 | 674 | — |
| 2319 | `bond_after_volk_short_b` | 3 | 0 | 674 | — |
| 2320 | `bond_after_volk_short_c` | 3 | 0 | 674 | — |
| 2321 | `bond_after_volk_short_d` | 3 | 0 | 674 | — |
| 2322 | `bond_after_master_hookah_1` | 3 | 0 | 674 | — |
| 2323 | `bond_after_master_hookah_2` | 3 | 0 | 674 | — |
| 2324 | `bond_after_master_hookah_3` | 3 | 0 | 674 | — |
| 2325 | `bond_after_master_hookah_4` | 3 | 0 | 674 | — |
| 2326 | `bond_after_master_hookah_5` | 3 | 0 | 674 | — |
| 2327 | `bond_after_master_hookah_short_a` | 3 | 0 | 674 | — |
| 2328 | `bond_after_master_hookah_short_b` | 3 | 0 | 674 | — |
| 2329 | `bond_after_master_hookah_short_c` | 3 | 0 | 674 | — |
| 2330 | `bond_after_master_hookah_short_d` | 3 | 1 | 675 | 665 |
| 2331 | `bond_after_noor_1` | 3 | 0 | 675 | — |
| 2332 | `bond_after_noor_2` | 3 | 1 | 676 | 666 |
| 2333 | `bond_after_noor_3` | 3 | 0 | 676 | — |
| 2334 | `bond_after_noor_4` | 3 | 0 | 676 | — |
| 2335 | `bond_after_noor_5` | 3 | 1 | 677 | 667 |
| 2336 | `bond_after_noor_short_a` | 3 | 0 | 677 | — |
| 2337 | `bond_after_noor_short_b` | 3 | 0 | 677 | — |
| 2338 | `bond_after_noor_short_c` | 3 | 0 | 677 | — |
| 2339 | `bond_after_noor_short_d` | 3 | 0 | 677 | — |
| 2340 | `bond_after_da_silva_1` | 3 | 1 | 678 | 668 |
| 2341 | `bond_after_da_silva_2` | 3 | 0 | 678 | — |
| 2342 | `bond_after_da_silva_3` | 3 | 0 | 678 | — |
| 2343 | `bond_after_da_silva_4` | 3 | 0 | 678 | — |
| 2344 | `bond_after_da_silva_5` | 3 | 0 | 678 | — |
| 2345 | `bond_after_da_silva_short_a` | 3 | 0 | 678 | — |
| 2346 | `bond_after_da_silva_short_b` | 3 | 0 | 678 | — |
| 2347 | `bond_after_da_silva_short_c` | 3 | 0 | 678 | — |
| 2348 | `bond_after_da_silva_short_d` | 3 | 0 | 678 | — |
| 2349 | `bond_after_sheikh_1` | 3 | 0 | 678 | — |
| 2350 | `bond_after_sheikh_2` | 3 | 0 | 678 | — |
| 2351 | `bond_after_sheikh_3` | 3 | 0 | 678 | — |
| 2352 | `bond_after_sheikh_4` | 3 | 1 | 679 | 669 |
| 2353 | `bond_after_sheikh_5` | 3 | 0 | 679 | — |
| 2354 | `bond_after_sheikh_short_a` | 3 | 0 | 679 | — |
| 2355 | `bond_after_sheikh_short_b` | 3 | 0 | 679 | — |
| 2356 | `bond_after_sheikh_short_c` | 3 | 0 | 679 | — |
| 2357 | `bond_after_sheikh_short_d` | 3 | 0 | 679 | — |

### `data/dialogue/cinema.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2358 | `samechan_cinema_introduction` | 3 | 0 | 679 | — |
| 2359 | `cinema_first_screening` | 3 | 3 | 682 | 670、671、672 |
| 2360 | `cinema_handmade_shark` | 3 | 0 | 682 | — |
| 2361 | `cinema_sound_before_shadow` | 3 | 0 | 682 | — |
| 2362 | `cinema_cardboard_planet` | 3 | 2 | 684 | 673、674 |
| 2363 | `cinema_rubber_monster` | 3 | 0 | 684 | — |
| 2364 | `cinema_detective_shadow` | 3 | 0 | 684 | — |
| 2365 | `cinema_handpainted_sign` | 3 | 0 | 684 | — |
| 2366 | `cinema_endroll_applause` | 3 | 1 | 685 | 675 |
| 2367 | `cinema_last_row` | 3 | 0 | 685 | — |
| 2368 | `cinema_space_radio` | 3 | 0 | 685 | — |
| 2369 | `cinema_monster_footprints` | 3 | 1 | 686 | 676 |
| 2370 | `cinema_detective_silence` | 3 | 0 | 686 | — |
| 2371 | `cinema_ch2_kungfu` | 3 | 2 | 688 | 677、678 |
| 2372 | `cinema_ch2_mascot` | 3 | 2 | 690 | 679、680 |
| 2373 | `cinema_ch4_shark` | 3 | 0 | 690 | — |
| 2374 | `cinema_ch4_zombie` | 3 | 1 | 691 | 681 |
| 2375 | `cinema_ch4_shisha` | 3 | 0 | 691 | — |
| 2376 | `cinema_ch5_shark` | 3 | 1 | 692 | 682 |
| 2377 | `cinema_ch5_monster` | 3 | 0 | 692 | — |
| 2378 | `cinema_ch5_champ` | 3 | 2 | 694 | 683、684 |

### `data/dialogue/confession.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2379 | `confession_minto` | 3 | 0 | 694 | — |
| 2380 | `confession_minto_accept` | 3 | 0 | 694 | — |
| 2381 | `confession_minto_reject` | 3 | 0 | 694 | — |
| 2382 | `confession_tsumugi` | 3 | 0 | 694 | — |
| 2383 | `confession_tsumugi_accept` | 3 | 0 | 694 | — |
| 2384 | `confession_tsumugi_reject` | 3 | 0 | 694 | — |
| 2385 | `confession_ageha` | 3 | 0 | 694 | — |
| 2386 | `confession_ageha_accept` | 3 | 0 | 694 | — |
| 2387 | `confession_ageha_reject` | 3 | 0 | 694 | — |
| 2388 | `confession_mashiro` | 3 | 1 | 695 | 685 |
| 2389 | `confession_mashiro_accept` | 3 | 0 | 695 | — |
| 2390 | `confession_mashiro_reject` | 3 | 0 | 695 | — |
| 2391 | `confession_rio` | 3 | 1 | 696 | 686 |
| 2392 | `confession_rio_accept` | 3 | 0 | 696 | — |
| 2393 | `confession_rio_reject` | 3 | 0 | 696 | — |
| 2394 | `confession_samechan` | 3 | 0 | 696 | — |
| 2395 | `confession_samechan_accept` | 3 | 0 | 696 | — |
| 2396 | `confession_samechan_reject` | 3 | 0 | 696 | — |
| 2397 | `confession_hiyori` | 3 | 2 | 698 | 687、688 |
| 2398 | `confession_hiyori_accept` | 3 | 0 | 698 | — |
| 2399 | `confession_hiyori_reject` | 4 | 0 | 698 | — |
| 2400 | `confession_noor` | 3 | 0 | 698 | — |
| 2401 | `confession_noor_accept` | 3 | 1 | 699 | 689 |
| 2402 | `confession_noor_reject` | 3 | 0 | 699 | — |

### `data/dialogue/craft_inner_voice.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2403 | `craft_inner_holes_watch` | 3 | 0 | 699 | — |
| 2404 | `craft_inner_holes_good` | 3 | 0 | 699 | — |
| 2405 | `craft_inner_holes_bad` | 3 | 0 | 699 | — |
| 2406 | `craft_inner_holes_excellent` | 3 | 0 | 699 | — |
| 2407 | `craft_inner_holes_good_result` | 3 | 0 | 699 | — |
| 2408 | `craft_inner_holes_retry` | 3 | 0 | 699 | — |
| 2409 | `craft_inner_vent_watch` | 3 | 0 | 699 | — |
| 2410 | `craft_inner_heat_watch` | 3 | 0 | 699 | — |
| 2411 | `craft_inner_heat_good` | 3 | 0 | 699 | — |
| 2412 | `craft_inner_heat_bad` | 3 | 0 | 699 | — |
| 2413 | `craft_inner_heat_excellent` | 3 | 0 | 699 | — |
| 2414 | `craft_inner_heat_good_result` | 3 | 0 | 699 | — |
| 2415 | `craft_inner_heat_retry` | 3 | 1 | 700 | 690 |
| 2416 | `craft_inner_steam_watch` | 3 | 0 | 700 | — |
| 2417 | `craft_inner_steam_good` | 3 | 0 | 700 | — |
| 2418 | `craft_inner_steam_bad` | 3 | 0 | 700 | — |
| 2419 | `craft_inner_steam_excellent` | 3 | 0 | 700 | — |
| 2420 | `craft_inner_steam_good_result` | 3 | 0 | 700 | — |
| 2421 | `craft_inner_steam_retry` | 3 | 0 | 700 | — |
| 2422 | `craft_inner_pull_watch` | 3 | 0 | 700 | — |
| 2423 | `craft_inner_pull_good` | 3 | 0 | 700 | — |
| 2424 | `craft_inner_pull_bad` | 3 | 0 | 700 | — |
| 2425 | `craft_inner_pull_excellent` | 3 | 0 | 700 | — |
| 2426 | `craft_inner_pull_good_result` | 3 | 0 | 700 | — |
| 2427 | `craft_inner_pull_retry` | 3 | 0 | 700 | — |
| 2428 | `craft_inner_default_watch` | 3 | 0 | 700 | — |
| 2429 | `craft_inner_default_good` | 3 | 0 | 700 | — |
| 2430 | `craft_inner_default_bad` | 3 | 0 | 700 | — |
| 2431 | `craft_inner_default_excellent` | 3 | 0 | 700 | — |
| 2432 | `craft_inner_default_good_result` | 3 | 0 | 700 | — |
| 2433 | `craft_inner_default_retry` | 3 | 0 | 700 | — |

### `data/dialogue/hiyori.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2434 | `hiyori_preview_gap` | 3 | 0 | 700 | — |
| 2435 | `hiyori_preview_axe` | 3 | 1 | 701 | 691 |
| 2436 | `hiyori_preview_work` | 3 | 0 | 701 | — |
| 2437 | `hiyori_preview_romance` | 3 | 0 | 701 | — |
| 2438 | `hiyori_preview_lover` | 3 | 0 | 701 | — |
| 2439 | `hiyori_meeting` | 3 | 0 | 701 | — |
| 2440 | `hiyori_sumi_message` | 3 | 1 | 702 | 692 |
| 2441 | `hiyori_shop_message` | 3 | 0 | 702 | — |
| 2442 | `hiyori_cracks` | 3 | 1 | 703 | 693 |
| 2443 | `hiyori_tonari_return` | 4 | 1 | 704 | 694 |
| 2444 | `hiyori_tonari_followup` | 3 | 1 | 705 | 695 |
| 2445 | `hiyori_shop_repeat_0` | 3 | 0 | 705 | — |
| 2446 | `hiyori_shop_repeat_0_promised` | 3 | 0 | 705 | — |
| 2447 | `hiyori_shop_repeat_1` | 3 | 0 | 705 | — |
| 2448 | `hiyori_shop_repeat_2` | 3 | 1 | 706 | 696 |
| 2449 | `hiyori_shop_repeat_3` | 3 | 1 | 707 | 697 |
| 2450 | `hiyori_shop_repeat_3_known` | 3 | 0 | 707 | — |
| 2451 | `hiyori_shop_charm` | 3 | 1 | 708 | 698 |
| 2452 | `hiyori_shop_minto` | 3 | 1 | 709 | 699 |
| 2453 | `hiyori_shop_minto_seat` | 3 | 2 | 711 | 700、701 |
| 2454 | `hiyori_tonari_afterwork` | 3 | 0 | 711 | — |
| 2455 | `hiyori_axe_reveal` | 3 | 1 | 712 | 702 |
| 2456 | `hiyori_axe_reveal_close` | 3 | 0 | 712 | — |
| 2457 | `hiyori_work_talk` | 3 | 0 | 712 | — |
| 2458 | `hiyori_bond_question` | 3 | 1 | 713 | 703 |
| 2459 | `hiyori_peach_talk` | 3 | 1 | 714 | 704 |
| 2460 | `hiyori_promise` | 3 | 0 | 714 | — |
| 2461 | `hiyori_bond_finale` | 3 | 1 | 715 | 705 |
| 2462 | `hiyori_tokyo_contact` | 3 | 0 | 715 | — |
| 2463 | `hiyori_feelings_spoken` | 3 | 0 | 715 | — |
| 2464 | `hiyori_clockout` | 3 | 2 | 717 | 706、707 |

### `data/dialogue/ichidai_lines.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2465 | `ichidai_sumi_start` | 3 | 0 | 717 | — |
| 2466 | `ichidai_sumi_play_tech` | 3 | 0 | 717 | — |
| 2467 | `ichidai_sumi_play_tool` | 3 | 0 | 717 | — |
| 2468 | `ichidai_sumi_play_event` | 3 | 0 | 717 | — |
| 2469 | `ichidai_sumi_play_person` | 3 | 0 | 717 | — |
| 2470 | `ichidai_sumi_play_card_sumi` | 3 | 0 | 717 | — |
| 2471 | `ichidai_sumi_foe_just` | 3 | 0 | 717 | — |
| 2472 | `ichidai_sumi_foe_scorch` | 3 | 0 | 717 | — |
| 2473 | `ichidai_sumi_hajime_just` | 3 | 0 | 717 | — |
| 2474 | `ichidai_sumi_hajime_scorch` | 3 | 0 | 717 | — |
| 2475 | `ichidai_sumi_foe_vote` | 3 | 0 | 717 | — |
| 2476 | `ichidai_sumi_hajime_vote` | 3 | 0 | 717 | — |
| 2477 | `ichidai_sumi_foe_win` | 3 | 0 | 717 | — |
| 2478 | `ichidai_sumi_foe_lose` | 3 | 0 | 717 | — |
| 2479 | `ichidai_sumi_draw` | 3 | 0 | 717 | — |
| 2480 | `ichidai_naru_start` | 3 | 0 | 717 | — |
| 2481 | `ichidai_naru_play_tech` | 3 | 0 | 717 | — |
| 2482 | `ichidai_naru_play_tool` | 3 | 0 | 717 | — |
| 2483 | `ichidai_naru_play_event` | 3 | 0 | 717 | — |
| 2484 | `ichidai_naru_play_person` | 3 | 0 | 717 | — |
| 2485 | `ichidai_naru_play_card_naru` | 3 | 0 | 717 | — |
| 2486 | `ichidai_naru_foe_just` | 3 | 0 | 717 | — |
| 2487 | `ichidai_naru_foe_scorch` | 3 | 0 | 717 | — |
| 2488 | `ichidai_naru_hajime_just` | 3 | 0 | 717 | — |
| 2489 | `ichidai_naru_hajime_scorch` | 3 | 0 | 717 | — |
| 2490 | `ichidai_naru_foe_vote` | 3 | 0 | 717 | — |
| 2491 | `ichidai_naru_hajime_vote` | 3 | 0 | 717 | — |
| 2492 | `ichidai_naru_foe_win` | 3 | 0 | 717 | — |
| 2493 | `ichidai_naru_foe_lose` | 3 | 0 | 717 | — |
| 2494 | `ichidai_naru_draw` | 3 | 0 | 717 | — |
| 2495 | `ichidai_adam_start` | 3 | 0 | 717 | — |
| 2496 | `ichidai_adam_play_tech` | 3 | 0 | 717 | — |
| 2497 | `ichidai_adam_play_tool` | 3 | 0 | 717 | — |
| 2498 | `ichidai_adam_play_event` | 3 | 0 | 717 | — |
| 2499 | `ichidai_adam_play_person` | 3 | 0 | 717 | — |
| 2500 | `ichidai_adam_play_card_adam` | 3 | 0 | 717 | — |
| 2501 | `ichidai_adam_foe_just` | 3 | 0 | 717 | — |
| 2502 | `ichidai_adam_foe_scorch` | 3 | 0 | 717 | — |
| 2503 | `ichidai_adam_hajime_just` | 3 | 0 | 717 | — |
| 2504 | `ichidai_adam_hajime_scorch` | 3 | 0 | 717 | — |
| 2505 | `ichidai_adam_foe_vote` | 3 | 0 | 717 | — |
| 2506 | `ichidai_adam_hajime_vote` | 3 | 0 | 717 | — |
| 2507 | `ichidai_adam_foe_win` | 3 | 0 | 717 | — |
| 2508 | `ichidai_adam_foe_lose` | 3 | 0 | 717 | — |
| 2509 | `ichidai_adam_draw` | 3 | 0 | 717 | — |

### `data/dialogue/lover_events.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2510 | `lover_tsumugi_lv1` | 3 | 0 | 717 | — |
| 2511 | `lover_tsumugi_lv1_b` | 3 | 1 | 718 | 708 |
| 2512 | `lover_tsumugi_lv2` | 3 | 0 | 718 | — |
| 2513 | `lover_tsumugi_lv2_b` | 3 | 0 | 718 | — |
| 2514 | `lover_tsumugi_lv3` | 3 | 0 | 718 | — |
| 2515 | `lover_tsumugi_lv3_b` | 3 | 1 | 719 | 709 |
| 2516 | `lover_tsumugi_lv4` | 3 | 1 | 720 | 710 |
| 2517 | `lover_tsumugi_lv5` | 3 | 0 | 720 | — |
| 2518 | `lover_minto_lv1` | 3 | 0 | 720 | — |
| 2519 | `lover_minto_lv2` | 3 | 0 | 720 | — |
| 2520 | `lover_minto_lv3` | 3 | 1 | 721 | 711 |
| 2521 | `lover_minto_lv3_b` | 3 | 0 | 721 | — |
| 2522 | `lover_minto_lv4` | 3 | 3 | 724 | 712、713、714 |
| 2523 | `lover_minto_lv4_b` | 3 | 1 | 725 | 715 |
| 2524 | `lover_minto_lv5` | 3 | 0 | 725 | — |
| 2525 | `lover_minto_lv5_b` | 3 | 0 | 725 | — |
| 2526 | `lover_rio_lv1` | 3 | 1 | 726 | 716 |
| 2527 | `lover_rio_lv2` | 3 | 0 | 726 | — |
| 2528 | `lover_rio_lv2_b` | 3 | 1 | 727 | 717 |
| 2529 | `lover_rio_lv3` | 3 | 0 | 727 | — |
| 2530 | `lover_rio_lv3_b` | 3 | 0 | 727 | — |
| 2531 | `lover_rio_lv4` | 3 | 0 | 727 | — |
| 2532 | `lover_rio_lv4_b` | 3 | 0 | 727 | — |
| 2533 | `lover_rio_lv5` | 3 | 0 | 727 | — |
| 2534 | `lover_rio_lv5_b` | 3 | 0 | 727 | — |
| 2535 | `lover_ageha_lv1` | 3 | 0 | 727 | — |
| 2536 | `lover_ageha_lv2` | 3 | 1 | 728 | 718 |
| 2537 | `lover_ageha_lv2_b` | 3 | 1 | 729 | 719 |
| 2538 | `lover_ageha_lv3` | 3 | 0 | 729 | — |
| 2539 | `lover_ageha_lv3_b` | 3 | 1 | 730 | 720 |
| 2540 | `lover_ageha_lv4` | 3 | 1 | 731 | 721 |
| 2541 | `lover_ageha_lv4_b` | 3 | 0 | 731 | — |
| 2542 | `lover_ageha_lv5` | 3 | 1 | 732 | 722 |
| 2543 | `lover_ageha_lv5_b` | 3 | 1 | 733 | 723 |
| 2544 | `lover_mashiro_lv1` | 3 | 0 | 733 | — |
| 2545 | `lover_mashiro_lv2` | 3 | 0 | 733 | — |
| 2546 | `lover_mashiro_lv2_b` | 3 | 0 | 733 | — |
| 2547 | `lover_mashiro_lv3` | 3 | 0 | 733 | — |
| 2548 | `lover_mashiro_lv3_b` | 3 | 2 | 735 | 724、725 |
| 2549 | `lover_mashiro_lv4` | 3 | 0 | 735 | — |
| 2550 | `lover_mashiro_lv4_b` | 3 | 1 | 736 | 726 |
| 2551 | `lover_mashiro_lv5` | 3 | 0 | 736 | — |
| 2552 | `lover_hiyori_lv1` | 3 | 1 | 737 | 727 |
| 2553 | `lover_hiyori_lv1_b` | 3 | 1 | 738 | 728 |
| 2554 | `lover_hiyori_lv2` | 3 | 0 | 738 | — |
| 2555 | `lover_hiyori_lv2_b` | 3 | 4 | 742 | 729、730、731、732 |
| 2556 | `lover_hiyori_lv3` | 3 | 0 | 742 | — |
| 2557 | `lover_hiyori_lv4` | 3 | 0 | 742 | — |
| 2558 | `lover_hiyori_lv4_b` | 3 | 1 | 743 | 733 |
| 2559 | `lover_hiyori_lv5` | 3 | 0 | 743 | — |
| 2560 | `lover_samechan_lv1` | 3 | 1 | 744 | 734 |
| 2561 | `lover_samechan_lv2` | 3 | 1 | 745 | 735 |
| 2562 | `lover_samechan_lv2_b` | 3 | 1 | 746 | 736 |
| 2563 | `lover_samechan_lv3` | 3 | 0 | 746 | — |
| 2564 | `lover_samechan_lv3_b` | 3 | 0 | 746 | — |
| 2565 | `lover_samechan_lv4` | 3 | 0 | 746 | — |
| 2566 | `lover_samechan_lv4_b` | 3 | 0 | 746 | — |
| 2567 | `lover_samechan_lv5` | 3 | 2 | 748 | 737、738 |
| 2568 | `lover_noor_lv1` | 3 | 0 | 748 | — |
| 2569 | `lover_noor_lv2` | 3 | 1 | 749 | 739 |
| 2570 | `lover_noor_lv3` | 3 | 0 | 749 | — |
| 2571 | `lover_noor_lv4` | 3 | 0 | 749 | — |
| 2572 | `lover_noor_lv4_b` | 3 | 0 | 749 | — |
| 2573 | `lover_noor_lv5` | 3 | 0 | 749 | — |
| 2574 | `lover_noor_lv5_b` | 3 | 1 | 750 | 740 |
| 2575 | `lover_tsumugi_lv4_b` | 3 | 0 | 750 | — |
| 2576 | `lover_tsumugi_lv5_b` | 3 | 0 | 750 | — |
| 2577 | `lover_hiyori_lv3_b` | 3 | 0 | 750 | — |
| 2578 | `lover_noor_lv3_b` | 3 | 0 | 750 | — |

### `data/dialogue/lover_strain.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2579 | `strain_talk_open_tsumugi` | 3 | 0 | 750 | — |
| 2580 | `strain_talk_again_tsumugi` | 3 | 0 | 750 | — |
| 2581 | `strain_talk_why_decline_tsumugi` | 3 | 0 | 750 | — |
| 2582 | `strain_talk_why_unread_tsumugi` | 3 | 0 | 750 | — |
| 2583 | `strain_talk_why_suspect_tsumugi` | 3 | 1 | 751 | 741 |
| 2584 | `strain_talk_ask_tsumugi` | 3 | 1 | 752 | 742 |
| 2585 | `strain_talk_open_minto` | 3 | 0 | 752 | — |
| 2586 | `strain_talk_again_minto` | 3 | 1 | 753 | 743 |
| 2587 | `strain_talk_why_decline_minto` | 3 | 0 | 753 | — |
| 2588 | `strain_talk_why_unread_minto` | 3 | 0 | 753 | — |
| 2589 | `strain_talk_why_suspect_minto` | 3 | 0 | 753 | — |
| 2590 | `strain_talk_ask_minto` | 3 | 0 | 753 | — |
| 2591 | `strain_talk_open_rio` | 3 | 1 | 754 | 744 |
| 2592 | `strain_talk_again_rio` | 3 | 0 | 754 | — |
| 2593 | `strain_talk_why_decline_rio` | 3 | 0 | 754 | — |
| 2594 | `strain_talk_why_unread_rio` | 3 | 0 | 754 | — |
| 2595 | `strain_talk_why_suspect_rio` | 3 | 0 | 754 | — |
| 2596 | `strain_talk_ask_rio` | 3 | 0 | 754 | — |
| 2597 | `strain_talk_open_ageha` | 3 | 0 | 754 | — |
| 2598 | `strain_talk_again_ageha` | 3 | 0 | 754 | — |
| 2599 | `strain_talk_why_decline_ageha` | 3 | 0 | 754 | — |
| 2600 | `strain_talk_why_unread_ageha` | 3 | 0 | 754 | — |
| 2601 | `strain_talk_why_suspect_ageha` | 3 | 0 | 754 | — |
| 2602 | `strain_talk_ask_ageha` | 3 | 0 | 754 | — |
| 2603 | `strain_talk_open_samechan` | 3 | 0 | 754 | — |
| 2604 | `strain_talk_again_samechan` | 3 | 0 | 754 | — |
| 2605 | `strain_talk_why_decline_samechan` | 3 | 0 | 754 | — |
| 2606 | `strain_talk_why_unread_samechan` | 3 | 0 | 754 | — |
| 2607 | `strain_talk_why_suspect_samechan` | 3 | 0 | 754 | — |
| 2608 | `strain_talk_ask_samechan` | 3 | 0 | 754 | — |
| 2609 | `strain_talk_open_hiyori` | 3 | 0 | 754 | — |
| 2610 | `strain_talk_again_hiyori` | 3 | 0 | 754 | — |
| 2611 | `strain_talk_why_decline_hiyori` | 3 | 0 | 754 | — |
| 2612 | `strain_talk_why_unread_hiyori` | 3 | 0 | 754 | — |
| 2613 | `strain_talk_why_suspect_hiyori` | 3 | 0 | 754 | — |
| 2614 | `strain_talk_ask_hiyori` | 3 | 1 | 755 | 745 |
| 2615 | `strain_reunion_tsumugi` | 3 | 0 | 755 | — |
| 2616 | `strain_reunion_minto` | 3 | 0 | 755 | — |
| 2617 | `strain_reunion_rio` | 3 | 0 | 755 | — |
| 2618 | `strain_reunion_ageha` | 3 | 0 | 755 | — |
| 2619 | `strain_reunion_samechan` | 3 | 0 | 755 | — |
| 2620 | `strain_reunion_hiyori` | 3 | 0 | 755 | — |
| 2621 | `strain_talk_open_mashiro` | 3 | 0 | 755 | — |
| 2622 | `strain_talk_again_mashiro` | 3 | 0 | 755 | — |
| 2623 | `strain_talk_why_decline_mashiro` | 3 | 0 | 755 | — |
| 2624 | `strain_talk_why_unread_mashiro` | 3 | 1 | 756 | 746 |
| 2625 | `strain_talk_why_suspect_mashiro` | 3 | 1 | 757 | 747 |
| 2626 | `strain_talk_ask_mashiro` | 3 | 0 | 757 | — |
| 2627 | `strain_reunion_mashiro` | 3 | 0 | 757 | — |
| 2628 | `strain_talk_open_noor` | 3 | 1 | 758 | 748 |
| 2629 | `strain_talk_again_noor` | 3 | 0 | 758 | — |
| 2630 | `strain_talk_why_decline_noor` | 3 | 0 | 758 | — |
| 2631 | `strain_talk_why_unread_noor` | 3 | 0 | 758 | — |
| 2632 | `strain_talk_why_suspect_noor` | 3 | 0 | 758 | — |
| 2633 | `strain_talk_ask_noor` | 3 | 0 | 758 | — |
| 2634 | `strain_reunion_noor` | 3 | 1 | 759 | 749 |

### `data/dialogue/mix_ideas.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2635 | `mix_idea_gym_breath` | 3 | 0 | 759 | — |
| 2636 | `mix_idea_rest_banana` | 3 | 0 | 759 | — |
| 2637 | `mix_idea_cafe_cake` | 3 | 0 | 759 | — |
| 2638 | `mix_idea_park_fruit_tea` | 3 | 0 | 759 | — |
| 2639 | `mix_idea_club_perfume` | 3 | 0 | 759 | — |
| 2640 | `mix_idea_rest_kiwi` | 3 | 0 | 759 | — |
| 2641 | `mix_idea_rest_salt` | 3 | 0 | 759 | — |
| 2642 | `mix_idea_rest_dream` | 3 | 1 | 760 | 750 |
| 2643 | `mix_idea_rest_rain` | 3 | 0 | 760 | — |
| 2644 | `mix_idea_gym_vending` | 3 | 1 | 761 | 751 |
| 2645 | `mix_idea_cafe_soda` | 3 | 0 | 761 | — |
| 2646 | `mix_idea_seat_fingerprint` | 3 | 0 | 761 | — |
| 2647 | `mix_idea_aquarium_blue` | 3 | 0 | 761 | — |
| 2648 | `mix_idea_cinema_ice` | 3 | 0 | 761 | — |
| 2649 | `mix_idea_creek_sky` | 3 | 0 | 761 | — |
| 2650 | `mix_idea_lantern_next_table` | 3 | 0 | 761 | — |
| 2651 | `mix_idea_inn_leftovers` | 3 | 0 | 761 | — |
| 2652 | `mix_idea_attic_book` | 3 | 0 | 761 | — |
| 2653 | `mix_idea_park_night_can` | 3 | 0 | 761 | — |
| 2654 | `mix_idea_club_sound` | 3 | 0 | 761 | — |
| 2655 | `mix_idea_seat_cola` | 3 | 0 | 761 | — |
| 2656 | `mix_idea_sento_milk` | 3 | 0 | 761 | — |
| 2657 | `mix_idea_kumicho_ginger` | 3 | 1 | 762 | 752 |
| 2658 | `mix_idea_souq_orange` | 3 | 0 | 762 | — |
| 2659 | `mix_idea_naru_wafer` | 3 | 0 | 762 | — |
| 2660 | `mix_idea_naru_guess` | 3 | 0 | 762 | — |
| 2661 | `mix_idea_adam_lychee` | 3 | 0 | 762 | — |
| 2662 | `mix_idea_minto_windmill` | 3 | 0 | 762 | — |
| 2663 | `mix_idea_ageha_seeds` | 3 | 1 | 763 | 753 |
| 2664 | `mix_idea_kuraudo_card` | 3 | 0 | 763 | — |
| 2665 | `mix_idea_shishark_iceberg` | 3 | 0 | 763 | — |
| 2666 | `mix_idea_enmaku_lemon` | 3 | 0 | 763 | — |
| 2667 | `mix_idea_steve_bottle` | 3 | 0 | 763 | — |
| 2668 | `mix_idea_volk_label` | 3 | 0 | 763 | — |
| 2669 | `mix_idea_longlong_dew` | 3 | 0 | 763 | — |
| 2670 | `mix_idea_alley_tea` | 3 | 0 | 763 | — |
| 2671 | `mix_idea_festa_candy` | 3 | 0 | 763 | — |
| 2672 | `mix_idea_steve_escape` | 3 | 0 | 763 | — |
| 2673 | `mix_idea_enmaku_cake` | 3 | 0 | 763 | — |
| 2674 | `mix_idea_longlong_flower` | 3 | 1 | 764 | 754 |
| 2675 | `mix_idea_festa_easy` | 3 | 0 | 764 | — |
| 2676 | `mix_idea_volk_jam` | 3 | 0 | 764 | — |
| 2677 | `mix_idea_naru_luqaimat` | 3 | 0 | 764 | — |
| 2678 | `mix_idea_home_eyes_closed` | 3 | 0 | 764 | — |
| 2679 | `mix_idea_home_cream` | 3 | 0 | 764 | — |
| 2680 | `mix_idea_home_blanket` | 3 | 0 | 764 | — |
| 2681 | `mix_idea_home_fridge` | 3 | 0 | 764 | — |
| 2682 | `mix_idea_home_drop` | 3 | 0 | 764 | — |
| 2683 | `mix_idea_home_ash` | 3 | 0 | 764 | — |
| 2684 | `mix_idea_home_two_lights` | 3 | 0 | 764 | — |
| 2685 | `mix_idea_home_breakfast` | 3 | 0 | 764 | — |
| 2686 | `mix_idea_home_south_wind` | 3 | 0 | 764 | — |
| 2687 | `mix_idea_home_star` | 3 | 0 | 764 | — |
| 2688 | `mix_idea_home_tins` | 3 | 0 | 764 | — |
| 2689 | `mix_idea_home_snow_roof` | 3 | 0 | 764 | — |

### `data/dialogue/mukai_shift.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2690 | `mukai_shift_after_coffee_0` | 3 | 1 | 765 | 755 |
| 2691 | `mukai_shift_after_coffee_1` | 3 | 1 | 766 | 756 |
| 2692 | `mukai_shift_light_break_0` | 3 | 0 | 766 | — |
| 2693 | `mukai_shift_light_break_1` | 3 | 0 | 766 | — |
| 2694 | `mukai_shift_sweet_latte_0` | 3 | 0 | 766 | — |
| 2695 | `mukai_shift_sweet_latte_1` | 3 | 0 | 766 | — |
| 2696 | `mukai_shift_slow_heavy_0` | 3 | 0 | 766 | — |
| 2697 | `mukai_shift_slow_heavy_1` | 3 | 0 | 766 | — |
| 2698 | `mukai_shift_first_timer_0` | 3 | 0 | 766 | — |
| 2699 | `mukai_shift_first_timer_1` | 3 | 0 | 766 | — |
| 2700 | `mukai_shift_anything_fine_0` | 3 | 0 | 766 | — |
| 2701 | `mukai_shift_anything_fine_1` | 3 | 1 | 767 | 757 |
| 2702 | `mukai_shift_tokyo_like_0` | 3 | 0 | 767 | — |
| 2703 | `mukai_shift_tokyo_like_1` | 3 | 1 | 768 | 758 |
| 2704 | `mukai_shift_celebration_0` | 3 | 0 | 768 | — |
| 2705 | `mukai_shift_celebration_1` | 3 | 0 | 768 | — |

### `data/dialogue/petit_shuraba.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2706 | `petit_notice_rio` | 3 | 1 | 769 | 759 |
| 2707 | `petit_notice_tsumugi` | 3 | 0 | 769 | — |
| 2708 | `petit_notice_ageha` | 3 | 0 | 769 | — |
| 2709 | `petit_notice_samechan` | 3 | 0 | 769 | — |
| 2710 | `petit_notice_hiyori` | 3 | 1 | 770 | 760 |
| 2711 | `petit_notice_mashiro` | 3 | 0 | 770 | — |
| 2712 | `petit_notice_minto` | 3 | 0 | 770 | — |
| 2713 | `petit_notice_noor` | 3 | 0 | 770 | — |
| 2714 | `petit_date_call` | 3 | 0 | 770 | — |
| 2715 | `petit_date_call_tsumugi` | 3 | 0 | 770 | — |
| 2716 | `petit_date_call_minto` | 3 | 0 | 770 | — |
| 2717 | `petit_date_call_rio` | 3 | 0 | 770 | — |
| 2718 | `petit_date_call_ageha` | 3 | 0 | 770 | — |
| 2719 | `petit_date_call_samechan` | 3 | 0 | 770 | — |
| 2720 | `petit_date_call_hiyori` | 3 | 0 | 770 | — |
| 2721 | `petit_date_call_mashiro` | 3 | 0 | 770 | — |
| 2722 | `petit_date_call_close` | 3 | 0 | 770 | — |
| 2723 | `petit_lime_misfire_open` | 3 | 0 | 770 | — |
| 2724 | `petit_lime_misfire_close` | 3 | 0 | 770 | — |
| 2725 | `petit_cross_open` | 3 | 0 | 770 | — |
| 2726 | `petit_cross_host_minto` | 3 | 0 | 770 | — |
| 2727 | `petit_cross_host_rio` | 3 | 0 | 770 | — |
| 2728 | `petit_cross_host_ageha` | 3 | 0 | 770 | — |
| 2729 | `petit_cross_host_samechan` | 3 | 0 | 770 | — |
| 2730 | `petit_cross_guest_tsumugi` | 3 | 0 | 770 | — |
| 2731 | `petit_cross_guest_minto` | 3 | 0 | 770 | — |
| 2732 | `petit_cross_guest_rio` | 3 | 0 | 770 | — |
| 2733 | `petit_cross_guest_ageha` | 3 | 0 | 770 | — |
| 2734 | `petit_cross_guest_samechan` | 3 | 0 | 770 | — |
| 2735 | `petit_cross_guest_hiyori` | 3 | 0 | 770 | — |
| 2736 | `petit_cross_close` | 3 | 2 | 772 | 761、762 |
| 2737 | `petit_sumi_reservation` | 3 | 0 | 772 | — |
| 2738 | `petit_cinema_row` | 3 | 1 | 773 | 763 |
| 2739 | `petit_naru_warning` | 3 | 0 | 773 | — |

### `data/dialogue/relationship_conflicts.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2740 | `ch3_shuraba_open` | 3 | 0 | 773 | — |
| 2741 | `ch3_shuraba_tsumugi` | 3 | 0 | 773 | — |
| 2742 | `ch3_shuraba_minto` | 3 | 0 | 773 | — |
| 2743 | `ch3_shuraba_rio` | 3 | 0 | 773 | — |
| 2744 | `ch3_shuraba_mashiro` | 3 | 0 | 773 | — |
| 2745 | `ch3_shuraba_samechan` | 3 | 0 | 773 | — |
| 2746 | `ch3_shuraba_hiyori` | 3 | 0 | 773 | — |
| 2747 | `ch3_shuraba_steve` | 3 | 0 | 773 | — |
| 2748 | `tournament_evening_overlap` | 3 | 0 | 773 | — |
| 2749 | `shuraba_noor_call` | 3 | 0 | 773 | — |
| 2750 | `shuraba_open` | 3 | 1 | 774 | 764 |
| 2751 | `shuraba_accountability` | 3 | 0 | 774 | — |
| 2752 | `shuraba_minto` | 3 | 0 | 774 | — |
| 2753 | `shuraba_tsumugi` | 3 | 0 | 774 | — |
| 2754 | `shuraba_rio` | 3 | 1 | 775 | 765 |
| 2755 | `shuraba_ageha` | 3 | 0 | 775 | — |
| 2756 | `shuraba_mashiro` | 3 | 0 | 775 | — |
| 2757 | `shuraba_samechan` | 3 | 1 | 776 | 766 |
| 2758 | `shuraba_hiyori` | 3 | 0 | 776 | — |
| 2759 | `shuraba_noor` | 3 | 1 | 777 | 767 |
| 2760 | `shuraba_talk_minto` | 3 | 0 | 777 | — |
| 2761 | `shuraba_talk_tsumugi` | 3 | 0 | 777 | — |
| 2762 | `shuraba_talk_rio` | 3 | 1 | 778 | 768 |
| 2763 | `shuraba_talk_ageha` | 3 | 0 | 778 | — |
| 2764 | `shuraba_talk_mashiro` | 3 | 0 | 778 | — |
| 2765 | `shuraba_talk_samechan` | 3 | 0 | 778 | — |
| 2766 | `shuraba_talk_hiyori` | 3 | 1 | 779 | 769 |
| 2767 | `shuraba_talk_noor` | 3 | 0 | 779 | — |
| 2768 | `shuraba_sumi_cover` | 3 | 1 | 780 | 770 |

### `data/dialogue/roaming_guests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2769 | `roam_uezono_first` | 3 | 0 | 780 | — |
| 2770 | `roam_uezono_a` | 3 | 0 | 780 | — |
| 2771 | `roam_uezono_b` | 3 | 1 | 781 | 771 |
| 2772 | `roam_uezono_c` | 3 | 0 | 781 | — |
| 2773 | `roam_dr_charcoal_first` | 3 | 0 | 781 | — |
| 2774 | `roam_dr_charcoal_a` | 3 | 0 | 781 | — |
| 2775 | `roam_dr_charcoal_b` | 3 | 2 | 783 | 772、773 |
| 2776 | `roam_dr_charcoal_c` | 3 | 0 | 783 | — |
| 2777 | `roam_sensu_first` | 3 | 0 | 783 | — |
| 2778 | `roam_sensu_a` | 3 | 0 | 783 | — |
| 2779 | `roam_sensu_b` | 3 | 0 | 783 | — |
| 2780 | `roam_sensu_c` | 3 | 0 | 783 | — |
| 2781 | `roam_adam_first` | 3 | 0 | 783 | — |
| 2782 | `roam_adam_a` | 3 | 0 | 783 | — |
| 2783 | `roam_adam_b` | 3 | 0 | 783 | — |
| 2784 | `roam_adam_c` | 3 | 0 | 783 | — |
| 2785 | `roam_rio_first` | 3 | 0 | 783 | — |
| 2786 | `roam_rio_a` | 3 | 0 | 783 | — |
| 2787 | `roam_rio_b` | 3 | 0 | 783 | — |
| 2788 | `roam_rio_c` | 3 | 0 | 783 | — |
| 2789 | `roam_tsumugi_first` | 3 | 0 | 783 | — |
| 2790 | `roam_tsumugi_a` | 3 | 0 | 783 | — |
| 2791 | `roam_tsumugi_b` | 3 | 0 | 783 | — |
| 2792 | `roam_tsumugi_c` | 3 | 0 | 783 | — |
| 2793 | `roam_naru_first` | 3 | 0 | 783 | — |
| 2794 | `roam_naru_a` | 3 | 0 | 783 | — |
| 2795 | `roam_naru_b` | 3 | 0 | 783 | — |
| 2796 | `roam_naru_c` | 3 | 0 | 783 | — |
| 2797 | `roam_minto_first` | 3 | 0 | 783 | — |
| 2798 | `roam_minto_a` | 3 | 0 | 783 | — |
| 2799 | `roam_minto_b` | 3 | 0 | 783 | — |
| 2800 | `roam_minto_c` | 3 | 0 | 783 | — |
| 2801 | `roam_samechan_first` | 3 | 0 | 783 | — |
| 2802 | `roam_samechan_a` | 3 | 0 | 783 | — |
| 2803 | `roam_samechan_b` | 3 | 0 | 783 | — |
| 2804 | `roam_samechan_c` | 3 | 0 | 783 | — |
| 2805 | `roam_ageha_first` | 3 | 0 | 783 | — |
| 2806 | `roam_ageha_a` | 3 | 1 | 784 | 774 |
| 2807 | `roam_ageha_b` | 3 | 0 | 784 | — |
| 2808 | `roam_ageha_c` | 3 | 0 | 784 | — |
| 2809 | `roam_kumicho_first` | 3 | 0 | 784 | — |
| 2810 | `roam_kumicho_a` | 3 | 1 | 785 | 775 |
| 2811 | `roam_kumicho_b` | 3 | 0 | 785 | — |
| 2812 | `roam_kumicho_c` | 3 | 0 | 785 | — |
| 2813 | `roam_kuraudo_first` | 3 | 0 | 785 | — |
| 2814 | `roam_kuraudo_a` | 3 | 0 | 785 | — |
| 2815 | `roam_kuraudo_b` | 3 | 0 | 785 | — |
| 2816 | `roam_kuraudo_c` | 3 | 0 | 785 | — |
| 2817 | `roam_volk_first` | 3 | 1 | 786 | 776 |
| 2818 | `roam_volk_a` | 3 | 1 | 787 | 777 |
| 2819 | `roam_volk_b` | 3 | 0 | 787 | — |
| 2820 | `roam_volk_c` | 3 | 0 | 787 | — |
| 2821 | `roam_ayatori_first` | 3 | 0 | 787 | — |
| 2822 | `roam_ayatori_a` | 3 | 0 | 787 | — |
| 2823 | `roam_ayatori_b` | 3 | 0 | 787 | — |
| 2824 | `roam_ayatori_c` | 3 | 1 | 788 | 778 |
| 2825 | `roam_steve_first` | 3 | 0 | 788 | — |
| 2826 | `roam_steve_a` | 3 | 1 | 789 | 779 |
| 2827 | `roam_steve_b` | 3 | 0 | 789 | — |
| 2828 | `roam_steve_c` | 3 | 1 | 790 | 780 |
| 2829 | `roam_mashiro_first` | 3 | 0 | 790 | — |
| 2830 | `roam_mashiro_a` | 3 | 0 | 790 | — |
| 2831 | `roam_mashiro_b` | 3 | 1 | 791 | 781 |
| 2832 | `roam_mashiro_c` | 3 | 0 | 791 | — |
| 2833 | `roam_emil_first` | 3 | 0 | 791 | — |
| 2834 | `roam_emil_a` | 3 | 0 | 791 | — |
| 2835 | `roam_emil_b` | 3 | 3 | 794 | 782、783、784 |
| 2836 | `roam_emil_c` | 3 | 0 | 794 | — |
| 2837 | `roam_tetsuko_first` | 3 | 0 | 794 | — |
| 2838 | `roam_tetsuko_a` | 3 | 0 | 794 | — |
| 2839 | `roam_tetsuko_b` | 3 | 0 | 794 | — |
| 2840 | `roam_tetsuko_c` | 3 | 0 | 794 | — |
| 2841 | `roam_hiyori_first` | 3 | 0 | 794 | — |
| 2842 | `roam_hiyori_a` | 3 | 0 | 794 | — |
| 2843 | `roam_hiyori_b` | 3 | 0 | 794 | — |
| 2844 | `roam_hiyori_c` | 3 | 0 | 794 | — |
| 2845 | `roam_hiyori_d` | 3 | 0 | 794 | — |
| 2846 | `roam_hiyori_e` | 3 | 0 | 794 | — |
| 2847 | `roam_hiyori_f` | 3 | 0 | 794 | — |
| 2848 | `roam_hiyori_g` | 3 | 1 | 795 | 785 |
| 2849 | `roam_hiyori_h` | 3 | 1 | 796 | 786 |
| 2850 | `roam_dubai_naru_first` | 3 | 0 | 796 | — |
| 2851 | `roam_dubai_naru_a` | 3 | 0 | 796 | — |
| 2852 | `roam_dubai_naru_b` | 3 | 0 | 796 | — |
| 2853 | `roam_dubai_naru_c` | 3 | 2 | 798 | 787、788 |
| 2854 | `roam_master_hookah_first` | 3 | 0 | 798 | — |
| 2855 | `roam_master_hookah_a` | 3 | 1 | 799 | 789 |
| 2856 | `roam_master_hookah_b` | 3 | 1 | 800 | 790 |
| 2857 | `roam_master_hookah_c` | 3 | 0 | 800 | — |
| 2858 | `roam_da_silva_first` | 3 | 0 | 800 | — |
| 2859 | `roam_da_silva_a` | 3 | 1 | 801 | 791 |
| 2860 | `roam_da_silva_b` | 3 | 0 | 801 | — |
| 2861 | `roam_da_silva_c` | 3 | 0 | 801 | — |
| 2862 | `roam_sheikh_first` | 3 | 0 | 801 | — |
| 2863 | `roam_sheikh_a` | 3 | 0 | 801 | — |
| 2864 | `roam_sheikh_b` | 3 | 0 | 801 | — |
| 2865 | `roam_sheikh_c` | 3 | 0 | 801 | — |

### `data/dialogue/samechan.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2866 | `samechan.info` | 3 | 0 | 801 | — |
| 2867 | `samechan_first_encounter` | 3 | 1 | 802 | 792 |
| 2868 | `samechan_shop_first` | 3 | 2 | 804 | 793、794 |
| 2869 | `samechan_shop_repeat_0` | 3 | 0 | 804 | — |
| 2870 | `samechan_shop_repeat_1` | 3 | 0 | 804 | — |
| 2871 | `samechan_shop_quiet_seat` | 3 | 0 | 804 | — |
| 2872 | `samechan_shop_closing_check` | 3 | 0 | 804 | — |
| 2873 | `samechan_shop_bond_question` | 3 | 1 | 805 | 795 |
| 2874 | `samechan_shop_heart4` | 3 | 2 | 807 | 796、797 |
| 2875 | `samechan_shop_heart5` | 3 | 0 | 807 | — |
| 2876 | `samechan_shop_unwell` | 3 | 2 | 809 | 798、799 |
| 2877 | `samechan_shop_cinema_impression` | 3 | 1 | 810 | 800 |
| 2878 | `samechan_shop_minto_gift` | 3 | 0 | 810 | — |
| 2879 | `samechan_shop_sofa_test` | 3 | 0 | 810 | — |
| 2880 | `samechan_shop_own_seat` | 3 | 1 | 811 | 801 |
| 2881 | `samechan_shop_look_away` | 3 | 1 | 812 | 802 |
| 2882 | `samechan_bond_finale` | 3 | 1 | 813 | 803 |
| 2883 | `samechan_future_private_swimming` | 3 | 0 | 813 | — |
| 2884 | `samechan_future_private_name` | 3 | 0 | 813 | — |
| 2885 | `outing_samechan_1` | 3 | 1 | 814 | 804 |

### `data/dialogue/shop_guest_pairs.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2886 | `shop_guest_rio_minto` | 3 | 0 | 814 | — |
| 2887 | `shop_guest_adam_naru` | 3 | 0 | 814 | — |
| 2888 | `shop_guest_samechan_kuraudo` | 3 | 0 | 814 | — |
| 2889 | `shop_guest_kuraudo_ageha` | 3 | 0 | 814 | — |
| 2890 | `shop_guest_volk_steve` | 3 | 0 | 814 | — |
| 2891 | `shop_guest_steve_ayatori` | 3 | 0 | 814 | — |

### `data/dialogue/visit_chains.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2892 | `ch2_chain_bandai_1` | 3 | 7 | 821 | 1033、1034、1035、1036、1037、1038、1039 |
| 2893 | `ch2_chain_bandai_2` | 3 | 3 | 824 | 1040、1041、1042 |
| 2894 | `ch2_chain_bandai_3` | 3 | 5 | 829 | 1043、1044、1045、1046、1047 |
| 2895 | `ch2_chain_newcomer_1` | 3 | 3 | 832 | 1048、1049、1050 |
| 2896 | `ch2_chain_newcomer_2` | 3 | 3 | 835 | 1051、1052、1053 |
| 2897 | `ch2_chain_newcomer_3` | 3 | 1 | 836 | 1054 |
| 2898 | `ch2_chain_question_1` | 3 | 1 | 837 | 1055 |
| 2899 | `ch2_chain_question_2` | 3 | 1 | 838 | 1056 |
| 2900 | `ch3_chain_tofu_1` | 3 | 0 | 838 | — |
| 2901 | `ch3_chain_tofu_2` | 3 | 1 | 839 | 1057 |
| 2902 | `ch3_chain_tofu_3` | 3 | 0 | 839 | — |
| 2903 | `ch4_chain_bowl_1` | 3 | 0 | 839 | — |
| 2904 | `ch4_chain_bowl_2` | 3 | 1 | 840 | 1058 |
| 2905 | `ch4_chain_bowl_3` | 3 | 3 | 843 | 1059、1060、1061 |
| 2906 | `ch4_chain_spice_1` | 3 | 1 | 844 | 1062 |
| 2907 | `ch4_chain_spice_2` | 3 | 0 | 844 | — |
| 2908 | `ch4_chain_spice_3` | 3 | 2 | 846 | 1063、1064 |
| 2909 | `ch5_chain_guest_1` | 3 | 1 | 847 | 1065 |
| 2910 | `ch5_chain_guest_2` | 3 | 0 | 847 | — |
| 2911 | `ch5_chain_guest_3` | 3 | 1 | 848 | 1066 |
| 2912 | `ch5_chain_gift_1` | 3 | 0 | 848 | — |
| 2913 | `ch5_chain_gift_2` | 3 | 1 | 849 | 1067 |
| 2914 | `ch5_chain_flag_1` | 3 | 1 | 850 | 1068 |
| 2915 | `ch5_chain_flag_2` | 3 | 0 | 850 | — |
| 2916 | `ch5_chain_flag_3` | 3 | 1 | 851 | 1069 |
| 2917 | `ch5_chain_pair_1` | 3 | 2 | 853 | 1070、1071 |
| 2918 | `ch5_chain_pair_2` | 3 | 5 | 858 | 1072、1073、1074、1075、1076 |
| 2919 | `ch4_chain_master_1` | 3 | 2 | 860 | 1077、1078 |
| 2920 | `ch4_chain_master_2` | 3 | 1 | 861 | 1079 |
| 2921 | `ch4_chain_tea_1` | 3 | 0 | 861 | — |
| 2922 | `ch4_chain_tea_2` | 3 | 2 | 863 | 1080、1081 |
| 2923 | `ch5_chain_naru_towel_1` | 3 | 1 | 864 | 1082 |
| 2924 | `ch5_chain_naru_towel_2` | 3 | 0 | 864 | — |
| 2925 | `ch5_chain_minto_paper_1` | 3 | 1 | 865 | 1083 |
| 2926 | `ch5_chain_minto_paper_2` | 3 | 0 | 865 | — |
| 2927 | `ch5_chain_rio_tag_1` | 3 | 1 | 866 | 1084 |
| 2928 | `ch5_chain_rio_tag_2` | 3 | 0 | 866 | — |
| 2929 | `ch5_chain_samechan_tail_1` | 3 | 0 | 866 | — |
| 2930 | `ch5_chain_samechan_tail_2` | 3 | 0 | 866 | — |
| 2931 | `ch5_chain_ageha_straw_1` | 3 | 1 | 867 | 1085 |
| 2932 | `ch5_chain_ageha_straw_2` | 3 | 1 | 868 | 1086 |
| 2933 | `ch5_chain_saku_window_1` | 3 | 0 | 868 | — |
| 2934 | `ch5_chain_saku_window_2` | 3 | 0 | 868 | — |
| 2935 | `ch5_chain_volk_menu_1` | 3 | 1 | 869 | 1087 |
| 2936 | `ch5_chain_volk_menu_2` | 3 | 0 | 869 | — |
| 2937 | `ch5_chain_adam_lid_1` | 3 | 0 | 869 | — |
| 2938 | `ch5_chain_adam_lid_2` | 3 | 0 | 869 | — |
| 2939 | `ch5_chain_kumicho_stone_1` | 3 | 0 | 869 | — |
| 2940 | `ch5_chain_kumicho_stone_2` | 3 | 2 | 871 | 1088、1089 |
| 2941 | `ch5_chain_rei_silence_1` | 3 | 0 | 871 | — |
| 2942 | `ch5_chain_rei_silence_2` | 3 | 0 | 871 | — |
| 2943 | `ch5_chain_sumi_seat_1` | 3 | 0 | 871 | — |
| 2944 | `ch5_chain_sumi_seat_2` | 3 | 1 | 872 | 1090 |
| 2945 | `ch5_chain_tsumugi_plate_1` | 3 | 1 | 873 | 1091 |
| 2946 | `ch5_chain_tsumugi_plate_2` | 3 | 0 | 873 | — |
| 2947 | `ch5_chain_hiyori_bag_1` | 3 | 1 | 874 | 1092 |
| 2948 | `ch5_chain_hiyori_bag_2` | 3 | 0 | 874 | — |
| 2949 | `ch5_chain_mashiro_handle_1` | 3 | 1 | 875 | 1093 |
| 2950 | `ch5_chain_mashiro_handle_2` | 3 | 1 | 876 | 1094 |
| 2951 | `ch5_chain_noor_photo_1` | 3 | 1 | 877 | 1095 |
| 2952 | `ch5_chain_noor_photo_2` | 3 | 0 | 877 | — |
| 2953 | `ch5_chain_wang_pupil_1` | 3 | 2 | 879 | 1096、1097 |
| 2954 | `ch5_chain_wang_pupil_2` | 3 | 1 | 880 | 1098 |
| 2955 | `ch5_chain_wang_dish_1` | 3 | 2 | 882 | 1099、1100 |
| 2956 | `ch5_chain_wang_dish_2` | 3 | 0 | 882 | — |

## [ボドゲカフェの台本・絵本](coverage/04.md)

### `data/dialogue/trpg_apple_thief.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2957 | `apple-thief.book` | 3 | 4 | 886 | 805、806、807、808 |
| 2958 | `trpg_apple_thief_intro` | 3 | 2 | 888 | 809、810 |
| 2959 | `trpg_apple_thief_listen` | 3 | 0 | 888 | — |
| 2960 | `trpg_apple_thief_listen_success` | 3 | 0 | 888 | — |
| 2961 | `trpg_apple_thief_listen_mixed` | 3 | 0 | 888 | — |
| 2962 | `trpg_apple_thief_listen_trouble` | 3 | 0 | 888 | — |
| 2963 | `trpg_apple_thief_prepare_success` | 3 | 0 | 888 | — |
| 2964 | `trpg_apple_thief_prepare_mixed` | 3 | 0 | 888 | — |
| 2965 | `trpg_apple_thief_prepare_trouble` | 3 | 0 | 888 | — |
| 2966 | `trpg_apple_thief_serve_success` | 3 | 0 | 888 | — |
| 2967 | `trpg_apple_thief_serve_mixed` | 3 | 0 | 888 | — |
| 2968 | `trpg_apple_thief_serve_trouble` | 3 | 0 | 888 | — |
| 2969 | `trpg_apple_thief_sleeve_intro` | 3 | 0 | 888 | — |
| 2970 | `trpg_apple_thief_sleeve_plates` | 3 | 0 | 888 | — |
| 2971 | `trpg_apple_thief_sleeve_wink` | 3 | 0 | 888 | — |
| 2972 | `trpg_apple_thief_cape_intro` | 3 | 0 | 888 | — |
| 2973 | `trpg_apple_thief_cape_tart` | 3 | 0 | 888 | — |
| 2974 | `trpg_apple_thief_cape_hand` | 3 | 0 | 888 | — |
| 2975 | `trpg_apple_thief_consult_hiyori` | 3 | 0 | 888 | — |
| 2976 | `trpg_apple_thief_consult_hiyori_review` | 3 | 0 | 888 | — |
| 2977 | `trpg_apple_thief_consult_tsumugi` | 3 | 0 | 888 | — |
| 2978 | `trpg_apple_thief_consult_tsumugi_review` | 3 | 0 | 888 | — |
| 2979 | `trpg_apple_thief_preparation` | 3 | 0 | 888 | — |
| 2980 | `trpg_apple_thief_serving` | 3 | 0 | 888 | — |
| 2981 | `trpg_apple_thief_epilogue` | 3 | 1 | 889 | 811 |
| 2982 | `trpg_apple_thief_clue_recipe_notebook` | 3 | 0 | 889 | — |
| 2983 | `trpg_apple_thief_clue_recipe_tree` | 3 | 0 | 889 | — |
| 2984 | `trpg_apple_thief_clue_recipe_portrait` | 3 | 1 | 890 | 812 |
| 2985 | `trpg_apple_thief_clue_recipe_shelf` | 3 | 0 | 890 | — |
| 2986 | `trpg_apple_thief_clue_recipe_notice` | 3 | 1 | 891 | 813 |
| 2987 | `trpg_apple_thief_clue_recipe_chair` | 3 | 0 | 891 | — |
| 2988 | `trpg_apple_thief_clue_smoke_notebook` | 3 | 0 | 891 | — |
| 2989 | `trpg_apple_thief_clue_smoke_tree` | 3 | 0 | 891 | — |
| 2990 | `trpg_apple_thief_clue_smoke_portrait` | 3 | 0 | 891 | — |
| 2991 | `trpg_apple_thief_clue_smoke_shelf` | 3 | 0 | 891 | — |
| 2992 | `trpg_apple_thief_clue_smoke_notice` | 3 | 0 | 891 | — |
| 2993 | `trpg_apple_thief_clue_smoke_chair` | 3 | 0 | 891 | — |
| 2994 | `trpg_apple_thief_clue_letter_notebook` | 3 | 1 | 892 | 814 |
| 2995 | `trpg_apple_thief_clue_letter_tree` | 3 | 0 | 892 | — |
| 2996 | `trpg_apple_thief_clue_letter_portrait` | 3 | 0 | 892 | — |
| 2997 | `trpg_apple_thief_clue_letter_shelf` | 3 | 1 | 893 | 815 |
| 2998 | `trpg_apple_thief_clue_letter_notice` | 3 | 0 | 893 | — |
| 2999 | `trpg_apple_thief_clue_letter_chair` | 3 | 0 | 893 | — |
| 3000 | `trpg_apple_thief_choice_trap_bell` | 3 | 0 | 893 | — |
| 3001 | `trpg_apple_thief_choice_trap_fake` | 3 | 0 | 893 | — |
| 3002 | `trpg_apple_thief_choice_trap_trail` | 3 | 0 | 893 | — |
| 3003 | `trpg_apple_thief_choice_post_study` | 3 | 2 | 895 | 816、817 |
| 3004 | `trpg_apple_thief_choice_post_greenhouse` | 3 | 0 | 895 | — |
| 3005 | `trpg_apple_thief_choice_post_hall` | 3 | 0 | 895 | — |
| 3006 | `trpg_apple_thief_choice_confront_catch` | 3 | 0 | 895 | — |
| 3007 | `trpg_apple_thief_choice_confront_listen` | 3 | 0 | 895 | — |
| 3008 | `trpg_apple_thief_choice_confront_offer` | 3 | 0 | 895 | — |
| 3009 | `trpg_apple_thief_ending_notebook-home` | 3 | 1 | 896 | 818 |
| 3010 | `trpg_apple_thief_ending_one-more` | 3 | 0 | 896 | — |
| 3011 | `trpg_apple_thief_ending_apple-letter` | 3 | 0 | 896 | — |
| 3012 | `trpg_apple_thief_ending_encore` | 3 | 0 | 896 | — |
| 3013 | `trpg_apple_thief_debrief_smooth` | 3 | 0 | 896 | — |
| 3014 | `trpg_apple_thief_debrief_with_detour` | 3 | 0 | 896 | — |
| 3015 | `trpg_apple_thief_declare_listen_door` | 3 | 0 | 896 | — |
| 3016 | `trpg_apple_thief_declare_listen_guests` | 3 | 0 | 896 | — |
| 3017 | `trpg_apple_thief_declare_listen_sketch` | 3 | 0 | 896 | — |
| 3018 | `trpg_apple_thief_declare_twist_voice` | 3 | 0 | 896 | — |
| 3019 | `trpg_apple_thief_declare_twist_tray` | 3 | 0 | 896 | — |
| 3020 | `trpg_apple_thief_declare_twist_watch` | 3 | 0 | 896 | — |
| 3021 | `trpg_apple_thief_declare_prepare_carry` | 3 | 0 | 896 | — |
| 3022 | `trpg_apple_thief_declare_prepare_set` | 3 | 0 | 896 | — |
| 3023 | `trpg_apple_thief_declare_prepare_map` | 3 | 0 | 896 | — |
| 3024 | `trpg_apple_thief_declare_serve_front` | 3 | 0 | 896 | — |
| 3025 | `trpg_apple_thief_declare_serve_sketch` | 3 | 0 | 896 | — |
| 3026 | `trpg_apple_thief_declare_serve_words` | 3 | 0 | 896 | — |
| 3027 | `trpg_apple_thief_make_hiyori_hiyori_rosa` | 3 | 0 | 896 | — |
| 3028 | `trpg_apple_thief_aside_hiyori_hiyori_rosa` | 3 | 0 | 896 | — |
| 3029 | `trpg_apple_thief_after_hiyori_hiyori_rosa` | 3 | 0 | 896 | — |
| 3030 | `trpg_apple_thief_make_hiyori_hiyori_marta` | 3 | 0 | 896 | — |
| 3031 | `trpg_apple_thief_make_tsumugi_tsumugi_shion` | 3 | 0 | 896 | — |
| 3032 | `trpg_apple_thief_make_tsumugi_tsumugi_nocto` | 3 | 0 | 896 | — |
| 3033 | `trpg_apple_thief_session_zero_open` | 3 | 0 | 896 | — |
| 3034 | `trpg_apple_thief_session_zero_close` | 3 | 0 | 896 | — |
| 3035 | `trpg_apple_thief_ask_recipe_rumor` | 3 | 0 | 896 | — |
| 3036 | `trpg_apple_thief_ask_recipe_master` | 3 | 0 | 896 | — |
| 3037 | `trpg_apple_thief_ask_recipe_origin` | 3 | 0 | 896 | — |
| 3038 | `trpg_apple_thief_ask_recipe_guests` | 3 | 0 | 896 | — |
| 3039 | `trpg_apple_thief_ask_smoke_rumor` | 3 | 0 | 896 | — |
| 3040 | `trpg_apple_thief_ask_smoke_master` | 3 | 0 | 896 | — |
| 3041 | `trpg_apple_thief_ask_smoke_origin` | 3 | 0 | 896 | — |
| 3042 | `trpg_apple_thief_ask_smoke_guests` | 3 | 0 | 896 | — |
| 3043 | `trpg_apple_thief_ask_letter_rumor` | 3 | 0 | 896 | — |
| 3044 | `trpg_apple_thief_ask_letter_master` | 3 | 0 | 896 | — |
| 3045 | `trpg_apple_thief_ask_letter_origin` | 3 | 0 | 896 | — |
| 3046 | `trpg_apple_thief_ask_letter_guests` | 3 | 0 | 896 | — |
| 3047 | `trpg_apple_thief_discuss_recipe` | 3 | 0 | 896 | — |
| 3048 | `trpg_apple_thief_discuss_smoke` | 3 | 0 | 896 | — |
| 3049 | `trpg_apple_thief_discuss_letter` | 3 | 0 | 896 | — |
| 3050 | `trpg_apple_thief_twist_intro` | 3 | 0 | 896 | — |
| 3051 | `trpg_apple_thief_choice_tactic_calm` | 3 | 0 | 896 | — |
| 3052 | `trpg_apple_thief_choice_tactic_use` | 3 | 0 | 896 | — |
| 3053 | `trpg_apple_thief_choice_tactic_inspect` | 3 | 0 | 896 | — |
| 3054 | `trpg_apple_thief_twist_success` | 3 | 0 | 896 | — |
| 3055 | `trpg_apple_thief_twist_mixed` | 3 | 1 | 897 | 819 |
| 3056 | `trpg_apple_thief_twist_trouble` | 3 | 0 | 897 | — |
| 3057 | `trpg_apple_thief_make_hiyori_hiyori_rosa_regulara` | 3 | 0 | 897 | — |
| 3058 | `trpg_apple_thief_make_hiyori_hiyori_marta_regulara` | 3 | 0 | 897 | — |
| 3059 | `trpg_apple_thief_make_tsumugi_tsumugi_shion_regularb` | 3 | 0 | 897 | — |
| 3060 | `trpg_apple_thief_make_tsumugi_tsumugi_nocto_regularb` | 3 | 1 | 898 | 820 |

### `data/dialogue/trpg_club.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3061 | `trpg_club` | 3 | 0 | 898 | — |

### `data/dialogue/trpg_doll_requiem.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3062 | `doll-requiem.book` | 3 | 3 | 901 | 821、822、823 |
| 3063 | `trpg_doll_requiem_session_zero_open` | 3 | 0 | 901 | — |
| 3064 | `trpg_doll_requiem_session_zero_close` | 3 | 0 | 901 | — |
| 3065 | `trpg_doll_requiem_make_ageha_ageha_kirara` | 3 | 0 | 901 | — |
| 3066 | `trpg_doll_requiem_make_ageha_ageha_marie` | 3 | 0 | 901 | — |
| 3067 | `trpg_doll_requiem_make_hiyori_hiyori_cecilia` | 3 | 0 | 901 | — |
| 3068 | `trpg_doll_requiem_make_hiyori_hiyori_chloe` | 3 | 0 | 901 | — |
| 3069 | `trpg_doll_requiem_aside_hiyori_hiyori_chloe` | 3 | 0 | 901 | — |
| 3070 | `trpg_doll_requiem_after_hiyori_hiyori_chloe` | 3 | 0 | 901 | — |
| 3071 | `trpg_doll_requiem_intro` | 3 | 0 | 901 | — |
| 3072 | `trpg_doll_requiem_listen` | 3 | 0 | 901 | — |
| 3073 | `trpg_doll_requiem_listen_success` | 3 | 1 | 902 | 824 |
| 3074 | `trpg_doll_requiem_listen_mixed` | 3 | 0 | 902 | — |
| 3075 | `trpg_doll_requiem_listen_trouble` | 3 | 0 | 902 | — |
| 3076 | `trpg_doll_requiem_declare_listen_hearth` | 3 | 0 | 902 | — |
| 3077 | `trpg_doll_requiem_declare_listen_ribbon` | 3 | 0 | 902 | — |
| 3078 | `trpg_doll_requiem_declare_listen_dolls` | 3 | 0 | 902 | — |
| 3079 | `trpg_doll_requiem_declare_twist_lantern` | 3 | 0 | 902 | — |
| 3080 | `trpg_doll_requiem_declare_twist_hands` | 3 | 0 | 902 | — |
| 3081 | `trpg_doll_requiem_declare_twist_ear` | 3 | 0 | 902 | — |
| 3082 | `trpg_doll_requiem_declare_prepare_room` | 3 | 0 | 902 | — |
| 3083 | `trpg_doll_requiem_declare_prepare_dress` | 3 | 0 | 902 | — |
| 3084 | `trpg_doll_requiem_declare_prepare_tea` | 3 | 0 | 902 | — |
| 3085 | `trpg_doll_requiem_declare_serve_step` | 3 | 0 | 902 | — |
| 3086 | `trpg_doll_requiem_declare_serve_voice` | 3 | 0 | 902 | — |
| 3087 | `trpg_doll_requiem_declare_serve_sign` | 3 | 0 | 902 | — |
| 3088 | `trpg_doll_requiem_consult_ageha` | 3 | 0 | 902 | — |
| 3089 | `trpg_doll_requiem_consult_hiyori` | 3 | 0 | 902 | — |
| 3090 | `trpg_doll_requiem_twist_intro` | 3 | 0 | 902 | — |
| 3091 | `trpg_doll_requiem_twist_success` | 3 | 0 | 902 | — |
| 3092 | `trpg_doll_requiem_twist_mixed` | 3 | 0 | 902 | — |
| 3093 | `trpg_doll_requiem_twist_trouble` | 3 | 0 | 902 | — |
| 3094 | `trpg_doll_requiem_preparation` | 3 | 0 | 902 | — |
| 3095 | `trpg_doll_requiem_prepare_success` | 3 | 0 | 902 | — |
| 3096 | `trpg_doll_requiem_prepare_mixed` | 3 | 0 | 902 | — |
| 3097 | `trpg_doll_requiem_prepare_trouble` | 3 | 1 | 903 | 825 |
| 3098 | `trpg_doll_requiem_serving` | 3 | 0 | 903 | — |
| 3099 | `trpg_doll_requiem_serve_success` | 3 | 0 | 903 | — |
| 3100 | `trpg_doll_requiem_serve_mixed` | 3 | 0 | 903 | — |
| 3101 | `trpg_doll_requiem_serve_trouble` | 3 | 0 | 903 | — |
| 3102 | `trpg_doll_requiem_ending_last-act` | 3 | 1 | 904 | 826 |
| 3103 | `trpg_doll_requiem_ending_new-mistress` | 3 | 1 | 905 | 827 |
| 3104 | `trpg_doll_requiem_ending_snow-window` | 3 | 0 | 905 | — |
| 3105 | `trpg_doll_requiem_ending_tea` | 3 | 0 | 905 | — |
| 3106 | `trpg_doll_requiem_debrief_smooth` | 3 | 0 | 905 | — |
| 3107 | `trpg_doll_requiem_debrief_with_detour` | 3 | 0 | 905 | — |
| 3108 | `trpg_doll_requiem_epilogue` | 3 | 1 | 906 | 828 |
| 3109 | `trpg_doll_requiem_ask_play_aunt` | 3 | 0 | 906 | — |
| 3110 | `trpg_doll_requiem_ask_play_dolls` | 3 | 0 | 906 | — |
| 3111 | `trpg_doll_requiem_ask_play_nightly` | 3 | 0 | 906 | — |
| 3112 | `trpg_doll_requiem_ask_play_lila` | 3 | 0 | 906 | — |
| 3113 | `trpg_doll_requiem_ask_owner_aunt` | 3 | 0 | 906 | — |
| 3114 | `trpg_doll_requiem_ask_owner_dolls` | 3 | 0 | 906 | — |
| 3115 | `trpg_doll_requiem_ask_owner_nightly` | 3 | 0 | 906 | — |
| 3116 | `trpg_doll_requiem_ask_owner_lila` | 3 | 0 | 906 | — |
| 3117 | `trpg_doll_requiem_ask_window_aunt` | 3 | 0 | 906 | — |
| 3118 | `trpg_doll_requiem_ask_window_dolls` | 3 | 0 | 906 | — |
| 3119 | `trpg_doll_requiem_ask_window_nightly` | 3 | 0 | 906 | — |
| 3120 | `trpg_doll_requiem_ask_window_lila` | 3 | 0 | 906 | — |
| 3121 | `trpg_doll_requiem_clue_play_shelf` | 3 | 0 | 906 | — |
| 3122 | `trpg_doll_requiem_clue_play_stage` | 3 | 0 | 906 | — |
| 3123 | `trpg_doll_requiem_clue_play_diary` | 3 | 0 | 906 | — |
| 3124 | `trpg_doll_requiem_clue_play_pane` | 3 | 0 | 906 | — |
| 3125 | `trpg_doll_requiem_clue_play_clock` | 3 | 0 | 906 | — |
| 3126 | `trpg_doll_requiem_clue_play_musicbox` | 3 | 0 | 906 | — |
| 3127 | `trpg_doll_requiem_clue_owner_shelf` | 3 | 0 | 906 | — |
| 3128 | `trpg_doll_requiem_clue_owner_stage` | 3 | 0 | 906 | — |
| 3129 | `trpg_doll_requiem_clue_owner_diary` | 3 | 0 | 906 | — |
| 3130 | `trpg_doll_requiem_clue_owner_pane` | 3 | 0 | 906 | — |
| 3131 | `trpg_doll_requiem_clue_owner_clock` | 3 | 0 | 906 | — |
| 3132 | `trpg_doll_requiem_clue_owner_musicbox` | 3 | 0 | 906 | — |
| 3133 | `trpg_doll_requiem_clue_window_shelf` | 3 | 0 | 906 | — |
| 3134 | `trpg_doll_requiem_clue_window_stage` | 3 | 0 | 906 | — |
| 3135 | `trpg_doll_requiem_clue_window_diary` | 3 | 0 | 906 | — |
| 3136 | `trpg_doll_requiem_clue_window_pane` | 3 | 0 | 906 | — |
| 3137 | `trpg_doll_requiem_clue_window_clock` | 3 | 0 | 906 | — |
| 3138 | `trpg_doll_requiem_clue_window_musicbox` | 3 | 0 | 906 | — |
| 3139 | `trpg_doll_requiem_discuss_play` | 3 | 1 | 907 | 829 |
| 3140 | `trpg_doll_requiem_discuss_owner` | 3 | 0 | 907 | — |
| 3141 | `trpg_doll_requiem_discuss_window` | 3 | 0 | 907 | — |
| 3142 | `trpg_doll_requiem_choice_mend_thread` | 3 | 0 | 907 | — |
| 3143 | `trpg_doll_requiem_choice_mend_ribbon` | 3 | 0 | 907 | — |
| 3144 | `trpg_doll_requiem_choice_mend_cloth` | 3 | 0 | 907 | — |
| 3145 | `trpg_doll_requiem_choice_tea_lavender` | 3 | 0 | 907 | — |
| 3146 | `trpg_doll_requiem_choice_tea_white` | 3 | 0 | 907 | — |
| 3147 | `trpg_doll_requiem_choice_tea_milk` | 3 | 0 | 907 | — |
| 3148 | `trpg_doll_requiem_choice_call_script` | 3 | 0 | 907 | — |
| 3149 | `trpg_doll_requiem_choice_call_introduce` | 3 | 0 | 907 | — |
| 3150 | `trpg_doll_requiem_choice_call_curtain` | 3 | 0 | 907 | — |
| 3151 | `trpg_doll_requiem_choice_tactic_stop` | 3 | 0 | 907 | — |
| 3152 | `trpg_doll_requiem_choice_tactic_candle` | 3 | 0 | 907 | — |
| 3153 | `trpg_doll_requiem_choice_tactic_sing` | 3 | 0 | 907 | — |

### `data/dialogue/trpg_fading_familiar.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3154 | `fading-familiar.book` | 3 | 8 | 915 | 830、831、832、833、834、835、836、837 |
| 3155 | `trpg_fading_familiar_session_zero_open` | 3 | 0 | 915 | — |
| 3156 | `trpg_fading_familiar_session_zero_close` | 3 | 0 | 915 | — |
| 3157 | `trpg_fading_familiar_make_samechan_samechan_hirena` | 3 | 0 | 915 | — |
| 3158 | `trpg_fading_familiar_make_samechan_samechan_fukami` | 3 | 0 | 915 | — |
| 3159 | `trpg_fading_familiar_make_adam_adam_mars` | 3 | 0 | 915 | — |
| 3160 | `trpg_fading_familiar_make_adam_adam_nox` | 3 | 0 | 915 | — |
| 3161 | `trpg_fading_familiar_aside_adam_adam_nox` | 3 | 0 | 915 | — |
| 3162 | `trpg_fading_familiar_after_adam_adam_nox` | 3 | 0 | 915 | — |
| 3163 | `trpg_fading_familiar_intro` | 3 | 0 | 915 | — |
| 3164 | `trpg_fading_familiar_listen` | 3 | 0 | 915 | — |
| 3165 | `trpg_fading_familiar_listen_success` | 3 | 0 | 915 | — |
| 3166 | `trpg_fading_familiar_listen_mixed` | 3 | 0 | 915 | — |
| 3167 | `trpg_fading_familiar_listen_trouble` | 3 | 1 | 916 | 838 |
| 3168 | `trpg_fading_familiar_twist_success` | 3 | 0 | 916 | — |
| 3169 | `trpg_fading_familiar_twist_mixed` | 3 | 0 | 916 | — |
| 3170 | `trpg_fading_familiar_twist_trouble` | 3 | 0 | 916 | — |
| 3171 | `trpg_fading_familiar_prepare_success` | 3 | 0 | 916 | — |
| 3172 | `trpg_fading_familiar_prepare_mixed` | 3 | 0 | 916 | — |
| 3173 | `trpg_fading_familiar_prepare_trouble` | 3 | 0 | 916 | — |
| 3174 | `trpg_fading_familiar_serve_success` | 3 | 0 | 916 | — |
| 3175 | `trpg_fading_familiar_serve_mixed` | 3 | 0 | 916 | — |
| 3176 | `trpg_fading_familiar_serve_trouble` | 3 | 0 | 916 | — |
| 3177 | `trpg_fading_familiar_declare_listen_talk` | 3 | 0 | 916 | — |
| 3178 | `trpg_fading_familiar_declare_listen_shark` | 3 | 0 | 916 | — |
| 3179 | `trpg_fading_familiar_declare_listen_apple` | 3 | 0 | 916 | — |
| 3180 | `trpg_fading_familiar_declare_twist_call` | 3 | 0 | 916 | — |
| 3181 | `trpg_fading_familiar_declare_twist_shark` | 3 | 0 | 916 | — |
| 3182 | `trpg_fading_familiar_declare_twist_apple` | 3 | 0 | 916 | — |
| 3183 | `trpg_fading_familiar_declare_prepare_book` | 3 | 0 | 916 | — |
| 3184 | `trpg_fading_familiar_declare_prepare_shark` | 3 | 0 | 916 | — |
| 3185 | `trpg_fading_familiar_declare_prepare_borrow` | 3 | 1 | 917 | 839 |
| 3186 | `trpg_fading_familiar_declare_serve_word` | 3 | 0 | 917 | — |
| 3187 | `trpg_fading_familiar_declare_serve_fly` | 3 | 0 | 917 | — |
| 3188 | `trpg_fading_familiar_declare_serve_apple` | 3 | 0 | 917 | — |
| 3189 | `trpg_fading_familiar_consult_samechan` | 3 | 0 | 917 | — |
| 3190 | `trpg_fading_familiar_consult_adam` | 3 | 0 | 917 | — |
| 3191 | `trpg_fading_familiar_discuss_fear` | 3 | 0 | 917 | — |
| 3192 | `trpg_fading_familiar_discuss_wand` | 3 | 1 | 918 | 840 |
| 3193 | `trpg_fading_familiar_discuss_name` | 3 | 0 | 918 | — |
| 3194 | `trpg_fading_familiar_twist_intro` | 3 | 0 | 918 | — |
| 3195 | `trpg_fading_familiar_preparation` | 3 | 0 | 918 | — |
| 3196 | `trpg_fading_familiar_serving` | 3 | 1 | 919 | 841 |
| 3197 | `trpg_fading_familiar_choice_spell_light` | 3 | 0 | 919 | — |
| 3198 | `trpg_fading_familiar_choice_spell_quiet` | 3 | 0 | 919 | — |
| 3199 | `trpg_fading_familiar_choice_spell_summon` | 3 | 0 | 919 | — |
| 3200 | `trpg_fading_familiar_choice_item_candy` | 3 | 0 | 919 | — |
| 3201 | `trpg_fading_familiar_choice_item_compass` | 3 | 0 | 919 | — |
| 3202 | `trpg_fading_familiar_choice_item_letter` | 3 | 0 | 919 | — |
| 3203 | `trpg_fading_familiar_choice_call_name` | 3 | 0 | 919 | — |
| 3204 | `trpg_fading_familiar_choice_call_practice` | 3 | 0 | 919 | — |
| 3205 | `trpg_fading_familiar_choice_call_wand` | 3 | 0 | 919 | — |
| 3206 | `trpg_fading_familiar_choice_tactic_shelve` | 3 | 0 | 919 | — |
| 3207 | `trpg_fading_familiar_choice_tactic_dash` | 3 | 0 | 919 | — |
| 3208 | `trpg_fading_familiar_choice_tactic_ghost` | 3 | 0 | 919 | — |
| 3209 | `trpg_fading_familiar_ending_together` | 3 | 0 | 919 | — |
| 3210 | `trpg_fading_familiar_ending_wand` | 3 | 0 | 919 | — |
| 3211 | `trpg_fading_familiar_ending_name` | 3 | 0 | 919 | — |
| 3212 | `trpg_fading_familiar_ending_study` | 3 | 0 | 919 | — |
| 3213 | `trpg_fading_familiar_debrief_smooth` | 3 | 1 | 920 | 842 |
| 3214 | `trpg_fading_familiar_debrief_with_detour` | 3 | 1 | 921 | 843 |
| 3215 | `trpg_fading_familiar_epilogue` | 3 | 0 | 921 | — |
| 3216 | `trpg_fading_familiar_fear_bed` | 3 | 0 | 921 | — |
| 3217 | `trpg_fading_familiar_fear_library` | 3 | 0 | 921 | — |
| 3218 | `trpg_fading_familiar_fear_garden` | 3 | 0 | 921 | — |
| 3219 | `trpg_fading_familiar_fear_stairs` | 3 | 0 | 921 | — |
| 3220 | `trpg_fading_familiar_fear_board` | 3 | 0 | 921 | — |
| 3221 | `trpg_fading_familiar_fear_trail` | 3 | 0 | 921 | — |
| 3222 | `trpg_fading_familiar_ask_fear_when` | 3 | 0 | 921 | — |
| 3223 | `trpg_fading_familiar_ask_fear_master` | 3 | 0 | 921 | — |
| 3224 | `trpg_fading_familiar_ask_fear_exam` | 3 | 1 | 922 | 844 |
| 3225 | `trpg_fading_familiar_ask_fear_smoke` | 3 | 0 | 922 | — |
| 3226 | `trpg_fading_familiar_wand_bed` | 3 | 0 | 922 | — |
| 3227 | `trpg_fading_familiar_wand_library` | 3 | 0 | 922 | — |
| 3228 | `trpg_fading_familiar_wand_garden` | 3 | 1 | 923 | 845 |
| 3229 | `trpg_fading_familiar_wand_stairs` | 3 | 0 | 923 | — |
| 3230 | `trpg_fading_familiar_wand_board` | 3 | 0 | 923 | — |
| 3231 | `trpg_fading_familiar_wand_trail` | 3 | 0 | 923 | — |
| 3232 | `trpg_fading_familiar_ask_wand_when` | 3 | 0 | 923 | — |
| 3233 | `trpg_fading_familiar_ask_wand_master` | 3 | 0 | 923 | — |
| 3234 | `trpg_fading_familiar_ask_wand_exam` | 3 | 0 | 923 | — |
| 3235 | `trpg_fading_familiar_ask_wand_smoke` | 3 | 0 | 923 | — |
| 3236 | `trpg_fading_familiar_name_bed` | 3 | 0 | 923 | — |
| 3237 | `trpg_fading_familiar_name_library` | 3 | 0 | 923 | — |
| 3238 | `trpg_fading_familiar_name_garden` | 3 | 0 | 923 | — |
| 3239 | `trpg_fading_familiar_name_stairs` | 3 | 0 | 923 | — |
| 3240 | `trpg_fading_familiar_name_board` | 3 | 0 | 923 | — |
| 3241 | `trpg_fading_familiar_name_trail` | 3 | 0 | 923 | — |
| 3242 | `trpg_fading_familiar_ask_name_when` | 3 | 0 | 923 | — |
| 3243 | `trpg_fading_familiar_ask_name_master` | 3 | 0 | 923 | — |
| 3244 | `trpg_fading_familiar_ask_name_exam` | 3 | 1 | 924 | 846 |
| 3245 | `trpg_fading_familiar_ask_name_smoke` | 3 | 0 | 924 | — |

### `data/dialogue/trpg_fox_market.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3246 | `fox-market.book` | 3 | 3 | 927 | 847、848、849 |
| 3247 | `trpg_fox_market_session_zero_open` | 3 | 0 | 927 | — |
| 3248 | `trpg_fox_market_session_zero_close` | 3 | 0 | 927 | — |
| 3249 | `trpg_fox_market_make_hiyori_hiyori_kasumi` | 3 | 0 | 927 | — |
| 3250 | `trpg_fox_market_aside_hiyori_hiyori_kasumi` | 3 | 0 | 927 | — |
| 3251 | `trpg_fox_market_after_hiyori_hiyori_kasumi` | 3 | 0 | 927 | — |
| 3252 | `trpg_fox_market_make_hiyori_hiyori_shizuku` | 3 | 0 | 927 | — |
| 3253 | `trpg_fox_market_make_samechan_samechan_namimaru` | 3 | 0 | 927 | — |
| 3254 | `trpg_fox_market_make_samechan_samechan_fukajiro` | 3 | 0 | 927 | — |
| 3255 | `trpg_fox_market_intro` | 3 | 0 | 927 | — |
| 3256 | `trpg_fox_market_listen` | 3 | 0 | 927 | — |
| 3257 | `trpg_fox_market_declare_listen_kneel` | 3 | 0 | 927 | — |
| 3258 | `trpg_fox_market_declare_listen_lantern` | 3 | 0 | 927 | — |
| 3259 | `trpg_fox_market_declare_listen_shadow` | 3 | 0 | 927 | — |
| 3260 | `trpg_fox_market_declare_twist_call` | 3 | 0 | 927 | — |
| 3261 | `trpg_fox_market_declare_twist_flint` | 3 | 0 | 927 | — |
| 3262 | `trpg_fox_market_declare_twist_shoulder` | 3 | 0 | 927 | — |
| 3263 | `trpg_fox_market_declare_prepare_self` | 3 | 0 | 927 | — |
| 3264 | `trpg_fox_market_declare_prepare_craft` | 3 | 0 | 927 | — |
| 3265 | `trpg_fox_market_declare_prepare_route` | 3 | 0 | 927 | — |
| 3266 | `trpg_fox_market_declare_serve_word` | 3 | 0 | 927 | — |
| 3267 | `trpg_fox_market_declare_serve_guard` | 3 | 0 | 927 | — |
| 3268 | `trpg_fox_market_declare_serve_wave` | 3 | 0 | 927 | — |
| 3269 | `trpg_fox_market_listen_success` | 3 | 0 | 927 | — |
| 3270 | `trpg_fox_market_listen_mixed` | 3 | 0 | 927 | — |
| 3271 | `trpg_fox_market_listen_trouble` | 3 | 0 | 927 | — |
| 3272 | `trpg_fox_market_twist_success` | 3 | 0 | 927 | — |
| 3273 | `trpg_fox_market_twist_mixed` | 3 | 0 | 927 | — |
| 3274 | `trpg_fox_market_twist_trouble` | 3 | 0 | 927 | — |
| 3275 | `trpg_fox_market_prepare_success` | 3 | 1 | 928 | 850 |
| 3276 | `trpg_fox_market_prepare_mixed` | 3 | 1 | 929 | 851 |
| 3277 | `trpg_fox_market_prepare_trouble` | 3 | 2 | 931 | 852、853 |
| 3278 | `trpg_fox_market_serve_success` | 3 | 0 | 931 | — |
| 3279 | `trpg_fox_market_serve_mixed` | 3 | 0 | 931 | — |
| 3280 | `trpg_fox_market_serve_trouble` | 3 | 0 | 931 | — |
| 3281 | `trpg_fox_market_consult_hiyori` | 3 | 0 | 931 | — |
| 3282 | `trpg_fox_market_consult_samechan` | 3 | 0 | 931 | — |
| 3283 | `trpg_fox_market_discuss_lost` | 3 | 1 | 932 | 854 |
| 3284 | `trpg_fox_market_discuss_taste` | 3 | 0 | 932 | — |
| 3285 | `trpg_fox_market_discuss_return` | 3 | 0 | 932 | — |
| 3286 | `trpg_fox_market_ask_lost_when` | 3 | 1 | 933 | 855 |
| 3287 | `trpg_fox_market_ask_lost_mask` | 3 | 0 | 933 | — |
| 3288 | `trpg_fox_market_ask_lost_gaze` | 3 | 0 | 933 | — |
| 3289 | `trpg_fox_market_ask_lost_lore` | 3 | 0 | 933 | — |
| 3290 | `trpg_fox_market_ask_taste_when` | 3 | 0 | 933 | — |
| 3291 | `trpg_fox_market_ask_taste_mask` | 3 | 0 | 933 | — |
| 3292 | `trpg_fox_market_ask_taste_gaze` | 3 | 0 | 933 | — |
| 3293 | `trpg_fox_market_ask_taste_lore` | 3 | 0 | 933 | — |
| 3294 | `trpg_fox_market_ask_return_when` | 3 | 0 | 933 | — |
| 3295 | `trpg_fox_market_ask_return_mask` | 3 | 0 | 933 | — |
| 3296 | `trpg_fox_market_ask_return_gaze` | 3 | 0 | 933 | — |
| 3297 | `trpg_fox_market_ask_return_lore` | 3 | 0 | 933 | — |
| 3298 | `trpg_fox_market_lost_mask` | 3 | 0 | 933 | — |
| 3299 | `trpg_fox_market_lost_goldfish` | 3 | 0 | 933 | — |
| 3300 | `trpg_fox_market_lost_torii` | 3 | 0 | 933 | — |
| 3301 | `trpg_fox_market_lost_cotton` | 3 | 0 | 933 | — |
| 3302 | `trpg_fox_market_lost_bell` | 3 | 0 | 933 | — |
| 3303 | `trpg_fox_market_lost_board` | 3 | 0 | 933 | — |
| 3304 | `trpg_fox_market_taste_mask` | 3 | 0 | 933 | — |
| 3305 | `trpg_fox_market_taste_goldfish` | 3 | 0 | 933 | — |
| 3306 | `trpg_fox_market_taste_torii` | 3 | 0 | 933 | — |
| 3307 | `trpg_fox_market_taste_cotton` | 3 | 0 | 933 | — |
| 3308 | `trpg_fox_market_taste_bell` | 3 | 0 | 933 | — |
| 3309 | `trpg_fox_market_taste_board` | 3 | 0 | 933 | — |
| 3310 | `trpg_fox_market_return_mask` | 3 | 0 | 933 | — |
| 3311 | `trpg_fox_market_return_goldfish` | 3 | 0 | 933 | — |
| 3312 | `trpg_fox_market_return_torii` | 3 | 0 | 933 | — |
| 3313 | `trpg_fox_market_return_cotton` | 3 | 0 | 933 | — |
| 3314 | `trpg_fox_market_return_bell` | 3 | 0 | 933 | — |
| 3315 | `trpg_fox_market_return_board` | 3 | 0 | 933 | — |
| 3316 | `trpg_fox_market_twist_intro` | 3 | 0 | 933 | — |
| 3317 | `trpg_fox_market_preparation` | 3 | 1 | 934 | 856 |
| 3318 | `trpg_fox_market_serving` | 3 | 0 | 934 | — |
| 3319 | `trpg_fox_market_choice_light_lantern` | 3 | 0 | 934 | — |
| 3320 | `trpg_fox_market_choice_light_firefly` | 3 | 0 | 934 | — |
| 3321 | `trpg_fox_market_choice_light_chime` | 3 | 0 | 934 | — |
| 3322 | `trpg_fox_market_choice_stall_cotton` | 3 | 0 | 934 | — |
| 3323 | `trpg_fox_market_choice_stall_goldfish` | 3 | 0 | 934 | — |
| 3324 | `trpg_fox_market_choice_stall_mask` | 3 | 0 | 934 | — |
| 3325 | `trpg_fox_market_choice_farewell_hand` | 3 | 0 | 934 | — |
| 3326 | `trpg_fox_market_choice_farewell_gift` | 3 | 0 | 934 | — |
| 3327 | `trpg_fox_market_choice_farewell_bell` | 3 | 0 | 934 | — |
| 3328 | `trpg_fox_market_choice_tactic_relight` | 3 | 0 | 934 | — |
| 3329 | `trpg_fox_market_choice_tactic_fireworks` | 3 | 0 | 934 | — |
| 3330 | `trpg_fox_market_choice_tactic_guide` | 3 | 0 | 934 | — |
| 3331 | `trpg_fox_market_ending_lantern` | 3 | 0 | 934 | — |
| 3332 | `trpg_fox_market_ending_cotton` | 3 | 0 | 934 | — |
| 3333 | `trpg_fox_market_ending_bell` | 3 | 1 | 935 | 857 |
| 3334 | `trpg_fox_market_ending_festival` | 3 | 0 | 935 | — |
| 3335 | `trpg_fox_market_debrief_smooth` | 3 | 0 | 935 | — |
| 3336 | `trpg_fox_market_debrief_with_detour` | 3 | 0 | 935 | — |
| 3337 | `trpg_fox_market_epilogue` | 3 | 0 | 935 | — |

### `data/dialogue/trpg_leaf_mail.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3338 | `leaf-mail.book` | 3 | 3 | 938 | 858、859、860 |
| 3339 | `trpg_leaf_mail_session_zero_open` | 3 | 0 | 938 | — |
| 3340 | `trpg_leaf_mail_session_zero_close` | 3 | 0 | 938 | — |
| 3341 | `trpg_leaf_mail_make_hiyori_hiyori_yura` | 3 | 0 | 938 | — |
| 3342 | `trpg_leaf_mail_aside_hiyori_hiyori_yura` | 3 | 1 | 939 | 861 |
| 3343 | `trpg_leaf_mail_after_hiyori_hiyori_yura` | 3 | 0 | 939 | — |
| 3344 | `trpg_leaf_mail_make_hiyori_hiyori_neri` | 3 | 0 | 939 | — |
| 3345 | `trpg_leaf_mail_make_adam_adam_leon` | 3 | 0 | 939 | — |
| 3346 | `trpg_leaf_mail_aside_adam_adam_leon` | 3 | 0 | 939 | — |
| 3347 | `trpg_leaf_mail_after_adam_adam_leon` | 3 | 0 | 939 | — |
| 3348 | `trpg_leaf_mail_make_adam_adam_gran` | 3 | 0 | 939 | — |
| 3349 | `trpg_leaf_mail_intro` | 3 | 0 | 939 | — |
| 3350 | `trpg_leaf_mail_listen` | 3 | 0 | 939 | — |
| 3351 | `trpg_leaf_mail_listen_success` | 3 | 0 | 939 | — |
| 3352 | `trpg_leaf_mail_listen_mixed` | 3 | 0 | 939 | — |
| 3353 | `trpg_leaf_mail_listen_trouble` | 3 | 0 | 939 | — |
| 3354 | `trpg_leaf_mail_declare_listen_talk` | 3 | 0 | 939 | — |
| 3355 | `trpg_leaf_mail_declare_listen_look` | 3 | 0 | 939 | — |
| 3356 | `trpg_leaf_mail_declare_listen_greet` | 3 | 0 | 939 | — |
| 3357 | `trpg_leaf_mail_twist_success` | 3 | 0 | 939 | — |
| 3358 | `trpg_leaf_mail_twist_mixed` | 3 | 0 | 939 | — |
| 3359 | `trpg_leaf_mail_twist_trouble` | 3 | 1 | 940 | 862 |
| 3360 | `trpg_leaf_mail_declare_twist_dash` | 3 | 0 | 940 | — |
| 3361 | `trpg_leaf_mail_declare_twist_tools` | 3 | 0 | 940 | — |
| 3362 | `trpg_leaf_mail_declare_twist_call` | 3 | 0 | 940 | — |
| 3363 | `trpg_leaf_mail_prepare_success` | 3 | 0 | 940 | — |
| 3364 | `trpg_leaf_mail_prepare_mixed` | 3 | 0 | 940 | — |
| 3365 | `trpg_leaf_mail_prepare_trouble` | 3 | 0 | 940 | — |
| 3366 | `trpg_leaf_mail_declare_prepare_self` | 3 | 0 | 940 | — |
| 3367 | `trpg_leaf_mail_declare_prepare_plan` | 3 | 0 | 940 | — |
| 3368 | `trpg_leaf_mail_declare_prepare_scout` | 3 | 0 | 940 | — |
| 3369 | `trpg_leaf_mail_serve_success` | 3 | 0 | 940 | — |
| 3370 | `trpg_leaf_mail_serve_mixed` | 3 | 0 | 940 | — |
| 3371 | `trpg_leaf_mail_serve_trouble` | 3 | 0 | 940 | — |
| 3372 | `trpg_leaf_mail_declare_serve_word` | 3 | 0 | 940 | — |
| 3373 | `trpg_leaf_mail_declare_serve_wait` | 3 | 0 | 940 | — |
| 3374 | `trpg_leaf_mail_declare_serve_speech` | 3 | 0 | 940 | — |
| 3375 | `trpg_leaf_mail_consult_hiyori` | 3 | 2 | 942 | 863、864 |
| 3376 | `trpg_leaf_mail_consult_adam` | 3 | 0 | 942 | — |
| 3377 | `trpg_leaf_mail_discuss_keeper` | 3 | 0 | 942 | — |
| 3378 | `trpg_leaf_mail_discuss_child` | 3 | 1 | 943 | 865 |
| 3379 | `trpg_leaf_mail_discuss_painter` | 3 | 0 | 943 | — |
| 3380 | `trpg_leaf_mail_twist_intro` | 3 | 0 | 943 | — |
| 3381 | `trpg_leaf_mail_choice_tactic_run` | 3 | 0 | 943 | — |
| 3382 | `trpg_leaf_mail_choice_tactic_kite` | 3 | 0 | 943 | — |
| 3383 | `trpg_leaf_mail_choice_tactic_bird` | 3 | 0 | 943 | — |
| 3384 | `trpg_leaf_mail_preparation` | 3 | 0 | 943 | — |
| 3385 | `trpg_leaf_mail_serving` | 3 | 0 | 943 | — |
| 3386 | `trpg_leaf_mail_choice_route_roof` | 3 | 0 | 943 | — |
| 3387 | `trpg_leaf_mail_choice_route_river` | 3 | 0 | 943 | — |
| 3388 | `trpg_leaf_mail_choice_route_stairs` | 3 | 0 | 943 | — |
| 3389 | `trpg_leaf_mail_choice_wrap_wax` | 3 | 0 | 943 | — |
| 3390 | `trpg_leaf_mail_choice_wrap_flower` | 3 | 1 | 944 | 866 |
| 3391 | `trpg_leaf_mail_choice_wrap_bell` | 3 | 0 | 944 | — |
| 3392 | `trpg_leaf_mail_choice_handover_hand` | 3 | 0 | 944 | — |
| 3393 | `trpg_leaf_mail_choice_handover_window` | 3 | 0 | 944 | — |
| 3394 | `trpg_leaf_mail_choice_handover_song` | 3 | 1 | 945 | 867 |
| 3395 | `trpg_leaf_mail_ask_keeper_where` | 3 | 0 | 945 | — |
| 3396 | `trpg_leaf_mail_ask_keeper_moon` | 3 | 0 | 945 | — |
| 3397 | `trpg_leaf_mail_ask_keeper_smudge` | 3 | 2 | 947 | 868、869 |
| 3398 | `trpg_leaf_mail_ask_keeper_mitten` | 3 | 0 | 947 | — |
| 3399 | `trpg_leaf_mail_ask_child_where` | 3 | 0 | 947 | — |
| 3400 | `trpg_leaf_mail_ask_child_moon` | 3 | 0 | 947 | — |
| 3401 | `trpg_leaf_mail_ask_child_smudge` | 3 | 1 | 948 | 870 |
| 3402 | `trpg_leaf_mail_ask_child_mitten` | 3 | 1 | 949 | 871 |
| 3403 | `trpg_leaf_mail_ask_painter_where` | 3 | 0 | 949 | — |
| 3404 | `trpg_leaf_mail_ask_painter_moon` | 3 | 0 | 949 | — |
| 3405 | `trpg_leaf_mail_ask_painter_smudge` | 3 | 0 | 949 | — |
| 3406 | `trpg_leaf_mail_ask_painter_mitten` | 3 | 0 | 949 | — |
| 3407 | `trpg_leaf_mail_ending_lamp` | 3 | 0 | 949 | — |
| 3408 | `trpg_leaf_mail_ending_far_window` | 3 | 0 | 949 | — |
| 3409 | `trpg_leaf_mail_ending_painter` | 3 | 0 | 949 | — |
| 3410 | `trpg_leaf_mail_ending_together` | 3 | 0 | 949 | — |
| 3411 | `trpg_leaf_mail_debrief_smooth` | 3 | 0 | 949 | — |
| 3412 | `trpg_leaf_mail_debrief_with_detour` | 3 | 1 | 950 | 872 |
| 3413 | `trpg_leaf_mail_epilogue` | 3 | 0 | 950 | — |
| 3414 | `trpg_leaf_mail_keeper_bag` | 3 | 0 | 950 | — |
| 3415 | `trpg_leaf_mail_keeper_clock` | 3 | 0 | 950 | — |
| 3416 | `trpg_leaf_mail_keeper_roof` | 3 | 0 | 950 | — |
| 3417 | `trpg_leaf_mail_keeper_bridge` | 3 | 0 | 950 | — |
| 3418 | `trpg_leaf_mail_keeper_bakery` | 3 | 0 | 950 | — |
| 3419 | `trpg_leaf_mail_keeper_board` | 3 | 0 | 950 | — |
| 3420 | `trpg_leaf_mail_child_bag` | 3 | 0 | 950 | — |
| 3421 | `trpg_leaf_mail_child_clock` | 3 | 0 | 950 | — |
| 3422 | `trpg_leaf_mail_child_roof` | 3 | 0 | 950 | — |
| 3423 | `trpg_leaf_mail_child_bridge` | 3 | 0 | 950 | — |
| 3424 | `trpg_leaf_mail_child_bakery` | 3 | 1 | 951 | 873 |
| 3425 | `trpg_leaf_mail_child_board` | 3 | 0 | 951 | — |
| 3426 | `trpg_leaf_mail_painter_bag` | 3 | 0 | 951 | — |
| 3427 | `trpg_leaf_mail_painter_clock` | 3 | 0 | 951 | — |
| 3428 | `trpg_leaf_mail_painter_roof` | 3 | 0 | 951 | — |
| 3429 | `trpg_leaf_mail_painter_bridge` | 3 | 0 | 951 | — |
| 3430 | `trpg_leaf_mail_painter_bakery` | 3 | 0 | 951 | — |
| 3431 | `trpg_leaf_mail_painter_board` | 3 | 0 | 951 | — |
| 3432 | `trpg_leaf_mail_make_hiyori_hiyori_yura_regulara` | 3 | 0 | 951 | — |
| 3433 | `trpg_leaf_mail_make_hiyori_hiyori_neri_regulara` | 3 | 0 | 951 | — |
| 3434 | `trpg_leaf_mail_make_adam_adam_leon_regularb` | 3 | 0 | 951 | — |
| 3435 | `trpg_leaf_mail_make_adam_adam_gran_regularb` | 3 | 0 | 951 | — |

### `data/dialogue/trpg_mist_kingdom.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3436 | `mist-kingdom.book` | 3 | 3 | 954 | 874、875、876 |
| 3437 | `trpg_mist_kingdom_session_zero_open` | 3 | 0 | 954 | — |
| 3438 | `trpg_mist_kingdom_session_zero_close` | 3 | 0 | 954 | — |
| 3439 | `trpg_mist_kingdom_intro` | 3 | 0 | 954 | — |
| 3440 | `trpg_mist_kingdom_listen` | 3 | 0 | 954 | — |
| 3441 | `trpg_mist_kingdom_listen_success` | 3 | 0 | 954 | — |
| 3442 | `trpg_mist_kingdom_listen_mixed` | 3 | 0 | 954 | — |
| 3443 | `trpg_mist_kingdom_listen_trouble` | 3 | 0 | 954 | — |
| 3444 | `trpg_mist_kingdom_twist_success` | 3 | 0 | 954 | — |
| 3445 | `trpg_mist_kingdom_twist_mixed` | 3 | 0 | 954 | — |
| 3446 | `trpg_mist_kingdom_twist_trouble` | 3 | 0 | 954 | — |
| 3447 | `trpg_mist_kingdom_prepare_success` | 3 | 0 | 954 | — |
| 3448 | `trpg_mist_kingdom_prepare_mixed` | 3 | 0 | 954 | — |
| 3449 | `trpg_mist_kingdom_prepare_trouble` | 3 | 0 | 954 | — |
| 3450 | `trpg_mist_kingdom_serve_success` | 3 | 0 | 954 | — |
| 3451 | `trpg_mist_kingdom_serve_mixed` | 3 | 0 | 954 | — |
| 3452 | `trpg_mist_kingdom_serve_trouble` | 3 | 0 | 954 | — |
| 3453 | `trpg_mist_kingdom_number_intro` | 3 | 0 | 954 | — |
| 3454 | `trpg_mist_kingdom_number_side` | 3 | 0 | 954 | — |
| 3455 | `trpg_mist_kingdom_number_tilt` | 3 | 0 | 954 | — |
| 3456 | `trpg_mist_kingdom_cloud_intro` | 3 | 1 | 955 | 877 |
| 3457 | `trpg_mist_kingdom_cloud_palm` | 3 | 0 | 955 | — |
| 3458 | `trpg_mist_kingdom_cloud_breath` | 3 | 0 | 955 | — |
| 3459 | `trpg_mist_kingdom_consult_adam` | 3 | 0 | 955 | — |
| 3460 | `trpg_mist_kingdom_consult_adam_review` | 3 | 0 | 955 | — |
| 3461 | `trpg_mist_kingdom_consult_samechan` | 3 | 0 | 955 | — |
| 3462 | `trpg_mist_kingdom_consult_samechan_review` | 3 | 0 | 955 | — |
| 3463 | `trpg_mist_kingdom_preparation` | 3 | 0 | 955 | — |
| 3464 | `trpg_mist_kingdom_serving` | 3 | 0 | 955 | — |
| 3465 | `trpg_mist_kingdom_twist_intro` | 3 | 0 | 955 | — |
| 3466 | `trpg_mist_kingdom_epilogue` | 3 | 0 | 955 | — |
| 3467 | `trpg_mist_kingdom_debrief_smooth` | 3 | 0 | 955 | — |
| 3468 | `trpg_mist_kingdom_debrief_with_detour` | 3 | 0 | 955 | — |
| 3469 | `trpg_mist_kingdom_discuss_garden` | 3 | 0 | 955 | — |
| 3470 | `trpg_mist_kingdom_discuss_dawn` | 3 | 0 | 955 | — |
| 3471 | `trpg_mist_kingdom_discuss_remember` | 3 | 0 | 955 | — |
| 3472 | `trpg_mist_kingdom_choice_flavor_flower` | 3 | 0 | 955 | — |
| 3473 | `trpg_mist_kingdom_choice_flavor_mistfruit` | 3 | 0 | 955 | — |
| 3474 | `trpg_mist_kingdom_choice_flavor_tea` | 3 | 0 | 955 | — |
| 3475 | `trpg_mist_kingdom_choice_place_garden` | 3 | 0 | 955 | — |
| 3476 | `trpg_mist_kingdom_choice_place_balcony` | 3 | 0 | 955 | — |
| 3477 | `trpg_mist_kingdom_choice_place_stage` | 3 | 0 | 955 | — |
| 3478 | `trpg_mist_kingdom_choice_words_memory` | 3 | 0 | 955 | — |
| 3479 | `trpg_mist_kingdom_choice_words_stay` | 3 | 0 | 955 | — |
| 3480 | `trpg_mist_kingdom_choice_words_learn` | 3 | 0 | 955 | — |
| 3481 | `trpg_mist_kingdom_choice_tactic_bell` | 3 | 0 | 955 | — |
| 3482 | `trpg_mist_kingdom_choice_tactic_hurry` | 3 | 1 | 956 | 878 |
| 3483 | `trpg_mist_kingdom_choice_tactic_guide` | 3 | 0 | 956 | — |
| 3484 | `trpg_mist_kingdom_ending_garden-scent` | 3 | 0 | 956 | — |
| 3485 | `trpg_mist_kingdom_ending_until-dawn` | 3 | 0 | 956 | — |
| 3486 | `trpg_mist_kingdom_ending_named-blend` | 3 | 0 | 956 | — |
| 3487 | `trpg_mist_kingdom_ending_together` | 3 | 0 | 956 | — |
| 3488 | `trpg_mist_kingdom_declare_listen_ask` | 3 | 0 | 956 | — |
| 3489 | `trpg_mist_kingdom_declare_listen_herald` | 3 | 0 | 956 | — |
| 3490 | `trpg_mist_kingdom_declare_listen_chairs` | 3 | 0 | 956 | — |
| 3491 | `trpg_mist_kingdom_declare_twist_run` | 3 | 0 | 956 | — |
| 3492 | `trpg_mist_kingdom_declare_twist_steps` | 3 | 0 | 956 | — |
| 3493 | `trpg_mist_kingdom_declare_twist_mist` | 3 | 0 | 956 | — |
| 3494 | `trpg_mist_kingdom_declare_prepare_self` | 3 | 0 | 956 | — |
| 3495 | `trpg_mist_kingdom_declare_prepare_champion` | 3 | 0 | 956 | — |
| 3496 | `trpg_mist_kingdom_declare_prepare_seat` | 3 | 0 | 956 | — |
| 3497 | `trpg_mist_kingdom_declare_serve_word` | 3 | 0 | 956 | — |
| 3498 | `trpg_mist_kingdom_declare_serve_seat` | 3 | 0 | 956 | — |
| 3499 | `trpg_mist_kingdom_declare_serve_offer` | 3 | 0 | 956 | — |
| 3500 | `trpg_mist_kingdom_make_adam_adam_orchard` | 3 | 0 | 956 | — |
| 3501 | `trpg_mist_kingdom_make_adam_adam_grants` | 3 | 0 | 956 | — |
| 3502 | `trpg_mist_kingdom_aside_adam_adam_grants` | 3 | 0 | 956 | — |
| 3503 | `trpg_mist_kingdom_after_adam_adam_grants` | 3 | 0 | 956 | — |
| 3504 | `trpg_mist_kingdom_make_samechan_samechan_koban` | 3 | 0 | 956 | — |
| 3505 | `trpg_mist_kingdom_make_samechan_samechan_sharuku` | 3 | 0 | 956 | — |
| 3506 | `trpg_mist_kingdom_clue_garden_throne` | 3 | 1 | 957 | 879 |
| 3507 | `trpg_mist_kingdom_clue_garden_portrait` | 3 | 0 | 957 | — |
| 3508 | `trpg_mist_kingdom_clue_garden_window` | 3 | 0 | 957 | — |
| 3509 | `trpg_mist_kingdom_clue_garden_judges` | 3 | 0 | 957 | — |
| 3510 | `trpg_mist_kingdom_clue_garden_shelf` | 3 | 0 | 957 | — |
| 3511 | `trpg_mist_kingdom_clue_garden_corridor` | 3 | 0 | 957 | — |
| 3512 | `trpg_mist_kingdom_ask_garden_reason` | 3 | 0 | 957 | — |
| 3513 | `trpg_mist_kingdom_ask_garden_princess` | 3 | 0 | 957 | — |
| 3514 | `trpg_mist_kingdom_ask_garden_mist` | 3 | 0 | 957 | — |
| 3515 | `trpg_mist_kingdom_ask_garden_favorite` | 3 | 0 | 957 | — |
| 3516 | `trpg_mist_kingdom_clue_dawn_throne` | 3 | 0 | 957 | — |
| 3517 | `trpg_mist_kingdom_clue_dawn_portrait` | 3 | 0 | 957 | — |
| 3518 | `trpg_mist_kingdom_clue_dawn_window` | 3 | 0 | 957 | — |
| 3519 | `trpg_mist_kingdom_clue_dawn_judges` | 3 | 0 | 957 | — |
| 3520 | `trpg_mist_kingdom_clue_dawn_shelf` | 3 | 0 | 957 | — |
| 3521 | `trpg_mist_kingdom_clue_dawn_corridor` | 3 | 0 | 957 | — |
| 3522 | `trpg_mist_kingdom_ask_dawn_reason` | 3 | 0 | 957 | — |
| 3523 | `trpg_mist_kingdom_ask_dawn_princess` | 3 | 0 | 957 | — |
| 3524 | `trpg_mist_kingdom_ask_dawn_mist` | 3 | 0 | 957 | — |
| 3525 | `trpg_mist_kingdom_ask_dawn_favorite` | 3 | 0 | 957 | — |
| 3526 | `trpg_mist_kingdom_clue_remember_throne` | 3 | 1 | 958 | 880 |
| 3527 | `trpg_mist_kingdom_clue_remember_portrait` | 3 | 0 | 958 | — |
| 3528 | `trpg_mist_kingdom_clue_remember_window` | 3 | 0 | 958 | — |
| 3529 | `trpg_mist_kingdom_clue_remember_judges` | 3 | 0 | 958 | — |
| 3530 | `trpg_mist_kingdom_clue_remember_shelf` | 3 | 1 | 959 | 881 |
| 3531 | `trpg_mist_kingdom_clue_remember_corridor` | 3 | 0 | 959 | — |
| 3532 | `trpg_mist_kingdom_ask_remember_reason` | 3 | 0 | 959 | — |
| 3533 | `trpg_mist_kingdom_ask_remember_princess` | 3 | 0 | 959 | — |
| 3534 | `trpg_mist_kingdom_ask_remember_mist` | 3 | 0 | 959 | — |
| 3535 | `trpg_mist_kingdom_ask_remember_favorite` | 3 | 0 | 959 | — |
| 3536 | `trpg_mist_kingdom_make_adam_adam_orchard_regulara` | 3 | 0 | 959 | — |
| 3537 | `trpg_mist_kingdom_make_adam_adam_grants_regulara` | 3 | 0 | 959 | — |
| 3538 | `trpg_mist_kingdom_make_samechan_samechan_koban_regularb` | 3 | 0 | 959 | — |
| 3539 | `trpg_mist_kingdom_make_samechan_samechan_sharuku_regularb` | 3 | 0 | 959 | — |

### `data/dialogue/trpg_moonflower_encore.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3540 | `moonflower-encore.book` | 3 | 4 | 963 | 882、883、884、885 |
| 3541 | `trpg_moonflower_encore_intro` | 3 | 1 | 964 | 886 |
| 3542 | `trpg_moonflower_encore_listen` | 3 | 0 | 964 | — |
| 3543 | `trpg_moonflower_encore_listen_success` | 3 | 0 | 964 | — |
| 3544 | `trpg_moonflower_encore_listen_mixed` | 3 | 0 | 964 | — |
| 3545 | `trpg_moonflower_encore_listen_trouble` | 3 | 0 | 964 | — |
| 3546 | `trpg_moonflower_encore_prepare_success` | 3 | 0 | 964 | — |
| 3547 | `trpg_moonflower_encore_prepare_mixed` | 3 | 0 | 964 | — |
| 3548 | `trpg_moonflower_encore_prepare_trouble` | 3 | 0 | 964 | — |
| 3549 | `trpg_moonflower_encore_serve_success` | 3 | 0 | 964 | — |
| 3550 | `trpg_moonflower_encore_serve_mixed` | 3 | 0 | 964 | — |
| 3551 | `trpg_moonflower_encore_serve_trouble` | 3 | 0 | 964 | — |
| 3552 | `trpg_moonflower_encore_highfive_intro` | 3 | 0 | 964 | — |
| 3553 | `trpg_moonflower_encore_highfive_shadow` | 3 | 0 | 964 | — |
| 3554 | `trpg_moonflower_encore_highfive_eyes` | 3 | 0 | 964 | — |
| 3555 | `trpg_moonflower_encore_fan_intro` | 3 | 0 | 964 | — |
| 3556 | `trpg_moonflower_encore_fan_breeze` | 3 | 0 | 964 | — |
| 3557 | `trpg_moonflower_encore_fan_chair` | 3 | 0 | 964 | — |
| 3558 | `trpg_moonflower_encore_consult_ageha` | 3 | 0 | 964 | — |
| 3559 | `trpg_moonflower_encore_consult_ageha_review` | 3 | 0 | 964 | — |
| 3560 | `trpg_moonflower_encore_consult_adam` | 3 | 0 | 964 | — |
| 3561 | `trpg_moonflower_encore_consult_adam_review` | 3 | 0 | 964 | — |
| 3562 | `trpg_moonflower_encore_preparation` | 3 | 0 | 964 | — |
| 3563 | `trpg_moonflower_encore_serving` | 3 | 0 | 964 | — |
| 3564 | `trpg_moonflower_encore_epilogue` | 3 | 0 | 964 | — |
| 3565 | `trpg_moonflower_encore_clue_promise_stage` | 3 | 1 | 965 | 887 |
| 3566 | `trpg_moonflower_encore_clue_promise_nameplates` | 3 | 0 | 965 | — |
| 3567 | `trpg_moonflower_encore_clue_promise_score` | 3 | 0 | 965 | — |
| 3568 | `trpg_moonflower_encore_clue_promise_garden` | 3 | 0 | 965 | — |
| 3569 | `trpg_moonflower_encore_clue_promise_portrait` | 3 | 1 | 966 | 888 |
| 3570 | `trpg_moonflower_encore_clue_promise_keys` | 3 | 0 | 966 | — |
| 3571 | `trpg_moonflower_encore_clue_names_stage` | 3 | 0 | 966 | — |
| 3572 | `trpg_moonflower_encore_clue_names_nameplates` | 3 | 0 | 966 | — |
| 3573 | `trpg_moonflower_encore_clue_names_score` | 3 | 0 | 966 | — |
| 3574 | `trpg_moonflower_encore_clue_names_garden` | 3 | 0 | 966 | — |
| 3575 | `trpg_moonflower_encore_clue_names_portrait` | 3 | 0 | 966 | — |
| 3576 | `trpg_moonflower_encore_clue_names_keys` | 3 | 0 | 966 | — |
| 3577 | `trpg_moonflower_encore_clue_garden_stage` | 3 | 0 | 966 | — |
| 3578 | `trpg_moonflower_encore_clue_garden_nameplates` | 3 | 0 | 966 | — |
| 3579 | `trpg_moonflower_encore_clue_garden_score` | 3 | 0 | 966 | — |
| 3580 | `trpg_moonflower_encore_clue_garden_garden` | 3 | 0 | 966 | — |
| 3581 | `trpg_moonflower_encore_clue_garden_portrait` | 3 | 0 | 966 | — |
| 3582 | `trpg_moonflower_encore_clue_garden_keys` | 3 | 0 | 966 | — |
| 3583 | `trpg_moonflower_encore_choice_stage_petals` | 3 | 0 | 966 | — |
| 3584 | `trpg_moonflower_encore_choice_stage_candles` | 3 | 0 | 966 | — |
| 3585 | `trpg_moonflower_encore_choice_stage_mist` | 3 | 0 | 966 | — |
| 3586 | `trpg_moonflower_encore_choice_scent_moonflower` | 3 | 0 | 966 | — |
| 3587 | `trpg_moonflower_encore_choice_scent_rosetea` | 3 | 0 | 966 | — |
| 3588 | `trpg_moonflower_encore_choice_scent_forest` | 3 | 0 | 966 | — |
| 3589 | `trpg_moonflower_encore_choice_finale_call` | 3 | 0 | 966 | — |
| 3590 | `trpg_moonflower_encore_choice_finale_score` | 3 | 0 | 966 | — |
| 3591 | `trpg_moonflower_encore_choice_finale_lead` | 3 | 0 | 966 | — |
| 3592 | `trpg_moonflower_encore_ending_promise-song` | 3 | 1 | 967 | 889 |
| 3593 | `trpg_moonflower_encore_ending_name-encore` | 3 | 0 | 967 | — |
| 3594 | `trpg_moonflower_encore_ending_moonflower-garden` | 3 | 0 | 967 | — |
| 3595 | `trpg_moonflower_encore_ending_together` | 3 | 0 | 967 | — |
| 3596 | `trpg_moonflower_encore_debrief_smooth` | 3 | 0 | 967 | — |
| 3597 | `trpg_moonflower_encore_debrief_with_detour` | 3 | 0 | 967 | — |
| 3598 | `trpg_moonflower_encore_declare_listen_wings` | 3 | 0 | 967 | — |
| 3599 | `trpg_moonflower_encore_declare_listen_fans` | 3 | 0 | 967 | — |
| 3600 | `trpg_moonflower_encore_declare_listen_watch` | 3 | 0 | 967 | — |
| 3601 | `trpg_moonflower_encore_declare_twist_voice` | 3 | 0 | 967 | — |
| 3602 | `trpg_moonflower_encore_declare_twist_light` | 3 | 0 | 967 | — |
| 3603 | `trpg_moonflower_encore_declare_twist_stand` | 3 | 0 | 967 | — |
| 3604 | `trpg_moonflower_encore_declare_prepare_run` | 3 | 0 | 967 | — |
| 3605 | `trpg_moonflower_encore_declare_prepare_deco` | 3 | 0 | 967 | — |
| 3606 | `trpg_moonflower_encore_declare_prepare_plan` | 3 | 0 | 967 | — |
| 3607 | `trpg_moonflower_encore_declare_serve_front` | 3 | 0 | 967 | — |
| 3608 | `trpg_moonflower_encore_declare_serve_words` | 3 | 0 | 967 | — |
| 3609 | `trpg_moonflower_encore_declare_serve_cheer` | 3 | 0 | 967 | — |
| 3610 | `trpg_moonflower_encore_make_ageha_ageha_kirara` | 3 | 0 | 967 | — |
| 3611 | `trpg_moonflower_encore_make_ageha_ageha_moka` | 3 | 0 | 967 | — |
| 3612 | `trpg_moonflower_encore_make_adam_adam_leon` | 3 | 0 | 967 | — |
| 3613 | `trpg_moonflower_encore_make_adam_adam_ziek` | 3 | 0 | 967 | — |
| 3614 | `trpg_moonflower_encore_aside_adam_adam_ziek` | 3 | 0 | 967 | — |
| 3615 | `trpg_moonflower_encore_after_adam_adam_ziek` | 3 | 0 | 967 | — |
| 3616 | `trpg_moonflower_encore_session_zero_open` | 3 | 0 | 967 | — |
| 3617 | `trpg_moonflower_encore_session_zero_close` | 3 | 0 | 967 | — |
| 3618 | `trpg_moonflower_encore_ask_promise_band` | 3 | 1 | 968 | 890 |
| 3619 | `trpg_moonflower_encore_ask_promise_count` | 3 | 1 | 969 | 891 |
| 3620 | `trpg_moonflower_encore_ask_promise_audience` | 3 | 0 | 969 | — |
| 3621 | `trpg_moonflower_encore_ask_promise_flower` | 3 | 0 | 969 | — |
| 3622 | `trpg_moonflower_encore_ask_names_band` | 3 | 0 | 969 | — |
| 3623 | `trpg_moonflower_encore_ask_names_count` | 3 | 0 | 969 | — |
| 3624 | `trpg_moonflower_encore_ask_names_audience` | 3 | 0 | 969 | — |
| 3625 | `trpg_moonflower_encore_ask_names_flower` | 3 | 0 | 969 | — |
| 3626 | `trpg_moonflower_encore_ask_garden_band` | 3 | 0 | 969 | — |
| 3627 | `trpg_moonflower_encore_ask_garden_count` | 3 | 0 | 969 | — |
| 3628 | `trpg_moonflower_encore_ask_garden_audience` | 3 | 0 | 969 | — |
| 3629 | `trpg_moonflower_encore_ask_garden_flower` | 3 | 0 | 969 | — |
| 3630 | `trpg_moonflower_encore_discuss_promise` | 3 | 0 | 969 | — |
| 3631 | `trpg_moonflower_encore_discuss_names` | 3 | 0 | 969 | — |
| 3632 | `trpg_moonflower_encore_discuss_garden` | 3 | 1 | 970 | 892 |
| 3633 | `trpg_moonflower_encore_twist_intro` | 3 | 1 | 971 | 893 |
| 3634 | `trpg_moonflower_encore_choice_tactic_clap` | 3 | 0 | 971 | — |
| 3635 | `trpg_moonflower_encore_choice_tactic_relight` | 3 | 0 | 971 | — |
| 3636 | `trpg_moonflower_encore_choice_tactic_sing` | 3 | 0 | 971 | — |
| 3637 | `trpg_moonflower_encore_twist_success` | 3 | 0 | 971 | — |
| 3638 | `trpg_moonflower_encore_twist_mixed` | 3 | 0 | 971 | — |
| 3639 | `trpg_moonflower_encore_twist_trouble` | 3 | 0 | 971 | — |
| 3640 | `trpg_moonflower_encore_make_ageha_ageha_kirara_regulara` | 3 | 0 | 971 | — |
| 3641 | `trpg_moonflower_encore_make_ageha_ageha_moka_regulara` | 3 | 0 | 971 | — |
| 3642 | `trpg_moonflower_encore_make_adam_adam_leon_regularb` | 3 | 0 | 971 | — |
| 3643 | `trpg_moonflower_encore_make_adam_adam_ziek_regularb` | 3 | 0 | 971 | — |

### `data/dialogue/trpg_ordinary.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3644 | `ordinary-cup.book` | 3 | 3 | 974 | 894、895、896 |
| 3645 | `trpg_ordinary_intro` | 3 | 0 | 974 | — |
| 3646 | `trpg_ordinary_listen` | 3 | 0 | 974 | — |
| 3647 | `trpg_ordinary_preparation` | 3 | 0 | 974 | — |
| 3648 | `trpg_ordinary_serving` | 3 | 0 | 974 | — |
| 3649 | `trpg_ordinary_epilogue` | 3 | 0 | 974 | — |
| 3650 | `trpg_ordinary_listen_success` | 3 | 0 | 974 | — |
| 3651 | `trpg_ordinary_listen_mixed` | 3 | 0 | 974 | — |
| 3652 | `trpg_ordinary_listen_trouble` | 3 | 0 | 974 | — |
| 3653 | `trpg_ordinary_prepare_success` | 3 | 0 | 974 | — |
| 3654 | `trpg_ordinary_prepare_mixed` | 3 | 0 | 974 | — |
| 3655 | `trpg_ordinary_prepare_trouble` | 3 | 0 | 974 | — |
| 3656 | `trpg_ordinary_serve_success` | 3 | 0 | 974 | — |
| 3657 | `trpg_ordinary_serve_mixed` | 3 | 0 | 974 | — |
| 3658 | `trpg_ordinary_serve_trouble` | 3 | 0 | 974 | — |
| 3659 | `trpg_ordinary_steam_intro` | 3 | 0 | 974 | — |
| 3660 | `trpg_ordinary_steam_mirror` | 3 | 0 | 974 | — |
| 3661 | `trpg_ordinary_steam_bow` | 3 | 0 | 974 | — |
| 3662 | `trpg_ordinary_clock_intro` | 3 | 0 | 974 | — |
| 3663 | `trpg_ordinary_clock_listen` | 3 | 0 | 974 | — |
| 3664 | `trpg_ordinary_clock_sway` | 3 | 0 | 974 | — |
| 3665 | `trpg_ordinary_consult_adam` | 3 | 0 | 974 | — |
| 3666 | `trpg_ordinary_consult_adam_review` | 3 | 0 | 974 | — |
| 3667 | `trpg_ordinary_consult_tsumugi` | 3 | 0 | 974 | — |
| 3668 | `trpg_ordinary_consult_tsumugi_review` | 3 | 0 | 974 | — |
| 3669 | `trpg_ordinary_quiet_menu` | 3 | 0 | 974 | — |
| 3670 | `trpg_ordinary_quiet_window` | 3 | 0 | 974 | — |
| 3671 | `trpg_ordinary_quiet_bag` | 3 | 1 | 975 | 897 |
| 3672 | `trpg_ordinary_quiet_counter` | 3 | 0 | 975 | — |
| 3673 | `trpg_ordinary_quiet_cup` | 3 | 0 | 975 | — |
| 3674 | `trpg_ordinary_quiet_notebook` | 3 | 0 | 975 | — |
| 3675 | `trpg_ordinary_home_menu` | 3 | 0 | 975 | — |
| 3676 | `trpg_ordinary_home_window` | 3 | 0 | 975 | — |
| 3677 | `trpg_ordinary_home_bag` | 3 | 0 | 975 | — |
| 3678 | `trpg_ordinary_home_counter` | 3 | 0 | 975 | — |
| 3679 | `trpg_ordinary_home_cup` | 3 | 0 | 975 | — |
| 3680 | `trpg_ordinary_home_notebook` | 3 | 1 | 976 | 898 |
| 3681 | `trpg_ordinary_company_menu` | 3 | 0 | 976 | — |
| 3682 | `trpg_ordinary_company_window` | 3 | 0 | 976 | — |
| 3683 | `trpg_ordinary_company_bag` | 3 | 0 | 976 | — |
| 3684 | `trpg_ordinary_company_counter` | 3 | 0 | 976 | — |
| 3685 | `trpg_ordinary_company_cup` | 3 | 0 | 976 | — |
| 3686 | `trpg_ordinary_company_notebook` | 3 | 0 | 976 | — |
| 3687 | `trpg_ordinary_ending_rain` | 3 | 0 | 976 | — |
| 3688 | `trpg_ordinary_ending_home` | 3 | 0 | 976 | — |
| 3689 | `trpg_ordinary_ending_company` | 3 | 0 | 976 | — |
| 3690 | `trpg_ordinary_ending_discovery` | 3 | 0 | 976 | — |
| 3691 | `trpg_ordinary_choice_aroma_tea` | 3 | 0 | 976 | — |
| 3692 | `trpg_ordinary_choice_aroma_fruit` | 3 | 0 | 976 | — |
| 3693 | `trpg_ordinary_choice_aroma_spice` | 3 | 0 | 976 | — |
| 3694 | `trpg_ordinary_choice_seat_window` | 3 | 0 | 976 | — |
| 3695 | `trpg_ordinary_choice_seat_counter` | 3 | 0 | 976 | — |
| 3696 | `trpg_ordinary_choice_seat_shelf` | 3 | 0 | 976 | — |
| 3697 | `trpg_ordinary_choice_approach_quiet` | 3 | 0 | 976 | — |
| 3698 | `trpg_ordinary_choice_approach_memory` | 3 | 0 | 976 | — |
| 3699 | `trpg_ordinary_choice_approach_company` | 3 | 0 | 976 | — |
| 3700 | `trpg_ordinary_debrief_smooth` | 3 | 0 | 976 | — |
| 3701 | `trpg_ordinary_debrief_with_detour` | 3 | 0 | 976 | — |
| 3702 | `trpg_ordinary_declare_listen_talk` | 3 | 0 | 976 | — |
| 3703 | `trpg_ordinary_declare_listen_watch` | 3 | 0 | 976 | — |
| 3704 | `trpg_ordinary_declare_listen_serve` | 3 | 0 | 976 | — |
| 3705 | `trpg_ordinary_declare_prepare_self` | 3 | 0 | 976 | — |
| 3706 | `trpg_ordinary_declare_prepare_craft` | 3 | 0 | 976 | — |
| 3707 | `trpg_ordinary_declare_prepare_light` | 3 | 0 | 976 | — |
| 3708 | `trpg_ordinary_declare_serve_word` | 3 | 0 | 976 | — |
| 3709 | `trpg_ordinary_declare_serve_sketch` | 3 | 0 | 976 | — |
| 3710 | `trpg_ordinary_declare_serve_host` | 3 | 0 | 976 | — |
| 3711 | `trpg_ordinary_make_adam_adam_nico` | 3 | 0 | 976 | — |
| 3712 | `trpg_ordinary_aside_adam_adam_nico` | 3 | 0 | 976 | — |
| 3713 | `trpg_ordinary_after_adam_adam_nico` | 3 | 0 | 976 | — |
| 3714 | `trpg_ordinary_make_adam_adam_pippin` | 3 | 0 | 976 | — |
| 3715 | `trpg_ordinary_make_tsumugi_tsumugi_luca` | 3 | 0 | 976 | — |
| 3716 | `trpg_ordinary_make_tsumugi_tsumugi_nel` | 3 | 0 | 976 | — |
| 3717 | `trpg_ordinary_session_zero_open` | 3 | 0 | 976 | — |
| 3718 | `trpg_ordinary_session_zero_close` | 3 | 0 | 976 | — |
| 3719 | `trpg_ordinary_ask_quiet_journey` | 3 | 0 | 976 | — |
| 3720 | `trpg_ordinary_ask_quiet_usual` | 3 | 0 | 976 | — |
| 3721 | `trpg_ordinary_ask_quiet_today` | 3 | 0 | 976 | — |
| 3722 | `trpg_ordinary_ask_quiet_shop` | 3 | 0 | 976 | — |
| 3723 | `trpg_ordinary_ask_home_journey` | 3 | 0 | 976 | — |
| 3724 | `trpg_ordinary_ask_home_usual` | 3 | 0 | 976 | — |
| 3725 | `trpg_ordinary_ask_home_today` | 3 | 0 | 976 | — |
| 3726 | `trpg_ordinary_ask_home_shop` | 3 | 1 | 977 | 899 |
| 3727 | `trpg_ordinary_ask_company_journey` | 3 | 0 | 977 | — |
| 3728 | `trpg_ordinary_ask_company_usual` | 3 | 0 | 977 | — |
| 3729 | `trpg_ordinary_ask_company_today` | 3 | 0 | 977 | — |
| 3730 | `trpg_ordinary_ask_company_shop` | 3 | 0 | 977 | — |
| 3731 | `trpg_ordinary_discuss_quiet` | 3 | 0 | 977 | — |
| 3732 | `trpg_ordinary_discuss_home` | 3 | 0 | 977 | — |
| 3733 | `trpg_ordinary_discuss_company` | 3 | 0 | 977 | — |
| 3734 | `trpg_ordinary_twist_intro` | 3 | 0 | 977 | — |
| 3735 | `trpg_ordinary_choice_tactic_back` | 3 | 0 | 977 | — |
| 3736 | `trpg_ordinary_choice_tactic_mix` | 3 | 0 | 977 | — |
| 3737 | `trpg_ordinary_choice_tactic_dim` | 3 | 0 | 977 | — |
| 3738 | `trpg_ordinary_twist_success` | 3 | 0 | 977 | — |
| 3739 | `trpg_ordinary_twist_mixed` | 3 | 0 | 977 | — |
| 3740 | `trpg_ordinary_twist_back_mixed` | 3 | 0 | 977 | — |
| 3741 | `trpg_ordinary_twist_back_trouble` | 3 | 1 | 978 | 900 |
| 3742 | `trpg_ordinary_twist_mix_mixed` | 3 | 0 | 978 | — |
| 3743 | `trpg_ordinary_twist_mix_trouble` | 3 | 0 | 978 | — |
| 3744 | `trpg_ordinary_twist_trouble` | 3 | 0 | 978 | — |
| 3745 | `trpg_ordinary_declare_twist_talk` | 3 | 0 | 978 | — |
| 3746 | `trpg_ordinary_declare_twist_craft` | 3 | 0 | 978 | — |
| 3747 | `trpg_ordinary_declare_twist_watch` | 3 | 0 | 978 | — |
| 3748 | `trpg_ordinary_make_adam_adam_nico_regulara` | 3 | 0 | 978 | — |
| 3749 | `trpg_ordinary_make_adam_adam_pippin_regulara` | 3 | 0 | 978 | — |
| 3750 | `trpg_ordinary_make_tsumugi_tsumugi_luca_regularb` | 3 | 0 | 978 | — |
| 3751 | `trpg_ordinary_make_tsumugi_tsumugi_leaf_regularb` | 3 | 0 | 978 | — |

### `data/dialogue/trpg_purikura_hero.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3752 | `purikura-hero.book` | 3 | 4 | 982 | 901、902、903、904 |
| 3753 | `trpg_purikura_hero_session_zero_open` | 3 | 0 | 982 | — |
| 3754 | `trpg_purikura_hero_session_zero_close` | 3 | 0 | 982 | — |
| 3755 | `trpg_purikura_hero_make_ageha_ageha_lovely` | 3 | 0 | 982 | — |
| 3756 | `trpg_purikura_hero_make_ageha_ageha_beatrice` | 3 | 0 | 982 | — |
| 3757 | `trpg_purikura_hero_make_kuraudo_kuraudo_nocturne` | 3 | 0 | 982 | — |
| 3758 | `trpg_purikura_hero_make_kuraudo_kuraudo_shion` | 3 | 0 | 982 | — |
| 3759 | `trpg_purikura_hero_intro` | 3 | 0 | 982 | — |
| 3760 | `trpg_purikura_hero_listen` | 3 | 0 | 982 | — |
| 3761 | `trpg_purikura_hero_listen_success` | 3 | 0 | 982 | — |
| 3762 | `trpg_purikura_hero_listen_mixed` | 3 | 0 | 982 | — |
| 3763 | `trpg_purikura_hero_listen_trouble` | 3 | 0 | 982 | — |
| 3764 | `trpg_purikura_hero_declare_listen_talk` | 3 | 0 | 982 | — |
| 3765 | `trpg_purikura_hero_declare_listen_gummy` | 3 | 0 | 982 | — |
| 3766 | `trpg_purikura_hero_declare_listen_watch` | 3 | 0 | 982 | — |
| 3767 | `trpg_purikura_hero_declare_twist_face` | 3 | 0 | 982 | — |
| 3768 | `trpg_purikura_hero_declare_twist_cheer` | 3 | 0 | 982 | — |
| 3769 | `trpg_purikura_hero_declare_twist_petal` | 3 | 0 | 982 | — |
| 3770 | `trpg_purikura_hero_declare_prepare_light` | 3 | 0 | 982 | — |
| 3771 | `trpg_purikura_hero_declare_prepare_deco` | 3 | 0 | 982 | — |
| 3772 | `trpg_purikura_hero_declare_prepare_angle` | 3 | 0 | 982 | — |
| 3773 | `trpg_purikura_hero_declare_serve_call` | 3 | 0 | 982 | — |
| 3774 | `trpg_purikura_hero_declare_serve_hero` | 3 | 0 | 982 | — |
| 3775 | `trpg_purikura_hero_declare_serve_rose` | 3 | 0 | 982 | — |
| 3776 | `trpg_purikura_hero_twist_success` | 3 | 0 | 982 | — |
| 3777 | `trpg_purikura_hero_twist_mixed` | 3 | 0 | 982 | — |
| 3778 | `trpg_purikura_hero_twist_trouble` | 3 | 0 | 982 | — |
| 3779 | `trpg_purikura_hero_prepare_success` | 3 | 0 | 982 | — |
| 3780 | `trpg_purikura_hero_prepare_mixed` | 3 | 0 | 982 | — |
| 3781 | `trpg_purikura_hero_prepare_trouble` | 3 | 0 | 982 | — |
| 3782 | `trpg_purikura_hero_serve_success` | 3 | 0 | 982 | — |
| 3783 | `trpg_purikura_hero_serve_mixed` | 3 | 0 | 982 | — |
| 3784 | `trpg_purikura_hero_serve_trouble` | 3 | 0 | 982 | — |
| 3785 | `trpg_purikura_hero_pose_intro` | 3 | 0 | 982 | — |
| 3786 | `trpg_purikura_hero_pose_heart` | 3 | 0 | 982 | — |
| 3787 | `trpg_purikura_hero_pose_cross` | 3 | 0 | 982 | — |
| 3788 | `trpg_purikura_hero_runner_intro` | 3 | 0 | 982 | — |
| 3789 | `trpg_purikura_hero_runner_bench` | 3 | 0 | 982 | — |
| 3790 | `trpg_purikura_hero_runner_goal` | 3 | 0 | 982 | — |
| 3791 | `trpg_purikura_hero_consult_ageha` | 3 | 0 | 982 | — |
| 3792 | `trpg_purikura_hero_consult_ageha_review` | 3 | 0 | 982 | — |
| 3793 | `trpg_purikura_hero_consult_kuraudo` | 3 | 0 | 982 | — |
| 3794 | `trpg_purikura_hero_consult_kuraudo_review` | 3 | 0 | 982 | — |
| 3795 | `trpg_purikura_hero_discuss_friend` | 3 | 0 | 982 | — |
| 3796 | `trpg_purikura_hero_discuss_pose` | 3 | 0 | 982 | — |
| 3797 | `trpg_purikura_hero_discuss_album` | 3 | 0 | 982 | — |
| 3798 | `trpg_purikura_hero_twist_intro` | 3 | 0 | 982 | — |
| 3799 | `trpg_purikura_hero_preparation` | 3 | 0 | 982 | — |
| 3800 | `trpg_purikura_hero_serving` | 3 | 0 | 982 | — |
| 3801 | `trpg_purikura_hero_choice_deco_stamp` | 3 | 0 | 982 | — |
| 3802 | `trpg_purikura_hero_choice_deco_pen` | 3 | 0 | 982 | — |
| 3803 | `trpg_purikura_hero_choice_deco_sticker` | 3 | 0 | 982 | — |
| 3804 | `trpg_purikura_hero_choice_light_ring` | 3 | 0 | 982 | — |
| 3805 | `trpg_purikura_hero_choice_light_moon` | 3 | 0 | 982 | — |
| 3806 | `trpg_purikura_hero_choice_light_fireworks` | 3 | 0 | 982 | — |
| 3807 | `trpg_purikura_hero_choice_pose_heart` | 3 | 0 | 982 | — |
| 3808 | `trpg_purikura_hero_choice_pose_peace` | 3 | 0 | 982 | — |
| 3809 | `trpg_purikura_hero_choice_pose_shark` | 3 | 0 | 982 | — |
| 3810 | `trpg_purikura_hero_choice_tactic_laugh` | 3 | 0 | 982 | — |
| 3811 | `trpg_purikura_hero_choice_tactic_photo` | 3 | 0 | 982 | — |
| 3812 | `trpg_purikura_hero_choice_tactic_sneak` | 3 | 0 | 982 | — |
| 3813 | `trpg_purikura_hero_ending_one-shot` | 3 | 0 | 982 | — |
| 3814 | `trpg_purikura_hero_ending_own-sparkle` | 3 | 0 | 982 | — |
| 3815 | `trpg_purikura_hero_ending_album-home` | 3 | 0 | 982 | — |
| 3816 | `trpg_purikura_hero_ending_party` | 3 | 0 | 982 | — |
| 3817 | `trpg_purikura_hero_debrief_smooth` | 3 | 0 | 982 | — |
| 3818 | `trpg_purikura_hero_debrief_with_detour` | 3 | 0 | 982 | — |
| 3819 | `trpg_purikura_hero_epilogue` | 3 | 0 | 982 | — |
| 3820 | `trpg_purikura_hero_friend_plaza` | 3 | 0 | 982 | — |
| 3821 | `trpg_purikura_hero_friend_showcase` | 3 | 0 | 982 | — |
| 3822 | `trpg_purikura_hero_friend_sign` | 3 | 0 | 982 | — |
| 3823 | `trpg_purikura_hero_friend_mirror` | 3 | 0 | 982 | — |
| 3824 | `trpg_purikura_hero_friend_purikura` | 3 | 0 | 982 | — |
| 3825 | `trpg_purikura_hero_friend_throne` | 3 | 0 | 982 | — |
| 3826 | `trpg_purikura_hero_ask_friend_when` | 3 | 0 | 982 | — |
| 3827 | `trpg_purikura_hero_ask_friend_prisma` | 3 | 0 | 982 | — |
| 3828 | `trpg_purikura_hero_ask_friend_camera` | 3 | 1 | 983 | 905 |
| 3829 | `trpg_purikura_hero_ask_friend_shop` | 3 | 0 | 983 | — |
| 3830 | `trpg_purikura_hero_pose_plaza` | 3 | 0 | 983 | — |
| 3831 | `trpg_purikura_hero_pose_showcase` | 3 | 0 | 983 | — |
| 3832 | `trpg_purikura_hero_pose_sign` | 3 | 0 | 983 | — |
| 3833 | `trpg_purikura_hero_pose_mirror` | 3 | 1 | 984 | 906 |
| 3834 | `trpg_purikura_hero_pose_purikura` | 3 | 1 | 985 | 907 |
| 3835 | `trpg_purikura_hero_pose_throne` | 3 | 0 | 985 | — |
| 3836 | `trpg_purikura_hero_ask_pose_when` | 3 | 0 | 985 | — |
| 3837 | `trpg_purikura_hero_ask_pose_prisma` | 3 | 0 | 985 | — |
| 3838 | `trpg_purikura_hero_ask_pose_camera` | 3 | 0 | 985 | — |
| 3839 | `trpg_purikura_hero_ask_pose_shop` | 3 | 0 | 985 | — |
| 3840 | `trpg_purikura_hero_album_plaza` | 3 | 0 | 985 | — |
| 3841 | `trpg_purikura_hero_album_showcase` | 3 | 0 | 985 | — |
| 3842 | `trpg_purikura_hero_album_sign` | 3 | 0 | 985 | — |
| 3843 | `trpg_purikura_hero_album_mirror` | 3 | 0 | 985 | — |
| 3844 | `trpg_purikura_hero_album_purikura` | 3 | 1 | 986 | 908 |
| 3845 | `trpg_purikura_hero_album_throne` | 3 | 0 | 986 | — |
| 3846 | `trpg_purikura_hero_ask_album_when` | 3 | 0 | 986 | — |
| 3847 | `trpg_purikura_hero_ask_album_prisma` | 3 | 0 | 986 | — |
| 3848 | `trpg_purikura_hero_ask_album_camera` | 3 | 0 | 986 | — |
| 3849 | `trpg_purikura_hero_ask_album_shop` | 3 | 0 | 986 | — |
| 3850 | `trpg_purikura_hero_make_kuraudo_kuraudo_nocturne_regularb` | 3 | 0 | 986 | — |
| 3851 | `trpg_purikura_hero_make_kuraudo_kuraudo_shion_regularb` | 3 | 0 | 986 | — |

### `data/dialogue/trpg_regular_harbor.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3852 | `regular-harbor.book` | 3 | 4 | 990 | 909、910、911、912 |
| 3853 | `trpg_regular_harbor_intro` | 3 | 0 | 990 | — |
| 3854 | `trpg_regular_harbor_listen` | 3 | 0 | 990 | — |
| 3855 | `trpg_regular_harbor_preparation` | 3 | 0 | 990 | — |
| 3856 | `trpg_regular_harbor_serving` | 3 | 0 | 990 | — |
| 3857 | `trpg_regular_harbor_epilogue` | 3 | 0 | 990 | — |
| 3858 | `trpg_regular_harbor_listen_success` | 3 | 1 | 991 | 913 |
| 3859 | `trpg_regular_harbor_listen_mixed` | 3 | 0 | 991 | — |
| 3860 | `trpg_regular_harbor_listen_trouble` | 3 | 0 | 991 | — |
| 3861 | `trpg_regular_harbor_prepare_success` | 3 | 0 | 991 | — |
| 3862 | `trpg_regular_harbor_prepare_mixed` | 3 | 0 | 991 | — |
| 3863 | `trpg_regular_harbor_prepare_trouble` | 3 | 0 | 991 | — |
| 3864 | `trpg_regular_harbor_serve_success` | 3 | 0 | 991 | — |
| 3865 | `trpg_regular_harbor_serve_mixed` | 3 | 0 | 991 | — |
| 3866 | `trpg_regular_harbor_serve_trouble` | 3 | 0 | 991 | — |
| 3867 | `trpg_regular_harbor_sugar_intro` | 3 | 0 | 991 | — |
| 3868 | `trpg_regular_harbor_sugar_catch` | 3 | 0 | 991 | — |
| 3869 | `trpg_regular_harbor_sugar_tilt` | 3 | 0 | 991 | — |
| 3870 | `trpg_regular_harbor_race_intro` | 3 | 0 | 991 | — |
| 3871 | `trpg_regular_harbor_race_cheer` | 3 | 0 | 991 | — |
| 3872 | `trpg_regular_harbor_race_finish` | 3 | 0 | 991 | — |
| 3873 | `trpg_regular_harbor_consult_adam` | 3 | 0 | 991 | — |
| 3874 | `trpg_regular_harbor_consult_adam_review` | 3 | 0 | 991 | — |
| 3875 | `trpg_regular_harbor_consult_tsumugi` | 3 | 0 | 991 | — |
| 3876 | `trpg_regular_harbor_consult_tsumugi_review` | 3 | 0 | 991 | — |
| 3877 | `trpg_regular_harbor_quiet_menu` | 3 | 0 | 991 | — |
| 3878 | `trpg_regular_harbor_quiet_window` | 3 | 1 | 992 | 914 |
| 3879 | `trpg_regular_harbor_quiet_bag` | 3 | 0 | 992 | — |
| 3880 | `trpg_regular_harbor_quiet_counter` | 3 | 0 | 992 | — |
| 3881 | `trpg_regular_harbor_quiet_cup` | 3 | 0 | 992 | — |
| 3882 | `trpg_regular_harbor_quiet_notebook` | 3 | 1 | 993 | 915 |
| 3883 | `trpg_regular_harbor_home_menu` | 3 | 0 | 993 | — |
| 3884 | `trpg_regular_harbor_home_window` | 3 | 0 | 993 | — |
| 3885 | `trpg_regular_harbor_home_bag` | 3 | 0 | 993 | — |
| 3886 | `trpg_regular_harbor_home_counter` | 3 | 0 | 993 | — |
| 3887 | `trpg_regular_harbor_home_cup` | 3 | 0 | 993 | — |
| 3888 | `trpg_regular_harbor_home_notebook` | 3 | 0 | 993 | — |
| 3889 | `trpg_regular_harbor_company_menu` | 3 | 0 | 993 | — |
| 3890 | `trpg_regular_harbor_company_window` | 3 | 0 | 993 | — |
| 3891 | `trpg_regular_harbor_company_bag` | 3 | 0 | 993 | — |
| 3892 | `trpg_regular_harbor_company_counter` | 3 | 0 | 993 | — |
| 3893 | `trpg_regular_harbor_company_cup` | 3 | 1 | 994 | 916 |
| 3894 | `trpg_regular_harbor_company_notebook` | 3 | 0 | 994 | — |
| 3895 | `trpg_regular_harbor_ending_rain` | 3 | 0 | 994 | — |
| 3896 | `trpg_regular_harbor_ending_home` | 3 | 0 | 994 | — |
| 3897 | `trpg_regular_harbor_ending_company` | 3 | 0 | 994 | — |
| 3898 | `trpg_regular_harbor_ending_discovery` | 3 | 1 | 995 | 917 |
| 3899 | `trpg_regular_harbor_choice_aroma_tea` | 3 | 0 | 995 | — |
| 3900 | `trpg_regular_harbor_choice_aroma_fruit` | 3 | 0 | 995 | — |
| 3901 | `trpg_regular_harbor_choice_aroma_spice` | 3 | 0 | 995 | — |
| 3902 | `trpg_regular_harbor_choice_seat_window` | 3 | 0 | 995 | — |
| 3903 | `trpg_regular_harbor_choice_seat_counter` | 3 | 0 | 995 | — |
| 3904 | `trpg_regular_harbor_choice_seat_shelf` | 3 | 0 | 995 | — |
| 3905 | `trpg_regular_harbor_choice_approach_quiet` | 3 | 0 | 995 | — |
| 3906 | `trpg_regular_harbor_choice_approach_memory` | 3 | 0 | 995 | — |
| 3907 | `trpg_regular_harbor_choice_approach_company` | 3 | 0 | 995 | — |
| 3908 | `trpg_regular_harbor_debrief_smooth` | 3 | 0 | 995 | — |
| 3909 | `trpg_regular_harbor_debrief_with_detour` | 3 | 0 | 995 | — |
| 3910 | `trpg_regular_harbor_declare_listen_talk` | 3 | 0 | 995 | — |
| 3911 | `trpg_regular_harbor_declare_listen_watch` | 3 | 0 | 995 | — |
| 3912 | `trpg_regular_harbor_declare_listen_serve` | 3 | 0 | 995 | — |
| 3913 | `trpg_regular_harbor_declare_prepare_self` | 3 | 0 | 995 | — |
| 3914 | `trpg_regular_harbor_declare_prepare_craft` | 3 | 0 | 995 | — |
| 3915 | `trpg_regular_harbor_declare_prepare_light` | 3 | 0 | 995 | — |
| 3916 | `trpg_regular_harbor_declare_serve_word` | 3 | 0 | 995 | — |
| 3917 | `trpg_regular_harbor_declare_serve_sketch` | 3 | 0 | 995 | — |
| 3918 | `trpg_regular_harbor_declare_serve_host` | 3 | 0 | 995 | — |
| 3919 | `trpg_regular_harbor_make_adam_adam_nico` | 3 | 0 | 995 | — |
| 3920 | `trpg_regular_harbor_make_adam_adam_pippin` | 3 | 0 | 995 | — |
| 3921 | `trpg_regular_harbor_make_tsumugi_tsumugi_luca` | 3 | 0 | 995 | — |
| 3922 | `trpg_regular_harbor_make_tsumugi_tsumugi_leaf` | 3 | 0 | 995 | — |
| 3923 | `trpg_regular_harbor_session_zero_open` | 3 | 0 | 995 | — |
| 3924 | `trpg_regular_harbor_session_zero_close` | 3 | 0 | 995 | — |
| 3925 | `trpg_regular_harbor_ask_quiet_journey` | 3 | 0 | 995 | — |
| 3926 | `trpg_regular_harbor_ask_quiet_usual` | 3 | 0 | 995 | — |
| 3927 | `trpg_regular_harbor_ask_quiet_today` | 3 | 0 | 995 | — |
| 3928 | `trpg_regular_harbor_ask_quiet_shop` | 3 | 0 | 995 | — |
| 3929 | `trpg_regular_harbor_ask_home_journey` | 3 | 0 | 995 | — |
| 3930 | `trpg_regular_harbor_ask_home_usual` | 3 | 0 | 995 | — |
| 3931 | `trpg_regular_harbor_ask_home_today` | 3 | 0 | 995 | — |
| 3932 | `trpg_regular_harbor_ask_home_shop` | 3 | 0 | 995 | — |
| 3933 | `trpg_regular_harbor_ask_company_journey` | 3 | 0 | 995 | — |
| 3934 | `trpg_regular_harbor_ask_company_usual` | 3 | 0 | 995 | — |
| 3935 | `trpg_regular_harbor_ask_company_today` | 3 | 0 | 995 | — |
| 3936 | `trpg_regular_harbor_ask_company_shop` | 3 | 0 | 995 | — |
| 3937 | `trpg_regular_harbor_discuss_quiet` | 3 | 0 | 995 | — |
| 3938 | `trpg_regular_harbor_discuss_home` | 3 | 1 | 996 | 918 |
| 3939 | `trpg_regular_harbor_discuss_company` | 3 | 0 | 996 | — |
| 3940 | `trpg_regular_harbor_twist_intro` | 3 | 0 | 996 | — |
| 3941 | `trpg_regular_harbor_choice_tactic_back` | 3 | 0 | 996 | — |
| 3942 | `trpg_regular_harbor_choice_tactic_mix` | 3 | 0 | 996 | — |
| 3943 | `trpg_regular_harbor_choice_tactic_dim` | 3 | 0 | 996 | — |
| 3944 | `trpg_regular_harbor_twist_success` | 3 | 0 | 996 | — |
| 3945 | `trpg_regular_harbor_twist_mixed` | 3 | 0 | 996 | — |
| 3946 | `trpg_regular_harbor_twist_trouble` | 3 | 0 | 996 | — |
| 3947 | `trpg_regular_harbor_declare_twist_talk` | 3 | 0 | 996 | — |
| 3948 | `trpg_regular_harbor_declare_twist_craft` | 3 | 0 | 996 | — |
| 3949 | `trpg_regular_harbor_declare_twist_watch` | 3 | 0 | 996 | — |

### `data/dialogue/trpg_regular_mail.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3950 | `regular-mail.book` | 3 | 6 | 1002 | 919、920、921、922、923、924 |
| 3951 | `trpg_regular_mail_session_zero_open` | 3 | 0 | 1002 | — |
| 3952 | `trpg_regular_mail_session_zero_close` | 3 | 0 | 1002 | — |
| 3953 | `trpg_regular_mail_intro` | 3 | 0 | 1002 | — |
| 3954 | `trpg_regular_mail_listen` | 3 | 0 | 1002 | — |
| 3955 | `trpg_regular_mail_listen_success` | 3 | 0 | 1002 | — |
| 3956 | `trpg_regular_mail_listen_mixed` | 3 | 1 | 1003 | 925 |
| 3957 | `trpg_regular_mail_listen_trouble` | 3 | 0 | 1003 | — |
| 3958 | `trpg_regular_mail_declare_listen_talk` | 3 | 0 | 1003 | — |
| 3959 | `trpg_regular_mail_declare_listen_look` | 3 | 0 | 1003 | — |
| 3960 | `trpg_regular_mail_declare_listen_greet` | 3 | 1 | 1004 | 926 |
| 3961 | `trpg_regular_mail_twist_intro` | 3 | 0 | 1004 | — |
| 3962 | `trpg_regular_mail_twist_success` | 3 | 0 | 1004 | — |
| 3963 | `trpg_regular_mail_twist_mixed` | 3 | 0 | 1004 | — |
| 3964 | `trpg_regular_mail_twist_trouble` | 3 | 0 | 1004 | — |
| 3965 | `trpg_regular_mail_declare_twist_dash` | 3 | 0 | 1004 | — |
| 3966 | `trpg_regular_mail_declare_twist_tools` | 3 | 0 | 1004 | — |
| 3967 | `trpg_regular_mail_declare_twist_speech` | 3 | 0 | 1004 | — |
| 3968 | `trpg_regular_mail_choice_tactic_smoke` | 3 | 0 | 1004 | — |
| 3969 | `trpg_regular_mail_choice_tactic_gardener` | 3 | 0 | 1004 | — |
| 3970 | `trpg_regular_mail_choice_tactic_ask` | 3 | 0 | 1004 | — |
| 3971 | `trpg_regular_mail_prepare_success` | 3 | 0 | 1004 | — |
| 3972 | `trpg_regular_mail_prepare_mixed` | 3 | 0 | 1004 | — |
| 3973 | `trpg_regular_mail_prepare_trouble` | 3 | 0 | 1004 | — |
| 3974 | `trpg_regular_mail_declare_prepare_self` | 3 | 0 | 1004 | — |
| 3975 | `trpg_regular_mail_declare_prepare_plan` | 3 | 0 | 1004 | — |
| 3976 | `trpg_regular_mail_declare_prepare_scout` | 3 | 0 | 1004 | — |
| 3977 | `trpg_regular_mail_serve_success` | 3 | 0 | 1004 | — |
| 3978 | `trpg_regular_mail_serve_mixed` | 3 | 0 | 1004 | — |
| 3979 | `trpg_regular_mail_serve_trouble` | 3 | 0 | 1004 | — |
| 3980 | `trpg_regular_mail_declare_serve_word` | 3 | 0 | 1004 | — |
| 3981 | `trpg_regular_mail_declare_serve_wait` | 3 | 0 | 1004 | — |
| 3982 | `trpg_regular_mail_declare_serve_speech` | 3 | 1 | 1005 | 927 |
| 3983 | `trpg_regular_mail_echo_intro` | 3 | 0 | 1005 | — |
| 3984 | `trpg_regular_mail_echo_night` | 3 | 0 | 1005 | — |
| 3985 | `trpg_regular_mail_echo_march` | 3 | 0 | 1005 | — |
| 3986 | `trpg_regular_mail_guard_intro` | 3 | 0 | 1005 | — |
| 3987 | `trpg_regular_mail_guard_salute` | 3 | 0 | 1005 | — |
| 3988 | `trpg_regular_mail_guard_password` | 3 | 0 | 1005 | — |
| 3989 | `trpg_regular_mail_consult_hiyori` | 3 | 0 | 1005 | — |
| 3990 | `trpg_regular_mail_consult_hiyori_review` | 3 | 0 | 1005 | — |
| 3991 | `trpg_regular_mail_consult_adam` | 3 | 0 | 1005 | — |
| 3992 | `trpg_regular_mail_consult_adam_review` | 3 | 0 | 1005 | — |
| 3993 | `trpg_regular_mail_discuss_stay` | 3 | 1 | 1006 | 928 |
| 3994 | `trpg_regular_mail_discuss_dream` | 3 | 1 | 1007 | 929 |
| 3995 | `trpg_regular_mail_discuss_name` | 3 | 0 | 1007 | — |
| 3996 | `trpg_regular_mail_preparation` | 3 | 0 | 1007 | — |
| 3997 | `trpg_regular_mail_serving` | 3 | 0 | 1007 | — |
| 3998 | `trpg_regular_mail_choice_aroma_rose` | 3 | 0 | 1007 | — |
| 3999 | `trpg_regular_mail_choice_aroma_lavender` | 3 | 0 | 1007 | — |
| 4000 | `trpg_regular_mail_choice_aroma_honey` | 3 | 0 | 1007 | — |
| 4001 | `trpg_regular_mail_choice_place_pillow` | 3 | 0 | 1007 | — |
| 4002 | `trpg_regular_mail_choice_place_window` | 3 | 0 | 1007 | — |
| 4003 | `trpg_regular_mail_choice_place_hall` | 3 | 0 | 1007 | — |
| 4004 | `trpg_regular_mail_choice_call_name` | 3 | 0 | 1007 | — |
| 4005 | `trpg_regular_mail_choice_call_morning` | 3 | 0 | 1007 | — |
| 4006 | `trpg_regular_mail_choice_call_wait` | 3 | 0 | 1007 | — |
| 4007 | `trpg_regular_mail_ask_stay_night` | 3 | 0 | 1007 | — |
| 4008 | `trpg_regular_mail_ask_stay_princess` | 3 | 0 | 1007 | — |
| 4009 | `trpg_regular_mail_ask_stay_thorns` | 3 | 0 | 1007 | — |
| 4010 | `trpg_regular_mail_ask_stay_rose` | 3 | 1 | 1008 | 930 |
| 4011 | `trpg_regular_mail_ask_dream_night` | 3 | 0 | 1008 | — |
| 4012 | `trpg_regular_mail_ask_dream_princess` | 3 | 0 | 1008 | — |
| 4013 | `trpg_regular_mail_ask_dream_thorns` | 3 | 0 | 1008 | — |
| 4014 | `trpg_regular_mail_ask_dream_rose` | 3 | 0 | 1008 | — |
| 4015 | `trpg_regular_mail_ask_name_night` | 3 | 2 | 1010 | 931、932 |
| 4016 | `trpg_regular_mail_ask_name_princess` | 3 | 0 | 1010 | — |
| 4017 | `trpg_regular_mail_ask_name_thorns` | 3 | 0 | 1010 | — |
| 4018 | `trpg_regular_mail_ask_name_rose` | 3 | 0 | 1010 | — |
| 4019 | `trpg_regular_mail_stay_gate` | 3 | 0 | 1010 | — |
| 4020 | `trpg_regular_mail_stay_hall` | 3 | 0 | 1010 | — |
| 4021 | `trpg_regular_mail_stay_tower` | 3 | 0 | 1010 | — |
| 4022 | `trpg_regular_mail_stay_garden` | 3 | 0 | 1010 | — |
| 4023 | `trpg_regular_mail_stay_kitchen` | 3 | 0 | 1010 | — |
| 4024 | `trpg_regular_mail_stay_bedroom` | 3 | 0 | 1010 | — |
| 4025 | `trpg_regular_mail_dream_gate` | 3 | 1 | 1011 | 933 |
| 4026 | `trpg_regular_mail_dream_hall` | 3 | 1 | 1012 | 934 |
| 4027 | `trpg_regular_mail_dream_tower` | 3 | 0 | 1012 | — |
| 4028 | `trpg_regular_mail_dream_garden` | 3 | 0 | 1012 | — |
| 4029 | `trpg_regular_mail_dream_kitchen` | 3 | 1 | 1013 | 935 |
| 4030 | `trpg_regular_mail_dream_bedroom` | 3 | 0 | 1013 | — |
| 4031 | `trpg_regular_mail_name_gate` | 3 | 0 | 1013 | — |
| 4032 | `trpg_regular_mail_name_hall` | 3 | 0 | 1013 | — |
| 4033 | `trpg_regular_mail_name_tower` | 3 | 0 | 1013 | — |
| 4034 | `trpg_regular_mail_name_garden` | 3 | 0 | 1013 | — |
| 4035 | `trpg_regular_mail_name_kitchen` | 3 | 0 | 1013 | — |
| 4036 | `trpg_regular_mail_name_bedroom` | 3 | 0 | 1013 | — |
| 4037 | `trpg_regular_mail_ending_morning` | 3 | 0 | 1013 | — |
| 4038 | `trpg_regular_mail_ending_garden` | 3 | 2 | 1015 | 936、937 |
| 4039 | `trpg_regular_mail_ending_name` | 3 | 2 | 1017 | 938、939 |
| 4040 | `trpg_regular_mail_ending_together` | 3 | 0 | 1017 | — |
| 4041 | `trpg_regular_mail_debrief_smooth` | 3 | 0 | 1017 | — |
| 4042 | `trpg_regular_mail_debrief_with_detour` | 3 | 0 | 1017 | — |
| 4043 | `trpg_regular_mail_epilogue` | 3 | 0 | 1017 | — |
| 4044 | `trpg_regular_mail_make_regulara_regulara_mira` | 3 | 0 | 1017 | — |
| 4045 | `trpg_regular_mail_make_regulara_regulara_dahlia` | 3 | 0 | 1017 | — |
| 4046 | `trpg_regular_mail_make_regularb_regularb_lucien` | 3 | 0 | 1017 | — |
| 4047 | `trpg_regular_mail_make_regularb_regularb_galahad` | 3 | 0 | 1017 | — |

### `data/dialogue/trpg_shark.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4048 | `shark-last-order.book` | 3 | 3 | 1020 | 940、941、942 |
| 4049 | `trpg_shark_intro` | 3 | 0 | 1020 | — |
| 4050 | `trpg_shark_listen` | 3 | 0 | 1020 | — |
| 4051 | `trpg_shark_listen_success` | 3 | 0 | 1020 | — |
| 4052 | `trpg_shark_listen_mixed` | 3 | 0 | 1020 | — |
| 4053 | `trpg_shark_listen_trouble` | 3 | 0 | 1020 | — |
| 4054 | `trpg_shark_prepare_success` | 3 | 0 | 1020 | — |
| 4055 | `trpg_shark_prepare_mixed` | 3 | 0 | 1020 | — |
| 4056 | `trpg_shark_prepare_trouble` | 3 | 0 | 1020 | — |
| 4057 | `trpg_shark_serve_success` | 3 | 0 | 1020 | — |
| 4058 | `trpg_shark_serve_mixed` | 3 | 0 | 1020 | — |
| 4059 | `trpg_shark_serve_trouble` | 3 | 0 | 1020 | — |
| 4060 | `trpg_shark_bill_intro` | 3 | 0 | 1020 | — |
| 4061 | `trpg_shark_bill_count` | 3 | 0 | 1020 | — |
| 4062 | `trpg_shark_bill_order` | 3 | 0 | 1020 | — |
| 4063 | `trpg_shark_trailer_intro` | 4 | 1 | 1021 | 943 |
| 4064 | `trpg_shark_trailer_wave` | 3 | 0 | 1021 | — |
| 4065 | `trpg_shark_trailer_line` | 3 | 0 | 1021 | — |
| 4066 | `trpg_shark_consult_hiyori` | 3 | 0 | 1021 | — |
| 4067 | `trpg_shark_consult_hiyori_review` | 3 | 0 | 1021 | — |
| 4068 | `trpg_shark_consult_tsumugi` | 3 | 0 | 1021 | — |
| 4069 | `trpg_shark_consult_tsumugi_review` | 3 | 0 | 1021 | — |
| 4070 | `trpg_shark_preparation` | 3 | 0 | 1021 | — |
| 4071 | `trpg_shark_serving` | 3 | 0 | 1021 | — |
| 4072 | `trpg_shark_epilogue` | 3 | 0 | 1021 | — |
| 4073 | `trpg_shark_clue_scent_radio` | 3 | 1 | 1022 | 944 |
| 4074 | `trpg_shark_clue_scent_leaves` | 3 | 0 | 1022 | — |
| 4075 | `trpg_shark_clue_scent_fan` | 3 | 0 | 1022 | — |
| 4076 | `trpg_shark_clue_scent_lamp` | 3 | 0 | 1022 | — |
| 4077 | `trpg_shark_clue_scent_rope` | 3 | 0 | 1022 | — |
| 4078 | `trpg_shark_clue_scent_chart` | 3 | 1 | 1023 | 945 |
| 4079 | `trpg_shark_clue_vibration_radio` | 3 | 1 | 1024 | 946 |
| 4080 | `trpg_shark_clue_vibration_leaves` | 3 | 0 | 1024 | — |
| 4081 | `trpg_shark_clue_vibration_fan` | 3 | 0 | 1024 | — |
| 4082 | `trpg_shark_clue_vibration_lamp` | 3 | 0 | 1024 | — |
| 4083 | `trpg_shark_clue_vibration_rope` | 3 | 1 | 1025 | 947 |
| 4084 | `trpg_shark_clue_vibration_chart` | 3 | 0 | 1025 | — |
| 4085 | `trpg_shark_clue_light_radio` | 3 | 0 | 1025 | — |
| 4086 | `trpg_shark_clue_light_leaves` | 3 | 0 | 1025 | — |
| 4087 | `trpg_shark_clue_light_fan` | 3 | 1 | 1026 | 948 |
| 4088 | `trpg_shark_clue_light_lamp` | 3 | 0 | 1026 | — |
| 4089 | `trpg_shark_clue_light_rope` | 3 | 0 | 1026 | — |
| 4090 | `trpg_shark_clue_light_chart` | 3 | 0 | 1026 | — |
| 4091 | `trpg_shark_choice_tool_citrus` | 3 | 0 | 1026 | — |
| 4092 | `trpg_shark_choice_tool_sealed` | 3 | 0 | 1026 | — |
| 4093 | `trpg_shark_choice_tool_beacon` | 3 | 0 | 1026 | — |
| 4094 | `trpg_shark_choice_route_pier` | 3 | 0 | 1026 | — |
| 4095 | `trpg_shark_choice_route_roof` | 3 | 0 | 1026 | — |
| 4096 | `trpg_shark_choice_route_channel` | 3 | 0 | 1026 | — |
| 4097 | `trpg_shark_choice_finale_lure` | 3 | 0 | 1026 | — |
| 4098 | `trpg_shark_choice_finale_silence` | 3 | 0 | 1026 | — |
| 4099 | `trpg_shark_choice_finale_signal` | 3 | 0 | 1026 | — |
| 4100 | `trpg_shark_ending_last-order` | 3 | 0 | 1026 | — |
| 4101 | `trpg_shark_ending_quiet-escape` | 3 | 0 | 1026 | — |
| 4102 | `trpg_shark_ending_premiere` | 3 | 1 | 1027 | 949 |
| 4103 | `trpg_shark_ending_sequel` | 3 | 0 | 1027 | — |
| 4104 | `trpg_shark_debrief_smooth` | 3 | 0 | 1027 | — |
| 4105 | `trpg_shark_debrief_with_detour` | 3 | 0 | 1027 | — |
| 4106 | `trpg_shark_declare_listen_window` | 3 | 0 | 1027 | — |
| 4107 | `trpg_shark_declare_listen_scan` | 3 | 0 | 1027 | — |
| 4108 | `trpg_shark_declare_listen_lamp` | 3 | 0 | 1027 | — |
| 4109 | `trpg_shark_declare_prepare_rig` | 3 | 0 | 1027 | — |
| 4110 | `trpg_shark_declare_prepare_kit` | 3 | 0 | 1027 | — |
| 4111 | `trpg_shark_declare_prepare_wire` | 3 | 0 | 1027 | — |
| 4112 | `trpg_shark_declare_serve_dash` | 3 | 0 | 1027 | — |
| 4113 | `trpg_shark_declare_serve_lead` | 3 | 0 | 1027 | — |
| 4114 | `trpg_shark_declare_serve_read` | 3 | 0 | 1027 | — |
| 4115 | `trpg_shark_make_hiyori_hiyori_otto` | 3 | 0 | 1027 | — |
| 4116 | `trpg_shark_aside_hiyori_hiyori_otto` | 3 | 0 | 1027 | — |
| 4117 | `trpg_shark_after_hiyori_hiyori_otto` | 3 | 0 | 1027 | — |
| 4118 | `trpg_shark_make_hiyori_hiyori_midori` | 3 | 0 | 1027 | — |
| 4119 | `trpg_shark_make_hiyori_adam_otto` | 3 | 0 | 1027 | — |
| 4120 | `trpg_shark_aside_hiyori_adam_otto` | 3 | 0 | 1027 | — |
| 4121 | `trpg_shark_after_hiyori_adam_otto` | 3 | 0 | 1027 | — |
| 4122 | `trpg_shark_make_hiyori_adam_mackin` | 3 | 0 | 1027 | — |
| 4123 | `trpg_shark_make_tsumugi_tsumugi_sera` | 3 | 0 | 1027 | — |
| 4124 | `trpg_shark_make_tsumugi_tsumugi_noa` | 3 | 0 | 1027 | — |
| 4125 | `trpg_shark_session_zero_open` | 3 | 0 | 1027 | — |
| 4126 | `trpg_shark_session_zero_close` | 3 | 0 | 1027 | — |
| 4127 | `trpg_shark_ask_scent_sighting` | 3 | 0 | 1027 | — |
| 4128 | `trpg_shark_ask_scent_before` | 3 | 1 | 1028 | 950 |
| 4129 | `trpg_shark_ask_scent_rumor` | 3 | 0 | 1028 | — |
| 4130 | `trpg_shark_ask_scent_rescue` | 3 | 0 | 1028 | — |
| 4131 | `trpg_shark_ask_vibration_sighting` | 3 | 0 | 1028 | — |
| 4132 | `trpg_shark_ask_vibration_before` | 3 | 0 | 1028 | — |
| 4133 | `trpg_shark_ask_vibration_rumor` | 3 | 0 | 1028 | — |
| 4134 | `trpg_shark_ask_vibration_rescue` | 3 | 0 | 1028 | — |
| 4135 | `trpg_shark_ask_light_sighting` | 3 | 0 | 1028 | — |
| 4136 | `trpg_shark_ask_light_before` | 3 | 3 | 1031 | 951、952、953 |
| 4137 | `trpg_shark_ask_light_rumor` | 3 | 0 | 1031 | — |
| 4138 | `trpg_shark_ask_light_rescue` | 3 | 0 | 1031 | — |
| 4139 | `trpg_shark_discuss_scent` | 3 | 1 | 1032 | 954 |
| 4140 | `trpg_shark_discuss_vibration` | 3 | 0 | 1032 | — |
| 4141 | `trpg_shark_discuss_light` | 3 | 0 | 1032 | — |
| 4142 | `trpg_shark_twist_intro` | 3 | 0 | 1032 | — |
| 4143 | `trpg_shark_choice_tactic_bucket` | 3 | 1 | 1033 | 955 |
| 4144 | `trpg_shark_choice_tactic_furniture` | 3 | 0 | 1033 | — |
| 4145 | `trpg_shark_choice_tactic_radio` | 3 | 0 | 1033 | — |
| 4146 | `trpg_shark_twist_success` | 3 | 0 | 1033 | — |
| 4147 | `trpg_shark_twist_mixed` | 3 | 0 | 1033 | — |
| 4148 | `trpg_shark_twist_trouble` | 3 | 0 | 1033 | — |
| 4149 | `trpg_shark_declare_twist_lead` | 3 | 0 | 1033 | — |
| 4150 | `trpg_shark_declare_twist_patch` | 3 | 0 | 1033 | — |
| 4151 | `trpg_shark_declare_twist_listen` | 3 | 0 | 1033 | — |
| 4152 | `trpg_shark_make_hiyori_hiyori_otto_regulara` | 3 | 0 | 1033 | — |
| 4153 | `trpg_shark_make_hiyori_hiyori_midori_regulara` | 3 | 0 | 1033 | — |
| 4154 | `trpg_shark_make_tsumugi_tsumugi_sera_regularb` | 3 | 0 | 1033 | — |
| 4155 | `trpg_shark_make_tsumugi_tsumugi_noa_regularb` | 3 | 0 | 1033 | — |
| 4156 | `trpg_shark_setup_bucket` | 3 | 0 | 1033 | — |
| 4157 | `trpg_shark_setup_furniture` | 3 | 0 | 1033 | — |
| 4158 | `trpg_shark_setup_radio` | 3 | 0 | 1033 | — |

### `data/dialogue/trpg_shark_island.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4159 | `shark-island.book` | 3 | 2 | 1035 | 956、957 |
| 4160 | `trpg_shark_island_intro` | 3 | 0 | 1035 | — |
| 4161 | `trpg_shark_island_listen` | 3 | 0 | 1035 | — |
| 4162 | `trpg_shark_island_listen_success` | 3 | 0 | 1035 | — |
| 4163 | `trpg_shark_island_listen_mixed` | 3 | 0 | 1035 | — |
| 4164 | `trpg_shark_island_listen_trouble` | 3 | 0 | 1035 | — |
| 4165 | `trpg_shark_island_twist_intro` | 3 | 0 | 1035 | — |
| 4166 | `trpg_shark_island_twist_success` | 3 | 0 | 1035 | — |
| 4167 | `trpg_shark_island_twist_mixed` | 3 | 0 | 1035 | — |
| 4168 | `trpg_shark_island_twist_trouble` | 3 | 1 | 1036 | 958 |
| 4169 | `trpg_shark_island_prepare_success` | 3 | 0 | 1036 | — |
| 4170 | `trpg_shark_island_prepare_mixed` | 3 | 0 | 1036 | — |
| 4171 | `trpg_shark_island_prepare_trouble` | 3 | 0 | 1036 | — |
| 4172 | `trpg_shark_island_serve_success` | 3 | 0 | 1036 | — |
| 4173 | `trpg_shark_island_serve_mixed` | 3 | 0 | 1036 | — |
| 4174 | `trpg_shark_island_serve_trouble` | 3 | 0 | 1036 | — |
| 4175 | `trpg_shark_island_consult_hiyori` | 3 | 0 | 1036 | — |
| 4176 | `trpg_shark_island_consult_adam` | 3 | 0 | 1036 | — |
| 4177 | `trpg_shark_island_preparation` | 3 | 0 | 1036 | — |
| 4178 | `trpg_shark_island_serving` | 3 | 0 | 1036 | — |
| 4179 | `trpg_shark_island_epilogue` | 3 | 1 | 1037 | 959 |
| 4180 | `trpg_shark_island_debrief_smooth` | 3 | 0 | 1037 | — |
| 4181 | `trpg_shark_island_debrief_with_detour` | 3 | 0 | 1037 | — |
| 4182 | `trpg_shark_island_declare_listen_lamp` | 3 | 0 | 1037 | — |
| 4183 | `trpg_shark_island_declare_listen_back` | 3 | 0 | 1037 | — |
| 4184 | `trpg_shark_island_declare_listen_toast` | 3 | 0 | 1037 | — |
| 4185 | `trpg_shark_island_declare_twist_helm` | 3 | 0 | 1037 | — |
| 4186 | `trpg_shark_island_declare_twist_knot` | 3 | 0 | 1037 | — |
| 4187 | `trpg_shark_island_declare_twist_call` | 3 | 0 | 1037 | — |
| 4188 | `trpg_shark_island_declare_prepare_haul` | 3 | 0 | 1037 | — |
| 4189 | `trpg_shark_island_declare_prepare_pack` | 3 | 0 | 1037 | — |
| 4190 | `trpg_shark_island_declare_prepare_pulley` | 3 | 0 | 1037 | — |
| 4191 | `trpg_shark_island_declare_serve_step` | 3 | 1 | 1038 | 960 |
| 4192 | `trpg_shark_island_declare_serve_speech` | 3 | 1 | 1039 | 961 |
| 4193 | `trpg_shark_island_declare_serve_watch` | 3 | 0 | 1039 | — |
| 4194 | `trpg_shark_island_make_hiyori_hiyori_ruri` | 3 | 0 | 1039 | — |
| 4195 | `trpg_shark_island_aside_hiyori_hiyori_ruri` | 3 | 0 | 1039 | — |
| 4196 | `trpg_shark_island_after_hiyori_hiyori_ruri` | 3 | 0 | 1039 | — |
| 4197 | `trpg_shark_island_make_hiyori_hiyori_nerine` | 3 | 0 | 1039 | — |
| 4198 | `trpg_shark_island_make_adam_adam_doran` | 3 | 0 | 1039 | — |
| 4199 | `trpg_shark_island_aside_adam_adam_doran` | 3 | 1 | 1040 | 962 |
| 4200 | `trpg_shark_island_after_adam_adam_doran` | 3 | 0 | 1040 | — |
| 4201 | `trpg_shark_island_make_adam_adam_jiruba` | 3 | 0 | 1040 | — |
| 4202 | `trpg_shark_island_session_zero_open` | 3 | 1 | 1041 | 963 |
| 4203 | `trpg_shark_island_session_zero_close` | 3 | 0 | 1041 | — |
| 4204 | `trpg_shark_island_clue_crown_map` | 3 | 1 | 1042 | 964 |
| 4205 | `trpg_shark_island_clue_crown_pedestal` | 3 | 1 | 1043 | 965 |
| 4206 | `trpg_shark_island_clue_crown_graffiti` | 3 | 0 | 1043 | — |
| 4207 | `trpg_shark_island_clue_crown_water` | 3 | 0 | 1043 | — |
| 4208 | `trpg_shark_island_clue_crown_anchor` | 3 | 0 | 1043 | — |
| 4209 | `trpg_shark_island_clue_crown_footprints` | 3 | 1 | 1044 | 966 |
| 4210 | `trpg_shark_island_ask_crown_voyage` | 3 | 0 | 1044 | — |
| 4211 | `trpg_shark_island_ask_crown_king` | 3 | 0 | 1044 | — |
| 4212 | `trpg_shark_island_ask_crown_chest` | 3 | 0 | 1044 | — |
| 4213 | `trpg_shark_island_ask_crown_landing` | 3 | 0 | 1044 | — |
| 4214 | `trpg_shark_island_clue_song_map` | 3 | 0 | 1044 | — |
| 4215 | `trpg_shark_island_clue_song_pedestal` | 3 | 0 | 1044 | — |
| 4216 | `trpg_shark_island_clue_song_graffiti` | 3 | 1 | 1045 | 967 |
| 4217 | `trpg_shark_island_clue_song_water` | 3 | 0 | 1045 | — |
| 4218 | `trpg_shark_island_clue_song_anchor` | 3 | 0 | 1045 | — |
| 4219 | `trpg_shark_island_clue_song_footprints` | 3 | 0 | 1045 | — |
| 4220 | `trpg_shark_island_ask_song_voyage` | 3 | 0 | 1045 | — |
| 4221 | `trpg_shark_island_ask_song_king` | 3 | 0 | 1045 | — |
| 4222 | `trpg_shark_island_ask_song_chest` | 3 | 0 | 1045 | — |
| 4223 | `trpg_shark_island_ask_song_landing` | 3 | 0 | 1045 | — |
| 4224 | `trpg_shark_island_clue_nap_map` | 3 | 0 | 1045 | — |
| 4225 | `trpg_shark_island_clue_nap_pedestal` | 3 | 0 | 1045 | — |
| 4226 | `trpg_shark_island_clue_nap_graffiti` | 3 | 0 | 1045 | — |
| 4227 | `trpg_shark_island_clue_nap_water` | 3 | 0 | 1045 | — |
| 4228 | `trpg_shark_island_clue_nap_anchor` | 3 | 0 | 1045 | — |
| 4229 | `trpg_shark_island_clue_nap_footprints` | 3 | 0 | 1045 | — |
| 4230 | `trpg_shark_island_ask_nap_voyage` | 3 | 0 | 1045 | — |
| 4231 | `trpg_shark_island_ask_nap_king` | 3 | 0 | 1045 | — |
| 4232 | `trpg_shark_island_ask_nap_chest` | 3 | 0 | 1045 | — |
| 4233 | `trpg_shark_island_ask_nap_landing` | 3 | 0 | 1045 | — |
| 4234 | `trpg_shark_island_choice_gear_anchor_net` | 3 | 0 | 1045 | — |
| 4235 | `trpg_shark_island_choice_gear_drum_flute` | 3 | 1 | 1046 | 968 |
| 4236 | `trpg_shark_island_choice_gear_canvas` | 3 | 0 | 1046 | — |
| 4237 | `trpg_shark_island_choice_landing_north_rocks` | 3 | 0 | 1046 | — |
| 4238 | `trpg_shark_island_choice_landing_beach` | 3 | 0 | 1046 | — |
| 4239 | `trpg_shark_island_choice_landing_cave` | 3 | 0 | 1046 | — |
| 4240 | `trpg_shark_island_choice_offer_return` | 3 | 0 | 1046 | — |
| 4241 | `trpg_shark_island_choice_offer_sing` | 3 | 0 | 1046 | — |
| 4242 | `trpg_shark_island_choice_offer_leave` | 3 | 0 | 1046 | — |
| 4243 | `trpg_shark_island_choice_tactic_furl` | 3 | 0 | 1046 | — |
| 4244 | `trpg_shark_island_choice_tactic_shelter` | 3 | 0 | 1046 | — |
| 4245 | `trpg_shark_island_choice_tactic_moor` | 3 | 0 | 1046 | — |
| 4246 | `trpg_shark_island_discuss_crown` | 3 | 0 | 1046 | — |
| 4247 | `trpg_shark_island_discuss_song` | 3 | 0 | 1046 | — |
| 4248 | `trpg_shark_island_discuss_nap` | 3 | 0 | 1046 | — |
| 4249 | `trpg_shark_island_ending_crown-breeze` | 3 | 0 | 1046 | — |
| 4250 | `trpg_shark_island_ending_cove-song` | 3 | 0 | 1046 | — |
| 4251 | `trpg_shark_island_ending_quiet-cove` | 3 | 0 | 1046 | — |
| 4252 | `trpg_shark_island_ending_voyage` | 3 | 0 | 1046 | — |

### `data/dialogue/trpg_smoke_robot.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4253 | `smoke-robot.book` | 3 | 8 | 1054 | 969、970、971、972、973、974、975、976 |
| 4254 | `trpg_smoke_robot_intro` | 3 | 0 | 1054 | — |
| 4255 | `trpg_smoke_robot_listen` | 3 | 1 | 1055 | 977 |
| 4256 | `trpg_smoke_robot_listen_success` | 3 | 0 | 1055 | — |
| 4257 | `trpg_smoke_robot_listen_mixed` | 3 | 0 | 1055 | — |
| 4258 | `trpg_smoke_robot_listen_trouble` | 3 | 0 | 1055 | — |
| 4259 | `trpg_smoke_robot_prepare_success` | 3 | 0 | 1055 | — |
| 4260 | `trpg_smoke_robot_prepare_mixed` | 3 | 0 | 1055 | — |
| 4261 | `trpg_smoke_robot_prepare_trouble` | 3 | 0 | 1055 | — |
| 4262 | `trpg_smoke_robot_serve_success` | 3 | 0 | 1055 | — |
| 4263 | `trpg_smoke_robot_serve_mixed` | 3 | 0 | 1055 | — |
| 4264 | `trpg_smoke_robot_serve_trouble` | 3 | 0 | 1055 | — |
| 4265 | `trpg_smoke_robot_consult_adam` | 3 | 0 | 1055 | — |
| 4266 | `trpg_smoke_robot_consult_tsumugi` | 3 | 0 | 1055 | — |
| 4267 | `trpg_smoke_robot_preparation` | 3 | 0 | 1055 | — |
| 4268 | `trpg_smoke_robot_serving` | 3 | 0 | 1055 | — |
| 4269 | `trpg_smoke_robot_epilogue` | 3 | 1 | 1056 | 978 |
| 4270 | `trpg_smoke_robot_debrief_smooth` | 3 | 0 | 1056 | — |
| 4271 | `trpg_smoke_robot_debrief_with_detour` | 3 | 0 | 1056 | — |
| 4272 | `trpg_smoke_robot_clue_maker_bench` | 3 | 0 | 1056 | — |
| 4273 | `trpg_smoke_robot_clue_maker_window` | 3 | 0 | 1056 | — |
| 4274 | `trpg_smoke_robot_clue_maker_storage` | 3 | 0 | 1056 | — |
| 4275 | `trpg_smoke_robot_clue_maker_comms` | 3 | 0 | 1056 | — |
| 4276 | `trpg_smoke_robot_clue_maker_memo` | 3 | 0 | 1056 | — |
| 4277 | `trpg_smoke_robot_clue_maker_pile` | 3 | 0 | 1056 | — |
| 4278 | `trpg_smoke_robot_ask_maker_since` | 3 | 0 | 1056 | — |
| 4279 | `trpg_smoke_robot_ask_maker_route` | 3 | 0 | 1056 | — |
| 4280 | `trpg_smoke_robot_ask_maker_origin` | 3 | 0 | 1056 | — |
| 4281 | `trpg_smoke_robot_ask_maker_beep` | 3 | 0 | 1056 | — |
| 4282 | `trpg_smoke_robot_clue_earth_bench` | 3 | 2 | 1058 | 979、980 |
| 4283 | `trpg_smoke_robot_clue_earth_window` | 3 | 0 | 1058 | — |
| 4284 | `trpg_smoke_robot_clue_earth_storage` | 3 | 0 | 1058 | — |
| 4285 | `trpg_smoke_robot_clue_earth_comms` | 3 | 1 | 1059 | 981 |
| 4286 | `trpg_smoke_robot_clue_earth_memo` | 3 | 0 | 1059 | — |
| 4287 | `trpg_smoke_robot_clue_earth_pile` | 3 | 0 | 1059 | — |
| 4288 | `trpg_smoke_robot_ask_earth_since` | 3 | 0 | 1059 | — |
| 4289 | `trpg_smoke_robot_ask_earth_route` | 3 | 0 | 1059 | — |
| 4290 | `trpg_smoke_robot_ask_earth_origin` | 3 | 0 | 1059 | — |
| 4291 | `trpg_smoke_robot_ask_earth_beep` | 3 | 0 | 1059 | — |
| 4292 | `trpg_smoke_robot_clue_friend_bench` | 3 | 0 | 1059 | — |
| 4293 | `trpg_smoke_robot_clue_friend_window` | 3 | 0 | 1059 | — |
| 4294 | `trpg_smoke_robot_clue_friend_storage` | 3 | 0 | 1059 | — |
| 4295 | `trpg_smoke_robot_clue_friend_comms` | 3 | 0 | 1059 | — |
| 4296 | `trpg_smoke_robot_clue_friend_memo` | 3 | 0 | 1059 | — |
| 4297 | `trpg_smoke_robot_clue_friend_pile` | 3 | 0 | 1059 | — |
| 4298 | `trpg_smoke_robot_ask_friend_since` | 3 | 1 | 1060 | 982 |
| 4299 | `trpg_smoke_robot_ask_friend_route` | 3 | 0 | 1060 | — |
| 4300 | `trpg_smoke_robot_ask_friend_origin` | 3 | 0 | 1060 | — |
| 4301 | `trpg_smoke_robot_ask_friend_beep` | 3 | 0 | 1060 | — |
| 4302 | `trpg_smoke_robot_choice_part_wheel` | 3 | 0 | 1060 | — |
| 4303 | `trpg_smoke_robot_choice_part_chip` | 3 | 0 | 1060 | — |
| 4304 | `trpg_smoke_robot_choice_part_light` | 3 | 0 | 1060 | — |
| 4305 | `trpg_smoke_robot_choice_flavor_citrus` | 3 | 0 | 1060 | — |
| 4306 | `trpg_smoke_robot_choice_flavor_forest` | 3 | 0 | 1060 | — |
| 4307 | `trpg_smoke_robot_choice_flavor_tea` | 3 | 0 | 1060 | — |
| 4308 | `trpg_smoke_robot_choice_gift_voice` | 3 | 0 | 1060 | — |
| 4309 | `trpg_smoke_robot_choice_gift_photo` | 3 | 0 | 1060 | — |
| 4310 | `trpg_smoke_robot_choice_gift_key` | 3 | 0 | 1060 | — |
| 4311 | `trpg_smoke_robot_choice_tactic_bulkhead` | 3 | 0 | 1060 | — |
| 4312 | `trpg_smoke_robot_choice_tactic_carry` | 3 | 0 | 1060 | — |
| 4313 | `trpg_smoke_robot_choice_tactic_course` | 3 | 0 | 1060 | — |
| 4314 | `trpg_smoke_robot_ending_engineer` | 3 | 2 | 1062 | 983、984 |
| 4315 | `trpg_smoke_robot_ending_blue-window` | 3 | 1 | 1063 | 985 |
| 4316 | `trpg_smoke_robot_ending_two-beeps` | 3 | 1 | 1064 | 986 |
| 4317 | `trpg_smoke_robot_ending_new-crew` | 3 | 0 | 1064 | — |
| 4318 | `trpg_smoke_robot_discuss_maker` | 3 | 0 | 1064 | — |
| 4319 | `trpg_smoke_robot_discuss_earth` | 3 | 0 | 1064 | — |
| 4320 | `trpg_smoke_robot_discuss_friend` | 3 | 0 | 1064 | — |
| 4321 | `trpg_smoke_robot_twist_intro` | 3 | 0 | 1064 | — |
| 4322 | `trpg_smoke_robot_twist_success` | 3 | 0 | 1064 | — |
| 4323 | `trpg_smoke_robot_twist_mixed` | 3 | 0 | 1064 | — |
| 4324 | `trpg_smoke_robot_twist_trouble` | 3 | 0 | 1064 | — |
| 4325 | `trpg_smoke_robot_declare_listen_talk` | 3 | 0 | 1064 | — |
| 4326 | `trpg_smoke_robot_declare_listen_cheer` | 3 | 0 | 1064 | — |
| 4327 | `trpg_smoke_robot_declare_listen_sketch` | 3 | 0 | 1064 | — |
| 4328 | `trpg_smoke_robot_declare_twist_lead` | 3 | 1 | 1065 | 987 |
| 4329 | `trpg_smoke_robot_declare_twist_panel` | 3 | 0 | 1065 | — |
| 4330 | `trpg_smoke_robot_declare_twist_read` | 3 | 0 | 1065 | — |
| 4331 | `trpg_smoke_robot_declare_prepare_fix` | 3 | 0 | 1065 | — |
| 4332 | `trpg_smoke_robot_declare_prepare_blend` | 3 | 0 | 1065 | — |
| 4333 | `trpg_smoke_robot_declare_prepare_watch` | 3 | 0 | 1065 | — |
| 4334 | `trpg_smoke_robot_declare_serve_word` | 3 | 0 | 1065 | — |
| 4335 | `trpg_smoke_robot_declare_serve_picture` | 3 | 0 | 1065 | — |
| 4336 | `trpg_smoke_robot_declare_serve_speech` | 3 | 0 | 1065 | — |
| 4337 | `trpg_smoke_robot_make_adam_adam_nova` | 3 | 0 | 1065 | — |
| 4338 | `trpg_smoke_robot_aside_adam_adam_nova` | 3 | 0 | 1065 | — |
| 4339 | `trpg_smoke_robot_after_adam_adam_nova` | 3 | 0 | 1065 | — |
| 4340 | `trpg_smoke_robot_make_adam_adam_cosmo` | 3 | 0 | 1065 | — |
| 4341 | `trpg_smoke_robot_make_tsumugi_tsumugi_luna` | 3 | 0 | 1065 | — |
| 4342 | `trpg_smoke_robot_make_tsumugi_tsumugi_ivy` | 3 | 0 | 1065 | — |
| 4343 | `trpg_smoke_robot_session_zero_open` | 3 | 0 | 1065 | — |
| 4344 | `trpg_smoke_robot_session_zero_close` | 3 | 0 | 1065 | — |

### `data/dialogue/trpg_stage_ghost.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4345 | `stage-ghost.book` | 3 | 5 | 1070 | 988、989、990、991、992 |
| 4346 | `trpg_stage_ghost_session_zero_open` | 3 | 0 | 1070 | — |
| 4347 | `trpg_stage_ghost_session_zero_close` | 3 | 0 | 1070 | — |
| 4348 | `trpg_stage_ghost_make_hiyori_hiyori_mirei` | 3 | 0 | 1070 | — |
| 4349 | `trpg_stage_ghost_aside_hiyori_hiyori_mirei` | 3 | 0 | 1070 | — |
| 4350 | `trpg_stage_ghost_after_hiyori_hiyori_mirei` | 3 | 0 | 1070 | — |
| 4351 | `trpg_stage_ghost_make_hiyori_hiyori_serena` | 3 | 0 | 1070 | — |
| 4352 | `trpg_stage_ghost_make_samechan_samechan_minamo` | 3 | 0 | 1070 | — |
| 4353 | `trpg_stage_ghost_make_samechan_samechan_hiremaru` | 3 | 0 | 1070 | — |
| 4354 | `trpg_stage_ghost_intro` | 3 | 0 | 1070 | — |
| 4355 | `trpg_stage_ghost_listen` | 3 | 0 | 1070 | — |
| 4356 | `trpg_stage_ghost_listen_success` | 3 | 0 | 1070 | — |
| 4357 | `trpg_stage_ghost_listen_mixed` | 3 | 0 | 1070 | — |
| 4358 | `trpg_stage_ghost_listen_trouble` | 3 | 0 | 1070 | — |
| 4359 | `trpg_stage_ghost_declare_listen_sit` | 3 | 0 | 1070 | — |
| 4360 | `trpg_stage_ghost_declare_listen_costume` | 3 | 0 | 1070 | — |
| 4361 | `trpg_stage_ghost_declare_listen_near` | 3 | 0 | 1070 | — |
| 4362 | `trpg_stage_ghost_declare_twist_rope` | 3 | 0 | 1070 | — |
| 4363 | `trpg_stage_ghost_declare_twist_usher` | 3 | 0 | 1070 | — |
| 4364 | `trpg_stage_ghost_declare_twist_center` | 3 | 0 | 1070 | — |
| 4365 | `trpg_stage_ghost_declare_prepare_rig` | 3 | 0 | 1070 | — |
| 4366 | `trpg_stage_ghost_declare_prepare_sew` | 3 | 0 | 1070 | — |
| 4367 | `trpg_stage_ghost_declare_prepare_seat` | 3 | 0 | 1070 | — |
| 4368 | `trpg_stage_ghost_declare_serve_stand` | 3 | 0 | 1070 | — |
| 4369 | `trpg_stage_ghost_declare_serve_voice` | 3 | 0 | 1070 | — |
| 4370 | `trpg_stage_ghost_declare_serve_cue` | 3 | 0 | 1070 | — |
| 4371 | `trpg_stage_ghost_consult_hiyori` | 3 | 0 | 1070 | — |
| 4372 | `trpg_stage_ghost_consult_samechan` | 3 | 0 | 1070 | — |
| 4373 | `trpg_stage_ghost_twist_intro` | 3 | 0 | 1070 | — |
| 4374 | `trpg_stage_ghost_twist_success` | 3 | 0 | 1070 | — |
| 4375 | `trpg_stage_ghost_twist_mixed` | 3 | 0 | 1070 | — |
| 4376 | `trpg_stage_ghost_twist_trouble` | 3 | 0 | 1070 | — |
| 4377 | `trpg_stage_ghost_preparation` | 3 | 0 | 1070 | — |
| 4378 | `trpg_stage_ghost_prepare_success` | 3 | 0 | 1070 | — |
| 4379 | `trpg_stage_ghost_prepare_mixed` | 3 | 0 | 1070 | — |
| 4380 | `trpg_stage_ghost_prepare_trouble` | 3 | 0 | 1070 | — |
| 4381 | `trpg_stage_ghost_serving` | 3 | 0 | 1070 | — |
| 4382 | `trpg_stage_ghost_serve_success` | 3 | 0 | 1070 | — |
| 4383 | `trpg_stage_ghost_serve_mixed` | 3 | 0 | 1070 | — |
| 4384 | `trpg_stage_ghost_serve_trouble` | 3 | 0 | 1070 | — |
| 4385 | `trpg_stage_ghost_ending_last-scene` | 3 | 0 | 1070 | — |
| 4386 | `trpg_stage_ghost_ending_last-page` | 3 | 1 | 1071 | 993 |
| 4387 | `trpg_stage_ghost_ending_full-house` | 3 | 0 | 1071 | — |
| 4388 | `trpg_stage_ghost_ending_matinee` | 3 | 0 | 1071 | — |
| 4389 | `trpg_stage_ghost_debrief_smooth` | 3 | 1 | 1072 | 994 |
| 4390 | `trpg_stage_ghost_debrief_with_detour` | 3 | 1 | 1073 | 995 |
| 4391 | `trpg_stage_ghost_epilogue` | 3 | 0 | 1073 | — |
| 4392 | `trpg_stage_ghost_ask_finale_closing` | 3 | 0 | 1073 | — |
| 4393 | `trpg_stage_ghost_ask_finale_elle` | 3 | 0 | 1073 | — |
| 4394 | `trpg_stage_ghost_ask_finale_nightly` | 3 | 0 | 1073 | — |
| 4395 | `trpg_stage_ghost_ask_finale_keepsake` | 3 | 0 | 1073 | — |
| 4396 | `trpg_stage_ghost_ask_page_closing` | 3 | 0 | 1073 | — |
| 4397 | `trpg_stage_ghost_ask_page_elle` | 3 | 0 | 1073 | — |
| 4398 | `trpg_stage_ghost_ask_page_nightly` | 3 | 0 | 1073 | — |
| 4399 | `trpg_stage_ghost_ask_page_keepsake` | 3 | 0 | 1073 | — |
| 4400 | `trpg_stage_ghost_ask_applause_closing` | 3 | 0 | 1073 | — |
| 4401 | `trpg_stage_ghost_ask_applause_elle` | 3 | 0 | 1073 | — |
| 4402 | `trpg_stage_ghost_ask_applause_nightly` | 3 | 0 | 1073 | — |
| 4403 | `trpg_stage_ghost_ask_applause_keepsake` | 3 | 0 | 1073 | — |
| 4404 | `trpg_stage_ghost_clue_finale_curtain` | 3 | 0 | 1073 | — |
| 4405 | `trpg_stage_ghost_clue_finale_mirror` | 3 | 0 | 1073 | — |
| 4406 | `trpg_stage_ghost_clue_finale_lights` | 3 | 1 | 1074 | 996 |
| 4407 | `trpg_stage_ghost_clue_finale_frontrow` | 3 | 0 | 1074 | — |
| 4408 | `trpg_stage_ghost_clue_finale_shelf` | 3 | 1 | 1075 | 997 |
| 4409 | `trpg_stage_ghost_clue_finale_board` | 3 | 0 | 1075 | — |
| 4410 | `trpg_stage_ghost_clue_page_curtain` | 3 | 0 | 1075 | — |
| 4411 | `trpg_stage_ghost_clue_page_mirror` | 3 | 0 | 1075 | — |
| 4412 | `trpg_stage_ghost_clue_page_lights` | 3 | 0 | 1075 | — |
| 4413 | `trpg_stage_ghost_clue_page_frontrow` | 3 | 0 | 1075 | — |
| 4414 | `trpg_stage_ghost_clue_page_shelf` | 3 | 0 | 1075 | — |
| 4415 | `trpg_stage_ghost_clue_page_board` | 3 | 1 | 1076 | 998 |
| 4416 | `trpg_stage_ghost_clue_applause_curtain` | 3 | 0 | 1076 | — |
| 4417 | `trpg_stage_ghost_clue_applause_mirror` | 3 | 0 | 1076 | — |
| 4418 | `trpg_stage_ghost_clue_applause_lights` | 3 | 1 | 1077 | 999 |
| 4419 | `trpg_stage_ghost_clue_applause_frontrow` | 3 | 0 | 1077 | — |
| 4420 | `trpg_stage_ghost_clue_applause_shelf` | 3 | 0 | 1077 | — |
| 4421 | `trpg_stage_ghost_clue_applause_board` | 3 | 0 | 1077 | — |
| 4422 | `trpg_stage_ghost_discuss_finale` | 3 | 0 | 1077 | — |
| 4423 | `trpg_stage_ghost_discuss_page` | 3 | 0 | 1077 | — |
| 4424 | `trpg_stage_ghost_discuss_applause` | 3 | 0 | 1077 | — |
| 4425 | `trpg_stage_ghost_choice_staging_spotlight` | 3 | 0 | 1077 | — |
| 4426 | `trpg_stage_ghost_choice_staging_confetti` | 3 | 0 | 1077 | — |
| 4427 | `trpg_stage_ghost_choice_staging_moon` | 3 | 0 | 1077 | — |
| 4428 | `trpg_stage_ghost_choice_prop_script` | 3 | 0 | 1077 | — |
| 4429 | `trpg_stage_ghost_choice_prop_bouquet` | 3 | 0 | 1077 | — |
| 4430 | `trpg_stage_ghost_choice_prop_seatcards` | 3 | 0 | 1077 | — |
| 4431 | `trpg_stage_ghost_choice_curtain_together` | 3 | 0 | 1077 | — |
| 4432 | `trpg_stage_ghost_choice_curtain_read` | 3 | 0 | 1077 | — |
| 4433 | `trpg_stage_ghost_choice_curtain_clap` | 3 | 0 | 1077 | — |
| 4434 | `trpg_stage_ghost_choice_tactic_guide` | 3 | 0 | 1077 | — |
| 4435 | `trpg_stage_ghost_choice_tactic_booth` | 3 | 0 | 1077 | — |
| 4436 | `trpg_stage_ghost_choice_tactic_improv` | 3 | 0 | 1077 | — |

### `data/dialogue/trpg_table_talk.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4437 | `trpg_talk_hiyori_critical` | 3 | 0 | 1077 | — |
| 4438 | `trpg_talk_hiyori_critical_full` | 3 | 0 | 1077 | — |
| 4439 | `trpg_talk_hiyori_fumble` | 3 | 0 | 1077 | — |
| 4440 | `trpg_talk_hiyori_double` | 3 | 0 | 1077 | — |
| 4441 | `trpg_talk_samechan_critical` | 3 | 0 | 1077 | — |
| 4442 | `trpg_talk_samechan_critical_full` | 3 | 0 | 1077 | — |
| 4443 | `trpg_talk_samechan_fumble` | 3 | 0 | 1077 | — |
| 4444 | `trpg_talk_samechan_double` | 3 | 0 | 1077 | — |
| 4445 | `trpg_talk_hiyori_heat_up` | 3 | 0 | 1077 | — |
| 4446 | `trpg_talk_hiyori_heat_max` | 3 | 0 | 1077 | — |
| 4447 | `trpg_talk_samechan_heat_up` | 3 | 0 | 1077 | — |
| 4448 | `trpg_talk_samechan_heat_max` | 3 | 0 | 1077 | — |
| 4449 | `trpg_talk_adam_critical` | 3 | 0 | 1077 | — |
| 4450 | `trpg_talk_adam_critical_full` | 3 | 0 | 1077 | — |
| 4451 | `trpg_talk_adam_fumble` | 3 | 1 | 1078 | 1000 |
| 4452 | `trpg_talk_adam_double` | 3 | 0 | 1078 | — |
| 4453 | `trpg_talk_adam_heat_up` | 3 | 0 | 1078 | — |
| 4454 | `trpg_talk_adam_heat_max` | 3 | 0 | 1078 | — |
| 4455 | `trpg_talk_tsumugi_critical` | 3 | 0 | 1078 | — |
| 4456 | `trpg_talk_tsumugi_critical_full` | 3 | 0 | 1078 | — |
| 4457 | `trpg_talk_tsumugi_fumble` | 3 | 0 | 1078 | — |
| 4458 | `trpg_talk_tsumugi_double` | 3 | 0 | 1078 | — |
| 4459 | `trpg_talk_tsumugi_heat_up` | 3 | 0 | 1078 | — |
| 4460 | `trpg_talk_tsumugi_heat_max` | 3 | 0 | 1078 | — |
| 4461 | `trpg_talk_kuraudo_critical` | 3 | 0 | 1078 | — |
| 4462 | `trpg_talk_kuraudo_critical_full` | 3 | 0 | 1078 | — |
| 4463 | `trpg_talk_kuraudo_fumble` | 3 | 0 | 1078 | — |
| 4464 | `trpg_talk_kuraudo_double` | 3 | 0 | 1078 | — |
| 4465 | `trpg_talk_kuraudo_heat_up` | 3 | 0 | 1078 | — |
| 4466 | `trpg_talk_kuraudo_heat_max` | 3 | 0 | 1078 | — |
| 4467 | `trpg_talk_sumi_critical` | 3 | 0 | 1078 | — |
| 4468 | `trpg_talk_sumi_critical_full` | 3 | 0 | 1078 | — |
| 4469 | `trpg_talk_sumi_fumble` | 3 | 0 | 1078 | — |
| 4470 | `trpg_talk_sumi_double` | 3 | 0 | 1078 | — |
| 4471 | `trpg_talk_sumi_heat_up` | 3 | 0 | 1078 | — |
| 4472 | `trpg_talk_sumi_heat_max` | 3 | 0 | 1078 | — |
| 4473 | `trpg_talk_hiyori_near1` | 3 | 0 | 1078 | — |
| 4474 | `trpg_talk_hiyori_near2` | 3 | 0 | 1078 | — |
| 4475 | `trpg_talk_samechan_near1` | 3 | 0 | 1078 | — |
| 4476 | `trpg_talk_samechan_near2` | 3 | 0 | 1078 | — |
| 4477 | `trpg_talk_adam_near1` | 3 | 0 | 1078 | — |
| 4478 | `trpg_talk_adam_near2` | 3 | 0 | 1078 | — |
| 4479 | `trpg_talk_tsumugi_near1` | 3 | 0 | 1078 | — |
| 4480 | `trpg_talk_tsumugi_near2` | 3 | 1 | 1079 | 1001 |
| 4481 | `trpg_talk_kuraudo_near1` | 3 | 0 | 1079 | — |
| 4482 | `trpg_talk_kuraudo_near2` | 3 | 0 | 1079 | — |
| 4483 | `trpg_talk_sumi_near1` | 3 | 0 | 1079 | — |
| 4484 | `trpg_talk_sumi_near2` | 3 | 0 | 1079 | — |
| 4485 | `trpg_talk_hiyori_reward_question` | 3 | 0 | 1079 | — |
| 4486 | `trpg_talk_hiyori_reward_hint` | 3 | 0 | 1079 | — |
| 4487 | `trpg_talk_hiyori_reward_finale` | 3 | 0 | 1079 | — |
| 4488 | `trpg_talk_samechan_reward_question` | 3 | 0 | 1079 | — |
| 4489 | `trpg_talk_samechan_reward_hint` | 3 | 0 | 1079 | — |
| 4490 | `trpg_talk_samechan_reward_finale` | 3 | 0 | 1079 | — |
| 4491 | `trpg_talk_adam_reward_question` | 3 | 0 | 1079 | — |
| 4492 | `trpg_talk_adam_reward_hint` | 3 | 0 | 1079 | — |
| 4493 | `trpg_talk_adam_reward_finale` | 3 | 0 | 1079 | — |
| 4494 | `trpg_talk_tsumugi_reward_question` | 3 | 0 | 1079 | — |
| 4495 | `trpg_talk_tsumugi_reward_hint` | 3 | 0 | 1079 | — |
| 4496 | `trpg_talk_tsumugi_reward_finale` | 3 | 0 | 1079 | — |
| 4497 | `trpg_talk_kuraudo_reward_question` | 3 | 0 | 1079 | — |
| 4498 | `trpg_talk_kuraudo_reward_hint` | 3 | 0 | 1079 | — |
| 4499 | `trpg_talk_kuraudo_reward_finale` | 3 | 0 | 1079 | — |
| 4500 | `trpg_talk_sumi_reward_question` | 3 | 0 | 1079 | — |
| 4501 | `trpg_talk_sumi_reward_hint` | 3 | 0 | 1079 | — |
| 4502 | `trpg_talk_sumi_reward_finale` | 3 | 0 | 1079 | — |
| 4503 | `trpg_talk_sai_critical` | 3 | 0 | 1079 | — |
| 4504 | `trpg_talk_sai_critical_full` | 3 | 0 | 1079 | — |
| 4505 | `trpg_talk_sai_fumble` | 3 | 0 | 1079 | — |
| 4506 | `trpg_talk_sai_double` | 3 | 0 | 1079 | — |
| 4507 | `trpg_talk_sai_heat_up` | 3 | 0 | 1079 | — |
| 4508 | `trpg_talk_sai_heat_max` | 3 | 0 | 1079 | — |
| 4509 | `trpg_talk_sai_near1` | 3 | 0 | 1079 | — |
| 4510 | `trpg_talk_sai_near2` | 3 | 0 | 1079 | — |
| 4511 | `trpg_talk_sai_reward_question` | 3 | 0 | 1079 | — |
| 4512 | `trpg_talk_sai_reward_hint` | 3 | 0 | 1079 | — |
| 4513 | `trpg_talk_sai_reward_finale` | 3 | 0 | 1079 | — |
| 4514 | `trpg_talk_hiyori_reroll_success` | 3 | 0 | 1079 | — |
| 4515 | `trpg_talk_hiyori_reroll_mixed` | 3 | 0 | 1079 | — |
| 4516 | `trpg_talk_hiyori_reroll_trouble` | 3 | 0 | 1079 | — |
| 4517 | `trpg_talk_samechan_reroll_success` | 3 | 0 | 1079 | — |
| 4518 | `trpg_talk_samechan_reroll_mixed` | 3 | 0 | 1079 | — |
| 4519 | `trpg_talk_samechan_reroll_trouble` | 3 | 1 | 1080 | 1002 |
| 4520 | `trpg_talk_adam_reroll_success` | 3 | 0 | 1080 | — |
| 4521 | `trpg_talk_adam_reroll_mixed` | 3 | 0 | 1080 | — |
| 4522 | `trpg_talk_adam_reroll_trouble` | 3 | 0 | 1080 | — |
| 4523 | `trpg_talk_tsumugi_reroll_success` | 3 | 0 | 1080 | — |
| 4524 | `trpg_talk_tsumugi_reroll_mixed` | 3 | 0 | 1080 | — |
| 4525 | `trpg_talk_tsumugi_reroll_trouble` | 3 | 0 | 1080 | — |
| 4526 | `trpg_talk_kuraudo_reroll_success` | 3 | 0 | 1080 | — |
| 4527 | `trpg_talk_kuraudo_reroll_mixed` | 3 | 0 | 1080 | — |
| 4528 | `trpg_talk_kuraudo_reroll_trouble` | 3 | 0 | 1080 | — |
| 4529 | `trpg_talk_sumi_reroll_success` | 3 | 0 | 1080 | — |
| 4530 | `trpg_talk_sumi_reroll_mixed` | 3 | 0 | 1080 | — |
| 4531 | `trpg_talk_sumi_reroll_trouble` | 3 | 0 | 1080 | — |
| 4532 | `trpg_talk_sai_reroll_success` | 3 | 0 | 1080 | — |
| 4533 | `trpg_talk_sai_reroll_mixed` | 3 | 0 | 1080 | — |
| 4534 | `trpg_talk_sai_reroll_trouble` | 3 | 0 | 1080 | — |
| 4535 | `trpg_talk_hiyori_reroll_same` | 4 | 1 | 1081 | 1003 |
| 4536 | `trpg_talk_samechan_reroll_same` | 3 | 1 | 1082 | 1004 |
| 4537 | `trpg_talk_adam_reroll_same` | 3 | 0 | 1082 | — |
| 4538 | `trpg_talk_tsumugi_reroll_same` | 3 | 0 | 1082 | — |
| 4539 | `trpg_talk_kuraudo_reroll_same` | 3 | 0 | 1082 | — |
| 4540 | `trpg_talk_sumi_reroll_same` | 3 | 0 | 1082 | — |
| 4541 | `trpg_talk_sai_reroll_same` | 3 | 0 | 1082 | — |

### `data/dialogue/trpg_thorn_princess.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4542 | `thorn-princess.book` | 3 | 8 | 1090 | 1005、1006、1007、1008、1009、1010、1011、1012 |
| 4543 | `trpg_thorn_princess_session_zero_open` | 3 | 0 | 1090 | — |
| 4544 | `trpg_thorn_princess_session_zero_close` | 3 | 0 | 1090 | — |
| 4545 | `trpg_thorn_princess_make_hiyori_hiyori_mira` | 3 | 0 | 1090 | — |
| 4546 | `trpg_thorn_princess_aside_hiyori_hiyori_mira` | 3 | 0 | 1090 | — |
| 4547 | `trpg_thorn_princess_after_hiyori_hiyori_mira` | 3 | 0 | 1090 | — |
| 4548 | `trpg_thorn_princess_make_hiyori_hiyori_dahlia` | 3 | 0 | 1090 | — |
| 4549 | `trpg_thorn_princess_make_adam_adam_lucien` | 3 | 0 | 1090 | — |
| 4550 | `trpg_thorn_princess_aside_adam_adam_lucien` | 3 | 0 | 1090 | — |
| 4551 | `trpg_thorn_princess_after_adam_adam_lucien` | 3 | 0 | 1090 | — |
| 4552 | `trpg_thorn_princess_make_adam_adam_galahad` | 3 | 0 | 1090 | — |
| 4553 | `trpg_thorn_princess_make_hiyori_hiyori_mira_regulara` | 3 | 0 | 1090 | — |
| 4554 | `trpg_thorn_princess_make_hiyori_hiyori_dahlia_regulara` | 3 | 0 | 1090 | — |
| 4555 | `trpg_thorn_princess_make_adam_adam_lucien_regularb` | 3 | 0 | 1090 | — |
| 4556 | `trpg_thorn_princess_make_adam_adam_galahad_regularb` | 3 | 0 | 1090 | — |
| 4557 | `trpg_thorn_princess_intro` | 3 | 3 | 1093 | 1013、1014、1015 |
| 4558 | `trpg_thorn_princess_listen` | 3 | 0 | 1093 | — |
| 4559 | `trpg_thorn_princess_listen_success` | 3 | 0 | 1093 | — |
| 4560 | `trpg_thorn_princess_listen_mixed` | 3 | 1 | 1094 | 1016 |
| 4561 | `trpg_thorn_princess_listen_trouble` | 3 | 0 | 1094 | — |
| 4562 | `trpg_thorn_princess_declare_listen_talk` | 3 | 0 | 1094 | — |
| 4563 | `trpg_thorn_princess_declare_listen_look` | 3 | 0 | 1094 | — |
| 4564 | `trpg_thorn_princess_declare_listen_greet` | 3 | 0 | 1094 | — |
| 4565 | `trpg_thorn_princess_twist_intro` | 3 | 0 | 1094 | — |
| 4566 | `trpg_thorn_princess_twist_success` | 3 | 0 | 1094 | — |
| 4567 | `trpg_thorn_princess_twist_mixed` | 3 | 0 | 1094 | — |
| 4568 | `trpg_thorn_princess_twist_trouble` | 3 | 0 | 1094 | — |
| 4569 | `trpg_thorn_princess_declare_twist_dash` | 3 | 0 | 1094 | — |
| 4570 | `trpg_thorn_princess_declare_twist_tools` | 3 | 0 | 1094 | — |
| 4571 | `trpg_thorn_princess_declare_twist_speech` | 3 | 0 | 1094 | — |
| 4572 | `trpg_thorn_princess_choice_tactic_smoke` | 3 | 0 | 1094 | — |
| 4573 | `trpg_thorn_princess_choice_tactic_gardener` | 3 | 0 | 1094 | — |
| 4574 | `trpg_thorn_princess_choice_tactic_ask` | 3 | 0 | 1094 | — |
| 4575 | `trpg_thorn_princess_prepare_success` | 3 | 0 | 1094 | — |
| 4576 | `trpg_thorn_princess_prepare_mixed` | 3 | 0 | 1094 | — |
| 4577 | `trpg_thorn_princess_prepare_trouble` | 3 | 0 | 1094 | — |
| 4578 | `trpg_thorn_princess_declare_prepare_self` | 3 | 0 | 1094 | — |
| 4579 | `trpg_thorn_princess_declare_prepare_plan` | 3 | 0 | 1094 | — |
| 4580 | `trpg_thorn_princess_declare_prepare_scout` | 3 | 0 | 1094 | — |
| 4581 | `trpg_thorn_princess_serve_success` | 3 | 0 | 1094 | — |
| 4582 | `trpg_thorn_princess_serve_mixed` | 3 | 0 | 1094 | — |
| 4583 | `trpg_thorn_princess_serve_trouble` | 3 | 0 | 1094 | — |
| 4584 | `trpg_thorn_princess_declare_serve_word` | 3 | 0 | 1094 | — |
| 4585 | `trpg_thorn_princess_declare_serve_wait` | 3 | 0 | 1094 | — |
| 4586 | `trpg_thorn_princess_declare_serve_speech` | 3 | 2 | 1096 | 1017、1018 |
| 4587 | `trpg_thorn_princess_pillow_intro` | 4 | 1 | 1097 | 1019 |
| 4588 | `trpg_thorn_princess_pillow_blanket` | 3 | 0 | 1097 | — |
| 4589 | `trpg_thorn_princess_pillow_yield` | 3 | 0 | 1097 | — |
| 4590 | `trpg_thorn_princess_yawn_intro` | 3 | 0 | 1097 | — |
| 4591 | `trpg_thorn_princess_yawn_hold` | 3 | 0 | 1097 | — |
| 4592 | `trpg_thorn_princess_yawn_answer` | 3 | 0 | 1097 | — |
| 4593 | `trpg_thorn_princess_consult_hiyori` | 3 | 0 | 1097 | — |
| 4594 | `trpg_thorn_princess_consult_hiyori_review` | 3 | 0 | 1097 | — |
| 4595 | `trpg_thorn_princess_consult_adam` | 3 | 0 | 1097 | — |
| 4596 | `trpg_thorn_princess_consult_adam_review` | 3 | 0 | 1097 | — |
| 4597 | `trpg_thorn_princess_discuss_stay` | 3 | 1 | 1098 | 1020 |
| 4598 | `trpg_thorn_princess_discuss_dream` | 3 | 1 | 1099 | 1021 |
| 4599 | `trpg_thorn_princess_discuss_name` | 3 | 0 | 1099 | — |
| 4600 | `trpg_thorn_princess_preparation` | 3 | 0 | 1099 | — |
| 4601 | `trpg_thorn_princess_serving` | 3 | 1 | 1100 | 1022 |
| 4602 | `trpg_thorn_princess_choice_aroma_rose` | 3 | 0 | 1100 | — |
| 4603 | `trpg_thorn_princess_choice_aroma_lavender` | 3 | 0 | 1100 | — |
| 4604 | `trpg_thorn_princess_choice_aroma_honey` | 3 | 0 | 1100 | — |
| 4605 | `trpg_thorn_princess_choice_place_pillow` | 3 | 0 | 1100 | — |
| 4606 | `trpg_thorn_princess_choice_place_window` | 3 | 0 | 1100 | — |
| 4607 | `trpg_thorn_princess_choice_place_hall` | 3 | 0 | 1100 | — |
| 4608 | `trpg_thorn_princess_choice_call_name` | 3 | 0 | 1100 | — |
| 4609 | `trpg_thorn_princess_choice_call_morning` | 3 | 0 | 1100 | — |
| 4610 | `trpg_thorn_princess_choice_call_wait` | 3 | 0 | 1100 | — |
| 4611 | `trpg_thorn_princess_ask_stay_night` | 3 | 0 | 1100 | — |
| 4612 | `trpg_thorn_princess_ask_stay_princess` | 3 | 0 | 1100 | — |
| 4613 | `trpg_thorn_princess_ask_stay_thorns` | 3 | 0 | 1100 | — |
| 4614 | `trpg_thorn_princess_ask_stay_rose` | 3 | 1 | 1101 | 1023 |
| 4615 | `trpg_thorn_princess_ask_dream_night` | 3 | 0 | 1101 | — |
| 4616 | `trpg_thorn_princess_ask_dream_princess` | 3 | 0 | 1101 | — |
| 4617 | `trpg_thorn_princess_ask_dream_thorns` | 3 | 0 | 1101 | — |
| 4618 | `trpg_thorn_princess_ask_dream_rose` | 3 | 0 | 1101 | — |
| 4619 | `trpg_thorn_princess_ask_name_night` | 3 | 2 | 1103 | 1024、1025 |
| 4620 | `trpg_thorn_princess_ask_name_princess` | 3 | 0 | 1103 | — |
| 4621 | `trpg_thorn_princess_ask_name_thorns` | 3 | 0 | 1103 | — |
| 4622 | `trpg_thorn_princess_ask_name_rose` | 3 | 0 | 1103 | — |
| 4623 | `trpg_thorn_princess_stay_gate` | 3 | 0 | 1103 | — |
| 4624 | `trpg_thorn_princess_stay_hall` | 3 | 0 | 1103 | — |
| 4625 | `trpg_thorn_princess_stay_tower` | 3 | 0 | 1103 | — |
| 4626 | `trpg_thorn_princess_stay_garden` | 3 | 0 | 1103 | — |
| 4627 | `trpg_thorn_princess_stay_kitchen` | 3 | 0 | 1103 | — |
| 4628 | `trpg_thorn_princess_stay_bedroom` | 3 | 0 | 1103 | — |
| 4629 | `trpg_thorn_princess_dream_gate` | 3 | 1 | 1104 | 1026 |
| 4630 | `trpg_thorn_princess_dream_hall` | 3 | 1 | 1105 | 1027 |
| 4631 | `trpg_thorn_princess_dream_tower` | 3 | 0 | 1105 | — |
| 4632 | `trpg_thorn_princess_dream_garden` | 3 | 0 | 1105 | — |
| 4633 | `trpg_thorn_princess_dream_kitchen` | 3 | 1 | 1106 | 1028 |
| 4634 | `trpg_thorn_princess_dream_bedroom` | 3 | 0 | 1106 | — |
| 4635 | `trpg_thorn_princess_name_gate` | 3 | 0 | 1106 | — |
| 4636 | `trpg_thorn_princess_name_hall` | 3 | 0 | 1106 | — |
| 4637 | `trpg_thorn_princess_name_tower` | 3 | 0 | 1106 | — |
| 4638 | `trpg_thorn_princess_name_garden` | 3 | 0 | 1106 | — |
| 4639 | `trpg_thorn_princess_name_kitchen` | 3 | 0 | 1106 | — |
| 4640 | `trpg_thorn_princess_name_bedroom` | 3 | 0 | 1106 | — |
| 4641 | `trpg_thorn_princess_ending_morning` | 3 | 0 | 1106 | — |
| 4642 | `trpg_thorn_princess_ending_garden` | 3 | 2 | 1108 | 1029、1030 |
| 4643 | `trpg_thorn_princess_ending_name` | 3 | 1 | 1109 | 1031 |
| 4644 | `trpg_thorn_princess_ending_together` | 3 | 0 | 1109 | — |
| 4645 | `trpg_thorn_princess_debrief_smooth` | 3 | 0 | 1109 | — |
| 4646 | `trpg_thorn_princess_debrief_with_detour` | 3 | 0 | 1109 | — |
| 4647 | `trpg_thorn_princess_epilogue` | 3 | 0 | 1109 | — |

### `data/dialogue/trpg_tutorial.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4648 | `trpg_tutorial_first_table` | 3 | 1 | 1110 | 1032 |

## [LIME・交流記録・人物・所持品など](coverage/05.md)

### `data/characters.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4649 | `hajime` | 4 | 0 | 1110 | — |
| 4650 | `sumi` | 4 | 0 | 1110 | — |
| 4651 | `naru` | 4 | 0 | 1110 | — |
| 4652 | `adam` | 4 | 0 | 1110 | — |
| 4653 | `minto` | 4 | 0 | 1110 | — |
| 4654 | `shisha_9000` | 4 | 0 | 1110 | — |
| 4655 | `ayatori` | 4 | 0 | 1110 | — |
| 4656 | `steve` | 4 | 0 | 1110 | — |
| 4657 | `volk` | 4 | 0 | 1110 | — |
| 4658 | `kuraudo` | 4 | 0 | 1110 | — |
| 4659 | `master_hookah` | 4 | 0 | 1110 | — |
| 4660 | `tsumugi` | 4 | 0 | 1110 | — |
| 4661 | `rio` | 4 | 0 | 1110 | — |
| 4662 | `ageha` | 4 | 0 | 1110 | — |
| 4663 | `salaryman` | 4 | 0 | 1110 | — |
| 4664 | `kumicho` | 4 | 0 | 1110 | — |
| 4665 | `dr_charcoal` | 4 | 0 | 1110 | — |
| 4666 | `pakki` | 4 | 0 | 1110 | — |
| 4667 | `sensu` | 4 | 0 | 1110 | — |
| 4668 | `emil` | 4 | 0 | 1110 | — |
| 4669 | `sheikh` | 4 | 0 | 1110 | — |
| 4670 | `da_silva` | 4 | 0 | 1110 | — |
| 4671 | `mashiro` | 4 | 0 | 1110 | — |
| 4672 | `tetsuko` | 4 | 0 | 1110 | — |
| 4673 | `mukai_master` | 4 | 0 | 1110 | — |
| 4674 | `uezono` | 4 | 0 | 1110 | — |
| 4675 | `oneesan` | 4 | 0 | 1110 | — |
| 4676 | `customer` | 4 | 0 | 1110 | — |
| 4677 | `old_man` | 4 | 0 | 1110 | — |
| 4678 | `traveler` | 4 | 0 | 1110 | — |
| 4679 | `shop_clerk` | 4 | 0 | 1110 | — |
| 4680 | `master_cafe` | 4 | 0 | 1110 | — |
| 4681 | `spice_merchant` | 4 | 0 | 1110 | — |
| 4682 | `cafe_staff` | 4 | 0 | 1110 | — |
| 4683 | `everyone` | 4 | 0 | 1110 | — |
| 4684 | `staff_choizap` | 4 | 0 | 1110 | — |
| 4685 | `hiyori` | 4 | 0 | 1110 | — |
| 4686 | `maki` | 4 | 0 | 1110 | — |
| 4687 | `sai` | 4 | 0 | 1110 | — |
| 4688 | `yoru` | 4 | 0 | 1110 | — |
| 4689 | `meguru` | 4 | 0 | 1110 | — |
| 4690 | `faris` | 4 | 0 | 1110 | — |
| 4691 | `khalil` | 4 | 0 | 1110 | — |
| 4692 | `noor` | 4 | 1 | 1111 | 1111 |
| 4693 | `samechan` | 4 | 0 | 1111 | — |
| 4694 | `regulara` | 4 | 0 | 1111 | — |
| 4695 | `regularb` | 4 | 0 | 1111 | — |

### `data/equipment.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4696 | `equipment` | 4 | 6 | 1117 | 1112、1113、1114、1115、1116、1117 |

### `data/flavors.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4697 | `flavors` | 4 | 1 | 1118 | 1118 |

### `data/kuji.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4698 | `grades` | 4 | 1 | 1119 | 1119 |
| 4699 | `legacyGrades` | 4 | 0 | 1119 | — |

### `data/lime_messages.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4700 | `templates.temporary_closure_preface` | 4 | 0 | 1119 | — |
| 4701 | `templates.sumi_baito` | 4 | 0 | 1119 | — |
| 4702 | `templates.mukai_baito` | 4 | 1 | 1120 | 1120 |
| 4703 | `templates.hiyori_shop` | 4 | 0 | 1120 | — |
| 4704 | `lime_naru_day3` | 4 | 0 | 1120 | — |
| 4705 | `lime_minto_day4` | 4 | 0 | 1120 | — |
| 4706 | `lime_outing_naru_1` | 4 | 0 | 1120 | — |
| 4707 | `lime_adam_arcade_after_close` | 4 | 0 | 1120 | — |
| 4708 | `lime_outing_adam_1` | 4 | 0 | 1120 | — |
| 4709 | `lime_outing_minto_1` | 4 | 0 | 1120 | — |
| 4710 | `lime_minto_first_holiday` | 4 | 0 | 1120 | — |
| 4711 | `lime_outing_minto_2` | 4 | 0 | 1120 | — |
| 4712 | `lime_minto_bond_finale` | 4 | 0 | 1120 | — |
| 4713 | `lime_naru_day5` | 4 | 0 | 1120 | — |
| 4714 | `lime_naru_day6` | 4 | 0 | 1120 | — |
| 4715 | `lime_minto_day5` | 4 | 0 | 1120 | — |
| 4716 | `encourage_minto` | 4 | 0 | 1120 | — |
| 4717 | `encourage_ch2_minto` | 4 | 0 | 1120 | — |
| 4718 | `encourage_tsumugi` | 4 | 0 | 1120 | — |
| 4719 | `encourage_ch2_tsumugi_alone` | 4 | 0 | 1120 | — |
| 4720 | `encourage_ch2_tsumugi_welcome` | 4 | 0 | 1120 | — |
| 4721 | `ch2_congrats_tsumugi_alone` | 4 | 0 | 1120 | — |
| 4722 | `ch2_congrats_tsumugi_welcome` | 4 | 0 | 1120 | — |
| 4723 | `ch2_congrats_minto` | 4 | 0 | 1120 | — |
| 4724 | `ch2_congrats_adam` | 4 | 0 | 1120 | — |
| 4725 | `encourage_rio` | 4 | 0 | 1120 | — |
| 4726 | `encourage_hiyori` | 4 | 0 | 1120 | — |
| 4727 | `encourage_ch2_samechan` | 4 | 0 | 1120 | — |
| 4728 | `encourage_ch3_samechan_stream` | 4 | 0 | 1120 | — |
| 4729 | `ch3_congrats_samechan_stream` | 4 | 0 | 1120 | — |
| 4730 | `lime_ageha_day3` | 4 | 0 | 1120 | — |
| 4731 | `lime_ageha_model_reveal` | 4 | 0 | 1120 | — |
| 4732 | `lime_outing_ageha_1` | 4 | 0 | 1120 | — |
| 4733 | `lime_ageha_day5` | 4 | 0 | 1120 | — |
| 4734 | `encourage_ageha` | 4 | 0 | 1120 | — |
| 4735 | `lime_adam_day5` | 4 | 0 | 1120 | — |
| 4736 | `rumor_kumicho_cigarman` | 4 | 0 | 1120 | — |
| 4737 | `lime_kumicho_first` | 4 | 0 | 1120 | — |
| 4738 | `lime_kumicho_tools` | 4 | 0 | 1120 | — |
| 4739 | `lime_kumicho_holiday` | 4 | 0 | 1120 | — |
| 4740 | `lime_kumicho_day9` | 4 | 0 | 1120 | — |
| 4741 | `lime_kumicho_young` | 4 | 0 | 1120 | — |
| 4742 | `lime_kumicho_cup` | 4 | 1 | 1121 | 1121 |
| 4743 | `lime_kumicho_day12` | 4 | 1 | 1122 | 1122 |
| 4744 | `lime_outing_kumicho_1` | 4 | 0 | 1122 | — |
| 4745 | `lime_after_outing_kumicho` | 4 | 0 | 1122 | — |
| 4746 | `lime_kuraudo_first` | 4 | 0 | 1122 | — |
| 4747 | `lime_kuraudo_day5` | 4 | 0 | 1122 | — |
| 4748 | `lime_kuraudo_smile` | 4 | 0 | 1122 | — |
| 4749 | `lime_kuraudo_holiday` | 4 | 0 | 1122 | — |
| 4750 | `lime_kuraudo_mix` | 4 | 0 | 1122 | — |
| 4751 | `lime_kuraudo_lie` | 4 | 0 | 1122 | — |
| 4752 | `lime_kuraudo_day11` | 4 | 0 | 1122 | — |
| 4753 | `lime_kuraudo_bond_a` | 4 | 0 | 1122 | — |
| 4754 | `lime_kuraudo_bond_b` | 4 | 0 | 1122 | — |
| 4755 | `lime_outing_kuraudo_1` | 4 | 0 | 1122 | — |
| 4756 | `lime_after_outing_kuraudo` | 4 | 0 | 1122 | — |
| 4757 | `lime_outing_ayatori_1` | 4 | 0 | 1122 | — |
| 4758 | `lime_after_outing_ayatori` | 4 | 0 | 1122 | — |
| 4759 | `lime_outing_steve_1` | 4 | 0 | 1122 | — |
| 4760 | `lime_after_outing_steve` | 4 | 0 | 1122 | — |
| 4761 | `lime_outing_volk_1` | 4 | 0 | 1122 | — |
| 4762 | `lime_after_outing_volk` | 4 | 1 | 1123 | 1123 |
| 4763 | `rumor_kemuri_experiments` | 4 | 0 | 1123 | — |
| 4764 | `rumor_minto_late_night` | 4 | 0 | 1123 | — |
| 4765 | `rumor_ageha_mashiro` | 4 | 0 | 1123 | — |
| 4766 | `lime_after_outing_minto` | 4 | 0 | 1123 | — |
| 4767 | `lime_after_outing_naru` | 4 | 0 | 1123 | — |
| 4768 | `lime_after_outing_adam` | 4 | 0 | 1123 | — |
| 4769 | `lime_adam_bond_a` | 4 | 0 | 1123 | — |
| 4770 | `lime_adam_bond_b` | 4 | 0 | 1123 | — |
| 4771 | `lime_after_outing_ageha` | 4 | 0 | 1123 | — |
| 4772 | `lime_outing_tsumugi_1` | 4 | 0 | 1123 | — |
| 4773 | `lime_after_outing_tsumugi` | 4 | 0 | 1123 | — |
| 4774 | `lime_rio_report` | 4 | 0 | 1123 | — |
| 4775 | `lime_tsumugi_day8` | 4 | 0 | 1123 | — |
| 4776 | `lime_tsumugi_low_water` | 4 | 0 | 1123 | — |
| 4777 | `lime_naru_day10` | 4 | 0 | 1123 | — |
| 4778 | `lime_minto_day12` | 4 | 0 | 1123 | — |
| 4779 | `rumor_cigarman_urban_legend` | 4 | 0 | 1123 | — |
| 4780 | `lime_fookah_promo_1` | 4 | 0 | 1123 | — |
| 4781 | `lime_fookah_promo_2` | 4 | 0 | 1123 | — |
| 4782 | `hiyori_sumi_tonari_report` | 4 | 0 | 1123 | — |
| 4783 | `lime_ch2_ageha_after_visit` | 4 | 1 | 1124 | 1124 |
| 4784 | `lime_ageha_bear_seat` | 4 | 0 | 1124 | — |
| 4785 | `lime_ch2_sumi_commute_tonari` | 4 | 0 | 1124 | — |
| 4786 | `lime_ch2_tsumugi_train_window` | 4 | 0 | 1124 | — |
| 4787 | `lime_ageha_ch2_goodday` | 4 | 0 | 1124 | — |
| 4788 | `lime_ageha_ch2_badday` | 4 | 0 | 1124 | — |
| 4789 | `lime_ch5_prep_mashiro` | 4 | 0 | 1124 | — |
| 4790 | `lime_ch5_prep_adam` | 4 | 0 | 1124 | — |
| 4791 | `lime_ch5_after_mashiro` | 4 | 0 | 1124 | — |
| 4792 | `lime_ch5_after_adam` | 4 | 0 | 1124 | — |
| 4793 | `lime_samechan_after_seat` | 4 | 2 | 1126 | 1125、1126 |
| 4794 | `lime_naru_samechan_nickname` | 4 | 0 | 1126 | — |
| 4795 | `lime_samechan_preparing_thanks` | 4 | 0 | 1126 | — |
| 4796 | `lime_ch2_samechan_resting_shark` | 4 | 0 | 1126 | — |
| 4797 | `lime_ch2_sumi_salaryman` | 4 | 0 | 1126 | — |
| 4798 | `lime_samechan_opening` | 4 | 1 | 1127 | 1127 |
| 4799 | `lime_outing_samechan_1` | 4 | 1 | 1128 | 1128 |
| 4800 | `lime_after_outing_samechan` | 4 | 0 | 1128 | — |
| 4801 | `lime_outing_rio_1` | 4 | 0 | 1128 | — |
| 4802 | `lime_after_outing_rio` | 4 | 0 | 1128 | — |
| 4803 | `lime_outing_hiyori_1` | 4 | 0 | 1128 | — |
| 4804 | `lime_after_outing_hiyori` | 4 | 0 | 1128 | — |
| 4805 | `lime_hiyori_charm` | 4 | 0 | 1128 | — |
| 4806 | `lime_hiyori_peach` | 4 | 0 | 1128 | — |
| 4807 | `lime_hiyori_dream` | 4 | 0 | 1128 | — |
| 4808 | `lime_ch3_sumi_tokyo_settle` | 4 | 0 | 1128 | — |
| 4809 | `lime_ch4_sumi_settle` | 4 | 0 | 1128 | — |
| 4810 | `lime_ch4_tsumugi_counter` | 4 | 0 | 1128 | — |
| 4811 | `lime_ch4_mashiro_mukai` | 4 | 0 | 1128 | — |
| 4812 | `lime_ch4_ageha_melty` | 4 | 2 | 1130 | 1129、1130 |
| 4813 | `lime_ch4_ayatori_stream` | 4 | 0 | 1130 | — |
| 4814 | `lime_ch4_ayatori_steve_note` | 4 | 0 | 1130 | — |
| 4815 | `lime_ch4_sumi_eve` | 4 | 0 | 1130 | — |
| 4816 | `lime_ch5_ayatori_title` | 4 | 0 | 1130 | — |
| 4817 | `lime_ch5_ayatori_title_guest` | 4 | 0 | 1130 | — |
| 4818 | `lime_ch5_kumicho_title` | 4 | 0 | 1130 | — |
| 4819 | `lime_ch5_kumicho_title_guest` | 4 | 0 | 1130 | — |
| 4820 | `lime_ch5_kuraudo_title` | 4 | 0 | 1130 | — |
| 4821 | `lime_ch5_kuraudo_title_guest` | 4 | 0 | 1130 | — |
| 4822 | `lime_wang_01` | 4 | 0 | 1130 | — |
| 4823 | `lime_wang_02` | 4 | 0 | 1130 | — |
| 4824 | `lime_wang_03` | 4 | 0 | 1130 | — |
| 4825 | `lime_wang_04` | 4 | 0 | 1130 | — |
| 4826 | `lime_wang_05` | 4 | 1 | 1131 | 1131 |
| 4827 | `lime_wang_06` | 4 | 0 | 1131 | — |
| 4828 | `lime_wang_07` | 4 | 2 | 1133 | 1132、1133 |
| 4829 | `lime_wang_08` | 4 | 0 | 1133 | — |
| 4830 | `lime_wang_09` | 4 | 0 | 1133 | — |
| 4831 | `lime_wang_tonari_visit` | 4 | 0 | 1133 | — |
| 4832 | `lime_taiyo_01` | 4 | 0 | 1133 | — |
| 4833 | `lime_taiyo_02` | 4 | 0 | 1133 | — |
| 4834 | `lime_taiyo_03` | 4 | 0 | 1133 | — |
| 4835 | `lime_taiyo_04` | 4 | 0 | 1133 | — |
| 4836 | `lime_taiyo_05` | 4 | 0 | 1133 | — |
| 4837 | `lime_taiyo_06` | 4 | 0 | 1133 | — |
| 4838 | `lime_noor_after_sunset` | 4 | 0 | 1133 | — |
| 4839 | `lime_noor_missed_call` | 4 | 0 | 1133 | — |
| 4840 | `lime_noor_noon_call` | 4 | 0 | 1133 | — |
| 4841 | `lime_mashiro_glass_cloth` | 4 | 0 | 1133 | — |
| 4842 | `L01` | 4 | 0 | 1133 | — |
| 4843 | `L02` | 4 | 0 | 1133 | — |
| 4844 | `L03` | 4 | 1 | 1134 | 1134 |
| 4845 | `L04` | 4 | 0 | 1134 | — |
| 4846 | `L05` | 4 | 3 | 1137 | 1135、1136、1137 |
| 4847 | `L06` | 4 | 0 | 1137 | — |
| 4848 | `L07` | 4 | 0 | 1137 | — |
| 4849 | `L08` | 4 | 0 | 1137 | — |
| 4850 | `L09` | 4 | 0 | 1137 | — |
| 4851 | `L10` | 4 | 3 | 1140 | 1138、1139、1140 |
| 4852 | `L11` | 4 | 1 | 1141 | 1141 |
| 4853 | `L12` | 4 | 0 | 1141 | — |
| 4854 | `L13` | 4 | 0 | 1141 | — |
| 4855 | `L14` | 4 | 0 | 1141 | — |
| 4856 | `L15` | 4 | 0 | 1141 | — |
| 4857 | `L16` | 4 | 1 | 1142 | 1142 |
| 4858 | `L17` | 4 | 0 | 1142 | — |
| 4859 | `L18` | 4 | 0 | 1142 | — |
| 4860 | `L19` | 4 | 0 | 1142 | — |
| 4861 | `L20` | 4 | 0 | 1142 | — |
| 4862 | `L22` | 4 | 0 | 1142 | — |
| 4863 | `L23` | 4 | 0 | 1142 | — |
| 4864 | `L24` | 4 | 0 | 1142 | — |
| 4865 | `L25` | 4 | 0 | 1142 | — |
| 4866 | `L26` | 4 | 1 | 1143 | 1143 |
| 4867 | `L27` | 4 | 0 | 1143 | — |
| 4868 | `L28` | 4 | 0 | 1143 | — |
| 4869 | `L29` | 4 | 0 | 1143 | — |
| 4870 | `L30` | 4 | 1 | 1144 | 1144 |
| 4871 | `L31` | 4 | 0 | 1144 | — |
| 4872 | `L32` | 4 | 1 | 1145 | 1145 |
| 4873 | `L33` | 4 | 3 | 1148 | 1146、1147、1148 |
| 4874 | `L34` | 4 | 0 | 1148 | — |
| 4875 | `L35` | 4 | 1 | 1149 | 1149 |
| 4876 | `L36` | 4 | 0 | 1149 | — |
| 4877 | `L37` | 4 | 0 | 1149 | — |
| 4878 | `L38` | 4 | 0 | 1149 | — |
| 4879 | `L39` | 4 | 0 | 1149 | — |
| 4880 | `L40` | 4 | 0 | 1149 | — |
| 4881 | `L41` | 4 | 0 | 1149 | — |
| 4882 | `L42` | 4 | 0 | 1149 | — |
| 4883 | `L43` | 4 | 0 | 1149 | — |
| 4884 | `lime_ch2_sumi_cup_cloth` | 4 | 0 | 1149 | — |
| 4885 | `lime_ch2_rio_packing_tape` | 4 | 0 | 1149 | — |
| 4886 | `lime_ch2_hiyori_blank_badge` | 4 | 0 | 1149 | — |
| 4887 | `lime_ch2_adam_apple_label` | 4 | 0 | 1149 | — |
| 4888 | `lime_ch2_minto_empty_tray` | 4 | 0 | 1149 | — |
| 4889 | `lime_ch2_tsumugi_eraser_dust` | 4 | 0 | 1149 | — |
| 4890 | `lime_ch3_mukai_drawer` | 4 | 0 | 1149 | — |
| 4891 | `lime_ch3_mukai_tray` | 4 | 0 | 1149 | — |
| 4892 | `lime_ch3_mukai_foam_tail` | 4 | 0 | 1149 | — |
| 4893 | `lime_ch3_mukai_hat_hook` | 4 | 0 | 1149 | — |
| 4894 | `lime_ch3_mashiro_water_pitcher` | 4 | 0 | 1149 | — |
| 4895 | `lime_ch3_mashiro_timer_cloth` | 4 | 0 | 1149 | — |
| 4896 | `lime_ch3_mashiro_cup_handles` | 4 | 0 | 1149 | — |
| 4897 | `lime_ch3_mashiro_bookmark` | 4 | 0 | 1149 | — |
| 4898 | `lime_ch3_ayatori_yellow_sign` | 4 | 1 | 1150 | 1150 |
| 4899 | `lime_ch3_ayatori_blank_card` | 4 | 0 | 1150 | — |
| 4900 | `lime_ch3_steve_corner_mark` | 4 | 0 | 1150 | — |
| 4901 | `lime_ch3_steve_pizza_crust` | 4 | 0 | 1150 | — |
| 4902 | `lime_ch3_sumi_delivery_stamp` | 4 | 0 | 1150 | — |
| 4903 | `lime_ch3_tsumugi_pencil_stub` | 4 | 0 | 1150 | — |
| 4904 | `lime_ch3_ageha_pouch_pin` | 4 | 0 | 1150 | — |
| 4905 | `lime_ch3_minto_door_closes` | 4 | 0 | 1150 | — |
| 4906 | `lime_ch3_rio_sample_date` | 4 | 0 | 1150 | — |
| 4907 | `lime_ch3_hiyori_person_at_window` | 4 | 1 | 1151 | 1151 |
| 4908 | `lime_ch3_samechan_counter_wave` | 4 | 0 | 1151 | — |
| 4909 | `lime_ch4_home_sumi_door_bell` | 4 | 0 | 1151 | — |
| 4910 | `lime_ch4_home_mukai_corner` | 4 | 0 | 1151 | — |
| 4911 | `lime_ch4_home_adam_candle` | 4 | 0 | 1151 | — |
| 4912 | `lime_ch4_home_kumicho_new_hello` | 4 | 0 | 1151 | — |
| 4913 | `lime_ch4_home_kuraudo_dice_pouch` | 4 | 0 | 1151 | — |
| 4914 | `lime_ch4_home_minto_window_star` | 4 | 0 | 1151 | — |
| 4915 | `lime_ch4_home_rio_cup_position` | 4 | 0 | 1151 | — |
| 4916 | `lime_ch4_home_hiyori_meeting` | 4 | 0 | 1151 | — |
| 4917 | `lime_ch4_home_samechan_mug` | 4 | 0 | 1151 | — |
| 4918 | `lime_ch4_home_ageha_laces` | 4 | 0 | 1151 | — |
| 4919 | `lime_ch4_home_tsumugi_floor_light` | 4 | 0 | 1151 | — |
| 4920 | `lime_ch4_home_volk_jam_lid` | 4 | 0 | 1151 | — |
| 4921 | `lime_ch4_noor_map_rest_mark` | 4 | 0 | 1151 | — |
| 4922 | `lime_ch5_sumi_reservation_card` | 4 | 0 | 1151 | — |
| 4923 | `lime_ch5_adam_sign_arrow` | 4 | 0 | 1151 | — |
| 4924 | `lime_ch5_kuraudo_quiet_chorus` | 4 | 0 | 1151 | — |
| 4925 | `lime_ch5_kumicho_low_seat` | 4 | 1 | 1152 | 1152 |
| 4926 | `lime_ch5_rio_order_copy` | 4 | 0 | 1152 | — |
| 4927 | `lime_ch5_hiyori_clock_out` | 4 | 0 | 1152 | — |
| 4928 | `lime_ch5_samechan_water_jug` | 4 | 0 | 1152 | — |
| 4929 | `lime_ch5_minto_menu_hearts` | 4 | 0 | 1152 | — |
| 4930 | `lime_ch5_ageha_new_shoes` | 4 | 0 | 1152 | — |
| 4931 | `lime_ch5_mukai_master_stairs_lamp` | 4 | 0 | 1152 | — |
| 4932 | `lime_ch5_mashiro_tetsuko_sleep_talk` | 4 | 0 | 1152 | — |
| 4933 | `lime_ch5_ayatori_borrowed_pencil` | 4 | 0 | 1152 | — |
| 4934 | `lime_ch5_steve_chair_felt` | 4 | 0 | 1152 | — |
| 4935 | `lime_ch5_volk_gauge_fingerprint` | 4 | 0 | 1152 | — |
| 4936 | `lime_ch5_noor_map_weight` | 4 | 0 | 1152 | — |
| 4937 | `lime_ch5_da_silva_garden_rainbow` | 4 | 0 | 1152 | — |
| 4938 | `lime_ch5_tsumugi_door_paper` | 4 | 0 | 1152 | — |
| 4939 | `lime_ch5_minto_street_menu` | 4 | 0 | 1152 | — |
| 4940 | `lime_ch5_rio_bare_shelf` | 4 | 0 | 1152 | — |
| 4941 | `lime_ch5_sumi_bent_key` | 4 | 0 | 1152 | — |
| 4942 | `lime_ch5_hiyori_reception_pen` | 4 | 0 | 1152 | — |
| 4943 | `lime_ch5_ageha_small_plate` | 4 | 0 | 1152 | — |
| 4944 | `lime_tsumugi_first` | 4 | 0 | 1152 | — |
| 4945 | `lime_tsumugi_note_day5` | 4 | 0 | 1152 | — |
| 4946 | `lime_tsumugi_note_day10` | 4 | 0 | 1152 | — |

### `data/recipes.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4947 | `recipes` | 4 | 2 | 1154 | 1153、1154 |

### `data/relationship_digests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4948 | `ch1_sumi_tutorial` | 4 | 0 | 1154 | — |
| 4949 | `ch1_sumi_basics` | 4 | 0 | 1154 | — |
| 4950 | `ch1_sumi_training` | 4 | 1 | 1155 | 1155 |
| 4951 | `ch1_sumi_secret_before` | 4 | 0 | 1155 | — |
| 4952 | `ch1_sumi_secret_after` | 4 | 0 | 1155 | — |
| 4953 | `ch1_sumi_closing` | 4 | 0 | 1155 | — |
| 4954 | `ch1_sumi_final` | 4 | 0 | 1155 | — |
| 4955 | `ch1_sumi_basics_followup` | 4 | 0 | 1155 | — |
| 4956 | `ch1_sumi_bond_finale` | 4 | 0 | 1155 | — |
| 4957 | `ch1_tsumugi_first_before` | 4 | 0 | 1155 | — |
| 4958 | `ch1_tsumugi_first_after` | 4 | 0 | 1155 | — |
| 4959 | `ch1_tsumugi_second_cat` | 4 | 0 | 1155 | — |
| 4960 | `ch1_tsumugi_second_lime` | 4 | 0 | 1155 | — |
| 4961 | `ch1_tsumugi_second_sketch` | 4 | 0 | 1155 | — |
| 4962 | `ch1_tsumugi_third` | 4 | 0 | 1155 | — |
| 4963 | `ch1_tsumugi_fourth` | 4 | 0 | 1155 | — |
| 4964 | `ch1_tsumugi_fifth_before` | 4 | 0 | 1155 | — |
| 4965 | `ch1_tsumugi_fifth_after` | 4 | 0 | 1155 | — |
| 4966 | `ch1_tsumugi_smoke_color_before` | 4 | 0 | 1155 | — |
| 4967 | `ch1_tsumugi_smoke_color_after` | 4 | 0 | 1155 | — |
| 4968 | `ch1_tsumugi_bond_question_meet` | 4 | 0 | 1155 | — |
| 4969 | `ch1_tsumugi_bond_question_seat` | 4 | 0 | 1155 | — |
| 4970 | `ch1_tsumugi_bond_finale_lover` | 4 | 0 | 1155 | — |
| 4971 | `ch1_tsumugi_bond_finale_close` | 4 | 0 | 1155 | — |
| 4972 | `ch1_tsumugi_bond_finale_ask_friend` | 4 | 0 | 1155 | — |
| 4973 | `ch1_tsumugi_bond_finale_friend` | 4 | 0 | 1155 | — |
| 4974 | `ch1_naru_first_before` | 4 | 0 | 1155 | — |
| 4975 | `ch1_naru_first_after` | 4 | 0 | 1155 | — |
| 4976 | `ch1_naru_second` | 4 | 0 | 1155 | — |
| 4977 | `ch1_naru_second_lime` | 4 | 0 | 1155 | — |
| 4978 | `ch1_naru_third` | 4 | 0 | 1155 | — |
| 4979 | `ch1_naru_group_regulars` | 4 | 0 | 1155 | — |
| 4980 | `ch1_naru_fourth` | 4 | 0 | 1155 | — |
| 4981 | `ch1_naru_fifth_before` | 4 | 0 | 1155 | — |
| 4982 | `ch1_naru_fifth_after` | 4 | 0 | 1155 | — |
| 4983 | `ch1_naru_bond_finale` | 4 | 0 | 1155 | — |
| 4984 | `ch5_naru_bond_finale` | 4 | 0 | 1155 | — |
| 4985 | `ch1_adam_first` | 4 | 0 | 1155 | — |
| 4986 | `ch1_adam_second` | 4 | 0 | 1155 | — |
| 4987 | `ch1_adam_group_soutoku` | 4 | 0 | 1155 | — |
| 4988 | `ch1_adam_third` | 4 | 0 | 1155 | — |
| 4989 | `ch1_adam_fourth` | 4 | 0 | 1155 | — |
| 4990 | `ch1_adam_fifth_before` | 4 | 0 | 1155 | — |
| 4991 | `ch1_adam_fifth_after` | 4 | 0 | 1155 | — |
| 4992 | `ch1_adam_bond_finale` | 4 | 0 | 1155 | — |
| 4993 | `ch1_minto_first` | 4 | 0 | 1155 | — |
| 4994 | `ch1_minto_second` | 4 | 1 | 1156 | 1156 |
| 4995 | `ch1_minto_third` | 4 | 0 | 1156 | — |
| 4996 | `ch1_minto_group_regulars` | 4 | 0 | 1156 | — |
| 4997 | `ch1_minto_fourth` | 4 | 1 | 1157 | 1157 |
| 4998 | `ch1_minto_phantom_smell` | 4 | 0 | 1157 | — |
| 4999 | `ch1_minto_bond_question_close` | 4 | 0 | 1157 | — |
| 5000 | `ch1_minto_bond_question_friend` | 4 | 0 | 1157 | — |
| 5001 | `ch1_minto_bond_finale_lover` | 4 | 0 | 1157 | — |
| 5002 | `ch1_minto_bond_finale_close` | 4 | 0 | 1157 | — |
| 5003 | `ch1_minto_bond_finale_ask_friend` | 4 | 0 | 1157 | — |
| 5004 | `ch1_minto_bond_finale_friend` | 4 | 0 | 1157 | — |
| 5005 | `ch1_rio_first` | 4 | 0 | 1157 | — |
| 5006 | `ch1_rio_second` | 4 | 0 | 1157 | — |
| 5007 | `ch1_rio_third_before` | 4 | 0 | 1157 | — |
| 5008 | `ch1_rio_third_after` | 4 | 0 | 1157 | — |
| 5009 | `ch1_rio_fourth` | 4 | 1 | 1158 | 1158 |
| 5010 | `ch1_rio_fifth` | 4 | 0 | 1158 | — |
| 5011 | `ch1_rio_sixth` | 4 | 0 | 1158 | — |
| 5012 | `ch1_rio_bond_question_personal` | 4 | 0 | 1158 | — |
| 5013 | `ch1_rio_bond_question_work` | 4 | 0 | 1158 | — |
| 5014 | `ch1_rio_bond_finale_lover` | 4 | 0 | 1158 | — |
| 5015 | `ch1_rio_bond_finale_close` | 4 | 0 | 1158 | — |
| 5016 | `ch1_rio_bond_finale_ask_friend` | 4 | 0 | 1158 | — |
| 5017 | `ch1_rio_bond_finale_friend` | 4 | 0 | 1158 | — |
| 5018 | `hiyori_meeting` | 4 | 0 | 1158 | — |
| 5019 | `hiyori_cracks` | 4 | 1 | 1159 | 1159 |
| 5020 | `hiyori_shop_message` | 4 | 0 | 1159 | — |
| 5021 | `hiyori_sumi_message` | 4 | 0 | 1159 | — |
| 5022 | `hiyori_clockout` | 4 | 0 | 1159 | — |
| 5023 | `hiyori_axe_reveal` | 4 | 0 | 1159 | — |
| 5024 | `hiyori_tonari_return` | 4 | 0 | 1159 | — |
| 5025 | `hiyori_tonari_followup` | 4 | 0 | 1159 | — |
| 5026 | `hiyori_tonari_afterwork` | 4 | 0 | 1159 | — |
| 5027 | `hiyori_work_talk` | 4 | 0 | 1159 | — |
| 5028 | `hiyori_peach_talk` | 4 | 0 | 1159 | — |
| 5029 | `hiyori_promise` | 4 | 0 | 1159 | — |
| 5030 | `hiyori_bond_question_romance` | 4 | 0 | 1159 | — |
| 5031 | `hiyori_bond_question_friend` | 4 | 0 | 1159 | — |
| 5032 | `hiyori_bond_finale_lover` | 4 | 0 | 1159 | — |
| 5033 | `hiyori_bond_finale_romance` | 4 | 0 | 1159 | — |
| 5034 | `hiyori_bond_finale_friend` | 4 | 0 | 1159 | — |
| 5035 | `samechan_shop_heart4_romance` | 4 | 0 | 1159 | — |
| 5036 | `samechan_shop_heart4_friend` | 4 | 0 | 1159 | — |
| 5037 | `samechan_shop_heart5_romance` | 4 | 0 | 1159 | — |
| 5038 | `samechan_shop_heart5_friend` | 4 | 0 | 1159 | — |
| 5039 | `samechan_first_encounter` | 4 | 0 | 1159 | — |
| 5040 | `samechan_shop_first_return` | 4 | 0 | 1159 | — |
| 5041 | `samechan_shop_first` | 4 | 0 | 1159 | — |
| 5042 | `samechan_shop_quiet_seat` | 4 | 0 | 1159 | — |
| 5043 | `samechan_shop_closing_check` | 4 | 1 | 1160 | 1160 |
| 5044 | `samechan_shop_bond_question_romance` | 4 | 0 | 1160 | — |
| 5045 | `samechan_shop_bond_question_friend` | 4 | 0 | 1160 | — |
| 5046 | `samechan_bond_finale_lover` | 4 | 0 | 1160 | — |
| 5047 | `samechan_bond_finale_romance` | 4 | 0 | 1160 | — |
| 5048 | `samechan_bond_finale_friend` | 4 | 0 | 1160 | — |
| 5049 | `remake_ch2_ageha_gyaru` | 4 | 0 | 1160 | — |
| 5050 | `remake_ch2_ageha_newcomer` | 4 | 0 | 1160 | — |
| 5051 | `remake_ch2_ageha_magazine` | 4 | 0 | 1160 | — |
| 5052 | `remake_ch2_ageha_gummy` | 4 | 0 | 1160 | — |
| 5053 | `remake_ch2_ageha_chat` | 4 | 0 | 1160 | — |
| 5054 | `remake_ch2_ageha_followup` | 4 | 0 | 1160 | — |
| 5055 | `ch2_ageha_bond_question_romance` | 4 | 0 | 1160 | — |
| 5056 | `ch2_ageha_bond_question_friend` | 4 | 0 | 1160 | — |
| 5057 | `ch5_ageha_bond_question_romance` | 4 | 0 | 1160 | — |
| 5058 | `ch5_ageha_bond_question_friend` | 4 | 0 | 1160 | — |
| 5059 | `ch2_ageha_bond_finale_lover` | 4 | 0 | 1160 | — |
| 5060 | `ch2_ageha_bond_finale_romance` | 4 | 0 | 1160 | — |
| 5061 | `ch2_ageha_bond_finale_friend` | 4 | 0 | 1160 | — |
| 5062 | `remake_ch2_kumicho_followup` | 4 | 0 | 1160 | — |
| 5063 | `ch2_kumicho_first` | 4 | 0 | 1160 | — |
| 5064 | `ch2_kumicho_second` | 4 | 0 | 1160 | — |
| 5065 | `remake_ch2_kumicho_revisit` | 4 | 0 | 1160 | — |
| 5066 | `ch2_kumicho_third` | 4 | 0 | 1160 | — |
| 5067 | `ch2_kumicho_fourth` | 4 | 0 | 1160 | — |
| 5068 | `ch2_kumicho_fifth` | 4 | 0 | 1160 | — |
| 5069 | `ch2_kumicho_sixth` | 4 | 0 | 1160 | — |
| 5070 | `remake_ch2_kumicho_chat` | 4 | 0 | 1160 | — |
| 5071 | `ch2_kumicho_bond_finale` | 4 | 0 | 1160 | — |
| 5072 | `ch5_kumicho_bond_finale` | 4 | 0 | 1160 | — |
| 5073 | `remake_ch2_kuraudo_followup` | 4 | 0 | 1160 | — |
| 5074 | `ch2_kuraudo_first` | 4 | 0 | 1160 | — |
| 5075 | `ch2_kuraudo_second` | 4 | 0 | 1160 | — |
| 5076 | `remake_ch2_kuraudo_revisit` | 4 | 0 | 1160 | — |
| 5077 | `ch2_kuraudo_third` | 4 | 0 | 1160 | — |
| 5078 | `ch2_kuraudo_group_concert_prep` | 4 | 0 | 1160 | — |
| 5079 | `ch2_kuraudo_fourth` | 4 | 0 | 1160 | — |
| 5080 | `ch2_kuraudo_fifth` | 4 | 0 | 1160 | — |
| 5081 | `ch2_kuraudo_sixth` | 4 | 0 | 1160 | — |
| 5082 | `remake_ch2_kuraudo_chat` | 4 | 0 | 1160 | — |
| 5083 | `ch2_kuraudo_bond_finale` | 4 | 0 | 1160 | — |
| 5084 | `ch5_kuraudo_bond_finale` | 4 | 0 | 1160 | — |
| 5085 | `ch3_mashiro_play_1` | 4 | 0 | 1160 | — |
| 5086 | `ch3_mashiro_play_2` | 4 | 0 | 1160 | — |
| 5087 | `ch3_mashiro_practice` | 4 | 0 | 1160 | — |
| 5088 | `ch3_mashiro_play_3` | 4 | 0 | 1160 | — |
| 5089 | `ch3_mashiro_black_tea` | 4 | 0 | 1160 | — |
| 5090 | `ch3_mashiro_bond_question_personal` | 4 | 0 | 1160 | — |
| 5091 | `ch3_mashiro_bond_question_work` | 4 | 0 | 1160 | — |
| 5092 | `ch3_mashiro_bond_finale_lover` | 4 | 0 | 1160 | — |
| 5093 | `ch3_mashiro_bond_finale_close` | 4 | 0 | 1160 | — |
| 5094 | `ch3_mashiro_bond_finale_ask_friend` | 4 | 0 | 1160 | — |
| 5095 | `ch3_mashiro_bond_finale_friend` | 4 | 0 | 1160 | — |
| 5096 | `ch3_ayatori_first` | 4 | 0 | 1160 | — |
| 5097 | `ch3_ayatori_bakery` | 4 | 0 | 1160 | — |
| 5098 | `ch3_ayatori_parcel` | 4 | 0 | 1160 | — |
| 5099 | `ch3_ayatori_owner_visit` | 4 | 0 | 1160 | — |
| 5100 | `ch3_ayatori_hoarse` | 4 | 0 | 1160 | — |
| 5101 | `ch3_ayatori_missed` | 4 | 1 | 1161 | 1161 |
| 5102 | `ch3_ayatori_cleanup` | 4 | 0 | 1161 | — |
| 5103 | `ch3_ayatori_liar` | 4 | 0 | 1161 | — |
| 5104 | `ch3_ayatori_first_reply` | 4 | 1 | 1162 | 1162 |
| 5105 | `ch3_ayatori_bond_finale` | 4 | 0 | 1162 | — |
| 5106 | `ch5_ayatori_bond_finale` | 4 | 1 | 1163 | 1163 |
| 5107 | `ch3_steve_two_timers` | 4 | 0 | 1163 | — |
| 5108 | `ch3_steve_empty_seat` | 4 | 0 | 1163 | — |
| 5109 | `ch3_steve_smokehouse` | 4 | 1 | 1164 | 1164 |
| 5110 | `ch3_steve_tongs` | 4 | 0 | 1164 | — |
| 5111 | `ch3_steve_watch` | 4 | 0 | 1164 | — |
| 5112 | `ch3_steve_bond_finale` | 4 | 0 | 1164 | — |
| 5113 | `ch5_steve_bond_finale` | 4 | 0 | 1164 | — |
| 5114 | `ch3_volk_first` | 4 | 1 | 1165 | 1165 |
| 5115 | `ch3_volk_second` | 4 | 0 | 1165 | — |
| 5116 | `ch3_volk_third` | 4 | 1 | 1166 | 1166 |
| 5117 | `ch3_volk_fourth` | 4 | 0 | 1166 | — |
| 5118 | `ch3_volk_nightside` | 4 | 1 | 1167 | 1167 |
| 5119 | `ch3_volk_fifth` | 4 | 0 | 1167 | — |
| 5120 | `ch3_volk_revisit` | 4 | 0 | 1167 | — |
| 5121 | `ch3_volk_bond_finale` | 4 | 0 | 1167 | — |
| 5122 | `ch5_volk_bond_finale` | 4 | 0 | 1167 | — |
| 5123 | `ch4_festa_bond_1` | 4 | 1 | 1168 | 1168 |
| 5124 | `ch4_festa_bond_2` | 4 | 0 | 1168 | — |
| 5125 | `ch4_festa_bond_3` | 4 | 0 | 1168 | — |
| 5126 | `ch5_taiyo_bond_4` | 4 | 0 | 1168 | — |
| 5127 | `ch5_taiyo_bond_5` | 4 | 0 | 1168 | — |
| 5128 | `ch5_taiyo_bond_6` | 4 | 0 | 1168 | — |
| 5129 | `ch5_taiyo_bond_finale` | 4 | 0 | 1168 | — |
| 5130 | `ch4_longlong_first` | 4 | 0 | 1168 | — |
| 5131 | `ch4_longlong_second` | 4 | 0 | 1168 | — |
| 5132 | `ch4_longlong_third` | 4 | 0 | 1168 | — |
| 5133 | `ch4_longlong_fourth` | 4 | 0 | 1168 | — |
| 5134 | `ch4_longlong_fifth` | 4 | 0 | 1168 | — |
| 5135 | `ch4_longlong_bond_finale` | 4 | 0 | 1168 | — |
| 5136 | `ch5_sheikh_bond_1` | 4 | 0 | 1168 | — |
| 5137 | `ch5_sheikh_bond_2` | 4 | 0 | 1168 | — |
| 5138 | `ch5_sheikh_bond_3` | 4 | 0 | 1168 | — |
| 5139 | `ch5_sheikh_bond_4` | 4 | 0 | 1168 | — |
| 5140 | `ch5_sheikh_bond_5` | 4 | 0 | 1168 | — |
| 5141 | `ch5_sheikh_bond_finale` | 4 | 0 | 1168 | — |
| 5142 | `ch4_noor_meet` | 4 | 0 | 1168 | — |
| 5143 | `ch5_noor_meet` | 4 | 0 | 1168 | — |
| 5144 | `ch4_noor_talk2` | 4 | 0 | 1168 | — |
| 5145 | `ch4_noor_cafe_3` | 4 | 0 | 1168 | — |
| 5146 | `ch4_noor_invite` | 4 | 0 | 1168 | — |
| 5147 | `ch4_noor_cafe_4` | 4 | 0 | 1168 | — |
| 5148 | `ch5_noor_cafe_4` | 4 | 0 | 1168 | — |
| 5149 | `ch4_noor_bond_question_personal` | 4 | 0 | 1168 | — |
| 5150 | `ch4_noor_bond_question_friend` | 4 | 0 | 1168 | — |
| 5151 | `ch4_noor_bond_finale_lover` | 4 | 0 | 1168 | — |
| 5152 | `ch4_noor_bond_finale_close` | 4 | 0 | 1168 | — |
| 5153 | `ch4_noor_bond_finale_ask_friend` | 4 | 0 | 1168 | — |
| 5154 | `ch4_noor_bond_finale_friend` | 4 | 0 | 1168 | — |
| 5155 | `bond_after_adam_1` | 4 | 0 | 1168 | — |
| 5156 | `bond_after_adam_2` | 4 | 0 | 1168 | — |
| 5157 | `bond_after_adam_3` | 4 | 0 | 1168 | — |
| 5158 | `bond_after_adam_4` | 4 | 0 | 1168 | — |
| 5159 | `bond_after_adam_5` | 4 | 0 | 1168 | — |
| 5160 | `bond_after_adam_short_a` | 4 | 0 | 1168 | — |
| 5161 | `bond_after_adam_short_b` | 4 | 0 | 1168 | — |
| 5162 | `bond_after_adam_short_c` | 4 | 0 | 1168 | — |
| 5163 | `bond_after_adam_short_d` | 4 | 0 | 1168 | — |
| 5164 | `bond_after_ageha_1` | 4 | 0 | 1168 | — |
| 5165 | `bond_after_ageha_2` | 4 | 0 | 1168 | — |
| 5166 | `bond_after_ageha_3` | 4 | 0 | 1168 | — |
| 5167 | `bond_after_ageha_4` | 4 | 0 | 1168 | — |
| 5168 | `bond_after_ageha_5` | 4 | 0 | 1168 | — |
| 5169 | `bond_after_ageha_short_a` | 4 | 0 | 1168 | — |
| 5170 | `bond_after_ageha_short_b` | 4 | 0 | 1168 | — |
| 5171 | `bond_after_ageha_short_c` | 4 | 0 | 1168 | — |
| 5172 | `bond_after_ageha_short_d` | 4 | 0 | 1168 | — |
| 5173 | `bond_after_ayatori_1` | 4 | 0 | 1168 | — |
| 5174 | `bond_after_ayatori_2` | 4 | 0 | 1168 | — |
| 5175 | `bond_after_ayatori_3` | 4 | 0 | 1168 | — |
| 5176 | `bond_after_ayatori_4` | 4 | 0 | 1168 | — |
| 5177 | `bond_after_ayatori_5` | 4 | 0 | 1168 | — |
| 5178 | `bond_after_ayatori_short_a` | 4 | 0 | 1168 | — |
| 5179 | `bond_after_ayatori_short_b` | 4 | 0 | 1168 | — |
| 5180 | `bond_after_ayatori_short_c` | 4 | 0 | 1168 | — |
| 5181 | `bond_after_ayatori_short_d` | 4 | 0 | 1168 | — |
| 5182 | `bond_after_da_silva_1` | 4 | 0 | 1168 | — |
| 5183 | `bond_after_da_silva_2` | 4 | 0 | 1168 | — |
| 5184 | `bond_after_da_silva_3` | 4 | 0 | 1168 | — |
| 5185 | `bond_after_da_silva_4` | 4 | 0 | 1168 | — |
| 5186 | `bond_after_da_silva_5` | 4 | 0 | 1168 | — |
| 5187 | `bond_after_da_silva_short_a` | 4 | 0 | 1168 | — |
| 5188 | `bond_after_da_silva_short_b` | 4 | 0 | 1168 | — |
| 5189 | `bond_after_da_silva_short_c` | 4 | 0 | 1168 | — |
| 5190 | `bond_after_da_silva_short_d` | 4 | 0 | 1168 | — |
| 5191 | `bond_after_hiyori_1` | 4 | 0 | 1168 | — |
| 5192 | `bond_after_hiyori_2_tonari` | 4 | 0 | 1168 | — |
| 5193 | `bond_after_hiyori_2_other` | 4 | 0 | 1168 | — |
| 5194 | `bond_after_hiyori_3` | 4 | 0 | 1168 | — |
| 5195 | `bond_after_hiyori_4` | 4 | 0 | 1168 | — |
| 5196 | `bond_after_hiyori_5` | 4 | 0 | 1168 | — |
| 5197 | `bond_after_hiyori_short_a` | 4 | 0 | 1168 | — |
| 5198 | `bond_after_hiyori_short_b` | 4 | 0 | 1168 | — |
| 5199 | `bond_after_hiyori_short_c` | 4 | 0 | 1168 | — |
| 5200 | `bond_after_hiyori_short_d` | 4 | 0 | 1168 | — |
| 5201 | `bond_after_kumicho_1` | 4 | 0 | 1168 | — |
| 5202 | `bond_after_kumicho_2` | 4 | 0 | 1168 | — |
| 5203 | `bond_after_kumicho_3` | 4 | 0 | 1168 | — |
| 5204 | `bond_after_kumicho_4` | 4 | 0 | 1168 | — |
| 5205 | `bond_after_kumicho_5` | 4 | 0 | 1168 | — |
| 5206 | `bond_after_kumicho_short_a` | 4 | 0 | 1168 | — |
| 5207 | `bond_after_kumicho_short_b` | 4 | 0 | 1168 | — |
| 5208 | `bond_after_kumicho_short_c` | 4 | 0 | 1168 | — |
| 5209 | `bond_after_kumicho_short_d` | 4 | 0 | 1168 | — |
| 5210 | `bond_after_kuraudo_1` | 4 | 0 | 1168 | — |
| 5211 | `bond_after_kuraudo_2` | 4 | 0 | 1168 | — |
| 5212 | `bond_after_kuraudo_3` | 4 | 0 | 1168 | — |
| 5213 | `bond_after_kuraudo_4` | 4 | 0 | 1168 | — |
| 5214 | `bond_after_kuraudo_5` | 4 | 0 | 1168 | — |
| 5215 | `bond_after_kuraudo_short_a` | 4 | 0 | 1168 | — |
| 5216 | `bond_after_kuraudo_short_b` | 4 | 0 | 1168 | — |
| 5217 | `bond_after_kuraudo_short_c` | 4 | 0 | 1168 | — |
| 5218 | `bond_after_kuraudo_short_d` | 4 | 0 | 1168 | — |
| 5219 | `bond_after_mashiro_1` | 4 | 0 | 1168 | — |
| 5220 | `bond_after_mashiro_2` | 4 | 0 | 1168 | — |
| 5221 | `bond_after_mashiro_3` | 4 | 0 | 1168 | — |
| 5222 | `bond_after_mashiro_4` | 4 | 0 | 1168 | — |
| 5223 | `bond_after_mashiro_5` | 4 | 1 | 1169 | 1169 |
| 5224 | `bond_after_mashiro_short_a` | 4 | 0 | 1169 | — |
| 5225 | `bond_after_mashiro_short_b` | 4 | 0 | 1169 | — |
| 5226 | `bond_after_mashiro_short_c` | 4 | 1 | 1170 | 1170 |
| 5227 | `bond_after_mashiro_short_d` | 4 | 0 | 1170 | — |
| 5228 | `bond_after_master_hookah_1` | 4 | 0 | 1170 | — |
| 5229 | `bond_after_master_hookah_2` | 4 | 0 | 1170 | — |
| 5230 | `bond_after_master_hookah_3` | 4 | 0 | 1170 | — |
| 5231 | `bond_after_master_hookah_4` | 4 | 0 | 1170 | — |
| 5232 | `bond_after_master_hookah_5` | 4 | 0 | 1170 | — |
| 5233 | `bond_after_master_hookah_short_a` | 4 | 0 | 1170 | — |
| 5234 | `bond_after_master_hookah_short_b` | 4 | 0 | 1170 | — |
| 5235 | `bond_after_master_hookah_short_c` | 4 | 0 | 1170 | — |
| 5236 | `bond_after_master_hookah_short_d` | 4 | 0 | 1170 | — |
| 5237 | `bond_after_minto_1` | 4 | 0 | 1170 | — |
| 5238 | `bond_after_minto_2` | 4 | 0 | 1170 | — |
| 5239 | `bond_after_minto_3` | 4 | 0 | 1170 | — |
| 5240 | `bond_after_minto_4` | 4 | 0 | 1170 | — |
| 5241 | `bond_after_minto_5` | 4 | 0 | 1170 | — |
| 5242 | `bond_after_minto_short_a` | 4 | 0 | 1170 | — |
| 5243 | `bond_after_minto_short_b` | 4 | 0 | 1170 | — |
| 5244 | `bond_after_minto_short_c` | 4 | 0 | 1170 | — |
| 5245 | `bond_after_minto_short_d` | 4 | 0 | 1170 | — |
| 5246 | `bond_after_naru_1` | 4 | 0 | 1170 | — |
| 5247 | `bond_after_naru_2` | 4 | 0 | 1170 | — |
| 5248 | `bond_after_naru_3` | 4 | 0 | 1170 | — |
| 5249 | `bond_after_naru_4` | 4 | 0 | 1170 | — |
| 5250 | `bond_after_naru_5` | 4 | 0 | 1170 | — |
| 5251 | `bond_after_naru_short_a` | 4 | 0 | 1170 | — |
| 5252 | `bond_after_naru_short_b` | 4 | 0 | 1170 | — |
| 5253 | `bond_after_naru_short_c` | 4 | 0 | 1170 | — |
| 5254 | `bond_after_naru_short_d` | 4 | 0 | 1170 | — |
| 5255 | `bond_after_noor_1` | 4 | 0 | 1170 | — |
| 5256 | `bond_after_noor_2` | 4 | 1 | 1171 | 1171 |
| 5257 | `bond_after_noor_3` | 4 | 0 | 1171 | — |
| 5258 | `bond_after_noor_4` | 4 | 0 | 1171 | — |
| 5259 | `bond_after_noor_5` | 4 | 0 | 1171 | — |
| 5260 | `bond_after_noor_short_a` | 4 | 0 | 1171 | — |
| 5261 | `bond_after_noor_short_b` | 4 | 0 | 1171 | — |
| 5262 | `bond_after_noor_short_c` | 4 | 0 | 1171 | — |
| 5263 | `bond_after_noor_short_d` | 4 | 0 | 1171 | — |
| 5264 | `bond_after_rio_1` | 4 | 0 | 1171 | — |
| 5265 | `bond_after_rio_2` | 4 | 0 | 1171 | — |
| 5266 | `bond_after_rio_3` | 4 | 0 | 1171 | — |
| 5267 | `bond_after_rio_4` | 4 | 0 | 1171 | — |
| 5268 | `bond_after_rio_5` | 4 | 0 | 1171 | — |
| 5269 | `bond_after_rio_short_a` | 4 | 0 | 1171 | — |
| 5270 | `bond_after_rio_short_b` | 4 | 0 | 1171 | — |
| 5271 | `bond_after_rio_short_c` | 4 | 0 | 1171 | — |
| 5272 | `bond_after_rio_short_d` | 4 | 0 | 1171 | — |
| 5273 | `bond_after_samechan_1` | 4 | 0 | 1171 | — |
| 5274 | `bond_after_samechan_2` | 4 | 0 | 1171 | — |
| 5275 | `bond_after_samechan_3` | 4 | 0 | 1171 | — |
| 5276 | `bond_after_samechan_4` | 4 | 0 | 1171 | — |
| 5277 | `bond_after_samechan_5` | 4 | 0 | 1171 | — |
| 5278 | `bond_after_samechan_short_a` | 4 | 0 | 1171 | — |
| 5279 | `bond_after_samechan_short_b` | 4 | 0 | 1171 | — |
| 5280 | `bond_after_samechan_short_c` | 4 | 0 | 1171 | — |
| 5281 | `bond_after_samechan_short_d` | 4 | 0 | 1171 | — |
| 5282 | `bond_after_sheikh_1` | 4 | 0 | 1171 | — |
| 5283 | `bond_after_sheikh_2` | 4 | 0 | 1171 | — |
| 5284 | `bond_after_sheikh_3` | 4 | 0 | 1171 | — |
| 5285 | `bond_after_sheikh_4` | 4 | 0 | 1171 | — |
| 5286 | `bond_after_sheikh_5` | 4 | 0 | 1171 | — |
| 5287 | `bond_after_sheikh_short_a` | 4 | 0 | 1171 | — |
| 5288 | `bond_after_sheikh_short_b` | 4 | 0 | 1171 | — |
| 5289 | `bond_after_sheikh_short_c` | 4 | 0 | 1171 | — |
| 5290 | `bond_after_sheikh_short_d` | 4 | 0 | 1171 | — |
| 5291 | `bond_after_steve_1` | 4 | 1 | 1172 | 1172 |
| 5292 | `bond_after_steve_2` | 4 | 0 | 1172 | — |
| 5293 | `bond_after_steve_3` | 4 | 0 | 1172 | — |
| 5294 | `bond_after_steve_4` | 4 | 0 | 1172 | — |
| 5295 | `bond_after_steve_5` | 4 | 0 | 1172 | — |
| 5296 | `bond_after_steve_short_a` | 4 | 0 | 1172 | — |
| 5297 | `bond_after_steve_short_b` | 4 | 0 | 1172 | — |
| 5298 | `bond_after_steve_short_c` | 4 | 0 | 1172 | — |
| 5299 | `bond_after_steve_short_d` | 4 | 0 | 1172 | — |
| 5300 | `bond_after_sumi_1` | 4 | 0 | 1172 | — |
| 5301 | `bond_after_sumi_2` | 4 | 0 | 1172 | — |
| 5302 | `bond_after_sumi_3` | 4 | 0 | 1172 | — |
| 5303 | `bond_after_sumi_4` | 4 | 0 | 1172 | — |
| 5304 | `bond_after_sumi_5` | 4 | 0 | 1172 | — |
| 5305 | `bond_after_sumi_short_a` | 4 | 0 | 1172 | — |
| 5306 | `bond_after_sumi_short_b` | 4 | 0 | 1172 | — |
| 5307 | `bond_after_sumi_short_c` | 4 | 0 | 1172 | — |
| 5308 | `bond_after_sumi_short_d` | 4 | 0 | 1172 | — |
| 5309 | `bond_after_tsumugi_1` | 4 | 1 | 1173 | 1173 |
| 5310 | `bond_after_tsumugi_2` | 4 | 0 | 1173 | — |
| 5311 | `bond_after_tsumugi_3` | 4 | 0 | 1173 | — |
| 5312 | `bond_after_tsumugi_4` | 4 | 0 | 1173 | — |
| 5313 | `bond_after_tsumugi_5` | 4 | 0 | 1173 | — |
| 5314 | `bond_after_tsumugi_short_a` | 4 | 0 | 1173 | — |
| 5315 | `bond_after_tsumugi_short_b` | 4 | 0 | 1173 | — |
| 5316 | `bond_after_tsumugi_short_c` | 4 | 0 | 1173 | — |
| 5317 | `bond_after_tsumugi_short_d` | 4 | 0 | 1173 | — |
| 5318 | `bond_after_volk_1` | 4 | 0 | 1173 | — |
| 5319 | `bond_after_volk_2` | 4 | 0 | 1173 | — |
| 5320 | `bond_after_volk_3` | 4 | 0 | 1173 | — |
| 5321 | `bond_after_volk_4` | 4 | 0 | 1173 | — |
| 5322 | `bond_after_volk_5` | 4 | 0 | 1173 | — |
| 5323 | `bond_after_volk_short_a` | 4 | 0 | 1173 | — |
| 5324 | `bond_after_volk_short_b` | 4 | 0 | 1173 | — |
| 5325 | `bond_after_volk_short_c` | 4 | 0 | 1173 | — |
| 5326 | `bond_after_volk_short_d` | 4 | 0 | 1173 | — |
| 5327 | `remake_friend_adam_1` | 4 | 3 | 1176 | 1174、1175、1176 |
| 5328 | `remake_friend_adam_2` | 4 | 0 | 1176 | — |
| 5329 | `remake_friend_adam_3` | 4 | 0 | 1176 | — |
| 5330 | `remake_friend_adam_4` | 4 | 0 | 1176 | — |
| 5331 | `remake_friend_ageha_1` | 4 | 0 | 1176 | — |
| 5332 | `remake_friend_ageha_2` | 4 | 0 | 1176 | — |
| 5333 | `remake_friend_ageha_3` | 4 | 0 | 1176 | — |
| 5334 | `remake_friend_ageha_4` | 4 | 0 | 1176 | — |
| 5335 | `remake_friend_ayatori_1` | 4 | 0 | 1176 | — |
| 5336 | `remake_friend_ayatori_2` | 4 | 0 | 1176 | — |
| 5337 | `remake_friend_ayatori_3` | 4 | 0 | 1176 | — |
| 5338 | `remake_friend_ayatori_4` | 4 | 0 | 1176 | — |
| 5339 | `remake_friend_da_silva_1` | 4 | 0 | 1176 | — |
| 5340 | `remake_friend_da_silva_2` | 4 | 0 | 1176 | — |
| 5341 | `remake_friend_da_silva_3` | 4 | 0 | 1176 | — |
| 5342 | `remake_friend_da_silva_4` | 4 | 0 | 1176 | — |
| 5343 | `remake_friend_hiyori_1` | 4 | 1 | 1177 | 1177 |
| 5344 | `remake_friend_hiyori_2` | 4 | 0 | 1177 | — |
| 5345 | `remake_friend_hiyori_3` | 4 | 0 | 1177 | — |
| 5346 | `remake_friend_hiyori_4` | 4 | 0 | 1177 | — |
| 5347 | `remake_friend_kumicho_1` | 4 | 0 | 1177 | — |
| 5348 | `remake_friend_kumicho_2` | 4 | 0 | 1177 | — |
| 5349 | `remake_friend_kumicho_3` | 4 | 0 | 1177 | — |
| 5350 | `remake_friend_kumicho_4` | 4 | 0 | 1177 | — |
| 5351 | `remake_friend_kuraudo_1` | 4 | 0 | 1177 | — |
| 5352 | `remake_friend_kuraudo_2` | 4 | 0 | 1177 | — |
| 5353 | `remake_friend_kuraudo_3` | 4 | 1 | 1178 | 1178 |
| 5354 | `remake_friend_kuraudo_4` | 4 | 0 | 1178 | — |
| 5355 | `remake_friend_mashiro_1` | 4 | 0 | 1178 | — |
| 5356 | `remake_friend_mashiro_2` | 4 | 0 | 1178 | — |
| 5357 | `remake_friend_mashiro_3` | 4 | 0 | 1178 | — |
| 5358 | `remake_friend_mashiro_4` | 4 | 0 | 1178 | — |
| 5359 | `remake_friend_minto_1` | 4 | 3 | 1181 | 1179、1180、1181 |
| 5360 | `remake_friend_minto_2` | 4 | 2 | 1183 | 1182、1183 |
| 5361 | `remake_friend_minto_3` | 4 | 2 | 1185 | 1184、1185 |
| 5362 | `remake_friend_minto_4` | 4 | 2 | 1187 | 1186、1187 |
| 5363 | `remake_friend_naru_1` | 4 | 2 | 1189 | 1188、1189 |
| 5364 | `remake_friend_naru_2` | 4 | 0 | 1189 | — |
| 5365 | `remake_friend_naru_3` | 4 | 0 | 1189 | — |
| 5366 | `remake_friend_naru_4` | 4 | 1 | 1190 | 1190 |
| 5367 | `remake_friend_rio_1` | 4 | 0 | 1190 | — |
| 5368 | `remake_friend_rio_2` | 4 | 0 | 1190 | — |
| 5369 | `remake_friend_rio_3` | 4 | 0 | 1190 | — |
| 5370 | `remake_friend_rio_4` | 4 | 0 | 1190 | — |
| 5371 | `remake_friend_samechan_1` | 4 | 0 | 1190 | — |
| 5372 | `remake_friend_samechan_2` | 4 | 0 | 1190 | — |
| 5373 | `remake_friend_samechan_3` | 4 | 0 | 1190 | — |
| 5374 | `remake_friend_samechan_4` | 4 | 0 | 1190 | — |
| 5375 | `remake_friend_steve_1` | 4 | 0 | 1190 | — |
| 5376 | `remake_friend_steve_2` | 4 | 0 | 1190 | — |
| 5377 | `remake_friend_steve_3` | 4 | 0 | 1190 | — |
| 5378 | `remake_friend_steve_4` | 4 | 0 | 1190 | — |
| 5379 | `remake_friend_sumi_1` | 4 | 0 | 1190 | — |
| 5380 | `remake_friend_sumi_2` | 4 | 0 | 1190 | — |
| 5381 | `remake_friend_sumi_3` | 4 | 0 | 1190 | — |
| 5382 | `remake_friend_sumi_4` | 4 | 0 | 1190 | — |
| 5383 | `remake_friend_tsumugi_1` | 4 | 0 | 1190 | — |
| 5384 | `remake_friend_tsumugi_2` | 4 | 0 | 1190 | — |
| 5385 | `remake_friend_tsumugi_3` | 4 | 0 | 1190 | — |
| 5386 | `remake_friend_tsumugi_4` | 4 | 0 | 1190 | — |
| 5387 | `remake_friend_volk_1` | 4 | 0 | 1190 | — |
| 5388 | `remake_friend_volk_2` | 4 | 0 | 1190 | — |
| 5389 | `remake_friend_volk_3` | 4 | 0 | 1190 | — |
| 5390 | `remake_friend_volk_4` | 4 | 0 | 1190 | — |
| 5391 | `lover_ageha_lv1` | 4 | 0 | 1190 | — |
| 5392 | `lover_ageha_lv2` | 4 | 0 | 1190 | — |
| 5393 | `lover_ageha_lv2_b` | 4 | 0 | 1190 | — |
| 5394 | `lover_ageha_lv3` | 4 | 0 | 1190 | — |
| 5395 | `lover_ageha_lv3_b` | 4 | 0 | 1190 | — |
| 5396 | `lover_ageha_lv4` | 4 | 0 | 1190 | — |
| 5397 | `lover_ageha_lv4_b` | 4 | 0 | 1190 | — |
| 5398 | `lover_ageha_lv5` | 4 | 0 | 1190 | — |
| 5399 | `lover_ageha_lv5_b` | 4 | 0 | 1190 | — |
| 5400 | `lover_hiyori_lv1` | 4 | 0 | 1190 | — |
| 5401 | `lover_hiyori_lv1_b` | 4 | 0 | 1190 | — |
| 5402 | `lover_hiyori_lv2` | 4 | 0 | 1190 | — |
| 5403 | `lover_hiyori_lv2_b` | 4 | 0 | 1190 | — |
| 5404 | `lover_hiyori_lv3` | 4 | 0 | 1190 | — |
| 5405 | `lover_hiyori_lv3_b` | 4 | 1 | 1191 | 1191 |
| 5406 | `lover_hiyori_lv4` | 4 | 0 | 1191 | — |
| 5407 | `lover_hiyori_lv4_b` | 4 | 0 | 1191 | — |
| 5408 | `lover_hiyori_lv5` | 4 | 0 | 1191 | — |
| 5409 | `lover_mashiro_lv1` | 4 | 0 | 1191 | — |
| 5410 | `lover_mashiro_lv2` | 4 | 0 | 1191 | — |
| 5411 | `lover_mashiro_lv2_b` | 4 | 0 | 1191 | — |
| 5412 | `lover_mashiro_lv3` | 4 | 0 | 1191 | — |
| 5413 | `lover_mashiro_lv3_b` | 4 | 1 | 1192 | 1192 |
| 5414 | `lover_mashiro_lv4` | 4 | 0 | 1192 | — |
| 5415 | `lover_mashiro_lv4_b` | 4 | 0 | 1192 | — |
| 5416 | `lover_mashiro_lv5` | 4 | 0 | 1192 | — |
| 5417 | `lover_minto_lv1` | 4 | 0 | 1192 | — |
| 5418 | `lover_minto_lv2` | 4 | 0 | 1192 | — |
| 5419 | `lover_minto_lv3` | 4 | 0 | 1192 | — |
| 5420 | `lover_minto_lv3_b` | 4 | 0 | 1192 | — |
| 5421 | `lover_minto_lv4` | 4 | 0 | 1192 | — |
| 5422 | `lover_minto_lv4_b` | 4 | 0 | 1192 | — |
| 5423 | `lover_minto_lv5` | 4 | 0 | 1192 | — |
| 5424 | `lover_minto_lv5_b` | 4 | 0 | 1192 | — |
| 5425 | `lover_noor_lv1` | 4 | 0 | 1192 | — |
| 5426 | `lover_noor_lv2` | 4 | 0 | 1192 | — |
| 5427 | `lover_noor_lv3` | 4 | 0 | 1192 | — |
| 5428 | `lover_noor_lv3_b` | 4 | 0 | 1192 | — |
| 5429 | `lover_noor_lv4` | 4 | 0 | 1192 | — |
| 5430 | `lover_noor_lv4_b` | 4 | 0 | 1192 | — |
| 5431 | `lover_noor_lv5` | 4 | 0 | 1192 | — |
| 5432 | `lover_noor_lv5_b` | 4 | 0 | 1192 | — |
| 5433 | `lover_rio_lv1` | 4 | 0 | 1192 | — |
| 5434 | `lover_rio_lv2` | 4 | 0 | 1192 | — |
| 5435 | `lover_rio_lv2_b` | 4 | 0 | 1192 | — |
| 5436 | `lover_rio_lv3` | 4 | 0 | 1192 | — |
| 5437 | `lover_rio_lv3_b` | 4 | 0 | 1192 | — |
| 5438 | `lover_rio_lv4` | 4 | 0 | 1192 | — |
| 5439 | `lover_rio_lv4_b` | 4 | 0 | 1192 | — |
| 5440 | `lover_rio_lv5` | 4 | 0 | 1192 | — |
| 5441 | `lover_rio_lv5_b` | 4 | 0 | 1192 | — |
| 5442 | `lover_samechan_lv1` | 4 | 0 | 1192 | — |
| 5443 | `lover_samechan_lv2` | 4 | 0 | 1192 | — |
| 5444 | `lover_samechan_lv2_b` | 4 | 0 | 1192 | — |
| 5445 | `lover_samechan_lv3_known` | 4 | 0 | 1192 | — |
| 5446 | `lover_samechan_lv3_reveal` | 4 | 0 | 1192 | — |
| 5447 | `lover_samechan_lv3_b` | 4 | 0 | 1192 | — |
| 5448 | `lover_samechan_lv4_known` | 4 | 0 | 1192 | — |
| 5449 | `lover_samechan_lv4_reveal` | 4 | 0 | 1192 | — |
| 5450 | `lover_samechan_lv4_b` | 4 | 0 | 1192 | — |
| 5451 | `lover_samechan_lv5` | 4 | 0 | 1192 | — |
| 5452 | `lover_tsumugi_lv1` | 4 | 0 | 1192 | — |
| 5453 | `lover_tsumugi_lv1_b` | 4 | 0 | 1192 | — |
| 5454 | `lover_tsumugi_lv2` | 4 | 0 | 1192 | — |
| 5455 | `lover_tsumugi_lv2_b` | 4 | 0 | 1192 | — |
| 5456 | `lover_tsumugi_lv3` | 4 | 0 | 1192 | — |
| 5457 | `lover_tsumugi_lv3_b` | 4 | 0 | 1192 | — |
| 5458 | `lover_tsumugi_lv4` | 4 | 0 | 1192 | — |
| 5459 | `lover_tsumugi_lv4_b` | 4 | 0 | 1192 | — |
| 5460 | `lover_tsumugi_lv5` | 4 | 0 | 1192 | — |
| 5461 | `lover_tsumugi_lv5_b` | 4 | 0 | 1192 | — |

### `data/relationship_memories.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5462 | `sumi_heat` | 4 | 0 | 1192 | — |
| 5463 | `sumi_quiet` | 4 | 0 | 1192 | — |
| 5464 | `sumi_return` | 4 | 0 | 1192 | — |
| 5465 | `naru_hands` | 4 | 0 | 1192 | — |
| 5466 | `naru_together` | 4 | 0 | 1192 | — |
| 5467 | `naru_inherit` | 4 | 0 | 1192 | — |
| 5468 | `adam_origin` | 4 | 0 | 1192 | — |
| 5469 | `adam_blend` | 4 | 0 | 1192 | — |
| 5470 | `adam_practice` | 4 | 0 | 1192 | — |
| 5471 | `minto_welcome` | 4 | 0 | 1192 | — |
| 5472 | `minto_faces` | 4 | 0 | 1192 | — |
| 5473 | `minto_rest` | 4 | 1 | 1193 | 1193 |
| 5474 | `tsumugi_creature` | 4 | 0 | 1193 | — |
| 5475 | `tsumugi_smoke` | 4 | 0 | 1193 | — |
| 5476 | `tsumugi_shared` | 4 | 0 | 1193 | — |
| 5477 | `tsumugi_unbloomed` | 4 | 0 | 1193 | — |
| 5478 | `tsumugi_change` | 4 | 0 | 1193 | — |
| 5479 | `rio_feedback` | 4 | 0 | 1193 | — |
| 5480 | `rio_sample` | 4 | 0 | 1193 | — |
| 5481 | `rio_face` | 4 | 0 | 1193 | — |
| 5482 | `rio_notebook` | 4 | 1 | 1194 | 1194 |
| 5483 | `rio_window` | 4 | 0 | 1194 | — |
| 5484 | `ageha_today` | 4 | 1 | 1195 | 1195 |
| 5485 | `ageha_words` | 4 | 1 | 1196 | 1196 |
| 5486 | `ageha_roles` | 4 | 1 | 1197 | 1197 |
| 5487 | `kumicho_hands` | 4 | 0 | 1197 | — |
| 5488 | `kumicho_welcome` | 4 | 0 | 1197 | — |
| 5489 | `kumicho_time` | 4 | 0 | 1197 | — |
| 5490 | `kuraudo_listen` | 4 | 0 | 1197 | — |
| 5491 | `kuraudo_smile` | 4 | 0 | 1197 | — |
| 5492 | `kuraudo_voice` | 4 | 0 | 1197 | — |
| 5493 | `kumicho_taste_first` | 4 | 1 | 1198 | 1198 |
| 5494 | `kumicho_cup` | 4 | 0 | 1198 | — |
| 5495 | `kuraudo_reach` | 4 | 0 | 1198 | — |
| 5496 | `volk_measure` | 4 | 0 | 1198 | — |
| 5497 | `volk_conditions` | 4 | 0 | 1198 | — |
| 5498 | `volk_update` | 4 | 0 | 1198 | — |
| 5499 | `mashiro_pace` | 4 | 0 | 1198 | — |
| 5500 | `mashiro_practice` | 4 | 1 | 1199 | 1199 |
| 5501 | `mukai_master_seat` | 4 | 0 | 1199 | — |
| 5502 | `mashiro_living` | 4 | 0 | 1199 | — |
| 5503 | `tsumugi_research` | 4 | 0 | 1199 | — |
| 5504 | `tsumugi_progress` | 4 | 0 | 1199 | — |
| 5505 | `tsumugi_submission` | 4 | 0 | 1199 | — |
| 5506 | `samechan_notes` | 4 | 1 | 1200 | 1200 |
| 5507 | `samechan_hagal` | 4 | 0 | 1200 | — |
| 5508 | `hiyori_boundary` | 4 | 0 | 1200 | — |
| 5509 | `hiyori_shout` | 4 | 0 | 1200 | — |
| 5510 | `ayatori_decide` | 4 | 0 | 1200 | — |
| 5511 | `steve_wait` | 4 | 1 | 1201 | 1201 |
| 5512 | `da_silva_shop` | 4 | 0 | 1201 | — |
| 5513 | `sheikh_asked` | 4 | 0 | 1201 | — |
| 5514 | `master_hookah_wait` | 4 | 1 | 1202 | 1202 |
| 5515 | `noor_sand_line` | 4 | 0 | 1202 | — |
| 5516 | `tofu_regular_throat` | 4 | 0 | 1202 | — |
| 5517 | `dubai_cafe_second_bowl` | 4 | 0 | 1202 | — |

### `data/tokyo_visits.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5518 | `tsumugi` | 4 | 0 | 1202 | — |
| 5519 | `minto` | 4 | 0 | 1202 | — |
| 5520 | `rio` | 4 | 2 | 1204 | 1203、1204 |
| 5521 | `samechan` | 4 | 0 | 1204 | — |
| 5522 | `hiyori` | 4 | 0 | 1204 | — |
| 5523 | `ageha` | 4 | 0 | 1204 | — |

### `data/trpg_catalog.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5524 | `trpg_catalog` | 4 | 0 | 1204 | — |

### `remake/data/broadcast.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5525 | `ballotCategories` | 4 | 0 | 1204 | — |
| 5526 | `judgeBallot` | 4 | 2 | 1206 | 1205、1206 |
| 5527 | `nico` | 4 | 0 | 1206 | — |
| 5528 | `nicoTech` | 4 | 0 | 1206 | — |
| 5529 | `nicoCalm` | 4 | 0 | 1206 | — |
| 5530 | `nicoSpecial` | 4 | 0 | 1206 | — |
| 5531 | `step` | 4 | 0 | 1206 | — |
| 5532 | `mc` | 4 | 0 | 1206 | — |
| 5533 | `rivalFeed` | 4 | 1 | 1207 | 1207 |
| 5534 | `ticker` | 4 | 0 | 1207 | — |
| 5535 | `chapter1` | 4 | 0 | 1207 | — |
| 5536 | `chapter2` | 4 | 1 | 1208 | 1208 |
| 5537 | `chapter3` | 4 | 0 | 1208 | — |
| 5538 | `chapter4` | 4 | 0 | 1208 | — |
| 5539 | `chapter5` | 4 | 2 | 1210 | 1209、1210 |
| 5540 | `completion` | 4 | 0 | 1210 | — |

### `remake/data/casual_lime.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5541 | `naru.chats.1` | 4 | 0 | 1210 | — |
| 5542 | `naru.chats.2` | 4 | 0 | 1210 | — |
| 5543 | `naru.later.1` | 4 | 0 | 1210 | — |
| 5544 | `naru.later.2` | 4 | 0 | 1210 | — |
| 5545 | `naru.later.3` | 4 | 0 | 1210 | — |
| 5546 | `naru.later.4` | 4 | 0 | 1210 | — |
| 5547 | `adam.chats.1` | 4 | 0 | 1210 | — |
| 5548 | `adam.chats.2` | 4 | 0 | 1210 | — |
| 5549 | `adam.later.1` | 4 | 0 | 1210 | — |
| 5550 | `adam.later.2` | 4 | 0 | 1210 | — |
| 5551 | `adam.later.3` | 4 | 0 | 1210 | — |
| 5552 | `adam.later.4` | 4 | 0 | 1210 | — |
| 5553 | `minto.chats.1` | 4 | 0 | 1210 | — |
| 5554 | `minto.chats.2` | 4 | 0 | 1210 | — |
| 5555 | `minto.later.1` | 4 | 0 | 1210 | — |
| 5556 | `minto.later.2` | 4 | 0 | 1210 | — |
| 5557 | `minto.later.3` | 4 | 0 | 1210 | — |
| 5558 | `minto.later.4` | 4 | 0 | 1210 | — |
| 5559 | `tsumugi.chats.1` | 4 | 0 | 1210 | — |
| 5560 | `tsumugi.chats.2` | 4 | 0 | 1210 | — |
| 5561 | `tsumugi.later.1` | 4 | 0 | 1210 | — |
| 5562 | `tsumugi.later.2` | 4 | 0 | 1210 | — |
| 5563 | `tsumugi.later.3` | 4 | 0 | 1210 | — |
| 5564 | `tsumugi.later.4` | 4 | 0 | 1210 | — |
| 5565 | `rio.chats.1` | 4 | 0 | 1210 | — |
| 5566 | `rio.chats.2` | 4 | 0 | 1210 | — |
| 5567 | `rio.later.1` | 4 | 0 | 1210 | — |
| 5568 | `rio.later.2` | 4 | 0 | 1210 | — |
| 5569 | `rio.later.3` | 4 | 0 | 1210 | — |
| 5570 | `rio.later.4` | 4 | 0 | 1210 | — |
| 5571 | `ageha.chats.1` | 4 | 0 | 1210 | — |
| 5572 | `ageha.chats.2` | 4 | 0 | 1210 | — |
| 5573 | `ageha.later.1` | 4 | 0 | 1210 | — |
| 5574 | `ageha.later.2` | 4 | 0 | 1210 | — |
| 5575 | `ageha.later.3` | 4 | 0 | 1210 | — |
| 5576 | `ageha.later.4` | 4 | 0 | 1210 | — |
| 5577 | `kumicho.chats.1` | 4 | 0 | 1210 | — |
| 5578 | `kumicho.chats.2` | 4 | 0 | 1210 | — |
| 5579 | `kumicho.later.1` | 4 | 0 | 1210 | — |
| 5580 | `kumicho.later.2` | 4 | 0 | 1210 | — |
| 5581 | `kumicho.later.3` | 4 | 0 | 1210 | — |
| 5582 | `kumicho.later.4` | 4 | 0 | 1210 | — |
| 5583 | `kuraudo.chats.1` | 4 | 0 | 1210 | — |
| 5584 | `kuraudo.chats.2` | 4 | 0 | 1210 | — |
| 5585 | `kuraudo.later.1` | 4 | 0 | 1210 | — |
| 5586 | `kuraudo.later.2` | 4 | 0 | 1210 | — |
| 5587 | `kuraudo.later.3` | 4 | 0 | 1210 | — |
| 5588 | `kuraudo.later.4` | 4 | 0 | 1210 | — |
| 5589 | `ayatori.chats.1` | 4 | 0 | 1210 | — |
| 5590 | `ayatori.chats.2` | 4 | 0 | 1210 | — |
| 5591 | `ayatori.later.1` | 4 | 0 | 1210 | — |
| 5592 | `ayatori.later.2` | 4 | 0 | 1210 | — |
| 5593 | `ayatori.later.3` | 4 | 0 | 1210 | — |
| 5594 | `ayatori.later.4` | 4 | 0 | 1210 | — |
| 5595 | `steve.chats.1` | 4 | 0 | 1210 | — |
| 5596 | `steve.chats.2` | 4 | 1 | 1211 | 1211 |
| 5597 | `steve.later.1` | 4 | 0 | 1211 | — |
| 5598 | `steve.later.2` | 4 | 0 | 1211 | — |
| 5599 | `steve.later.3` | 4 | 0 | 1211 | — |
| 5600 | `steve.later.4` | 4 | 1 | 1212 | 1212 |
| 5601 | `volk.chats.1` | 4 | 0 | 1212 | — |
| 5602 | `volk.chats.2` | 4 | 0 | 1212 | — |
| 5603 | `volk.later.1` | 4 | 0 | 1212 | — |
| 5604 | `volk.later.2` | 4 | 0 | 1212 | — |
| 5605 | `volk.later.3` | 4 | 0 | 1212 | — |
| 5606 | `volk.later.4` | 4 | 0 | 1212 | — |
| 5607 | `master_hookah.chats.1` | 4 | 0 | 1212 | — |
| 5608 | `master_hookah.chats.2` | 4 | 0 | 1212 | — |
| 5609 | `master_hookah.later.1` | 4 | 0 | 1212 | — |
| 5610 | `master_hookah.later.2` | 4 | 0 | 1212 | — |
| 5611 | `master_hookah.later.3` | 4 | 1 | 1213 | 1213 |
| 5612 | `master_hookah.later.4` | 4 | 1 | 1214 | 1214 |
| 5613 | `da_silva.chats.1` | 4 | 0 | 1214 | — |
| 5614 | `da_silva.chats.2` | 4 | 0 | 1214 | — |
| 5615 | `da_silva.later.1` | 4 | 0 | 1214 | — |
| 5616 | `da_silva.later.2` | 4 | 0 | 1214 | — |
| 5617 | `da_silva.later.3` | 4 | 0 | 1214 | — |
| 5618 | `da_silva.later.4` | 4 | 0 | 1214 | — |
| 5619 | `hiyori.later.1` | 4 | 1 | 1215 | 1215 |
| 5620 | `hiyori.later.2` | 4 | 0 | 1215 | — |
| 5621 | `hiyori.later.3` | 4 | 1 | 1216 | 1216 |
| 5622 | `hiyori.later.4` | 4 | 0 | 1216 | — |
| 5623 | `hiyori.later.5` | 4 | 0 | 1216 | — |
| 5624 | `hiyori.later.6` | 4 | 0 | 1216 | — |
| 5625 | `samechan.later.1` | 4 | 0 | 1216 | — |
| 5626 | `samechan.later.2` | 4 | 0 | 1216 | — |
| 5627 | `samechan.later.3` | 4 | 0 | 1216 | — |
| 5628 | `samechan.later.4` | 4 | 0 | 1216 | — |
| 5629 | `samechan.later.5` | 4 | 0 | 1216 | — |
| 5630 | `samechan.later.6` | 4 | 0 | 1216 | — |
| 5631 | `mashiro.later.1` | 4 | 0 | 1216 | — |
| 5632 | `mashiro.later.2` | 4 | 0 | 1216 | — |
| 5633 | `mashiro.later.3` | 4 | 0 | 1216 | — |
| 5634 | `mashiro.later.4` | 4 | 0 | 1216 | — |
| 5635 | `mashiro.later.5` | 4 | 0 | 1216 | — |
| 5636 | `mashiro.later.6` | 4 | 0 | 1216 | — |
| 5637 | `mukai_master.chats.1` | 4 | 0 | 1216 | — |

### `remake/data/friends.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5638 | `sumi` | 4 | 1 | 1217 | 1217 |
| 5639 | `sumi.hangouts.1` | 4 | 0 | 1217 | — |
| 5640 | `sumi.hangouts.2` | 4 | 0 | 1217 | — |
| 5641 | `sumi.hangouts.3` | 4 | 0 | 1217 | — |
| 5642 | `sumi.hangouts.4` | 4 | 0 | 1217 | — |
| 5643 | `sumi.chats.1` | 4 | 0 | 1217 | — |
| 5644 | `sumi.chats.2` | 4 | 0 | 1217 | — |
| 5645 | `sumi.chats.3` | 4 | 0 | 1217 | — |
| 5646 | `sumi.chats.4` | 4 | 0 | 1217 | — |
| 5647 | `sumi.chats.5` | 4 | 0 | 1217 | — |
| 5648 | `sumi.chats.6` | 4 | 0 | 1217 | — |
| 5649 | `naru` | 4 | 0 | 1217 | — |
| 5650 | `naru.hangouts.1` | 4 | 1 | 1218 | 1218 |
| 5651 | `naru.hangouts.2` | 4 | 0 | 1218 | — |
| 5652 | `naru.hangouts.3` | 4 | 0 | 1218 | — |
| 5653 | `naru.hangouts.4` | 4 | 0 | 1218 | — |
| 5654 | `naru.chats.1` | 4 | 0 | 1218 | — |
| 5655 | `naru.chats.2` | 4 | 0 | 1218 | — |
| 5656 | `naru.chats.3` | 4 | 0 | 1218 | — |
| 5657 | `naru.chats.4` | 4 | 0 | 1218 | — |
| 5658 | `naru.chats.5` | 4 | 0 | 1218 | — |
| 5659 | `naru.chats.6` | 4 | 1 | 1219 | 1219 |
| 5660 | `adam` | 4 | 0 | 1219 | — |
| 5661 | `adam.hangouts.1` | 4 | 1 | 1220 | 1220 |
| 5662 | `adam.hangouts.2` | 4 | 0 | 1220 | — |
| 5663 | `adam.hangouts.3` | 4 | 0 | 1220 | — |
| 5664 | `adam.hangouts.4` | 4 | 0 | 1220 | — |
| 5665 | `adam.chats.1` | 4 | 0 | 1220 | — |
| 5666 | `adam.chats.2` | 4 | 0 | 1220 | — |
| 5667 | `adam.chats.3` | 4 | 0 | 1220 | — |
| 5668 | `adam.chats.4` | 4 | 0 | 1220 | — |
| 5669 | `adam.chats.5` | 4 | 0 | 1220 | — |
| 5670 | `adam.chats.6` | 4 | 0 | 1220 | — |
| 5671 | `tsumugi` | 4 | 1 | 1221 | 1221 |
| 5672 | `tsumugi.hangouts.1` | 4 | 0 | 1221 | — |
| 5673 | `tsumugi.hangouts.2` | 4 | 0 | 1221 | — |
| 5674 | `tsumugi.hangouts.3` | 4 | 0 | 1221 | — |
| 5675 | `tsumugi.hangouts.4` | 4 | 0 | 1221 | — |
| 5676 | `tsumugi.chats.1` | 4 | 0 | 1221 | — |
| 5677 | `tsumugi.chats.2` | 4 | 0 | 1221 | — |
| 5678 | `tsumugi.chats.3` | 4 | 0 | 1221 | — |
| 5679 | `tsumugi.chats.4` | 4 | 1 | 1222 | 1222 |
| 5680 | `tsumugi.chats.5` | 4 | 2 | 1224 | 1223、1224 |
| 5681 | `tsumugi.chats.6` | 4 | 2 | 1226 | 1225、1226 |
| 5682 | `minto` | 4 | 0 | 1226 | — |
| 5683 | `minto.hangouts.1` | 4 | 0 | 1226 | — |
| 5684 | `minto.hangouts.2` | 4 | 0 | 1226 | — |
| 5685 | `minto.hangouts.3` | 4 | 0 | 1226 | — |
| 5686 | `minto.hangouts.4` | 4 | 0 | 1226 | — |
| 5687 | `minto.chats.1` | 4 | 0 | 1226 | — |
| 5688 | `minto.chats.2` | 4 | 0 | 1226 | — |
| 5689 | `minto.chats.3` | 4 | 0 | 1226 | — |
| 5690 | `minto.chats.4` | 4 | 0 | 1226 | — |
| 5691 | `minto.chats.5` | 4 | 0 | 1226 | — |
| 5692 | `minto.chats.6` | 4 | 0 | 1226 | — |
| 5693 | `rio` | 4 | 0 | 1226 | — |
| 5694 | `rio.hangouts.1` | 4 | 1 | 1227 | 1227 |
| 5695 | `rio.hangouts.2` | 4 | 0 | 1227 | — |
| 5696 | `rio.hangouts.3` | 4 | 0 | 1227 | — |
| 5697 | `rio.hangouts.4` | 4 | 0 | 1227 | — |
| 5698 | `rio.chats.1` | 4 | 0 | 1227 | — |
| 5699 | `rio.chats.2` | 4 | 0 | 1227 | — |
| 5700 | `rio.chats.3` | 4 | 0 | 1227 | — |
| 5701 | `rio.chats.4` | 4 | 0 | 1227 | — |
| 5702 | `rio.chats.5` | 4 | 0 | 1227 | — |
| 5703 | `rio.chats.6` | 4 | 0 | 1227 | — |
| 5704 | `kumicho` | 4 | 0 | 1227 | — |
| 5705 | `kumicho.hangouts.1` | 4 | 0 | 1227 | — |
| 5706 | `kumicho.hangouts.2` | 4 | 0 | 1227 | — |
| 5707 | `kumicho.hangouts.3` | 4 | 0 | 1227 | — |
| 5708 | `kumicho.hangouts.4` | 4 | 0 | 1227 | — |
| 5709 | `kumicho.chats.1` | 4 | 0 | 1227 | — |
| 5710 | `kumicho.chats.2` | 4 | 0 | 1227 | — |
| 5711 | `kumicho.chats.3` | 4 | 0 | 1227 | — |
| 5712 | `kumicho.chats.4` | 4 | 0 | 1227 | — |
| 5713 | `kumicho.chats.5` | 4 | 0 | 1227 | — |
| 5714 | `kumicho.chats.6` | 4 | 0 | 1227 | — |
| 5715 | `kuraudo` | 4 | 0 | 1227 | — |
| 5716 | `kuraudo.hangouts.1` | 4 | 0 | 1227 | — |
| 5717 | `kuraudo.hangouts.2` | 4 | 0 | 1227 | — |
| 5718 | `kuraudo.hangouts.3` | 4 | 0 | 1227 | — |
| 5719 | `kuraudo.hangouts.4` | 4 | 0 | 1227 | — |
| 5720 | `kuraudo.chats.1` | 4 | 0 | 1227 | — |
| 5721 | `kuraudo.chats.2` | 4 | 0 | 1227 | — |
| 5722 | `kuraudo.chats.3` | 4 | 0 | 1227 | — |
| 5723 | `kuraudo.chats.4` | 4 | 0 | 1227 | — |
| 5724 | `kuraudo.chats.5` | 4 | 0 | 1227 | — |
| 5725 | `kuraudo.chats.6` | 4 | 0 | 1227 | — |
| 5726 | `hiyori` | 4 | 1 | 1228 | 1228 |
| 5727 | `hiyori.chats.1` | 4 | 0 | 1228 | — |
| 5728 | `hiyori.chats.2` | 4 | 1 | 1229 | 1229 |
| 5729 | `hiyori.chats.3` | 4 | 1 | 1230 | 1230 |
| 5730 | `hiyori.chats.4` | 4 | 0 | 1230 | — |
| 5731 | `hiyori.chats.5` | 4 | 0 | 1230 | — |
| 5732 | `hiyori.chats.6` | 4 | 1 | 1231 | 1231 |
| 5733 | `hiyori.hangouts.1` | 4 | 0 | 1231 | — |
| 5734 | `hiyori.hangouts.2` | 4 | 0 | 1231 | — |
| 5735 | `hiyori.hangouts.3` | 4 | 1 | 1232 | 1232 |
| 5736 | `hiyori.hangouts.4` | 4 | 0 | 1232 | — |
| 5737 | `mashiro` | 4 | 0 | 1232 | — |
| 5738 | `mashiro.hangouts.1` | 4 | 0 | 1232 | — |
| 5739 | `mashiro.hangouts.2` | 4 | 0 | 1232 | — |
| 5740 | `mashiro.hangouts.3` | 4 | 0 | 1232 | — |
| 5741 | `mashiro.hangouts.4` | 4 | 0 | 1232 | — |
| 5742 | `mashiro.chats.1` | 4 | 0 | 1232 | — |
| 5743 | `mashiro.chats.2` | 4 | 0 | 1232 | — |
| 5744 | `mashiro.chats.3` | 4 | 0 | 1232 | — |
| 5745 | `mashiro.chats.4` | 4 | 1 | 1233 | 1233 |
| 5746 | `mashiro.chats.5` | 4 | 1 | 1234 | 1234 |
| 5747 | `mashiro.chats.6` | 4 | 1 | 1235 | 1235 |
| 5748 | `ageha` | 4 | 0 | 1235 | — |
| 5749 | `ageha.hangouts.1` | 4 | 0 | 1235 | — |
| 5750 | `ageha.hangouts.2` | 4 | 0 | 1235 | — |
| 5751 | `ageha.hangouts.3` | 4 | 0 | 1235 | — |
| 5752 | `ageha.hangouts.4` | 4 | 0 | 1235 | — |
| 5753 | `ageha.chats.1` | 4 | 0 | 1235 | — |
| 5754 | `ageha.chats.2` | 4 | 0 | 1235 | — |
| 5755 | `ageha.chats.3` | 4 | 0 | 1235 | — |
| 5756 | `ageha.chats.4` | 4 | 2 | 1237 | 1236、1237 |
| 5757 | `ageha.chats.5` | 4 | 2 | 1239 | 1238、1239 |
| 5758 | `ageha.chats.6` | 4 | 2 | 1241 | 1240、1241 |
| 5759 | `samechan` | 4 | 1 | 1242 | 1242 |
| 5760 | `samechan.hangouts.1` | 4 | 0 | 1242 | — |
| 5761 | `samechan.hangouts.2` | 4 | 0 | 1242 | — |
| 5762 | `samechan.hangouts.3` | 4 | 0 | 1242 | — |
| 5763 | `samechan.hangouts.4` | 4 | 0 | 1242 | — |
| 5764 | `samechan.chats.1` | 4 | 0 | 1242 | — |
| 5765 | `samechan.chats.2` | 4 | 0 | 1242 | — |
| 5766 | `samechan.chats.3` | 4 | 1 | 1243 | 1243 |
| 5767 | `samechan.chats.4` | 4 | 0 | 1243 | — |
| 5768 | `samechan.chats.5` | 4 | 1 | 1244 | 1244 |
| 5769 | `samechan.chats.6` | 4 | 0 | 1244 | — |
| 5770 | `ayatori` | 4 | 1 | 1245 | 1245 |
| 5771 | `ayatori.hangouts.1` | 4 | 0 | 1245 | — |
| 5772 | `ayatori.hangouts.2` | 4 | 0 | 1245 | — |
| 5773 | `ayatori.hangouts.3` | 4 | 0 | 1245 | — |
| 5774 | `ayatori.hangouts.4` | 4 | 0 | 1245 | — |
| 5775 | `ayatori.chats.1` | 4 | 0 | 1245 | — |
| 5776 | `ayatori.chats.2` | 4 | 0 | 1245 | — |
| 5777 | `ayatori.chats.3` | 4 | 1 | 1246 | 1246 |
| 5778 | `ayatori.chats.4` | 4 | 3 | 1249 | 1247、1248、1249 |
| 5779 | `ayatori.chats.5` | 4 | 2 | 1251 | 1250、1251 |
| 5780 | `ayatori.chats.6` | 4 | 2 | 1253 | 1252、1253 |
| 5781 | `steve` | 4 | 0 | 1253 | — |
| 5782 | `steve.hangouts.1` | 4 | 0 | 1253 | — |
| 5783 | `steve.hangouts.2` | 4 | 1 | 1254 | 1254 |
| 5784 | `steve.hangouts.3` | 4 | 0 | 1254 | — |
| 5785 | `steve.hangouts.4` | 4 | 0 | 1254 | — |
| 5786 | `steve.chats.1` | 4 | 0 | 1254 | — |
| 5787 | `steve.chats.2` | 4 | 0 | 1254 | — |
| 5788 | `steve.chats.3` | 4 | 0 | 1254 | — |
| 5789 | `steve.chats.4` | 4 | 0 | 1254 | — |
| 5790 | `steve.chats.5` | 4 | 0 | 1254 | — |
| 5791 | `steve.chats.6` | 4 | 0 | 1254 | — |
| 5792 | `volk` | 4 | 0 | 1254 | — |
| 5793 | `volk.hangouts.1` | 4 | 0 | 1254 | — |
| 5794 | `volk.hangouts.2` | 4 | 0 | 1254 | — |
| 5795 | `volk.hangouts.3` | 4 | 0 | 1254 | — |
| 5796 | `volk.hangouts.4` | 4 | 0 | 1254 | — |
| 5797 | `volk.chats.1` | 4 | 0 | 1254 | — |
| 5798 | `volk.chats.2` | 4 | 0 | 1254 | — |
| 5799 | `volk.chats.3` | 4 | 1 | 1255 | 1255 |
| 5800 | `volk.chats.4` | 4 | 0 | 1255 | — |
| 5801 | `volk.chats.5` | 4 | 0 | 1255 | — |
| 5802 | `volk.chats.6` | 4 | 0 | 1255 | — |
| 5803 | `master_hookah` | 4 | 0 | 1255 | — |
| 5804 | `master_hookah.chats.1` | 4 | 1 | 1256 | 1256 |
| 5805 | `master_hookah.chats.2` | 4 | 0 | 1256 | — |
| 5806 | `master_hookah.chats.3` | 4 | 0 | 1256 | — |
| 5807 | `master_hookah.chats.4` | 4 | 0 | 1256 | — |
| 5808 | `master_hookah.chats.5` | 4 | 0 | 1256 | — |
| 5809 | `master_hookah.chats.6` | 4 | 1 | 1257 | 1257 |
| 5810 | `da_silva` | 4 | 0 | 1257 | — |
| 5811 | `da_silva.hangouts.1` | 4 | 0 | 1257 | — |
| 5812 | `da_silva.hangouts.2` | 4 | 0 | 1257 | — |
| 5813 | `da_silva.hangouts.3` | 4 | 0 | 1257 | — |
| 5814 | `da_silva.hangouts.4` | 4 | 0 | 1257 | — |
| 5815 | `da_silva.chats.1` | 4 | 0 | 1257 | — |
| 5816 | `da_silva.chats.2` | 4 | 0 | 1257 | — |
| 5817 | `da_silva.chats.3` | 4 | 0 | 1257 | — |
| 5818 | `da_silva.chats.4` | 4 | 0 | 1257 | — |
| 5819 | `da_silva.chats.5` | 4 | 0 | 1257 | — |
| 5820 | `da_silva.chats.6` | 4 | 0 | 1257 | — |

### `remake/data/lime_media.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5821 | `lime_media` | 4 | 0 | 1257 | — |

### `remake/data/lover.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5822 | `inviteConfirm` | 4 | 0 | 1257 | — |
| 5823 | `firstDate` | 4 | 0 | 1257 | — |
| 5824 | `anniversaryInvite` | 4 | 0 | 1257 | — |
| 5825 | `postponeLines` | 4 | 1 | 1258 | 1258 |
| 5826 | `inviteLines` | 4 | 0 | 1258 | — |
| 5827 | `inviteLinesMax` | 4 | 1 | 1259 | 1259 |
| 5828 | `declineLines` | 4 | 0 | 1259 | — |
| 5829 | `privateAccount` | 4 | 0 | 1259 | — |
| 5830 | `morning` | 4 | 1 | 1260 | 1260 |
| 5831 | `morning_away` | 4 | 2 | 1262 | 1261、1262 |
| 5832 | `morningStamp` | 4 | 1 | 1263 | 1263 |
| 5833 | `anniversary` | 4 | 1 | 1264 | 1264 |
| 5834 | `anniversary_away` | 4 | 0 | 1264 | — |
| 5835 | `gameday` | 4 | 2 | 1266 | 1265、1266 |
| 5836 | `gameday_rival` | 4 | 0 | 1266 | — |
| 5837 | `gameday_away` | 4 | 0 | 1266 | — |
| 5838 | `venues` | 4 | 0 | 1266 | — |
| 5839 | `dates.tsumugi` | 4 | 2 | 1268 | 1267、1268 |
| 5840 | `dates.tsumugi.topics.1` | 4 | 1 | 1269 | 1269 |
| 5841 | `dates.tsumugi.topics.2` | 4 | 0 | 1269 | — |
| 5842 | `dates.tsumugi.topics.3` | 4 | 0 | 1269 | — |
| 5843 | `dates.tsumugi.topics.4` | 4 | 0 | 1269 | — |
| 5844 | `dates.tsumugi.topics.5` | 4 | 0 | 1269 | — |
| 5845 | `dates.tsumugi.topics.6` | 4 | 0 | 1269 | — |
| 5846 | `dates.minto` | 4 | 1 | 1270 | 1270 |
| 5847 | `dates.minto.topics.1` | 4 | 1 | 1271 | 1271 |
| 5848 | `dates.minto.topics.2` | 4 | 0 | 1271 | — |
| 5849 | `dates.minto.topics.3` | 4 | 0 | 1271 | — |
| 5850 | `dates.minto.topics.4` | 4 | 0 | 1271 | — |
| 5851 | `dates.minto.topics.5` | 4 | 0 | 1271 | — |
| 5852 | `dates.minto.topics.6` | 4 | 0 | 1271 | — |
| 5853 | `dates.rio` | 4 | 1 | 1272 | 1272 |
| 5854 | `dates.rio.topics.1` | 4 | 0 | 1272 | — |
| 5855 | `dates.rio.topics.2` | 4 | 0 | 1272 | — |
| 5856 | `dates.rio.topics.3` | 4 | 1 | 1273 | 1273 |
| 5857 | `dates.rio.topics.4` | 4 | 1 | 1274 | 1274 |
| 5858 | `dates.rio.topics.5` | 4 | 0 | 1274 | — |
| 5859 | `dates.rio.topics.6` | 4 | 0 | 1274 | — |
| 5860 | `dates.ageha` | 4 | 1 | 1275 | 1275 |
| 5861 | `dates.ageha.topics.1` | 4 | 0 | 1275 | — |
| 5862 | `dates.ageha.topics.2` | 4 | 0 | 1275 | — |
| 5863 | `dates.ageha.topics.3` | 4 | 0 | 1275 | — |
| 5864 | `dates.ageha.topics.4` | 4 | 0 | 1275 | — |
| 5865 | `dates.ageha.topics.5` | 4 | 0 | 1275 | — |
| 5866 | `dates.ageha.topics.6` | 4 | 1 | 1276 | 1276 |
| 5867 | `dates.hiyori` | 4 | 1 | 1277 | 1277 |
| 5868 | `dates.hiyori.topics.1` | 4 | 0 | 1277 | — |
| 5869 | `dates.hiyori.topics.2` | 4 | 0 | 1277 | — |
| 5870 | `dates.hiyori.topics.3` | 4 | 1 | 1278 | 1278 |
| 5871 | `dates.hiyori.topics.4` | 4 | 0 | 1278 | — |
| 5872 | `dates.hiyori.topics.5` | 4 | 0 | 1278 | — |
| 5873 | `dates.hiyori.topics.6` | 4 | 1 | 1279 | 1279 |
| 5874 | `dates.samechan` | 4 | 2 | 1281 | 1280、1281 |
| 5875 | `dates.samechan.topics.1` | 4 | 0 | 1281 | — |
| 5876 | `dates.samechan.topics.2` | 4 | 0 | 1281 | — |
| 5877 | `dates.samechan.topics.3` | 4 | 0 | 1281 | — |
| 5878 | `dates.samechan.topics.4` | 4 | 0 | 1281 | — |
| 5879 | `dates.samechan.topics.5` | 4 | 0 | 1281 | — |
| 5880 | `dates.samechan.topics.6` | 4 | 0 | 1281 | — |
| 5881 | `shortDates.tsumugi.kemurikusa` | 4 | 0 | 1281 | — |
| 5882 | `shortDates.tsumugi.eden` | 4 | 0 | 1281 | — |
| 5883 | `shortDates.tsumugi.pepermint` | 4 | 0 | 1281 | — |
| 5884 | `shortDates.tsumugi.hideaway` | 4 | 0 | 1281 | — |
| 5885 | `shortDates.minto.kemurikusa` | 4 | 0 | 1281 | — |
| 5886 | `shortDates.minto.eden` | 4 | 0 | 1281 | — |
| 5887 | `shortDates.minto.hideaway` | 4 | 0 | 1281 | — |
| 5888 | `shortDates.rio.kemurikusa` | 4 | 0 | 1281 | — |
| 5889 | `shortDates.rio.eden` | 4 | 0 | 1281 | — |
| 5890 | `shortDates.rio.pepermint` | 4 | 0 | 1281 | — |
| 5891 | `shortDates.rio.hideaway` | 4 | 0 | 1281 | — |
| 5892 | `shortDates.ageha.kemurikusa` | 4 | 0 | 1281 | — |
| 5893 | `shortDates.ageha.eden` | 4 | 0 | 1281 | — |
| 5894 | `shortDates.ageha.pepermint` | 4 | 0 | 1281 | — |
| 5895 | `shortDates.ageha.hideaway` | 4 | 0 | 1281 | — |
| 5896 | `shortDates.hiyori.kemurikusa` | 4 | 0 | 1281 | — |
| 5897 | `shortDates.hiyori.eden` | 4 | 0 | 1281 | — |
| 5898 | `shortDates.hiyori.pepermint` | 4 | 0 | 1281 | — |
| 5899 | `shortDates.hiyori.hideaway` | 4 | 0 | 1281 | — |
| 5900 | `shortDates.samechan.kemurikusa` | 4 | 0 | 1281 | — |
| 5901 | `shortDates.samechan.eden` | 4 | 0 | 1281 | — |
| 5902 | `shortDates.samechan.pepermint` | 4 | 0 | 1281 | — |
| 5903 | `shortDates.samechan.hideaway` | 4 | 0 | 1281 | — |
| 5904 | `inviteOpening` | 4 | 0 | 1281 | — |
| 5905 | `misfire` | 4 | 0 | 1281 | — |
| 5906 | `strain` | 4 | 1 | 1282 | 1282 |

### `remake/data/status_texts.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5907 | `status_texts` | 4 | 0 | 1282 | — |

## [日常・店番・手帳](coverage/06.md)

### `remake/js/daily/axe-bar-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5908 | `axe-bar-data` | 3 | 0 | 1282 | — |

### `remake/js/daily/axe-bar.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5909 | `modes` | 3 | 0 | 1282 | — |
| 5910 | `careerLine` | 3 | 0 | 1282 | — |
| 5911 | `openAxeBar` | 3 | 1 | 1283 | 1410 |

### `remake/js/daily/battle-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5912 | `battle-trial` | 3 | 0 | 1283 | — |

### `remake/js/daily/bonds.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5913 | `bonds` | 3 | 0 | 1283 | — |

### `remake/js/daily/calendar.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5914 | `prepareHiyoriRoute` | 3 | 0 | 1283 | — |
| 5915 | `runDaily` | 3 | 0 | 1283 | — |
| 5916 | `dayTitle` | 3 | 0 | 1283 | — |
| 5917 | `countdownText` | 3 | 0 | 1283 | — |
| 5918 | `phoneButton` | 3 | 1 | 1284 | 1411 |
| 5919 | `confirmLimeReminder` | 3 | 2 | 1286 | 1412、1413 |
| 5920 | `day1Errands` | 3 | 0 | 1286 | — |
| 5921 | `registerTournament` | 3 | 0 | 1286 | — |
| 5922 | `DELIVERIES` | 3 | 0 | 1286 | — |
| 5923 | `regularCustomerStory` | 3 | 0 | 1286 | — |
| 5924 | `deliver` | 3 | 0 | 1286 | — |
| 5925 | `staminaGuard` | 3 | 0 | 1286 | — |
| 5926 | `confirmRespecClose` | 3 | 0 | 1286 | — |
| 5927 | `visitWarning` | 3 | 0 | 1286 | — |
| 5928 | `confirmVisitExp` | 3 | 0 | 1286 | — |
| 5929 | `takeAction` | 3 | 0 | 1286 | — |
| 5930 | `performSpotAction` | 3 | 0 | 1286 | — |
| 5931 | `postponeUnaffordableInvitation` | 3 | 0 | 1286 | — |
| 5932 | `guardInvitation` | 3 | 0 | 1286 | — |
| 5933 | `travelToInvitation` | 3 | 0 | 1286 | — |
| 5934 | `prepareBookedDate` | 3 | 1 | 1287 | 1414 |
| 5935 | `cancelSamechanAppointment` | 3 | 0 | 1287 | — |
| 5936 | `afterAction` | 3 | 0 | 1287 | — |
| 5937 | `endDay` | 3 | 0 | 1287 | — |
| 5938 | `advanceDay` | 3 | 0 | 1287 | — |

### `remake/js/daily/cinema.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5939 | `cinema` | 3 | 0 | 1287 | — |

### `remake/js/daily/city-guests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5940 | `city-guests` | 3 | 0 | 1287 | — |

### `remake/js/daily/date-scene.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5941 | `date-scene` | 3 | 0 | 1287 | — |

### `remake/js/daily/dj-club.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5942 | `dj-club` | 3 | 0 | 1287 | — |

### `remake/js/daily/facility-icons.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5943 | `facility-icons` | 3 | 0 | 1287 | — |

### `remake/js/daily/floor-chats.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5944 | `CHAT_COMMON.L20` | 3 | 1 | 1288 | 1415 |
| 5945 | `CHAT_COMMON.L21` | 3 | 0 | 1288 | — |
| 5946 | `CHAT_COMMON.L22` | 3 | 1 | 1289 | 1416 |
| 5947 | `CHAT_COMMON.L23` | 3 | 0 | 1289 | — |
| 5948 | `CHAT_COMMON.L24` | 3 | 1 | 1290 | 1417 |
| 5949 | `CHAT_COMMON.L25` | 3 | 0 | 1290 | — |
| 5950 | `CHAT_COMMON.L26` | 3 | 1 | 1291 | 1418 |
| 5951 | `CHAT_COMMON.L27` | 3 | 0 | 1291 | — |
| 5952 | `CHAT_COMMON.L28` | 3 | 0 | 1291 | — |
| 5953 | `CHAT_COMMON.L29` | 3 | 0 | 1291 | — |
| 5954 | `CHAT_COMMON.L30` | 3 | 0 | 1291 | — |
| 5955 | `CHAT_COMMON.L31` | 3 | 0 | 1291 | — |
| 5956 | `CHAT_COMMON.L32` | 3 | 0 | 1291 | — |
| 5957 | `CHAT_COMMON.L33` | 3 | 0 | 1291 | — |
| 5958 | `CHAT_COMMON.L34` | 3 | 0 | 1291 | — |
| 5959 | `CHAT_COMMON.L35` | 3 | 1 | 1292 | 1419 |
| 5960 | `CHAT_COMMON.L36` | 3 | 0 | 1292 | — |
| 5961 | `CHAT_COMMON.L37` | 3 | 0 | 1292 | — |
| 5962 | `CHAT_COMMON.L38` | 3 | 0 | 1292 | — |
| 5963 | `CHAT_COMMON.L39` | 3 | 1 | 1293 | 1420 |
| 5964 | `CHAT_COMMON.L40` | 3 | 1 | 1294 | 1421 |
| 5965 | `CHAT_COMMON.L41` | 3 | 0 | 1294 | — |
| 5966 | `CHAT_COMMON.L42` | 3 | 0 | 1294 | — |
| 5967 | `CHAT_COMMON.L43` | 3 | 1 | 1295 | 1422 |
| 5968 | `CHAT_COMMON.L44` | 3 | 0 | 1295 | — |
| 5969 | `CHAT_COMMON.L45` | 3 | 0 | 1295 | — |
| 5970 | `CHAT_COMMON.L46` | 3 | 0 | 1295 | — |
| 5971 | `CHAT_COMMON.L47` | 3 | 0 | 1295 | — |
| 5972 | `CHAT_COMMON.L48` | 3 | 0 | 1295 | — |
| 5973 | `CHAT_COMMON.L49` | 3 | 1 | 1296 | 1423 |
| 5974 | `CHAT_COMMON.L50` | 3 | 0 | 1296 | — |
| 5975 | `CHAT_COMMON.L51` | 3 | 0 | 1296 | — |
| 5976 | `CHAT_COMMON.L52` | 3 | 0 | 1296 | — |
| 5977 | `CHAT_COMMON.L53` | 3 | 0 | 1296 | — |
| 5978 | `CHAT_COMMON.L54` | 3 | 0 | 1296 | — |
| 5979 | `CHAT_COMMON.L55` | 3 | 0 | 1296 | — |
| 5980 | `CHAT_COMMON.L56` | 3 | 0 | 1296 | — |
| 5981 | `CHAT_COMMON.L57` | 3 | 1 | 1297 | 1424 |
| 5982 | `CHAT_COMMON.L58` | 3 | 0 | 1297 | — |
| 5983 | `CHAT_COMMON.L59` | 3 | 0 | 1297 | — |
| 5984 | `CHAT_COMMON.L60` | 3 | 0 | 1297 | — |
| 5985 | `CHAT_COMMON.L61` | 3 | 0 | 1297 | — |
| 5986 | `CHAT_COMMON.L62` | 3 | 0 | 1297 | — |
| 5987 | `CHAT_COMMON.L63` | 3 | 0 | 1297 | — |
| 5988 | `CHAT_COMMON.L64` | 3 | 0 | 1297 | — |
| 5989 | `CHAT_COMMON.L65` | 3 | 0 | 1297 | — |
| 5990 | `CHAT_COMMON.L66` | 3 | 0 | 1297 | — |
| 5991 | `CHAT_COMMON.L67` | 3 | 0 | 1297 | — |
| 5992 | `CHAT_COMMON.L69` | 3 | 0 | 1297 | — |
| 5993 | `CHAT_COMMON.L70` | 3 | 0 | 1297 | — |
| 5994 | `CHAT_COMMON.L71` | 3 | 0 | 1297 | — |
| 5995 | `CHAT_COMMON.L72` | 3 | 0 | 1297 | — |
| 5996 | `CHAT_COMMON.L73` | 3 | 0 | 1297 | — |
| 5997 | `CHAT_COMMON.L74` | 3 | 0 | 1297 | — |
| 5998 | `CHAT_TONARI.L81` | 3 | 0 | 1297 | — |
| 5999 | `CHAT_TONARI.L82` | 3 | 0 | 1297 | — |
| 6000 | `CHAT_TONARI.L83` | 3 | 0 | 1297 | — |
| 6001 | `CHAT_TONARI.L84` | 3 | 0 | 1297 | — |
| 6002 | `CHAT_TONARI.L85` | 3 | 0 | 1297 | — |
| 6003 | `CHAT_TONARI.L86` | 3 | 0 | 1297 | — |
| 6004 | `CHAT_TONARI.L87` | 3 | 0 | 1297 | — |
| 6005 | `CHAT_TONARI.L88` | 3 | 0 | 1297 | — |
| 6006 | `CHAT_TONARI.L89` | 3 | 1 | 1298 | 1425 |
| 6007 | `CHAT_TONARI.L90` | 3 | 0 | 1298 | — |
| 6008 | `CHAT_TONARI.L91` | 3 | 0 | 1298 | — |
| 6009 | `CHAT_TONARI.L92` | 3 | 0 | 1298 | — |
| 6010 | `CHAT_TONARI.L93` | 3 | 0 | 1298 | — |
| 6011 | `CHAT_TONARI.L94` | 3 | 0 | 1298 | — |
| 6012 | `CHAT_TONARI.L95` | 3 | 0 | 1298 | — |
| 6013 | `CHAT_TONARI.L96` | 3 | 0 | 1298 | — |
| 6014 | `CHAT_TONARI.L97` | 3 | 1 | 1299 | 1426 |
| 6015 | `CHAT_TONARI.L98` | 3 | 0 | 1299 | — |
| 6016 | `CHAT_TONARI.L99` | 3 | 0 | 1299 | — |
| 6017 | `CHAT_TONARI.L100` | 3 | 0 | 1299 | — |
| 6018 | `CHAT_TONARI.L101` | 3 | 0 | 1299 | — |
| 6019 | `CHAT_TONARI.L102` | 3 | 0 | 1299 | — |
| 6020 | `CHAT_TONARI.L103` | 3 | 0 | 1299 | — |
| 6021 | `CHAT_TONARI.L104` | 3 | 1 | 1300 | 1427 |
| 6022 | `CHAT_TONARI.L105` | 3 | 0 | 1300 | — |
| 6023 | `CHAT_TONARI.L106` | 3 | 0 | 1300 | — |
| 6024 | `CHAT_TONARI.L107` | 3 | 0 | 1300 | — |
| 6025 | `CHAT_TONARI.L108` | 3 | 0 | 1300 | — |
| 6026 | `CHAT_TONARI.L109` | 3 | 0 | 1300 | — |
| 6027 | `CHAT_TONARI.L110` | 3 | 0 | 1300 | — |
| 6028 | `CHAT_TONARI.L111` | 3 | 0 | 1300 | — |
| 6029 | `CHAT_TONARI.L112` | 3 | 0 | 1300 | — |
| 6030 | `CHAT_TONARI.L115` | 3 | 1 | 1301 | 1428 |
| 6031 | `CHAT_TONARI.L116` | 3 | 0 | 1301 | — |
| 6032 | `CHAT_TONARI.L117` | 3 | 0 | 1301 | — |
| 6033 | `CHAT_TONARI.L118` | 3 | 1 | 1302 | 1429 |
| 6034 | `CHAT_TONARI.L119` | 3 | 0 | 1302 | — |
| 6035 | `CHAT_TONARI.L120` | 3 | 0 | 1302 | — |
| 6036 | `CHAT_TONARI.L121` | 3 | 0 | 1302 | — |
| 6037 | `CHAT_TONARI.L122` | 3 | 0 | 1302 | — |
| 6038 | `CHAT_TONARI.L123` | 3 | 0 | 1302 | — |
| 6039 | `CHAT_TONARI.L124` | 3 | 0 | 1302 | — |
| 6040 | `CHAT_TONARI.L125` | 3 | 0 | 1302 | — |
| 6041 | `CHAT_TONARI.L126` | 3 | 0 | 1302 | — |
| 6042 | `CHAT_TONARI.L127` | 3 | 0 | 1302 | — |
| 6043 | `CHAT_TONARI.L128` | 3 | 0 | 1302 | — |
| 6044 | `CHAT_TONARI.L129` | 3 | 1 | 1303 | 1430 |
| 6045 | `CHAT_TONARI.L130` | 3 | 0 | 1303 | — |
| 6046 | `CHAT_TONARI.L131` | 3 | 0 | 1303 | — |
| 6047 | `CHAT_TONARI.L132` | 3 | 0 | 1303 | — |
| 6048 | `CHAT_TONARI.L133` | 3 | 0 | 1303 | — |
| 6049 | `CHAT_TONARI.L134` | 3 | 0 | 1303 | — |
| 6050 | `CHAT_TONARI.L135` | 3 | 0 | 1303 | — |
| 6051 | `CHAT_TONARI.L136` | 3 | 1 | 1304 | 1431 |
| 6052 | `CHAT_TONARI.L137` | 3 | 1 | 1305 | 1432 |
| 6053 | `CHAT_TONARI.L138` | 3 | 0 | 1305 | — |
| 6054 | `CHAT_TONARI.L139` | 3 | 0 | 1305 | — |
| 6055 | `CHAT_TONARI.L140` | 3 | 0 | 1305 | — |
| 6056 | `CHAT_TONARI.L141` | 3 | 0 | 1305 | — |
| 6057 | `CHAT_TONARI.L142` | 3 | 0 | 1305 | — |
| 6058 | `CHAT_TONARI.L143` | 3 | 0 | 1305 | — |
| 6059 | `CHAT_TONARI.L144` | 3 | 0 | 1305 | — |
| 6060 | `CHAT_TONARI.L145` | 3 | 0 | 1305 | — |
| 6061 | `CHAT_TONARI.L146` | 3 | 0 | 1305 | — |
| 6062 | `CHAT_TONARI.L149` | 3 | 0 | 1305 | — |
| 6063 | `CHAT_TONARI.L150` | 3 | 0 | 1305 | — |
| 6064 | `CHAT_TONARI.L151` | 3 | 0 | 1305 | — |
| 6065 | `CHAT_TONARI.L152` | 3 | 0 | 1305 | — |
| 6066 | `CHAT_TONARI.L153` | 3 | 1 | 1306 | 1433 |
| 6067 | `CHAT_TONARI.L154` | 3 | 0 | 1306 | — |
| 6068 | `CHAT_TONARI.L155` | 3 | 0 | 1306 | — |
| 6069 | `CHAT_TONARI.L156` | 3 | 0 | 1306 | — |
| 6070 | `CHAT_TONARI.L157` | 3 | 0 | 1306 | — |
| 6071 | `CHAT_TONARI.L158` | 3 | 1 | 1307 | 1434 |
| 6072 | `CHAT_TONARI.L159` | 3 | 0 | 1307 | — |
| 6073 | `CHAT_TONARI.L160` | 3 | 0 | 1307 | — |
| 6074 | `CHAT_TONARI.L161` | 3 | 0 | 1307 | — |
| 6075 | `CHAT_TONARI.L162` | 3 | 0 | 1307 | — |
| 6076 | `CHAT_TONARI.L163` | 3 | 0 | 1307 | — |
| 6077 | `CHAT_TONARI.L164` | 3 | 0 | 1307 | — |
| 6078 | `CHAT_TONARI.L165` | 3 | 0 | 1307 | — |
| 6079 | `CHAT_TONARI.L166` | 3 | 0 | 1307 | — |
| 6080 | `CHAT_TONARI.L167` | 3 | 0 | 1307 | — |
| 6081 | `CHAT_TONARI.L168` | 3 | 1 | 1308 | 1435 |
| 6082 | `CHAT_TONARI.L169` | 3 | 0 | 1308 | — |
| 6083 | `CHAT_TONARI.L170` | 3 | 0 | 1308 | — |
| 6084 | `CHAT_TONARI.L171` | 3 | 0 | 1308 | — |
| 6085 | `CHAT_TONARI.L172` | 3 | 0 | 1308 | — |
| 6086 | `CHAT_TONARI.L173` | 3 | 0 | 1308 | — |
| 6087 | `CHAT_TONARI.L174` | 3 | 0 | 1308 | — |
| 6088 | `CHAT_TONARI.L175` | 3 | 0 | 1308 | — |
| 6089 | `CHAT_TONARI.L176` | 3 | 0 | 1308 | — |
| 6090 | `CHAT_TONARI.L177` | 3 | 0 | 1308 | — |
| 6091 | `CHAT_TONARI.L178` | 3 | 0 | 1308 | — |
| 6092 | `CHAT_TONARI.L179` | 3 | 0 | 1308 | — |
| 6093 | `CHAT_TONARI.L180` | 3 | 0 | 1308 | — |
| 6094 | `CHAT_MUKAI.L187` | 3 | 0 | 1308 | — |
| 6095 | `CHAT_MUKAI.L188` | 3 | 0 | 1308 | — |
| 6096 | `CHAT_MUKAI.L189` | 3 | 0 | 1308 | — |
| 6097 | `CHAT_MUKAI.L190` | 3 | 0 | 1308 | — |
| 6098 | `CHAT_MUKAI.L191` | 3 | 0 | 1308 | — |
| 6099 | `CHAT_MUKAI.L192` | 3 | 0 | 1308 | — |
| 6100 | `CHAT_MUKAI.L193` | 3 | 0 | 1308 | — |
| 6101 | `CHAT_MUKAI.L194` | 3 | 0 | 1308 | — |
| 6102 | `CHAT_MUKAI.L195` | 3 | 0 | 1308 | — |
| 6103 | `CHAT_MUKAI.L196` | 3 | 0 | 1308 | — |
| 6104 | `CHAT_MUKAI.L197` | 3 | 0 | 1308 | — |
| 6105 | `CHAT_MUKAI.L198` | 3 | 0 | 1308 | — |
| 6106 | `CHAT_MUKAI.L199` | 3 | 0 | 1308 | — |
| 6107 | `CHAT_MUKAI.L200` | 3 | 0 | 1308 | — |
| 6108 | `CHAT_MUKAI.L201` | 3 | 0 | 1308 | — |
| 6109 | `CHAT_MUKAI.L202` | 3 | 0 | 1308 | — |
| 6110 | `CHAT_MUKAI.L203` | 3 | 0 | 1308 | — |
| 6111 | `CHAT_MUKAI.L204` | 3 | 0 | 1308 | — |
| 6112 | `CHAT_MUKAI.L205` | 3 | 0 | 1308 | — |
| 6113 | `CHAT_MUKAI.L206` | 3 | 0 | 1308 | — |
| 6114 | `CHAT_MUKAI.L207` | 3 | 0 | 1308 | — |
| 6115 | `CHAT_MUKAI.L208` | 3 | 0 | 1308 | — |
| 6116 | `CHAT_MUKAI.L209` | 3 | 1 | 1309 | 1436 |
| 6117 | `CHAT_MUKAI.L210` | 3 | 0 | 1309 | — |
| 6118 | `CHAT_MUKAI.L211` | 3 | 1 | 1310 | 1437 |
| 6119 | `CHAT_MUKAI.L212` | 3 | 0 | 1310 | — |
| 6120 | `CHAT_MUKAI.L213` | 3 | 0 | 1310 | — |
| 6121 | `CHAT_MUKAI.L214` | 3 | 0 | 1310 | — |
| 6122 | `CHAT_MUKAI.L215` | 3 | 1 | 1311 | 1438 |
| 6123 | `CHAT_MUKAI.L216` | 3 | 1 | 1312 | 1439 |
| 6124 | `CHAT_MUKAI.L217` | 3 | 0 | 1312 | — |
| 6125 | `CHAT_MUKAI.L218` | 3 | 0 | 1312 | — |
| 6126 | `CHAT_MUKAI.L220` | 3 | 0 | 1312 | — |
| 6127 | `CHAT_MUKAI.L221` | 3 | 0 | 1312 | — |
| 6128 | `CHAT_MUKAI.L224` | 3 | 0 | 1312 | — |
| 6129 | `CHAT_MUKAI.L225` | 3 | 0 | 1312 | — |
| 6130 | `CHAT_MUKAI.L226` | 3 | 0 | 1312 | — |
| 6131 | `CHAT_MUKAI.L227` | 3 | 0 | 1312 | — |
| 6132 | `CHAT_MUKAI.L228` | 3 | 0 | 1312 | — |
| 6133 | `CHAT_MUKAI.L229` | 3 | 0 | 1312 | — |
| 6134 | `CHAT_MUKAI.L230` | 3 | 0 | 1312 | — |
| 6135 | `CHAT_MUKAI.L231` | 3 | 0 | 1312 | — |
| 6136 | `CHAT_MUKAI.L232` | 3 | 0 | 1312 | — |
| 6137 | `CHAT_MUKAI.L233` | 3 | 0 | 1312 | — |
| 6138 | `CHAT_MUKAI.L234` | 3 | 0 | 1312 | — |
| 6139 | `CHAT_MUKAI.L235` | 3 | 1 | 1313 | 1440 |
| 6140 | `CHAT_MUKAI.L236` | 3 | 0 | 1313 | — |
| 6141 | `CHAT_MUKAI.L237` | 3 | 0 | 1313 | — |
| 6142 | `CHAT_MUKAI.L238` | 3 | 0 | 1313 | — |
| 6143 | `CHAT_MUKAI.L239` | 3 | 1 | 1314 | 1441 |
| 6144 | `CHAT_MUKAI.L240` | 3 | 0 | 1314 | — |
| 6145 | `CHAT_MUKAI.L241` | 3 | 0 | 1314 | — |
| 6146 | `CHAT_MUKAI.L242` | 3 | 0 | 1314 | — |
| 6147 | `CHAT_MUKAI.L243` | 3 | 0 | 1314 | — |
| 6148 | `CHAT_MUKAI.L244` | 3 | 0 | 1314 | — |
| 6149 | `CHAT_MUKAI.L245` | 3 | 1 | 1315 | 1442 |
| 6150 | `CHAT_MUKAI.L246` | 3 | 0 | 1315 | — |
| 6151 | `CHAT_MUKAI.L247` | 3 | 0 | 1315 | — |
| 6152 | `CHAT_MUKAI.L248` | 3 | 0 | 1315 | — |
| 6153 | `CHAT_MUKAI.L249` | 3 | 0 | 1315 | — |
| 6154 | `CHAT_MUKAI.L250` | 3 | 1 | 1316 | 1443 |
| 6155 | `CHAT_MUKAI.L251` | 3 | 0 | 1316 | — |
| 6156 | `CHAT_MUKAI.L252` | 3 | 0 | 1316 | — |
| 6157 | `CHAT_MUKAI.L253` | 3 | 0 | 1316 | — |
| 6158 | `CHAT_MUKAI.L254` | 3 | 0 | 1316 | — |
| 6159 | `CHAT_MUKAI.L255` | 3 | 0 | 1316 | — |
| 6160 | `CHAT_MUKAI.L258` | 3 | 0 | 1316 | — |
| 6161 | `CHAT_MUKAI.L259` | 3 | 0 | 1316 | — |
| 6162 | `CHAT_MUKAI.L260` | 3 | 0 | 1316 | — |
| 6163 | `CHAT_MUKAI.L261` | 3 | 0 | 1316 | — |
| 6164 | `CHAT_MUKAI.L262` | 3 | 0 | 1316 | — |
| 6165 | `CHAT_MUKAI.L263` | 3 | 0 | 1316 | — |
| 6166 | `CHAT_MUKAI.L264` | 3 | 0 | 1316 | — |
| 6167 | `CHAT_MUKAI.L265` | 3 | 0 | 1316 | — |
| 6168 | `CHAT_MUKAI.L266` | 3 | 0 | 1316 | — |
| 6169 | `CHAT_MUKAI.L267` | 3 | 0 | 1316 | — |
| 6170 | `CHAT_MUKAI.L268` | 3 | 0 | 1316 | — |
| 6171 | `CHAT_MUKAI.L269` | 3 | 0 | 1316 | — |
| 6172 | `CHAT_MUKAI.L270` | 3 | 0 | 1316 | — |
| 6173 | `CHAT_MUKAI.L271` | 3 | 0 | 1316 | — |
| 6174 | `CHAT_MUKAI.L272` | 3 | 0 | 1316 | — |
| 6175 | `CHAT_MUKAI.L273` | 3 | 0 | 1316 | — |
| 6176 | `CHAT_MUKAI.L274` | 3 | 1 | 1317 | 1444 |
| 6177 | `CHAT_MUKAI.L275` | 3 | 0 | 1317 | — |
| 6178 | `CHAT_MUKAI.L276` | 3 | 0 | 1317 | — |
| 6179 | `CHAT_MUKAI.L277` | 3 | 0 | 1317 | — |
| 6180 | `CHAT_MUKAI.L278` | 3 | 1 | 1318 | 1445 |
| 6181 | `CHAT_MUKAI.L279` | 3 | 0 | 1318 | — |
| 6182 | `CHAT_MUKAI.L280` | 3 | 1 | 1319 | 1446 |
| 6183 | `CHAT_MUKAI.L281` | 3 | 0 | 1319 | — |
| 6184 | `CHAT_MUKAI.L282` | 3 | 0 | 1319 | — |
| 6185 | `CHAT_MUKAI.L283` | 3 | 0 | 1319 | — |
| 6186 | `CHAT_MUKAI.L284` | 3 | 1 | 1320 | 1447 |
| 6187 | `CHAT_MUKAI.L285` | 3 | 0 | 1320 | — |
| 6188 | `CHAT_MUKAI.L286` | 3 | 0 | 1320 | — |
| 6189 | `CHAT_MUKAI.L287` | 3 | 1 | 1321 | 1448 |
| 6190 | `CHAT_MUKAI.L288` | 3 | 0 | 1321 | — |
| 6191 | `CHAT_MUKAI.L289` | 3 | 0 | 1321 | — |
| 6192 | `CHAT_DUBAI.L296` | 3 | 0 | 1321 | — |
| 6193 | `CHAT_DUBAI.L297` | 3 | 0 | 1321 | — |
| 6194 | `CHAT_DUBAI.L298` | 3 | 0 | 1321 | — |
| 6195 | `CHAT_DUBAI.L299` | 3 | 0 | 1321 | — |
| 6196 | `CHAT_DUBAI.L300` | 3 | 1 | 1322 | 1449 |
| 6197 | `CHAT_DUBAI.L301` | 3 | 0 | 1322 | — |
| 6198 | `CHAT_DUBAI.L302` | 3 | 0 | 1322 | — |
| 6199 | `CHAT_DUBAI.L303` | 3 | 0 | 1322 | — |
| 6200 | `CHAT_DUBAI.L304` | 3 | 0 | 1322 | — |
| 6201 | `CHAT_DUBAI.L305` | 3 | 0 | 1322 | — |
| 6202 | `CHAT_DUBAI.L306` | 3 | 0 | 1322 | — |
| 6203 | `CHAT_DUBAI.L307` | 3 | 0 | 1322 | — |
| 6204 | `CHAT_DUBAI.L308` | 3 | 0 | 1322 | — |
| 6205 | `CHAT_DUBAI.L309` | 3 | 0 | 1322 | — |
| 6206 | `CHAT_DUBAI.L310` | 3 | 0 | 1322 | — |
| 6207 | `CHAT_DUBAI.L311` | 3 | 0 | 1322 | — |
| 6208 | `CHAT_DUBAI.L312` | 3 | 0 | 1322 | — |
| 6209 | `CHAT_DUBAI.L313` | 3 | 0 | 1322 | — |
| 6210 | `CHAT_DUBAI.L314` | 3 | 1 | 1323 | 1450 |
| 6211 | `CHAT_DUBAI.L315` | 3 | 0 | 1323 | — |
| 6212 | `CHAT_DUBAI.L316` | 3 | 0 | 1323 | — |
| 6213 | `CHAT_DUBAI.L317` | 3 | 0 | 1323 | — |
| 6214 | `CHAT_DUBAI.L318` | 3 | 0 | 1323 | — |
| 6215 | `CHAT_DUBAI.L319` | 3 | 0 | 1323 | — |
| 6216 | `CHAT_DUBAI.L320` | 3 | 0 | 1323 | — |
| 6217 | `CHAT_DUBAI.L321` | 3 | 0 | 1323 | — |
| 6218 | `CHAT_DUBAI.L322` | 3 | 1 | 1324 | 1451 |
| 6219 | `CHAT_DUBAI.L323` | 3 | 1 | 1325 | 1452 |
| 6220 | `CHAT_DUBAI.L324` | 3 | 0 | 1325 | — |
| 6221 | `CHAT_DUBAI.L325` | 3 | 1 | 1326 | 1453 |
| 6222 | `CHAT_DUBAI.L326` | 3 | 0 | 1326 | — |
| 6223 | `CHAT_DUBAI.L327` | 3 | 1 | 1327 | 1454 |
| 6224 | `CHAT_DUBAI.L330` | 3 | 0 | 1327 | — |
| 6225 | `CHAT_DUBAI.L331` | 3 | 1 | 1328 | 1455 |
| 6226 | `CHAT_DUBAI.L332` | 3 | 0 | 1328 | — |
| 6227 | `CHAT_DUBAI.L333` | 3 | 0 | 1328 | — |
| 6228 | `CHAT_DUBAI.L334` | 3 | 0 | 1328 | — |
| 6229 | `CHAT_DUBAI.L335` | 3 | 0 | 1328 | — |
| 6230 | `CHAT_DUBAI.L336` | 3 | 0 | 1328 | — |
| 6231 | `CHAT_DUBAI.L337` | 3 | 0 | 1328 | — |
| 6232 | `CHAT_DUBAI.L338` | 3 | 0 | 1328 | — |
| 6233 | `CHAT_DUBAI.L339` | 3 | 0 | 1328 | — |
| 6234 | `CHAT_DUBAI.L340` | 3 | 0 | 1328 | — |
| 6235 | `CHAT_DUBAI.L341` | 3 | 0 | 1328 | — |
| 6236 | `CHAT_DUBAI.L342` | 3 | 0 | 1328 | — |
| 6237 | `CHAT_DUBAI.L343` | 3 | 0 | 1328 | — |
| 6238 | `CHAT_DUBAI.L344` | 3 | 0 | 1328 | — |
| 6239 | `CHAT_DUBAI.L345` | 3 | 1 | 1329 | 1456 |
| 6240 | `CHAT_DUBAI.L346` | 3 | 0 | 1329 | — |
| 6241 | `CHAT_DUBAI.L347` | 3 | 0 | 1329 | — |
| 6242 | `CHAT_DUBAI.L348` | 3 | 0 | 1329 | — |
| 6243 | `CHAT_DUBAI.L349` | 3 | 0 | 1329 | — |
| 6244 | `CHAT_DUBAI.L350` | 3 | 0 | 1329 | — |
| 6245 | `CHAT_DUBAI.L351` | 3 | 0 | 1329 | — |
| 6246 | `CHAT_DUBAI.L352` | 3 | 0 | 1329 | — |
| 6247 | `CHAT_DUBAI.L353` | 3 | 0 | 1329 | — |
| 6248 | `CHAT_DUBAI.L354` | 3 | 0 | 1329 | — |
| 6249 | `CHAT_DUBAI.L355` | 3 | 0 | 1329 | — |
| 6250 | `CHAT_DUBAI.L356` | 3 | 0 | 1329 | — |
| 6251 | `CHAT_DUBAI.L357` | 3 | 0 | 1329 | — |
| 6252 | `CHAT_DUBAI.L358` | 3 | 0 | 1329 | — |
| 6253 | `CHAT_DUBAI.L359` | 3 | 0 | 1329 | — |
| 6254 | `CHAT_DUBAI.L360` | 3 | 1 | 1330 | 1457 |
| 6255 | `CHAT_DUBAI.L361` | 3 | 0 | 1330 | — |
| 6256 | `CHAT_DUBAI.L364` | 3 | 0 | 1330 | — |
| 6257 | `CHAT_DUBAI.L365` | 3 | 0 | 1330 | — |
| 6258 | `CHAT_DUBAI.L366` | 3 | 0 | 1330 | — |
| 6259 | `CHAT_DUBAI.L367` | 3 | 0 | 1330 | — |
| 6260 | `CHAT_DUBAI.L368` | 3 | 0 | 1330 | — |
| 6261 | `CHAT_DUBAI.L369` | 3 | 0 | 1330 | — |
| 6262 | `CHAT_DUBAI.L370` | 3 | 0 | 1330 | — |
| 6263 | `CHAT_DUBAI.L371` | 3 | 1 | 1331 | 1458 |
| 6264 | `CHAT_DUBAI.L372` | 3 | 0 | 1331 | — |
| 6265 | `CHAT_DUBAI.L373` | 3 | 0 | 1331 | — |
| 6266 | `CHAT_DUBAI.L374` | 3 | 0 | 1331 | — |
| 6267 | `CHAT_DUBAI.L375` | 3 | 1 | 1332 | 1459 |
| 6268 | `CHAT_DUBAI.L376` | 3 | 1 | 1333 | 1460 |
| 6269 | `CHAT_DUBAI.L377` | 3 | 0 | 1333 | — |
| 6270 | `CHAT_DUBAI.L378` | 3 | 1 | 1334 | 1461 |
| 6271 | `CHAT_DUBAI.L379` | 3 | 1 | 1335 | 1462 |
| 6272 | `CHAT_DUBAI.L380` | 3 | 0 | 1335 | — |
| 6273 | `CHAT_DUBAI.L381` | 3 | 0 | 1335 | — |
| 6274 | `CHAT_DUBAI.L382` | 3 | 0 | 1335 | — |
| 6275 | `CHAT_DUBAI.L383` | 3 | 0 | 1335 | — |
| 6276 | `CHAT_DUBAI.L384` | 3 | 0 | 1335 | — |
| 6277 | `CHAT_DUBAI.L385` | 3 | 0 | 1335 | — |
| 6278 | `CHAT_DUBAI.L386` | 3 | 0 | 1335 | — |
| 6279 | `CHAT_DUBAI.L387` | 3 | 0 | 1335 | — |
| 6280 | `CHAT_DUBAI.L388` | 3 | 0 | 1335 | — |
| 6281 | `CHAT_DUBAI.L389` | 3 | 0 | 1335 | — |
| 6282 | `CHAT_DUBAI.L390` | 3 | 0 | 1335 | — |
| 6283 | `CHAT_DUBAI.L391` | 3 | 0 | 1335 | — |
| 6284 | `CHAT_DUBAI.L392` | 3 | 0 | 1335 | — |
| 6285 | `CHAT_DUBAI.L393` | 3 | 0 | 1335 | — |
| 6286 | `CHAT_DUBAI.L394` | 3 | 0 | 1335 | — |
| 6287 | `CHAT_DUBAI.L395` | 3 | 0 | 1335 | — |
| 6288 | `CHAT_STAFF.L407` | 3 | 1 | 1336 | 1463 |
| 6289 | `CHAT_STAFF.L408` | 3 | 1 | 1337 | 1464 |
| 6290 | `CHAT_STAFF.L409` | 3 | 0 | 1337 | — |
| 6291 | `CHAT_STAFF.L410` | 3 | 0 | 1337 | — |
| 6292 | `CHAT_STAFF.L411` | 3 | 0 | 1337 | — |
| 6293 | `CHAT_STAFF.L412` | 3 | 0 | 1337 | — |
| 6294 | `CHAT_STAFF.L413` | 3 | 0 | 1337 | — |
| 6295 | `CHAT_STAFF.L414` | 3 | 1 | 1338 | 1465 |
| 6296 | `CHAT_STAFF.L415` | 3 | 0 | 1338 | — |
| 6297 | `CHAT_STAFF.L416` | 3 | 0 | 1338 | — |
| 6298 | `CHAT_STAFF.L417` | 3 | 0 | 1338 | — |
| 6299 | `CHAT_STAFF.L418` | 3 | 0 | 1338 | — |
| 6300 | `CHAT_STAFF.L419` | 3 | 0 | 1338 | — |
| 6301 | `CHAT_STAFF.L420` | 3 | 0 | 1338 | — |
| 6302 | `CHAT_STAFF.L421` | 3 | 0 | 1338 | — |
| 6303 | `CHAT_STAFF.L422` | 3 | 0 | 1338 | — |
| 6304 | `CHAT_STAFF.L423` | 3 | 1 | 1339 | 1466 |
| 6305 | `CHAT_STAFF.L424` | 3 | 0 | 1339 | — |
| 6306 | `CHAT_STAFF.L425` | 3 | 0 | 1339 | — |
| 6307 | `CHAT_STAFF.L426` | 3 | 0 | 1339 | — |
| 6308 | `CHAT_STAFF.L427` | 3 | 0 | 1339 | — |
| 6309 | `CHAT_STAFF.L428` | 3 | 0 | 1339 | — |
| 6310 | `CHAT_STAFF.L429` | 3 | 0 | 1339 | — |
| 6311 | `CHAT_STAFF.L430` | 3 | 0 | 1339 | — |
| 6312 | `CHAT_STAFF.L431` | 3 | 0 | 1339 | — |
| 6313 | `CHAT_STAFF.L432` | 3 | 0 | 1339 | — |
| 6314 | `CHAT_STAFF.L433` | 3 | 0 | 1339 | — |
| 6315 | `CHAT_STAFF.L434` | 3 | 0 | 1339 | — |
| 6316 | `CHAT_STAFF.L435` | 3 | 0 | 1339 | — |
| 6317 | `CHAT_STAFF.L436` | 3 | 0 | 1339 | — |
| 6318 | `CHAT_STAFF.L437` | 3 | 0 | 1339 | — |
| 6319 | `CHAT_STAFF.L438` | 3 | 0 | 1339 | — |
| 6320 | `VISITOR_CHATS.L456` | 3 | 0 | 1339 | — |
| 6321 | `VISITOR_CHATS.L457` | 3 | 0 | 1339 | — |
| 6322 | `VISITOR_CHATS.L458` | 3 | 0 | 1339 | — |
| 6323 | `VISITOR_CHATS.L459` | 3 | 0 | 1339 | — |
| 6324 | `VISITOR_CHATS.L460` | 3 | 0 | 1339 | — |
| 6325 | `VISITOR_CHATS.L461` | 3 | 0 | 1339 | — |
| 6326 | `VISITOR_CHATS.L462` | 3 | 0 | 1339 | — |
| 6327 | `VISITOR_CHATS.L463` | 3 | 0 | 1339 | — |
| 6328 | `VISITOR_CHATS.L467` | 3 | 0 | 1339 | — |
| 6329 | `VISITOR_CHATS.L468` | 3 | 0 | 1339 | — |
| 6330 | `VISITOR_CHATS.L469` | 3 | 0 | 1339 | — |
| 6331 | `VISITOR_CHATS.L470` | 3 | 0 | 1339 | — |
| 6332 | `VISITOR_CHATS.L471` | 3 | 0 | 1339 | — |
| 6333 | `VISITOR_CHATS.L472` | 3 | 1 | 1340 | 1467 |
| 6334 | `VISITOR_CHATS.L473` | 3 | 0 | 1340 | — |
| 6335 | `VISITOR_CHATS.L474` | 3 | 0 | 1340 | — |
| 6336 | `VISITOR_CHATS.L478` | 3 | 0 | 1340 | — |
| 6337 | `VISITOR_CHATS.L479` | 3 | 1 | 1341 | 1468 |
| 6338 | `VISITOR_CHATS.L480` | 3 | 0 | 1341 | — |
| 6339 | `VISITOR_CHATS.L481` | 3 | 0 | 1341 | — |
| 6340 | `VISITOR_CHATS.L482` | 3 | 0 | 1341 | — |
| 6341 | `VISITOR_CHATS.L483` | 3 | 0 | 1341 | — |
| 6342 | `VISITOR_CHATS.L484` | 3 | 0 | 1341 | — |
| 6343 | `VISITOR_CHATS.L485` | 3 | 0 | 1341 | — |
| 6344 | `VISITOR_CHATS.L489` | 3 | 0 | 1341 | — |
| 6345 | `VISITOR_CHATS.L490` | 3 | 0 | 1341 | — |
| 6346 | `VISITOR_CHATS.L491` | 3 | 0 | 1341 | — |
| 6347 | `VISITOR_CHATS.L492` | 3 | 0 | 1341 | — |
| 6348 | `VISITOR_CHATS.L493` | 3 | 0 | 1341 | — |
| 6349 | `VISITOR_CHATS.L494` | 3 | 0 | 1341 | — |
| 6350 | `VISITOR_CHATS.L495` | 3 | 0 | 1341 | — |
| 6351 | `VISITOR_CHATS.L496` | 3 | 1 | 1342 | 1469 |
| 6352 | `VISITOR_CHATS.L500` | 3 | 0 | 1342 | — |
| 6353 | `VISITOR_CHATS.L501` | 3 | 0 | 1342 | — |
| 6354 | `VISITOR_CHATS.L502` | 3 | 0 | 1342 | — |
| 6355 | `VISITOR_CHATS.L503` | 3 | 0 | 1342 | — |
| 6356 | `VISITOR_CHATS.L504` | 3 | 0 | 1342 | — |
| 6357 | `VISITOR_CHATS.L505` | 3 | 0 | 1342 | — |
| 6358 | `VISITOR_CHATS.L506` | 3 | 0 | 1342 | — |
| 6359 | `VISITOR_CHATS.L507` | 3 | 0 | 1342 | — |
| 6360 | `VISITOR_CHATS.L511` | 3 | 0 | 1342 | — |
| 6361 | `VISITOR_CHATS.L512` | 3 | 0 | 1342 | — |
| 6362 | `VISITOR_CHATS.L513` | 3 | 0 | 1342 | — |
| 6363 | `VISITOR_CHATS.L514` | 3 | 0 | 1342 | — |
| 6364 | `VISITOR_CHATS.L515` | 3 | 0 | 1342 | — |
| 6365 | `VISITOR_CHATS.L516` | 3 | 0 | 1342 | — |
| 6366 | `VISITOR_CHATS.L517` | 3 | 0 | 1342 | — |
| 6367 | `VISITOR_CHATS.L518` | 3 | 0 | 1342 | — |
| 6368 | `VISITOR_CHATS.L522` | 3 | 0 | 1342 | — |
| 6369 | `VISITOR_CHATS.L523` | 3 | 0 | 1342 | — |
| 6370 | `VISITOR_CHATS.L524` | 3 | 0 | 1342 | — |
| 6371 | `VISITOR_CHATS.L525` | 3 | 0 | 1342 | — |
| 6372 | `VISITOR_CHATS.L526` | 3 | 0 | 1342 | — |
| 6373 | `VISITOR_CHATS.L527` | 3 | 0 | 1342 | — |
| 6374 | `VISITOR_CHATS.L528` | 3 | 0 | 1342 | — |
| 6375 | `VISITOR_CHATS.L529` | 3 | 1 | 1343 | 1470 |
| 6376 | `VISITOR_CHATS.L533` | 3 | 0 | 1343 | — |
| 6377 | `VISITOR_CHATS.L534` | 3 | 0 | 1343 | — |
| 6378 | `VISITOR_CHATS.L535` | 3 | 0 | 1343 | — |
| 6379 | `VISITOR_CHATS.L536` | 3 | 0 | 1343 | — |
| 6380 | `VISITOR_CHATS.L537` | 3 | 0 | 1343 | — |
| 6381 | `VISITOR_CHATS.L538` | 3 | 0 | 1343 | — |
| 6382 | `VISITOR_CHATS.L539` | 3 | 0 | 1343 | — |
| 6383 | `VISITOR_CHATS.L540` | 3 | 0 | 1343 | — |
| 6384 | `VISITOR_CHATS.L546` | 3 | 1 | 1344 | 1471 |
| 6385 | `VISITOR_CHATS.L547` | 3 | 0 | 1344 | — |
| 6386 | `VISITOR_CHATS.L548` | 3 | 0 | 1344 | — |
| 6387 | `VISITOR_CHATS.L549` | 3 | 0 | 1344 | — |
| 6388 | `VISITOR_CHATS.L550` | 3 | 1 | 1345 | 1472 |
| 6389 | `VISITOR_CHATS.L551` | 3 | 0 | 1345 | — |
| 6390 | `VISITOR_CHATS.L552` | 3 | 1 | 1346 | 1473 |
| 6391 | `VISITOR_CHATS.L553` | 3 | 1 | 1347 | 1474 |
| 6392 | `VISITOR_CHATS.L557` | 3 | 0 | 1347 | — |
| 6393 | `VISITOR_CHATS.L558` | 3 | 0 | 1347 | — |
| 6394 | `VISITOR_CHATS.L559` | 3 | 0 | 1347 | — |
| 6395 | `VISITOR_CHATS.L560` | 3 | 0 | 1347 | — |
| 6396 | `VISITOR_CHATS.L561` | 3 | 0 | 1347 | — |
| 6397 | `VISITOR_CHATS.L562` | 3 | 0 | 1347 | — |
| 6398 | `VISITOR_CHATS.L563` | 3 | 0 | 1347 | — |
| 6399 | `VISITOR_CHATS.L564` | 3 | 1 | 1348 | 1475 |
| 6400 | `VISITOR_CHATS.L568` | 3 | 0 | 1348 | — |
| 6401 | `VISITOR_CHATS.L569` | 3 | 0 | 1348 | — |
| 6402 | `VISITOR_CHATS.L570` | 3 | 0 | 1348 | — |
| 6403 | `VISITOR_CHATS.L571` | 3 | 0 | 1348 | — |
| 6404 | `VISITOR_CHATS.L572` | 3 | 0 | 1348 | — |
| 6405 | `VISITOR_CHATS.L573` | 3 | 0 | 1348 | — |
| 6406 | `VISITOR_CHATS.L574` | 3 | 1 | 1349 | 1476 |
| 6407 | `VISITOR_CHATS.L575` | 3 | 0 | 1349 | — |
| 6408 | `VISITOR_CHATS.L579` | 3 | 0 | 1349 | — |
| 6409 | `VISITOR_CHATS.L580` | 3 | 0 | 1349 | — |
| 6410 | `VISITOR_CHATS.L581` | 3 | 0 | 1349 | — |
| 6411 | `VISITOR_CHATS.L582` | 3 | 0 | 1349 | — |
| 6412 | `VISITOR_CHATS.L583` | 3 | 0 | 1349 | — |
| 6413 | `VISITOR_CHATS.L584` | 3 | 0 | 1349 | — |
| 6414 | `VISITOR_CHATS.L585` | 3 | 0 | 1349 | — |
| 6415 | `VISITOR_CHATS.L586` | 3 | 0 | 1349 | — |
| 6416 | `VISITOR_CHATS.L590` | 3 | 0 | 1349 | — |
| 6417 | `VISITOR_CHATS.L591` | 3 | 0 | 1349 | — |
| 6418 | `VISITOR_CHATS.L592` | 3 | 0 | 1349 | — |
| 6419 | `VISITOR_CHATS.L593` | 3 | 0 | 1349 | — |
| 6420 | `VISITOR_CHATS.L594` | 3 | 0 | 1349 | — |
| 6421 | `VISITOR_CHATS.L595` | 3 | 0 | 1349 | — |
| 6422 | `VISITOR_CHATS.L596` | 3 | 0 | 1349 | — |
| 6423 | `VISITOR_CHATS.L597` | 3 | 0 | 1349 | — |
| 6424 | `VISITOR_CHATS.L603` | 3 | 0 | 1349 | — |
| 6425 | `VISITOR_CHATS.L604` | 3 | 0 | 1349 | — |
| 6426 | `VISITOR_CHATS.L605` | 3 | 0 | 1349 | — |
| 6427 | `VISITOR_CHATS.L606` | 3 | 0 | 1349 | — |
| 6428 | `VISITOR_CHATS.L607` | 3 | 0 | 1349 | — |
| 6429 | `VISITOR_CHATS.L608` | 3 | 0 | 1349 | — |
| 6430 | `VISITOR_CHATS.L609` | 3 | 0 | 1349 | — |
| 6431 | `VISITOR_CHATS.L610` | 3 | 0 | 1349 | — |
| 6432 | `VISITOR_CHATS.L614` | 3 | 0 | 1349 | — |
| 6433 | `VISITOR_CHATS.L615` | 3 | 0 | 1349 | — |
| 6434 | `VISITOR_CHATS.L616` | 3 | 0 | 1349 | — |
| 6435 | `VISITOR_CHATS.L617` | 3 | 1 | 1350 | 1477 |
| 6436 | `VISITOR_CHATS.L618` | 3 | 0 | 1350 | — |
| 6437 | `VISITOR_CHATS.L619` | 3 | 0 | 1350 | — |
| 6438 | `VISITOR_CHATS.L620` | 3 | 0 | 1350 | — |
| 6439 | `VISITOR_CHATS.L621` | 3 | 0 | 1350 | — |
| 6440 | `VISITOR_CHATS.L625` | 3 | 0 | 1350 | — |
| 6441 | `VISITOR_CHATS.L626` | 3 | 0 | 1350 | — |
| 6442 | `VISITOR_CHATS.L627` | 3 | 0 | 1350 | — |
| 6443 | `VISITOR_CHATS.L628` | 3 | 0 | 1350 | — |
| 6444 | `VISITOR_CHATS.L629` | 3 | 0 | 1350 | — |
| 6445 | `VISITOR_CHATS.L630` | 3 | 0 | 1350 | — |
| 6446 | `VISITOR_CHATS.L631` | 3 | 0 | 1350 | — |
| 6447 | `VISITOR_CHATS.L632` | 3 | 1 | 1351 | 1478 |
| 6448 | `VISITOR_CHATS.L636` | 3 | 0 | 1351 | — |
| 6449 | `VISITOR_CHATS.L637` | 3 | 0 | 1351 | — |
| 6450 | `VISITOR_CHATS.L638` | 3 | 0 | 1351 | — |
| 6451 | `VISITOR_CHATS.L639` | 3 | 0 | 1351 | — |
| 6452 | `VISITOR_CHATS.L640` | 3 | 0 | 1351 | — |
| 6453 | `VISITOR_CHATS.L641` | 3 | 0 | 1351 | — |
| 6454 | `VISITOR_CHATS.L642` | 3 | 0 | 1351 | — |
| 6455 | `VISITOR_CHATS.L643` | 3 | 0 | 1351 | — |
| 6456 | `VISITOR_CHATS.L647` | 3 | 0 | 1351 | — |
| 6457 | `VISITOR_CHATS.L648` | 3 | 0 | 1351 | — |
| 6458 | `VISITOR_CHATS.L649` | 3 | 0 | 1351 | — |
| 6459 | `VISITOR_CHATS.L650` | 3 | 1 | 1352 | 1479 |
| 6460 | `VISITOR_CHATS.L651` | 3 | 0 | 1352 | — |
| 6461 | `VISITOR_CHATS.L652` | 3 | 0 | 1352 | — |
| 6462 | `VISITOR_CHATS.L653` | 3 | 1 | 1353 | 1480 |
| 6463 | `VISITOR_CHATS.L654` | 3 | 1 | 1354 | 1481 |
| 6464 | `VISITOR_CHATS.L658` | 3 | 0 | 1354 | — |
| 6465 | `VISITOR_CHATS.L659` | 3 | 0 | 1354 | — |
| 6466 | `VISITOR_CHATS.L660` | 3 | 0 | 1354 | — |
| 6467 | `VISITOR_CHATS.L661` | 3 | 1 | 1355 | 1482 |
| 6468 | `VISITOR_CHATS.L662` | 3 | 0 | 1355 | — |
| 6469 | `VISITOR_CHATS.L665` | 3 | 0 | 1355 | — |
| 6470 | `VISITOR_CHATS.L666` | 3 | 1 | 1356 | 1483 |
| 6471 | `VISITOR_CHATS.L667` | 3 | 0 | 1356 | — |
| 6472 | `VISITOR_CHATS.L668` | 3 | 0 | 1356 | — |
| 6473 | `VISITOR_CHATS.L669` | 3 | 0 | 1356 | — |
| 6474 | `VISITOR_CHATS.L672` | 3 | 0 | 1356 | — |
| 6475 | `VISITOR_CHATS.L673` | 3 | 0 | 1356 | — |
| 6476 | `VISITOR_CHATS.L674` | 3 | 0 | 1356 | — |
| 6477 | `VISITOR_CHATS.L675` | 3 | 0 | 1356 | — |
| 6478 | `VISITOR_CHATS.L676` | 3 | 0 | 1356 | — |
| 6479 | `VISITOR_CHATS.L679` | 3 | 0 | 1356 | — |
| 6480 | `VISITOR_CHATS.L680` | 3 | 0 | 1356 | — |
| 6481 | `VISITOR_CHATS.L681` | 3 | 0 | 1356 | — |
| 6482 | `VISITOR_CHATS.L682` | 3 | 0 | 1356 | — |
| 6483 | `VISITOR_CHATS.L683` | 3 | 0 | 1356 | — |
| 6484 | `VISITOR_CHATS.L686` | 3 | 0 | 1356 | — |
| 6485 | `VISITOR_CHATS.L687` | 3 | 0 | 1356 | — |
| 6486 | `VISITOR_CHATS.L688` | 3 | 0 | 1356 | — |
| 6487 | `VISITOR_CHATS.L689` | 3 | 1 | 1357 | 1484 |
| 6488 | `VISITOR_CHATS.L690` | 3 | 0 | 1357 | — |
| 6489 | `VISITOR_CHATS.L694` | 4 | 1 | 1358 | 1485 |
| 6490 | `VISITOR_CHATS.L695` | 4 | 1 | 1359 | 1486 |
| 6491 | `VISITOR_CHATS.L696` | 4 | 1 | 1360 | 1487 |
| 6492 | `VISITOR_CHATS.L697` | 4 | 1 | 1361 | 1488 |
| 6493 | `VISITOR_CHATS.L698` | 4 | 1 | 1362 | 1489 |
| 6494 | `VISITOR_CHATS.L702` | 3 | 0 | 1362 | — |
| 6495 | `VISITOR_CHATS.L703` | 3 | 0 | 1362 | — |
| 6496 | `VISITOR_CHATS.L704` | 3 | 0 | 1362 | — |
| 6497 | `VISITOR_CHATS.L705` | 3 | 0 | 1362 | — |
| 6498 | `VISITOR_CHATS.L706` | 3 | 0 | 1362 | — |
| 6499 | `CHAT_SPEAKERS.L712` | 3 | 0 | 1362 | — |

### `remake/js/daily/floor-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6500 | `FULL_NAMES` | 3 | 0 | 1362 | — |
| 6501 | `FLAVORS` | 3 | 0 | 1362 | — |

### `remake/js/daily/floor-guest-draw.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6502 | `floor-guest-draw` | 3 | 0 | 1362 | — |

### `remake/js/daily/floor-shift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6503 | `floor-shift` | 3 | 0 | 1362 | — |

### `remake/js/daily/floor-small-talk.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6504 | `stories.first.L8` | 3 | 0 | 1362 | — |
| 6505 | `stories.first.L9` | 3 | 0 | 1362 | — |
| 6506 | `stories.first.L10` | 3 | 0 | 1362 | — |
| 6507 | `stories.first.L11` | 3 | 0 | 1362 | — |
| 6508 | `stories.worker.L14` | 3 | 0 | 1362 | — |
| 6509 | `stories.worker.L15` | 3 | 0 | 1362 | — |
| 6510 | `stories.worker.L16` | 3 | 0 | 1362 | — |
| 6511 | `stories.worker.L17` | 3 | 0 | 1362 | — |
| 6512 | `stories.train.L20` | 3 | 0 | 1362 | — |
| 6513 | `stories.train.L21` | 3 | 0 | 1362 | — |
| 6514 | `stories.train.L22` | 3 | 0 | 1362 | — |
| 6515 | `stories.train.L23` | 3 | 0 | 1362 | — |
| 6516 | `stories.reader.L26` | 3 | 0 | 1362 | — |
| 6517 | `stories.reader.L27` | 3 | 0 | 1362 | — |
| 6518 | `stories.reader.L28` | 3 | 0 | 1362 | — |
| 6519 | `stories.walkers.L31` | 3 | 0 | 1362 | — |
| 6520 | `stories.walkers.L32` | 3 | 0 | 1362 | — |
| 6521 | `stories.walkers.L33` | 3 | 1 | 1363 | 1490 |
| 6522 | `stories.nose.L36` | 3 | 0 | 1363 | — |
| 6523 | `stories.nose.L37` | 3 | 0 | 1363 | — |
| 6524 | `stories.nose.L38` | 3 | 0 | 1363 | — |
| 6525 | `stories.students.L41` | 3 | 0 | 1363 | — |
| 6526 | `stories.students.L42` | 3 | 0 | 1363 | — |
| 6527 | `stories.students.L43` | 3 | 0 | 1363 | — |
| 6528 | `stories.students.L44` | 3 | 0 | 1363 | — |
| 6529 | `stories.talkers.L47` | 3 | 0 | 1363 | — |
| 6530 | `stories.talkers.L48` | 3 | 0 | 1363 | — |
| 6531 | `stories.talkers.L49` | 3 | 0 | 1363 | — |
| 6532 | `stories.elder.L52` | 3 | 0 | 1363 | — |
| 6533 | `stories.elder.L53` | 3 | 0 | 1363 | — |
| 6534 | `stories.elder.L54` | 3 | 0 | 1363 | — |
| 6535 | `stories.friends.L57` | 3 | 0 | 1363 | — |
| 6536 | `stories.friends.L58` | 3 | 0 | 1363 | — |
| 6537 | `stories.friends.L59` | 3 | 0 | 1363 | — |
| 6538 | `stories.new_tokyo.L64` | 3 | 0 | 1363 | — |
| 6539 | `stories.new_tokyo.L65` | 3 | 0 | 1363 | — |
| 6540 | `stories.new_tokyo.L66` | 3 | 0 | 1363 | — |
| 6541 | `stories.office.L69` | 3 | 0 | 1363 | — |
| 6542 | `stories.office.L70` | 3 | 0 | 1363 | — |
| 6543 | `stories.office.L71` | 3 | 0 | 1363 | — |
| 6544 | `stories.office.L72` | 3 | 0 | 1363 | — |
| 6545 | `stories.office.L73` | 3 | 0 | 1363 | — |
| 6546 | `stories.after_work.L76` | 3 | 0 | 1363 | — |
| 6547 | `stories.after_work.L77` | 3 | 0 | 1363 | — |
| 6548 | `stories.after_work.L78` | 3 | 0 | 1363 | — |
| 6549 | `stories.after_work.L79` | 3 | 0 | 1363 | — |
| 6550 | `stories.coffee_lover.L82` | 3 | 0 | 1363 | — |
| 6551 | `stories.coffee_lover.L83` | 3 | 1 | 1364 | 1491 |
| 6552 | `stories.coffee_lover.L84` | 3 | 0 | 1364 | — |
| 6553 | `stories.coffee_lover.L85` | 3 | 0 | 1364 | — |
| 6554 | `stories.remote.L88` | 3 | 0 | 1364 | — |
| 6555 | `stories.remote.L89` | 3 | 0 | 1364 | — |
| 6556 | `stories.remote.L90` | 3 | 0 | 1364 | — |
| 6557 | `stories.critic.L93` | 3 | 0 | 1364 | — |
| 6558 | `stories.critic.L94` | 3 | 0 | 1364 | — |
| 6559 | `stories.critic.L95` | 3 | 0 | 1364 | — |
| 6560 | `stories.night_pair.L98` | 3 | 0 | 1364 | — |
| 6561 | `stories.night_pair.L99` | 3 | 0 | 1364 | — |
| 6562 | `stories.night_pair.L100` | 3 | 1 | 1365 | 1492 |
| 6563 | `stories.night_pair.L101` | 3 | 0 | 1365 | — |
| 6564 | `stories.traveler.L106` | 3 | 0 | 1365 | — |
| 6565 | `stories.traveler.L107` | 3 | 1 | 1366 | 1493 |
| 6566 | `stories.traveler.L108` | 3 | 0 | 1366 | — |
| 6567 | `stories.souq_shopper.L111` | 3 | 0 | 1366 | — |
| 6568 | `stories.souq_shopper.L112` | 3 | 0 | 1366 | — |
| 6569 | `stories.souq_shopper.L113` | 3 | 0 | 1366 | — |
| 6570 | `stories.souq_shopper.L114` | 3 | 1 | 1367 | 1494 |
| 6571 | `stories.souq_shopper.L115` | 3 | 0 | 1367 | — |
| 6572 | `stories.local_regular.L118` | 3 | 0 | 1367 | — |
| 6573 | `stories.local_regular.L119` | 3 | 1 | 1368 | 1495 |
| 6574 | `stories.local_regular.L120` | 3 | 0 | 1368 | — |
| 6575 | `stories.local_regular.L121` | 3 | 0 | 1368 | — |
| 6576 | `stories.vip.L124` | 3 | 0 | 1368 | — |
| 6577 | `stories.vip.L125` | 3 | 0 | 1368 | — |
| 6578 | `stories.vip.L126` | 3 | 0 | 1368 | — |
| 6579 | `stories.majlis.L129` | 3 | 0 | 1368 | — |
| 6580 | `stories.majlis.L130` | 3 | 0 | 1368 | — |
| 6581 | `stories.majlis.L131` | 3 | 0 | 1368 | — |
| 6582 | `stories.majlis.L132` | 3 | 0 | 1368 | — |
| 6583 | `stories.pair_tour.L135` | 3 | 1 | 1369 | 1496 |
| 6584 | `stories.pair_tour.L136` | 3 | 0 | 1369 | — |
| 6585 | `stories.pair_tour.L137` | 3 | 0 | 1369 | — |
| 6586 | `stories.pair_tour.L138` | 3 | 0 | 1369 | — |
| 6587 | `stories.business.L141` | 3 | 0 | 1369 | — |
| 6588 | `stories.business.L142` | 3 | 0 | 1369 | — |
| 6589 | `stories.business.L143` | 3 | 0 | 1369 | — |

### `remake/js/daily/floor-venues.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6590 | `MUKAI_GUESTS` | 3 | 0 | 1369 | — |
| 6591 | `MUKAI_NIGHTS` | 3 | 1 | 1370 | 1497 |
| 6592 | `MUKAI_VISITORS.ayatori` | 3 | 1 | 1371 | 1498 |
| 6593 | `MUKAI_VISITORS.steve` | 3 | 1 | 1372 | 1499 |
| 6594 | `MUKAI_VISITORS.volk` | 3 | 2 | 1374 | 1500、1501 |
| 6595 | `MUKAI_VISITORS.yoru` | 3 | 0 | 1374 | — |
| 6596 | `MUKAI_RANKS` | 3 | 0 | 1374 | — |
| 6597 | `DUBAI_GUESTS` | 3 | 1 | 1375 | 1502 |
| 6598 | `DUBAI_NIGHTS` | 3 | 1 | 1376 | 1503 |
| 6599 | `DUBAI_VISITORS.naru` | 3 | 1 | 1377 | 1504 |
| 6600 | `DUBAI_VISITORS.noor` | 3 | 1 | 1378 | 1505 |
| 6601 | `DUBAI_VISITORS.da_silva` | 3 | 1 | 1379 | 1506 |
| 6602 | `DUBAI_VISITORS.master_hookah` | 3 | 2 | 1381 | 1507、1508 |
| 6603 | `DUBAI_VISITORS.sheikh` | 3 | 0 | 1381 | — |
| 6604 | `COMPANION_VISITORS.mashiro` | 3 | 1 | 1382 | 1509 |
| 6605 | `COMPANION_VISITORS.hiyori` | 3 | 7 | 1389 | 1510、1511、1512、1513、1514、1515、1516 |
| 6606 | `COMPANION_VISITORS.rio` | 3 | 4 | 1393 | 1517、1518、1519、1520 |
| 6607 | `MASHIRO_MUKAI_VISITOR` | 3 | 0 | 1393 | — |
| 6608 | `DUBAI_RANKS` | 3 | 1 | 1394 | 1521 |
| 6609 | `FLOOR_VENUES` | 3 | 2 | 1396 | 1522、1523 |
| 6610 | `floorVenuePayText` | 3 | 0 | 1396 | — |

### `remake/js/daily/home-rig.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6611 | `home-rig` | 3 | 0 | 1396 | — |

### `remake/js/daily/home-shisha.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6612 | `INTROS` | 3 | 1 | 1397 | 1524 |
| 6613 | `FLAVOR_IMPRESSIONS` | 3 | 0 | 1397 | — |
| 6614 | `homeShishaDialogue` | 3 | 0 | 1397 | — |
| 6615 | `mixTable` | 3 | 0 | 1397 | — |
| 6616 | `chooseMix` | 3 | 0 | 1397 | — |
| 6617 | `homeOptions` | 3 | 0 | 1397 | — |
| 6618 | `chooseRecipe` | 3 | 0 | 1397 | — |
| 6619 | `HOME_CRAFT_STEPS` | 3 | 0 | 1397 | — |
| 6620 | `craftHomeShisha` | 3 | 0 | 1397 | — |
| 6621 | `runHomeShisha` | 3 | 0 | 1397 | — |

### `remake/js/daily/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6622 | `mountHud` | 3 | 0 | 1397 | — |
| 6623 | `updateGrowth` | 3 | 0 | 1397 | — |
| 6624 | `updateHud` | 3 | 0 | 1397 | — |
| 6625 | `updateAwardBadge` | 3 | 0 | 1397 | — |
| 6626 | `setPhoneBadge` | 3 | 0 | 1397 | — |
| 6627 | `sleepRecoveryNote` | 3 | 0 | 1397 | — |
| 6628 | `presentSleepRecovery` | 3 | 0 | 1397 | — |

### `remake/js/daily/invitations.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6629 | `invitations` | 3 | 0 | 1397 | — |

### `remake/js/daily/kuji-prize-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6630 | `kuji-prize-art` | 3 | 0 | 1397 | — |

### `remake/js/daily/kuji-reveal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6631 | `kuji-reveal` | 3 | 0 | 1397 | — |

### `remake/js/daily/kuji.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6632 | `skinPrizeStatus` | 3 | 0 | 1397 | — |
| 6633 | `grantSkinPrize` | 3 | 0 | 1397 | — |
| 6634 | `grant` | 3 | 0 | 1397 | — |
| 6635 | `noted` | 3 | 1 | 1398 | 1525 |
| 6636 | `grantLastOne` | 3 | 0 | 1398 | — |
| 6637 | `nameList` | 3 | 0 | 1398 | — |
| 6638 | `shortPrizes` | 3 | 0 | 1398 | — |
| 6639 | `rankItems` | 3 | 0 | 1398 | — |
| 6640 | `flavorValueText` | 3 | 0 | 1398 | — |
| 6641 | `showLineup` | 3 | 1 | 1399 | 1526 |
| 6642 | `lineupCard` | 3 | 0 | 1399 | — |
| 6643 | `prizeRows` | 3 | 0 | 1399 | — |
| 6644 | `SHOP_LABEL` | 3 | 0 | 1399 | — |
| 6645 | `banner` | 3 | 0 | 1399 | — |
| 6646 | `kujiClerkLine` | 3 | 4 | 1403 | 1527、1528、1529、1530 |
| 6647 | `openKujiGuide` | 3 | 3 | 1406 | 1531、1532、1533 |
| 6648 | `kujiRows` | 3 | 0 | 1406 | — |
| 6649 | `machineOf` | 3 | 0 | 1406 | — |
| 6650 | `goodsSellRows` | 3 | 0 | 1406 | — |

### `remake/js/daily/levelup.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6651 | `levelup` | 3 | 0 | 1406 | — |

### `remake/js/daily/lover-strain.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6652 | `lover-strain` | 3 | 0 | 1406 | — |

### `remake/js/daily/map-reveals.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6653 | `map-reveals` | 3 | 0 | 1406 | — |

### `remake/js/daily/map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6654 | `pinCaption` | 3 | 0 | 1406 | — |
| 6655 | `pinSpeech` | 3 | 0 | 1406 | — |
| 6656 | `CLOSED_TAGS` | 3 | 0 | 1406 | — |
| 6657 | `timeTag` | 3 | 0 | 1406 | — |
| 6658 | `actionPreview` | 3 | 0 | 1406 | — |
| 6659 | `chooseSpot` | 3 | 0 | 1406 | — |
| 6660 | `cueMove` | 3 | 0 | 1406 | — |
| 6661 | `openMap` | 3 | 2 | 1408 | 1534、1535 |

### `remake/js/daily/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6662 | `MENU_AWARDS` | 3 | 0 | 1408 | — |
| 6663 | `MENU_TABS` | 3 | 0 | 1408 | — |
| 6664 | `MENU_CONFIG` | 3 | 0 | 1408 | — |
| 6665 | `tabHeading` | 3 | 0 | 1408 | — |
| 6666 | `openMenu` | 3 | 0 | 1408 | — |
| 6667 | `showMenu` | 3 | 0 | 1408 | — |
| 6668 | `summary` | 3 | 0 | 1408 | — |
| 6669 | `agenda` | 3 | 1 | 1409 | 1536 |
| 6670 | `writingDesk` | 3 | 0 | 1409 | — |
| 6671 | `loadout` | 3 | 0 | 1409 | — |
| 6672 | `levelMeter` | 3 | 0 | 1409 | — |
| 6673 | `growthForecast` | 3 | 0 | 1409 | — |
| 6674 | `levelStatus` | 3 | 0 | 1409 | — |
| 6675 | `lessonRow` | 3 | 0 | 1409 | — |
| 6676 | `statRows` | 3 | 0 | 1409 | — |
| 6677 | `peopleTab` | 3 | 1 | 1410 | 1537 |
| 6678 | `flavorRow` | 3 | 0 | 1410 | — |
| 6679 | `EQUIPMENT_SLOTS` | 3 | 0 | 1410 | — |
| 6680 | `comparisonRow` | 3 | 0 | 1410 | — |
| 6681 | `equipmentContents` | 3 | 0 | 1410 | — |
| 6682 | `recipeBook` | 3 | 1 | 1411 | 1538 |
| 6683 | `itemsTab` | 3 | 0 | 1411 | — |
| 6684 | `leaveRow` | 3 | 0 | 1411 | — |

### `remake/js/daily/night-events.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6685 | `night-events` | 3 | 1 | 1412 | 1539 |

### `remake/js/daily/own-recipe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6686 | `own-recipe` | 3 | 0 | 1412 | — |

### `remake/js/daily/petit-shuraba.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6687 | `petit-shuraba` | 3 | 0 | 1412 | — |

### `remake/js/daily/phone.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6688 | `scheduledInvitation` | 3 | 0 | 1412 | — |
| 6689 | `rescheduleInvitation` | 3 | 0 | 1412 | — |
| 6690 | `repairLostStoryInvitations` | 3 | 0 | 1412 | — |
| 6691 | `expireInvitations` | 3 | 0 | 1412 | — |
| 6692 | `morningMessages` | 3 | 0 | 1412 | — |
| 6693 | `messageContent` | 3 | 0 | 1412 | — |
| 6694 | `limeName` | 3 | 0 | 1412 | — |
| 6695 | `avatar` | 3 | 0 | 1412 | — |
| 6696 | `nudgeWaitingContacts` | 3 | 0 | 1412 | — |
| 6697 | `renderNotice` | 3 | 0 | 1412 | — |
| 6698 | `dayLabel` | 3 | 0 | 1412 | — |
| 6699 | `MISSED_REPLY_NOTE` | 3 | 0 | 1412 | — |
| 6700 | `clockNow` | 3 | 0 | 1412 | — |
| 6701 | `faceInfo` | 3 | 0 | 1412 | — |
| 6702 | `phoneShell` | 3 | 0 | 1412 | — |
| 6703 | `declineConflictingInvites` | 3 | 1 | 1413 | 1540 |
| 6704 | `runItem` | 3 | 6 | 1419 | 1541、1542、1543、1544、1545、1546 |
| 6705 | `openLime` | 3 | 0 | 1419 | — |
| 6706 | `COACH_TITLE` | 3 | 0 | 1419 | — |
| 6707 | `COACH_LINES` | 3 | 0 | 1419 | — |
| 6708 | `limeCoach` | 3 | 0 | 1419 | — |

### `remake/js/daily/planner.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6709 | `planner` | 3 | 0 | 1419 | — |

### `remake/js/daily/preparation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6710 | `preparation` | 3 | 0 | 1419 | — |

### `remake/js/daily/purikura-attract.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6711 | `purikura-attract` | 3 | 0 | 1419 | — |

### `remake/js/daily/purikura-studio.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6712 | `TABS` | 3 | 0 | 1419 | — |
| 6713 | `TARGETS` | 3 | 0 | 1419 | — |
| 6714 | `VIEWS` | 3 | 0 | 1419 | — |
| 6715 | `ROW_LABELS` | 3 | 0 | 1419 | — |
| 6716 | `openPurikuraStudio` | 3 | 2 | 1421 | 1547、1548 |

### `remake/js/daily/reel-emblem.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6717 | `reel-emblem` | 3 | 0 | 1421 | — |

### `remake/js/daily/reel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6718 | `expAmountWord` | 3 | 0 | 1421 | — |
| 6719 | `showExpGauge` | 3 | 0 | 1421 | — |
| 6720 | `bonusKind` | 3 | 0 | 1421 | — |
| 6721 | `recordPeriod` | 3 | 0 | 1421 | — |
| 6722 | `SETTING_HINTS` | 3 | 0 | 1421 | — |
| 6723 | `pakkiFace` | 3 | 0 | 1421 | — |
| 6724 | `buildWidget` | 3 | 0 | 1421 | — |
| 6725 | `WIN_LINES` | 3 | 0 | 1421 | — |
| 6726 | `REN_LINES` | 3 | 0 | 1421 | — |
| 6727 | `mountReel` | 3 | 0 | 1421 | — |
| 6728 | `presentNow` | 3 | 0 | 1421 | — |
| 6729 | `presentSettingChange` | 3 | 0 | 1421 | — |
| 6730 | `presentSpin` | 3 | 0 | 1421 | — |
| 6731 | `CUE_LINES` | 3 | 0 | 1421 | — |
| 6732 | `CUE_MISS` | 3 | 0 | 1421 | — |
| 6733 | `benefitLine` | 3 | 0 | 1421 | — |
| 6734 | `CEILING_HINTS` | 3 | 0 | 1421 | — |
| 6735 | `FUN_MISS` | 3 | 0 | 1421 | — |
| 6736 | `RARE_MISS` | 3 | 0 | 1421 | — |
| 6737 | `bonusName` | 3 | 0 | 1421 | — |
| 6738 | `afterStop` | 3 | 0 | 1421 | — |
| 6739 | `presentPreAnnounce` | 3 | 0 | 1421 | — |
| 6740 | `presentStopLock` | 3 | 0 | 1421 | — |
| 6741 | `settleBonus` | 3 | 0 | 1421 | — |
| 6742 | `bonusExpBadge` | 3 | 0 | 1421 | — |
| 6743 | `alignBonus` | 3 | 0 | 1421 | — |
| 6744 | `presentReverse` | 3 | 0 | 1421 | — |
| 6745 | `presentFreeze` | 3 | 0 | 1421 | — |
| 6746 | `freezeFilm` | 3 | 0 | 1421 | — |
| 6747 | `announce` | 3 | 0 | 1421 | — |
| 6748 | `counterSummary` | 3 | 0 | 1421 | — |
| 6749 | `EXP_REWARD_GUIDE` | 3 | 0 | 1421 | — |
| 6750 | `GUIDE` | 3 | 1 | 1422 | 1549 |
| 6751 | `DETAIL_GUIDE` | 3 | 0 | 1422 | — |
| 6752 | `CUE_JA` | 3 | 0 | 1422 | — |
| 6753 | `noteDigits` | 3 | 0 | 1422 | — |
| 6754 | `periodDate` | 3 | 0 | 1422 | — |
| 6755 | `noteRecords` | 3 | 1 | 1423 | 1550 |
| 6756 | `noteCounter` | 3 | 0 | 1423 | — |
| 6757 | `settingTable` | 3 | 0 | 1423 | — |
| 6758 | `noteHints` | 3 | 0 | 1423 | — |
| 6759 | `openNote` | 3 | 0 | 1423 | — |
| 6760 | `introIllustration` | 3 | 0 | 1423 | — |
| 6761 | `installReel` | 3 | 0 | 1423 | — |
| 6762 | `showIntro` | 3 | 1 | 1424 | 1551 |

### `remake/js/daily/reflection.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6763 | `reflection` | 3 | 0 | 1424 | — |

### `remake/js/daily/relationship-status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6764 | `meetingPlace` | 3 | 0 | 1424 | — |
| 6765 | `placeName` | 3 | 0 | 1424 | — |
| 6766 | `finaleHint` | 3 | 1 | 1425 | 1552 |
| 6767 | `appointment` | 3 | 0 | 1425 | — |
| 6768 | `loverHint` | 3 | 0 | 1425 | — |
| 6769 | `friendHint` | 3 | 1 | 1426 | 1553 |
| 6770 | `HIYORI_CH5_SEAT` | 3 | 1 | 1427 | 1554 |
| 6771 | `relationshipStatus` | 3 | 7 | 1434 | 1555、1556、1557、1558、1559、1560、1561 |

### `remake/js/daily/rival-ballot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6772 | `rival-ballot` | 3 | 0 | 1434 | — |

### `remake/js/daily/rival-battle.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6773 | `ASIDES` | 3 | 0 | 1434 | — |
| 6774 | `rivalBattleAside` | 3 | 0 | 1434 | — |
| 6775 | `RESULT_LINES` | 3 | 2 | 1436 | 1562、1563 |
| 6776 | `NARU_BEFORE_NOTE` | 3 | 1 | 1437 | 1564 |
| 6777 | `GENERIC_LINES` | 3 | 0 | 1437 | — |
| 6778 | `rivalBattleResultLines` | 3 | 0 | 1437 | — |
| 6779 | `runRivalBattle` | 3 | 0 | 1437 | — |

### `remake/js/daily/rival-vote-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6780 | `rival-vote-show` | 3 | 0 | 1437 | — |

### `remake/js/daily/roamers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6781 | `roamers` | 3 | 0 | 1437 | — |

### `remake/js/daily/rokuro-workshop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6782 | `rokuro-workshop` | 3 | 0 | 1437 | — |

### `remake/js/daily/romance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6783 | `romance` | 3 | 1 | 1438 | 1565 |

### `remake/js/daily/samechan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6784 | `samechan` | 3 | 0 | 1438 | — |

### `remake/js/daily/shop-catalogs.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6785 | `shop-catalogs` | 3 | 0 | 1438 | — |

### `remake/js/daily/shop-display.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6786 | `shop-display` | 3 | 0 | 1438 | — |

### `remake/js/daily/shop-product-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6787 | `shop-product-art` | 3 | 0 | 1438 | — |

### `remake/js/daily/shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6788 | `CAT_LABEL` | 3 | 0 | 1438 | — |
| 6789 | `TYPE_LABEL` | 3 | 0 | 1438 | — |
| 6790 | `productArt` | 3 | 0 | 1438 | — |
| 6791 | `shopLogo` | 3 | 0 | 1438 | — |
| 6792 | `openShop` | 3 | 1 | 1439 | 1566 |
| 6793 | `chooseShopFloor` | 3 | 0 | 1439 | — |
| 6794 | `openCounter` | 3 | 2 | 1441 | 1567、1568 |
| 6795 | `visitRio` | 3 | 0 | 1441 | — |
| 6796 | `receiveRioSample` | 3 | 0 | 1441 | — |

### `remake/js/daily/spot-access.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6797 | `spot-access` | 3 | 0 | 1441 | — |

### `remake/js/daily/spot-hours.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6798 | `spot-hours` | 3 | 1 | 1442 | 1569 |

### `remake/js/daily/spot-people.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6799 | `spot-people` | 3 | 0 | 1442 | — |

### `remake/js/daily/spots.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6800 | `SPOTS` | 3 | 0 | 1442 | — |
| 6801 | `spotDetailLabel` | 3 | 0 | 1442 | — |
| 6802 | `deliverToRival` | 3 | 0 | 1442 | — |

### `remake/js/daily/stamina-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6803 | `stamina-guide` | 3 | 1 | 1443 | 1570 |

### `remake/js/daily/station-rumors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6804 | `station-rumors` | 3 | 0 | 1443 | — |

### `remake/js/daily/status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6805 | `radar` | 3 | 0 | 1443 | — |
| 6806 | `levelChart` | 3 | 0 | 1443 | — |
| 6807 | `openStatus` | 3 | 0 | 1443 | — |
| 6808 | `meTab` | 3 | 0 | 1443 | — |
| 6809 | `peopleTab` | 3 | 0 | 1443 | — |
| 6810 | `giftNote` | 3 | 0 | 1443 | — |
| 6811 | `craftMemoRows` | 3 | 0 | 1443 | — |
| 6812 | `ownRecipeDetails` | 3 | 1 | 1444 | 1571 |
| 6813 | `recipeDetails` | 3 | 1 | 1445 | 1572 |
| 6814 | `itemsTab` | 3 | 1 | 1446 | 1573 |

### `remake/js/daily/story-contact.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6815 | `story-contact` | 3 | 1 | 1447 | 1574 |

### `remake/js/daily/tetsuko-souvenirs.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6816 | `tetsuko_souvenir_double_apple` | 3 | 1 | 1448 | 1575 |
| 6817 | `tetsuko_souvenir_cardamom` | 3 | 1 | 1449 | 1576 |
| 6818 | `tetsuko_souvenir_vanilla` | 3 | 1 | 1450 | 1577 |
| 6819 | `tetsuko_souvenir_mint` | 3 | 1 | 1451 | 1578 |
| 6820 | `tetsuko_souvenir_blueberry` | 3 | 1 | 1452 | 1579 |
| 6821 | `tetsuko_souvenir_lavender` | 3 | 1 | 1453 | 1580 |
| 6822 | `tetsuko_souvenir_peach` | 3 | 1 | 1454 | 1581 |
| 6823 | `tetsuko_souvenir_spring` | 3 | 1 | 1455 | 1582 |

### `remake/js/daily/tonari-floor-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6824 | `WISHES` | 3 | 0 | 1455 | — |
| 6825 | `MIXES` | 3 | 0 | 1455 | — |
| 6826 | `STAY_LABEL` | 3 | 0 | 1455 | — |
| 6827 | `GUESTS` | 3 | 0 | 1455 | — |
| 6828 | `UNUSUAL_GUESTS.tanned-senpai` | 3 | 0 | 1455 | — |
| 6829 | `UNUSUAL_GUESTS.plague-mask` | 3 | 0 | 1455 | — |
| 6830 | `UNUSUAL_GUESTS.convention-fan` | 3 | 0 | 1455 | — |
| 6831 | `UNUSUAL_GUESTS.buzzcut-senpai` | 3 | 0 | 1455 | — |
| 6832 | `UNUSUAL_GUESTS.handsome-junior` | 3 | 0 | 1455 | — |
| 6833 | `UNUSUAL_GUESTS.space-helmet` | 3 | 0 | 1455 | — |
| 6834 | `UNUSUAL_GUESTS.paper-crown` | 3 | 0 | 1455 | — |
| 6835 | `VISITORS.tsumugi` | 3 | 0 | 1455 | — |
| 6836 | `VISITORS.naru` | 3 | 0 | 1455 | — |
| 6837 | `VISITORS.adam` | 3 | 0 | 1455 | — |
| 6838 | `VISITORS.minto` | 3 | 0 | 1455 | — |
| 6839 | `VISITORS.ageha` | 3 | 0 | 1455 | — |
| 6840 | `VISITORS.kumicho` | 3 | 1 | 1456 | 1583 |
| 6841 | `VISITORS.kuraudo` | 3 | 0 | 1456 | — |
| 6842 | `VISITORS.samechan` | 3 | 0 | 1456 | — |
| 6843 | `RANK_LABEL` | 3 | 0 | 1456 | — |
| 6844 | `VERBS` | 3 | 0 | 1456 | — |
| 6845 | `CALLS` | 3 | 1 | 1457 | 1584 |
| 6846 | `CALL_MISS` | 3 | 0 | 1457 | — |
| 6847 | `SERVE_LINES` | 3 | 0 | 1457 | — |
| 6848 | `SEND_LINES` | 3 | 0 | 1457 | — |
| 6849 | `NIGHTS` | 3 | 1 | 1458 | 1585 |
| 6850 | `MOODS` | 3 | 0 | 1458 | — |
| 6851 | `RANKS` | 3 | 2 | 1460 | 1586、1587 |
| 6852 | `TUTORIAL` | 3 | 1 | 1461 | 1588 |

### `remake/js/daily/tonari-floor-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6853 | `tonari-floor-model` | 3 | 0 | 1461 | — |

### `remake/js/daily/tonari-floor-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6854 | `tonari-floor-stage` | 3 | 0 | 1461 | — |

### `remake/js/daily/tonari-floor-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6855 | `POP` | 3 | 0 | 1461 | — |
| 6856 | `quoted` | 3 | 0 | 1461 | — |
| 6857 | `orderLabel` | 3 | 0 | 1461 | — |
| 6858 | `attrBadge` | 3 | 0 | 1461 | — |
| 6859 | `runTonariFloor` | 3 | 3 | 1464 | 1589、1590、1591 |

### `remake/js/daily/tonari.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6860 | `shiftNote` | 3 | 0 | 1464 | — |
| 6861 | `shiftBlock` | 3 | 0 | 1464 | — |
| 6862 | `tonariWorkShift` | 3 | 0 | 1464 | — |
| 6863 | `tonariMenu` | 3 | 2 | 1466 | 1592、1593 |
| 6864 | `baitoShift` | 3 | 0 | 1466 | — |
| 6865 | `afterShiftMenu` | 3 | 1 | 1467 | 1594 |
| 6866 | `makanaiPractice` | 3 | 0 | 1467 | — |
| 6867 | `chooseDrill` | 3 | 0 | 1467 | — |
| 6868 | `serveFloor` | 3 | 0 | 1467 | — |

### `remake/js/daily/trpg-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6869 | `trpg-trial` | 3 | 0 | 1467 | — |

### `remake/js/daily/trpg.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6870 | `trpg` | 3 | 1 | 1468 | 1595 |

### `remake/js/daily/weather.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6871 | `weather` | 3 | 0 | 1468 | — |

### `remake/js/daily/work-ticket.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6872 | `work-ticket` | 3 | 0 | 1468 | — |

## [各章の進行と共通表示](coverage/07.md)

### `remake/js/chapters/battle-versus.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6873 | `LABELS` | 4 | 0 | 1468 | — |
| 6874 | `fighter` | 4 | 0 | 1468 | — |
| 6875 | `versusStage` | 4 | 0 | 1468 | — |
| 6876 | `playDuelResult` | 4 | 0 | 1468 | — |

### `remake/js/chapters/ch1-arrival.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6877 | `playTournamentArrival` | 4 | 0 | 1468 | — |

### `remake/js/chapters/ch1.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6878 | `setupHooks` | 4 | 0 | 1468 | — |
| 6879 | `resumeGame` | 4 | 0 | 1468 | — |
| 6880 | `showResumeError` | 4 | 0 | 1468 | — |
| 6881 | `preparationTip` | 4 | 0 | 1468 | — |
| 6882 | `dailyPart` | 4 | 0 | 1468 | — |
| 6883 | `nightScene` | 4 | 0 | 1468 | — |
| 6884 | `NIGHT_EVENTS` | 4 | 0 | 1468 | — |
| 6885 | `lastNight` | 4 | 0 | 1468 | — |
| 6886 | `NARU_MATCH_ASIDES` | 4 | 0 | 1468 | — |
| 6887 | `naruMatch` | 4 | 0 | 1468 | — |
| 6888 | `enterTournamentDay` | 4 | 0 | 1468 | — |
| 6889 | `openTournamentMenu` | 4 | 0 | 1468 | — |
| 6890 | `venue` | 4 | 0 | 1468 | — |
| 6891 | `interval` | 4 | 0 | 1468 | — |
| 6892 | `waitTournamentResource` | 4 | 0 | 1468 | — |
| 6893 | `tournamentDay` | 4 | 0 | 1468 | — |
| 6894 | `SAKURAI_RULE_LINES` | 4 | 0 | 1468 | — |
| 6895 | `victory` | 4 | 0 | 1468 | — |
| 6896 | `finishAfterTournament` | 4 | 1 | 1469 | 1290 |
| 6897 | `showClear` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-city-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6898 | `STOPS` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-commute.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6899 | `rideToYuzugaya` | 4 | 0 | 1469 | — |
| 6900 | `chooseMorningCity` | 4 | 0 | 1469 | — |
| 6901 | `returnCityHome` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-craft-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6902 | `CH2_CRAFT_PREP` | 4 | 0 | 1469 | — |
| 6903 | `offerCraftPrep` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6904 | `SENT` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-outings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6905 | `CITY_OUTINGS` | 4 | 0 | 1469 | — |
| 6906 | `CITY_SHOP` | 4 | 0 | 1469 | — |
| 6907 | `CITY_HALL` | 4 | 0 | 1469 | — |
| 6908 | `CITY_CHAIN` | 4 | 0 | 1469 | — |
| 6909 | `knownCityOutings` | 4 | 0 | 1469 | — |

### `remake/js/chapters/ch2-preparation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6910 | `descriptions` | 4 | 0 | 1469 | — |
| 6911 | `unknownDescriptions` | 4 | 0 | 1469 | — |
| 6912 | `PREPARATION_SPOTS` | 4 | 0 | 1469 | — |
| 6913 | `visitCityRegular` | 4 | 3 | 1472 | 1291、1292、1293 |
| 6914 | `visitPreparationSpot` | 4 | 3 | 1475 | 1294、1295、1296 |
| 6915 | `morningCityNotices` | 4 | 0 | 1475 | — |
| 6916 | `runChapterTwoPreparation` | 4 | 0 | 1475 | — |

### `remake/js/chapters/ch2-purikura.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6917 | `revisitPurikura` | 4 | 0 | 1475 | — |

### `remake/js/chapters/ch2-story-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6918 | `CH2_NIGHTS` | 4 | 0 | 1475 | — |
| 6919 | `CH2_DAY_SCENES` | 4 | 0 | 1475 | — |

### `remake/js/chapters/ch2-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6920 | `menuButton` | 4 | 0 | 1475 | — |
| 6921 | `openMenu` | 4 | 0 | 1475 | — |
| 6922 | `card` | 4 | 0 | 1475 | — |
| 6923 | `tokyoMessageGuide` | 4 | 0 | 1475 | — |
| 6924 | `commentary` | 4 | 0 | 1475 | — |
| 6925 | `renderEntry` | 4 | 1 | 1476 | 1297 |
| 6926 | `renderReady` | 4 | 0 | 1476 | — |
| 6927 | `PART_LABELS` | 4 | 0 | 1476 | — |
| 6928 | `voteReason` | 4 | 1 | 1477 | 1298 |
| 6929 | `renderVotes` | 4 | 0 | 1477 | — |
| 6930 | `renderComplete` | 4 | 0 | 1477 | — |
| 6931 | `renderError` | 4 | 0 | 1477 | — |
| 6932 | `drive` | 4 | 0 | 1477 | — |

### `remake/js/chapters/ch2.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6933 | `openChapter` | 4 | 0 | 1477 | — |
| 6934 | `renderStop` | 4 | 0 | 1477 | — |
| 6935 | `renderMap` | 4 | 0 | 1477 | — |
| 6936 | `openLimeFromMap` | 4 | 1 | 1478 | 1299 |
| 6937 | `continuePreparation` | 4 | 0 | 1478 | — |
| 6938 | `tournament` | 4 | 0 | 1478 | — |
| 6939 | `renderError` | 4 | 0 | 1478 | — |

### `remake/js/chapters/ch3-activities.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6940 | `visitChapterThreeGym` | 4 | 0 | 1478 | — |

### `remake/js/chapters/ch3-aftermath-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6941 | `CH3_AFTERMATH_SCENES` | 4 | 0 | 1478 | — |
| 6942 | `CH3_AFTERMATH_DETOURS` | 4 | 0 | 1478 | — |
| 6943 | `CH3_AFTERMATH_LESSONS` | 4 | 0 | 1478 | — |
| 6944 | `CH3_AFTERMATH_FINALES` | 4 | 0 | 1478 | — |

### `remake/js/chapters/ch3-aftermath.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6945 | `openMenu` | 4 | 0 | 1478 | — |
| 6946 | `menuButton` | 4 | 0 | 1478 | — |
| 6947 | `footerActions` | 4 | 0 | 1478 | — |
| 6948 | `card` | 4 | 0 | 1478 | — |
| 6949 | `runChapterThreeAftermath` | 4 | 0 | 1478 | — |
| 6950 | `detourActions` | 4 | 0 | 1478 | — |
| 6951 | `renderDetours` | 4 | 0 | 1478 | — |
| 6952 | `readDetour` | 4 | 0 | 1478 | — |
| 6953 | `renderAgehaConfession` | 4 | 0 | 1478 | — |
| 6954 | `renderStage` | 4 | 1 | 1479 | 1300 |
| 6955 | `renderError` | 4 | 0 | 1479 | — |

### `remake/js/chapters/ch3-map-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6956 | `TOKYO_MAP_PLACES` | 4 | 0 | 1479 | — |
| 6957 | `TOKYO_MAP_LANDMARKS` | 4 | 0 | 1479 | — |
| 6958 | `chapterThreeMapModel` | 4 | 0 | 1479 | — |

### `remake/js/chapters/ch3-map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6959 | `openChapterThreeMap` | 4 | 0 | 1479 | — |

### `remake/js/chapters/ch3-outing-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6960 | `TOKYO_OUTINGS` | 4 | 1 | 1480 | 1301 |
| 6961 | `chapterThreeOutings` | 4 | 0 | 1480 | — |

### `remake/js/chapters/ch3-outings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6962 | `visitChapterThreeOuting` | 4 | 0 | 1480 | — |

### `remake/js/chapters/ch3-party.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6963 | `openChapterThreeParty` | 4 | 0 | 1480 | — |

### `remake/js/chapters/ch3-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6964 | `chapterThreePrepEvents` | 4 | 1 | 1481 | 1302 |

### `remake/js/chapters/ch3-scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6965 | `LEGACY_SCENES` | 4 | 0 | 1481 | — |
| 6966 | `CH3_INTRO_SCENES` | 4 | 0 | 1481 | — |

### `remake/js/chapters/ch3-service.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6967 | `adjustChapterThreeService` | 4 | 0 | 1481 | — |

### `remake/js/chapters/ch3-social.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6968 | `timeLabel` | 4 | 0 | 1481 | — |
| 6969 | `wishDateLabel` | 4 | 0 | 1481 | — |
| 6970 | `tokyoVisitReminder` | 4 | 0 | 1481 | — |
| 6971 | `tripLabel` | 4 | 0 | 1481 | — |
| 6972 | `deliverTokyoVisitProposals` | 4 | 0 | 1481 | — |
| 6973 | `body` | 4 | 0 | 1481 | — |
| 6974 | `openTokyoLime` | 4 | 0 | 1481 | — |

### `remake/js/chapters/ch3-story-wiring.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6975 | `CH3_OPTIONAL_SCENES` | 4 | 1 | 1482 | 1303 |

### `remake/js/chapters/ch3-tokyo-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6976 | `PLACE_OF_LOCATION` | 4 | 0 | 1482 | — |
| 6977 | `CH3_TOKYO_SPOTS` | 4 | 0 | 1482 | — |
| 6978 | `chapterThreeTokyoDefinition` | 4 | 0 | 1482 | — |
| 6979 | `tokyoContactsShortcut` | 4 | 0 | 1482 | — |
| 6980 | `tokyoSlotEvent` | 4 | 0 | 1482 | — |
| 6981 | `tokyoNightEvent` | 4 | 0 | 1482 | — |
| 6982 | `goOuting` | 4 | 0 | 1482 | — |
| 6983 | `RIVAL_FINALES` | 4 | 0 | 1482 | — |
| 6984 | `visitRivalShop` | 4 | 0 | 1482 | — |
| 6985 | `chooseMukai` | 4 | 0 | 1482 | — |
| 6986 | `readChainHere` | 4 | 0 | 1482 | — |
| 6987 | `readMashiroBond` | 4 | 0 | 1482 | — |
| 6988 | `offerTetsuko` | 4 | 0 | 1482 | — |
| 6989 | `settleTetsukoVisit` | 4 | 0 | 1482 | — |

### `remake/js/chapters/ch3-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6990 | `PART_LABELS` | 4 | 0 | 1482 | — |
| 6991 | `menuButton` | 4 | 0 | 1482 | — |
| 6992 | `openMenu` | 4 | 0 | 1482 | — |
| 6993 | `card` | 4 | 0 | 1482 | — |
| 6994 | `matchDialogue` | 4 | 0 | 1482 | — |
| 6995 | `commentary` | 4 | 0 | 1482 | — |
| 6996 | `victoryLime` | 4 | 0 | 1482 | — |
| 6997 | `renderEntry` | 4 | 1 | 1483 | 1304 |
| 6998 | `renderReady` | 4 | 0 | 1483 | — |
| 6999 | `voteReason` | 4 | 2 | 1485 | 1305、1306 |
| 7000 | `renderVotes` | 4 | 0 | 1485 | — |
| 7001 | `renderComplete` | 4 | 1 | 1486 | 1307 |
| 7002 | `renderError` | 4 | 0 | 1486 | — |
| 7003 | `drive` | 4 | 0 | 1486 | — |

### `remake/js/chapters/ch3-trial-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7004 | `CH3_TRIALS` | 4 | 0 | 1486 | — |

### `remake/js/chapters/ch3-verdict.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7005 | `STRATEGY_LINES` | 4 | 0 | 1486 | — |
| 7006 | `SWEET_RESULT_LINES` | 4 | 0 | 1486 | — |
| 7007 | `customerLine` | 4 | 0 | 1486 | — |
| 7008 | `customerAnswer` | 4 | 0 | 1486 | — |
| 7009 | `adjustmentLines` | 4 | 1 | 1487 | 1308 |
| 7010 | `resultLines` | 4 | 0 | 1487 | — |
| 7011 | `defeatLines` | 4 | 0 | 1487 | — |

### `remake/js/chapters/ch3-wayfinding.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7012 | `createChapterThreeWayfinding` | 4 | 0 | 1487 | — |

### `remake/js/chapters/ch3.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7013 | `menuButton` | 4 | 0 | 1487 | — |
| 7014 | `openMenu` | 4 | 0 | 1487 | — |
| 7015 | `footerActions` | 4 | 0 | 1487 | — |
| 7016 | `card` | 4 | 0 | 1487 | — |
| 7017 | `loadTournament` | 4 | 0 | 1487 | — |
| 7018 | `openChapter` | 4 | 0 | 1487 | — |
| 7019 | `renderPrep` | 4 | 0 | 1487 | — |
| 7020 | `readDialogueScene` | 4 | 0 | 1487 | — |
| 7021 | `renderStage` | 4 | 1 | 1488 | 1309 |
| 7022 | `renderTokyoDaily` | 4 | 0 | 1488 | — |
| 7023 | `optionalActions` | 4 | 0 | 1488 | — |
| 7024 | `friendActions` | 4 | 0 | 1488 | — |
| 7025 | `trialActions` | 4 | 0 | 1488 | — |
| 7026 | `bondActions` | 4 | 0 | 1488 | — |
| 7027 | `renderTrials` | 4 | 0 | 1488 | — |
| 7028 | `runTrial` | 4 | 0 | 1488 | — |
| 7029 | `renderOptional` | 4 | 0 | 1488 | — |
| 7030 | `readOptional` | 4 | 0 | 1488 | — |
| 7031 | `renderFreeTime` | 4 | 0 | 1488 | — |
| 7032 | `freeTimeHint` | 4 | 0 | 1488 | — |
| 7033 | `freeTimeChoices` | 4 | 0 | 1488 | — |
| 7034 | `openTokyoMap` | 4 | 0 | 1488 | — |
| 7035 | `visitClub` | 4 | 0 | 1488 | — |
| 7036 | `renderError` | 4 | 0 | 1488 | — |

### `remake/js/chapters/ch4-beach-trial-cast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7037 | `CH4_BEACH_TRIAL_PRESETS` | 4 | 0 | 1488 | — |

### `remake/js/chapters/ch4-beach-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7038 | `openBeachTrial` | 4 | 0 | 1488 | — |

### `remake/js/chapters/ch4-camel-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7039 | `camelRaceDestination` | 4 | 1 | 1489 | 1310 |
| 7040 | `camelDailySpot` | 4 | 0 | 1489 | — |

### `remake/js/chapters/ch4-camel-race.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7041 | `visitCamelRace` | 4 | 0 | 1489 | — |

### `remake/js/chapters/ch4-desert-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7042 | `DESERT_PLACES` | 4 | 0 | 1489 | — |
| 7043 | `desertOutingStatus` | 4 | 0 | 1489 | — |
| 7044 | `desertDestinations` | 4 | 1 | 1490 | 1311 |
| 7045 | `desertDailySpots` | 4 | 0 | 1490 | — |
| 7046 | `CH5_CAFE` | 4 | 0 | 1490 | — |
| 7047 | `CH5_CAFE_FIRST` | 4 | 0 | 1490 | — |
| 7048 | `desertChapterFiveSpots` | 4 | 0 | 1490 | — |

### `remake/js/chapters/ch4-desert.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7049 | `visitDesert` | 4 | 0 | 1490 | — |

### `remake/js/chapters/ch4-dubai-cafe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7050 | `CAFE_MENU` | 4 | 0 | 1490 | — |
| 7051 | `OMAKASE_LINE` | 4 | 0 | 1490 | — |

### `remake/js/chapters/ch4-dubai-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7052 | `dubaiShiftBlock` | 4 | 0 | 1490 | — |
| 7053 | `CH4_DUBAI_SPOTS` | 4 | 0 | 1490 | — |
| 7054 | `spotNow` | 4 | 0 | 1490 | — |
| 7055 | `chapterFourDubaiDefinition` | 4 | 0 | 1490 | — |
| 7056 | `runChapterFourDubai` | 4 | 0 | 1490 | — |
| 7057 | `dueMandatory` | 4 | 0 | 1490 | — |
| 7058 | `dubaiNightEvent` | 4 | 0 | 1490 | — |
| 7059 | `naruTalkNightEvent` | 4 | 0 | 1490 | — |
| 7060 | `storyNightEvent` | 4 | 0 | 1490 | — |
| 7061 | `offerLastNightCall` | 4 | 0 | 1490 | — |
| 7062 | `performDubaiSpot` | 4 | 0 | 1490 | — |
| 7063 | `innDayCallHint` | 4 | 0 | 1490 | — |
| 7064 | `visitInn` | 4 | 0 | 1490 | — |
| 7065 | `visitRehearsal` | 4 | 0 | 1490 | — |
| 7066 | `orderAtCafe` | 4 | 0 | 1490 | — |
| 7067 | `visitInnChain` | 4 | 0 | 1490 | — |
| 7068 | `visitStall` | 4 | 1 | 1491 | 1312 |

### `remake/js/chapters/ch4-dubai-local.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7069 | `dirhamText` | 4 | 0 | 1491 | — |
| 7070 | `priceText` | 4 | 0 | 1491 | — |
| 7071 | `DUBAI_HEAT` | 4 | 0 | 1491 | — |
| 7072 | `STALL_MENU` | 4 | 0 | 1491 | — |

### `remake/js/chapters/ch4-lovers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7073 | `CH4_LOVERS_CALL` | 4 | 1 | 1492 | 1313 |
| 7074 | `chapterFourLoversScript` | 4 | 0 | 1492 | — |

### `remake/js/chapters/ch4-map-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7075 | `DUBAI_MAP_PLACES` | 4 | 0 | 1492 | — |
| 7076 | `chapterFourMapModel` | 4 | 2 | 1494 | 1314、1315 |

### `remake/js/chapters/ch4-morning.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7077 | `CH4_TSUMUGI_GLANCE` | 4 | 0 | 1494 | — |

### `remake/js/chapters/ch4-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7078 | `chapterFourPrepEvents` | 4 | 0 | 1494 | — |

### `remake/js/chapters/ch4-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7079 | `CH4_PROLOGUE` | 4 | 0 | 1494 | — |
| 7080 | `CH4_RESOLUTION` | 4 | 0 | 1494 | — |
| 7081 | `CH4_STORY_NIGHTS` | 4 | 0 | 1494 | — |
| 7082 | `DEPARTURE_MEMORY` | 4 | 1 | 1495 | 1316 |
| 7083 | `chapterFourDepartureMemoryLead` | 4 | 1 | 1496 | 1317 |
| 7084 | `chapterFourDepartureMemoryReturn` | 4 | 1 | 1497 | 1318 |

### `remake/js/chapters/ch4-staff-work-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7085 | `chapterFourStaffNight` | 4 | 0 | 1497 | — |
| 7086 | `chapterFourStaffDialogue` | 4 | 0 | 1497 | — |

### `remake/js/chapters/ch4-staff-work.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7087 | `adjustChapterFourStaffService` | 4 | 1 | 1498 | 1319 |

### `remake/js/chapters/ch4-standings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7088 | `NAME` | 4 | 0 | 1498 | — |
| 7089 | `chapterFourNameOf` | 4 | 0 | 1498 | — |
| 7090 | `NOTES` | 4 | 0 | 1498 | — |
| 7091 | `chapterFourStandingsView` | 4 | 0 | 1498 | — |
| 7092 | `playChapterFourVotes` | 4 | 0 | 1498 | — |
| 7093 | `showChapterFourStandings` | 4 | 0 | 1498 | — |

### `remake/js/chapters/ch4-story-wiring.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7094 | `CH4_NOOR_STAR` | 4 | 0 | 1498 | — |

### `remake/js/chapters/ch4-tour.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7095 | `chapterFourTourScript` | 4 | 0 | 1498 | — |

### `remake/js/chapters/ch4-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7096 | `runChapterFourCraft` | 4 | 0 | 1498 | — |

### `remake/js/chapters/ch4-verdict.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7097 | `PLANS` | 4 | 0 | 1498 | — |
| 7098 | `SWEET_TASTE_LINES` | 4 | 0 | 1498 | — |
| 7099 | `HALL_HINTS` | 4 | 1 | 1499 | 1320 |
| 7100 | `CUSTOMER_LAST_WORDS` | 4 | 0 | 1499 | — |
| 7101 | `CUSTOMER_LAST_LINE` | 4 | 0 | 1499 | — |
| 7102 | `chapterFourCraftAdvice` | 4 | 2 | 1501 | 1321、1322 |
| 7103 | `chapterFourCustomerLines` | 4 | 0 | 1501 | — |
| 7104 | `chapterFourPlanReview` | 4 | 0 | 1501 | — |
| 7105 | `chapterFourReviewLines` | 4 | 0 | 1501 | — |
| 7106 | `chapterFourFinalDialogue` | 4 | 0 | 1501 | — |

### `remake/js/chapters/ch4.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7107 | `menuButton` | 4 | 0 | 1501 | — |
| 7108 | `openMenu` | 4 | 0 | 1501 | — |
| 7109 | `renderCard` | 4 | 0 | 1501 | — |
| 7110 | `openChapter` | 4 | 0 | 1501 | — |
| 7111 | `readAndCommit` | 4 | 0 | 1501 | — |
| 7112 | `renderPrep` | 4 | 0 | 1501 | — |
| 7113 | `renderCompanionChoice` | 4 | 0 | 1501 | — |
| 7114 | `renderScene` | 4 | 0 | 1501 | — |
| 7115 | `loverActions` | 4 | 0 | 1501 | — |
| 7116 | `renderFree` | 4 | 0 | 1501 | — |
| 7117 | `renderDubaiDaily` | 4 | 0 | 1501 | — |
| 7118 | `renderEve` | 4 | 1 | 1502 | 1323 |
| 7119 | `renderBeachInvite` | 4 | 0 | 1502 | — |
| 7120 | `renderArrival` | 4 | 0 | 1502 | — |
| 7121 | `renderEvening` | 4 | 0 | 1502 | — |
| 7122 | `renderTournament` | 4 | 0 | 1502 | — |
| 7123 | `showChapterFourCommittedResult` | 4 | 0 | 1502 | — |
| 7124 | `runTournament` | 4 | 0 | 1502 | — |
| 7125 | `RECAP_STRATEGY` | 4 | 0 | 1502 | — |
| 7126 | `chapterFourRecap` | 4 | 0 | 1502 | — |
| 7127 | `renderComplete` | 4 | 0 | 1502 | — |
| 7128 | `renderError` | 4 | 0 | 1502 | — |

### `remake/js/chapters/ch5-catering-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7129 | `CATERING_REQUESTS` | 4 | 7 | 1509 | 1324、1325、1326、1327、1328、1329、1330 |
| 7130 | `cateringSlotBlock` | 4 | 0 | 1509 | — |
| 7131 | `cateringDelegationBlock` | 4 | 0 | 1509 | — |
| 7132 | `cateringShift` | 4 | 0 | 1509 | — |
| 7133 | `CATERING_ADVICE` | 4 | 1 | 1510 | 1331 |

### `remake/js/chapters/ch5-catering-origin.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7134 | `readBusiness` | 4 | 1 | 1511 | 1332 |

### `remake/js/chapters/ch5-catering.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7135 | `slotWord` | 4 | 0 | 1511 | — |
| 7136 | `yen` | 4 | 0 | 1511 | — |
| 7137 | `requestMessage` | 4 | 0 | 1511 | — |
| 7138 | `lapseMessage` | 4 | 0 | 1511 | — |
| 7139 | `deliverCateringMorning` | 4 | 1 | 1512 | 1333 |
| 7140 | `body` | 4 | 0 | 1512 | — |
| 7141 | `dayWord` | 4 | 0 | 1512 | — |
| 7142 | `when` | 4 | 0 | 1512 | — |
| 7143 | `payWord` | 4 | 0 | 1512 | — |
| 7144 | `assignTsumugi` | 4 | 0 | 1512 | — |
| 7145 | `settleCateringWork` | 4 | 1 | 1513 | 1334 |
| 7146 | `suspendCateringInvites` | 4 | 0 | 1513 | — |
| 7147 | `finishCateringSeason` | 4 | 0 | 1513 | — |
| 7148 | `cateringDesk` | 4 | 0 | 1513 | — |
| 7149 | `back` | 4 | 0 | 1513 | — |
| 7150 | `details` | 4 | 0 | 1513 | — |
| 7151 | `delegateOption` | 4 | 0 | 1513 | — |
| 7152 | `askTsumugi` | 4 | 0 | 1513 | — |
| 7153 | `openCateringDesk` | 4 | 0 | 1513 | — |
| 7154 | `chapterFiveCateringSpot` | 4 | 0 | 1513 | — |
| 7155 | `performCateringSpot` | 4 | 0 | 1513 | — |

### `remake/js/chapters/ch5-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7156 | `CH5_CALL_SPOT` | 4 | 0 | 1513 | — |
| 7157 | `CH5_LAB_SPOT` | 4 | 0 | 1513 | — |
| 7158 | `doctorLabDescription` | 4 | 0 | 1513 | — |
| 7159 | `chapterFiveDailyDefinition` | 4 | 0 | 1513 | — |
| 7160 | `CH5_CITY_SHOP` | 4 | 0 | 1513 | — |
| 7161 | `travelGoal` | 4 | 0 | 1513 | — |
| 7162 | `confirmTravelWithDate` | 4 | 0 | 1513 | — |
| 7163 | `performChapterFiveSpot` | 4 | 0 | 1513 | — |
| 7164 | `finishDoctorScheduling` | 4 | 0 | 1513 | — |
| 7165 | `performDoctorLab` | 4 | 1 | 1514 | 1335 |
| 7166 | `offerSumiTrial` | 4 | 1 | 1515 | 1336 |
| 7167 | `runPrep` | 4 | 1 | 1516 | 1337 |

### `remake/js/chapters/ch5-dubai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7168 | `DUBAI_SPOTS` | 4 | 0 | 1516 | — |
| 7169 | `TO_DUBAI_SPOT` | 4 | 0 | 1516 | — |
| 7170 | `chapterFiveDubaiPin` | 4 | 0 | 1516 | — |
| 7171 | `LOAD_FAILED` | 4 | 1 | 1517 | 1338 |
| 7172 | `performDubaiSpot` | 4 | 0 | 1517 | — |
| 7173 | `readDubaiChain` | 4 | 0 | 1517 | — |
| 7174 | `goToDubai` | 4 | 0 | 1517 | — |
| 7175 | `meetFarisAtShop` | 4 | 0 | 1517 | — |
| 7176 | `visitNoorCafe` | 4 | 0 | 1517 | — |
| 7177 | `visitNoorChain` | 4 | 0 | 1517 | — |

### `remake/js/chapters/ch5-invite.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7178 | `when` | 4 | 0 | 1517 | — |
| 7179 | `place` | 4 | 0 | 1517 | — |
| 7180 | `dayBusy` | 4 | 0 | 1517 | — |
| 7181 | `inviteView` | 4 | 2 | 1519 | 1339、1340 |
| 7182 | `inviteShortcut` | 4 | 0 | 1519 | — |

### `remake/js/chapters/ch5-party-plan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7183 | `SEAT_LABELS` | 4 | 0 | 1519 | — |

### `remake/js/chapters/ch5-party.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7184 | `runAfterParty` | 4 | 0 | 1519 | — |

### `remake/js/chapters/ch5-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7185 | `CH5_FREE_SCENES` | 4 | 0 | 1519 | — |
| 7186 | `CH5_PREP_TRIAL_STAMINA_NOTE` | 4 | 0 | 1519 | — |
| 7187 | `CH5_PREP_TRIALS` | 4 | 1 | 1520 | 1341 |
| 7188 | `CH5_AFTERMATH` | 4 | 0 | 1520 | — |
| 7189 | `CH5_CALL_OPEN_NOTE` | 4 | 0 | 1520 | — |

### `remake/js/chapters/ch5-prologue.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7190 | `CH5_PROLOGUE` | 4 | 0 | 1520 | — |
| 7191 | `CH5_LEGACY_PROLOGUE` | 4 | 0 | 1520 | — |

### `remake/js/chapters/ch5-shop-stamps-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7192 | `SHOP_STAMP_REGIONS` | 4 | 0 | 1520 | — |

### `remake/js/chapters/ch5-shop-stamps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7193 | `KUJI_NOTE` | 4 | 0 | 1520 | — |
| 7194 | `noteShopStamp` | 4 | 0 | 1520 | — |
| 7195 | `shopStampsShortcut` | 4 | 0 | 1520 | — |
| 7196 | `bookBody` | 4 | 0 | 1520 | — |
| 7197 | `openShopStampBook` | 4 | 0 | 1520 | — |

### `remake/js/chapters/ch5-shops.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7198 | `CH5_SHOPS` | 4 | 0 | 1520 | — |
| 7199 | `showroom` | 4 | 0 | 1520 | — |
| 7200 | `samechanShop` | 4 | 0 | 1520 | — |
| 7201 | `agehaShop` | 4 | 0 | 1520 | — |
| 7202 | `performChapterFiveShop` | 4 | 1 | 1521 | 1342 |
| 7203 | `agehaRomanceVisit` | 4 | 1 | 1522 | 1343 |
| 7204 | `TONARI_TALKS` | 4 | 0 | 1522 | — |
| 7205 | `hiyoriSeat` | 4 | 1 | 1523 | 1344 |
| 7206 | `hiyoriSumiTalk` | 4 | 0 | 1523 | — |
| 7207 | `performChapterFiveTonariTalk` | 4 | 0 | 1523 | — |

### `remake/js/chapters/ch5-tokyo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7208 | `TOKYO_SPOTS` | 4 | 0 | 1523 | — |
| 7209 | `TO_TOKYO_SPOT` | 4 | 0 | 1523 | — |
| 7210 | `tokyoSpotsNow` | 4 | 0 | 1523 | — |
| 7211 | `readMashiroBond` | 4 | 0 | 1523 | — |
| 7212 | `performTokyoSpot` | 4 | 1 | 1524 | 1345 |
| 7213 | `offerTetsuko` | 4 | 0 | 1524 | — |
| 7214 | `visitTetsuko` | 4 | 0 | 1524 | — |

### `remake/js/chapters/ch5-travel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7215 | `tokyoVanBlock` | 4 | 0 | 1524 | — |

### `remake/js/chapters/ch5.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7216 | `MATCH_CARDS` | 4 | 0 | 1524 | — |
| 7217 | `ADJUST_LINES` | 4 | 0 | 1524 | — |
| 7218 | `FAILED_LINES` | 4 | 0 | 1524 | — |
| 7219 | `menuButton` | 4 | 0 | 1524 | — |
| 7220 | `openMenu` | 4 | 0 | 1524 | — |
| 7221 | `card` | 4 | 0 | 1524 | — |
| 7222 | `openChapter` | 4 | 0 | 1524 | — |
| 7223 | `readScene` | 4 | 0 | 1524 | — |
| 7224 | `LIME_SCREEN` | 4 | 0 | 1524 | — |
| 7225 | `renderScene` | 4 | 0 | 1524 | — |
| 7226 | `SCAN_SCENES` | 4 | 0 | 1524 | — |
| 7227 | `renderDeadlineCard` | 4 | 0 | 1524 | — |
| 7228 | `renderTimeoutCard` | 4 | 0 | 1524 | — |
| 7229 | `renderPrep` | 4 | 1 | 1525 | 1346 |
| 7230 | `renderScheduled` | 4 | 0 | 1525 | — |
| 7231 | `renderMatch` | 4 | 0 | 1525 | — |
| 7232 | `voteNote` | 4 | 0 | 1525 | — |
| 7233 | `renderSecondCupReady` | 4 | 1 | 1526 | 1347 |
| 7234 | `craftSecondCup` | 4 | 0 | 1526 | — |
| 7235 | `renderFinale` | 4 | 0 | 1526 | — |
| 7236 | `showResult` | 4 | 0 | 1526 | — |
| 7237 | `renderPostEnding` | 4 | 0 | 1526 | — |
| 7238 | `renderComplete` | 4 | 1 | 1527 | 1348 |
| 7239 | `reflectionActions` | 4 | 0 | 1527 | — |
| 7240 | `renderError` | 4 | 0 | 1527 | — |

### `remake/js/chapters/continue-looks.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7241 | `decorateEncore` | 4 | 0 | 1527 | — |

### `remake/js/chapters/continue-lovers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7242 | `LOVER_CONTINUE_SCRIPTS` | 4 | 1 | 1528 | 1349 |

### `remake/js/chapters/continue-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7243 | `createContinueView` | 4 | 0 | 1528 | — |

### `remake/js/chapters/departure-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7244 | `departurePrepDefinition` | 4 | 0 | 1528 | — |

### `remake/js/chapters/first-brew.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7245 | `configureFirstBrew` | 4 | 0 | 1528 | — |
| 7246 | `firstBrewOrder` | 4 | 0 | 1528 | — |
| 7247 | `serveInitialFirstBrew` | 4 | 0 | 1528 | — |
| 7248 | `serveFirstBrew` | 4 | 0 | 1528 | — |

### `remake/js/chapters/friend-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7249 | `readFriendLime` | 4 | 0 | 1528 | — |

### `remake/js/chapters/gameover.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7250 | `SUMI_CONTINUE_SCRIPTS` | 4 | 0 | 1528 | — |
| 7251 | `buildGameOver` | 4 | 0 | 1528 | — |

### `remake/js/chapters/lover-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7252 | `readLoverLime` | 4 | 0 | 1528 | — |
| 7253 | `readTournamentCheers` | 4 | 0 | 1528 | — |

### `remake/js/chapters/retry-assist.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7254 | `retryAssistOptions` | 4 | 0 | 1528 | — |
| 7255 | `chooseRetryAssist` | 4 | 0 | 1528 | — |

### `remake/js/chapters/tokyo-mukai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7256 | `MUKAI_SEAT` | 4 | 0 | 1528 | — |
| 7257 | `takeMukaiSeat` | 4 | 0 | 1528 | — |

### `remake/js/chapters/tournament-entrance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7258 | `ENTRANCE_CARDS` | 4 | 5 | 1533 | 1350、1351、1352、1353、1354 |
| 7259 | `NAME` | 4 | 0 | 1533 | — |
| 7260 | `CH1_EVE_NOTES` | 4 | 0 | 1533 | — |
| 7261 | `entryTag` | 4 | 0 | 1533 | — |
| 7262 | `playEntrance` | 4 | 0 | 1533 | — |

### `remake/js/chapters/tournament-title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7263 | `EVENTS` | 4 | 0 | 1533 | — |

### `remake/js/chapters/visit-chains.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7264 | `VISIT_CHAINS` | 4 | 0 | 1533 | — |

### `remake/js/core/activity-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7265 | `activity-tutorial` | 4 | 0 | 1533 | — |

### `remake/js/core/autosave-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7266 | `autosave-notice` | 4 | 0 | 1533 | — |

### `remake/js/core/award-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7267 | `award-art` | 4 | 0 | 1533 | — |

### `remake/js/core/award-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7268 | `award-notice` | 4 | 0 | 1533 | — |

### `remake/js/core/award-rewards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7269 | `award-rewards` | 4 | 0 | 1533 | — |

### `remake/js/core/awards-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7270 | `awards-data` | 4 | 2 | 1535 | 1355、1356 |

### `remake/js/core/backup-status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7271 | `backup-status` | 4 | 0 | 1535 | — |

### `remake/js/core/chapter-actions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7272 | `chapter-actions` | 4 | 0 | 1535 | — |

### `remake/js/core/chapter-clock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7273 | `chapter-clock` | 4 | 0 | 1535 | — |

### `remake/js/core/chapter-menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7274 | `chapter-menu` | 4 | 0 | 1535 | — |

### `remake/js/core/chapter-recovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7275 | `chapter-recovery` | 4 | 0 | 1535 | — |

### `remake/js/core/chapter-title-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7276 | `chapter-title-art` | 4 | 0 | 1535 | — |

### `remake/js/core/cinema-discovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7277 | `cinema-discovery` | 4 | 0 | 1535 | — |

### `remake/js/core/city-locations.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7278 | `city-locations` | 4 | 0 | 1535 | — |

### `remake/js/core/coal-stock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7279 | `coal-stock` | 4 | 0 | 1535 | — |

### `remake/js/core/condition.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7280 | `condition` | 4 | 0 | 1535 | — |

### `remake/js/core/craft-version.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7281 | `craft-version` | 4 | 0 | 1535 | — |

### `remake/js/core/cycle-display.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7282 | `cycle-display` | 4 | 0 | 1535 | — |

### `remake/js/core/data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7283 | `data` | 4 | 0 | 1535 | — |

### `remake/js/core/extra-games.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7284 | `extra-games` | 4 | 0 | 1535 | — |

### `remake/js/core/flavor-genres.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7285 | `flavor-genres` | 4 | 0 | 1535 | — |

### `remake/js/core/flavor-mastery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7286 | `flavor-mastery` | 4 | 1 | 1536 | 1357 |

### `remake/js/core/gain-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7287 | `gain-notice` | 4 | 0 | 1536 | — |

### `remake/js/core/gallery-catalog.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7288 | `gallery-catalog` | 4 | 0 | 1536 | — |

### `remake/js/core/gift-code.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7289 | `gift-code` | 4 | 0 | 1536 | — |

### `remake/js/core/growth-board-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7290 | `growth-board-data` | 4 | 0 | 1536 | — |

### `remake/js/core/growth-lessons.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7291 | `growth-lessons` | 4 | 0 | 1536 | — |

### `remake/js/core/growth-memory.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7292 | `growth-memory` | 4 | 0 | 1536 | — |

### `remake/js/core/growth.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7293 | `growth` | 4 | 0 | 1536 | — |

### `remake/js/core/hobby-gear.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7294 | `hobby-gear` | 4 | 0 | 1536 | — |

### `remake/js/core/home-rig-pick.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7295 | `home-rig-pick` | 4 | 0 | 1536 | — |

### `remake/js/core/judge-preferences.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7296 | `judge-preferences` | 4 | 0 | 1536 | — |

### `remake/js/core/keepsakes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7297 | `keepsakes` | 4 | 0 | 1536 | — |

### `remake/js/core/level-skills.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7298 | `level-skills` | 4 | 0 | 1536 | — |

### `remake/js/core/loading-comics.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7299 | `sumi-cold-tea` | 4 | 0 | 1536 | — |
| 7300 | `sumi-cloth-fold` | 4 | 0 | 1536 | — |
| 7301 | `sweet-unit` | 4 | 0 | 1536 | — |
| 7302 | `adam-key-ring` | 4 | 0 | 1536 | — |
| 7303 | `mint-ranking` | 4 | 0 | 1536 | — |
| 7304 | `mint-service` | 4 | 1 | 1537 | 1358 |
| 7305 | `cake-apology` | 4 | 0 | 1537 | — |
| 7306 | `adam-photo-album` | 4 | 0 | 1537 | — |
| 7307 | `restored-01` | 4 | 0 | 1537 | — |
| 7308 | `restored-02` | 4 | 0 | 1537 | — |
| 7309 | `restored-05` | 4 | 0 | 1537 | — |
| 7310 | `restored-08` | 4 | 0 | 1537 | — |
| 7311 | `restored-12` | 4 | 0 | 1537 | — |
| 7312 | `restored-13` | 4 | 0 | 1537 | — |
| 7313 | `restored-15` | 4 | 0 | 1537 | — |
| 7314 | `restored-17` | 4 | 1 | 1538 | 1359 |
| 7315 | `restored-18` | 4 | 0 | 1538 | — |
| 7316 | `restored-19` | 4 | 0 | 1538 | — |
| 7317 | `restored-21` | 4 | 0 | 1538 | — |
| 7318 | `restored-26` | 4 | 0 | 1538 | — |
| 7319 | `restored-29` | 4 | 0 | 1538 | — |
| 7320 | `restored-32` | 4 | 0 | 1538 | — |
| 7321 | `restored-33` | 4 | 0 | 1538 | — |
| 7322 | `restored-38` | 4 | 0 | 1538 | — |
| 7323 | `restored-39` | 4 | 1 | 1539 | 1360 |
| 7324 | `wang-lychee` | 4 | 1 | 1540 | 1361 |
| 7325 | `sui-stamp-card` | 4 | 0 | 1540 | — |
| 7326 | `sheikh-traveler` | 4 | 0 | 1540 | — |
| 7327 | `dasilva-festa-break` | 4 | 0 | 1540 | — |
| 7328 | `sui-long-review` | 4 | 0 | 1540 | — |
| 7329 | `sheikh-camel-gift` | 4 | 0 | 1540 | — |
| 7330 | `samechan-watermelon-bite` | 4 | 0 | 1540 | — |
| 7331 | `saku-every-order` | 4 | 0 | 1540 | — |
| 7332 | `saku-photo-face` | 4 | 0 | 1540 | — |
| 7333 | `ageha-full-coord` | 4 | 0 | 1540 | — |
| 7334 | `ageha-model-job` | 4 | 0 | 1540 | — |
| 7335 | `rei-castle-cake` | 4 | 0 | 1540 | — |
| 7336 | `rei-mamachari` | 4 | 0 | 1540 | — |
| 7337 | `steve-lemon-tree` | 4 | 0 | 1540 | — |
| 7338 | `steve-magnifier` | 4 | 0 | 1540 | — |
| 7339 | `volk-kitten` | 4 | 0 | 1540 | — |
| 7340 | `volk-hammock` | 4 | 0 | 1540 | — |
| 7341 | `salaryman-fast-fingers` | 4 | 0 | 1540 | — |
| 7342 | `salaryman-make-laugh` | 4 | 0 | 1540 | — |
| 7343 | `kemuri-jar-machine` | 4 | 0 | 1540 | — |
| 7344 | `kemuri-snow-sandals` | 4 | 1 | 1541 | 1362 |
| 7345 | `pakki-gum-bubble` | 4 | 0 | 1541 | — |
| 7346 | `pakki-kendama` | 4 | 0 | 1541 | — |
| 7347 | `emil-mustache-smile` | 4 | 0 | 1541 | — |
| 7348 | `emil-evil-eye` | 4 | 0 | 1541 | — |
| 7349 | `maezono-plain-water` | 4 | 0 | 1541 | — |
| 7350 | `maezono-lemon` | 4 | 0 | 1541 | — |
| 7351 | `dasilva-blackout-smile` | 4 | 0 | 1541 | — |
| 7352 | `maki-relax-shoulders` | 4 | 0 | 1541 | — |
| 7353 | `maki-ring-toss` | 4 | 0 | 1541 | — |
| 7354 | `yoru-club-mode` | 4 | 1 | 1542 | 1363 |
| 7355 | `yoru-old-photo` | 4 | 1 | 1543 | 1364 |
| 7356 | `sai-cleaning-game` | 4 | 0 | 1543 | — |
| 7357 | `nine-thousand-pancake` | 4 | 0 | 1543 | — |
| 7358 | `nine-thousand-smile-sign` | 4 | 0 | 1543 | — |
| 7359 | `noor-sand-scarf` | 4 | 0 | 1543 | — |
| 7360 | `noor-small-dune` | 4 | 0 | 1543 | — |
| 7361 | `mukai-hot-coffee` | 4 | 1 | 1544 | 1365 |
| 7362 | `tsumugi-sofa-portraits` | 4 | 0 | 1544 | — |
| 7363 | `hiyori-ramen-gulp` | 4 | 0 | 1544 | — |
| 7364 | `faris-welcome-carpet` | 4 | 0 | 1544 | — |
| 7365 | `faris-listen-cushions` | 4 | 0 | 1544 | — |
| 7366 | `hajime-entered-already` | 4 | 0 | 1544 | — |
| 7367 | `sumi-pudding-permission` | 4 | 0 | 1544 | — |
| 7368 | `naru-onion-tears` | 4 | 0 | 1544 | — |
| 7369 | `adam-stolen-catchphrase` | 4 | 0 | 1544 | — |
| 7370 | `minto-signboard-recruit` | 4 | 0 | 1544 | — |
| 7371 | `tsumugi-black-margin` | 4 | 0 | 1544 | — |
| 7372 | `rio-scent-expression` | 4 | 0 | 1544 | — |
| 7373 | `hiyori-fingers-at-work` | 4 | 0 | 1544 | — |
| 7374 | `samechan-kingdom-waterline` | 4 | 0 | 1544 | — |
| 7375 | `ageha-flash-overload` | 4 | 0 | 1544 | — |
| 7376 | `kumicho-standing-face` | 4 | 0 | 1544 | — |
| 7377 | `kuraudo-shadow-rose` | 4 | 0 | 1544 | — |
| 7378 | `salaryman-extra-mint` | 4 | 0 | 1544 | — |
| 7379 | `pakki-droplet-finals` | 4 | 0 | 1544 | — |
| 7380 | `sensu-paper-sumo` | 4 | 0 | 1544 | — |
| 7381 | `charcoal-repeatable-stain` | 4 | 0 | 1544 | — |
| 7382 | `emil-one-year-part` | 4 | 0 | 1544 | — |
| 7383 | `uezono-wood-aroma` | 4 | 0 | 1544 | — |
| 7384 | `sai-three-squares` | 4 | 0 | 1544 | — |
| 7385 | `maki-bigger-name` | 4 | 0 | 1544 | — |
| 7386 | `ayatori-raffle-box` | 4 | 0 | 1544 | — |
| 7387 | `steve-sour-meter` | 4 | 0 | 1544 | — |
| 7388 | `volk-smile-proof` | 4 | 0 | 1544 | — |
| 7389 | `mashiro-sleeping-shift` | 4 | 1 | 1545 | 1366 |
| 7390 | `mashiro-tetsuko-seat` | 4 | 0 | 1545 | — |
| 7391 | `mukai-dancing-floor` | 4 | 0 | 1545 | — |
| 7392 | `yoru-stylus-break` | 4 | 0 | 1545 | — |
| 7393 | `tetsuko-flattened-box` | 4 | 0 | 1545 | — |
| 7394 | `wang-dragon-hide-and-seek` | 4 | 0 | 1545 | — |
| 7395 | `sheikh-fourth-cup` | 4 | 0 | 1545 | — |
| 7396 | `taiyo-dancing-directions` | 4 | 0 | 1545 | — |
| 7397 | `faris-shadow-finish` | 4 | 0 | 1545 | — |
| 7398 | `khalil-back-seat-coach` | 4 | 0 | 1545 | — |
| 7399 | `noor-shoe-downhill` | 4 | 0 | 1545 | — |
| 7400 | `shisha-9000-place-a-pause` | 4 | 0 | 1545 | — |

### `remake/js/core/loading-flavor-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7401 | `loading-flavor-view` | 4 | 0 | 1545 | — |

### `remake/js/core/loading-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7402 | `loading-flavors` | 4 | 1 | 1546 | 1367 |

### `remake/js/core/loading.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7403 | `loading` | 4 | 0 | 1546 | — |

### `remake/js/core/look.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7404 | `look` | 4 | 0 | 1546 | — |

### `remake/js/core/lover-rewards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7405 | `lover-rewards` | 4 | 0 | 1546 | — |

### `remake/js/core/mastery-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7406 | `mastery-notice` | 4 | 0 | 1546 | — |

### `remake/js/core/minto-cheki-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7407 | `minto-cheki-data` | 4 | 1 | 1547 | 1368 |

### `remake/js/core/participation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7408 | `participation` | 4 | 0 | 1547 | — |

### `remake/js/core/play-mastery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7409 | `play-mastery` | 4 | 2 | 1549 | 1369、1370 |

### `remake/js/core/play-tiers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7410 | `play-tiers` | 4 | 0 | 1549 | — |

### `remake/js/core/purikura-character-stamps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7411 | `purikura-character-stamps` | 4 | 0 | 1549 | — |

### `remake/js/core/purikura-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7412 | `purikura-data` | 4 | 1 | 1550 | 1371 |

### `remake/js/core/purikura-doodle.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7413 | `purikura-doodle` | 4 | 0 | 1550 | — |

### `remake/js/core/purikura-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7414 | `purikura-photo` | 4 | 0 | 1550 | — |

### `remake/js/core/ramune.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7415 | `ramune` | 4 | 1 | 1551 | 1372 |

### `remake/js/core/recipe-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7416 | `recipe-book` | 4 | 0 | 1551 | — |

### `remake/js/core/reel-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7417 | `reel-progress` | 4 | 0 | 1551 | — |

### `remake/js/core/relationships.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7418 | `relationships` | 4 | 0 | 1551 | — |

### `remake/js/core/rokuro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7419 | `rokuro` | 4 | 0 | 1551 | — |

### `remake/js/core/romance-hesitation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7420 | `romance-hesitation` | 4 | 0 | 1551 | — |

### `remake/js/core/save-failed-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7421 | `save-failed-notice` | 4 | 0 | 1551 | — |

### `remake/js/core/scene-motions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7422 | `scene-motions` | 4 | 0 | 1551 | — |

### `remake/js/core/share-image.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7423 | `share-image` | 4 | 0 | 1551 | — |

### `remake/js/core/shift-pay.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7424 | `shift-pay` | 4 | 0 | 1551 | — |

### `remake/js/core/side-area.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7425 | `side-area` | 4 | 0 | 1551 | — |

### `remake/js/core/stale-module-recovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7426 | `stale-module-recovery` | 4 | 0 | 1551 | — |

### `remake/js/core/stat-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7427 | `stat-progress` | 4 | 0 | 1551 | — |

### `remake/js/core/stat-step-tables.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7428 | `stat-step-tables` | 4 | 0 | 1551 | — |

### `remake/js/core/state.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7429 | `state` | 4 | 0 | 1551 | — |

### `remake/js/core/stats.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7430 | `stats` | 4 | 1 | 1552 | 1373 |

### `remake/js/core/store-logos.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7431 | `store-logos` | 4 | 0 | 1552 | — |

### `remake/js/core/tool-skins.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7432 | `tool-skins` | 4 | 0 | 1552 | — |

### `remake/js/core/transition-moves.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7433 | `transition-moves` | 4 | 0 | 1552 | — |

### `remake/js/core/transitions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7434 | `transitions` | 4 | 0 | 1552 | — |

### `remake/js/core/ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7435 | `ui` | 4 | 0 | 1552 | — |

### `remake/js/core/util.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7436 | `util` | 4 | 0 | 1552 | — |

### `remake/js/core/versus-gift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7437 | `versus-gift` | 4 | 0 | 1552 | — |

### `remake/js/core/vote-style.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7438 | `vote-style` | 4 | 0 | 1552 | — |

## [制作・ミニゲーム・縦画面・試遊など](coverage/08.md)

### `remake/astra.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7439 | `astra` | 3 | 0 | 1552 | — |

### `remake/axe-throw.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7440 | `axe-throw` | 3 | 0 | 1552 | — |

### `remake/camel-astra/bond.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7441 | `bond` | 4 | 1 | 1553 | 1283 |

### `remake/camel-astra/game.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7442 | `game` | 4 | 0 | 1553 | — |

### `remake/camel-astra/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7443 | `index` | 3 | 0 | 1553 | — |

### `remake/camel-astra/meeting.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7444 | `meeting` | 4 | 0 | 1553 | — |

### `remake/camel-astra/model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7445 | `model` | 4 | 0 | 1553 | — |

### `remake/camel-astra/rivals.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7446 | `rivals` | 4 | 0 | 1553 | — |

### `remake/camel-astra/stable.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7447 | `stable` | 4 | 0 | 1553 | — |

### `remake/camel-astra/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7448 | `style` | 3 | 0 | 1553 | — |

### `remake/camel-astra/track.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7449 | `track` | 4 | 0 | 1553 | — |

### `remake/camel-astra/training.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7450 | `training` | 4 | 1 | 1554 | 1284 |

### `remake/camel-astra/view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7451 | `view` | 4 | 1 | 1555 | 1285 |

### `remake/camel-race.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7452 | `camel-race` | 3 | 0 | 1555 | — |

### `remake/css/astra-pull.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7453 | `astra-pull` | 3 | 0 | 1555 | — |

### `remake/css/continue-manga.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7454 | `continue-manga` | 3 | 0 | 1555 | — |

### `remake/css/craft-phone.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7455 | `craft-phone` | 3 | 0 | 1555 | — |

### `remake/css/craft-stage.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7456 | `craft-stage` | 3 | 0 | 1555 | — |

### `remake/css/craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7457 | `craft` | 3 | 0 | 1555 | — |

### `remake/css/daily-menu.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7458 | `daily-menu` | 3 | 0 | 1555 | — |

### `remake/css/daily.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7459 | `daily` | 3 | 0 | 1555 | — |

### `remake/css/desert-ride.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7460 | `desert-ride` | 3 | 0 | 1555 | — |

### `remake/css/flavor-guide.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7461 | `flavor-guide` | 3 | 0 | 1555 | — |

### `remake/css/look-vertical-craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7462 | `look-vertical-craft` | 3 | 0 | 1555 | — |

### `remake/css/look-vertical-result.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7463 | `look-vertical-result` | 3 | 0 | 1555 | — |

### `remake/css/look-vertical-sheet.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7464 | `look-vertical-sheet` | 3 | 0 | 1555 | — |

### `remake/css/look-vertical-tournament.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7465 | `look-vertical-tournament` | 3 | 0 | 1555 | — |

### `remake/css/look-vertical.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7466 | `look-vertical` | 3 | 0 | 1555 | — |

### `remake/css/steam.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7467 | `steam` | 3 | 0 | 1555 | — |

### `remake/css/tetsuko-portrait.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7468 | `tetsuko-portrait` | 3 | 0 | 1555 | — |

### `remake/css/tetsuko-time.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7469 | `tetsuko-time` | 3 | 0 | 1555 | — |

### `remake/css/trpg-cafe.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7470 | `trpg-cafe` | 3 | 0 | 1555 | — |

### `remake/css/trpg-check.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7471 | `trpg-check` | 3 | 0 | 1555 | — |

### `remake/css/trpg-roll-show.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7472 | `trpg-roll-show` | 3 | 0 | 1555 | — |

### `remake/css/trpg-session.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7473 | `trpg-session` | 3 | 0 | 1555 | — |

### `remake/css/trpg-stage.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7474 | `trpg-stage` | 3 | 0 | 1555 | — |

### `remake/css/vn.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7475 | `vn` | 3 | 0 | 1555 | — |

### `remake/desert-ride.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7476 | `desert-ride` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7477 | `flavor-quiz` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/banana.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7478 | `banana` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/bergamot-tea.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7479 | `bergamot-tea` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/blackcurrant.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7480 | `blackcurrant` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/blueberry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7481 | `blueberry` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/cappuccino.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7482 | `cappuccino` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/cardamom.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7483 | `cardamom` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/cherry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7484 | `cherry` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/chocolate.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7485 | `chocolate` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/cinnamon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7486 | `cinnamon` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/coconut.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7487 | `coconut` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/grape.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7488 | `grape` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/grapefruit.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7489 | `grapefruit` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/honey.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7490 | `honey` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/jasmine.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7491 | `jasmine` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/kiwi.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7492 | `kiwi` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/lemon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7493 | `lemon` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/lychee.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7494 | `lychee` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/mango.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7495 | `mango` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/melon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7496 | `melon` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/mint.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7497 | `mint` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/orange.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7498 | `orange` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/passion-fruit.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7499 | `passion-fruit` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/peach.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7500 | `peach` | 3 | 0 | 1555 | — |

### `remake/flavor-quiz/pineapple.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7501 | `pineapple` | 3 | 1 | 1556 | 1692 |

### `remake/flavor-quiz/pistachio.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7502 | `pistachio` | 3 | 0 | 1556 | — |

### `remake/flavor-quiz/rose.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7503 | `rose` | 3 | 0 | 1556 | — |

### `remake/flavor-quiz/strawberry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7504 | `strawberry` | 3 | 0 | 1556 | — |

### `remake/flavor-quiz/two-apples.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7505 | `two-apples` | 3 | 0 | 1556 | — |

### `remake/flavor-quiz/vanilla.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7506 | `vanilla` | 3 | 1 | 1557 | 1693 |

### `remake/flavor-quiz/watermelon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7507 | `watermelon` | 3 | 0 | 1557 | — |

### `remake/ichidai.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7508 | `ichidai` | 3 | 0 | 1557 | — |

### `remake/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7509 | `index` | 3 | 0 | 1557 | — |

### `remake/js/appearance/bench.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7510 | `bench` | 4 | 0 | 1557 | — |

### `remake/js/appearance/select.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7511 | `select` | 4 | 0 | 1557 | — |

### `remake/js/astra/arena.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7512 | `arena` | 4 | 0 | 1557 | — |

### `remake/js/astra/blend.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7513 | `blend` | 4 | 0 | 1557 | — |

### `remake/js/astra/duel-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7514 | `duel-model` | 4 | 0 | 1557 | — |

### `remake/js/astra/duel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7515 | `duel` | 4 | 0 | 1557 | — |

### `remake/js/astra/entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7516 | `entry` | 4 | 0 | 1557 | — |

### `remake/js/astra/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7517 | `main` | 4 | 0 | 1557 | — |

### `remake/js/astra/opening.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7518 | `opening` | 4 | 0 | 1557 | — |

### `remake/js/astra/promotion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7519 | `promotion` | 4 | 0 | 1557 | — |

### `remake/js/astra/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7520 | `pull` | 4 | 0 | 1557 | — |

### `remake/js/astra/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7521 | `result` | 4 | 0 | 1557 | — |

### `remake/js/astra/steam.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7522 | `steam` | 4 | 0 | 1557 | — |

### `remake/js/astra/time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7523 | `time` | 4 | 0 | 1557 | — |

### `remake/js/astra/tournament-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7524 | `tournament-model` | 4 | 0 | 1557 | — |

### `remake/js/astra/tournament-sample.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7525 | `tournament-sample` | 4 | 0 | 1557 | — |

### `remake/js/astra/tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7526 | `tournament` | 4 | 0 | 1557 | — |

### `remake/js/axe-rush/celebrate.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7527 | `celebrate` | 4 | 0 | 1557 | — |

### `remake/js/axe-rush/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7528 | `main` | 4 | 0 | 1557 | — |

### `remake/js/axe-rush/play.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7529 | `play` | 4 | 2 | 1559 | 1286、1287 |

### `remake/js/axe-rush/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7530 | `title` | 4 | 0 | 1559 | — |

### `remake/js/axe-rush/ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7531 | `ui` | 4 | 0 | 1559 | — |

### `remake/js/axe-throw-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7532 | `axe-throw-page` | 4 | 2 | 1561 | 1288、1289 |

### `remake/js/camel-race-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7533 | `camel-race-page` | 4 | 0 | 1561 | — |

### `remake/js/craft/advice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7534 | `advice` | 3 | 3 | 1564 | 1374、1375、1376 |

### `remake/js/craft/attack-training.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7535 | `attack-training` | 3 | 0 | 1564 | — |

### `remake/js/craft/audience.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7536 | `audience` | 3 | 0 | 1564 | — |

### `remake/js/craft/bench-ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7537 | `bench-ui` | 3 | 6 | 1570 | 1377、1378、1379、1380、1381、1382 |

### `remake/js/craft/broadcast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7538 | `broadcast` | 3 | 0 | 1570 | — |

### `remake/js/craft/ch1-votes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7539 | `ch1-votes` | 3 | 0 | 1570 | — |

### `remake/js/craft/common.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7540 | `common` | 3 | 0 | 1570 | — |

### `remake/js/craft/conditions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7541 | `conditions` | 3 | 0 | 1570 | — |

### `remake/js/craft/context.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7542 | `context` | 3 | 0 | 1570 | — |

### `remake/js/craft/demo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7543 | `demo` | 3 | 0 | 1570 | — |

### `remake/js/craft/digital-clock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7544 | `digital-clock` | 3 | 0 | 1570 | — |

### `remake/js/craft/draw-feel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7545 | `draw-feel` | 3 | 0 | 1570 | — |

### `remake/js/craft/draw-gauge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7546 | `draw-gauge` | 3 | 0 | 1570 | — |

### `remake/js/craft/effect-visual.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7547 | `effect-visual` | 3 | 0 | 1570 | — |

### `remake/js/craft/equipment-preview.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7548 | `equipment-preview` | 3 | 0 | 1570 | — |

### `remake/js/craft/equipment-style.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7549 | `equipment-style` | 3 | 0 | 1570 | — |

### `remake/js/craft/feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7550 | `feedback` | 3 | 2 | 1572 | 1383、1384 |

### `remake/js/craft/flavor-card-share.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7551 | `flavor-card-share` | 3 | 0 | 1572 | — |

### `remake/js/craft/flavor-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7552 | `flavor-card` | 3 | 0 | 1572 | — |

### `remake/js/craft/flavor-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7553 | `flavor-guide` | 3 | 2 | 1574 | 1385、1386 |

### `remake/js/craft/flavor-knowledge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7554 | `flavor-knowledge` | 3 | 0 | 1574 | — |

### `remake/js/craft/flavor-life.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7555 | `flavor-life` | 3 | 0 | 1574 | — |

### `remake/js/craft/flavor-profile.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7556 | `flavor-profile` | 3 | 0 | 1574 | — |

### `remake/js/craft/heat.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7557 | `heat` | 3 | 1 | 1575 | 1387 |

### `remake/js/craft/heat_logic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7558 | `heat_logic` | 3 | 0 | 1575 | — |

### `remake/js/craft/heat_view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7559 | `heat_view` | 3 | 0 | 1575 | — |

### `remake/js/craft/holes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7560 | `holes` | 3 | 1 | 1576 | 1388 |

### `remake/js/craft/holes_logic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7561 | `holes_logic` | 3 | 0 | 1576 | — |

### `remake/js/craft/holes_templates.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7562 | `holes_templates` | 3 | 0 | 1576 | — |

### `remake/js/craft/judge-ballot-comment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7563 | `judge-ballot-comment` | 3 | 0 | 1576 | — |

### `remake/js/craft/judge-ballot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7564 | `judge-ballot` | 3 | 0 | 1576 | — |

### `remake/js/craft/judge-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7565 | `judge-guide` | 3 | 0 | 1576 | — |

### `remake/js/craft/judge-liking.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7566 | `judge-liking` | 3 | 0 | 1576 | — |

### `remake/js/craft/loading.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7567 | `loading` | 3 | 0 | 1576 | — |

### `remake/js/craft/mental.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7568 | `mental` | 3 | 0 | 1576 | — |

### `remake/js/craft/mix-impression.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7569 | `mix-impression` | 3 | 0 | 1576 | — |

### `remake/js/craft/mix-taste.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7570 | `mix-taste` | 3 | 0 | 1576 | — |

### `remake/js/craft/naru-tasting.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7571 | `naru-tasting` | 3 | 0 | 1576 | — |

### `remake/js/craft/practice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7572 | `practice` | 3 | 0 | 1576 | — |

### `remake/js/craft/preview.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7573 | `preview` | 3 | 0 | 1576 | — |

### `remake/js/craft/progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7574 | `progress` | 3 | 0 | 1576 | — |

### `remake/js/craft/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7575 | `pull` | 3 | 7 | 1583 | 1389、1390、1391、1392、1393、1394、1395 |

### `remake/js/craft/rank-hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7576 | `rank-hud` | 3 | 0 | 1583 | — |

### `remake/js/craft/rank-voice-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7577 | `rank-voice-trial` | 3 | 0 | 1583 | — |

### `remake/js/craft/result-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7578 | `result-card` | 3 | 0 | 1583 | — |

### `remake/js/craft/result-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7579 | `result-save` | 3 | 0 | 1583 | — |

### `remake/js/craft/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7580 | `result` | 3 | 1 | 1584 | 1396 |

### `remake/js/craft/retry-assist-level.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7581 | `retry-assist-level` | 3 | 0 | 1584 | — |

### `remake/js/craft/rig-performance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7582 | `rig-performance` | 3 | 0 | 1584 | — |

### `remake/js/craft/rig-record.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7583 | `rig-record` | 3 | 0 | 1584 | — |

### `remake/js/craft/score.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7584 | `score` | 3 | 0 | 1584 | — |

### `remake/js/craft/served-eval.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7585 | `served-eval` | 3 | 1 | 1585 | 1397 |

### `remake/js/craft/session.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7586 | `session` | 3 | 0 | 1585 | — |

### `remake/js/craft/steam-forecast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7587 | `steam-forecast` | 3 | 0 | 1585 | — |

### `remake/js/craft/steam-mind.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7588 | `steam-mind` | 3 | 0 | 1585 | — |

### `remake/js/craft/steam-time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7589 | `steam-time` | 3 | 0 | 1585 | — |

### `remake/js/craft/steam.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7590 | `steam` | 3 | 1 | 1586 | 1398 |

### `remake/js/craft/steps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7591 | `steps` | 3 | 2 | 1588 | 1399、1400 |

### `remake/js/craft/temperature-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7592 | `temperature-model` | 3 | 2 | 1590 | 1401、1402 |

### `remake/js/craft/thermal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7593 | `thermal` | 3 | 0 | 1590 | — |

### `remake/js/craft/thermometer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7594 | `thermometer` | 3 | 0 | 1590 | — |

### `remake/js/craft/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7595 | `timer` | 3 | 1 | 1591 | 1403 |

### `remake/js/craft/tournament-format.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7596 | `tournament-format` | 3 | 0 | 1591 | — |

### `remake/js/craft/tournament-graphics.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7597 | `tournament-graphics` | 3 | 0 | 1591 | — |

### `remake/js/craft/tournament-result-reason.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7598 | `tournament-result-reason` | 3 | 3 | 1594 | 1404、1405、1406 |

### `remake/js/craft/tournament-show-dev.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7599 | `tournament-show-dev` | 3 | 0 | 1594 | — |

### `remake/js/craft/tournament-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7600 | `tournament-show` | 3 | 0 | 1594 | — |

### `remake/js/craft/tournament-story-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7601 | `tournament-story-data` | 3 | 0 | 1594 | — |

### `remake/js/craft/water-pour-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7602 | `water-pour-view` | 3 | 0 | 1594 | — |

### `remake/js/craft/water-pour.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7603 | `water-pour` | 3 | 0 | 1594 | — |

### `remake/js/craft/water-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7604 | `water-view` | 3 | 2 | 1596 | 1407、1408 |

### `remake/js/craft/weight.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7605 | `weight` | 3 | 0 | 1596 | — |

### `remake/js/craft/winner-roulette.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7606 | `winner-roulette` | 3 | 0 | 1596 | — |

### `remake/js/craft/worker-scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7607 | `worker-scenes` | 3 | 1 | 1597 | 1409 |

### `remake/js/craft/worker.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7608 | `worker` | 3 | 0 | 1597 | — |

### `remake/js/desert-ride-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7609 | `desert-ride-page` | 3 | 0 | 1597 | — |

### `remake/js/flavor-quiz/cards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7610 | `cards` | 3 | 0 | 1597 | — |

### `remake/js/flavor-quiz/flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7611 | `flavors` | 3 | 0 | 1597 | — |

### `remake/js/flavor-quiz/page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7612 | `page` | 3 | 0 | 1597 | — |

### `remake/js/flavor-quiz/quiz.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7613 | `quiz` | 3 | 0 | 1597 | — |

### `remake/js/ichidai-classic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7614 | `ichidai-classic` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/affinity-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7615 | `affinity-notice` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/award-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7616 | `award-tutorial` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/back-alley.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7617 | `back-alley` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/cover.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7618 | `cover` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/craft.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7619 | `craft` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/craft/art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7620 | `art` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/craft/care-swap.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7621 | `care-swap` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/craft/care.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7622 | `care` | 3 | 0 | 1597 | — |

### `remake/js/looks/vertical/craft/coal-plan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7623 | `coal-plan` | 3 | 1 | 1598 | 1596 |

### `remake/js/looks/vertical/craft/dodge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7624 | `dodge` | 3 | 0 | 1598 | — |

### `remake/js/looks/vertical/craft/draw-wants.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7625 | `draw-wants` | 3 | 0 | 1598 | — |

### `remake/js/looks/vertical/craft/equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7626 | `equipment` | 3 | 4 | 1602 | 1597、1598、1599、1600 |

### `remake/js/looks/vertical/craft/heat-effects.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7627 | `heat-effects` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/heat.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7628 | `heat` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/holes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7629 | `holes` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/mix.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7630 | `mix` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/pack.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7631 | `pack` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7632 | `pull` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/rank-badge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7633 | `rank-badge` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/rank-motion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7634 | `rank-motion` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/serve-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7635 | `serve-flavors` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/serve-gear.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7636 | `serve-gear` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/serve.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7637 | `serve` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/thermo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7638 | `thermo` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7639 | `timer` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7640 | `tutorial` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/craft/water.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7641 | `water` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/duel-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7642 | `duel-card` | 3 | 0 | 1602 | — |

### `remake/js/looks/vertical/floor-scene.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7643 | `floor-scene` | 3 | 4 | 1606 | 1601、1602、1603、1604 |

### `remake/js/looks/vertical/frame.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7644 | `frame` | 3 | 1 | 1607 | 1605 |

### `remake/js/looks/vertical/home.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7645 | `home` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7646 | `hud` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/intro-quote.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7647 | `intro-quote` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/keepsakes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7648 | `keepsakes` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7649 | `lime` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/live-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7650 | `live-stage` | 3 | 0 | 1607 | — |

### `remake/js/looks/vertical/loadout.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7651 | `loadout` | 3 | 1 | 1608 | 1606 |

### `remake/js/looks/vertical/map-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7652 | `map-save` | 3 | 0 | 1608 | — |

### `remake/js/looks/vertical/map-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7653 | `map-tutorial` | 3 | 1 | 1609 | 1607 |

### `remake/js/looks/vertical/map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7654 | `map` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7655 | `menu` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/my-shisha.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7656 | `my-shisha` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/notebook-motion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7657 | `notebook-motion` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/reward-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7658 | `reward-notice` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/sheet-mirror.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7659 | `sheet-mirror` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/sheet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7660 | `sheet` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/shisha-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7661 | `shisha-card` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/shisha-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7662 | `shisha-photo` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/talk.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7663 | `talk` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7664 | `title` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/tool-colors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7665 | `tool-colors` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/tool-series.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7666 | `tool-series` | 3 | 0 | 1609 | — |

### `remake/js/looks/vertical/tournament-result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7667 | `tournament-result` | 3 | 0 | 1609 | — |

### `remake/js/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7668 | `main` | 3 | 0 | 1609 | — |

### `remake/js/minigames/axe-challenges.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7669 | `axe-challenges` | 3 | 2 | 1611 | 1608、1609 |

### `remake/js/minigames/axe-coach.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7670 | `axe-coach` | 3 | 1 | 1612 | 1610 |

### `remake/js/minigames/axe-companions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7671 | `axe-companions` | 3 | 2 | 1614 | 1611、1612 |

### `remake/js/minigames/axe-equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7672 | `axe-equipment` | 3 | 0 | 1614 | — |

### `remake/js/minigames/axe-match.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7673 | `axe-match` | 3 | 0 | 1614 | — |

### `remake/js/minigames/axe-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7674 | `axe-model` | 3 | 2 | 1616 | 1613、1614 |

### `remake/js/minigames/axe-presentation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7675 | `axe-presentation` | 3 | 2 | 1618 | 1615、1616 |

### `remake/js/minigames/axe-rules.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7676 | `axe-rules` | 3 | 4 | 1622 | 1617、1618、1619、1620 |

### `remake/js/minigames/axe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7677 | `axe` | 3 | 1 | 1623 | 1621 |

### `remake/js/minigames/camel-chase.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7678 | `camel-chase` | 3 | 0 | 1623 | — |

### `remake/js/minigames/camel-race-feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7679 | `camel-race-feedback` | 3 | 0 | 1623 | — |

### `remake/js/minigames/camel-race-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7680 | `camel-race-model` | 3 | 0 | 1623 | — |

### `remake/js/minigames/camel-race.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7681 | `camel-race` | 3 | 0 | 1623 | — |

### `remake/js/minigames/desert-ride-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7682 | `desert-ride-model` | 3 | 0 | 1623 | — |

### `remake/js/minigames/desert-ride.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7683 | `desert-ride` | 3 | 4 | 1627 | 1622、1623、1624、1625 |

### `remake/js/minigames/dj.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7684 | `dj` | 3 | 0 | 1627 | — |

### `remake/js/minigames/frame-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7685 | `frame-entry` | 3 | 0 | 1627 | — |

### `remake/js/minigames/ichidai-arena.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7686 | `ichidai-arena` | 3 | 0 | 1627 | — |

### `remake/js/minigames/ichidai-artwork.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7687 | `ichidai-artwork` | 3 | 0 | 1627 | — |

### `remake/js/minigames/ichidai-cards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7688 | `ichidai-cards` | 3 | 1 | 1628 | 1626 |

### `remake/js/minigames/ichidai-counter.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7689 | `ichidai-counter` | 3 | 0 | 1628 | — |

### `remake/js/minigames/ichidai-duel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7690 | `ichidai-duel` | 3 | 0 | 1628 | — |

### `remake/js/minigames/ichidai-field.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7691 | `ichidai-field` | 3 | 2 | 1630 | 1627、1628 |

### `remake/js/minigames/ichidai-guidebook.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7692 | `ichidai-guidebook` | 3 | 1 | 1631 | 1629 |

### `remake/js/minigames/ichidai-hand.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7693 | `ichidai-hand` | 3 | 0 | 1631 | — |

### `remake/js/minigames/ichidai-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7694 | `ichidai-help` | 3 | 0 | 1631 | — |

### `remake/js/minigames/ichidai-panel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7695 | `ichidai-panel` | 3 | 4 | 1635 | 1630、1631、1632、1633 |

### `remake/js/minigames/ichidai-review.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7696 | `ichidai-review` | 3 | 0 | 1635 | — |

### `remake/js/minigames/ichidai-tabletop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7697 | `ichidai-tabletop` | 3 | 1 | 1636 | 1634 |

### `remake/js/minigames/ichidai-versus.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7698 | `ichidai-versus` | 3 | 0 | 1636 | — |

### `remake/js/minigames/ichidai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7699 | `ichidai` | 3 | 2 | 1638 | 1635、1636 |

### `remake/js/minigames/minigame-pause.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7700 | `minigame-pause` | 3 | 0 | 1638 | — |

### `remake/js/minigames/rokuro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7701 | `rokuro` | 3 | 0 | 1638 | — |

### `remake/js/minigames/sandboard.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7702 | `sandboard` | 3 | 0 | 1638 | — |

### `remake/js/minigames/tetsuko-camera.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7703 | `tetsuko-camera` | 3 | 0 | 1638 | — |

### `remake/js/minigames/tetsuko-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7704 | `tetsuko-help` | 3 | 3 | 1641 | 1637、1638、1639 |

### `remake/js/minigames/tetsuko-high-five.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7705 | `tetsuko-high-five` | 3 | 0 | 1641 | — |

### `remake/js/minigames/tetsuko-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7706 | `tetsuko-model` | 3 | 0 | 1641 | — |

### `remake/js/minigames/tetsuko-pantry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7707 | `tetsuko-pantry` | 3 | 2 | 1643 | 1640、1641 |

### `remake/js/minigames/tetsuko-play-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7708 | `tetsuko-play-card` | 3 | 0 | 1643 | — |

### `remake/js/minigames/tetsuko-shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7709 | `tetsuko-shop` | 3 | 0 | 1643 | — |

### `remake/js/minigames/tetsuko-theme.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7710 | `tetsuko-theme` | 3 | 0 | 1643 | — |

### `remake/js/minigames/tetsuko-time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7711 | `tetsuko-time` | 3 | 3 | 1646 | 1642、1643、1644 |

### `remake/js/minigames/tetsuko-touch.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7712 | `tetsuko-touch` | 3 | 0 | 1646 | — |

### `remake/js/minigames/tetsuko-visitor-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7713 | `tetsuko-visitor-book` | 3 | 0 | 1646 | — |

### `remake/js/minigames/tetsuko-visitors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7714 | `tetsuko-visitors` | 3 | 2 | 1648 | 1645、1646 |

### `remake/js/minigames/tetsuko-voice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7715 | `tetsuko-voice` | 3 | 5 | 1653 | 1647、1648、1649、1650、1651 |

### `remake/js/mix-quiz/page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7716 | `page` | 3 | 0 | 1653 | — |

### `remake/js/mix-quiz/quiz.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7717 | `quiz` | 3 | 0 | 1653 | — |

### `remake/js/mix-quiz/scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7718 | `scenes` | 3 | 2 | 1655 | 1652、1653 |

### `remake/js/motions/garagara-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7719 | `garagara-stage` | 3 | 0 | 1655 | — |

### `remake/js/motions/garagara.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7720 | `garagara` | 3 | 0 | 1655 | — |

### `remake/js/motions/gift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7721 | `gift` | 3 | 0 | 1655 | — |

### `remake/js/motions/kuji-draw.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7722 | `kuji-draw` | 3 | 0 | 1655 | — |

### `remake/js/motions/kuji-opening.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7723 | `kuji-opening` | 3 | 0 | 1655 | — |

### `remake/js/motions/lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7724 | `lime` | 3 | 0 | 1655 | — |

### `remake/js/motions/plane.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7725 | `plane` | 3 | 0 | 1655 | — |

### `remake/js/motions/purikura.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7726 | `purikura` | 3 | 0 | 1655 | — |

### `remake/js/motions/shark.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7727 | `shark` | 3 | 0 | 1655 | — |

### `remake/js/motions/shift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7728 | `shift` | 3 | 0 | 1655 | — |

### `remake/js/motions/shinkansen.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7729 | `shinkansen` | 3 | 0 | 1655 | — |

### `remake/js/motions/sketch.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7730 | `sketch` | 3 | 0 | 1655 | — |

### `remake/js/page-boot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7731 | `page-boot` | 3 | 0 | 1655 | — |

### `remake/js/scenes/cat-visitor-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7732 | `openCatVisitorBook` | 3 | 0 | 1655 | — |

### `remake/js/scenes/chapter-poem.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7733 | `waitPoemPanel` | 3 | 0 | 1655 | — |

### `remake/js/scenes/cloud-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7734 | `close` | 3 | 0 | 1655 | — |
| 7735 | `failureLabel` | 3 | 0 | 1655 | — |
| 7736 | `uploadNow` | 3 | 0 | 1655 | — |
| 7737 | `errorMessage` | 3 | 1 | 1656 | 1654 |
| 7738 | `summary` | 3 | 1 | 1657 | 1655 |
| 7739 | `showCloudSave` | 3 | 2 | 1659 | 1656、1657 |
| 7740 | `offerInAppBackup` | 3 | 0 | 1659 | — |

### `remake/js/scenes/coldopen.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7741 | `mountColdOpen` | 3 | 0 | 1659 | — |

### `remake/js/scenes/day2-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7742 | `openDay2Guide` | 3 | 1 | 1660 | 1658 |

### `remake/js/scenes/extra.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7743 | `INFO` | 3 | 0 | 1660 | — |
| 7744 | `chipsFor` | 3 | 0 | 1660 | — |
| 7745 | `START` | 3 | 0 | 1660 | — |
| 7746 | `play` | 3 | 0 | 1660 | — |
| 7747 | `extraScreen` | 3 | 0 | 1660 | — |

### `remake/js/scenes/floor-guest-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7748 | `VENUE_NAMES` | 3 | 0 | 1660 | — |
| 7749 | `openFloorGuestBook` | 3 | 1 | 1661 | 1659 |

### `remake/js/scenes/gallery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7750 | `photoName` | 3 | 0 | 1661 | — |
| 7751 | `awardRewardLine` | 3 | 0 | 1661 | — |
| 7752 | `galleryAwardsPanel` | 3 | 0 | 1661 | — |
| 7753 | `openAwards` | 3 | 0 | 1661 | — |
| 7754 | `lockedGalleryGroups` | 3 | 0 | 1661 | — |
| 7755 | `openGallery` | 3 | 0 | 1661 | — |

### `remake/js/scenes/recovery-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7756 | `promptCard` | 3 | 0 | 1661 | — |
| 7757 | `offerRecoveryCard` | 3 | 1 | 1662 | 1660 |
| 7758 | `drawCode` | 3 | 0 | 1662 | — |
| 7759 | `showRecoveryCard` | 3 | 0 | 1662 | — |
| 7760 | `pickRecoveryCard` | 3 | 0 | 1662 | — |

### `remake/js/scenes/recovery-flow.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7761 | `cancel` | 3 | 0 | 1662 | — |
| 7762 | `chooseVersion` | 3 | 0 | 1662 | — |
| 7763 | `runRecovery` | 3 | 2 | 1664 | 1661、1662 |

### `remake/js/scenes/relationship-digests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7764 | `DIGEST_PARTS` | 3 | 0 | 1664 | — |
| 7765 | `whenLabel` | 3 | 0 | 1664 | — |
| 7766 | `openRelationshipDigests` | 3 | 0 | 1664 | — |

### `remake/js/scenes/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7767 | `formatPlayTime` | 3 | 0 | 1664 | — |
| 7768 | `loverText` | 3 | 0 | 1664 | — |
| 7769 | `playResult` | 3 | 0 | 1664 | — |

### `remake/js/scenes/rule-sheet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7770 | `ruleSheetTree` | 3 | 0 | 1664 | — |
| 7771 | `pacing` | 3 | 0 | 1664 | — |
| 7772 | `formNote` | 3 | 0 | 1664 | — |
| 7773 | `allocationRule` | 3 | 0 | 1664 | — |
| 7774 | `ch1JudgingSummary` | 3 | 0 | 1664 | — |
| 7775 | `ch1Judging` | 3 | 0 | 1664 | — |
| 7776 | `lastAdjustment` | 3 | 0 | 1664 | — |
| 7777 | `finalOnlySummary` | 3 | 0 | 1664 | — |
| 7778 | `finalOnlyAllocation` | 3 | 1 | 1665 | 1663 |
| 7779 | `finalOnlyStandings` | 3 | 0 | 1665 | — |
| 7780 | `allocation` | 3 | 0 | 1665 | — |
| 7781 | `standings` | 3 | 0 | 1665 | — |
| 7782 | `laterJudging` | 3 | 2 | 1667 | 1664、1665 |
| 7783 | `openRuleSheet` | 3 | 0 | 1667 | — |

### `remake/js/scenes/save-transfer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7784 | `exportSnapshot` | 3 | 0 | 1667 | — |
| 7785 | `HOME_HELP` | 3 | 1 | 1668 | 1666 |
| 7786 | `syncFullscreenButton` | 3 | 0 | 1668 | — |
| 7787 | `fullscreenAction` | 3 | 0 | 1668 | — |
| 7788 | `progressLabel` | 3 | 0 | 1668 | — |
| 7789 | `openExport` | 3 | 0 | 1668 | — |
| 7790 | `openExportDialog` | 3 | 0 | 1668 | — |
| 7791 | `openImport` | 3 | 0 | 1668 | — |
| 7792 | `openImportWith` | 3 | 1 | 1669 | 1667 |
| 7793 | `SAVE_HELP` | 3 | 2 | 1671 | 1668、1669 |
| 7794 | `openSaveTransfer` | 3 | 0 | 1671 | — |

### `remake/js/scenes/saves.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7795 | `saveHeadline` | 3 | 0 | 1671 | — |
| 7796 | `returnToTitle` | 3 | 0 | 1671 | — |
| 7797 | `loadWithRecovery` | 3 | 0 | 1671 | — |

### `remake/js/scenes/staff-roll-memories.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7798 | `printMemory` | 3 | 0 | 1671 | — |
| 7799 | `winningMemory` | 3 | 0 | 1671 | — |

### `remake/js/scenes/staff-roll-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7800 | `staffRollPhoto` | 3 | 0 | 1671 | — |

### `remake/js/scenes/staff-roll-winner.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7801 | `staffRollWinner` | 3 | 0 | 1671 | — |

### `remake/js/scenes/staff-roll.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7802 | `STAFF_ROLL_TITLE` | 3 | 0 | 1671 | — |
| 7803 | `STAFF_CREDITS` | 3 | 0 | 1671 | — |
| 7804 | `STAFF_MUSIC` | 3 | 0 | 1671 | — |
| 7805 | `STAFF_SOUND_TRPG` | 3 | 0 | 1671 | — |
| 7806 | `STAFF_SOUND_CREDIT` | 3 | 0 | 1671 | — |
| 7807 | `STAFF_SOUND_MAIN` | 3 | 0 | 1671 | — |
| 7808 | `STAFF_ROLL_CLOSING` | 3 | 0 | 1671 | — |
| 7809 | `STAFF_SOUND_AXE` | 3 | 0 | 1671 | — |
| 7810 | `STAFF_SOUND_CAMEL` | 3 | 0 | 1671 | — |
| 7811 | `STAFF_SOUND_DESERT` | 3 | 0 | 1671 | — |
| 7812 | `DJ_CREDITS` | 3 | 0 | 1671 | — |
| 7813 | `CRAFT_SOUNDS` | 3 | 0 | 1671 | — |
| 7814 | `VS_SAMPLES` | 3 | 0 | 1671 | — |
| 7815 | `RANK_VOICE` | 3 | 0 | 1671 | — |
| 7816 | `RANK_PRESETS` | 3 | 0 | 1671 | — |
| 7817 | `STAFF_LICENSES` | 3 | 0 | 1671 | — |
| 7818 | `songCredits` | 3 | 0 | 1671 | — |
| 7819 | `extraCredits` | 3 | 0 | 1671 | — |
| 7820 | `sections` | 3 | 0 | 1671 | — |
| 7821 | `playStaffRoll` | 3 | 0 | 1671 | — |

### `remake/js/scenes/ten-years.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7822 | `playTenYears` | 3 | 0 | 1671 | — |

### `remake/js/scenes/title-bonds.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7823 | `titleBondsNote` | 3 | 0 | 1671 | — |
| 7824 | `whenLabel` | 3 | 0 | 1671 | — |
| 7825 | `hearts` | 3 | 0 | 1671 | — |
| 7826 | `lastCard` | 3 | 0 | 1671 | — |
| 7827 | `heartList` | 3 | 0 | 1671 | — |
| 7828 | `showBonds` | 3 | 0 | 1671 | — |

### `remake/js/scenes/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7829 | `loadFirstChapter` | 3 | 0 | 1671 | — |
| 7830 | `CYCLE_GROUPS` | 3 | 0 | 1671 | — |
| 7831 | `openNextCycleOptions` | 3 | 1 | 1672 | 1670 |
| 7832 | `galleryLabel` | 3 | 0 | 1672 | — |
| 7833 | `overwriteProgressText` | 3 | 0 | 1672 | — |
| 7834 | `showTitle` | 3 | 1 | 1673 | 1671 |
| 7835 | `openConfig` | 3 | 0 | 1673 | — |

### `remake/js/trpg/afterword.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7836 | `AFTERWORDS.regular-harbor.rain` | 4 | 0 | 1673 | — |
| 7837 | `AFTERWORDS.regular-harbor.home` | 4 | 0 | 1673 | — |
| 7838 | `AFTERWORDS.regular-harbor.company` | 4 | 0 | 1673 | — |
| 7839 | `AFTERWORDS.regular-harbor.discovery` | 4 | 0 | 1673 | — |
| 7840 | `AFTERWORDS.ordinary-cup.rain` | 4 | 0 | 1673 | — |
| 7841 | `AFTERWORDS.ordinary-cup.home` | 4 | 0 | 1673 | — |
| 7842 | `AFTERWORDS.ordinary-cup.company` | 4 | 0 | 1673 | — |
| 7843 | `AFTERWORDS.ordinary-cup.discovery` | 4 | 0 | 1673 | — |
| 7844 | `AFTERWORDS.regular-mail.morning` | 4 | 0 | 1673 | — |
| 7845 | `AFTERWORDS.regular-mail.garden` | 4 | 0 | 1673 | — |
| 7846 | `AFTERWORDS.regular-mail.name` | 4 | 0 | 1673 | — |
| 7847 | `AFTERWORDS.regular-mail.together` | 4 | 0 | 1673 | — |
| 7848 | `AFTERWORDS.thorn-princess.morning` | 4 | 0 | 1673 | — |
| 7849 | `AFTERWORDS.thorn-princess.garden` | 4 | 0 | 1673 | — |
| 7850 | `AFTERWORDS.thorn-princess.name` | 4 | 0 | 1673 | — |
| 7851 | `AFTERWORDS.thorn-princess.together` | 4 | 0 | 1673 | — |
| 7852 | `AFTERWORDS.shark-last-order.last-order` | 4 | 0 | 1673 | — |
| 7853 | `AFTERWORDS.shark-last-order.quiet-escape` | 4 | 1 | 1674 | 1672 |
| 7854 | `AFTERWORDS.shark-last-order.premiere` | 4 | 0 | 1674 | — |
| 7855 | `AFTERWORDS.shark-last-order.sequel` | 4 | 0 | 1674 | — |
| 7856 | `AFTERWORDS.apple-thief.notebook-home` | 4 | 0 | 1674 | — |
| 7857 | `AFTERWORDS.apple-thief.one-more` | 4 | 0 | 1674 | — |
| 7858 | `AFTERWORDS.apple-thief.apple-letter` | 4 | 0 | 1674 | — |
| 7859 | `AFTERWORDS.apple-thief.encore` | 4 | 0 | 1674 | — |
| 7860 | `AFTERWORDS.moonflower-encore.promise-song` | 4 | 1 | 1675 | 1673 |
| 7861 | `AFTERWORDS.moonflower-encore.name-encore` | 4 | 0 | 1675 | — |
| 7862 | `AFTERWORDS.moonflower-encore.moonflower-garden` | 4 | 0 | 1675 | — |
| 7863 | `AFTERWORDS.moonflower-encore.together` | 4 | 0 | 1675 | — |
| 7864 | `AFTERWORDS.purikura-hero.one-shot` | 4 | 0 | 1675 | — |
| 7865 | `AFTERWORDS.purikura-hero.own-sparkle` | 4 | 0 | 1675 | — |
| 7866 | `AFTERWORDS.purikura-hero.album-home` | 4 | 0 | 1675 | — |
| 7867 | `AFTERWORDS.purikura-hero.party` | 4 | 0 | 1675 | — |
| 7868 | `AFTERWORDS.mist-kingdom.garden-scent` | 4 | 0 | 1675 | — |
| 7869 | `AFTERWORDS.mist-kingdom.until-dawn` | 4 | 0 | 1675 | — |
| 7870 | `AFTERWORDS.mist-kingdom.named-blend` | 4 | 0 | 1675 | — |
| 7871 | `AFTERWORDS.mist-kingdom.together` | 4 | 0 | 1675 | — |
| 7872 | `afterwordCard` | 4 | 0 | 1675 | — |

### `remake/js/trpg/campaign-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7873 | `campaign-view` | 4 | 3 | 1678 | 1674、1675、1676 |

### `remake/js/trpg/campaign.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7874 | `campaign` | 4 | 0 | 1678 | — |

### `remake/js/trpg/club-event.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7875 | `club-event` | 4 | 0 | 1678 | — |

### `remake/js/trpg/club-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7876 | `club-view` | 4 | 0 | 1678 | — |

### `remake/js/trpg/collection.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7877 | `collection` | 4 | 1 | 1679 | 1677 |

### `remake/js/trpg/dice-shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7878 | `dice-shop` | 4 | 0 | 1679 | — |

### `remake/js/trpg/entrance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7879 | `entrance` | 4 | 0 | 1679 | — |

### `remake/js/trpg/feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7880 | `feedback` | 4 | 0 | 1679 | — |

### `remake/js/trpg/library.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7881 | `library` | 4 | 0 | 1679 | — |

### `remake/js/trpg/picture-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7882 | `picture-book` | 4 | 0 | 1679 | — |

### `remake/js/trpg/play-record-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7883 | `play-record-view` | 4 | 0 | 1679 | — |

### `remake/js/trpg/play-record.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7884 | `play-record` | 4 | 0 | 1679 | — |

### `remake/js/trpg/portrait-layout.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7885 | `portrait-layout` | 4 | 1 | 1680 | 1678 |

### `remake/js/trpg/practice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7886 | `practice` | 4 | 0 | 1680 | — |

### `remake/js/trpg/presentation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7887 | `presentation` | 4 | 0 | 1680 | — |

### `remake/js/trpg/roll-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7888 | `roll-show` | 4 | 0 | 1680 | — |

### `remake/js/trpg/session.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7889 | `session` | 4 | 0 | 1680 | — |

### `remake/js/trpg/shelf-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7890 | `shelf-help` | 4 | 0 | 1680 | — |

### `remake/js/trpg/stage-fx.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7891 | `stage-fx` | 4 | 0 | 1680 | — |

### `remake/js/trpg/trial-feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7892 | `trial-feedback` | 4 | 0 | 1680 | — |

### `remake/js/trpg/trial-state.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7893 | `trial-state` | 4 | 0 | 1680 | — |

### `remake/js/trpg/trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7894 | `trial` | 4 | 0 | 1680 | — |

### `remake/js/trpg/view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7895 | `view` | 4 | 5 | 1685 | 1679、1680、1681、1682、1683 |

### `remake/js/vn/engine.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7896 | `engine` | 3 | 0 | 1685 | — |

### `remake/js/vn/intro-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7897 | `intro-art` | 3 | 0 | 1685 | — |

### `remake/js/vn/intro-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7898 | `intro-flavors` | 3 | 0 | 1685 | — |

### `remake/js/vn/intro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7899 | `intro` | 3 | 0 | 1685 | — |

### `remake/js/vn/poster-swipe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7900 | `poster-swipe` | 3 | 0 | 1685 | — |

### `remake/js/vn/shisha-diagram.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7901 | `shisha-diagram` | 3 | 1 | 1686 | 1684 |

### `remake/mix-quiz.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7902 | `mix-quiz` | 3 | 0 | 1686 | — |

### `remake/previews/dj/app.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7903 | `app` | 3 | 1 | 1687 | 1685 |

### `remake/previews/dj/audio.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7904 | `audio` | 3 | 0 | 1687 | — |

### `remake/previews/dj/flyers.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7905 | `flyers` | 3 | 0 | 1687 | — |

### `remake/previews/dj/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7906 | `index` | 3 | 3 | 1690 | 1694、1695、1696 |

### `remake/previews/dj/library.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7907 | `library` | 3 | 0 | 1690 | — |

### `remake/previews/dj/model.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7908 | `model` | 3 | 0 | 1690 | — |

### `remake/previews/dj/pitch.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7909 | `pitch` | 3 | 0 | 1690 | — |

### `remake/previews/dj/records.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7910 | `records` | 3 | 0 | 1690 | — |

### `remake/previews/dj/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7911 | `style` | 3 | 0 | 1690 | — |

### `remake/previews/dj/title-music.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7912 | `title-music` | 3 | 0 | 1690 | — |

### `remake/previews/dj/tracks.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7913 | `tracks` | 3 | 0 | 1690 | — |

### `remake/previews/dj/tutorial.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7914 | `tutorial` | 3 | 1 | 1691 | 1686 |

### `remake/previews/portrait-stage/mob-art.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7915 | `mob-art` | 3 | 1 | 1692 | 1687 |

### `remake/previews/rokuro/app.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7916 | `app` | 3 | 3 | 1695 | 1688、1689、1690 |

### `remake/previews/rokuro/finish-drawing.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7917 | `finish-drawing` | 3 | 0 | 1695 | — |

### `remake/previews/rokuro/fired-view.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7918 | `fired-view` | 3 | 0 | 1695 | — |

### `remake/previews/rokuro/guide-diagram.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7919 | `guide-diagram` | 3 | 0 | 1695 | — |

### `remake/previews/rokuro/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7920 | `index` | 3 | 1 | 1696 | 1697 |

### `remake/previews/rokuro/model.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7921 | `model` | 3 | 0 | 1696 | — |

### `remake/previews/rokuro/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7922 | `style` | 3 | 0 | 1696 | — |

### `remake/previews/rokuro/tutorial.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7923 | `tutorial` | 3 | 0 | 1696 | — |

### `remake/previews/sandboard-astra/app.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7924 | `app` | 3 | 0 | 1696 | — |

### `remake/previews/sandboard-astra/art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7925 | `art` | 3 | 0 | 1696 | — |

### `remake/previews/sandboard-astra/chatter.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7926 | `chatter` | 3 | 1 | 1697 | 1691 |

### `remake/previews/sandboard-astra/finish-hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7927 | `finish-hud` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7928 | `hud` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7929 | `index` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7930 | `menu` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/photo-finish.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7931 | `photo-finish` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/splits.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7932 | `splits` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/start-signal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7933 | `start-signal` | 3 | 0 | 1697 | — |

### `remake/previews/sandboard-astra/world.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7934 | `world` | 3 | 0 | 1697 | — |
