# 水煙前線・水煙VS　台詞の点検記録

[選別UI](index.html) ／ [カバー表](COVERAGE.md)

対象は `haseatsu114514-dot/shisha-game` の `0d9f06bdc2dcc6920fd88052d02d4fbf4bc03667`。着手時の `c76c8e2` から更新された水煙VSの対戦前後・フリー対戦、本編の暦・手帳・ミニゲームなども再読した。通読回数は改稿前を含む。選別UIと記録のPRではゲームの台詞・データに変更を加えていない。

| 対象 | 場面 | 既読 | 案 | 誤字 | 変な部分 | ダレる | うち要確認 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 本編 | 7,858 | 7,858 | 1,729 | 135 | 1,545 | 49 | 104 |
| 水煙VS | 95 | 95 | 20 | 1 | 19 | 0 | 9 |
| 計 | 7,953 | 7,953 | 1,749 | 136 | 1,564 | 49 | 113 |

「要確認」は内数。オーナーは「修正案を採用」「別案で直す」「原文のまま」「保留」を選べる。判断を保存すると絞り込み内で次の案に進む。「別案で直す」は後で別の文案を用意するための印。選別結果の「採用」「見送り」はそれぞれ「修正案を採用」「原文のまま」に対応する。選択による原文の変更はない。`index.html` は単体で使える。ブラウザで開き、同じ端末・同じブラウザ・同じ場所で選別を再開する。判断はブラウザに自動保存される。「選別結果を保存」で全案と判断を JSON に書き出せる。

## 誤字の再確認

誤字に分類した136案のうち、オーナーの追加指示で[別のPR #6241](https://github.com/haseatsu114514-dot/shisha-game/pull/6241)で修正するのは以下の2文字。比較用に元の案番号、原文、分類を残した。残りの候補には表記揺れや意図の確認が必要なものが含まれる。オーナーの判断前に原文には反映しない。

- 案408　ヴォルクが客の荷物籠を足元に寄せる場面。「手に届く」から「手が届く」へ。
- 案1238　王煙楼が缶の底に茶葉を見つける場面。「茶の缶を空けて」から「茶の缶を開けて」へ。

## 進捗

全7,953場面、未読0件。7,953場面を再読。

- 最終の総点検は担当範囲ごとに全場面を再読し、新規案0件。追加案が出た範囲はもう一度点検した。
- カバー表の全場面と当初の台帳を照合。表示のない項目を分離し、接客・土産話・後日談・対戦の場面を分けて記録した。
- 選別UIに1,749件収録。原文と行番号、同じ箇所の重複、分類別・場面別の集計とUIの一致を確認。
- 390×844、320×568、1190×1300で並列表示、絞り込み、選別、再読込、結果保存を確認。320×568では全案を順に開き、前後・原文・提案・話者・理由・場所と全件の判断の再読み込みも確認した。
- 「変な部分」と「ダレる」の双方で4通りの選択、次の案への移動、絞り込み時の繰り上がり、末尾での停止、判断の変更を確認。

## 場面ごとの記録

既読累計はカバー表の通し順。案番号は選別UIと共通。各行の案の件数は重複と仕様を除いた選別対象の数。通読回数は初読、再読、総点検を含む。

## [水煙VS](coverage/00.md)

### `remake/css/versus-craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1 | `versus-craft` | 3 | 0 | 0 | — |

### `remake/css/versus-duel-result.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2 | `versus-duel-result` | 2 | 0 | 0 | — |

### `remake/css/versus.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3 | `versus` | 5 | 0 | 0 | — |

### `remake/js/versus/card-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4 | `card-art` | 5 | 0 | 0 | — |

### `remake/js/versus/card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5 | `card` | 5 | 0 | 0 | — |

### `remake/js/versus/craft.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6 | `craft` | 7 | 3 | 3 | 1126、1127、1128 |

### `remake/js/versus/duel-result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7 | `duel-result` | 2 | 1 | 4 | 1740 |

### `remake/js/versus/duel-rules.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 8 | `duel-rules` | 2 | 0 | 4 | — |

### `remake/js/versus/duel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 9 | `duel` | 2 | 5 | 9 | 1741、1742、1743、1744、1745 |

### `remake/js/versus/entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 10 | `entry` | 7 | 1 | 10 | 1129 |

### `remake/js/versus/epithet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 11 | `epithet` | 5 | 0 | 10 | — |

### `remake/js/versus/equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 12 | `equipment` | 7 | 0 | 10 | — |

### `remake/js/versus/game.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 13 | `game` | 7 | 1 | 11 | 1130 |

### `remake/js/versus/guests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 14 | `naru.sumi.talk` | 7 | 0 | 11 | — |
| 15 | `naru.sumi.cheer` | 7 | 0 | 11 | — |
| 16 | `naru.samechan.talk` | 7 | 0 | 11 | — |
| 17 | `naru.samechan.cheer` | 7 | 0 | 11 | — |
| 18 | `naru.maki.talk` | 7 | 0 | 11 | — |
| 19 | `naru.maki.cheer` | 7 | 0 | 11 | — |
| 20 | `ageha.tsumugi.talk` | 7 | 0 | 11 | — |
| 21 | `ageha.tsumugi.cheer` | 7 | 0 | 11 | — |
| 22 | `ageha.sai.talk` | 7 | 0 | 11 | — |
| 23 | `ageha.sai.cheer` | 7 | 0 | 11 | — |
| 24 | `adam.mashiro.talk` | 7 | 0 | 11 | — |
| 25 | `adam.mashiro.cheer` | 7 | 0 | 11 | — |
| 26 | `adam.kumicho.talk` | 7 | 0 | 11 | — |
| 27 | `adam.kumicho.cheer` | 7 | 0 | 11 | — |
| 28 | `minto.hiyori.talk` | 7 | 0 | 11 | — |
| 29 | `minto.hiyori.cheer` | 7 | 0 | 11 | — |
| 30 | `minto.rio.talk` | 7 | 0 | 11 | — |
| 31 | `minto.rio.cheer` | 7 | 0 | 11 | — |
| 32 | `minto.steve.talk` | 7 | 0 | 11 | — |
| 33 | `minto.steve.cheer` | 7 | 0 | 11 | — |

### `remake/js/versus/judge-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 34 | `judge-data` | 5 | 0 | 11 | — |

### `remake/js/versus/judges-button.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 35 | `judges-button` | 5 | 0 | 11 | — |

### `remake/js/versus/judges.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 36 | `judges` | 7 | 1 | 12 | 1131 |

### `remake/js/versus/opponent.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 37 | `opponent` | 5 | 0 | 12 | — |
| 38 | `FOES.naru` | 5 | 1 | 13 | 1132 |
| 39 | `FOES.ageha` | 5 | 0 | 13 | — |
| 40 | `FOES.adam` | 5 | 0 | 13 | — |
| 41 | `FOES.minto` | 5 | 0 | 13 | — |
| 42 | `FOES.dr_charcoal` | 5 | 0 | 13 | — |

### `remake/js/versus/part-call.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 43 | `part-call` | 5 | 0 | 13 | — |

### `remake/js/versus/rules.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 44 | `rules` | 7 | 1 | 14 | 1133 |
| 45 | `shops.naru` | 7 | 0 | 14 | — |
| 46 | `shops.naru.A` | 7 | 0 | 14 | — |
| 47 | `shops.naru.B` | 7 | 0 | 14 | — |
| 48 | `shops.naru.C` | 7 | 1 | 15 | 1134 |
| 49 | `shops.ageha` | 7 | 0 | 15 | — |
| 50 | `shops.ageha.A` | 7 | 0 | 15 | — |
| 51 | `shops.ageha.B` | 7 | 0 | 15 | — |
| 52 | `shops.ageha.C` | 7 | 0 | 15 | — |
| 53 | `shops.adam` | 7 | 0 | 15 | — |
| 54 | `shops.adam.A` | 7 | 0 | 15 | — |
| 55 | `shops.adam.B` | 7 | 0 | 15 | — |
| 56 | `shops.adam.C` | 7 | 0 | 15 | — |
| 57 | `shops.minto` | 7 | 0 | 15 | — |
| 58 | `shops.minto.A` | 7 | 0 | 15 | — |
| 59 | `shops.minto.B` | 7 | 0 | 15 | — |
| 60 | `shops.minto.C` | 7 | 0 | 15 | — |
| 61 | `FINAL` | 7 | 0 | 15 | — |
| 62 | `FINAL.naru` | 7 | 0 | 15 | — |
| 63 | `FINAL.ageha` | 7 | 0 | 15 | — |
| 64 | `FINAL.minto` | 7 | 0 | 15 | — |
| 65 | `FINAL.adam` | 7 | 0 | 15 | — |
| 66 | `SHARED` | 7 | 0 | 15 | — |

### `remake/js/versus/script.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 67 | `scenes.naru.intro` | 7 | 0 | 15 | — |
| 68 | `scenes.naru.win` | 7 | 0 | 15 | — |
| 69 | `scenes.naru.loss` | 7 | 0 | 15 | — |
| 70 | `scenes.ageha.intro` | 7 | 0 | 15 | — |
| 71 | `scenes.ageha.win` | 7 | 0 | 15 | — |
| 72 | `scenes.ageha.loss` | 7 | 1 | 16 | 1121 |
| 73 | `scenes.adam.intro` | 7 | 1 | 17 | 1122 |
| 74 | `scenes.adam.win` | 7 | 0 | 17 | — |
| 75 | `scenes.adam.loss` | 7 | 0 | 17 | — |
| 76 | `scenes.minto.intro` | 7 | 0 | 17 | — |
| 77 | `scenes.minto.win` | 7 | 0 | 17 | — |
| 78 | `scenes.minto.loss` | 7 | 0 | 17 | — |
| 79 | `scenes.dr_charcoal.intro` | 7 | 1 | 18 | 1123 |
| 80 | `scenes.dr_charcoal.win` | 7 | 1 | 19 | 1124 |
| 81 | `scenes.dr_charcoal.loss` | 7 | 0 | 19 | — |
| 82 | `coach.hello` | 7 | 0 | 19 | — |
| 83 | `coach.vote` | 7 | 1 | 20 | 1125 |
| 84 | `coach.win` | 7 | 0 | 20 | — |
| 85 | `coach.loss` | 7 | 0 | 20 | — |
| 86 | `servingHints.cold` | 2 | 0 | 20 | — |
| 87 | `servingHints.burnt` | 2 | 0 | 20 | — |
| 88 | `servingHints.leaf` | 2 | 0 | 20 | — |
| 89 | `lossLines` | 2 | 0 | 20 | — |

### `remake/js/versus/story-guests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 90 | `story-guests` | 2 | 0 | 20 | — |

### `remake/js/versus/story.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 91 | `story` | 7 | 0 | 20 | — |

### `remake/js/versus/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 92 | `timer` | 5 | 0 | 20 | — |

### `remake/js/versus/trailer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 93 | `trailer` | 5 | 0 | 20 | — |

### `remake/js/versus/vote.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 94 | `vote` | 5 | 0 | 20 | — |

### `remake/versus.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 95 | `versus` | 7 | 0 | 20 | — |

## [本編 第1〜3章](coverage/01.md)

### `data/dialogue/ch1_adam.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 96 | `remake_delivery_adam_ramune` | 3 | 0 | 20 | — |
| 97 | `ch1_adam_first` | 3 | 2 | 22 | 1、2 |
| 98 | `ch1_adam_second` | 3 | 0 | 22 | — |
| 99 | `ch1_adam_third` | 3 | 0 | 22 | — |
| 100 | `ch1_adam_fourth` | 3 | 0 | 22 | — |
| 101 | `ch1_adam_fifth` | 3 | 1 | 23 | 3 |
| 102 | `ch1_adam_group_soutoku` | 3 | 0 | 23 | — |
| 103 | `ch1_adam_outing_dagurikura` | 3 | 0 | 23 | — |
| 104 | `ch1_adam_after_ch1` | 3 | 0 | 23 | — |
| 105 | `ch1_adam_after_ch1_firstshop` | 3 | 0 | 23 | — |

### `data/dialogue/ch1_ageha.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 106 | `ch1_ageha_encounter` | 3 | 0 | 23 | — |
| 107 | `ch1_ageha_gummy_share` | 3 | 0 | 23 | — |
| 108 | `ch1_ageha_floor_words` | 3 | 1 | 24 | 4 |
| 109 | `ch1_ageha_bear_seat` | 3 | 0 | 24 | — |
| 110 | `ch1_ageha_return_bag` | 3 | 0 | 24 | — |

### `data/dialogue/ch1_bonds.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 111 | `ch1_tsumugi_bond_question` | 3 | 0 | 24 | — |
| 112 | `ch1_rio_bond_question` | 3 | 0 | 24 | — |
| 113 | `ch1_minto_bond_question` | 3 | 0 | 24 | — |
| 114 | `ch1_sumi_bond_finale` | 3 | 1 | 25 | 5 |
| 115 | `ch1_naru_bond_finale` | 3 | 0 | 25 | — |
| 116 | `ch1_adam_bond_finale` | 3 | 1 | 26 | 6 |
| 117 | `ch1_tsumugi_bond_finale` | 3 | 2 | 28 | 7、8 |
| 118 | `ch1_minto_bond_finale` | 3 | 0 | 28 | — |
| 119 | `ch1_rio_bond_finale` | 3 | 0 | 28 | — |
| 120 | `battle_promise_naru` | 3 | 0 | 28 | — |
| 121 | `battle_promise_adam` | 3 | 0 | 28 | — |
| 122 | `battle_promise_minto` | 3 | 0 | 28 | — |
| 123 | `battle_promise_ageha` | 3 | 0 | 28 | — |
| 124 | `battle_promise_kumicho` | 3 | 0 | 28 | — |
| 125 | `battle_promise_kuraudo` | 3 | 0 | 28 | — |

### `data/dialogue/ch1_events.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 126 | `outing_naru_1` | 3 | 0 | 28 | — |
| 127 | `outing_adam_1` | 3 | 0 | 28 | — |
| 128 | `outing_minto_1` | 3 | 0 | 28 | — |
| 129 | `interaction_naru_night_01` | 3 | 0 | 28 | — |
| 130 | `interaction_minto_noon_01` | 5 | 1 | 29 | 9 |
| 131 | `outing_tsumugi_1` | 3 | 0 | 29 | — |
| 132 | `outing_rio_1` | 3 | 0 | 29 | — |
| 133 | `outing_hiyori_1` | 5 | 1 | 30 | 10 |
| 134 | `ch1_kuraudo_cameo` | 3 | 0 | 30 | — |
| 135 | `outing_ageha_1` | 3 | 0 | 30 | — |

### `data/dialogue/ch1_incognito.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 136 | `ch1_reviewer_cameo` | 3 | 1 | 31 | 11 |
| 137 | `ch1_uezono_cameo` | 3 | 0 | 31 | — |
| 138 | `ch1_reviewer_payoff` | 3 | 0 | 31 | — |

### `data/dialogue/ch1_interval.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 139 | `interval_day1_morning_win` | 5 | 0 | 31 | — |
| 140 | `interval_day1_naru_lime` | 5 | 0 | 31 | — |
| 141 | `interval_day2_adam_lime` | 5 | 0 | 31 | — |
| 142 | `interval_day3_sumi_call` | 5 | 0 | 31 | — |
| 143 | `interval_day5_eve` | 5 | 1 | 32 | 12 |

### `data/dialogue/ch1_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 144 | `ch1_opening` | 5 | 2 | 34 | 13、14 |
| 145 | `ch1_salaryman_regular` | 3 | 0 | 34 | — |
| 146 | `ch1_day5_sumi_story` | 3 | 0 | 34 | — |
| 147 | `ch1_day7_last_night` | 5 | 0 | 34 | — |
| 148 | `ch1_cold_open` | 3 | 1 | 35 | 15 |
| 149 | `ch1_tutorial_oneesan_dry` | 3 | 0 | 35 | — |
| 150 | `ch1_tutorial_oneesan` | 3 | 1 | 36 | 16 |
| 151 | `ch1_salaryman_nickname` | 3 | 0 | 36 | — |
| 152 | `ch1_meet_rivals` | 3 | 0 | 36 | — |
| 153 | `ch1_salaryman_change` | 3 | 0 | 36 | — |
| 154 | `ch1_tsumugi_sketch` | 3 | 0 | 36 | — |
| 155 | `ch1_tsumugi_departure` | 3 | 0 | 36 | — |

### `data/dialogue/ch1_minto.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 156 | `ch1_minto_first` | 3 | 0 | 36 | — |
| 157 | `ch1_minto_second` | 3 | 0 | 36 | — |
| 158 | `ch1_minto_identity_reveal` | 3 | 0 | 36 | — |
| 159 | `ch1_minto_third` | 3 | 1 | 37 | 17 |
| 160 | `ch1_minto_fourth` | 3 | 0 | 37 | — |
| 161 | `ch1_minto_phantom_smell` | 3 | 1 | 38 | 18 |
| 162 | `ch1_minto_fifth` | 3 | 1 | 39 | 19 |
| 163 | `ch1_minto_private_1` | 3 | 0 | 39 | — |
| 164 | `ch1_minto_after_ch1` | 5 | 0 | 39 | — |
| 165 | `ch1_minto_after_ch1_firstshop` | 3 | 0 | 39 | — |
| 166 | `ch1_minto_group_regulars` | 3 | 1 | 40 | 20 |
| 167 | `ch1_minto_side_seat` | 3 | 0 | 40 | — |
| 168 | `ch1_minto_quiet_hello` | 3 | 0 | 40 | — |
| 169 | `ch1_minto_timer_hand` | 3 | 1 | 41 | 21 |
| 170 | `ch1_minto_cheki_keep` | 3 | 0 | 41 | — |
| 171 | `ch1_minto_cool_mint` | 3 | 0 | 41 | — |
| 172 | `minto_cheki_ask` | 3 | 0 | 41 | — |
| 173 | `minto_cheki_take` | 3 | 0 | 41 | — |
| 174 | `minto_cheki_heart` | 3 | 0 | 41 | — |
| 175 | `minto_cheki_cheek_peace` | 3 | 0 | 41 | — |
| 176 | `minto_cheki_devil_horns` | 3 | 0 | 41 | — |
| 177 | `minto_cheki_mint_sprig` | 3 | 0 | 41 | — |
| 178 | `minto_cheki_finger_heart` | 3 | 0 | 41 | — |
| 179 | `minto_cheki_chin_rest` | 3 | 0 | 41 | — |
| 180 | `minto_cheki_salute` | 3 | 0 | 41 | — |
| 181 | `minto_cheki_cheek_heart` | 3 | 0 | 41 | — |
| 182 | `minto_secret_cheki_hush` | 3 | 1 | 42 | 22 |
| 183 | `minto_secret_cheki_blush` | 3 | 0 | 42 | — |
| 184 | `minto_twoshot_stiff_peace` | 3 | 0 | 42 | — |
| 185 | `minto_twoshot_drink` | 3 | 1 | 43 | 23 |
| 186 | `minto_twoshot_horns_prank` | 3 | 0 | 43 | — |
| 187 | `minto_twoshot_side_by_side` | 3 | 1 | 44 | 24 |

### `data/dialogue/ch1_naru.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 188 | `ch1_naru_cafe_intro` | 3 | 0 | 44 | — |
| 189 | `ch1_naru_first` | 3 | 1 | 45 | 25 |
| 190 | `ch1_naru_second` | 3 | 1 | 46 | 26 |
| 191 | `ch1_naru_third` | 3 | 0 | 46 | — |
| 192 | `ch1_naru_fourth` | 3 | 0 | 46 | — |
| 193 | `ch1_naru_fifth` | 3 | 0 | 46 | — |
| 194 | `ch1_naru_promise` | 5 | 0 | 46 | — |
| 195 | `ch1_naru_group_regulars` | 3 | 0 | 46 | — |
| 196 | `ch1_naru_after_return` | 3 | 0 | 46 | — |
| 197 | `ch1_naru_after_return_firstshop` | 3 | 0 | 46 | — |

### `data/dialogue/ch1_rio.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 198 | `ch1_rio_first` | 3 | 0 | 46 | — |
| 199 | `ch1_rio_second` | 3 | 1 | 47 | 27 |
| 200 | `ch1_rio_third` | 3 | 0 | 47 | — |
| 201 | `ch1_rio_fourth` | 3 | 0 | 47 | — |
| 202 | `ch1_rio_fifth` | 3 | 0 | 47 | — |
| 203 | `ch1_rio_sixth` | 3 | 1 | 48 | 28 |
| 204 | `ch1_rio_repeat` | 3 | 0 | 48 | — |
| 205 | `ch1_rio_repeat_b` | 3 | 0 | 48 | — |
| 206 | `ch1_rio_repeat_c` | 3 | 0 | 48 | — |
| 207 | `ch1_rio_repeat_d` | 3 | 0 | 48 | — |
| 208 | `ch1_rio_prototype_night` | 3 | 1 | 49 | 29 |
| 209 | `ch1_rio_blueberry_report` | 3 | 0 | 49 | — |
| 210 | `ch1_rio_lot_return` | 3 | 0 | 49 | — |
| 211 | `ch1_rio_name_blank` | 3 | 1 | 50 | 30 |
| 212 | `ch1_rio_unsigned` | 3 | 0 | 50 | — |
| 213 | `ch1_rio_practice_note` | 3 | 2 | 52 | 31、32 |
| 214 | `ch1_rio_strip_spill` | 3 | 0 | 52 | — |
| 215 | `ch1_rio_tired_nose` | 3 | 1 | 53 | 33 |
| 216 | `ch1_rio_recheck` | 3 | 0 | 53 | — |
| 217 | `ch1_shop_rio_first` | 3 | 1 | 54 | 34 |
| 218 | `ch1_shop_rio_return` | 3 | 0 | 54 | — |
| 219 | `ch1_shop_rio_errand` | 3 | 0 | 54 | — |
| 220 | `ch1_shop_rio_monitor` | 3 | 0 | 54 | — |
| 221 | `ch1_shop_clerk` | 3 | 0 | 54 | — |
| 222 | `ch1_shop_rio_delivery` | 3 | 0 | 54 | — |

### `data/dialogue/ch1_spots.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 223 | `ch1_choizap_first` | 3 | 0 | 54 | — |
| 224 | `ch1_kannon_visit` | 3 | 0 | 54 | — |
| 225 | `ch1_cafe_visit` | 3 | 0 | 54 | — |
| 226 | `ch1_c_station_visit` | 3 | 2 | 56 | 35、36 |
| 227 | `cs_staff_greeting` | 3 | 1 | 57 | 37 |
| 228 | `cs_customer_rumor` | 3 | 0 | 57 | — |
| 229 | `cs_stage_setup` | 3 | 1 | 58 | 38 |
| 230 | `cs_regular_chat` | 3 | 0 | 58 | — |
| 231 | `cs_sensu_glimpse` | 3 | 0 | 58 | — |
| 232 | `cs_kemuri_solo` | 3 | 1 | 59 | 39 |
| 233 | `cs_kemuri_sample` | 3 | 1 | 60 | 40 |
| 234 | `kannon_cat` | 3 | 0 | 60 | — |
| 235 | `kannon_sweep` | 3 | 0 | 60 | — |
| 236 | `kannon_pigeons` | 3 | 0 | 60 | — |
| 237 | `kannon_incense` | 3 | 0 | 60 | — |
| 238 | `kannon_steps` | 3 | 0 | 60 | — |
| 239 | `kannon_banners` | 3 | 0 | 60 | — |
| 240 | `cafe_herb_tea` | 3 | 0 | 60 | — |
| 241 | `cafe_counter_watch` | 3 | 0 | 60 | — |
| 242 | `cafe_crowd` | 3 | 0 | 60 | — |
| 243 | `cafe_baked` | 3 | 0 | 60 | — |
| 244 | `cafe_terrace` | 3 | 0 | 60 | — |
| 245 | `cafe_record` | 3 | 0 | 60 | — |
| 246 | `cafe_cold_brew` | 3 | 0 | 60 | — |
| 247 | `choizap_lesson` | 3 | 0 | 60 | — |
| 248 | `choizap_mirror` | 3 | 0 | 60 | — |
| 249 | `choizap_scenery` | 3 | 0 | 60 | — |
| 250 | `choizap_dumbbell` | 3 | 0 | 60 | — |
| 251 | `choizap_stretch` | 3 | 0 | 60 | — |
| 252 | `choizap_posture` | 3 | 0 | 60 | — |
| 253 | `kannon_adam` | 3 | 0 | 60 | — |
| 254 | `kannon_adam_pakki` | 3 | 0 | 60 | — |
| 255 | `kannon_growth_intro` | 3 | 0 | 60 | — |
| 256 | `kannon_oldman` | 3 | 0 | 60 | — |
| 257 | `kannon_rain` | 3 | 0 | 60 | — |
| 258 | `kannon_rain_drops` | 3 | 0 | 60 | — |
| 259 | `cafe_naru_break` | 3 | 0 | 60 | — |
| 260 | `cafe_master_quiz` | 3 | 0 | 60 | — |
| 261 | `cafe_window_rain` | 3 | 0 | 60 | — |
| 262 | `cafe_rain_full` | 3 | 0 | 60 | — |
| 263 | `choizap_oldman` | 3 | 0 | 60 | — |
| 264 | `choizap_minto` | 3 | 0 | 60 | — |
| 265 | `cs_uezono_taste` | 3 | 1 | 61 | 41 |
| 266 | `cs_pakki_rehearsal` | 3 | 0 | 61 | — |
| 267 | `cs_prep_line` | 3 | 1 | 62 | 42 |
| 268 | `cafe_uezono_break` | 3 | 0 | 62 | — |
| 269 | `choizap_naru` | 3 | 0 | 62 | — |
| 270 | `cafe_naru_followup` | 3 | 0 | 62 | — |
| 271 | `kannon_adam_followup` | 3 | 0 | 62 | — |
| 272 | `choizap_minto_followup` | 3 | 0 | 62 | — |
| 273 | `cafe_naru_rio` | 3 | 0 | 62 | — |
| 274 | `cafe_naru_rio_followup` | 3 | 0 | 62 | — |
| 275 | `cafe_naru_rio_followup_rio` | 3 | 0 | 62 | — |
| 276 | `kannon_adam_lunch` | 3 | 0 | 62 | — |
| 277 | `kannon_adam_lunch_followup` | 3 | 0 | 62 | — |
| 278 | `samechan_minto_followup` | 3 | 0 | 62 | — |
| 279 | `hiyori_minto_seat_followup` | 3 | 0 | 62 | — |

### `data/dialogue/ch1_sumi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 280 | `ch1_sumi_cube_coals` | 3 | 0 | 62 | — |
| 281 | `ch1_sumi_tutorial` | 3 | 0 | 62 | — |
| 282 | `ch1_sumi_basics` | 3 | 0 | 62 | — |
| 283 | `ch1_sumi_basics_followup` | 3 | 1 | 63 | 43 |
| 284 | `ch1_sumi_training` | 3 | 0 | 63 | — |
| 285 | `ch1_sumi_secret` | 3 | 0 | 63 | — |
| 286 | `ch1_sumi_closing` | 3 | 0 | 63 | — |
| 287 | `ch1_sumi_final` | 3 | 1 | 64 | 44 |
| 288 | `ch1_sumi_eve` | 3 | 1 | 65 | 45 |
| 289 | `ch1_sumi_home_rig` | 3 | 1 | 66 | 46 |
| 290 | `ch1_sumi_home_rig_homecoming` | 3 | 0 | 66 | — |
| 291 | `ch1_sumi_attack` | 3 | 0 | 66 | — |

### `data/dialogue/ch1_tournament.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 292 | `ch1_tournament_arrival` | 3 | 1 | 67 | 47 |
| 293 | `ch1_tournament_opening` | 3 | 1 | 68 | 48 |
| 294 | `ch1_tournament_match` | 3 | 0 | 68 | — |
| 295 | `ch1_tournament_served` | 3 | 0 | 68 | — |
| 296 | `ch1_tournament_judging` | 3 | 3 | 71 | 49、50、51 |
| 297 | `ch1_tournament_reveal` | 3 | 0 | 71 | — |
| 298 | `ch1_tournament_after` | 3 | 3 | 74 | 52、53、54 |
| 299 | `ch1_tournament_r1_end` | 3 | 1 | 75 | 55 |
| 300 | `ch1_tournament_r2_end` | 3 | 0 | 75 | — |
| 301 | `ch1_tournament_r3_end` | 3 | 0 | 75 | — |
| 302 | `ch1_tournament_defeat` | 3 | 1 | 76 | 56 |
| 303 | `ch1_craft_recognition_steady` | 3 | 0 | 76 | — |
| 304 | `ch1_craft_recognition_recovered` | 3 | 0 | 76 | — |
| 305 | `ch1_craft_recognition_care` | 3 | 0 | 76 | — |
| 306 | `ch1_craft_recognition_serve` | 3 | 0 | 76 | — |
| 307 | `ch1_craft_recognition_heat` | 3 | 0 | 76 | — |
| 308 | `ch1_craft_recognition_holes` | 3 | 0 | 76 | — |
| 309 | `ch1_craft_recognition_steam` | 3 | 0 | 76 | — |

### `data/dialogue/ch1_tsumugi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 310 | `ch1_tsumugi_first` | 3 | 1 | 77 | 57 |
| 311 | `ch1_tsumugi_second` | 3 | 0 | 77 | — |
| 312 | `ch1_tsumugi_third` | 3 | 0 | 77 | — |
| 313 | `ch1_tsumugi_fourth` | 3 | 0 | 77 | — |
| 314 | `ch1_tsumugi_fifth` | 3 | 0 | 77 | — |
| 315 | `ch1_tsumugi_smoke_color` | 3 | 0 | 77 | — |
| 316 | `ch1_tsumugi_eve` | 3 | 0 | 77 | — |
| 317 | `ch1_tsumugi_research` | 3 | 0 | 77 | — |
| 318 | `ch1_tsumugi_work_in_progress` | 3 | 0 | 77 | — |
| 319 | `ch1_tsumugi_one_ear` | 3 | 1 | 78 | 58 |
| 320 | `ch1_tsumugi_short_tail` | 3 | 0 | 78 | — |
| 321 | `ch1_tsumugi_window_line` | 3 | 1 | 79 | 59 |
| 322 | `ch1_tsumugi_pen_down` | 3 | 1 | 80 | 60 |
| 323 | `ch1_tsumugi_low_water` | 3 | 0 | 80 | — |
| 324 | `ch1_tsumugi_steam_color` | 3 | 1 | 81 | 61 |
| 325 | `ch1_tsumugi_pink_smoke` | 3 | 0 | 81 | — |

### `data/dialogue/ch2_ageha_story.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 326 | `remake_ch2_ageha_scout` | 5 | 2 | 83 | 62、63 |
| 327 | `remake_ch2_ageha_gyaru` | 3 | 0 | 83 | — |
| 328 | `remake_ch2_ageha_newcomer` | 3 | 1 | 84 | 64 |
| 329 | `ch2_ageha_bond_question` | 3 | 0 | 84 | — |
| 330 | `remake_ch2_ageha_magazine` | 3 | 0 | 84 | — |
| 331 | `remake_ch2_ageha_gummy` | 3 | 0 | 84 | — |
| 332 | `ch2_ageha_bond_finale` | 3 | 0 | 84 | — |
| 333 | `remake_ch2_ageha_badday` | 3 | 1 | 85 | 65 |
| 334 | `remake_ch2_ageha_tasting` | 5 | 5 | 90 | 66、67、68、69、70 |
| 335 | `remake_ch2_ageha_slump` | 3 | 1 | 91 | 71 |
| 336 | `remake_ch2_ageha_repeat_b` | 3 | 0 | 91 | — |
| 337 | `remake_ch2_ageha_repeat_c` | 3 | 0 | 91 | — |
| 338 | `remake_ch2_ageha_repeat_d` | 3 | 0 | 91 | — |
| 339 | `remake_ch2_ageha_repeat_g` | 3 | 0 | 91 | — |
| 340 | `remake_ch2_ageha_repeat_h` | 3 | 0 | 91 | — |
| 341 | `remake_ch2_ageha_repeat_i` | 3 | 0 | 91 | — |

### `data/dialogue/ch2_choice_echoes.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 342 | `remake_ch2_eve_choices` | 3 | 0 | 91 | — |

### `data/dialogue/ch2_city.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 343 | `ch2_city_arrival` | 3 | 1 | 92 | 72 |
| 344 | `ch2_city_ageha` | 3 | 0 | 92 | — |
| 345 | `ch2_city_ageha_farewell` | 3 | 0 | 92 | — |
| 346 | `ch2_city_kumicho` | 3 | 1 | 93 | 73 |
| 347 | `ch2_city_kumicho_farewell` | 3 | 0 | 93 | — |
| 348 | `ch2_city_kuraudo` | 3 | 0 | 93 | — |
| 349 | `ch2_city_kuraudo_farewell` | 3 | 0 | 93 | — |
| 350 | `ch2_city_c_station` | 3 | 1 | 94 | 74 |
| 351 | `ch2_city_return` | 3 | 1 | 95 | 75 |
| 352 | `ch2_city_ageha_inside` | 3 | 0 | 95 | — |
| 353 | `ch2_city_kumicho_inside` | 3 | 1 | 96 | 76 |
| 354 | `ch2_city_kuraudo_inside` | 3 | 0 | 96 | — |
| 355 | `ch2_commute_morning_regulars` | 3 | 1 | 97 | 77 |
| 356 | `ch2_commute_return_tonari` | 3 | 0 | 97 | — |
| 357 | `ch2_commute_morning_doze` | 3 | 0 | 97 | — |
| 358 | `ch2_commute_return_window` | 3 | 0 | 97 | — |
| 359 | `ch2_commute_morning_corner` | 3 | 0 | 97 | — |
| 360 | `ch2_commute_return_vocab` | 3 | 0 | 97 | — |
| 361 | `ch2_commute_morning_signs` | 5 | 1 | 98 | 78 |
| 362 | `ch2_commute_return_wake` | 3 | 0 | 98 | — |
| 363 | `ch2_commute_morning_scores` | 3 | 1 | 99 | 79 |
| 364 | `ch2_commute_return_reunion` | 5 | 1 | 100 | 80 |

### `data/dialogue/ch2_city_guests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 365 | `ch2_city_guest_ageha_first` | 3 | 0 | 100 | — |
| 366 | `ch2_city_guest_ageha_repeat` | 3 | 1 | 101 | 81 |
| 367 | `ch2_city_guest_kumicho_first` | 3 | 0 | 101 | — |
| 368 | `ch2_city_guest_kumicho_repeat` | 3 | 0 | 101 | — |
| 369 | `ch2_city_guest_kumicho_repeat_b` | 3 | 0 | 101 | — |
| 370 | `ch2_city_guest_kumicho_repeat_c` | 3 | 0 | 101 | — |
| 371 | `ch2_city_guest_kuraudo_first` | 3 | 0 | 101 | — |
| 372 | `ch2_city_guest_kuraudo_repeat` | 3 | 0 | 101 | — |
| 373 | `ch2_city_guest_kuraudo_repeat_b` | 3 | 0 | 101 | — |
| 374 | `ch2_city_guest_kuraudo_repeat_c` | 3 | 0 | 101 | — |

### `data/dialogue/ch2_deliveries.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 375 | `remake_ch2_delivery_offer` | 3 | 1 | 102 | 82 |
| 376 | `remake_ch2_delivery_ageha` | 3 | 0 | 102 | — |
| 377 | `remake_ch2_delivery_kumicho` | 3 | 0 | 102 | — |
| 378 | `remake_ch2_delivery_kuraudo` | 3 | 0 | 102 | — |
| 379 | `remake_ch2_kuraudo_trpg` | 3 | 0 | 102 | — |
| 380 | `remake_ch2_ageha_aquarium` | 3 | 0 | 102 | — |
| 381 | `remake_ch2_kumicho_sento` | 3 | 0 | 102 | — |
| 382 | `remake_ch2_aquarium_visit` | 3 | 0 | 102 | — |
| 383 | `remake_ch2_aquarium_repeat` | 3 | 0 | 102 | — |
| 384 | `remake_ch2_aquarium_repeat_b` | 3 | 0 | 102 | — |
| 385 | `remake_ch2_aquarium_repeat_c` | 3 | 0 | 102 | — |
| 386 | `remake_ch2_aquarium_repeat_d` | 3 | 0 | 102 | — |
| 387 | `remake_ch2_aquarium_repeat_e` | 3 | 0 | 102 | — |
| 388 | `remake_ch2_aquarium_repeat_f` | 3 | 0 | 102 | — |
| 389 | `remake_ch2_aquarium_repeat_g` | 3 | 1 | 103 | 83 |
| 390 | `remake_ch2_aquarium_repeat_h` | 3 | 0 | 103 | — |
| 391 | `remake_ch2_sento_visit` | 3 | 0 | 103 | — |
| 392 | `remake_ch2_sento_repeat` | 3 | 0 | 103 | — |
| 393 | `remake_ch2_sento_repeat_b` | 3 | 0 | 103 | — |
| 394 | `remake_ch2_sento_repeat_c` | 3 | 0 | 103 | — |
| 395 | `remake_ch2_sento_repeat_d` | 3 | 0 | 103 | — |
| 396 | `remake_ch2_sento_repeat_e` | 3 | 0 | 103 | — |
| 397 | `remake_ch2_sento_repeat_f` | 3 | 0 | 103 | — |
| 398 | `remake_ch2_sento_repeat_g` | 3 | 0 | 103 | — |
| 399 | `remake_ch2_sento_repeat_h` | 3 | 0 | 103 | — |
| 400 | `remake_ch2_aquarium_look` | 3 | 0 | 103 | — |
| 401 | `remake_ch2_sento_look` | 3 | 0 | 103 | — |
| 402 | `remake_ch2_ageha_purikura` | 3 | 0 | 103 | — |
| 403 | `remake_ch2_purikura_invite` | 3 | 0 | 103 | — |
| 404 | `remake_ch2_purikura_match` | 3 | 0 | 103 | — |
| 405 | `remake_ch2_purikura_choose` | 3 | 0 | 103 | — |
| 406 | `remake_ch2_purikura_solo` | 3 | 0 | 103 | — |
| 407 | `remake_ch2_purikura_solo_again` | 3 | 0 | 103 | — |
| 408 | `remake_ch2_purikura_pair` | 3 | 0 | 103 | — |
| 409 | `remake_ch2_purikura_guest` | 3 | 0 | 103 | — |
| 410 | `remake_ch2_ryuji_melty_greeting` | 3 | 0 | 103 | — |
| 411 | `remake_ch2_purikura_trio` | 3 | 0 | 103 | — |
| 412 | `remake_ch2_purikura_ryuji` | 3 | 0 | 103 | — |
| 413 | `remake_ch2_kuraudo_melty_greeting` | 3 | 0 | 103 | — |
| 414 | `remake_ch2_kuraudo_purikura_after` | 3 | 0 | 103 | — |
| 415 | `remake_ch2_chain_look` | 3 | 0 | 103 | — |
| 416 | `remake_ch2_chain_visit` | 3 | 0 | 103 | — |
| 417 | `remake_ch2_chain_repeat` | 5 | 0 | 103 | — |
| 418 | `remake_ch2_chain_repeat_b` | 3 | 1 | 104 | 84 |
| 419 | `remake_ch2_chain_repeat_c` | 3 | 1 | 105 | 85 |
| 420 | `remake_ch2_chain_repeat_d` | 3 | 0 | 105 | — |
| 421 | `remake_ch2_chain_repeat_e` | 3 | 0 | 105 | — |
| 422 | `remake_ch2_chain_repeat_f` | 3 | 1 | 106 | 86 |
| 423 | `remake_ch2_chain_repeat_g` | 3 | 0 | 106 | — |
| 424 | `remake_ch2_chain_repeat_h` | 3 | 0 | 106 | — |

### `data/dialogue/ch2_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 425 | `ch2_rest_notebook` | 3 | 1 | 107 | 87 |
| 426 | `cafe_ch2_commute` | 3 | 0 | 107 | — |
| 427 | `cafe_ch2_taste` | 3 | 0 | 107 | — |
| 428 | `kannon_ch2_wish` | 3 | 1 | 108 | 88 |
| 429 | `choizap_ch2_numbers` | 3 | 0 | 108 | — |
| 430 | `cs_ch2_haze` | 3 | 0 | 108 | — |
| 431 | `ch2_rio_taste` | 3 | 1 | 109 | 89 |
| 432 | `ch2_rio_strawberry` | 3 | 0 | 109 | — |
| 433 | `ch2_prep_basics_intro` | 3 | 0 | 109 | — |
| 434 | `ch2_prep_basics_end` | 3 | 0 | 109 | — |
| 435 | `ch2_prep_basics_failed` | 3 | 0 | 109 | — |
| 436 | `ch2_prep_midcheck_intro` | 3 | 1 | 110 | 90 |
| 437 | `ch2_prep_midcheck_good` | 3 | 0 | 110 | — |
| 438 | `ch2_prep_midcheck_rough` | 3 | 0 | 110 | — |
| 439 | `ch2_prep_midcheck_failed` | 3 | 2 | 112 | 91、92 |
| 440 | `ch2_prep_rehearsal_intro` | 3 | 0 | 112 | — |
| 441 | `ch2_prep_rehearsal_great` | 3 | 0 | 112 | — |
| 442 | `ch2_prep_rehearsal_good` | 3 | 1 | 113 | 93 |
| 443 | `ch2_prep_rehearsal_rough` | 3 | 0 | 113 | — |
| 444 | `ch2_prep_rehearsal_burnt` | 3 | 1 | 114 | 94 |
| 445 | `ch2_prep_rehearsal_drill` | 3 | 1 | 115 | 95 |
| 446 | `cafe_ch2_foam` | 3 | 0 | 115 | — |
| 447 | `cafe_ch2_clock` | 5 | 1 | 116 | 96 |
| 448 | `kannon_ch2_omikuji` | 3 | 1 | 117 | 97 |
| 449 | `kannon_ch2_incense` | 3 | 1 | 118 | 98 |
| 450 | `choizap_ch2_stairs` | 3 | 1 | 119 | 99 |
| 451 | `choizap_ch2_neck` | 3 | 0 | 119 | — |
| 452 | `cafe_ch2_rain` | 3 | 0 | 119 | — |
| 453 | `choizap_ch2_rain` | 3 | 0 | 119 | — |
| 454 | `cs_ch2_rain` | 3 | 0 | 119 | — |
| 455 | `ch2_rest_rain` | 3 | 0 | 119 | — |
| 456 | `ch2_rio_city_scent` | 3 | 1 | 120 | 100 |
| 457 | `ch2_minto_commute_frame` | 3 | 2 | 122 | 101、102 |
| 458 | `ch2_adam_dream_blueprint` | 3 | 0 | 122 | — |
| 459 | `ch2_adam_ticket_machine` | 5 | 0 | 122 | — |
| 460 | `cs_ch2_new_staff` | 3 | 1 | 123 | 103 |
| 461 | `cs_ch2_candy` | 3 | 1 | 124 | 104 |
| 462 | `cafe_ch2_uezono` | 3 | 0 | 124 | — |
| 463 | `ch2_samechan_resting_shark` | 3 | 0 | 124 | — |
| 464 | `ch2_minto_lost_pass` | 3 | 1 | 125 | 105 |
| 465 | `ch2_minto_mint_scale` | 3 | 1 | 126 | 106 |
| 466 | `ch2_rio_rush_hour` | 3 | 1 | 127 | 107 |
| 467 | `ch2_samechan_remora_seat` | 3 | 0 | 127 | — |
| 468 | `ch2_samechan_spare_teeth` | 3 | 0 | 127 | — |
| 469 | `ch2_hiyori_health_check` | 3 | 0 | 127 | — |
| 470 | `ch2_hiyori_capsule_toy` | 3 | 1 | 128 | 108 |
| 471 | `ch2_adam_yuzugaya_apples` | 3 | 2 | 130 | 109、110 |
| 472 | `ch2_adam_out_of_stock` | 3 | 1 | 131 | 111 |
| 473 | `ch2_naru_sign_light` | 3 | 0 | 131 | — |
| 474 | `ch2_minto_nickname_notes` | 5 | 0 | 131 | — |
| 475 | `ch2_rio_plain_lunch` | 5 | 1 | 132 | 112 |
| 476 | `ch2_adam_apple_errand` | 3 | 0 | 132 | — |
| 477 | `ch2_samechan_poster` | 3 | 1 | 133 | 113 |
| 478 | `ch2_hiyori_mirror_pose` | 3 | 0 | 133 | — |
| 479 | `ch2_minto_umbrella_day` | 3 | 1 | 134 | 114 |
| 480 | `ch2_rio_label_words` | 3 | 0 | 134 | — |
| 481 | `ch2_adam_peel_record` | 3 | 0 | 134 | — |
| 482 | `ch2_samechan_menu_letters` | 3 | 0 | 134 | — |
| 483 | `ch2_hiyori_commute_poem` | 3 | 0 | 134 | — |
| 484 | `ch2_tsumugi_charcoal_bread` | 3 | 0 | 134 | — |
| 485 | `ch2_tsumugi_train_cat` | 3 | 2 | 136 | 115、116 |
| 486 | `ch2_tsumugi_customer_seat` | 3 | 1 | 137 | 117 |
| 487 | `ch2_naru_montblanc` | 3 | 0 | 137 | — |
| 488 | `kannon_ch2_coin` | 3 | 0 | 137 | — |
| 489 | `kannon_ch2_temizu` | 3 | 1 | 138 | 118 |
| 490 | `choizap_ch2_aircon` | 5 | 0 | 138 | — |
| 491 | `choizap_ch2_balance` | 3 | 0 | 138 | — |
| 492 | `choizap_ch2_shoelace` | 3 | 0 | 138 | — |
| 493 | `cafe_ch2_shiori_walk` | 3 | 1 | 139 | 119 |
| 494 | `ch2_tsumugi_window_paper` | 3 | 0 | 139 | — |

### `data/dialogue/ch2_isolation.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 495 | `ch2_naru_warm` | 3 | 0 | 139 | — |
| 496 | `ch2_naru_confrontation` | 3 | 1 | 140 | 120 |
| 497 | `ch2_adam_distance` | 3 | 2 | 142 | 121、122 |
| 498 | `ch2_minto_warning` | 3 | 0 | 142 | — |
| 499 | `ch2_naru_window` | 3 | 1 | 143 | 123 |
| 500 | `ch2_tsumugi_color` | 3 | 0 | 143 | — |

### `data/dialogue/ch2_kumicho.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 501 | `ch2_kumicho_first` | 3 | 1 | 144 | 124 |
| 502 | `ch2_kumicho_second` | 3 | 0 | 144 | — |
| 503 | `ch2_kumicho_third` | 3 | 0 | 144 | — |
| 504 | `ch2_kumicho_fourth` | 3 | 0 | 144 | — |
| 505 | `ch2_kumicho_fifth` | 3 | 0 | 144 | — |
| 506 | `ch2_kumicho_sixth` | 3 | 0 | 144 | — |
| 507 | `outing_kumicho_1` | 3 | 1 | 145 | 125 |
| 508 | `ch2_kumicho_bond_finale` | 3 | 0 | 145 | — |
| 509 | `ch2_kumicho_after_ch2` | 3 | 0 | 145 | — |
| 510 | `ch5_kumicho_usual` | 3 | 0 | 145 | — |
| 511 | `ch2_kumicho_after_ch2_firstshop` | 3 | 0 | 145 | — |

### `data/dialogue/ch2_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 512 | `ch2_abyss_baito` | 3 | 0 | 145 | — |
| 513 | `ch2_slump_taste` | 3 | 1 | 146 | 126 |
| 514 | `ch2_sofa_burn` | 3 | 1 | 147 | 127 |
| 515 | `ch2_kumicho_greeting` | 3 | 1 | 148 | 128 |
| 516 | `ch2_pre_tournament_realisation` | 3 | 1 | 149 | 129 |
| 517 | `ch2_coal_together` | 3 | 1 | 150 | 130 |
| 518 | `ch2_lingering_smell` | 3 | 1 | 151 | 131 |
| 519 | `ch2_sumi_silence` | 3 | 0 | 151 | — |
| 520 | `ch2_strawberry_sample` | 3 | 1 | 152 | 132 |
| 521 | `ch2_strawberry_trial_intro` | 3 | 0 | 152 | — |
| 522 | `ch2_strawberry_trial_gentle` | 3 | 0 | 152 | — |
| 523 | `ch2_strawberry_trial_hot` | 3 | 0 | 152 | — |
| 524 | `ch2_strawberry_trial_thin` | 3 | 0 | 152 | — |
| 525 | `ch2_strawberry_trial_no_berry` | 3 | 0 | 152 | — |
| 526 | `ch2_title_customer_half` | 3 | 0 | 152 | — |
| 527 | `ch2_title_customer_back` | 3 | 0 | 152 | — |
| 528 | `ch2_kemuri_thermometer` | 3 | 1 | 153 | 133 |
| 529 | `ch2_samechan_tasting_seats` | 3 | 0 | 153 | — |

### `data/dialogue/ch2_preparation.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 530 | `remake_ch2_ageha_chat` | 3 | 0 | 153 | — |
| 531 | `remake_ch2_kumicho_chat` | 3 | 0 | 153 | — |
| 532 | `remake_ch2_kuraudo_chat` | 3 | 0 | 153 | — |
| 533 | `remake_ch2_ageha_repeat` | 3 | 0 | 153 | — |
| 534 | `remake_ch2_kumicho_repeat` | 3 | 0 | 153 | — |
| 535 | `remake_ch2_kumicho_repeat_b` | 3 | 0 | 153 | — |
| 536 | `remake_ch2_kumicho_repeat_c` | 3 | 0 | 153 | — |
| 537 | `remake_ch2_kumicho_repeat_d` | 3 | 0 | 153 | — |
| 538 | `remake_ch2_kuraudo_repeat` | 3 | 0 | 153 | — |
| 539 | `remake_ch2_kuraudo_repeat_b` | 3 | 0 | 153 | — |
| 540 | `remake_ch2_kuraudo_repeat_c` | 3 | 0 | 153 | — |
| 541 | `remake_ch2_kuraudo_repeat_d` | 3 | 0 | 153 | — |
| 542 | `remake_ch2_ageha_followup` | 3 | 0 | 153 | — |
| 543 | `remake_ch2_kumicho_followup` | 3 | 1 | 154 | 134 |
| 544 | `remake_ch2_kumicho_revisit` | 3 | 0 | 154 | — |
| 545 | `remake_ch2_kuraudo_followup` | 3 | 1 | 155 | 135 |
| 546 | `remake_ch2_kuraudo_revisit` | 3 | 1 | 156 | 136 |
| 547 | `remake_ch2_ageha_repeat_e` | 3 | 0 | 156 | — |
| 548 | `remake_ch2_ageha_repeat_f` | 3 | 1 | 157 | 137 |
| 549 | `remake_ch2_kumicho_repeat_e` | 3 | 1 | 158 | 138 |
| 550 | `remake_ch2_kumicho_repeat_f` | 3 | 0 | 158 | — |
| 551 | `remake_ch2_kumicho_repeat_g` | 3 | 0 | 158 | — |
| 552 | `remake_ch2_kumicho_repeat_h` | 3 | 0 | 158 | — |
| 553 | `remake_ch2_kumicho_repeat_i` | 3 | 1 | 159 | 139 |
| 554 | `remake_ch2_kuraudo_repeat_e` | 3 | 0 | 159 | — |
| 555 | `remake_ch2_kuraudo_repeat_f` | 3 | 0 | 159 | — |
| 556 | `remake_ch2_kuraudo_repeat_g` | 3 | 2 | 161 | 140、141 |
| 557 | `remake_ch2_kuraudo_repeat_h` | 3 | 0 | 161 | — |
| 558 | `remake_ch2_kuraudo_repeat_i` | 3 | 0 | 161 | — |

### `data/dialogue/ch2_rei.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 559 | `ch2_kuraudo_first` | 3 | 1 | 162 | 142 |
| 560 | `ch2_kuraudo_second` | 3 | 0 | 162 | — |
| 561 | `ch2_kuraudo_third` | 3 | 1 | 163 | 143 |
| 562 | `ch2_kuraudo_fourth` | 3 | 0 | 163 | — |
| 563 | `ch2_kuraudo_fifth` | 3 | 1 | 164 | 144 |
| 564 | `ch2_kuraudo_sixth` | 3 | 0 | 164 | — |
| 565 | `outing_kuraudo_1` | 3 | 0 | 164 | — |
| 566 | `ch2_kuraudo_bond_finale` | 3 | 1 | 165 | 145 |
| 567 | `ch2_kuraudo_group_concert_prep` | 3 | 2 | 167 | 146、147 |
| 568 | `ch3_prep_kuraudo_live` | 3 | 1 | 168 | 148 |

### `data/dialogue/ch2_story_extra.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 569 | `ch2_ent_clinic` | 5 | 1 | 169 | 149 |
| 570 | `ch2_naru_lunch` | 3 | 1 | 170 | 150 |
| 571 | `ch2_ageha_lesson` | 3 | 0 | 170 | — |
| 572 | `ch2_full_house_help` | 3 | 0 | 170 | — |
| 573 | `ch2_morning_notes` | 3 | 1 | 171 | 151 |
| 574 | `ch2_phone_score_sheet` | 3 | 1 | 172 | 152 |

### `data/dialogue/ch2_tonari_talks.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 575 | `ch2_shift_talk_fare` | 3 | 1 | 173 | 153 |
| 576 | `ch2_shift_talk_three_shops` | 3 | 2 | 175 | 154、155 |
| 577 | `ch2_shift_talk_receipts` | 3 | 0 | 175 | — |
| 578 | `ch2_shift_talk_tsumugi_board` | 3 | 0 | 175 | — |
| 579 | `ch2_shift_talk_student` | 3 | 0 | 175 | — |
| 580 | `ch2_shift_talk_supper` | 3 | 0 | 175 | — |
| 581 | `ch2_shift_talk_one_hose` | 3 | 0 | 175 | — |
| 582 | `ch2_shift_talk_lost_box` | 5 | 1 | 176 | 156 |
| 583 | `ch2_shift_talk_first_timer` | 3 | 2 | 178 | 157、158 |
| 584 | `ch2_shift_talk_cd_player` | 3 | 1 | 179 | 159 |
| 585 | `ch2_shift_talk_same_seat` | 3 | 0 | 179 | — |
| 586 | `ch2_shift_talk_burnt_finger` | 3 | 1 | 180 | 160 |
| 587 | `ch2_shift_talk_salaryman` | 3 | 0 | 180 | — |
| 588 | `ch2_shift_talk_tsumugi_ash` | 3 | 0 | 180 | — |
| 589 | `ch2_shift_talk_tsumugi_backs` | 3 | 0 | 180 | — |
| 590 | `ch2_shift_talk_tsumugi_hands` | 3 | 1 | 181 | 161 |
| 591 | `ch2_shift_talk_water_line` | 3 | 2 | 183 | 162、163 |
| 592 | `ch2_shift_talk_my_mouthpiece` | 3 | 0 | 183 | — |
| 593 | `ch2_shift_talk_short_one` | 3 | 0 | 183 | — |
| 594 | `ch2_shift_talk_early_coal` | 3 | 1 | 184 | 164 |
| 595 | `ch2_shift_talk_last_visit` | 3 | 0 | 184 | — |

### `data/dialogue/ch2_tournament.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 596 | `ch2_tournament_lobby` | 3 | 1 | 185 | 165 |
| 597 | `ch2_tournament_entrance` | 3 | 1 | 186 | 166 |
| 598 | `ch2_tournament_stations` | 3 | 1 | 187 | 167 |
| 599 | `ch2_tournament_rules` | 3 | 0 | 187 | — |
| 600 | `ch2_tournament_verdict` | 3 | 1 | 188 | 168 |
| 601 | `ch2_tournament_farewell` | 3 | 1 | 189 | 169 |
| 602 | `ch2_tournament_tasteless` | 3 | 1 | 190 | 170 |
| 603 | `ch2_tournament_ageha_heart` | 3 | 0 | 190 | — |

### `data/dialogue/ch3_activities.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 604 | `ch3_choizap_day` | 3 | 0 | 190 | — |
| 605 | `ch3_choizap_night` | 3 | 1 | 191 | 171 |
| 606 | `ch3_choizap_app` | 3 | 0 | 191 | — |
| 607 | `ch3_choizap_lunch` | 3 | 1 | 192 | 172 |
| 608 | `ch3_choizap_locker` | 3 | 0 | 192 | — |
| 609 | `ch3_choizap_mirror` | 3 | 0 | 192 | — |
| 610 | `ch3_choizap_cleaning` | 3 | 0 | 192 | — |
| 611 | `ch3_choizap_train` | 3 | 0 | 192 | — |
| 612 | `ch3_choizap_squat` | 3 | 0 | 192 | — |
| 613 | `ch3_choizap_regular` | 3 | 0 | 192 | — |
| 614 | `ch3_choizap_bottle` | 3 | 1 | 193 | 173 |
| 615 | `ch3_choizap_treadmill` | 3 | 1 | 194 | 174 |
| 616 | `ch3_choizap_plank` | 3 | 0 | 194 | — |
| 617 | `ch3_choizap_scale` | 3 | 1 | 195 | 175 |

### `data/dialogue/ch3_ch4_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 618 | `ch3_prep_adam` | 3 | 0 | 195 | — |
| 619 | `ch3_prep_minto` | 3 | 0 | 195 | — |
| 620 | `ch3_prep_rio` | 3 | 0 | 195 | — |
| 621 | `ch3_prep_samechan` | 3 | 0 | 195 | — |
| 622 | `ch4_prep_adam` | 3 | 0 | 195 | — |
| 623 | `ch4_prep_minto` | 3 | 0 | 195 | — |
| 624 | `ch4_prep_rio` | 3 | 0 | 195 | — |
| 625 | `ch4_prep_samechan` | 3 | 0 | 195 | — |
| 626 | `ch3_prep_tsumugi` | 3 | 0 | 195 | — |
| 627 | `ch3_prep_hiyori` | 3 | 0 | 195 | — |
| 628 | `ch3_prep_ageha` | 3 | 0 | 195 | — |
| 629 | `ch3_prep_kumicho` | 3 | 0 | 195 | — |
| 630 | `ch3_prep_kuraudo` | 3 | 0 | 195 | — |

### `data/dialogue/ch3_club.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 631 | `ch3_club_first` | 3 | 0 | 195 | — |
| 632 | `ch5_club_first` | 3 | 0 | 195 | — |
| 633 | `ch3_club_first_after` | 3 | 2 | 197 | 176、177 |
| 634 | `ch3_club_a_talk` | 3 | 0 | 197 | — |
| 635 | `ch3_club_floor_edge` | 3 | 0 | 197 | — |
| 636 | `ch3_club_shoes` | 3 | 0 | 197 | — |
| 637 | `ch3_club_low_corner` | 3 | 0 | 197 | — |
| 638 | `venue_yoru_greet` | 3 | 0 | 197 | — |
| 639 | `venue_yoru_return` | 3 | 0 | 197 | — |
| 640 | `venue_yoru_set_S` | 3 | 0 | 197 | — |
| 641 | `venue_yoru_set_A` | 3 | 0 | 197 | — |
| 642 | `venue_yoru_set_B` | 3 | 0 | 197 | — |
| 643 | `venue_yoru_set_C` | 3 | 0 | 197 | — |
| 644 | `ch3_club_request` | 3 | 0 | 197 | — |
| 645 | `ch3_club_last_set` | 3 | 0 | 197 | — |

### `data/dialogue/ch3_deliveries.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 646 | `ch3_delivery_offer` | 3 | 0 | 197 | — |
| 647 | `ch3_delivery_ayatori` | 3 | 1 | 198 | 178 |
| 648 | `ch3_delivery_steve` | 3 | 0 | 198 | — |
| 649 | `ch3_delivery_volk` | 5 | 1 | 199 | 179 |
| 650 | `ch3_delivery_return` | 3 | 1 | 200 | 180 |

### `data/dialogue/ch3_departure.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 651 | `ch3_prep_opening` | 5 | 1 | 201 | 181 |
| 652 | `ch3_prep_clinic` | 3 | 0 | 201 | — |
| 653 | `ch3_prep_farewell` | 3 | 0 | 201 | — |
| 654 | `ch3_train_departure` | 3 | 1 | 202 | 182 |

### `data/dialogue/ch3_double_apple.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 655 | `ch3_mukai_arrival` | 3 | 0 | 202 | — |
| 656 | `ch3_double_apple_incident` | 3 | 1 | 203 | 183 |
| 657 | `ch3_minto_small_lies` | 3 | 0 | 203 | — |
| 658 | `ch3_daily_cup_1` | 3 | 1 | 204 | 184 |
| 659 | `ch3_work_without_taste` | 3 | 1 | 205 | 185 |
| 660 | `ch3_taste_return` | 3 | 0 | 205 | — |
| 661 | `ch3_rest_before_recovery` | 3 | 1 | 206 | 186 |

### `data/dialogue/ch3_growth_party.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 662 | `ch3_growth_pizza_party` | 3 | 1 | 207 | 187 |

### `data/dialogue/ch3_home_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 663 | `ch3_home_call_sumi_fan` | 3 | 0 | 207 | — |
| 664 | `ch3_home_call_adam_exit` | 3 | 0 | 207 | — |
| 665 | `ch3_home_call_samechan_movie` | 3 | 0 | 207 | — |
| 666 | `ch3_home_call_rio_face` | 3 | 1 | 208 | 188 |
| 667 | `ch3_home_call_sumi_pocket` | 3 | 0 | 208 | — |
| 668 | `ch3_home_call_kumicho_bow` | 3 | 0 | 208 | — |
| 669 | `ch3_home_call_kuraudo_last_song` | 3 | 0 | 208 | — |
| 670 | `ch3_home_call_minto_frame` | 3 | 1 | 209 | 189 |
| 671 | `ch3_home_call_sumi_pudding` | 3 | 1 | 210 | 190 |
| 672 | `ch3_home_call_samechan_aquarium` | 3 | 0 | 210 | — |
| 673 | `ch3_home_call_tsumugi_reserved_seat` | 3 | 2 | 212 | 191、192 |
| 674 | `ch3_home_call_ageha_curtain` | 3 | 0 | 212 | — |
| 675 | `ch3_home_call_hiyori_umbrella` | 3 | 1 | 213 | 193 |
| 676 | `ch3_home_call_adam_menu_back` | 3 | 0 | 213 | — |
| 677 | `ch3_home_call_rio_attachment` | 3 | 0 | 213 | — |
| 678 | `ch3_home_call_kumicho_glasses` | 3 | 2 | 215 | 194、195 |
| 679 | `ch3_home_call_kuraudo_wrong_case` | 3 | 1 | 216 | 196 |
| 680 | `ch3_home_call_tsumugi_blue` | 3 | 0 | 216 | — |
| 681 | `ch3_home_call_adam_park` | 3 | 0 | 216 | — |

### `data/dialogue/ch3_kumogama.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 682 | `ch3_kumogama_first` | 3 | 0 | 216 | — |
| 683 | `ch3_kumogama_guide` | 3 | 0 | 216 | — |
| 684 | `ch3_kumogama_return` | 3 | 0 | 216 | — |
| 685 | `ch3_kumogama_firing` | 3 | 0 | 216 | — |
| 686 | `ch3_kumogama_drying` | 3 | 0 | 216 | — |
| 687 | `ch3_kumogama_pickup` | 3 | 0 | 216 | — |
| 688 | `ch3_kumogama_photo` | 3 | 0 | 216 | — |

### `data/dialogue/ch3_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 689 | `ch3_opening` | 5 | 1 | 217 | 197 |
| 690 | `ch3_registration` | 5 | 1 | 218 | 198 |
| 691 | `ch3_individuality_doubt` | 3 | 1 | 219 | 199 |
| 692 | `ch3_tokyo_shop_gap` | 3 | 2 | 221 | 200、201 |
| 693 | `ch3_abyss_recovery` | 3 | 2 | 223 | 202、203 |
| 694 | `ch3_naru_contact_before_tournament` | 5 | 0 | 223 | — |
| 695 | `ch3_naru_work` | 3 | 0 | 223 | — |
| 696 | `ch3_tournament_eve` | 3 | 2 | 225 | 204、205 |
| 697 | `ch3_tournament_day` | 3 | 2 | 227 | 206、207 |
| 698 | `ch3_national_craft` | 3 | 1 | 228 | 208 |
| 699 | `ch3_national_adjustment` | 3 | 2 | 230 | 209、210 |
| 700 | `ch3_national_result` | 3 | 2 | 232 | 211、212 |
| 701 | `ch3_abyss_hotel` | 3 | 1 | 233 | 213 |
| 702 | `ch3_mashiro_recovery` | 3 | 0 | 233 | — |
| 703 | `ch3_naru_reconcile` | 3 | 0 | 233 | — |
| 704 | `ch3_enmaku_cleanup` | 5 | 2 | 235 | 214、215 |
| 705 | `ch3_home_customer` | 3 | 1 | 236 | 216 |
| 706 | `ch3_tsumugi_result` | 3 | 1 | 237 | 217 |
| 707 | `ch3_ageha_reunion` | 3 | 1 | 238 | 218 |
| 708 | `ch3_national_defeat` | 3 | 0 | 238 | — |
| 709 | `ch3_strategy` | 3 | 1 | 239 | 219 |

### `data/dialogue/ch3_mashiro.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 710 | `ch3_mashiro_play_1` | 3 | 0 | 239 | — |
| 711 | `ch3_mashiro_play_2` | 3 | 1 | 240 | 220 |
| 712 | `ch3_mashiro_play_3` | 3 | 0 | 240 | — |
| 713 | `ch3_mashiro_practice` | 3 | 1 | 241 | 221 |
| 714 | `ch3_mashiro_black_tea` | 3 | 0 | 241 | — |
| 715 | `ch3_mashiro_bond_question` | 3 | 0 | 241 | — |
| 716 | `ch3_mashiro_bond_finale` | 3 | 0 | 241 | — |
| 717 | `ch3_mashiro_timer_side` | 3 | 0 | 241 | — |
| 718 | `ch3_mashiro_cup_warm` | 3 | 1 | 242 | 222 |
| 719 | `ch3_mashiro_glass_cloth` | 3 | 2 | 244 | 223、224 |
| 720 | `ch3_mashiro_leaf_rest` | 3 | 0 | 244 | — |
| 721 | `ch3_mashiro_bench_tea` | 3 | 0 | 244 | — |
| 722 | `ch3_mashiro_toolbox` | 3 | 0 | 244 | — |
| 723 | `ch3_mashiro_doze` | 3 | 0 | 244 | — |
| 724 | `ch3_mashiro_heavy_room` | 3 | 0 | 244 | — |
| 725 | `ch3_mashiro_star_tea` | 5 | 0 | 244 | — |
| 726 | `ch3_mashiro_star_tea_arrow` | 5 | 1 | 245 | 225 |
| 727 | `ch3_mashiro_mukai_syrup_shelf` | 3 | 1 | 246 | 226 |
| 728 | `ch3_mashiro_mukai_shelf_tags` | 3 | 0 | 246 | — |
| 729 | `mashiro_time_counter` | 3 | 0 | 246 | — |
| 730 | `mashiro_time_train` | 3 | 0 | 246 | — |
| 731 | `mashiro_time_errand` | 3 | 0 | 246 | — |
| 732 | `mashiro_time_braid` | 3 | 0 | 246 | — |
| 733 | `mashiro_time_cat` | 3 | 0 | 246 | — |
| 734 | `mashiro_time_towel` | 3 | 0 | 246 | — |
| 735 | `mashiro_time_jacket` | 3 | 1 | 247 | 227 |
| 736 | `mashiro_time_mug` | 3 | 0 | 247 | — |
| 737 | `mashiro_time_aries_cup` | 3 | 1 | 248 | 228 |
| 738 | `mashiro_time_sagittarius_cup` | 5 | 1 | 249 | 229 |
| 739 | `ch3_mashiro_curry` | 3 | 2 | 251 | 230、231 |

### `data/dialogue/ch3_mukai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 740 | `ch3_mukai_intro` | 5 | 1 | 252 | 232 |
| 741 | `ch3_cigarman_rumor` | 3 | 0 | 252 | — |
| 742 | `ch3_cigarman_shadow` | 3 | 1 | 253 | 233 |
| 743 | `ch3_mukai_latte_cat` | 3 | 0 | 253 | — |
| 744 | `ch3_mukai_no_hat` | 3 | 0 | 253 | — |
| 745 | `ch3_cigarman_trace` | 3 | 0 | 253 | — |
| 746 | `ch3_mukai_after_tournament` | 5 | 2 | 255 | 234、235 |
| 747 | `ch3_mukai_yoru_playlist` | 3 | 0 | 255 | — |
| 748 | `ch3_mukai_scale_coffee` | 3 | 1 | 256 | 236 |
| 749 | `ch3_mukai_tetsuko` | 3 | 0 | 256 | — |
| 750 | `ch3_mukai_sign_bulb` | 3 | 0 | 256 | — |
| 751 | `ch3_mukai_breaker` | 3 | 1 | 257 | 237 |
| 752 | `ch3_mukai_wrong_beans` | 3 | 0 | 257 | — |
| 753 | `ch3_mukai_ayatori_beans` | 3 | 1 | 258 | 238 |
| 754 | `ch3_mukai_birthday` | 3 | 2 | 260 | 239、240 |
| 755 | `ch3_mukai_chalkboard` | 3 | 0 | 260 | — |

### `data/dialogue/ch3_outings.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 756 | `ch3_outing_mukai_help_lost` | 3 | 1 | 261 | 241 |
| 757 | `ch3_outing_mukai_help` | 3 | 1 | 262 | 242 |
| 758 | `ch3_outing_mukai_help_lost_b` | 3 | 2 | 264 | 243、244 |
| 759 | `ch3_outing_mukai_help_lost_c` | 3 | 1 | 265 | 245 |
| 760 | `ch3_outing_mukai_help_b` | 3 | 1 | 266 | 246 |
| 761 | `ch3_outing_mukai_help_c` | 3 | 1 | 267 | 247 |
| 762 | `ch3_outing_mukai_help_lost_d` | 3 | 2 | 269 | 248、249 |
| 763 | `ch3_outing_mukai_help_lost_e` | 3 | 1 | 270 | 250 |
| 764 | `ch3_outing_mukai_help_lost_f` | 3 | 1 | 271 | 251 |
| 765 | `ch3_outing_mukai_help_d` | 3 | 1 | 272 | 252 |
| 766 | `ch3_outing_mukai_help_e` | 3 | 1 | 273 | 253 |
| 767 | `ch3_outing_mukai_help_f` | 3 | 2 | 275 | 254、255 |
| 768 | `ch3_outing_enmaku_notes` | 3 | 1 | 276 | 256 |
| 769 | `ch3_outing_enmaku_answer` | 3 | 1 | 277 | 257 |
| 770 | `ch3_outing_steve_timer` | 3 | 1 | 278 | 258 |
| 771 | `ch3_outing_mukai_steve` | 3 | 0 | 278 | — |
| 772 | `ch3_outing_park_walk_day` | 3 | 0 | 278 | — |
| 773 | `ch3_outing_park_walk_night` | 3 | 0 | 278 | — |
| 774 | `ch3_outing_tetsuko` | 3 | 1 | 279 | 259 |
| 775 | `ch3_outing_tetsuko_name` | 3 | 0 | 279 | — |
| 776 | `ch3_outing_tetsuko_brush` | 3 | 0 | 279 | — |
| 777 | `ch3_outing_tetsuko_wait` | 3 | 1 | 280 | 260 |
| 778 | `ch3_outing_tetsuko_trust` | 3 | 0 | 280 | — |
| 779 | `ch3_outing_tetsuko_lap` | 3 | 0 | 280 | — |
| 780 | `ch3_outing_tetsuko_belly` | 3 | 0 | 280 | — |
| 781 | `ch3_outing_tetsuko_door` | 3 | 0 | 280 | — |
| 782 | `ch3_outing_tetsuko_box` | 3 | 0 | 280 | — |
| 783 | `ch3_outing_tetsuko_sit` | 3 | 0 | 280 | — |
| 784 | `ch3_outing_tetsuko_tongue` | 3 | 0 | 280 | — |
| 785 | `ch3_outing_mukai_steve_b` | 3 | 0 | 280 | — |
| 786 | `ch3_outing_mukai_steve_c` | 3 | 0 | 280 | — |
| 787 | `ch3_outing_enmaku_visit` | 3 | 0 | 280 | — |
| 788 | `ch3_outing_enmaku_visit_b` | 3 | 0 | 280 | — |
| 789 | `ch3_outing_enmaku_visit_c` | 3 | 1 | 281 | 261 |
| 790 | `ch3_outing_steve_visit` | 3 | 0 | 281 | — |
| 791 | `ch3_outing_steve_visit_b` | 3 | 1 | 282 | 262 |
| 792 | `ch3_outing_park_walk_day_b` | 3 | 1 | 283 | 263 |
| 793 | `ch3_outing_park_walk_day_c` | 3 | 0 | 283 | — |
| 794 | `ch3_outing_park_walk_day_d` | 3 | 0 | 283 | — |
| 795 | `ch3_outing_park_walk_day_e` | 3 | 0 | 283 | — |
| 796 | `ch3_outing_park_walk_day_f` | 3 | 0 | 283 | — |
| 797 | `ch3_outing_park_walk_day_g` | 3 | 1 | 284 | 264 |
| 798 | `ch3_outing_park_walk_day_h` | 3 | 0 | 284 | — |
| 799 | `ch3_outing_park_walk_night_b` | 3 | 0 | 284 | — |
| 800 | `ch3_outing_park_walk_night_c` | 3 | 0 | 284 | — |
| 801 | `ch3_outing_park_walk_night_d` | 3 | 0 | 284 | — |
| 802 | `ch3_outing_park_walk_night_e` | 3 | 0 | 284 | — |
| 803 | `ch3_outing_park_walk_night_f` | 3 | 1 | 285 | 265 |
| 804 | `ch3_outing_park_walk_night_g` | 3 | 0 | 285 | — |
| 805 | `ch3_outing_park_walk_night_h` | 3 | 1 | 286 | 266 |
| 806 | `ch3_outing_enmaku_visit_d` | 3 | 1 | 287 | 267 |
| 807 | `ch3_outing_enmaku_visit_e` | 3 | 2 | 289 | 268、269 |
| 808 | `ch3_outing_enmaku_visit_f` | 3 | 0 | 289 | — |
| 809 | `ch3_outing_enmaku_visit_g` | 3 | 0 | 289 | — |
| 810 | `ch3_outing_enmaku_visit_h` | 3 | 0 | 289 | — |
| 811 | `ch3_outing_steve_visit_c` | 3 | 0 | 289 | — |
| 812 | `ch3_outing_steve_visit_d` | 3 | 0 | 289 | — |
| 813 | `ch3_outing_steve_visit_e` | 3 | 0 | 289 | — |
| 814 | `ch3_outing_steve_visit_f` | 3 | 0 | 289 | — |
| 815 | `ch3_outing_volk_visit` | 3 | 0 | 289 | — |
| 816 | `ch3_outing_volk_visit_b` | 3 | 2 | 291 | 270、271 |
| 817 | `ch3_outing_volk_visit_c` | 5 | 1 | 292 | 272 |
| 818 | `ch3_outing_volk_visit_d` | 3 | 0 | 292 | — |
| 819 | `ch3_outing_volk_visit_e` | 3 | 1 | 293 | 273 |
| 820 | `ch3_outing_volk_visit_f` | 3 | 0 | 293 | — |
| 821 | `ch3_outing_mukai_help_rain` | 3 | 1 | 294 | 274 |
| 822 | `ch3_outing_mukai_help_rain_b` | 3 | 0 | 294 | — |
| 823 | `ch3_outing_park_walk_day_rain` | 3 | 1 | 295 | 275 |
| 824 | `ch3_outing_park_walk_night_rain` | 3 | 1 | 296 | 276 |

### `data/dialogue/ch3_prologue.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 825 | `ch3_childhood_opening` | 3 | 0 | 296 | — |
| 826 | `ch3_ayatori_research` | 3 | 1 | 297 | 277 |
| 827 | `ch3_train_arrival` | 3 | 1 | 298 | 278 |

### `data/dialogue/ch3_rivals.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 828 | `ch3_ayatori_first` | 3 | 2 | 300 | 279、280 |
| 829 | `ch3_ayatori_bakery` | 3 | 0 | 300 | — |
| 830 | `ch3_ayatori_mukai_visit` | 3 | 2 | 302 | 281、282 |
| 831 | `ch3_ayatori_advice` | 5 | 2 | 304 | 283、284 |
| 832 | `ch3_steve_low_heat` | 3 | 2 | 306 | 285、286 |
| 833 | `ch3_emil_workshop` | 3 | 0 | 306 | — |
| 834 | `ch3_ayatori_lime` | 5 | 1 | 307 | 287 |
| 835 | `ch3_ayatori_bond_finale` | 3 | 2 | 309 | 288、289 |
| 836 | `ch3_steve_lime` | 3 | 1 | 310 | 290 |
| 837 | `ch3_steve_bond_finale` | 3 | 0 | 310 | — |
| 838 | `ch3_ayatori_mukai_served` | 3 | 1 | 311 | 291 |
| 839 | `ch3_ayatori_missed` | 3 | 0 | 311 | — |
| 840 | `ch3_ayatori_cleanup` | 5 | 1 | 312 | 292 |
| 841 | `ch3_ayatori_liar` | 3 | 1 | 313 | 293 |
| 842 | `ch3_ayatori_first_reply` | 5 | 1 | 314 | 294 |
| 843 | `ch3_steve_two_timers` | 3 | 1 | 315 | 295 |
| 844 | `ch3_steve_empty_seat` | 3 | 1 | 316 | 296 |
| 845 | `ch3_steve_smokehouse` | 3 | 0 | 316 | — |
| 846 | `ch3_steve_tongs` | 3 | 1 | 317 | 297 |
| 847 | `ch3_steve_watch` | 3 | 2 | 319 | 298、299 |
| 848 | `ch3_ayatori_steve_notes` | 3 | 2 | 321 | 300、301 |
| 849 | `outing_ayatori_1` | 3 | 0 | 321 | — |
| 850 | `outing_steve_1` | 3 | 0 | 321 | — |
| 851 | `ch3_ayatori_parcel` | 3 | 1 | 322 | 302 |
| 852 | `ch3_ayatori_owner_visit` | 3 | 0 | 322 | — |
| 853 | `ch3_ayatori_hoarse` | 3 | 0 | 322 | — |

### `data/dialogue/ch3_saku_mashiro.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 854 | `ch3_ayatori_mashiro_tea_tin` | 5 | 0 | 322 | — |
| 855 | `ch3_ayatori_mashiro_soon_back` | 5 | 0 | 322 | — |

### `data/dialogue/ch3_tokyo_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 856 | `ch3_tokyo_room_rest` | 3 | 0 | 322 | — |
| 857 | `ch3_tokyo_room_rest_b` | 3 | 0 | 322 | — |
| 858 | `ch3_tokyo_room_rest_c` | 3 | 0 | 322 | — |
| 859 | `ch3_tokyo_room_rest_d` | 3 | 0 | 322 | — |
| 860 | `ch3_tokyo_room_rest_e` | 3 | 0 | 322 | — |
| 861 | `ch3_tokyo_room_rest_f` | 3 | 0 | 322 | — |
| 862 | `ch3_tokyo_room_rest_g` | 3 | 0 | 322 | — |
| 863 | `ch3_tokyo_room_rest_h` | 3 | 1 | 323 | 303 |
| 864 | `ch3_tokyo_room_rest_i` | 3 | 0 | 323 | — |
| 865 | `ch3_tokyo_room_rest_j` | 3 | 0 | 323 | — |
| 866 | `ch3_tokyo_room_rest_k` | 3 | 0 | 323 | — |
| 867 | `ch3_tokyo_room_rest_rain` | 3 | 0 | 323 | — |

### `data/dialogue/ch3_trials.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 868 | `ch3_trial_ayatori_intro` | 3 | 0 | 323 | — |
| 869 | `ch3_trial_ayatori_end` | 3 | 1 | 324 | 304 |
| 870 | `ch3_trial_steve_intro` | 3 | 0 | 324 | — |
| 871 | `ch3_trial_steve_end` | 3 | 1 | 325 | 305 |

### `data/dialogue/ch3_tsumugi.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 872 | `ch3_tsumugi_slump` | 3 | 0 | 325 | — |

### `data/dialogue/ch3_visits.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 873 | `ch3_visit_tsumugi_meetup` | 3 | 1 | 326 | 306 |
| 874 | `ch3_visit_tsumugi_date` | 3 | 1 | 327 | 307 |
| 875 | `ch3_visit_minto_meetup` | 3 | 0 | 327 | — |
| 876 | `ch3_visit_minto_date` | 3 | 0 | 327 | — |
| 877 | `ch3_visit_rio_meetup` | 5 | 1 | 328 | 308 |
| 878 | `ch3_visit_rio_date` | 3 | 0 | 328 | — |
| 879 | `ch3_visit_samechan_meetup` | 3 | 1 | 329 | 309 |
| 880 | `ch3_visit_samechan_date` | 3 | 0 | 329 | — |
| 881 | `ch3_visit_hiyori_meetup` | 3 | 0 | 329 | — |
| 882 | `ch3_visit_hiyori_date` | 5 | 0 | 329 | — |

### `data/dialogue/ch3_volk.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 883 | `ch3_volk_first` | 5 | 3 | 332 | 310、311、312 |
| 884 | `ch3_volk_second` | 5 | 1 | 333 | 313 |
| 885 | `ch3_volk_third` | 5 | 2 | 335 | 314、315 |
| 886 | `ch3_volk_fourth` | 3 | 1 | 336 | 316 |
| 887 | `ch3_volk_nightside` | 5 | 2 | 338 | 317、318 |
| 888 | `ch3_volk_after_ch3` | 3 | 0 | 338 | — |
| 889 | `ch3_volk_after_ch3_firstshop` | 3 | 0 | 338 | — |
| 890 | `ch3_volk_lime` | 3 | 0 | 338 | — |
| 891 | `ch3_volk_bond_finale` | 3 | 0 | 338 | — |
| 892 | `ch3_volk_fifth` | 3 | 1 | 339 | 319 |
| 893 | `ch3_volk_revisit` | 3 | 1 | 340 | 320 |
| 894 | `ch3_rival_volk_steve_greeting` | 5 | 1 | 341 | 321 |
| 895 | `ch3_rival_volk_steve_seat` | 3 | 0 | 341 | — |
| 896 | `outing_volk_1` | 3 | 0 | 341 | — |

### `data/dialogue/remake_ch1.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 897 | `remake_tutorial_offer` | 3 | 0 | 341 | — |
| 898 | `remake_repeat_sumi_0` | 3 | 0 | 341 | — |
| 899 | `remake_repeat_sumi_1` | 3 | 0 | 341 | — |
| 900 | `remake_repeat_sumi_2` | 3 | 0 | 341 | — |
| 901 | `remake_repeat_sumi_3` | 3 | 0 | 341 | — |
| 902 | `remake_repeat_tsumugi_0` | 3 | 0 | 341 | — |
| 903 | `remake_repeat_tsumugi_1` | 3 | 0 | 341 | — |
| 904 | `remake_repeat_tsumugi_2` | 3 | 0 | 341 | — |
| 905 | `remake_repeat_tsumugi_3` | 3 | 0 | 341 | — |
| 906 | `remake_repeat_naru_0` | 3 | 0 | 341 | — |
| 907 | `remake_repeat_naru_1` | 3 | 0 | 341 | — |
| 908 | `remake_repeat_naru_2` | 3 | 0 | 341 | — |
| 909 | `remake_repeat_naru_3` | 3 | 0 | 341 | — |
| 910 | `remake_repeat_adam_0` | 3 | 0 | 341 | — |
| 911 | `remake_repeat_adam_1` | 3 | 0 | 341 | — |
| 912 | `remake_repeat_adam_2` | 3 | 0 | 341 | — |
| 913 | `remake_repeat_adam_3` | 3 | 0 | 341 | — |
| 914 | `remake_repeat_adam_4` | 3 | 0 | 341 | — |
| 915 | `remake_repeat_minto_0` | 3 | 0 | 341 | — |
| 916 | `remake_repeat_minto_1` | 5 | 0 | 341 | — |
| 917 | `remake_repeat_minto_2` | 3 | 1 | 342 | 322 |
| 918 | `remake_repeat_minto_3` | 3 | 0 | 342 | — |
| 919 | `remake_tutorial_intro` | 3 | 0 | 342 | — |
| 920 | `remake_tutorial_intro_review` | 3 | 0 | 342 | — |
| 921 | `remake_tutorial_result` | 3 | 0 | 342 | — |
| 922 | `remake_tutorial_burnt` | 3 | 0 | 342 | — |
| 923 | `remake_midcheck` | 3 | 1 | 343 | 323 |
| 924 | `remake_rehearsal_intro` | 3 | 0 | 343 | — |
| 925 | `remake_rehearsal_great` | 3 | 0 | 343 | — |
| 926 | `remake_rehearsal_good` | 3 | 0 | 343 | — |
| 927 | `remake_rehearsal_rough` | 3 | 0 | 343 | — |
| 928 | `remake_rehearsal_burnt` | 3 | 0 | 343 | — |
| 929 | `remake_judging_intro` | 3 | 0 | 343 | — |
| 930 | `remake_defeat_follow` | 3 | 0 | 343 | — |
| 931 | `remake_sick_half` | 3 | 0 | 343 | — |
| 932 | `remake_sick_full` | 3 | 0 | 343 | — |
| 933 | `remake_rest` | 3 | 0 | 343 | — |
| 934 | `remake_rest_b` | 3 | 0 | 343 | — |
| 935 | `remake_rest_c` | 3 | 0 | 343 | — |
| 936 | `remake_rest_d` | 3 | 0 | 343 | — |
| 937 | `remake_rest_e` | 3 | 0 | 343 | — |
| 938 | `remake_rest_rain` | 3 | 0 | 343 | — |
| 939 | `remake_rest_day` | 3 | 0 | 343 | — |
| 940 | `remake_homecoming_0` | 3 | 0 | 343 | — |
| 941 | `remake_homecoming_1` | 3 | 0 | 343 | — |
| 942 | `remake_homecoming_2` | 3 | 0 | 343 | — |
| 943 | `remake_baito_start` | 3 | 0 | 343 | — |
| 944 | `tonari_floor_first` | 3 | 0 | 343 | — |
| 945 | `tonari_floor_start` | 3 | 0 | 343 | — |
| 946 | `remake_baito_end` | 3 | 0 | 343 | — |
| 947 | `remake_day1_errand_shop` | 3 | 0 | 343 | — |
| 948 | `remake_day1_errand_scout` | 3 | 1 | 344 | 324 |
| 949 | `remake_delivery_eden` | 3 | 0 | 344 | — |
| 950 | `remake_delivery_minto` | 3 | 0 | 344 | — |
| 951 | `remake_sumi_call_thanks` | 3 | 0 | 344 | — |
| 952 | `remake_sumi_after_shift` | 3 | 0 | 344 | — |
| 953 | `remake_sumi_axe_hint` | 3 | 0 | 344 | — |
| 954 | `remake_rain_opener` | 3 | 0 | 344 | — |
| 955 | `remake_repeat_tsumugi_rain` | 3 | 0 | 344 | — |
| 956 | `remake_round1_intro` | 3 | 0 | 344 | — |
| 957 | `remake_shuraba_minto_tsumugi` | 3 | 0 | 344 | — |
| 958 | `remake_shuraba_rio_tsumugi` | 3 | 0 | 344 | — |
| 959 | `remake_shuraba_minto_rio` | 3 | 0 | 344 | — |
| 960 | `remake_shuraba_all` | 3 | 0 | 344 | — |
| 961 | `remake_shuraba_hiyori_minto` | 3 | 1 | 345 | 325 |
| 962 | `remake_shuraba_hiyori_rio` | 3 | 0 | 345 | — |
| 963 | `remake_shuraba_hiyori_tsumugi` | 3 | 0 | 345 | — |
| 964 | `remake_shuraba_all_hiyori` | 3 | 0 | 345 | — |
| 965 | `remake_sick_tournament` | 3 | 0 | 345 | — |
| 966 | `remake_preparation_first` | 3 | 0 | 345 | — |
| 967 | `remake_preparation_first_end` | 3 | 0 | 345 | — |
| 968 | `remake_midcheck_intro` | 3 | 0 | 345 | — |
| 969 | `remake_round4_end` | 3 | 1 | 346 | 326 |
| 970 | `remake_delivery_minto_handoff` | 3 | 0 | 346 | — |
| 971 | `remake_preparation_review` | 3 | 1 | 347 | 327 |
| 972 | `remake_preparation_retry` | 3 | 0 | 347 | — |
| 973 | `remake_midcheck_review` | 3 | 0 | 347 | — |
| 974 | `remake_naru_duel_sendoff` | 3 | 0 | 347 | — |
| 975 | `remake_naru_duel_open` | 3 | 0 | 347 | — |
| 976 | `remake_naru_duel_result` | 3 | 0 | 347 | — |
| 977 | `remake_naru_duel_review` | 3 | 0 | 347 | — |
| 978 | `remake_naru_match_review` | 3 | 0 | 347 | — |
| 979 | `remake_preparation_failed` | 3 | 0 | 347 | — |
| 980 | `remake_preparation_failed_day3` | 3 | 0 | 347 | — |
| 981 | `remake_first_brew_order` | 3 | 0 | 347 | — |
| 982 | `remake_first_brew_assisted` | 3 | 0 | 347 | — |
| 983 | `remake_first_brew_response` | 3 | 0 | 347 | — |
| 984 | `remake_tutorial_retry` | 3 | 0 | 347 | — |
| 985 | `remake_delivery_report` | 5 | 0 | 347 | — |
| 986 | `remake_lemon_gift` | 3 | 0 | 347 | — |
| 987 | `remake_staff_practice` | 3 | 0 | 347 | — |
| 988 | `remake_first_brew_care_intro` | 3 | 0 | 347 | — |
| 989 | `remake_first_brew_care_dry` | 3 | 0 | 347 | — |
| 990 | `remake_first_brew_care_result` | 3 | 0 | 347 | — |

### `data/dialogue/remake_ch2.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 991 | `remake_ch2_departure` | 5 | 1 | 348 | 328 |
| 992 | `remake_ch2_day1_night` | 3 | 1 | 349 | 329 |
| 993 | `remake_ch2_eve_arrival` | 3 | 1 | 350 | 330 |
| 994 | `remake_ch2_eve_kuraudo` | 3 | 1 | 351 | 331 |

## [本編 第4〜5章・大会・エンディング](coverage/02.md)

### `data/dialogue/ch4_ageha_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 995 | `ch4_ageha_dubai_girlfriend` | 3 | 2 | 353 | 332、333 |
| 996 | `ch4_ageha_dubai_friend` | 3 | 0 | 353 | — |

### `data/dialogue/ch4_arrival_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 997 | `ch4_ageha_dubai_evening` | 3 | 1 | 354 | 334 |
| 998 | `ch4_minto_dubai_evening` | 3 | 0 | 354 | — |
| 999 | `ch4_rio_dubai_evening` | 3 | 0 | 354 | — |
| 1000 | `ch4_tsumugi_dubai_evening` | 3 | 0 | 354 | — |
| 1001 | `ch4_mashiro_dubai_evening` | 3 | 0 | 354 | — |
| 1002 | `ch4_mashiro_dubai_friend_evening` | 3 | 0 | 354 | — |
| 1003 | `ch4_tsumugi_dubai_friend_evening` | 3 | 0 | 354 | — |
| 1004 | `ch4_minto_dubai_friend_evening` | 3 | 0 | 354 | — |
| 1005 | `ch4_rio_dubai_friend_evening` | 3 | 0 | 354 | — |
| 1006 | `ch4_ageha_dubai_friend_evening` | 3 | 1 | 355 | 335 |
| 1007 | `ch4_samechan_dubai_friend_evening` | 3 | 0 | 355 | — |
| 1008 | `ch4_hiyori_dubai_friend_evening` | 3 | 0 | 355 | — |

### `data/dialogue/ch4_beach.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1009 | `ch4_beach_open` | 5 | 1 | 356 | 336 |
| 1010 | `ch4_beach_group_open` | 3 | 1 | 357 | 337 |
| 1011 | `ch4_beach_group_many` | 3 | 0 | 357 | — |
| 1012 | `ch4_beach_join_tsumugi` | 3 | 0 | 357 | — |
| 1013 | `ch4_beach_join_minto` | 3 | 0 | 357 | — |
| 1014 | `ch4_beach_join_rio` | 3 | 0 | 357 | — |
| 1015 | `ch4_beach_join_ageha` | 3 | 0 | 357 | — |
| 1016 | `ch4_beach_join_mashiro` | 3 | 0 | 357 | — |
| 1017 | `ch4_beach_join_samechan` | 3 | 0 | 357 | — |
| 1018 | `ch4_beach_join_hiyori` | 3 | 0 | 357 | — |
| 1019 | `ch4_beach_join_noor` | 3 | 1 | 358 | 338 |
| 1020 | `ch4_beach_join_naru` | 3 | 0 | 358 | — |
| 1021 | `ch4_beach_join_adam` | 3 | 0 | 358 | — |
| 1022 | `ch4_beach_join_kumicho` | 3 | 0 | 358 | — |
| 1023 | `ch4_beach_join_kuraudo` | 3 | 0 | 358 | — |
| 1024 | `ch4_beach_join_ayatori` | 3 | 0 | 358 | — |
| 1025 | `ch4_beach_join_steve` | 3 | 0 | 358 | — |
| 1026 | `ch4_beach_join_volk` | 5 | 2 | 360 | 339、340 |
| 1027 | `ch4_beach_group_wave` | 3 | 0 | 360 | — |
| 1028 | `ch4_beach_wave_tsumugi` | 3 | 0 | 360 | — |
| 1029 | `ch4_beach_wave_minto` | 3 | 0 | 360 | — |
| 1030 | `ch4_beach_wave_rio` | 3 | 0 | 360 | — |
| 1031 | `ch4_beach_wave_ageha` | 3 | 0 | 360 | — |
| 1032 | `ch4_beach_wave_mashiro` | 3 | 0 | 360 | — |
| 1033 | `ch4_beach_wave_samechan` | 3 | 0 | 360 | — |
| 1034 | `ch4_beach_wave_hiyori` | 3 | 0 | 360 | — |
| 1035 | `ch4_beach_wave_noor` | 3 | 0 | 360 | — |
| 1036 | `ch4_beach_wave_naru` | 3 | 0 | 360 | — |
| 1037 | `ch4_beach_wave_adam` | 3 | 0 | 360 | — |
| 1038 | `ch4_beach_wave_kumicho` | 3 | 0 | 360 | — |
| 1039 | `ch4_beach_wave_kuraudo` | 3 | 0 | 360 | — |
| 1040 | `ch4_beach_wave_ayatori` | 3 | 0 | 360 | — |
| 1041 | `ch4_beach_wave_steve` | 3 | 0 | 360 | — |
| 1042 | `ch4_beach_wave_volk` | 3 | 0 | 360 | — |
| 1043 | `ch4_beach_group_dusk` | 3 | 0 | 360 | — |
| 1044 | `ch4_beach_lover_tsumugi` | 3 | 1 | 361 | 341 |
| 1045 | `ch4_beach_lover_minto` | 3 | 0 | 361 | — |
| 1046 | `ch4_beach_lover_ageha` | 3 | 0 | 361 | — |
| 1047 | `ch4_beach_lover_mashiro` | 3 | 0 | 361 | — |
| 1048 | `ch4_beach_lover_samechan` | 3 | 0 | 361 | — |
| 1049 | `ch4_beach_lover_hiyori` | 3 | 0 | 361 | — |
| 1050 | `ch4_beach_lover_noor` | 3 | 0 | 361 | — |
| 1051 | `ch4_beach_rio_lover` | 3 | 0 | 361 | — |
| 1052 | `ch4_beach_close` | 3 | 0 | 361 | — |
| 1053 | `ch4_beach_close_direct` | 3 | 0 | 361 | — |

### `data/dialogue/ch4_camel_race.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1054 | `ch4_camel_meet` | 3 | 0 | 361 | — |
| 1055 | `ch4_camel_invite` | 3 | 0 | 361 | — |
| 1056 | `ch4_camel_watch` | 3 | 1 | 362 | 342 |
| 1057 | `ch4_camel_result_win` | 3 | 0 | 362 | — |
| 1058 | `ch4_camel_result_place` | 3 | 0 | 362 | — |
| 1059 | `ch4_camel_result_last` | 3 | 0 | 362 | — |
| 1060 | `ch4_camel_replay` | 3 | 0 | 362 | — |
| 1061 | `ch4_camel_replay_best` | 3 | 0 | 362 | — |
| 1062 | `ch4_camel_replay_best_b` | 3 | 0 | 362 | — |
| 1063 | `ch4_camel_replay_best_c` | 3 | 0 | 362 | — |
| 1064 | `ch4_camel_replay_usual` | 3 | 0 | 362 | — |
| 1065 | `ch4_camel_replay_usual_b` | 3 | 1 | 363 | 343 |
| 1066 | `ch4_camel_replay_usual_c` | 3 | 0 | 363 | — |
| 1067 | `ch4_camel_replay_usual_d` | 3 | 0 | 363 | — |
| 1068 | `ch4_camel_name` | 3 | 1 | 364 | 344 |
| 1069 | `ch4_camel_master` | 3 | 0 | 364 | — |
| 1070 | `ch4_camel_stable_a` | 3 | 0 | 364 | — |
| 1071 | `ch4_camel_stable_b` | 3 | 0 | 364 | — |
| 1072 | `ch4_camel_stable_c` | 3 | 0 | 364 | — |

### `data/dialogue/ch4_companion.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1073 | `ch4_companion_tsumugi_1` | 3 | 0 | 364 | — |
| 1074 | `ch4_companion_tsumugi_2` | 3 | 1 | 365 | 345 |
| 1075 | `ch4_companion_tsumugi_3` | 3 | 0 | 365 | — |
| 1076 | `ch4_companion_tsumugi_4` | 3 | 0 | 365 | — |
| 1077 | `ch4_companion_minto_1` | 3 | 1 | 366 | 346 |
| 1078 | `ch4_companion_minto_2` | 3 | 1 | 367 | 347 |
| 1079 | `ch4_companion_minto_3` | 3 | 0 | 367 | — |
| 1080 | `ch4_companion_minto_4` | 3 | 1 | 368 | 348 |
| 1081 | `ch4_companion_rio_1` | 3 | 1 | 369 | 349 |
| 1082 | `ch4_companion_rio_2` | 3 | 1 | 370 | 350 |
| 1083 | `ch4_companion_rio_3` | 3 | 0 | 370 | — |
| 1084 | `ch4_companion_rio_4` | 3 | 1 | 371 | 351 |
| 1085 | `ch4_companion_ageha_1` | 3 | 1 | 372 | 352 |
| 1086 | `ch4_companion_ageha_2` | 3 | 1 | 373 | 353 |
| 1087 | `ch4_companion_ageha_3` | 3 | 0 | 373 | — |
| 1088 | `ch4_companion_ageha_4` | 3 | 1 | 374 | 354 |
| 1089 | `ch4_companion_mashiro_1` | 3 | 0 | 374 | — |
| 1090 | `ch4_companion_mashiro_2` | 3 | 1 | 375 | 355 |
| 1091 | `ch4_companion_mashiro_3` | 3 | 1 | 376 | 356 |
| 1092 | `ch4_companion_mashiro_4` | 3 | 1 | 377 | 357 |
| 1093 | `ch4_companion_samechan_1` | 3 | 1 | 378 | 358 |
| 1094 | `ch4_companion_samechan_2` | 3 | 1 | 379 | 359 |
| 1095 | `ch4_companion_samechan_3` | 3 | 0 | 379 | — |
| 1096 | `ch4_companion_samechan_4` | 3 | 1 | 380 | 360 |
| 1097 | `ch4_companion_hiyori_1` | 3 | 2 | 382 | 361、362 |
| 1098 | `ch4_companion_hiyori_2` | 3 | 2 | 384 | 363、364 |
| 1099 | `ch4_companion_hiyori_3` | 3 | 0 | 384 | — |
| 1100 | `ch4_companion_hiyori_4` | 3 | 1 | 385 | 365 |

### `data/dialogue/ch4_desert.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1101 | `ch4_noor_meet` | 3 | 0 | 385 | — |
| 1102 | `ch4_noor_talk2` | 3 | 1 | 386 | 366 |
| 1103 | `ch4_noor_cafe_3` | 3 | 1 | 387 | 367 |
| 1104 | `ch4_noor_invite` | 3 | 0 | 387 | — |
| 1105 | `ch4_noor_bond_question` | 3 | 0 | 387 | — |
| 1106 | `ch4_noor_cafe_4` | 3 | 1 | 388 | 368 |
| 1107 | `ch4_noor_cafe_chat_a` | 3 | 0 | 388 | — |
| 1108 | `ch4_noor_cafe_chat_b` | 3 | 0 | 388 | — |
| 1109 | `ch4_noor_cafe_chat_c` | 3 | 0 | 388 | — |
| 1110 | `ch4_noor_bond_finale` | 3 | 1 | 389 | 369 |
| 1111 | `ch4_desert_arrive` | 3 | 0 | 389 | — |
| 1112 | `ch4_desert_again` | 3 | 0 | 389 | — |
| 1113 | `ch4_desert_sunset_first` | 3 | 0 | 389 | — |
| 1114 | `ch4_desert_sunset_again` | 3 | 0 | 389 | — |
| 1115 | `ch4_desert_race_first_win` | 3 | 0 | 389 | — |
| 1116 | `ch4_desert_race_third_win` | 3 | 0 | 389 | — |
| 1117 | `ch4_desert_naru_arrive` | 3 | 0 | 389 | — |
| 1118 | `ch4_desert_naru_first_win` | 3 | 1 | 390 | 370 |
| 1119 | `venue_noor_result_S` | 3 | 0 | 390 | — |
| 1120 | `venue_noor_result_A` | 3 | 0 | 390 | — |
| 1121 | `venue_noor_result_B` | 3 | 0 | 390 | — |
| 1122 | `venue_noor_result_C` | 3 | 0 | 390 | — |
| 1123 | `venue_noor_race_win` | 3 | 0 | 390 | — |
| 1124 | `venue_naru_race_win` | 3 | 0 | 390 | — |
| 1125 | `venue_naru_race_lose` | 3 | 0 | 390 | — |

### `data/dialogue/ch4_dubai_daily.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1126 | `ch4_souq_talk_b` | 3 | 0 | 390 | — |
| 1127 | `ch4_souq_talk_c` | 3 | 0 | 390 | — |
| 1128 | `ch4_souq_talk_d` | 3 | 0 | 390 | — |
| 1129 | `ch4_souq_talk_e` | 3 | 0 | 390 | — |
| 1130 | `ch4_souq_talk_f` | 3 | 0 | 390 | — |
| 1131 | `ch4_souq_talk_g` | 3 | 0 | 390 | — |
| 1132 | `ch4_festa_talk_b` | 3 | 0 | 390 | — |
| 1133 | `ch4_festa_talk_c` | 3 | 0 | 390 | — |
| 1134 | `ch4_festa_talk_d` | 3 | 0 | 390 | — |
| 1135 | `ch4_festa_talk_e` | 3 | 0 | 390 | — |
| 1136 | `ch4_festa_talk_f` | 3 | 0 | 390 | — |
| 1137 | `ch4_festa_talk_g` | 3 | 0 | 390 | — |
| 1138 | `ch4_festa_talk_h` | 3 | 1 | 391 | 371 |
| 1139 | `ch4_festa_talk_i` | 3 | 0 | 391 | — |
| 1140 | `ch4_cafe_talk_b` | 3 | 0 | 391 | — |
| 1141 | `ch4_cafe_talk_c` | 3 | 0 | 391 | — |
| 1142 | `ch4_cafe_talk_d` | 3 | 0 | 391 | — |
| 1143 | `ch4_cafe_talk_e` | 3 | 0 | 391 | — |
| 1144 | `ch4_cafe_talk_f` | 3 | 0 | 391 | — |
| 1145 | `ch4_alley_talk_c` | 3 | 0 | 391 | — |
| 1146 | `ch4_naru_dubai_1` | 3 | 0 | 391 | — |
| 1147 | `ch4_naru_dubai_2` | 3 | 0 | 391 | — |
| 1148 | `ch4_naru_dubai_3` | 3 | 0 | 391 | — |
| 1149 | `ch4_naru_dubai_4` | 3 | 0 | 391 | — |
| 1150 | `ch4_naru_dubai_5` | 3 | 0 | 391 | — |
| 1151 | `ch4_naru_dubai_6` | 3 | 1 | 392 | 372 |
| 1152 | `ch4_naru_dubai_7` | 3 | 0 | 392 | — |
| 1153 | `ch4_naru_dubai_8` | 3 | 0 | 392 | — |
| 1154 | `ch4_naru_dubai_9` | 3 | 0 | 392 | — |
| 1155 | `ch4_naru_dubai_10` | 3 | 0 | 392 | — |
| 1156 | `ch4_practice_hall_1` | 3 | 0 | 392 | — |
| 1157 | `ch4_practice_hall_2` | 3 | 0 | 392 | — |
| 1158 | `ch4_practice_hall_3` | 3 | 0 | 392 | — |
| 1159 | `ch4_practice_hall_4` | 3 | 0 | 392 | — |
| 1160 | `ch4_practice_hall_5` | 3 | 1 | 393 | 373 |
| 1161 | `ch4_practice_hall_6` | 3 | 0 | 393 | — |
| 1162 | `ch4_creek_walk_day` | 3 | 0 | 393 | — |
| 1163 | `ch4_creek_walk_night` | 3 | 0 | 393 | — |
| 1164 | `ch4_inn_trial_intro` | 3 | 0 | 393 | — |
| 1165 | `ch4_inn_trial_good` | 3 | 0 | 393 | — |
| 1166 | `ch4_inn_trial_rough` | 3 | 1 | 394 | 374 |
| 1167 | `ch4_inn_trial_failed` | 3 | 0 | 394 | — |
| 1168 | `ch4_rehearsal_intro` | 3 | 0 | 394 | — |
| 1169 | `ch4_rehearsal_great` | 3 | 1 | 395 | 375 |
| 1170 | `ch4_rehearsal_good` | 3 | 0 | 395 | — |
| 1171 | `ch4_rehearsal_rough` | 3 | 0 | 395 | — |
| 1172 | `ch4_rehearsal_burnt` | 3 | 0 | 395 | — |
| 1173 | `ch4_inn_rest` | 3 | 1 | 396 | 376 |
| 1174 | `ch4_dubai_taste_double_apple` | 3 | 0 | 396 | — |
| 1175 | `ch4_dubai_taste_double_apple_again` | 3 | 0 | 396 | — |
| 1176 | `ch4_dubai_taste_double_apple_again_b` | 3 | 0 | 396 | — |
| 1177 | `ch4_dubai_taste_double_apple_again_c` | 3 | 0 | 396 | — |
| 1178 | `ch4_dubai_taste_grape_mint` | 3 | 0 | 396 | — |
| 1179 | `ch4_dubai_taste_grape_mint_again` | 3 | 0 | 396 | — |
| 1180 | `ch4_dubai_taste_grape_mint_again_b` | 3 | 0 | 396 | — |
| 1181 | `ch4_dubai_taste_grape_mint_again_c` | 3 | 0 | 396 | — |
| 1182 | `ch4_dubai_taste_lemon_mint` | 3 | 0 | 396 | — |
| 1183 | `ch4_dubai_taste_lemon_mint_again` | 3 | 1 | 397 | 377 |
| 1184 | `ch4_dubai_taste_lemon_mint_again_b` | 3 | 0 | 397 | — |
| 1185 | `ch4_dubai_taste_lemon_mint_again_c` | 3 | 0 | 397 | — |
| 1186 | `ch4_dubai_taste_mint` | 3 | 0 | 397 | — |
| 1187 | `ch4_dubai_taste_mint_again` | 3 | 0 | 397 | — |
| 1188 | `ch4_dubai_taste_mint_again_b` | 3 | 0 | 397 | — |
| 1189 | `ch4_dubai_taste_mint_again_c` | 3 | 0 | 397 | — |
| 1190 | `ch4_cafe_culture_hose` | 3 | 0 | 397 | — |
| 1191 | `ch4_cafe_culture_coffee` | 3 | 0 | 397 | — |
| 1192 | `ch4_alley_culture_clay` | 3 | 0 | 397 | — |
| 1193 | `ch4_alley_culture_majlis` | 3 | 0 | 397 | — |
| 1194 | `ch4_alley_talk_d` | 3 | 0 | 397 | — |
| 1195 | `ch4_alley_talk_e` | 3 | 1 | 398 | 378 |
| 1196 | `ch4_alley_talk_f` | 3 | 0 | 398 | — |
| 1197 | `ch4_dubai_night_festa` | 3 | 0 | 398 | — |
| 1198 | `ch4_dubai_night_center_cafe` | 3 | 0 | 398 | — |
| 1199 | `ch4_dubai_night_alley_cafe` | 3 | 0 | 398 | — |
| 1200 | `ch4_dubai_night_longlong` | 3 | 0 | 398 | — |
| 1201 | `ch4_souq_stall_karak` | 3 | 0 | 398 | — |
| 1202 | `ch4_souq_stall_karak_b` | 3 | 0 | 398 | — |
| 1203 | `ch4_souq_stall_karak_c` | 3 | 0 | 398 | — |
| 1204 | `ch4_souq_stall_shawarma` | 3 | 0 | 398 | — |
| 1205 | `ch4_souq_stall_shawarma_b` | 3 | 0 | 398 | — |
| 1206 | `ch4_souq_stall_shawarma_c` | 3 | 0 | 398 | — |
| 1207 | `ch4_souq_stall_luqaimat` | 3 | 0 | 398 | — |
| 1208 | `ch4_souq_stall_luqaimat_b` | 3 | 0 | 398 | — |
| 1209 | `ch4_souq_stall_luqaimat_c` | 3 | 0 | 398 | — |
| 1210 | `ch4_inn_rest_b` | 3 | 0 | 398 | — |
| 1211 | `ch4_inn_rest_c` | 3 | 0 | 398 | — |
| 1212 | `ch4_inn_rest_d` | 3 | 0 | 398 | — |
| 1213 | `ch4_inn_rest_e` | 3 | 1 | 399 | 379 |
| 1214 | `ch4_sumi_call_b` | 3 | 0 | 399 | — |
| 1215 | `ch4_sumi_call_c` | 3 | 0 | 399 | — |
| 1216 | `ch4_sumi_call_d` | 3 | 0 | 399 | — |
| 1217 | `ch4_sumi_call_e` | 3 | 0 | 399 | — |
| 1218 | `ch4_souq_talk_h` | 3 | 1 | 400 | 380 |
| 1219 | `ch4_souq_talk_i` | 3 | 1 | 401 | 381 |
| 1220 | `ch4_cafe_talk_g` | 3 | 0 | 401 | — |
| 1221 | `ch4_cafe_talk_h` | 3 | 0 | 401 | — |
| 1222 | `ch4_alley_talk_g` | 3 | 1 | 402 | 382 |
| 1223 | `ch4_naru_dubai_11` | 3 | 1 | 403 | 383 |
| 1224 | `ch4_naru_dubai_12` | 3 | 0 | 403 | — |
| 1225 | `ch4_naru_dubai_13` | 3 | 0 | 403 | — |
| 1226 | `ch4_naru_dubai_14` | 3 | 0 | 403 | — |
| 1227 | `ch4_practice_hall_7` | 3 | 1 | 404 | 384 |
| 1228 | `ch4_practice_hall_8` | 3 | 0 | 404 | — |
| 1229 | `ch4_inn_rest_f` | 3 | 0 | 404 | — |
| 1230 | `ch4_inn_rest_g` | 3 | 0 | 404 | — |
| 1231 | `ch4_souq_talk_j` | 3 | 0 | 404 | — |
| 1232 | `ch4_cafe_talk_i` | 3 | 0 | 404 | — |
| 1233 | `ch4_alley_talk_h` | 3 | 1 | 405 | 385 |
| 1234 | `ch4_festa_talk_j` | 3 | 0 | 405 | — |
| 1235 | `ch4_inn_rest_h` | 3 | 0 | 405 | — |
| 1236 | `ch4_inn_rest_i` | 3 | 0 | 405 | — |

### `data/dialogue/ch4_dubai_story.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1237 | `ch4_story_briefing` | 3 | 1 | 406 | 386 |
| 1238 | `ch4_story_venue` | 3 | 0 | 406 | — |
| 1239 | `ch4_story_market` | 3 | 4 | 410 | 387、388、389、390 |
| 1240 | `ch4_story_sumi_call` | 3 | 2 | 412 | 391、392 |
| 1241 | `ch4_story_night_seats` | 3 | 2 | 414 | 393、394 |
| 1242 | `ch4_story_press` | 3 | 1 | 415 | 395 |
| 1243 | `ch4_story_yosegaki` | 3 | 0 | 415 | — |
| 1244 | `ch4_story_bench` | 3 | 0 | 415 | — |

### `data/dialogue/ch4_guests_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1245 | `ch4_adam_dubai` | 3 | 1 | 416 | 396 |
| 1246 | `ch4_kumicho_dubai` | 3 | 1 | 417 | 397 |
| 1247 | `ch4_kuraudo_dubai` | 5 | 2 | 419 | 398、399 |
| 1248 | `ch4_ayatori_dubai` | 3 | 1 | 420 | 400 |
| 1249 | `ch4_steve_dubai` | 3 | 1 | 421 | 401 |
| 1250 | `ch4_volk_dubai` | 5 | 2 | 423 | 402、403 |

### `data/dialogue/ch4_home_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1251 | `ch4_home_call_adam_apple` | 3 | 0 | 423 | — |
| 1252 | `ch4_home_call_rio_scent` | 3 | 0 | 423 | — |
| 1253 | `ch4_home_call_kumicho_coffee` | 3 | 0 | 423 | — |
| 1254 | `ch4_home_call_samechan_shark` | 3 | 0 | 423 | — |
| 1255 | `ch4_home_call_minto_mint` | 3 | 0 | 423 | — |
| 1256 | `ch4_home_call_kuraudo_sound` | 3 | 0 | 423 | — |
| 1257 | `ch4_home_call_hiyori_train` | 3 | 0 | 423 | — |
| 1258 | `ch4_home_call_ageha_gold` | 3 | 4 | 427 | 404、405、406、407 |
| 1259 | `ch4_home_call_tsumugi_sky` | 3 | 0 | 427 | — |
| 1260 | `ch4_home_call_mashiro_chai` | 3 | 0 | 427 | — |
| 1261 | `ch4_home_call_ayatori_menu` | 3 | 0 | 427 | — |
| 1262 | `ch4_home_call_steve_timer` | 3 | 0 | 427 | — |
| 1263 | `ch4_home_call_volk_door` | 3 | 1 | 428 | 408 |
| 1264 | `ch4_home_call_adam_bookmark` | 3 | 0 | 428 | — |
| 1265 | `ch4_home_call_rio_delivery` | 3 | 1 | 429 | 409 |
| 1266 | `ch4_home_call_minto_coaster` | 3 | 0 | 429 | — |
| 1267 | `ch4_home_call_samechan_shade` | 3 | 1 | 430 | 410 |
| 1268 | `ch4_home_call_kuraudo_sleeves` | 3 | 0 | 430 | — |
| 1269 | `ch4_home_call_hiyori_announcement` | 3 | 0 | 430 | — |
| 1270 | `ch4_home_call_ageha_clip` | 3 | 4 | 434 | 411、412、413、414 |

### `data/dialogue/ch4_longlong.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1271 | `ch4_longlong_first` | 3 | 2 | 436 | 415、416 |
| 1272 | `ch4_longlong_second` | 3 | 1 | 437 | 417 |
| 1273 | `ch4_longlong_third` | 3 | 1 | 438 | 418 |
| 1274 | `ch4_longlong_fourth` | 3 | 1 | 439 | 419 |
| 1275 | `ch4_longlong_fifth` | 3 | 1 | 440 | 420 |
| 1276 | `ch4_longlong_visit_b` | 3 | 0 | 440 | — |
| 1277 | `ch4_longlong_visit_c` | 3 | 0 | 440 | — |
| 1278 | `ch4_longlong_visit_d` | 3 | 0 | 440 | — |
| 1279 | `ch4_longlong_visit_e` | 3 | 0 | 440 | — |
| 1280 | `ch4_longlong_visit_f` | 3 | 0 | 440 | — |
| 1281 | `ch4_longlong_visit_g` | 3 | 0 | 440 | — |
| 1282 | `ch4_longlong_visit_h` | 3 | 0 | 440 | — |
| 1283 | `ch4_longlong_visit_i` | 3 | 1 | 441 | 421 |
| 1284 | `ch4_longlong_visit_j` | 3 | 0 | 441 | — |
| 1285 | `ch4_longlong_visit_k` | 3 | 0 | 441 | — |
| 1286 | `ch4_longlong_bond_finale` | 3 | 1 | 442 | 422 |

### `data/dialogue/ch4_lovers.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1287 | `ch4_lovers_inner_open` | 3 | 0 | 442 | — |
| 1288 | `ch4_lovers_inner_two` | 3 | 0 | 442 | — |
| 1289 | `ch4_lovers_inner_many` | 3 | 0 | 442 | — |
| 1290 | `ch4_lovers_inner_close` | 3 | 0 | 442 | — |
| 1291 | `ch4_petit_clash_open` | 3 | 0 | 442 | — |
| 1292 | `ch4_petit_clash_meet` | 3 | 0 | 442 | — |
| 1293 | `ch4_petit_clash_close` | 3 | 0 | 442 | — |
| 1294 | `ch4_petit_invite_tsumugi` | 3 | 0 | 442 | — |
| 1295 | `ch4_petit_invite_minto` | 3 | 0 | 442 | — |
| 1296 | `ch4_petit_invite_rio` | 3 | 0 | 442 | — |
| 1297 | `ch4_petit_invite_ageha` | 3 | 0 | 442 | — |
| 1298 | `ch4_petit_invite_mashiro` | 3 | 0 | 442 | — |
| 1299 | `ch4_petit_invite_samechan` | 3 | 0 | 442 | — |
| 1300 | `ch4_petit_invite_hiyori` | 3 | 0 | 442 | — |
| 1301 | `ch4_petit_look_tsumugi` | 3 | 0 | 442 | — |
| 1302 | `ch4_petit_look_minto` | 3 | 0 | 442 | — |
| 1303 | `ch4_petit_look_rio` | 3 | 0 | 442 | — |
| 1304 | `ch4_petit_look_ageha` | 3 | 0 | 442 | — |
| 1305 | `ch4_petit_look_mashiro` | 3 | 0 | 442 | — |
| 1306 | `ch4_petit_look_samechan` | 3 | 0 | 442 | — |
| 1307 | `ch4_petit_look_hiyori` | 3 | 0 | 442 | — |

### `data/dialogue/ch4_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1308 | `ch4_opening` | 3 | 0 | 442 | — |
| 1309 | `ch4_sumi_training` | 3 | 1 | 443 | 423 |
| 1310 | `ch4_festa` | 3 | 2 | 445 | 424、425 |
| 1311 | `ch4_stranger_first` | 3 | 0 | 445 | — |
| 1312 | `ch4_stranger_second` | 3 | 1 | 446 | 426 |
| 1313 | `ch4_stranger_third` | 3 | 1 | 447 | 427 |
| 1314 | `ch4_wang_reception` | 3 | 4 | 451 | 428、429、430、431 |
| 1315 | `ch4_tournament_start` | 3 | 1 | 452 | 432 |
| 1316 | `ch4_final` | 3 | 1 | 453 | 433 |
| 1317 | `ch4_result` | 3 | 1 | 454 | 434 |
| 1318 | `ch4_ending` | 3 | 2 | 456 | 435、436 |
| 1319 | `ch4_sumi_return` | 3 | 1 | 457 | 437 |
| 1320 | `ch4_defeat` | 3 | 1 | 458 | 438 |
| 1321 | `ch4_strategy` | 3 | 0 | 458 | — |
| 1322 | `ch4_sensu_old_rival` | 3 | 0 | 458 | — |
| 1323 | `ch4_two_tables` | 3 | 0 | 458 | — |
| 1324 | `ch4_arrival_inn` | 3 | 0 | 458 | — |
| 1325 | `ch4_festa_revisit` | 3 | 0 | 458 | — |
| 1326 | `ch4_alley_cafe_quiet` | 3 | 1 | 459 | 439 |
| 1327 | `ch4_stranger_first_forced_in` | 3 | 0 | 459 | — |
| 1328 | `ch4_wang_reception_forced_in` | 3 | 1 | 460 | 440 |
| 1329 | `ch4_dubai_souq_revisit` | 3 | 0 | 460 | — |
| 1330 | `ch4_dubai_cafe_revisit` | 3 | 0 | 460 | — |
| 1331 | `ch4_samechan_dubai_evening` | 3 | 0 | 460 | — |
| 1332 | `ch4_hiyori_dubai_evening` | 3 | 0 | 460 | — |
| 1333 | `ch4_inn_tool_care` | 3 | 0 | 460 | — |

### `data/dialogue/ch4_mashiro_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1334 | `ch4_mashiro_dubai_friend` | 3 | 0 | 460 | — |
| 1335 | `ch4_mashiro_dubai_girlfriend` | 3 | 0 | 460 | — |

### `data/dialogue/ch4_minto_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1336 | `ch4_minto_dubai_girlfriend` | 3 | 0 | 460 | — |
| 1337 | `ch4_minto_dubai_friend` | 3 | 1 | 461 | 441 |

### `data/dialogue/ch4_morning.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1338 | `ch4_tournament_morning_open` | 3 | 1 | 462 | 442 |
| 1339 | `ch4_tournament_morning_crowd` | 3 | 0 | 462 | — |
| 1340 | `ch4_tournament_morning_more` | 3 | 0 | 462 | — |
| 1341 | `ch4_tournament_morning_close` | 3 | 0 | 462 | — |
| 1342 | `ch4_morning_cheer_tsumugi` | 3 | 0 | 462 | — |
| 1343 | `ch4_morning_cheer_minto` | 3 | 0 | 462 | — |
| 1344 | `ch4_morning_cheer_rio` | 3 | 0 | 462 | — |
| 1345 | `ch4_morning_cheer_ageha` | 3 | 0 | 462 | — |
| 1346 | `ch4_morning_cheer_mashiro` | 3 | 0 | 462 | — |
| 1347 | `ch4_morning_cheer_samechan` | 3 | 0 | 462 | — |
| 1348 | `ch4_morning_cheer_hiyori` | 3 | 0 | 462 | — |
| 1349 | `ch4_morning_cheer_noor` | 3 | 1 | 463 | 443 |
| 1350 | `ch4_morning_cheer_adam` | 3 | 0 | 463 | — |
| 1351 | `ch4_morning_cheer_kumicho` | 3 | 0 | 463 | — |
| 1352 | `ch4_morning_cheer_kuraudo` | 3 | 0 | 463 | — |
| 1353 | `ch4_morning_cheer_ayatori` | 3 | 0 | 463 | — |
| 1354 | `ch4_morning_cheer_steve` | 3 | 0 | 463 | — |
| 1355 | `ch4_morning_cheer_volk` | 3 | 0 | 463 | — |
| 1356 | `ch4_tournament_after_open` | 3 | 0 | 463 | — |
| 1357 | `ch4_final_tsumugi_glance` | 3 | 0 | 463 | — |
| 1358 | `ch4_after_cheer_tsumugi` | 3 | 0 | 463 | — |
| 1359 | `ch4_after_cheer_tsumugi_lover` | 3 | 0 | 463 | — |
| 1360 | `ch4_after_cheer_minto` | 3 | 1 | 464 | 444 |
| 1361 | `ch4_after_cheer_minto_lover` | 3 | 1 | 465 | 445 |
| 1362 | `ch4_after_cheer_rio` | 3 | 0 | 465 | — |
| 1363 | `ch4_after_cheer_rio_lover` | 3 | 0 | 465 | — |
| 1364 | `ch4_after_cheer_ageha` | 3 | 0 | 465 | — |
| 1365 | `ch4_after_cheer_ageha_lover` | 3 | 0 | 465 | — |
| 1366 | `ch4_after_cheer_mashiro` | 3 | 0 | 465 | — |
| 1367 | `ch4_after_cheer_mashiro_lover` | 3 | 0 | 465 | — |
| 1368 | `ch4_after_cheer_samechan` | 3 | 0 | 465 | — |
| 1369 | `ch4_after_cheer_samechan_lover` | 3 | 0 | 465 | — |
| 1370 | `ch4_after_cheer_hiyori` | 3 | 0 | 465 | — |
| 1371 | `ch4_after_cheer_hiyori_lover` | 3 | 0 | 465 | — |
| 1372 | `ch4_after_cheer_noor` | 3 | 0 | 465 | — |
| 1373 | `ch4_after_cheer_adam` | 3 | 0 | 465 | — |
| 1374 | `ch4_after_cheer_kumicho` | 3 | 0 | 465 | — |
| 1375 | `ch4_after_cheer_kuraudo` | 3 | 0 | 465 | — |
| 1376 | `ch4_after_cheer_ayatori` | 3 | 1 | 466 | 446 |
| 1377 | `ch4_after_cheer_steve` | 3 | 0 | 466 | — |
| 1378 | `ch4_after_cheer_volk` | 3 | 0 | 466 | — |
| 1379 | `ch4_tournament_after_more` | 3 | 0 | 466 | — |
| 1380 | `ch4_tournament_after_close` | 3 | 0 | 466 | — |

### `data/dialogue/ch4_prep_home.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1381 | `ch4_prep_tsumugi` | 3 | 0 | 466 | — |
| 1382 | `ch4_prep_hiyori` | 3 | 1 | 467 | 447 |
| 1383 | `ch4_prep_ageha` | 3 | 0 | 467 | — |
| 1384 | `ch4_prep_kumicho` | 3 | 0 | 467 | — |
| 1385 | `ch4_prep_kuraudo` | 3 | 0 | 467 | — |

### `data/dialogue/ch4_rio_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1386 | `ch4_rio_dubai_girlfriend` | 3 | 1 | 468 | 448 |
| 1387 | `ch4_rio_dubai_friend` | 3 | 0 | 468 | — |

### `data/dialogue/ch4_spots.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1388 | `ch4_dubai_souq` | 3 | 0 | 468 | — |
| 1389 | `ch4_dubai_cafe` | 3 | 1 | 469 | 449 |
| 1390 | `ch4_creek_dhow` | 3 | 0 | 469 | — |
| 1391 | `ch4_creek_fishing` | 3 | 0 | 469 | — |
| 1392 | `ch4_creek_gulls` | 3 | 0 | 469 | — |
| 1393 | `ch4_creek_water_box` | 3 | 0 | 469 | — |
| 1394 | `ch4_creek_dinner_boat` | 3 | 0 | 469 | — |
| 1395 | `ch4_creek_call_home` | 3 | 0 | 469 | — |
| 1396 | `ch4_creek_abra` | 3 | 0 | 469 | — |
| 1397 | `ch4_creek_dhow_supper` | 3 | 0 | 469 | — |

### `data/dialogue/ch4_staff_work.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1398 | `ch4_staff_notice` | 3 | 0 | 469 | — |
| 1399 | `ch4_staff_preparation` | 3 | 0 | 469 | — |
| 1400 | `ch4_staff_prepared` | 3 | 0 | 469 | — |
| 1401 | `ch4_staff_break_prep` | 3 | 0 | 469 | — |
| 1402 | `ch4_staff_notebook` | 3 | 0 | 469 | — |
| 1403 | `ch4_staff_order` | 3 | 0 | 469 | — |
| 1404 | `ch4_staff_returned` | 3 | 1 | 470 | 450 |
| 1405 | `ch4_staff_break_service` | 3 | 1 | 471 | 451 |
| 1406 | `ch4_staff_match_echo` | 3 | 0 | 471 | — |
| 1407 | `ch4_staff_cleanup` | 3 | 0 | 471 | — |

### `data/dialogue/ch4_tour.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1408 | `ch4_tour_open` | 3 | 0 | 471 | — |
| 1409 | `ch4_tour_alone` | 3 | 0 | 471 | — |
| 1410 | `ch4_tour_choose` | 3 | 0 | 471 | — |
| 1411 | `ch4_tour_naru_leaves` | 3 | 0 | 471 | — |
| 1412 | `ch4_tour_ask_tsumugi` | 3 | 0 | 471 | — |
| 1413 | `ch4_tour_ask_minto` | 3 | 0 | 471 | — |
| 1414 | `ch4_tour_ask_rio` | 3 | 0 | 471 | — |
| 1415 | `ch4_tour_ask_ageha` | 3 | 0 | 471 | — |
| 1416 | `ch4_tour_ask_mashiro` | 3 | 0 | 471 | — |
| 1417 | `ch4_tour_ask_samechan` | 3 | 0 | 471 | — |
| 1418 | `ch4_tour_ask_hiyori` | 3 | 0 | 471 | — |
| 1419 | `ch4_tour_stay_tsumugi` | 3 | 0 | 471 | — |
| 1420 | `ch4_tour_stay_minto` | 3 | 0 | 471 | — |
| 1421 | `ch4_tour_stay_rio` | 3 | 1 | 472 | 452 |
| 1422 | `ch4_tour_stay_ageha` | 3 | 0 | 472 | — |
| 1423 | `ch4_tour_stay_mashiro` | 3 | 0 | 472 | — |
| 1424 | `ch4_tour_stay_samechan` | 3 | 0 | 472 | — |
| 1425 | `ch4_tour_stay_hiyori` | 3 | 0 | 472 | — |
| 1426 | `ch4_tour_with_naru` | 3 | 0 | 472 | — |
| 1427 | `ch4_tour_with_tsumugi` | 3 | 0 | 472 | — |
| 1428 | `ch4_tour_with_minto` | 3 | 1 | 473 | 453 |
| 1429 | `ch4_tour_with_rio` | 3 | 0 | 473 | — |
| 1430 | `ch4_tour_with_ageha` | 3 | 0 | 473 | — |
| 1431 | `ch4_tour_with_mashiro` | 3 | 0 | 473 | — |
| 1432 | `ch4_tour_with_samechan` | 3 | 0 | 473 | — |
| 1433 | `ch4_tour_with_hiyori` | 3 | 0 | 473 | — |

### `data/dialogue/ch4_tsumugi_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1434 | `ch4_tsumugi_dubai_girlfriend` | 3 | 0 | 473 | — |
| 1435 | `ch4_tsumugi_dubai_friend` | 3 | 0 | 473 | — |

### `data/dialogue/ch4_visitors.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1436 | `ch4_samechan_dubai_girlfriend` | 3 | 0 | 473 | — |
| 1437 | `ch4_hiyori_dubai_girlfriend` | 3 | 0 | 473 | — |
| 1438 | `ch4_samechan_dubai_friend` | 3 | 0 | 473 | — |
| 1439 | `ch4_hiyori_dubai_friend` | 3 | 0 | 473 | — |

### `data/dialogue/ch5_catering.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1440 | `ch5_catering_wedding_party_intro` | 5 | 1 | 474 | 454 |
| 1441 | `ch5_catering_wedding_party_best` | 5 | 0 | 474 | — |
| 1442 | `ch5_catering_wedding_party_ok` | 5 | 0 | 474 | — |
| 1443 | `ch5_catering_wedding_party_off` | 5 | 0 | 474 | — |
| 1444 | `ch5_catering_office_wrapup_intro` | 5 | 0 | 474 | — |
| 1445 | `ch5_catering_office_wrapup_best` | 5 | 0 | 474 | — |
| 1446 | `ch5_catering_office_wrapup_ok` | 5 | 3 | 477 | 455、456、457 |
| 1447 | `ch5_catering_office_wrapup_off` | 5 | 0 | 477 | — |
| 1448 | `ch5_catering_birthday_home_intro` | 5 | 1 | 478 | 458 |
| 1449 | `ch5_catering_birthday_home_best` | 5 | 1 | 479 | 459 |
| 1450 | `ch5_catering_birthday_home_ok` | 5 | 0 | 479 | — |
| 1451 | `ch5_catering_birthday_home_off` | 5 | 0 | 479 | — |
| 1452 | `ch5_catering_housewarming_intro` | 5 | 0 | 479 | — |
| 1453 | `ch5_catering_housewarming_best` | 5 | 0 | 479 | — |
| 1454 | `ch5_catering_housewarming_ok` | 5 | 0 | 479 | — |
| 1455 | `ch5_catering_housewarming_off` | 5 | 0 | 479 | — |
| 1456 | `ch5_catering_festival_rest_intro` | 5 | 0 | 479 | — |
| 1457 | `ch5_catering_festival_rest_best` | 5 | 0 | 479 | — |
| 1458 | `ch5_catering_festival_rest_ok` | 5 | 0 | 479 | — |
| 1459 | `ch5_catering_festival_rest_off` | 5 | 1 | 480 | 460 |
| 1460 | `ch5_catering_shotengai_cleanup_intro` | 5 | 0 | 480 | — |
| 1461 | `ch5_catering_shotengai_cleanup_best` | 5 | 0 | 480 | — |
| 1462 | `ch5_catering_shotengai_cleanup_ok` | 5 | 1 | 481 | 461 |
| 1463 | `ch5_catering_shotengai_cleanup_off` | 5 | 0 | 481 | — |
| 1464 | `ch5_catering_retirement_intro` | 5 | 1 | 482 | 462 |
| 1465 | `ch5_catering_retirement_best` | 5 | 0 | 482 | — |
| 1466 | `ch5_catering_retirement_ok` | 5 | 0 | 482 | — |
| 1467 | `ch5_catering_retirement_off` | 5 | 0 | 482 | — |
| 1468 | `ch5_catering_stargazing_intro` | 5 | 0 | 482 | — |
| 1469 | `ch5_catering_stargazing_best` | 5 | 1 | 483 | 463 |
| 1470 | `ch5_catering_stargazing_ok` | 5 | 0 | 483 | — |
| 1471 | `ch5_catering_stargazing_off` | 5 | 0 | 483 | — |
| 1472 | `ch5_catering_close_best_a` | 5 | 0 | 483 | — |
| 1473 | `ch5_catering_close_best_b` | 5 | 0 | 483 | — |
| 1474 | `ch5_catering_close_ok_a` | 5 | 0 | 483 | — |
| 1475 | `ch5_catering_close_ok_b` | 5 | 0 | 483 | — |
| 1476 | `ch5_catering_close_off_a` | 5 | 0 | 483 | — |
| 1477 | `ch5_catering_close_off_b` | 5 | 0 | 483 | — |
| 1478 | `ch5_catering_seaside_sunset_intro` | 7 | 0 | 483 | — |
| 1479 | `ch5_catering_seaside_sunset_best` | 7 | 0 | 483 | — |
| 1480 | `ch5_catering_seaside_sunset_ok` | 7 | 0 | 483 | — |
| 1481 | `ch5_catering_seaside_sunset_off` | 7 | 0 | 483 | — |
| 1482 | `ch5_catering_beach_house_closing_intro` | 7 | 2 | 485 | 464、465 |
| 1483 | `ch5_catering_beach_house_closing_best` | 7 | 0 | 485 | — |
| 1484 | `ch5_catering_beach_house_closing_ok` | 7 | 1 | 486 | 466 |
| 1485 | `ch5_catering_beach_house_closing_off` | 7 | 0 | 486 | — |
| 1486 | `ch5_catering_local_dj_intro` | 5 | 0 | 486 | — |
| 1487 | `ch5_catering_local_dj_best` | 5 | 1 | 487 | 467 |
| 1488 | `ch5_catering_local_dj_ok` | 5 | 0 | 487 | — |
| 1489 | `ch5_catering_local_dj_off` | 5 | 0 | 487 | — |
| 1490 | `ch5_catering_live_house_wrapup_intro` | 5 | 1 | 488 | 468 |
| 1491 | `ch5_catering_live_house_wrapup_best` | 5 | 0 | 488 | — |
| 1492 | `ch5_catering_live_house_wrapup_ok` | 5 | 0 | 488 | — |
| 1493 | `ch5_catering_live_house_wrapup_off` | 5 | 0 | 488 | — |
| 1494 | `ch5_catering_photo_exhibition_intro` | 5 | 0 | 488 | — |
| 1495 | `ch5_catering_photo_exhibition_best` | 5 | 0 | 488 | — |
| 1496 | `ch5_catering_photo_exhibition_ok` | 5 | 0 | 488 | — |
| 1497 | `ch5_catering_photo_exhibition_off` | 5 | 0 | 488 | — |
| 1498 | `ch5_catering_pottery_kiln_intro` | 5 | 0 | 488 | — |
| 1499 | `ch5_catering_pottery_kiln_best` | 5 | 1 | 489 | 469 |
| 1500 | `ch5_catering_pottery_kiln_ok` | 5 | 0 | 489 | — |
| 1501 | `ch5_catering_pottery_kiln_off` | 5 | 0 | 489 | — |
| 1502 | `ch5_catering_record_listening_intro` | 5 | 0 | 489 | — |
| 1503 | `ch5_catering_record_listening_best` | 5 | 1 | 490 | 470 |
| 1504 | `ch5_catering_record_listening_ok` | 5 | 0 | 490 | — |
| 1505 | `ch5_catering_record_listening_off` | 5 | 0 | 490 | — |
| 1506 | `ch5_catering_reading_circle_intro` | 5 | 0 | 490 | — |
| 1507 | `ch5_catering_reading_circle_best` | 5 | 0 | 490 | — |
| 1508 | `ch5_catering_reading_circle_ok` | 5 | 0 | 490 | — |
| 1509 | `ch5_catering_reading_circle_off` | 5 | 0 | 490 | — |
| 1510 | `ch5_catering_film_discussion_intro` | 5 | 0 | 490 | — |
| 1511 | `ch5_catering_film_discussion_best` | 5 | 0 | 490 | — |
| 1512 | `ch5_catering_film_discussion_ok` | 5 | 1 | 491 | 471 |
| 1513 | `ch5_catering_film_discussion_off` | 5 | 1 | 492 | 472 |
| 1514 | `ch5_catering_florist_anniversary_intro` | 5 | 0 | 492 | — |
| 1515 | `ch5_catering_florist_anniversary_best` | 5 | 0 | 492 | — |
| 1516 | `ch5_catering_florist_anniversary_ok` | 5 | 0 | 492 | — |
| 1517 | `ch5_catering_florist_anniversary_off` | 5 | 0 | 492 | — |
| 1518 | `ch5_catering_rooftop_reunion_intro` | 5 | 0 | 492 | — |
| 1519 | `ch5_catering_rooftop_reunion_best` | 5 | 0 | 492 | — |
| 1520 | `ch5_catering_rooftop_reunion_ok` | 5 | 0 | 492 | — |
| 1521 | `ch5_catering_rooftop_reunion_off` | 5 | 0 | 492 | — |
| 1522 | `ch5_catering_game_watch_intro` | 5 | 0 | 492 | — |
| 1523 | `ch5_catering_game_watch_best` | 5 | 0 | 492 | — |
| 1524 | `ch5_catering_game_watch_ok` | 5 | 0 | 492 | — |
| 1525 | `ch5_catering_game_watch_off` | 5 | 0 | 492 | — |
| 1526 | `ch5_catering_repeat_intro` | 5 | 0 | 492 | — |
| 1527 | `ch5_catering_repeat_best` | 5 | 1 | 493 | 473 |
| 1528 | `ch5_catering_repeat_ok` | 5 | 0 | 493 | — |
| 1529 | `ch5_catering_repeat_off` | 5 | 0 | 493 | — |

### `data/dialogue/ch5_catering_origin.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1530 | `ch5_catering_business` | 5 | 0 | 493 | — |
| 1531 | `ch5_catering_business_recall` | 5 | 1 | 494 | 474 |

### `data/dialogue/ch5_dubai.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1532 | `ch5_dubai_letter` | 3 | 0 | 494 | — |
| 1533 | `ch5_dubai_letter_again` | 3 | 0 | 494 | — |
| 1534 | `ch5_dubai_letter_again_b` | 3 | 0 | 494 | — |
| 1535 | `ch5_dubai_go` | 3 | 1 | 495 | 475 |
| 1536 | `ch5_dubai_leave` | 3 | 0 | 495 | — |
| 1537 | `ch5_dubai_back` | 3 | 0 | 495 | — |
| 1538 | `ch5_dubai_arrival` | 3 | 0 | 495 | — |
| 1539 | `ch5_dubai_sheikh` | 3 | 0 | 495 | — |
| 1540 | `ch5_dubai_sheikh_b` | 3 | 0 | 495 | — |
| 1541 | `ch5_dubai_sheikh_c` | 3 | 0 | 495 | — |
| 1542 | `ch5_dubai_souq` | 3 | 0 | 495 | — |
| 1543 | `ch5_dubai_souq_b` | 3 | 1 | 496 | 476 |
| 1544 | `ch5_dubai_souq_c` | 3 | 0 | 496 | — |
| 1545 | `ch5_dubai_alley` | 3 | 0 | 496 | — |
| 1546 | `ch5_dubai_alley_b` | 3 | 0 | 496 | — |
| 1547 | `ch5_dubai_alley_c` | 3 | 0 | 496 | — |
| 1548 | `ch5_dubai_guest_rest` | 3 | 0 | 496 | — |
| 1549 | `ch5_dubai_taiyo` | 3 | 0 | 496 | — |
| 1550 | `ch5_dubai_taiyo_b` | 3 | 0 | 496 | — |
| 1551 | `ch5_dubai_taiyo_c` | 3 | 0 | 496 | — |
| 1552 | `ch5_dubai_camel_again` | 3 | 1 | 497 | 477 |
| 1553 | `ch5_dubai_camel_photo` | 3 | 0 | 497 | — |
| 1554 | `ch5_dubai_dunes_again` | 3 | 0 | 497 | — |
| 1555 | `ch5_dubai_camel_meet` | 3 | 0 | 497 | — |
| 1556 | `ch5_noor_meet` | 3 | 0 | 497 | — |
| 1557 | `ch5_noor_cafe_again` | 3 | 0 | 497 | — |
| 1558 | `ch5_noor_dunes_cheese` | 3 | 0 | 497 | — |
| 1559 | `ch5_noor_dunes_honey` | 3 | 0 | 497 | — |
| 1560 | `ch5_noor_lover_welcome` | 3 | 0 | 497 | — |
| 1561 | `ch5_noor_lover_night` | 3 | 2 | 499 | 478、479 |
| 1562 | `ch5_noor_lover_farewell` | 3 | 0 | 499 | — |
| 1563 | `ch5_noor_lover_again` | 3 | 0 | 499 | — |
| 1564 | `ch5_noor_cafe_4` | 3 | 1 | 500 | 480 |
| 1565 | `ch5_noor_sunset_first` | 5 | 0 | 500 | — |
| 1566 | `ch5_dubai_guest_rest_b` | 3 | 0 | 500 | — |
| 1567 | `ch5_dubai_guest_rest_c` | 3 | 0 | 500 | — |
| 1568 | `ch5_dubai_taiyo_d` | 3 | 0 | 500 | — |
| 1569 | `ch5_dubai_taiyo_e` | 3 | 0 | 500 | — |
| 1570 | `ch5_dubai_taiyo_f` | 5 | 0 | 500 | — |
| 1571 | `ch5_dubai_taiyo_g` | 3 | 0 | 500 | — |
| 1572 | `ch5_dubai_taiyo_h` | 3 | 0 | 500 | — |
| 1573 | `ch5_dubai_sheikh_d` | 3 | 0 | 500 | — |
| 1574 | `ch5_dubai_sheikh_e` | 3 | 1 | 501 | 481 |
| 1575 | `ch5_dubai_sheikh_f` | 3 | 0 | 501 | — |
| 1576 | `ch5_dubai_sheikh_g` | 3 | 0 | 501 | — |
| 1577 | `ch5_dubai_sheikh_h` | 3 | 0 | 501 | — |
| 1578 | `ch5_noor_cafe_chat_d` | 3 | 0 | 501 | — |
| 1579 | `ch5_noor_cafe_chat_e` | 3 | 1 | 502 | 482 |
| 1580 | `ch5_noor_cafe_chat_f` | 3 | 1 | 503 | 483 |
| 1581 | `ch5_noor_cafe_chat_g` | 3 | 1 | 504 | 484 |
| 1582 | `ch5_noor_cafe_chat_h` | 3 | 0 | 504 | — |
| 1583 | `ch5_noor_desk_chat` | 3 | 1 | 505 | 485 |
| 1584 | `ch5_noor_desk_chat_b` | 5 | 1 | 506 | 486 |
| 1585 | `ch5_noor_desk_chat_c` | 3 | 0 | 506 | — |

### `data/dialogue/ch5_main.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1586 | `ch5_tsumugi_interview` | 5 | 0 | 506 | — |
| 1587 | `ch5_tsumugi_first_day` | 5 | 0 | 506 | — |
| 1588 | `ch5_tsumugi_lessons` | 5 | 0 | 506 | — |
| 1589 | `ch5_tsumugi_cough` | 3 | 3 | 509 | 487、488、489 |
| 1590 | `ch5_tsumugi_doctor` | 3 | 1 | 510 | 490 |
| 1591 | `ch5_tsumugi_look_first` | 3 | 1 | 511 | 491 |
| 1592 | `ch5_tsumugi_full_house` | 3 | 0 | 511 | — |
| 1593 | `ch5_tsumugi_third` | 3 | 0 | 511 | — |
| 1594 | `ch5_shop_hands` | 5 | 0 | 511 | — |
| 1595 | `ch5_opening` | 5 | 3 | 514 | 492、493、494 |
| 1596 | `ch5_timeout` | 3 | 0 | 514 | — |
| 1597 | `ch5_unrecorded_day` | 3 | 1 | 515 | 495 |
| 1598 | `ch5_copy_first_cup` | 3 | 2 | 517 | 496、497 |
| 1599 | `ch5_relationship_before_second_cup` | 3 | 0 | 517 | — |
| 1600 | `ch5_second_cup_result` | 3 | 0 | 517 | — |
| 1601 | `ch5_second_cup_defeat` | 3 | 1 | 518 | 498 |
| 1602 | `ch5_doctor_after_match` | 3 | 0 | 518 | — |
| 1603 | `ch5_doctor_after_match_loss` | 3 | 1 | 519 | 499 |
| 1604 | `ch5_doctor_after_match_loss_close` | 3 | 1 | 520 | 500 |
| 1605 | `ch5_doctor_after_match_tie` | 3 | 0 | 520 | — |
| 1606 | `ch5_sensu_after_match` | 3 | 0 | 520 | — |
| 1607 | `ch5_doctor_cocreation` | 3 | 3 | 523 | 501、502、503 |
| 1608 | `ch5_return_to_tonari` | 3 | 0 | 523 | — |
| 1609 | `ch5_bridge_after_return` | 3 | 0 | 523 | — |
| 1610 | `ch5_free_tonari_practice` | 3 | 0 | 523 | — |
| 1611 | `ch5_free_mashiro_visit` | 5 | 0 | 523 | — |
| 1612 | `ch5_free_mashiro_visit_lover` | 3 | 0 | 523 | — |
| 1613 | `ch5_free_mashiro_visit_lover_memory` | 3 | 0 | 523 | — |
| 1614 | `ch5_free_first_visitor` | 3 | 0 | 523 | — |
| 1615 | `ch5_free_eden_adam` | 3 | 0 | 523 | — |
| 1616 | `ch5_wang_tonari_visit` | 3 | 2 | 525 | 504、505 |
| 1617 | `ch5_second_cup_result_afterglow` | 3 | 0 | 525 | — |
| 1618 | `ch5_schedule_contact` | 3 | 1 | 526 | 506 |
| 1619 | `ch5_lab_intro` | 3 | 0 | 526 | — |
| 1620 | `ch5_lab_challenge` | 3 | 0 | 526 | — |
| 1621 | `ch5_deadline` | 3 | 0 | 526 | — |
| 1622 | `ch5_match_day_arrival` | 3 | 1 | 527 | 507 |
| 1623 | `ch5_prep_trial_heat` | 3 | 1 | 528 | 508 |
| 1624 | `ch5_prep_trial_pack` | 3 | 0 | 528 | — |
| 1625 | `ch5_prep_trial_aroma` | 3 | 0 | 528 | — |
| 1626 | `ch5_prep_adjust_heat` | 3 | 0 | 528 | — |
| 1627 | `ch5_prep_adjust_pack` | 3 | 0 | 528 | — |
| 1628 | `ch5_prep_adjust_aroma` | 3 | 0 | 528 | — |
| 1629 | `ch5_prep_keep` | 3 | 0 | 528 | — |
| 1630 | `ch5_prep_recall_heat_adjusted` | 3 | 0 | 528 | — |
| 1631 | `ch5_prep_recall_heat_kept` | 3 | 0 | 528 | — |
| 1632 | `ch5_prep_recall_pack_adjusted` | 3 | 0 | 528 | — |
| 1633 | `ch5_prep_recall_pack_kept` | 3 | 0 | 528 | — |
| 1634 | `ch5_prep_recall_aroma_adjusted` | 3 | 0 | 528 | — |
| 1635 | `ch5_prep_recall_aroma_kept` | 3 | 0 | 528 | — |
| 1636 | `ch5_prep_answer_heat_adjusted` | 3 | 0 | 528 | — |
| 1637 | `ch5_prep_answer_heat_kept` | 3 | 0 | 528 | — |
| 1638 | `ch5_prep_answer_pack_adjusted` | 3 | 0 | 528 | — |
| 1639 | `ch5_prep_answer_pack_kept` | 3 | 0 | 528 | — |
| 1640 | `ch5_prep_answer_aroma_adjusted` | 3 | 0 | 528 | — |
| 1641 | `ch5_prep_answer_aroma_kept` | 3 | 0 | 528 | — |
| 1642 | `ch5_sumi_trial_intro` | 3 | 1 | 529 | 509 |
| 1643 | `ch5_sumi_trial_great` | 3 | 0 | 529 | — |
| 1644 | `ch5_sumi_trial_holes` | 3 | 0 | 529 | — |
| 1645 | `ch5_sumi_trial_heat` | 3 | 0 | 529 | — |
| 1646 | `ch5_sumi_trial_steam` | 3 | 0 | 529 | — |
| 1647 | `ch5_sumi_trial_pull` | 3 | 0 | 529 | — |
| 1648 | `ch5_sumi_trial_failed` | 3 | 0 | 529 | — |
| 1649 | `ch5_sumi_trial_recall_great` | 3 | 0 | 529 | — |
| 1650 | `ch5_sumi_trial_recall_holes` | 3 | 0 | 529 | — |
| 1651 | `ch5_sumi_trial_recall_heat` | 3 | 1 | 530 | 510 |
| 1652 | `ch5_sumi_trial_recall_steam` | 3 | 1 | 531 | 511 |
| 1653 | `ch5_sumi_trial_recall_pull` | 3 | 0 | 531 | — |
| 1654 | `ch5_sumi_trial_recall_failed` | 3 | 0 | 531 | — |
| 1655 | `ch5_tsumugi_serving` | 3 | 0 | 531 | — |
| 1656 | `ch5_tsumugi_makes_for_hajime` | 3 | 0 | 531 | — |
| 1657 | `ch5_tsumugi_busy_night` | 3 | 0 | 531 | — |
| 1658 | `ch5_tsumugi_little_notes` | 3 | 0 | 531 | — |
| 1659 | `ch5_tsumugi_counsel` | 5 | 1 | 532 | 512 |
| 1660 | `ch5_tsumugi_menu_board` | 3 | 0 | 532 | — |

### `data/dialogue/ch5_noor_calls.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1661 | `ch5_noor_call_morning` | 3 | 0 | 532 | — |
| 1662 | `ch5_noor_call_dusk` | 5 | 1 | 533 | 513 |
| 1663 | `ch5_noor_call_father_cup` | 3 | 0 | 533 | — |
| 1664 | `ch5_noor_call_toast` | 3 | 0 | 533 | — |
| 1665 | `ch5_noor_pick_filling` | 3 | 0 | 533 | — |
| 1666 | `ch5_noor_pick_cheese` | 3 | 0 | 533 | — |
| 1667 | `ch5_noor_pick_honey` | 3 | 0 | 533 | — |
| 1668 | `ch5_noor_call_wind` | 3 | 0 | 533 | — |
| 1669 | `ch5_noor_call_window` | 3 | 0 | 533 | — |
| 1670 | `ch5_noor_call_tea` | 3 | 0 | 533 | — |

### `data/dialogue/ch5_party.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1671 | `ch5_party_open` | 5 | 0 | 533 | — |
| 1672 | `ch5_party_seat_ask` | 3 | 0 | 533 | — |
| 1673 | `ch5_party_seat_sumi` | 3 | 0 | 533 | — |
| 1674 | `ch5_party_seat_friend` | 3 | 0 | 533 | — |
| 1675 | `ch5_party_seat_lover` | 3 | 0 | 533 | — |
| 1676 | `ch5_party_seat_away` | 3 | 0 | 533 | — |
| 1677 | `ch5_party_noor_call` | 3 | 0 | 533 | — |
| 1678 | `ch5_party_trigger_sumi` | 3 | 0 | 533 | — |
| 1679 | `ch5_party_trigger_friend` | 3 | 0 | 533 | — |
| 1680 | `ch5_party_trigger_minto` | 3 | 0 | 533 | — |
| 1681 | `ch5_party_trigger_tsumugi` | 3 | 0 | 533 | — |
| 1682 | `ch5_party_trigger_rio` | 3 | 0 | 533 | — |
| 1683 | `ch5_party_trigger_ageha` | 3 | 0 | 533 | — |
| 1684 | `ch5_party_trigger_mashiro` | 3 | 0 | 533 | — |
| 1685 | `ch5_party_trigger_samechan` | 3 | 0 | 533 | — |
| 1686 | `ch5_party_trigger_hiyori` | 3 | 0 | 533 | — |
| 1687 | `ch5_party_shuraba_open` | 3 | 3 | 536 | 514、515、516 |
| 1688 | `ch5_party_shuraba_close` | 3 | 1 | 537 | 517 |
| 1689 | `ch5_party_close` | 3 | 0 | 537 | — |

### `data/dialogue/ch5_shops.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1690 | `ch5_naru_shop` | 5 | 0 | 537 | — |
| 1691 | `ch5_naru_shop_b` | 5 | 0 | 537 | — |
| 1692 | `ch5_naru_shop_c` | 5 | 0 | 537 | — |
| 1693 | `ch5_c_station` | 5 | 0 | 537 | — |
| 1694 | `ch5_c_station_b` | 5 | 0 | 537 | — |
| 1695 | `ch5_c_station_c` | 5 | 2 | 539 | 518、519 |
| 1696 | `ch5_minto_shop` | 5 | 0 | 539 | — |
| 1697 | `ch5_minto_shop_b` | 5 | 0 | 539 | — |
| 1698 | `ch5_minto_shop_c` | 5 | 0 | 539 | — |
| 1699 | `ch5_samechan_shop` | 5 | 0 | 539 | — |
| 1700 | `ch5_samechan_shop_b` | 5 | 0 | 539 | — |
| 1701 | `ch5_samechan_shop_c` | 3 | 0 | 539 | — |
| 1702 | `ch5_ageha_shop` | 3 | 2 | 541 | 520、521 |
| 1703 | `ch5_ageha_shop_b` | 3 | 1 | 542 | 522 |
| 1704 | `ch5_ageha_shop_c` | 3 | 2 | 544 | 523、524 |
| 1705 | `ch5_ageha_first_lesson` | 3 | 0 | 544 | — |
| 1706 | `ch5_ageha_bond_question` | 3 | 0 | 544 | — |
| 1707 | `ch5_ageha_lover_two_hands` | 3 | 1 | 545 | 525 |
| 1708 | `ch5_ageha_lover_closing` | 3 | 1 | 546 | 526 |
| 1709 | `ch5_adam_shop` | 3 | 0 | 546 | — |
| 1710 | `ch5_kuraudo_next_live` | 3 | 0 | 546 | — |
| 1711 | `ch5_kuraudo_shop` | 3 | 1 | 547 | 527 |
| 1712 | `ch5_rio_shop` | 3 | 1 | 548 | 528 |
| 1713 | `ch5_rio_shop_b` | 3 | 0 | 548 | — |
| 1714 | `ch5_rio_shop_c` | 3 | 0 | 548 | — |
| 1715 | `ch5_rio_naru_tea` | 3 | 0 | 548 | — |
| 1716 | `ch5_rio_naru_order` | 3 | 0 | 548 | — |
| 1717 | `ch5_naru_shop_d` | 3 | 0 | 548 | — |
| 1718 | `ch5_naru_shop_e` | 3 | 0 | 548 | — |
| 1719 | `ch5_naru_shop_f` | 3 | 0 | 548 | — |
| 1720 | `ch5_naru_shop_g` | 3 | 0 | 548 | — |
| 1721 | `ch5_naru_shop_h` | 3 | 1 | 549 | 529 |
| 1722 | `ch5_minto_shop_d` | 3 | 1 | 550 | 530 |
| 1723 | `ch5_minto_shop_e` | 3 | 0 | 550 | — |
| 1724 | `ch5_minto_shop_f` | 3 | 1 | 551 | 531 |
| 1725 | `ch5_minto_shop_g` | 3 | 0 | 551 | — |
| 1726 | `ch5_minto_shop_h` | 3 | 0 | 551 | — |
| 1727 | `ch5_rio_shop_d` | 3 | 0 | 551 | — |
| 1728 | `ch5_rio_shop_e` | 3 | 1 | 552 | 532 |
| 1729 | `ch5_rio_shop_f` | 3 | 0 | 552 | — |
| 1730 | `ch5_rio_shop_g` | 3 | 0 | 552 | — |
| 1731 | `ch5_rio_shop_h` | 3 | 0 | 552 | — |
| 1732 | `ch5_samechan_shop_d` | 3 | 1 | 553 | 533 |
| 1733 | `ch5_samechan_shop_e` | 3 | 0 | 553 | — |
| 1734 | `ch5_samechan_shop_f` | 3 | 0 | 553 | — |
| 1735 | `ch5_samechan_shop_g` | 3 | 0 | 553 | — |
| 1736 | `ch5_samechan_shop_h` | 3 | 1 | 554 | 534 |
| 1737 | `ch5_ageha_shop_d` | 3 | 2 | 556 | 535、536 |
| 1738 | `ch5_ageha_shop_e` | 3 | 2 | 558 | 537、538 |
| 1739 | `ch5_ageha_shop_f` | 3 | 2 | 560 | 539、540 |
| 1740 | `ch5_ageha_shop_g` | 3 | 3 | 563 | 541、542、543 |
| 1741 | `ch5_ageha_shop_h` | 3 | 1 | 564 | 544 |
| 1742 | `ch5_adam_repeat` | 3 | 1 | 565 | 545 |
| 1743 | `ch5_adam_repeat_b` | 3 | 0 | 565 | — |
| 1744 | `ch5_adam_repeat_c` | 3 | 0 | 565 | — |
| 1745 | `ch5_adam_repeat_d` | 3 | 0 | 565 | — |
| 1746 | `ch5_adam_repeat_e` | 3 | 0 | 565 | — |
| 1747 | `ch5_adam_repeat_f` | 3 | 1 | 566 | 546 |
| 1748 | `ch5_adam_repeat_g` | 3 | 0 | 566 | — |
| 1749 | `ch5_adam_repeat_h` | 3 | 0 | 566 | — |
| 1750 | `ch5_kumicho_repeat` | 3 | 0 | 566 | — |
| 1751 | `ch5_kumicho_repeat_b` | 3 | 1 | 567 | 547 |
| 1752 | `ch5_kumicho_repeat_c` | 3 | 0 | 567 | — |
| 1753 | `ch5_kumicho_repeat_d` | 3 | 0 | 567 | — |
| 1754 | `ch5_kumicho_repeat_e` | 3 | 1 | 568 | 548 |
| 1755 | `ch5_kumicho_repeat_f` | 3 | 0 | 568 | — |
| 1756 | `ch5_kumicho_repeat_g` | 3 | 1 | 569 | 549 |
| 1757 | `ch5_kumicho_repeat_h` | 3 | 1 | 570 | 550 |
| 1758 | `ch5_kuraudo_repeat` | 3 | 0 | 570 | — |
| 1759 | `ch5_kuraudo_repeat_b` | 3 | 0 | 570 | — |
| 1760 | `ch5_kuraudo_repeat_c` | 3 | 0 | 570 | — |
| 1761 | `ch5_kuraudo_repeat_d` | 3 | 0 | 570 | — |
| 1762 | `ch5_kuraudo_repeat_e` | 3 | 0 | 570 | — |
| 1763 | `ch5_kuraudo_repeat_f` | 3 | 0 | 570 | — |
| 1764 | `ch5_kuraudo_repeat_g` | 3 | 0 | 570 | — |
| 1765 | `ch5_kuraudo_repeat_h` | 3 | 1 | 571 | 551 |
| 1766 | `ch5_tsumugi_oshi` | 3 | 2 | 573 | 552、553 |
| 1767 | `ch5_tonari_tsumugi` | 3 | 0 | 573 | — |
| 1768 | `ch5_tonari_tsumugi_b` | 3 | 0 | 573 | — |
| 1769 | `ch5_tonari_tsumugi_c` | 3 | 1 | 574 | 554 |
| 1770 | `ch5_tonari_tsumugi_d` | 3 | 0 | 574 | — |
| 1771 | `ch5_tonari_tsumugi_e` | 3 | 0 | 574 | — |
| 1772 | `ch5_tonari_tsumugi_f` | 3 | 1 | 575 | 555 |
| 1773 | `ch5_tonari_tsumugi_g` | 3 | 0 | 575 | — |
| 1774 | `ch5_tonari_tsumugi_h` | 3 | 0 | 575 | — |
| 1775 | `ch5_tonari_sumi` | 3 | 2 | 577 | 556、557 |
| 1776 | `ch5_tonari_sumi_b` | 3 | 1 | 578 | 558 |
| 1777 | `ch5_tonari_sumi_c` | 3 | 0 | 578 | — |
| 1778 | `ch5_tonari_sumi_d` | 3 | 0 | 578 | — |
| 1779 | `ch5_tonari_sumi_e` | 3 | 1 | 579 | 559 |
| 1780 | `ch5_tonari_sumi_f` | 3 | 1 | 580 | 560 |
| 1781 | `ch5_tonari_sumi_g` | 3 | 1 | 581 | 561 |
| 1782 | `ch5_tonari_sumi_h` | 3 | 1 | 582 | 562 |
| 1783 | `ch5_tonari_master_hookah` | 3 | 0 | 582 | — |
| 1784 | `ch5_tonari_master_hookah_b` | 3 | 0 | 582 | — |
| 1785 | `ch5_tonari_master_hookah_c` | 3 | 1 | 583 | 563 |
| 1786 | `ch5_tonari_master_hookah_d` | 3 | 1 | 584 | 564 |
| 1787 | `ch5_tonari_master_hookah_e` | 3 | 1 | 585 | 565 |
| 1788 | `ch5_tonari_master_hookah_f` | 3 | 1 | 586 | 566 |
| 1789 | `ch5_tonari_master_hookah_g` | 3 | 1 | 587 | 567 |
| 1790 | `ch5_tonari_master_hookah_h` | 3 | 1 | 588 | 568 |
| 1791 | `ch5_naru_bond_finale` | 3 | 1 | 589 | 569 |
| 1792 | `ch5_kumicho_bond_finale` | 3 | 0 | 589 | — |
| 1793 | `ch5_kuraudo_bond_finale` | 3 | 0 | 589 | — |
| 1794 | `ch5_phone_master_hookah_1` | 3 | 0 | 589 | — |
| 1795 | `ch5_phone_master_hookah_2` | 3 | 0 | 589 | — |
| 1796 | `ch5_phone_master_hookah_3` | 3 | 0 | 589 | — |
| 1797 | `ch5_phone_master_hookah_4` | 3 | 0 | 589 | — |
| 1798 | `ch5_phone_master_hookah_5` | 3 | 0 | 589 | — |

### `data/dialogue/ch5_tokyo.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1799 | `ch5_tokyo_van_first` | 5 | 0 | 589 | — |
| 1800 | `ch5_tokyo_go` | 5 | 0 | 589 | — |
| 1801 | `ch5_tokyo_back` | 5 | 1 | 590 | 570 |
| 1802 | `ch5_tokyo_arrival` | 5 | 0 | 590 | — |
| 1803 | `ch5_tokyo_breakfast` | 5 | 1 | 591 | 571 |
| 1804 | `ch5_tokyo_mukai_help` | 5 | 0 | 591 | — |
| 1805 | `ch5_tokyo_mukai_help_b` | 5 | 0 | 591 | — |
| 1806 | `ch5_tokyo_mukai_help_c` | 5 | 0 | 591 | — |
| 1807 | `ch5_tokyo_steve` | 5 | 1 | 592 | 572 |
| 1808 | `ch5_tokyo_steve_b` | 5 | 0 | 592 | — |
| 1809 | `ch5_tokyo_steve_c` | 5 | 0 | 592 | — |
| 1810 | `ch5_steve_bond_finale` | 5 | 0 | 592 | — |
| 1811 | `ch5_tokyo_volk` | 5 | 1 | 593 | 573 |
| 1812 | `ch5_tokyo_volk_b` | 5 | 1 | 594 | 574 |
| 1813 | `ch5_tokyo_volk_c` | 5 | 0 | 594 | — |
| 1814 | `ch5_tokyo_saku` | 5 | 0 | 594 | — |
| 1815 | `ch5_tokyo_ayatori_b` | 5 | 0 | 594 | — |
| 1816 | `ch5_tokyo_ayatori_c` | 5 | 2 | 596 | 575、576 |
| 1817 | `ch5_volk_bond_finale` | 5 | 0 | 596 | — |
| 1818 | `ch5_tokyo_park_day` | 5 | 0 | 596 | — |
| 1819 | `ch5_tokyo_attic_rest` | 5 | 0 | 596 | — |
| 1820 | `ch5_tokyo_gym_day` | 5 | 1 | 597 | 577 |
| 1821 | `ch5_tokyo_gym_night` | 5 | 1 | 598 | 578 |
| 1822 | `ch5_tokyo_attic_rest_b` | 5 | 1 | 599 | 579 |
| 1823 | `ch5_tokyo_attic_rest_c` | 5 | 1 | 600 | 580 |
| 1824 | `ch5_tokyo_saku_d` | 5 | 1 | 601 | 581 |
| 1825 | `ch5_tokyo_saku_e` | 5 | 0 | 601 | — |
| 1826 | `ch5_tokyo_saku_f` | 5 | 0 | 601 | — |
| 1827 | `ch5_tokyo_saku_g` | 5 | 0 | 601 | — |
| 1828 | `ch5_tokyo_saku_h` | 5 | 0 | 601 | — |
| 1829 | `ch5_tokyo_steve_d` | 5 | 0 | 601 | — |
| 1830 | `ch5_tokyo_steve_e` | 5 | 0 | 601 | — |
| 1831 | `ch5_tokyo_steve_f` | 5 | 0 | 601 | — |
| 1832 | `ch5_tokyo_steve_g` | 5 | 0 | 601 | — |
| 1833 | `ch5_tokyo_steve_h` | 5 | 0 | 601 | — |
| 1834 | `ch5_tokyo_volk_d` | 5 | 1 | 602 | 582 |
| 1835 | `ch5_tokyo_volk_e` | 3 | 0 | 602 | — |
| 1836 | `ch5_tokyo_volk_f` | 3 | 1 | 603 | 583 |
| 1837 | `ch5_tokyo_volk_g` | 3 | 0 | 603 | — |
| 1838 | `ch5_tokyo_volk_h` | 3 | 0 | 603 | — |
| 1839 | `ch5_tokyo_mashiro` | 3 | 0 | 603 | — |
| 1840 | `ch5_tokyo_mashiro_b` | 3 | 1 | 604 | 584 |
| 1841 | `ch5_tokyo_mashiro_c` | 3 | 0 | 604 | — |
| 1842 | `ch5_tokyo_mashiro_d` | 3 | 0 | 604 | — |
| 1843 | `ch5_tokyo_mashiro_e` | 3 | 0 | 604 | — |
| 1844 | `ch5_tokyo_mashiro_f` | 3 | 1 | 605 | 585 |
| 1845 | `ch5_tokyo_mashiro_g` | 3 | 0 | 605 | — |
| 1846 | `ch5_tokyo_mashiro_h` | 3 | 0 | 605 | — |
| 1847 | `ch5_ayatori_bond_finale` | 3 | 1 | 606 | 586 |

### `data/dialogue/chapter_poems.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1848 | `poem_ch1` | 5 | 0 | 606 | — |
| 1849 | `poem_ch2` | 5 | 0 | 606 | — |
| 1850 | `poem_ch3` | 5 | 0 | 606 | — |
| 1851 | `poem_ch4` | 5 | 0 | 606 | — |
| 1852 | `poem_ch5` | 5 | 0 | 606 | — |

### `data/dialogue/ending.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1853 | `ending_start` | 5 | 0 | 606 | — |
| 1854 | `ending_normal` | 5 | 0 | 606 | — |
| 1855 | `ending_relationship_pending` | 5 | 0 | 606 | — |
| 1856 | `epilogue_minto` | 5 | 1 | 607 | 587 |
| 1857 | `epilogue_tsumugi` | 5 | 0 | 607 | — |
| 1858 | `epilogue_ageha` | 5 | 0 | 607 | — |
| 1859 | `epilogue_mashiro` | 5 | 0 | 607 | — |
| 1860 | `epilogue_rio` | 5 | 0 | 607 | — |
| 1861 | `epilogue_samechan` | 5 | 0 | 607 | — |
| 1862 | `epilogue_hiyori` | 5 | 0 | 607 | — |
| 1863 | `epilogue_noor` | 5 | 0 | 607 | — |
| 1864 | `ending_daily_smoke` | 5 | 2 | 609 | 588、589 |
| 1865 | `ending_salaryman_name` | 5 | 1 | 610 | 590 |
| 1866 | `ending_ten_years` | 5 | 3 | 613 | 591、592、593 |
| 1867 | `ending_ten_years_rio` | 5 | 0 | 613 | — |
| 1868 | `ending_ten_years_ageha` | 5 | 0 | 613 | — |
| 1869 | `ending_ten_years_samechan` | 5 | 0 | 613 | — |
| 1870 | `ending_ten_years_hiyori` | 5 | 0 | 613 | — |
| 1871 | `ending_ten_years_mashiro` | 5 | 0 | 613 | — |
| 1872 | `ending_ten_years_noor` | 5 | 0 | 613 | — |
| 1873 | `ending_ten_years_tsumugi_extra` | 5 | 0 | 613 | — |
| 1874 | `ending_ten_years_minto_extra` | 5 | 0 | 613 | — |

### `data/dialogue/growth_lessons.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1875 | `baito_minto_calling` | 3 | 1 | 614 | 641 |
| 1876 | `lesson_minto_calling` | 3 | 1 | 615 | 642 |
| 1877 | `lesson_adam_single` | 3 | 1 | 616 | 643 |
| 1878 | `lesson_naru_watch` | 3 | 2 | 618 | 644、645 |
| 1879 | `lesson_tsumugi_lavender` | 3 | 0 | 618 | — |
| 1880 | `lesson_sumi_four` | 5 | 1 | 619 | 646 |
| 1881 | `lesson_sumi_cardamom` | 3 | 0 | 619 | — |
| 1882 | `lesson_kuraudo_layers` | 3 | 0 | 619 | — |
| 1883 | `lesson_ageha_zuboo` | 3 | 4 | 623 | 647、648、649、650 |
| 1884 | `lesson_kumicho_zero` | 3 | 0 | 623 | — |
| 1885 | `lesson_samechan_shark` | 3 | 0 | 623 | — |
| 1886 | `lesson_rio_blueberry` | 3 | 1 | 624 | 651 |
| 1887 | `lesson_hiyori_genki` | 3 | 0 | 624 | — |
| 1888 | `lesson_mashiro_blacktea` | 3 | 0 | 624 | — |
| 1889 | `lesson_ayatori_blank` | 3 | 0 | 624 | — |
| 1890 | `lesson_steve_pizza` | 3 | 1 | 625 | 652 |
| 1891 | `lesson_volk_precision` | 5 | 0 | 625 | — |
| 1892 | `lesson_sheikh_grape` | 3 | 0 | 625 | — |
| 1893 | `lesson_da_silva_festa` | 3 | 0 | 625 | — |
| 1894 | `lesson_master_hookah_dragon` | 3 | 0 | 625 | — |
| 1895 | `lesson_dr_charcoal_hmd` | 3 | 1 | 626 | 653 |

### `data/dialogue/growth_reflection.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1896 | `reflect_kannon` | 3 | 0 | 626 | — |
| 1897 | `reflect_tokyo_shrine` | 3 | 0 | 626 | — |
| 1898 | `reflect_dubai_mosque` | 3 | 0 | 626 | — |
| 1899 | `reflect_dubai_waterside` | 3 | 0 | 626 | — |
| 1900 | `reflect_inn_window` | 3 | 1 | 627 | 654 |
| 1901 | `reflect_eve` | 3 | 0 | 627 | — |
| 1902 | `reflect_eve_home` | 3 | 0 | 627 | — |
| 1903 | `reflect_eve_slept` | 3 | 0 | 627 | — |

### `data/dialogue/noor.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1904 | `ch4_noor_story_seat_edge` | 3 | 1 | 628 | 594 |
| 1905 | `ch4_noor_story_second_cup` | 3 | 0 | 628 | — |
| 1906 | `ch4_noor_story_map_corner` | 3 | 2 | 630 | 595、596 |
| 1907 | `ch4_noor_story_water_glass` | 3 | 0 | 630 | — |
| 1908 | `ch4_noor_story_tray_order` | 3 | 1 | 631 | 597 |
| 1909 | `ch4_noor_story_quiet_counter` | 3 | 1 | 632 | 598 |
| 1910 | `ch4_noor_story_empty_chair` | 3 | 0 | 632 | — |
| 1911 | `ch4_noor_story_board_angle` | 3 | 0 | 632 | — |
| 1912 | `ch4_noor_story_pencil_line` | 3 | 0 | 632 | — |
| 1913 | `ch4_noor_story_waiting_wind` | 3 | 0 | 632 | — |
| 1914 | `ch4_noor_story_pinky_gap` | 3 | 1 | 633 | 599 |
| 1915 | `ch4_noor_story_father_seat` | 3 | 1 | 634 | 600 |
| 1916 | `ch4_noor_story_return_mark` | 3 | 1 | 635 | 601 |
| 1917 | `ch4_noor_story_table_edge` | 3 | 0 | 635 | — |
| 1918 | `ch4_noor_story_unsaid_question` | 3 | 0 | 635 | — |
| 1919 | `ch4_noor_story_doorway` | 3 | 0 | 635 | — |
| 1920 | `ch4_noor_faris_seat` | 3 | 2 | 637 | 602、603 |
| 1921 | `ch4_noor_faris_seat_again` | 3 | 1 | 638 | 604 |

### `data/dialogue/sheikh_bond.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1922 | `ch5_sheikh_bond_1` | 3 | 0 | 638 | — |
| 1923 | `ch5_sheikh_bond_2` | 3 | 1 | 639 | 605 |
| 1924 | `ch5_sheikh_bond_3` | 3 | 0 | 639 | — |
| 1925 | `ch5_sheikh_bond_4` | 3 | 1 | 640 | 606 |
| 1926 | `ch5_sheikh_bond_5` | 3 | 1 | 641 | 607 |
| 1927 | `ch5_sheikh_bond_finale` | 3 | 1 | 642 | 608 |
| 1928 | `ch5_dubai_letter_bond_1` | 3 | 0 | 642 | — |
| 1929 | `ch5_dubai_letter_bond_2` | 3 | 0 | 642 | — |
| 1930 | `ch5_dubai_letter_bond_3` | 3 | 1 | 643 | 609 |
| 1931 | `ch5_sheikh_framed_reply` | 3 | 0 | 643 | — |

### `data/dialogue/taiyo_bond.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1932 | `ch4_festa_bond_1` | 3 | 1 | 644 | 610 |
| 1933 | `ch4_festa_bond_2` | 3 | 0 | 644 | — |
| 1934 | `ch4_festa_bond_3` | 3 | 0 | 644 | — |
| 1935 | `ch5_taiyo_bond_4` | 3 | 1 | 645 | 611 |
| 1936 | `ch5_taiyo_bond_5` | 3 | 2 | 647 | 612、613 |
| 1937 | `ch5_taiyo_bond_6` | 3 | 0 | 647 | — |
| 1938 | `ch5_taiyo_bond_finale` | 3 | 1 | 648 | 614 |

### `data/dialogue/tournament_craft.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 1939 | `tournament_craft_opening_1` | 3 | 1 | 649 | 615 |
| 1940 | `tournament_craft_opening_2` | 3 | 0 | 649 | — |
| 1941 | `tournament_craft_packed_intro` | 3 | 0 | 649 | — |
| 1942 | `tournament_craft_pack_fluffy` | 3 | 0 | 649 | — |
| 1943 | `tournament_craft_pack_normal` | 3 | 0 | 649 | — |
| 1944 | `tournament_craft_pack_firm` | 3 | 0 | 649 | — |
| 1945 | `tournament_craft_mix_single` | 3 | 0 | 649 | — |
| 1946 | `tournament_craft_mix_blend` | 3 | 0 | 649 | — |
| 1947 | `tournament_craft_packed_end` | 3 | 0 | 649 | — |
| 1948 | `tournament_craft_waiting_1` | 3 | 1 | 650 | 616 |
| 1949 | `tournament_craft_waiting_2` | 3 | 1 | 651 | 617 |
| 1950 | `tournament_craft_crowd_0` | 3 | 0 | 651 | — |
| 1951 | `tournament_craft_crowd_1` | 3 | 0 | 651 | — |
| 1952 | `tournament_craft_crowd_2` | 3 | 0 | 651 | — |
| 1953 | `tournament_craft_tasting_intro` | 3 | 1 | 652 | 618 |
| 1954 | `tournament_craft_aroma_good` | 3 | 0 | 652 | — |
| 1955 | `tournament_craft_aroma_work` | 3 | 0 | 652 | — |
| 1956 | `tournament_craft_serve_good` | 3 | 1 | 653 | 619 |
| 1957 | `tournament_craft_serve_hot` | 3 | 0 | 653 | — |
| 1958 | `tournament_craft_serve_cold` | 3 | 0 | 653 | — |
| 1959 | `tournament_craft_care_steady` | 3 | 0 | 653 | — |
| 1960 | `tournament_craft_care_recovered` | 3 | 0 | 653 | — |
| 1961 | `tournament_craft_care_hot` | 3 | 0 | 653 | — |
| 1962 | `tournament_craft_care_cold` | 3 | 0 | 653 | — |
| 1963 | `tournament_craft_care_incomplete` | 3 | 1 | 654 | 620 |
| 1964 | `tournament_craft_tasting_end` | 3 | 0 | 654 | — |
| 1965 | `tournament_craft_aroma_unknown` | 3 | 0 | 654 | — |
| 1966 | `tournament_craft_opening_3` | 3 | 0 | 654 | — |
| 1967 | `tournament_craft_waiting_3` | 3 | 0 | 654 | — |
| 1968 | `tournament_craft_mix_single_3` | 3 | 0 | 654 | — |
| 1969 | `tournament_craft_mix_blend_3` | 3 | 0 | 654 | — |
| 1970 | `tournament_craft_crowd_2_3` | 3 | 0 | 654 | — |
| 1971 | `tournament_craft_aroma_good_3` | 3 | 0 | 654 | — |
| 1972 | `tournament_craft_aroma_work_3` | 3 | 0 | 654 | — |
| 1973 | `tournament_craft_aroma_unknown_3` | 3 | 0 | 654 | — |
| 1974 | `tournament_craft_interlude1_1` | 3 | 0 | 654 | — |
| 1975 | `tournament_craft_interlude2_1` | 3 | 0 | 654 | — |
| 1976 | `tournament_craft_interlude3_1` | 3 | 0 | 654 | — |
| 1977 | `tournament_craft_interlude1_2_ageha_first` | 3 | 0 | 654 | — |
| 1978 | `tournament_craft_interlude1_2_ageha_second` | 3 | 0 | 654 | — |
| 1979 | `tournament_craft_interlude1_2_ageha_none` | 3 | 0 | 654 | — |
| 1980 | `tournament_craft_interlude1_2_ageha_zero` | 3 | 0 | 654 | — |
| 1981 | `tournament_craft_interlude1_2_ageha_unknown` | 3 | 0 | 654 | — |
| 1982 | `tournament_craft_interlude1_2_mid` | 3 | 0 | 654 | — |
| 1983 | `tournament_craft_interlude1_2_hajime_good` | 3 | 0 | 654 | — |
| 1984 | `tournament_craft_interlude1_2_hajime_work` | 3 | 0 | 654 | — |
| 1985 | `tournament_craft_interlude1_2_hajime_hot` | 3 | 0 | 654 | — |
| 1986 | `tournament_craft_interlude1_2_hajime_cold` | 3 | 0 | 654 | — |
| 1987 | `tournament_craft_interlude2_2` | 3 | 2 | 656 | 621、622 |
| 1988 | `tournament_craft_interlude_pull_2` | 3 | 0 | 656 | — |
| 1989 | `tournament_craft_interlude3_2` | 3 | 0 | 656 | — |
| 1990 | `tournament_craft_interlude1_3` | 3 | 0 | 656 | — |
| 1991 | `tournament_craft_interlude2_3` | 3 | 0 | 656 | — |
| 1992 | `tournament_craft_roundend_2_served` | 3 | 1 | 657 | 623 |
| 1993 | `tournament_craft_roundend_2_care1` | 3 | 0 | 657 | — |
| 1994 | `tournament_craft_roundend_2_care2` | 3 | 1 | 658 | 624 |
| 1995 | `tournament_craft_opening_4` | 3 | 0 | 658 | — |
| 1996 | `tournament_craft_packed_intro_4` | 3 | 0 | 658 | — |
| 1997 | `tournament_craft_pack_fluffy_4` | 3 | 0 | 658 | — |
| 1998 | `tournament_craft_pack_normal_4` | 3 | 0 | 658 | — |
| 1999 | `tournament_craft_pack_firm_4` | 3 | 0 | 658 | — |
| 2000 | `tournament_craft_waiting_4` | 3 | 0 | 658 | — |
| 2001 | `tournament_craft_interlude1_4_lead` | 3 | 0 | 658 | — |
| 2002 | `tournament_craft_interlude1_4_chase` | 3 | 0 | 658 | — |
| 2003 | `tournament_craft_interlude1_4_naru` | 3 | 0 | 658 | — |
| 2004 | `tournament_craft_interlude1_4_naru_tie` | 3 | 1 | 659 | 625 |
| 2005 | `tournament_craft_interlude1_4_naru_ahead` | 3 | 0 | 659 | — |
| 2006 | `tournament_craft_interlude1_4_naru_level` | 3 | 0 | 659 | — |
| 2007 | `tournament_craft_interlude1_4_final` | 3 | 1 | 660 | 626 |
| 2008 | `tournament_craft_interlude1_4_final_naru` | 3 | 0 | 660 | — |
| 2009 | `tournament_craft_interlude2_4_final_naru` | 3 | 0 | 660 | — |
| 2010 | `tournament_craft_interlude1_4` | 3 | 1 | 661 | 627 |
| 2011 | `tournament_craft_interlude2_4_naru` | 3 | 0 | 661 | — |
| 2012 | `tournament_craft_interlude2_4_naru_tie` | 3 | 0 | 661 | — |
| 2013 | `tournament_craft_interlude2_4` | 3 | 0 | 661 | — |
| 2014 | `tournament_craft_prestart_1` | 3 | 0 | 661 | — |
| 2015 | `tournament_craft_serve_1` | 3 | 1 | 662 | 628 |
| 2016 | `tournament_craft_preresult_1` | 3 | 0 | 662 | — |
| 2017 | `tournament_craft_preresult_2` | 3 | 0 | 662 | — |
| 2018 | `tournament_craft_serve_3` | 3 | 0 | 662 | — |
| 2019 | `tournament_craft_preresult_3` | 3 | 0 | 662 | — |
| 2020 | `tournament_craft_serve_4` | 3 | 0 | 662 | — |
| 2021 | `tournament_craft_preresult_4` | 3 | 1 | 663 | 629 |
| 2022 | `tournament_craft_preresult_1_win` | 3 | 0 | 663 | — |
| 2023 | `tournament_craft_serve_2` | 3 | 0 | 663 | — |
| 2024 | `tournament_craft_prestart_3` | 3 | 0 | 663 | — |
| 2025 | `tournament_craft_prestart_4` | 3 | 0 | 663 | — |
| 2026 | `tournament_craft_interlude_pull_4` | 3 | 1 | 664 | 630 |
| 2027 | `tournament_craft_roundend_4_served` | 3 | 1 | 665 | 631 |
| 2028 | `tournament_craft_roundend_4_care1` | 3 | 0 | 665 | — |
| 2029 | `tournament_craft_stands_4_tsumugi` | 3 | 0 | 665 | — |
| 2030 | `tournament_craft_stands_4_minto` | 3 | 0 | 665 | — |
| 2031 | `tournament_craft_stands_4_rio` | 3 | 0 | 665 | — |
| 2032 | `tournament_craft_stands_4_ageha` | 3 | 0 | 665 | — |
| 2033 | `tournament_craft_stands_4_mashiro` | 3 | 0 | 665 | — |
| 2034 | `tournament_craft_stands_4_samechan` | 3 | 0 | 665 | — |
| 2035 | `tournament_craft_stands_4_hiyori` | 3 | 0 | 665 | — |
| 2036 | `tournament_craft_stands_4_noor` | 3 | 0 | 665 | — |
| 2037 | `tournament_craft_stands_4_adam` | 3 | 0 | 665 | — |
| 2038 | `tournament_craft_stands_4_kumicho` | 3 | 0 | 665 | — |
| 2039 | `tournament_craft_stands_4_kuraudo` | 3 | 1 | 666 | 632 |
| 2040 | `tournament_craft_stands_4_ayatori` | 3 | 0 | 666 | — |
| 2041 | `tournament_craft_stands_4_steve` | 3 | 0 | 666 | — |
| 2042 | `tournament_craft_stands_4_volk` | 3 | 0 | 666 | — |
| 2043 | `tournament_craft_interlude3_3` | 3 | 0 | 666 | — |
| 2044 | `tournament_craft_opening_2_guest` | 3 | 0 | 666 | — |
| 2045 | `tournament_craft_mix_single_guest` | 3 | 0 | 666 | — |
| 2046 | `tournament_craft_mix_blend_guest` | 3 | 0 | 666 | — |
| 2047 | `tournament_craft_waiting_2_guest` | 3 | 1 | 667 | 633 |
| 2048 | `tournament_craft_crowd_2_guest` | 3 | 0 | 667 | — |
| 2049 | `tournament_craft_aroma_good_guest` | 3 | 0 | 667 | — |
| 2050 | `tournament_craft_aroma_work_guest` | 3 | 0 | 667 | — |
| 2051 | `tournament_craft_aroma_unknown_guest` | 3 | 0 | 667 | — |
| 2052 | `tournament_craft_roundend_2_served_guest` | 3 | 1 | 668 | 634 |
| 2053 | `tournament_craft_roundend_2_care2_guest` | 3 | 1 | 669 | 635 |
| 2054 | `tournament_craft_serve_2_guest` | 3 | 0 | 669 | — |

### `data/dialogue/tournament_dates.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2055 | `tournament_date_tsumugi` | 3 | 0 | 669 | — |
| 2056 | `tournament_date_minto` | 5 | 2 | 671 | 636、637 |
| 2057 | `tournament_date_rio` | 3 | 1 | 672 | 638 |
| 2058 | `tournament_date_ageha` | 3 | 0 | 672 | — |
| 2059 | `tournament_date_mashiro` | 3 | 0 | 672 | — |
| 2060 | `tournament_date_samechan` | 3 | 0 | 672 | — |
| 2061 | `tournament_date_hiyori` | 3 | 1 | 673 | 639 |
| 2062 | `tournament_date_noor` | 3 | 1 | 674 | 640 |

### `data/dialogue/venue_arrivals.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2063 | `axe_bar_first_visit` | 3 | 0 | 674 | — |
| 2064 | `axe_bar_first_visit_after` | 3 | 0 | 674 | — |
| 2065 | `axe_arrival_whetstone` | 3 | 0 | 674 | — |
| 2066 | `axe_arrival_board` | 3 | 0 | 674 | — |
| 2067 | `axe_arrival_regulars` | 3 | 0 | 674 | — |
| 2068 | `axe_arrival_chalk` | 3 | 0 | 674 | — |
| 2069 | `axe_arrival_big_name` | 3 | 0 | 674 | — |
| 2070 | `axe_arrival_grip` | 3 | 0 | 674 | — |
| 2071 | `axe_arrival_quiet` | 3 | 0 | 674 | — |
| 2072 | `axe_arrival_shoulders` | 3 | 0 | 674 | — |
| 2073 | `axe_arrival_first_timers` | 3 | 0 | 674 | — |
| 2074 | `axe_regular_a` | 3 | 0 | 674 | — |
| 2075 | `axe_regular_b` | 3 | 0 | 674 | — |
| 2076 | `axe_regular_c` | 3 | 0 | 674 | — |
| 2077 | `axe_arrival_rain` | 3 | 0 | 674 | — |
| 2078 | `axe_arrival_own_axe` | 3 | 0 | 674 | — |
| 2079 | `axe_arrival_champion` | 3 | 0 | 674 | — |
| 2080 | `axe_arrival_after_record` | 3 | 0 | 674 | — |
| 2081 | `axe_arrival_after_record_b` | 3 | 0 | 674 | — |
| 2082 | `axe_arrival_after_miss` | 3 | 1 | 675 | 655 |
| 2083 | `axe_arrival_look` | 3 | 0 | 675 | — |
| 2084 | `axe_finish_record` | 3 | 1 | 676 | 656 |
| 2085 | `axe_finish_miss` | 3 | 0 | 676 | — |
| 2086 | `axe_finish_a` | 5 | 0 | 676 | — |
| 2087 | `axe_finish_b` | 3 | 0 | 676 | — |
| 2088 | `axe_finish_c` | 3 | 0 | 676 | — |
| 2089 | `venue_maki_menu_first` | 3 | 0 | 676 | — |
| 2090 | `venue_maki_menu` | 3 | 0 | 676 | — |
| 2091 | `trpg_cafe_first_visit_day` | 3 | 0 | 676 | — |
| 2092 | `trpg_cafe_first_visit_night` | 3 | 0 | 676 | — |
| 2093 | `trpg_cafe_first_visit_after` | 3 | 0 | 676 | — |
| 2094 | `trpg_cafe_first_visit_lead` | 3 | 1 | 677 | 657 |
| 2095 | `trpg_day_shelf` | 3 | 0 | 677 | — |
| 2096 | `trpg_day_dice` | 3 | 0 | 677 | — |
| 2097 | `trpg_day_family` | 3 | 0 | 677 | — |
| 2098 | `trpg_day_bands` | 3 | 0 | 677 | — |
| 2099 | `trpg_day_drawer` | 3 | 0 | 677 | — |
| 2100 | `trpg_day_career` | 3 | 0 | 677 | — |
| 2101 | `trpg_day_papers` | 3 | 0 | 677 | — |
| 2102 | `trpg_arrival_new_shoes` | 3 | 0 | 677 | — |
| 2103 | `trpg_night_lamp` | 3 | 1 | 678 | 658 |
| 2104 | `trpg_night_map` | 3 | 0 | 678 | — |
| 2105 | `trpg_night_tea` | 3 | 0 | 678 | — |
| 2106 | `trpg_night_chairs` | 3 | 1 | 679 | 659 |
| 2107 | `trpg_night_sheet` | 3 | 0 | 679 | — |
| 2108 | `trpg_night_other_table` | 3 | 0 | 679 | — |
| 2109 | `trpg_night_supper` | 3 | 0 | 679 | — |
| 2110 | `trpg_night_rumor` | 3 | 0 | 679 | — |
| 2111 | `trpg_night_rule` | 3 | 0 | 679 | — |
| 2112 | `trpg_day_two_boxes` | 3 | 0 | 679 | — |
| 2113 | `trpg_night_silence` | 3 | 1 | 680 | 660 |
| 2114 | `trpg_day_promise` | 3 | 0 | 680 | — |
| 2115 | `trpg_night_mood` | 3 | 0 | 680 | — |
| 2116 | `trpg_day_one_more` | 3 | 0 | 680 | — |
| 2117 | `trpg_night_candy` | 3 | 0 | 680 | — |
| 2118 | `trpg_day_regular_a` | 3 | 0 | 680 | — |
| 2119 | `trpg_day_regular_b` | 3 | 0 | 680 | — |
| 2120 | `trpg_day_regular_c` | 3 | 0 | 680 | — |
| 2121 | `trpg_night_regular_a` | 3 | 0 | 680 | — |
| 2122 | `trpg_night_regular_b` | 3 | 0 | 680 | — |
| 2123 | `trpg_night_regular_c` | 3 | 0 | 680 | — |
| 2124 | `trpg_night_regular_d` | 3 | 0 | 680 | — |
| 2125 | `trpg_day_regular_d` | 3 | 0 | 680 | — |
| 2126 | `trpg_night_regular_e` | 3 | 0 | 680 | — |
| 2127 | `trpg_night_idle` | 3 | 0 | 680 | — |
| 2128 | `trpg_arrival_rain` | 3 | 1 | 681 | 661 |
| 2129 | `trpg_arrival_own_dice` | 3 | 0 | 681 | — |
| 2130 | `trpg_arrival_first_member` | 3 | 0 | 681 | — |
| 2131 | `club_arrival_stairs` | 3 | 0 | 681 | — |
| 2132 | `club_arrival_tea` | 3 | 0 | 681 | — |
| 2133 | `club_arrival_first_dancer` | 3 | 0 | 681 | — |
| 2134 | `club_arrival_records` | 3 | 0 | 681 | — |
| 2135 | `club_arrival_soundcheck` | 3 | 0 | 681 | — |
| 2136 | `club_arrival_request` | 3 | 0 | 681 | — |
| 2137 | `club_regular_a` | 3 | 0 | 681 | — |
| 2138 | `club_regular_b` | 3 | 0 | 681 | — |
| 2139 | `club_regular_c` | 3 | 0 | 681 | — |
| 2140 | `club_arrival_rain` | 3 | 0 | 681 | — |
| 2141 | `club_arrival_headphones` | 3 | 0 | 681 | — |
| 2142 | `venue_yoru_menu` | 3 | 0 | 681 | — |
| 2143 | `camel_arrival_water` | 3 | 1 | 682 | 662 |
| 2144 | `camel_arrival_sand` | 3 | 0 | 682 | — |
| 2145 | `camel_arrival_ears` | 3 | 0 | 682 | — |
| 2146 | `camel_regular_a` | 3 | 0 | 682 | — |
| 2147 | `camel_regular_b` | 3 | 0 | 682 | — |

### `data/dialogue/venue_hours.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2148 | `venue_maki_greet` | 3 | 0 | 682 | — |
| 2149 | `venue_maki_return` | 3 | 0 | 682 | — |
| 2150 | `venue_maki_record` | 3 | 0 | 682 | — |
| 2151 | `venue_maki_miss` | 3 | 0 | 682 | — |
| 2152 | `venue_maki_finish` | 3 | 0 | 682 | — |
| 2153 | `venue_kannon_night` | 3 | 0 | 682 | — |
| 2154 | `venue_kannon_night_b` | 3 | 0 | 682 | — |
| 2155 | `venue_kannon_night_c` | 3 | 0 | 682 | — |
| 2156 | `venue_kannon_night_d` | 3 | 0 | 682 | — |
| 2157 | `venue_choizap_night` | 3 | 1 | 683 | 663 |
| 2158 | `venue_choizap_night_b` | 3 | 0 | 683 | — |
| 2159 | `venue_choizap_night_c` | 3 | 0 | 683 | — |
| 2160 | `venue_choizap_night_d` | 5 | 2 | 685 | 664、665 |
| 2161 | `venue_naru_day` | 3 | 0 | 685 | — |
| 2162 | `venue_naru_night` | 3 | 0 | 685 | — |
| 2163 | `venue_adam_day` | 3 | 0 | 685 | — |
| 2164 | `venue_adam_night` | 3 | 0 | 685 | — |
| 2165 | `venue_minto_day` | 3 | 0 | 685 | — |
| 2166 | `venue_minto_night` | 3 | 0 | 685 | — |
| 2167 | `venue_ageha_day` | 3 | 0 | 685 | — |
| 2168 | `venue_ageha_night` | 3 | 0 | 685 | — |
| 2169 | `venue_kumicho_day` | 3 | 0 | 685 | — |
| 2170 | `venue_kumicho_night` | 5 | 0 | 685 | — |
| 2171 | `venue_kuraudo_day` | 3 | 0 | 685 | — |
| 2172 | `venue_kuraudo_night` | 3 | 0 | 685 | — |
| 2173 | `venue_tonari_day` | 3 | 0 | 685 | — |
| 2174 | `venue_tonari_night` | 3 | 0 | 685 | — |

## [交流・来店・番外編](coverage/03.md)

### `data/dialogue/axe_bar_discovery.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2175 | `axe_bar_rumor` | 3 | 0 | 685 | — |
| 2176 | `axe_bar_sighting` | 3 | 0 | 685 | — |

### `data/dialogue/axe_tutorial.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2177 | `axe_tutorial_welcome` | 3 | 0 | 685 | — |
| 2178 | `axe_tutorial_welcome_tap` | 3 | 0 | 685 | — |
| 2179 | `axe_tutorial_first_welcome` | 3 | 0 | 685 | — |
| 2180 | `axe_tutorial_first_welcome_tap` | 3 | 0 | 685 | — |
| 2181 | `axe_tutorial_event_welcome` | 3 | 0 | 685 | — |
| 2182 | `axe_tutorial_event_welcome_tap` | 3 | 0 | 685 | — |
| 2183 | `axe_tutorial_target` | 3 | 1 | 686 | 666 |
| 2184 | `axe_tutorial_horizontal` | 3 | 0 | 686 | — |
| 2185 | `axe_tutorial_vertical` | 3 | 0 | 686 | — |
| 2186 | `axe_tutorial_power` | 3 | 0 | 686 | — |
| 2187 | `axe_tutorial_power_tap` | 3 | 0 | 686 | — |
| 2188 | `axe_tutorial_result` | 3 | 0 | 686 | — |
| 2189 | `axe_tutorial_finish` | 3 | 0 | 686 | — |
| 2190 | `axe_tutorial_finish_tap` | 3 | 0 | 686 | — |
| 2191 | `axe_tutorial_first_finish` | 3 | 0 | 686 | — |
| 2192 | `axe_tutorial_event_finish` | 3 | 0 | 686 | — |

### `data/dialogue/axe_versus.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2193 | `axe_versus` | 3 | 0 | 686 | — |
| 2194 | `axe_versus.adam` | 3 | 3 | 689 | 667、668、669 |
| 2195 | `axe_versus.maki` | 3 | 0 | 689 | — |

### `data/dialogue/bond_after.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2196 | `bond_after_kumicho_1` | 3 | 0 | 689 | — |
| 2197 | `bond_after_kumicho_2` | 3 | 0 | 689 | — |
| 2198 | `bond_after_kumicho_3` | 3 | 0 | 689 | — |
| 2199 | `bond_after_kumicho_4` | 3 | 1 | 690 | 670 |
| 2200 | `bond_after_kumicho_5` | 3 | 0 | 690 | — |
| 2201 | `bond_after_kumicho_short_a` | 3 | 0 | 690 | — |
| 2202 | `bond_after_kumicho_short_b` | 3 | 0 | 690 | — |
| 2203 | `bond_after_kumicho_short_c` | 3 | 0 | 690 | — |
| 2204 | `bond_after_kumicho_short_d` | 3 | 0 | 690 | — |
| 2205 | `bond_after_kuraudo_1` | 3 | 0 | 690 | — |
| 2206 | `bond_after_kuraudo_2` | 3 | 0 | 690 | — |
| 2207 | `bond_after_kuraudo_3` | 3 | 0 | 690 | — |
| 2208 | `bond_after_kuraudo_4` | 3 | 0 | 690 | — |
| 2209 | `bond_after_kuraudo_5` | 3 | 0 | 690 | — |
| 2210 | `bond_after_kuraudo_short_a` | 3 | 0 | 690 | — |
| 2211 | `bond_after_kuraudo_short_b` | 3 | 0 | 690 | — |
| 2212 | `bond_after_kuraudo_short_c` | 3 | 0 | 690 | — |
| 2213 | `bond_after_kuraudo_short_d` | 3 | 0 | 690 | — |
| 2214 | `bond_after_naru_1` | 3 | 0 | 690 | — |
| 2215 | `bond_after_naru_2` | 3 | 1 | 691 | 671 |
| 2216 | `bond_after_naru_3` | 3 | 0 | 691 | — |
| 2217 | `bond_after_naru_4` | 3 | 0 | 691 | — |
| 2218 | `bond_after_naru_5` | 3 | 1 | 692 | 672 |
| 2219 | `bond_after_naru_short_a` | 3 | 0 | 692 | — |
| 2220 | `bond_after_naru_short_b` | 3 | 0 | 692 | — |
| 2221 | `bond_after_naru_short_c` | 3 | 0 | 692 | — |
| 2222 | `bond_after_naru_short_d` | 3 | 0 | 692 | — |
| 2223 | `bond_after_adam_1` | 3 | 1 | 693 | 673 |
| 2224 | `bond_after_adam_2` | 3 | 0 | 693 | — |
| 2225 | `bond_after_adam_3` | 3 | 1 | 694 | 674 |
| 2226 | `bond_after_adam_4` | 3 | 0 | 694 | — |
| 2227 | `bond_after_adam_5` | 3 | 0 | 694 | — |
| 2228 | `bond_after_adam_short_a` | 3 | 0 | 694 | — |
| 2229 | `bond_after_adam_short_b` | 3 | 0 | 694 | — |
| 2230 | `bond_after_adam_short_c` | 3 | 0 | 694 | — |
| 2231 | `bond_after_adam_short_d` | 3 | 0 | 694 | — |
| 2232 | `bond_after_tsumugi_1` | 3 | 0 | 694 | — |
| 2233 | `bond_after_tsumugi_2` | 3 | 0 | 694 | — |
| 2234 | `bond_after_tsumugi_3` | 3 | 0 | 694 | — |
| 2235 | `bond_after_tsumugi_4` | 3 | 1 | 695 | 675 |
| 2236 | `bond_after_tsumugi_5` | 3 | 0 | 695 | — |
| 2237 | `bond_after_tsumugi_short_a` | 3 | 0 | 695 | — |
| 2238 | `bond_after_tsumugi_short_b` | 3 | 0 | 695 | — |
| 2239 | `bond_after_tsumugi_short_c` | 3 | 0 | 695 | — |
| 2240 | `bond_after_tsumugi_short_d` | 3 | 0 | 695 | — |
| 2241 | `bond_after_sumi_1` | 3 | 0 | 695 | — |
| 2242 | `bond_after_sumi_2` | 3 | 0 | 695 | — |
| 2243 | `bond_after_sumi_3` | 3 | 0 | 695 | — |
| 2244 | `bond_after_sumi_4` | 3 | 0 | 695 | — |
| 2245 | `bond_after_sumi_5` | 3 | 0 | 695 | — |
| 2246 | `bond_after_sumi_short_a` | 3 | 0 | 695 | — |
| 2247 | `bond_after_sumi_short_b` | 3 | 0 | 695 | — |
| 2248 | `bond_after_sumi_short_c` | 3 | 0 | 695 | — |
| 2249 | `bond_after_sumi_short_d` | 3 | 0 | 695 | — |
| 2250 | `bond_after_minto_1` | 3 | 0 | 695 | — |
| 2251 | `bond_after_minto_2` | 3 | 0 | 695 | — |
| 2252 | `bond_after_minto_3` | 3 | 0 | 695 | — |
| 2253 | `bond_after_minto_4` | 3 | 0 | 695 | — |
| 2254 | `bond_after_minto_5` | 3 | 0 | 695 | — |
| 2255 | `bond_after_minto_short_a` | 3 | 0 | 695 | — |
| 2256 | `bond_after_minto_short_b` | 3 | 0 | 695 | — |
| 2257 | `bond_after_minto_short_c` | 3 | 0 | 695 | — |
| 2258 | `bond_after_minto_short_d` | 3 | 0 | 695 | — |
| 2259 | `bond_after_rio_1` | 3 | 1 | 696 | 676 |
| 2260 | `bond_after_rio_2` | 3 | 0 | 696 | — |
| 2261 | `bond_after_rio_3` | 3 | 0 | 696 | — |
| 2262 | `bond_after_rio_4` | 3 | 0 | 696 | — |
| 2263 | `bond_after_rio_5` | 3 | 0 | 696 | — |
| 2264 | `bond_after_rio_short_a` | 3 | 0 | 696 | — |
| 2265 | `bond_after_rio_short_b` | 3 | 0 | 696 | — |
| 2266 | `bond_after_rio_short_c` | 3 | 0 | 696 | — |
| 2267 | `bond_after_rio_short_d` | 3 | 0 | 696 | — |
| 2268 | `bond_after_samechan_1` | 3 | 0 | 696 | — |
| 2269 | `bond_after_samechan_2` | 3 | 0 | 696 | — |
| 2270 | `bond_after_samechan_3` | 3 | 0 | 696 | — |
| 2271 | `bond_after_samechan_4` | 3 | 0 | 696 | — |
| 2272 | `bond_after_samechan_5` | 3 | 0 | 696 | — |
| 2273 | `bond_after_samechan_short_a` | 3 | 0 | 696 | — |
| 2274 | `bond_after_samechan_short_b` | 3 | 0 | 696 | — |
| 2275 | `bond_after_samechan_short_c` | 3 | 0 | 696 | — |
| 2276 | `bond_after_samechan_short_d` | 3 | 0 | 696 | — |
| 2277 | `bond_after_hiyori_1` | 3 | 0 | 696 | — |
| 2278 | `bond_after_hiyori_2` | 3 | 0 | 696 | — |
| 2279 | `bond_after_hiyori_3` | 3 | 0 | 696 | — |
| 2280 | `bond_after_hiyori_4` | 3 | 0 | 696 | — |
| 2281 | `bond_after_hiyori_5` | 3 | 0 | 696 | — |
| 2282 | `bond_after_hiyori_short_a` | 3 | 0 | 696 | — |
| 2283 | `bond_after_hiyori_short_b` | 3 | 0 | 696 | — |
| 2284 | `bond_after_hiyori_short_c` | 3 | 0 | 696 | — |
| 2285 | `bond_after_hiyori_short_d` | 3 | 0 | 696 | — |
| 2286 | `bond_after_ageha_1` | 3 | 0 | 696 | — |
| 2287 | `bond_after_ageha_2` | 3 | 0 | 696 | — |
| 2288 | `bond_after_ageha_3` | 3 | 1 | 697 | 677 |
| 2289 | `bond_after_ageha_4` | 3 | 1 | 698 | 678 |
| 2290 | `bond_after_ageha_5` | 3 | 0 | 698 | — |
| 2291 | `bond_after_ageha_short_a` | 3 | 0 | 698 | — |
| 2292 | `bond_after_ageha_short_b` | 3 | 0 | 698 | — |
| 2293 | `bond_after_ageha_short_c` | 3 | 0 | 698 | — |
| 2294 | `bond_after_ageha_short_d` | 3 | 0 | 698 | — |
| 2295 | `bond_after_mashiro_1` | 3 | 0 | 698 | — |
| 2296 | `bond_after_mashiro_2` | 3 | 1 | 699 | 679 |
| 2297 | `bond_after_mashiro_3` | 3 | 0 | 699 | — |
| 2298 | `bond_after_mashiro_4` | 3 | 0 | 699 | — |
| 2299 | `bond_after_mashiro_5` | 3 | 0 | 699 | — |
| 2300 | `bond_after_mashiro_short_a` | 3 | 0 | 699 | — |
| 2301 | `bond_after_mashiro_short_b` | 3 | 0 | 699 | — |
| 2302 | `bond_after_mashiro_short_c` | 3 | 1 | 700 | 680 |
| 2303 | `bond_after_mashiro_short_d` | 3 | 0 | 700 | — |
| 2304 | `bond_after_ayatori_1` | 3 | 1 | 701 | 681 |
| 2305 | `bond_after_ayatori_2` | 3 | 0 | 701 | — |
| 2306 | `bond_after_ayatori_3` | 3 | 0 | 701 | — |
| 2307 | `bond_after_ayatori_4` | 3 | 1 | 702 | 682 |
| 2308 | `bond_after_ayatori_5` | 3 | 1 | 703 | 683 |
| 2309 | `bond_after_ayatori_short_a` | 3 | 0 | 703 | — |
| 2310 | `bond_after_ayatori_short_b` | 3 | 0 | 703 | — |
| 2311 | `bond_after_ayatori_short_c` | 3 | 0 | 703 | — |
| 2312 | `bond_after_ayatori_short_d` | 3 | 0 | 703 | — |
| 2313 | `bond_after_steve_1` | 3 | 0 | 703 | — |
| 2314 | `bond_after_steve_2` | 3 | 1 | 704 | 684 |
| 2315 | `bond_after_steve_3` | 3 | 0 | 704 | — |
| 2316 | `bond_after_steve_4` | 3 | 0 | 704 | — |
| 2317 | `bond_after_steve_5` | 3 | 0 | 704 | — |
| 2318 | `bond_after_steve_short_a` | 3 | 0 | 704 | — |
| 2319 | `bond_after_steve_short_b` | 3 | 0 | 704 | — |
| 2320 | `bond_after_steve_short_c` | 3 | 0 | 704 | — |
| 2321 | `bond_after_steve_short_d` | 3 | 0 | 704 | — |
| 2322 | `bond_after_volk_1` | 3 | 0 | 704 | — |
| 2323 | `bond_after_volk_2` | 3 | 0 | 704 | — |
| 2324 | `bond_after_volk_3` | 3 | 0 | 704 | — |
| 2325 | `bond_after_volk_4` | 3 | 0 | 704 | — |
| 2326 | `bond_after_volk_5` | 3 | 0 | 704 | — |
| 2327 | `bond_after_volk_short_a` | 3 | 0 | 704 | — |
| 2328 | `bond_after_volk_short_b` | 3 | 0 | 704 | — |
| 2329 | `bond_after_volk_short_c` | 3 | 0 | 704 | — |
| 2330 | `bond_after_volk_short_d` | 3 | 0 | 704 | — |
| 2331 | `bond_after_master_hookah_1` | 3 | 0 | 704 | — |
| 2332 | `bond_after_master_hookah_2` | 3 | 0 | 704 | — |
| 2333 | `bond_after_master_hookah_3` | 3 | 0 | 704 | — |
| 2334 | `bond_after_master_hookah_4` | 3 | 0 | 704 | — |
| 2335 | `bond_after_master_hookah_5` | 3 | 0 | 704 | — |
| 2336 | `bond_after_master_hookah_short_a` | 3 | 0 | 704 | — |
| 2337 | `bond_after_master_hookah_short_b` | 3 | 0 | 704 | — |
| 2338 | `bond_after_master_hookah_short_c` | 3 | 0 | 704 | — |
| 2339 | `bond_after_master_hookah_short_d` | 3 | 1 | 705 | 685 |
| 2340 | `bond_after_noor_1` | 3 | 0 | 705 | — |
| 2341 | `bond_after_noor_2` | 3 | 1 | 706 | 686 |
| 2342 | `bond_after_noor_3` | 3 | 0 | 706 | — |
| 2343 | `bond_after_noor_4` | 3 | 0 | 706 | — |
| 2344 | `bond_after_noor_5` | 3 | 1 | 707 | 687 |
| 2345 | `bond_after_noor_short_a` | 3 | 0 | 707 | — |
| 2346 | `bond_after_noor_short_b` | 3 | 0 | 707 | — |
| 2347 | `bond_after_noor_short_c` | 3 | 0 | 707 | — |
| 2348 | `bond_after_noor_short_d` | 3 | 0 | 707 | — |
| 2349 | `bond_after_da_silva_1` | 3 | 1 | 708 | 688 |
| 2350 | `bond_after_da_silva_2` | 3 | 0 | 708 | — |
| 2351 | `bond_after_da_silva_3` | 3 | 0 | 708 | — |
| 2352 | `bond_after_da_silva_4` | 3 | 0 | 708 | — |
| 2353 | `bond_after_da_silva_5` | 3 | 0 | 708 | — |
| 2354 | `bond_after_da_silva_short_a` | 3 | 0 | 708 | — |
| 2355 | `bond_after_da_silva_short_b` | 3 | 0 | 708 | — |
| 2356 | `bond_after_da_silva_short_c` | 3 | 0 | 708 | — |
| 2357 | `bond_after_da_silva_short_d` | 3 | 0 | 708 | — |
| 2358 | `bond_after_sheikh_1` | 3 | 0 | 708 | — |
| 2359 | `bond_after_sheikh_2` | 3 | 0 | 708 | — |
| 2360 | `bond_after_sheikh_3` | 3 | 0 | 708 | — |
| 2361 | `bond_after_sheikh_4` | 3 | 1 | 709 | 689 |
| 2362 | `bond_after_sheikh_5` | 3 | 0 | 709 | — |
| 2363 | `bond_after_sheikh_short_a` | 3 | 0 | 709 | — |
| 2364 | `bond_after_sheikh_short_b` | 3 | 0 | 709 | — |
| 2365 | `bond_after_sheikh_short_c` | 3 | 0 | 709 | — |
| 2366 | `bond_after_sheikh_short_d` | 3 | 0 | 709 | — |

### `data/dialogue/cinema.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2367 | `samechan_cinema_introduction` | 3 | 0 | 709 | — |
| 2368 | `cinema_first_screening` | 3 | 3 | 712 | 690、691、692 |
| 2369 | `cinema_handmade_shark` | 3 | 0 | 712 | — |
| 2370 | `cinema_sound_before_shadow` | 3 | 0 | 712 | — |
| 2371 | `cinema_cardboard_planet` | 3 | 2 | 714 | 693、694 |
| 2372 | `cinema_rubber_monster` | 3 | 0 | 714 | — |
| 2373 | `cinema_detective_shadow` | 3 | 0 | 714 | — |
| 2374 | `cinema_handpainted_sign` | 3 | 0 | 714 | — |
| 2375 | `cinema_endroll_applause` | 3 | 1 | 715 | 695 |
| 2376 | `cinema_last_row` | 3 | 0 | 715 | — |
| 2377 | `cinema_space_radio` | 3 | 0 | 715 | — |
| 2378 | `cinema_monster_footprints` | 3 | 1 | 716 | 696 |
| 2379 | `cinema_detective_silence` | 3 | 0 | 716 | — |
| 2380 | `cinema_ch2_kungfu` | 3 | 2 | 718 | 697、698 |
| 2381 | `cinema_ch2_mascot` | 3 | 2 | 720 | 699、700 |
| 2382 | `cinema_ch4_shark` | 3 | 0 | 720 | — |
| 2383 | `cinema_ch4_zombie` | 3 | 1 | 721 | 701 |
| 2384 | `cinema_ch4_shisha` | 3 | 0 | 721 | — |
| 2385 | `cinema_ch5_shark` | 3 | 1 | 722 | 702 |
| 2386 | `cinema_ch5_monster` | 3 | 0 | 722 | — |
| 2387 | `cinema_ch5_champ` | 3 | 2 | 724 | 703、704 |

### `data/dialogue/confession.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2388 | `confession_minto` | 3 | 0 | 724 | — |
| 2389 | `confession_minto_accept` | 3 | 0 | 724 | — |
| 2390 | `confession_minto_reject` | 3 | 0 | 724 | — |
| 2391 | `confession_tsumugi` | 3 | 0 | 724 | — |
| 2392 | `confession_tsumugi_accept` | 3 | 0 | 724 | — |
| 2393 | `confession_tsumugi_reject` | 3 | 0 | 724 | — |
| 2394 | `confession_ageha` | 3 | 0 | 724 | — |
| 2395 | `confession_ageha_accept` | 3 | 0 | 724 | — |
| 2396 | `confession_ageha_reject` | 3 | 0 | 724 | — |
| 2397 | `confession_mashiro` | 3 | 1 | 725 | 705 |
| 2398 | `confession_mashiro_accept` | 3 | 0 | 725 | — |
| 2399 | `confession_mashiro_reject` | 3 | 0 | 725 | — |
| 2400 | `confession_rio` | 3 | 1 | 726 | 706 |
| 2401 | `confession_rio_accept` | 3 | 0 | 726 | — |
| 2402 | `confession_rio_reject` | 3 | 0 | 726 | — |
| 2403 | `confession_samechan` | 3 | 0 | 726 | — |
| 2404 | `confession_samechan_accept` | 3 | 0 | 726 | — |
| 2405 | `confession_samechan_reject` | 3 | 0 | 726 | — |
| 2406 | `confession_hiyori` | 3 | 2 | 728 | 707、708 |
| 2407 | `confession_hiyori_accept` | 3 | 0 | 728 | — |
| 2408 | `confession_hiyori_reject` | 4 | 0 | 728 | — |
| 2409 | `confession_noor` | 3 | 0 | 728 | — |
| 2410 | `confession_noor_accept` | 3 | 1 | 729 | 709 |
| 2411 | `confession_noor_reject` | 3 | 0 | 729 | — |

### `data/dialogue/craft_inner_voice.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2412 | `craft_inner_holes_watch` | 3 | 0 | 729 | — |
| 2413 | `craft_inner_holes_good` | 3 | 0 | 729 | — |
| 2414 | `craft_inner_holes_bad` | 3 | 0 | 729 | — |
| 2415 | `craft_inner_holes_excellent` | 3 | 0 | 729 | — |
| 2416 | `craft_inner_holes_good_result` | 3 | 0 | 729 | — |
| 2417 | `craft_inner_holes_retry` | 3 | 0 | 729 | — |
| 2418 | `craft_inner_vent_watch` | 3 | 0 | 729 | — |
| 2419 | `craft_inner_heat_watch` | 3 | 0 | 729 | — |
| 2420 | `craft_inner_heat_good` | 3 | 0 | 729 | — |
| 2421 | `craft_inner_heat_bad` | 3 | 0 | 729 | — |
| 2422 | `craft_inner_heat_excellent` | 3 | 0 | 729 | — |
| 2423 | `craft_inner_heat_good_result` | 3 | 0 | 729 | — |
| 2424 | `craft_inner_heat_retry` | 3 | 1 | 730 | 710 |
| 2425 | `craft_inner_steam_watch` | 3 | 0 | 730 | — |
| 2426 | `craft_inner_steam_good` | 3 | 0 | 730 | — |
| 2427 | `craft_inner_steam_bad` | 3 | 0 | 730 | — |
| 2428 | `craft_inner_steam_excellent` | 3 | 0 | 730 | — |
| 2429 | `craft_inner_steam_good_result` | 3 | 0 | 730 | — |
| 2430 | `craft_inner_steam_retry` | 3 | 0 | 730 | — |
| 2431 | `craft_inner_pull_watch` | 3 | 0 | 730 | — |
| 2432 | `craft_inner_pull_good` | 3 | 0 | 730 | — |
| 2433 | `craft_inner_pull_bad` | 3 | 0 | 730 | — |
| 2434 | `craft_inner_pull_excellent` | 3 | 0 | 730 | — |
| 2435 | `craft_inner_pull_good_result` | 3 | 0 | 730 | — |
| 2436 | `craft_inner_pull_retry` | 3 | 0 | 730 | — |
| 2437 | `craft_inner_default_watch` | 3 | 0 | 730 | — |
| 2438 | `craft_inner_default_good` | 3 | 0 | 730 | — |
| 2439 | `craft_inner_default_bad` | 3 | 0 | 730 | — |
| 2440 | `craft_inner_default_excellent` | 3 | 0 | 730 | — |
| 2441 | `craft_inner_default_good_result` | 3 | 0 | 730 | — |
| 2442 | `craft_inner_default_retry` | 3 | 0 | 730 | — |

### `data/dialogue/hiyori.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2443 | `hiyori_preview_gap` | 3 | 0 | 730 | — |
| 2444 | `hiyori_preview_axe` | 3 | 1 | 731 | 711 |
| 2445 | `hiyori_preview_work` | 3 | 0 | 731 | — |
| 2446 | `hiyori_preview_romance` | 3 | 0 | 731 | — |
| 2447 | `hiyori_preview_lover` | 3 | 0 | 731 | — |
| 2448 | `hiyori_meeting` | 3 | 0 | 731 | — |
| 2449 | `hiyori_sumi_message` | 5 | 1 | 732 | 712 |
| 2450 | `hiyori_shop_message` | 3 | 0 | 732 | — |
| 2451 | `hiyori_cracks` | 3 | 1 | 733 | 713 |
| 2452 | `hiyori_tonari_return` | 4 | 1 | 734 | 714 |
| 2453 | `hiyori_tonari_followup` | 3 | 1 | 735 | 715 |
| 2454 | `hiyori_shop_repeat_0` | 3 | 0 | 735 | — |
| 2455 | `hiyori_shop_repeat_0_promised` | 3 | 0 | 735 | — |
| 2456 | `hiyori_shop_repeat_1` | 3 | 0 | 735 | — |
| 2457 | `hiyori_shop_repeat_2` | 3 | 1 | 736 | 716 |
| 2458 | `hiyori_shop_repeat_3` | 3 | 1 | 737 | 717 |
| 2459 | `hiyori_shop_repeat_3_known` | 3 | 0 | 737 | — |
| 2460 | `hiyori_shop_charm` | 3 | 1 | 738 | 718 |
| 2461 | `hiyori_shop_minto` | 3 | 1 | 739 | 719 |
| 2462 | `hiyori_shop_minto_seat` | 3 | 2 | 741 | 720、721 |
| 2463 | `hiyori_tonari_afterwork` | 3 | 0 | 741 | — |
| 2464 | `hiyori_axe_reveal` | 3 | 1 | 742 | 722 |
| 2465 | `hiyori_axe_reveal_close` | 3 | 0 | 742 | — |
| 2466 | `hiyori_work_talk` | 3 | 0 | 742 | — |
| 2467 | `hiyori_bond_question` | 3 | 1 | 743 | 723 |
| 2468 | `hiyori_peach_talk` | 3 | 1 | 744 | 724 |
| 2469 | `hiyori_promise` | 3 | 0 | 744 | — |
| 2470 | `hiyori_bond_finale` | 3 | 1 | 745 | 725 |
| 2471 | `hiyori_tokyo_contact` | 3 | 0 | 745 | — |
| 2472 | `hiyori_feelings_spoken` | 3 | 0 | 745 | — |
| 2473 | `hiyori_clockout` | 3 | 2 | 747 | 726、727 |

### `data/dialogue/ichidai_lines.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2474 | `ichidai_sumi_start` | 3 | 0 | 747 | — |
| 2475 | `ichidai_sumi_play_tech` | 3 | 0 | 747 | — |
| 2476 | `ichidai_sumi_play_tool` | 3 | 0 | 747 | — |
| 2477 | `ichidai_sumi_play_event` | 3 | 0 | 747 | — |
| 2478 | `ichidai_sumi_play_person` | 3 | 0 | 747 | — |
| 2479 | `ichidai_sumi_play_card_sumi` | 3 | 0 | 747 | — |
| 2480 | `ichidai_sumi_foe_just` | 3 | 0 | 747 | — |
| 2481 | `ichidai_sumi_foe_scorch` | 3 | 0 | 747 | — |
| 2482 | `ichidai_sumi_hajime_just` | 3 | 0 | 747 | — |
| 2483 | `ichidai_sumi_hajime_scorch` | 3 | 0 | 747 | — |
| 2484 | `ichidai_sumi_foe_vote` | 3 | 0 | 747 | — |
| 2485 | `ichidai_sumi_hajime_vote` | 3 | 0 | 747 | — |
| 2486 | `ichidai_sumi_foe_win` | 3 | 0 | 747 | — |
| 2487 | `ichidai_sumi_foe_lose` | 3 | 0 | 747 | — |
| 2488 | `ichidai_sumi_draw` | 3 | 0 | 747 | — |
| 2489 | `ichidai_naru_start` | 3 | 0 | 747 | — |
| 2490 | `ichidai_naru_play_tech` | 3 | 0 | 747 | — |
| 2491 | `ichidai_naru_play_tool` | 3 | 0 | 747 | — |
| 2492 | `ichidai_naru_play_event` | 3 | 0 | 747 | — |
| 2493 | `ichidai_naru_play_person` | 3 | 0 | 747 | — |
| 2494 | `ichidai_naru_play_card_naru` | 3 | 0 | 747 | — |
| 2495 | `ichidai_naru_foe_just` | 3 | 0 | 747 | — |
| 2496 | `ichidai_naru_foe_scorch` | 3 | 0 | 747 | — |
| 2497 | `ichidai_naru_hajime_just` | 3 | 0 | 747 | — |
| 2498 | `ichidai_naru_hajime_scorch` | 3 | 0 | 747 | — |
| 2499 | `ichidai_naru_foe_vote` | 3 | 0 | 747 | — |
| 2500 | `ichidai_naru_hajime_vote` | 3 | 0 | 747 | — |
| 2501 | `ichidai_naru_foe_win` | 3 | 0 | 747 | — |
| 2502 | `ichidai_naru_foe_lose` | 3 | 0 | 747 | — |
| 2503 | `ichidai_naru_draw` | 3 | 0 | 747 | — |
| 2504 | `ichidai_adam_start` | 3 | 0 | 747 | — |
| 2505 | `ichidai_adam_play_tech` | 3 | 0 | 747 | — |
| 2506 | `ichidai_adam_play_tool` | 3 | 0 | 747 | — |
| 2507 | `ichidai_adam_play_event` | 3 | 0 | 747 | — |
| 2508 | `ichidai_adam_play_person` | 3 | 0 | 747 | — |
| 2509 | `ichidai_adam_play_card_adam` | 3 | 0 | 747 | — |
| 2510 | `ichidai_adam_foe_just` | 3 | 0 | 747 | — |
| 2511 | `ichidai_adam_foe_scorch` | 3 | 0 | 747 | — |
| 2512 | `ichidai_adam_hajime_just` | 3 | 0 | 747 | — |
| 2513 | `ichidai_adam_hajime_scorch` | 3 | 0 | 747 | — |
| 2514 | `ichidai_adam_foe_vote` | 3 | 0 | 747 | — |
| 2515 | `ichidai_adam_hajime_vote` | 3 | 0 | 747 | — |
| 2516 | `ichidai_adam_foe_win` | 3 | 0 | 747 | — |
| 2517 | `ichidai_adam_foe_lose` | 3 | 0 | 747 | — |
| 2518 | `ichidai_adam_draw` | 3 | 0 | 747 | — |

### `data/dialogue/lover_events.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2519 | `lover_tsumugi_lv1` | 3 | 0 | 747 | — |
| 2520 | `lover_tsumugi_lv1_b` | 3 | 1 | 748 | 728 |
| 2521 | `lover_tsumugi_lv2` | 3 | 0 | 748 | — |
| 2522 | `lover_tsumugi_lv2_b` | 3 | 0 | 748 | — |
| 2523 | `lover_tsumugi_lv3` | 3 | 0 | 748 | — |
| 2524 | `lover_tsumugi_lv3_b` | 3 | 1 | 749 | 729 |
| 2525 | `lover_tsumugi_lv4` | 3 | 1 | 750 | 730 |
| 2526 | `lover_tsumugi_lv5` | 3 | 0 | 750 | — |
| 2527 | `lover_minto_lv1` | 3 | 0 | 750 | — |
| 2528 | `lover_minto_lv2` | 3 | 0 | 750 | — |
| 2529 | `lover_minto_lv3` | 3 | 1 | 751 | 731 |
| 2530 | `lover_minto_lv3_b` | 3 | 0 | 751 | — |
| 2531 | `lover_minto_lv4` | 3 | 3 | 754 | 732、733、734 |
| 2532 | `lover_minto_lv4_b` | 3 | 1 | 755 | 735 |
| 2533 | `lover_minto_lv5` | 3 | 0 | 755 | — |
| 2534 | `lover_minto_lv5_b` | 5 | 0 | 755 | — |
| 2535 | `lover_rio_lv1` | 3 | 1 | 756 | 736 |
| 2536 | `lover_rio_lv2` | 3 | 0 | 756 | — |
| 2537 | `lover_rio_lv2_b` | 3 | 1 | 757 | 737 |
| 2538 | `lover_rio_lv3` | 3 | 0 | 757 | — |
| 2539 | `lover_rio_lv3_b` | 3 | 0 | 757 | — |
| 2540 | `lover_rio_lv4` | 3 | 0 | 757 | — |
| 2541 | `lover_rio_lv4_b` | 3 | 0 | 757 | — |
| 2542 | `lover_rio_lv5` | 3 | 0 | 757 | — |
| 2543 | `lover_rio_lv5_b` | 3 | 0 | 757 | — |
| 2544 | `lover_ageha_lv1` | 3 | 0 | 757 | — |
| 2545 | `lover_ageha_lv2` | 3 | 1 | 758 | 738 |
| 2546 | `lover_ageha_lv2_b` | 3 | 1 | 759 | 739 |
| 2547 | `lover_ageha_lv3` | 3 | 0 | 759 | — |
| 2548 | `lover_ageha_lv3_b` | 3 | 1 | 760 | 740 |
| 2549 | `lover_ageha_lv4` | 3 | 1 | 761 | 741 |
| 2550 | `lover_ageha_lv4_b` | 3 | 0 | 761 | — |
| 2551 | `lover_ageha_lv5` | 3 | 1 | 762 | 742 |
| 2552 | `lover_ageha_lv5_b` | 3 | 1 | 763 | 743 |
| 2553 | `lover_mashiro_lv1` | 3 | 0 | 763 | — |
| 2554 | `lover_mashiro_lv2` | 3 | 0 | 763 | — |
| 2555 | `lover_mashiro_lv2_b` | 3 | 0 | 763 | — |
| 2556 | `lover_mashiro_lv3` | 3 | 0 | 763 | — |
| 2557 | `lover_mashiro_lv3_b` | 3 | 2 | 765 | 744、745 |
| 2558 | `lover_mashiro_lv4` | 3 | 0 | 765 | — |
| 2559 | `lover_mashiro_lv4_b` | 3 | 1 | 766 | 746 |
| 2560 | `lover_mashiro_lv5` | 3 | 0 | 766 | — |
| 2561 | `lover_hiyori_lv1` | 3 | 1 | 767 | 747 |
| 2562 | `lover_hiyori_lv1_b` | 3 | 1 | 768 | 748 |
| 2563 | `lover_hiyori_lv2` | 3 | 0 | 768 | — |
| 2564 | `lover_hiyori_lv2_b` | 3 | 4 | 772 | 749、750、751、752 |
| 2565 | `lover_hiyori_lv3` | 3 | 0 | 772 | — |
| 2566 | `lover_hiyori_lv4` | 3 | 0 | 772 | — |
| 2567 | `lover_hiyori_lv4_b` | 3 | 1 | 773 | 753 |
| 2568 | `lover_hiyori_lv5` | 3 | 0 | 773 | — |
| 2569 | `lover_samechan_lv1` | 3 | 1 | 774 | 754 |
| 2570 | `lover_samechan_lv2` | 3 | 1 | 775 | 755 |
| 2571 | `lover_samechan_lv2_b` | 3 | 1 | 776 | 756 |
| 2572 | `lover_samechan_lv3` | 3 | 0 | 776 | — |
| 2573 | `lover_samechan_lv3_b` | 3 | 0 | 776 | — |
| 2574 | `lover_samechan_lv4` | 3 | 0 | 776 | — |
| 2575 | `lover_samechan_lv4_b` | 3 | 0 | 776 | — |
| 2576 | `lover_samechan_lv5` | 3 | 2 | 778 | 757、758 |
| 2577 | `lover_noor_lv1` | 3 | 0 | 778 | — |
| 2578 | `lover_noor_lv2` | 3 | 1 | 779 | 759 |
| 2579 | `lover_noor_lv3` | 3 | 0 | 779 | — |
| 2580 | `lover_noor_lv4` | 3 | 0 | 779 | — |
| 2581 | `lover_noor_lv4_b` | 3 | 0 | 779 | — |
| 2582 | `lover_noor_lv5` | 3 | 0 | 779 | — |
| 2583 | `lover_noor_lv5_b` | 3 | 1 | 780 | 760 |
| 2584 | `lover_tsumugi_lv4_b` | 3 | 0 | 780 | — |
| 2585 | `lover_tsumugi_lv5_b` | 3 | 0 | 780 | — |
| 2586 | `lover_hiyori_lv3_b` | 3 | 0 | 780 | — |
| 2587 | `lover_noor_lv3_b` | 3 | 0 | 780 | — |

### `data/dialogue/lover_strain.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2588 | `strain_talk_open_tsumugi` | 3 | 0 | 780 | — |
| 2589 | `strain_talk_again_tsumugi` | 3 | 0 | 780 | — |
| 2590 | `strain_talk_why_decline_tsumugi` | 3 | 0 | 780 | — |
| 2591 | `strain_talk_why_unread_tsumugi` | 3 | 0 | 780 | — |
| 2592 | `strain_talk_why_suspect_tsumugi` | 3 | 1 | 781 | 761 |
| 2593 | `strain_talk_ask_tsumugi` | 3 | 1 | 782 | 762 |
| 2594 | `strain_talk_open_minto` | 3 | 0 | 782 | — |
| 2595 | `strain_talk_again_minto` | 3 | 1 | 783 | 763 |
| 2596 | `strain_talk_why_decline_minto` | 3 | 0 | 783 | — |
| 2597 | `strain_talk_why_unread_minto` | 3 | 0 | 783 | — |
| 2598 | `strain_talk_why_suspect_minto` | 3 | 0 | 783 | — |
| 2599 | `strain_talk_ask_minto` | 3 | 0 | 783 | — |
| 2600 | `strain_talk_open_rio` | 3 | 1 | 784 | 764 |
| 2601 | `strain_talk_again_rio` | 3 | 0 | 784 | — |
| 2602 | `strain_talk_why_decline_rio` | 3 | 0 | 784 | — |
| 2603 | `strain_talk_why_unread_rio` | 3 | 0 | 784 | — |
| 2604 | `strain_talk_why_suspect_rio` | 3 | 0 | 784 | — |
| 2605 | `strain_talk_ask_rio` | 3 | 0 | 784 | — |
| 2606 | `strain_talk_open_ageha` | 3 | 0 | 784 | — |
| 2607 | `strain_talk_again_ageha` | 3 | 0 | 784 | — |
| 2608 | `strain_talk_why_decline_ageha` | 3 | 0 | 784 | — |
| 2609 | `strain_talk_why_unread_ageha` | 3 | 0 | 784 | — |
| 2610 | `strain_talk_why_suspect_ageha` | 3 | 0 | 784 | — |
| 2611 | `strain_talk_ask_ageha` | 3 | 0 | 784 | — |
| 2612 | `strain_talk_open_samechan` | 3 | 0 | 784 | — |
| 2613 | `strain_talk_again_samechan` | 3 | 0 | 784 | — |
| 2614 | `strain_talk_why_decline_samechan` | 3 | 0 | 784 | — |
| 2615 | `strain_talk_why_unread_samechan` | 3 | 0 | 784 | — |
| 2616 | `strain_talk_why_suspect_samechan` | 3 | 0 | 784 | — |
| 2617 | `strain_talk_ask_samechan` | 3 | 0 | 784 | — |
| 2618 | `strain_talk_open_hiyori` | 3 | 0 | 784 | — |
| 2619 | `strain_talk_again_hiyori` | 3 | 0 | 784 | — |
| 2620 | `strain_talk_why_decline_hiyori` | 3 | 0 | 784 | — |
| 2621 | `strain_talk_why_unread_hiyori` | 3 | 0 | 784 | — |
| 2622 | `strain_talk_why_suspect_hiyori` | 3 | 0 | 784 | — |
| 2623 | `strain_talk_ask_hiyori` | 3 | 1 | 785 | 765 |
| 2624 | `strain_reunion_tsumugi` | 3 | 0 | 785 | — |
| 2625 | `strain_reunion_minto` | 3 | 0 | 785 | — |
| 2626 | `strain_reunion_rio` | 3 | 0 | 785 | — |
| 2627 | `strain_reunion_ageha` | 3 | 0 | 785 | — |
| 2628 | `strain_reunion_samechan` | 3 | 0 | 785 | — |
| 2629 | `strain_reunion_hiyori` | 3 | 0 | 785 | — |
| 2630 | `strain_talk_open_mashiro` | 3 | 0 | 785 | — |
| 2631 | `strain_talk_again_mashiro` | 3 | 0 | 785 | — |
| 2632 | `strain_talk_why_decline_mashiro` | 3 | 0 | 785 | — |
| 2633 | `strain_talk_why_unread_mashiro` | 3 | 1 | 786 | 766 |
| 2634 | `strain_talk_why_suspect_mashiro` | 3 | 1 | 787 | 767 |
| 2635 | `strain_talk_ask_mashiro` | 3 | 0 | 787 | — |
| 2636 | `strain_reunion_mashiro` | 3 | 0 | 787 | — |
| 2637 | `strain_talk_open_noor` | 3 | 1 | 788 | 768 |
| 2638 | `strain_talk_again_noor` | 3 | 0 | 788 | — |
| 2639 | `strain_talk_why_decline_noor` | 3 | 0 | 788 | — |
| 2640 | `strain_talk_why_unread_noor` | 3 | 0 | 788 | — |
| 2641 | `strain_talk_why_suspect_noor` | 3 | 0 | 788 | — |
| 2642 | `strain_talk_ask_noor` | 3 | 0 | 788 | — |
| 2643 | `strain_reunion_noor` | 3 | 1 | 789 | 769 |

### `data/dialogue/mix_ideas.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2644 | `mix_idea_gym_breath` | 3 | 0 | 789 | — |
| 2645 | `mix_idea_rest_banana` | 3 | 0 | 789 | — |
| 2646 | `mix_idea_cafe_cake` | 3 | 0 | 789 | — |
| 2647 | `mix_idea_park_fruit_tea` | 3 | 0 | 789 | — |
| 2648 | `mix_idea_club_perfume` | 3 | 0 | 789 | — |
| 2649 | `mix_idea_rest_kiwi` | 3 | 0 | 789 | — |
| 2650 | `mix_idea_rest_salt` | 3 | 0 | 789 | — |
| 2651 | `mix_idea_rest_dream` | 3 | 1 | 790 | 770 |
| 2652 | `mix_idea_rest_rain` | 3 | 0 | 790 | — |
| 2653 | `mix_idea_gym_vending` | 3 | 1 | 791 | 771 |
| 2654 | `mix_idea_cafe_soda` | 3 | 0 | 791 | — |
| 2655 | `mix_idea_seat_fingerprint` | 3 | 0 | 791 | — |
| 2656 | `mix_idea_aquarium_blue` | 3 | 0 | 791 | — |
| 2657 | `mix_idea_cinema_ice` | 3 | 0 | 791 | — |
| 2658 | `mix_idea_creek_sky` | 3 | 0 | 791 | — |
| 2659 | `mix_idea_lantern_next_table` | 3 | 0 | 791 | — |
| 2660 | `mix_idea_inn_leftovers` | 3 | 0 | 791 | — |
| 2661 | `mix_idea_attic_book` | 3 | 0 | 791 | — |
| 2662 | `mix_idea_park_night_can` | 3 | 0 | 791 | — |
| 2663 | `mix_idea_club_sound` | 3 | 0 | 791 | — |
| 2664 | `mix_idea_seat_cola` | 3 | 0 | 791 | — |
| 2665 | `mix_idea_sento_milk` | 3 | 0 | 791 | — |
| 2666 | `mix_idea_kumicho_ginger` | 3 | 1 | 792 | 772 |
| 2667 | `mix_idea_souq_orange` | 3 | 0 | 792 | — |
| 2668 | `mix_idea_naru_wafer` | 3 | 0 | 792 | — |
| 2669 | `mix_idea_naru_guess` | 3 | 0 | 792 | — |
| 2670 | `mix_idea_adam_lychee` | 3 | 0 | 792 | — |
| 2671 | `mix_idea_minto_windmill` | 3 | 0 | 792 | — |
| 2672 | `mix_idea_ageha_seeds` | 3 | 1 | 793 | 773 |
| 2673 | `mix_idea_kuraudo_card` | 3 | 0 | 793 | — |
| 2674 | `mix_idea_shishark_iceberg` | 3 | 0 | 793 | — |
| 2675 | `mix_idea_enmaku_lemon` | 3 | 0 | 793 | — |
| 2676 | `mix_idea_steve_bottle` | 3 | 0 | 793 | — |
| 2677 | `mix_idea_volk_label` | 3 | 0 | 793 | — |
| 2678 | `mix_idea_longlong_dew` | 3 | 0 | 793 | — |
| 2679 | `mix_idea_alley_tea` | 3 | 0 | 793 | — |
| 2680 | `mix_idea_festa_candy` | 3 | 0 | 793 | — |
| 2681 | `mix_idea_steve_escape` | 3 | 0 | 793 | — |
| 2682 | `mix_idea_enmaku_cake` | 3 | 0 | 793 | — |
| 2683 | `mix_idea_longlong_flower` | 3 | 1 | 794 | 774 |
| 2684 | `mix_idea_festa_easy` | 3 | 0 | 794 | — |
| 2685 | `mix_idea_volk_jam` | 3 | 0 | 794 | — |
| 2686 | `mix_idea_naru_luqaimat` | 3 | 0 | 794 | — |
| 2687 | `mix_idea_home_eyes_closed` | 3 | 0 | 794 | — |
| 2688 | `mix_idea_home_cream` | 3 | 0 | 794 | — |
| 2689 | `mix_idea_home_blanket` | 3 | 0 | 794 | — |
| 2690 | `mix_idea_home_fridge` | 3 | 0 | 794 | — |
| 2691 | `mix_idea_home_drop` | 3 | 0 | 794 | — |
| 2692 | `mix_idea_home_ash` | 3 | 0 | 794 | — |
| 2693 | `mix_idea_home_two_lights` | 3 | 0 | 794 | — |
| 2694 | `mix_idea_home_breakfast` | 3 | 0 | 794 | — |
| 2695 | `mix_idea_home_south_wind` | 3 | 0 | 794 | — |
| 2696 | `mix_idea_home_star` | 3 | 0 | 794 | — |
| 2697 | `mix_idea_home_tins` | 3 | 0 | 794 | — |
| 2698 | `mix_idea_home_snow_roof` | 3 | 0 | 794 | — |

### `data/dialogue/mukai_shift.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2699 | `mukai_shift_after_coffee_0` | 3 | 1 | 795 | 775 |
| 2700 | `mukai_shift_after_coffee_1` | 3 | 1 | 796 | 776 |
| 2701 | `mukai_shift_light_break_0` | 3 | 0 | 796 | — |
| 2702 | `mukai_shift_light_break_1` | 3 | 0 | 796 | — |
| 2703 | `mukai_shift_sweet_latte_0` | 3 | 0 | 796 | — |
| 2704 | `mukai_shift_sweet_latte_1` | 3 | 0 | 796 | — |
| 2705 | `mukai_shift_slow_heavy_0` | 3 | 0 | 796 | — |
| 2706 | `mukai_shift_slow_heavy_1` | 3 | 0 | 796 | — |
| 2707 | `mukai_shift_first_timer_0` | 3 | 0 | 796 | — |
| 2708 | `mukai_shift_first_timer_1` | 3 | 0 | 796 | — |
| 2709 | `mukai_shift_anything_fine_0` | 3 | 0 | 796 | — |
| 2710 | `mukai_shift_anything_fine_1` | 3 | 1 | 797 | 777 |
| 2711 | `mukai_shift_tokyo_like_0` | 3 | 0 | 797 | — |
| 2712 | `mukai_shift_tokyo_like_1` | 3 | 1 | 798 | 778 |
| 2713 | `mukai_shift_celebration_0` | 3 | 0 | 798 | — |
| 2714 | `mukai_shift_celebration_1` | 3 | 0 | 798 | — |

### `data/dialogue/petit_shuraba.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2715 | `petit_notice_rio` | 3 | 1 | 799 | 779 |
| 2716 | `petit_notice_tsumugi` | 3 | 0 | 799 | — |
| 2717 | `petit_notice_ageha` | 3 | 0 | 799 | — |
| 2718 | `petit_notice_samechan` | 3 | 0 | 799 | — |
| 2719 | `petit_notice_hiyori` | 3 | 1 | 800 | 780 |
| 2720 | `petit_notice_mashiro` | 3 | 0 | 800 | — |
| 2721 | `petit_notice_minto` | 3 | 0 | 800 | — |
| 2722 | `petit_notice_noor` | 3 | 0 | 800 | — |
| 2723 | `petit_date_call` | 3 | 0 | 800 | — |
| 2724 | `petit_date_call_tsumugi` | 3 | 0 | 800 | — |
| 2725 | `petit_date_call_minto` | 3 | 0 | 800 | — |
| 2726 | `petit_date_call_rio` | 3 | 0 | 800 | — |
| 2727 | `petit_date_call_ageha` | 3 | 0 | 800 | — |
| 2728 | `petit_date_call_samechan` | 3 | 0 | 800 | — |
| 2729 | `petit_date_call_hiyori` | 3 | 0 | 800 | — |
| 2730 | `petit_date_call_mashiro` | 3 | 0 | 800 | — |
| 2731 | `petit_date_call_close` | 3 | 0 | 800 | — |
| 2732 | `petit_lime_misfire_open` | 3 | 0 | 800 | — |
| 2733 | `petit_lime_misfire_close` | 3 | 0 | 800 | — |
| 2734 | `petit_cross_open` | 3 | 0 | 800 | — |
| 2735 | `petit_cross_host_minto` | 3 | 0 | 800 | — |
| 2736 | `petit_cross_host_rio` | 3 | 0 | 800 | — |
| 2737 | `petit_cross_host_ageha` | 3 | 0 | 800 | — |
| 2738 | `petit_cross_host_samechan` | 3 | 0 | 800 | — |
| 2739 | `petit_cross_guest_tsumugi` | 3 | 0 | 800 | — |
| 2740 | `petit_cross_guest_minto` | 3 | 0 | 800 | — |
| 2741 | `petit_cross_guest_rio` | 3 | 0 | 800 | — |
| 2742 | `petit_cross_guest_ageha` | 3 | 0 | 800 | — |
| 2743 | `petit_cross_guest_samechan` | 3 | 0 | 800 | — |
| 2744 | `petit_cross_guest_hiyori` | 3 | 0 | 800 | — |
| 2745 | `petit_cross_close` | 3 | 2 | 802 | 781、782 |
| 2746 | `petit_sumi_reservation` | 3 | 0 | 802 | — |
| 2747 | `petit_cinema_row` | 3 | 1 | 803 | 783 |
| 2748 | `petit_naru_warning` | 3 | 0 | 803 | — |

### `data/dialogue/relationship_conflicts.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2749 | `ch3_shuraba_open` | 3 | 0 | 803 | — |
| 2750 | `ch3_shuraba_tsumugi` | 3 | 0 | 803 | — |
| 2751 | `ch3_shuraba_minto` | 3 | 0 | 803 | — |
| 2752 | `ch3_shuraba_rio` | 3 | 0 | 803 | — |
| 2753 | `ch3_shuraba_mashiro` | 3 | 0 | 803 | — |
| 2754 | `ch3_shuraba_samechan` | 3 | 0 | 803 | — |
| 2755 | `ch3_shuraba_hiyori` | 3 | 0 | 803 | — |
| 2756 | `ch3_shuraba_steve` | 3 | 0 | 803 | — |
| 2757 | `tournament_evening_overlap` | 3 | 0 | 803 | — |
| 2758 | `shuraba_noor_call` | 3 | 0 | 803 | — |
| 2759 | `shuraba_open` | 3 | 1 | 804 | 784 |
| 2760 | `shuraba_accountability` | 3 | 0 | 804 | — |
| 2761 | `shuraba_minto` | 3 | 0 | 804 | — |
| 2762 | `shuraba_tsumugi` | 3 | 0 | 804 | — |
| 2763 | `shuraba_rio` | 3 | 1 | 805 | 785 |
| 2764 | `shuraba_ageha` | 3 | 0 | 805 | — |
| 2765 | `shuraba_mashiro` | 3 | 0 | 805 | — |
| 2766 | `shuraba_samechan` | 3 | 1 | 806 | 786 |
| 2767 | `shuraba_hiyori` | 3 | 0 | 806 | — |
| 2768 | `shuraba_noor` | 3 | 1 | 807 | 787 |
| 2769 | `shuraba_talk_minto` | 3 | 0 | 807 | — |
| 2770 | `shuraba_talk_tsumugi` | 3 | 0 | 807 | — |
| 2771 | `shuraba_talk_rio` | 3 | 1 | 808 | 788 |
| 2772 | `shuraba_talk_ageha` | 3 | 0 | 808 | — |
| 2773 | `shuraba_talk_mashiro` | 3 | 0 | 808 | — |
| 2774 | `shuraba_talk_samechan` | 3 | 0 | 808 | — |
| 2775 | `shuraba_talk_hiyori` | 3 | 1 | 809 | 789 |
| 2776 | `shuraba_talk_noor` | 3 | 0 | 809 | — |
| 2777 | `shuraba_sumi_cover` | 3 | 1 | 810 | 790 |

### `data/dialogue/roaming_guests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2778 | `roam_uezono_first` | 3 | 0 | 810 | — |
| 2779 | `roam_uezono_a` | 3 | 0 | 810 | — |
| 2780 | `roam_uezono_b` | 3 | 1 | 811 | 791 |
| 2781 | `roam_uezono_c` | 3 | 0 | 811 | — |
| 2782 | `roam_dr_charcoal_first` | 3 | 0 | 811 | — |
| 2783 | `roam_dr_charcoal_a` | 3 | 0 | 811 | — |
| 2784 | `roam_dr_charcoal_b` | 3 | 2 | 813 | 792、793 |
| 2785 | `roam_dr_charcoal_c` | 3 | 0 | 813 | — |
| 2786 | `roam_sensu_first` | 3 | 0 | 813 | — |
| 2787 | `roam_sensu_a` | 3 | 0 | 813 | — |
| 2788 | `roam_sensu_b` | 3 | 0 | 813 | — |
| 2789 | `roam_sensu_c` | 3 | 0 | 813 | — |
| 2790 | `roam_adam_first` | 3 | 0 | 813 | — |
| 2791 | `roam_adam_a` | 3 | 0 | 813 | — |
| 2792 | `roam_adam_b` | 3 | 0 | 813 | — |
| 2793 | `roam_adam_c` | 3 | 0 | 813 | — |
| 2794 | `roam_rio_first` | 3 | 0 | 813 | — |
| 2795 | `roam_rio_a` | 3 | 0 | 813 | — |
| 2796 | `roam_rio_b` | 3 | 0 | 813 | — |
| 2797 | `roam_rio_c` | 3 | 0 | 813 | — |
| 2798 | `roam_tsumugi_first` | 3 | 0 | 813 | — |
| 2799 | `roam_tsumugi_a` | 3 | 0 | 813 | — |
| 2800 | `roam_tsumugi_b` | 3 | 0 | 813 | — |
| 2801 | `roam_tsumugi_c` | 3 | 0 | 813 | — |
| 2802 | `roam_naru_first` | 3 | 0 | 813 | — |
| 2803 | `roam_naru_a` | 3 | 0 | 813 | — |
| 2804 | `roam_naru_b` | 3 | 0 | 813 | — |
| 2805 | `roam_naru_c` | 3 | 0 | 813 | — |
| 2806 | `roam_minto_first` | 3 | 0 | 813 | — |
| 2807 | `roam_minto_a` | 3 | 0 | 813 | — |
| 2808 | `roam_minto_b` | 3 | 0 | 813 | — |
| 2809 | `roam_minto_c` | 3 | 0 | 813 | — |
| 2810 | `roam_samechan_first` | 3 | 0 | 813 | — |
| 2811 | `roam_samechan_a` | 3 | 0 | 813 | — |
| 2812 | `roam_samechan_b` | 3 | 0 | 813 | — |
| 2813 | `roam_samechan_c` | 3 | 0 | 813 | — |
| 2814 | `roam_ageha_first` | 3 | 0 | 813 | — |
| 2815 | `roam_ageha_a` | 3 | 1 | 814 | 794 |
| 2816 | `roam_ageha_b` | 3 | 0 | 814 | — |
| 2817 | `roam_ageha_c` | 3 | 0 | 814 | — |
| 2818 | `roam_kumicho_first` | 3 | 0 | 814 | — |
| 2819 | `roam_kumicho_a` | 3 | 1 | 815 | 795 |
| 2820 | `roam_kumicho_b` | 3 | 0 | 815 | — |
| 2821 | `roam_kumicho_c` | 3 | 0 | 815 | — |
| 2822 | `roam_kuraudo_first` | 3 | 0 | 815 | — |
| 2823 | `roam_kuraudo_a` | 3 | 0 | 815 | — |
| 2824 | `roam_kuraudo_b` | 3 | 0 | 815 | — |
| 2825 | `roam_kuraudo_c` | 3 | 0 | 815 | — |
| 2826 | `roam_volk_first` | 3 | 1 | 816 | 796 |
| 2827 | `roam_volk_a` | 3 | 1 | 817 | 797 |
| 2828 | `roam_volk_b` | 3 | 0 | 817 | — |
| 2829 | `roam_volk_c` | 3 | 0 | 817 | — |
| 2830 | `roam_ayatori_first` | 3 | 0 | 817 | — |
| 2831 | `roam_ayatori_a` | 3 | 0 | 817 | — |
| 2832 | `roam_ayatori_b` | 3 | 0 | 817 | — |
| 2833 | `roam_ayatori_c` | 3 | 1 | 818 | 798 |
| 2834 | `roam_steve_first` | 3 | 0 | 818 | — |
| 2835 | `roam_steve_a` | 3 | 1 | 819 | 799 |
| 2836 | `roam_steve_b` | 3 | 0 | 819 | — |
| 2837 | `roam_steve_c` | 3 | 1 | 820 | 800 |
| 2838 | `roam_mashiro_first` | 3 | 0 | 820 | — |
| 2839 | `roam_mashiro_a` | 3 | 0 | 820 | — |
| 2840 | `roam_mashiro_b` | 3 | 1 | 821 | 801 |
| 2841 | `roam_mashiro_c` | 3 | 0 | 821 | — |
| 2842 | `roam_emil_first` | 3 | 0 | 821 | — |
| 2843 | `roam_emil_a` | 3 | 0 | 821 | — |
| 2844 | `roam_emil_b` | 3 | 3 | 824 | 802、803、804 |
| 2845 | `roam_emil_c` | 3 | 0 | 824 | — |
| 2846 | `roam_tetsuko_first` | 3 | 0 | 824 | — |
| 2847 | `roam_tetsuko_a` | 3 | 0 | 824 | — |
| 2848 | `roam_tetsuko_b` | 3 | 0 | 824 | — |
| 2849 | `roam_tetsuko_c` | 3 | 0 | 824 | — |
| 2850 | `roam_hiyori_first` | 3 | 0 | 824 | — |
| 2851 | `roam_hiyori_a` | 3 | 0 | 824 | — |
| 2852 | `roam_hiyori_b` | 3 | 0 | 824 | — |
| 2853 | `roam_hiyori_c` | 3 | 0 | 824 | — |
| 2854 | `roam_hiyori_d` | 3 | 0 | 824 | — |
| 2855 | `roam_hiyori_e` | 3 | 0 | 824 | — |
| 2856 | `roam_hiyori_f` | 3 | 0 | 824 | — |
| 2857 | `roam_hiyori_g` | 3 | 1 | 825 | 805 |
| 2858 | `roam_hiyori_h` | 3 | 1 | 826 | 806 |
| 2859 | `roam_dubai_naru_first` | 3 | 0 | 826 | — |
| 2860 | `roam_dubai_naru_a` | 3 | 0 | 826 | — |
| 2861 | `roam_dubai_naru_b` | 3 | 0 | 826 | — |
| 2862 | `roam_dubai_naru_c` | 3 | 2 | 828 | 807、808 |
| 2863 | `roam_master_hookah_first` | 3 | 0 | 828 | — |
| 2864 | `roam_master_hookah_a` | 3 | 1 | 829 | 809 |
| 2865 | `roam_master_hookah_b` | 3 | 1 | 830 | 810 |
| 2866 | `roam_master_hookah_c` | 3 | 0 | 830 | — |
| 2867 | `roam_da_silva_first` | 3 | 0 | 830 | — |
| 2868 | `roam_da_silva_a` | 3 | 1 | 831 | 811 |
| 2869 | `roam_da_silva_b` | 3 | 0 | 831 | — |
| 2870 | `roam_da_silva_c` | 3 | 0 | 831 | — |
| 2871 | `roam_sheikh_first` | 3 | 0 | 831 | — |
| 2872 | `roam_sheikh_a` | 3 | 0 | 831 | — |
| 2873 | `roam_sheikh_b` | 3 | 0 | 831 | — |
| 2874 | `roam_sheikh_c` | 3 | 0 | 831 | — |

### `data/dialogue/samechan.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2875 | `samechan.info` | 3 | 0 | 831 | — |
| 2876 | `samechan_first_encounter` | 3 | 1 | 832 | 812 |
| 2877 | `samechan_shop_first` | 3 | 2 | 834 | 813、814 |
| 2878 | `samechan_shop_repeat_0` | 3 | 0 | 834 | — |
| 2879 | `samechan_shop_repeat_1` | 3 | 0 | 834 | — |
| 2880 | `samechan_shop_quiet_seat` | 3 | 0 | 834 | — |
| 2881 | `samechan_shop_closing_check` | 3 | 0 | 834 | — |
| 2882 | `samechan_shop_bond_question` | 3 | 1 | 835 | 815 |
| 2883 | `samechan_shop_heart4` | 3 | 2 | 837 | 816、817 |
| 2884 | `samechan_shop_heart5` | 3 | 0 | 837 | — |
| 2885 | `samechan_shop_unwell` | 3 | 2 | 839 | 818、819 |
| 2886 | `samechan_shop_cinema_impression` | 3 | 1 | 840 | 820 |
| 2887 | `samechan_shop_minto_gift` | 3 | 0 | 840 | — |
| 2888 | `samechan_shop_sofa_test` | 3 | 0 | 840 | — |
| 2889 | `samechan_shop_own_seat` | 3 | 1 | 841 | 821 |
| 2890 | `samechan_shop_look_away` | 3 | 1 | 842 | 822 |
| 2891 | `samechan_bond_finale` | 3 | 1 | 843 | 823 |
| 2892 | `samechan_future_private_swimming` | 3 | 0 | 843 | — |
| 2893 | `samechan_future_private_name` | 3 | 0 | 843 | — |
| 2894 | `outing_samechan_1` | 3 | 1 | 844 | 824 |

### `data/dialogue/shop_guest_pairs.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2895 | `shop_guest_rio_minto` | 3 | 0 | 844 | — |
| 2896 | `shop_guest_adam_naru` | 3 | 0 | 844 | — |
| 2897 | `shop_guest_samechan_kuraudo` | 3 | 0 | 844 | — |
| 2898 | `shop_guest_kuraudo_ageha` | 3 | 0 | 844 | — |
| 2899 | `shop_guest_volk_steve` | 3 | 0 | 844 | — |
| 2900 | `shop_guest_steve_ayatori` | 3 | 0 | 844 | — |

### `data/dialogue/visit_chains.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2901 | `ch2_chain_bandai_1` | 3 | 7 | 851 | 1053、1054、1055、1056、1057、1058、1059 |
| 2902 | `ch2_chain_bandai_2` | 3 | 3 | 854 | 1060、1061、1062 |
| 2903 | `ch2_chain_bandai_3` | 3 | 5 | 859 | 1063、1064、1065、1066、1067 |
| 2904 | `ch2_chain_newcomer_1` | 3 | 3 | 862 | 1068、1069、1070 |
| 2905 | `ch2_chain_newcomer_2` | 3 | 3 | 865 | 1071、1072、1073 |
| 2906 | `ch2_chain_newcomer_3` | 3 | 1 | 866 | 1074 |
| 2907 | `ch2_chain_question_1` | 3 | 1 | 867 | 1075 |
| 2908 | `ch2_chain_question_2` | 3 | 1 | 868 | 1076 |
| 2909 | `ch3_chain_tofu_1` | 3 | 0 | 868 | — |
| 2910 | `ch3_chain_tofu_2` | 3 | 1 | 869 | 1077 |
| 2911 | `ch3_chain_tofu_3` | 3 | 0 | 869 | — |
| 2912 | `ch4_chain_bowl_1` | 3 | 0 | 869 | — |
| 2913 | `ch4_chain_bowl_2` | 3 | 1 | 870 | 1078 |
| 2914 | `ch4_chain_bowl_3` | 3 | 3 | 873 | 1079、1080、1081 |
| 2915 | `ch4_chain_spice_1` | 3 | 1 | 874 | 1082 |
| 2916 | `ch4_chain_spice_2` | 3 | 0 | 874 | — |
| 2917 | `ch4_chain_spice_3` | 3 | 2 | 876 | 1083、1084 |
| 2918 | `ch5_chain_guest_1` | 3 | 1 | 877 | 1085 |
| 2919 | `ch5_chain_guest_2` | 3 | 0 | 877 | — |
| 2920 | `ch5_chain_guest_3` | 3 | 1 | 878 | 1086 |
| 2921 | `ch5_chain_gift_1` | 3 | 0 | 878 | — |
| 2922 | `ch5_chain_gift_2` | 3 | 1 | 879 | 1087 |
| 2923 | `ch5_chain_flag_1` | 3 | 1 | 880 | 1088 |
| 2924 | `ch5_chain_flag_2` | 3 | 0 | 880 | — |
| 2925 | `ch5_chain_flag_3` | 3 | 1 | 881 | 1089 |
| 2926 | `ch5_chain_pair_1` | 3 | 2 | 883 | 1090、1091 |
| 2927 | `ch5_chain_pair_2` | 3 | 5 | 888 | 1092、1093、1094、1095、1096 |
| 2928 | `ch4_chain_master_1` | 3 | 2 | 890 | 1097、1098 |
| 2929 | `ch4_chain_master_2` | 3 | 1 | 891 | 1099 |
| 2930 | `ch4_chain_tea_1` | 3 | 0 | 891 | — |
| 2931 | `ch4_chain_tea_2` | 3 | 2 | 893 | 1100、1101 |
| 2932 | `ch5_chain_naru_towel_1` | 3 | 1 | 894 | 1102 |
| 2933 | `ch5_chain_naru_towel_2` | 3 | 0 | 894 | — |
| 2934 | `ch5_chain_minto_paper_1` | 3 | 1 | 895 | 1103 |
| 2935 | `ch5_chain_minto_paper_2` | 3 | 0 | 895 | — |
| 2936 | `ch5_chain_rio_tag_1` | 3 | 1 | 896 | 1104 |
| 2937 | `ch5_chain_rio_tag_2` | 3 | 0 | 896 | — |
| 2938 | `ch5_chain_samechan_tail_1` | 3 | 0 | 896 | — |
| 2939 | `ch5_chain_samechan_tail_2` | 3 | 0 | 896 | — |
| 2940 | `ch5_chain_ageha_straw_1` | 3 | 1 | 897 | 1105 |
| 2941 | `ch5_chain_ageha_straw_2` | 3 | 1 | 898 | 1106 |
| 2942 | `ch5_chain_saku_window_1` | 3 | 0 | 898 | — |
| 2943 | `ch5_chain_saku_window_2` | 3 | 0 | 898 | — |
| 2944 | `ch5_chain_volk_menu_1` | 3 | 1 | 899 | 1107 |
| 2945 | `ch5_chain_volk_menu_2` | 3 | 0 | 899 | — |
| 2946 | `ch5_chain_adam_lid_1` | 3 | 0 | 899 | — |
| 2947 | `ch5_chain_adam_lid_2` | 3 | 0 | 899 | — |
| 2948 | `ch5_chain_kumicho_stone_1` | 3 | 0 | 899 | — |
| 2949 | `ch5_chain_kumicho_stone_2` | 3 | 2 | 901 | 1108、1109 |
| 2950 | `ch5_chain_rei_silence_1` | 3 | 0 | 901 | — |
| 2951 | `ch5_chain_rei_silence_2` | 3 | 0 | 901 | — |
| 2952 | `ch5_chain_sumi_seat_1` | 3 | 0 | 901 | — |
| 2953 | `ch5_chain_sumi_seat_2` | 3 | 1 | 902 | 1110 |
| 2954 | `ch5_chain_tsumugi_plate_1` | 3 | 1 | 903 | 1111 |
| 2955 | `ch5_chain_tsumugi_plate_2` | 3 | 0 | 903 | — |
| 2956 | `ch5_chain_hiyori_bag_1` | 3 | 1 | 904 | 1112 |
| 2957 | `ch5_chain_hiyori_bag_2` | 3 | 0 | 904 | — |
| 2958 | `ch5_chain_mashiro_handle_1` | 3 | 1 | 905 | 1113 |
| 2959 | `ch5_chain_mashiro_handle_2` | 3 | 1 | 906 | 1114 |
| 2960 | `ch5_chain_noor_photo_1` | 3 | 1 | 907 | 1115 |
| 2961 | `ch5_chain_noor_photo_2` | 3 | 0 | 907 | — |
| 2962 | `ch5_chain_wang_pupil_1` | 3 | 2 | 909 | 1116、1117 |
| 2963 | `ch5_chain_wang_pupil_2` | 3 | 1 | 910 | 1118 |
| 2964 | `ch5_chain_wang_dish_1` | 3 | 2 | 912 | 1119、1120 |
| 2965 | `ch5_chain_wang_dish_2` | 3 | 0 | 912 | — |

## [ボドゲカフェの台本・絵本](coverage/04.md)

### `data/dialogue/trpg_apple_thief.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 2966 | `apple-thief.book` | 3 | 4 | 916 | 825、826、827、828 |
| 2967 | `trpg_apple_thief_intro` | 3 | 2 | 918 | 829、830 |
| 2968 | `trpg_apple_thief_listen` | 3 | 0 | 918 | — |
| 2969 | `trpg_apple_thief_listen_success` | 3 | 0 | 918 | — |
| 2970 | `trpg_apple_thief_listen_mixed` | 3 | 0 | 918 | — |
| 2971 | `trpg_apple_thief_listen_trouble` | 3 | 0 | 918 | — |
| 2972 | `trpg_apple_thief_prepare_success` | 3 | 0 | 918 | — |
| 2973 | `trpg_apple_thief_prepare_mixed` | 3 | 0 | 918 | — |
| 2974 | `trpg_apple_thief_prepare_trouble` | 3 | 0 | 918 | — |
| 2975 | `trpg_apple_thief_serve_success` | 3 | 0 | 918 | — |
| 2976 | `trpg_apple_thief_serve_mixed` | 3 | 0 | 918 | — |
| 2977 | `trpg_apple_thief_serve_trouble` | 3 | 0 | 918 | — |
| 2978 | `trpg_apple_thief_sleeve_intro` | 3 | 0 | 918 | — |
| 2979 | `trpg_apple_thief_sleeve_plates` | 3 | 0 | 918 | — |
| 2980 | `trpg_apple_thief_sleeve_wink` | 3 | 0 | 918 | — |
| 2981 | `trpg_apple_thief_cape_intro` | 3 | 0 | 918 | — |
| 2982 | `trpg_apple_thief_cape_tart` | 3 | 0 | 918 | — |
| 2983 | `trpg_apple_thief_cape_hand` | 3 | 0 | 918 | — |
| 2984 | `trpg_apple_thief_consult_hiyori` | 3 | 0 | 918 | — |
| 2985 | `trpg_apple_thief_consult_hiyori_review` | 3 | 0 | 918 | — |
| 2986 | `trpg_apple_thief_consult_tsumugi` | 3 | 0 | 918 | — |
| 2987 | `trpg_apple_thief_consult_tsumugi_review` | 3 | 0 | 918 | — |
| 2988 | `trpg_apple_thief_preparation` | 3 | 0 | 918 | — |
| 2989 | `trpg_apple_thief_serving` | 3 | 0 | 918 | — |
| 2990 | `trpg_apple_thief_epilogue` | 3 | 1 | 919 | 831 |
| 2991 | `trpg_apple_thief_clue_recipe_notebook` | 3 | 0 | 919 | — |
| 2992 | `trpg_apple_thief_clue_recipe_tree` | 3 | 0 | 919 | — |
| 2993 | `trpg_apple_thief_clue_recipe_portrait` | 3 | 1 | 920 | 832 |
| 2994 | `trpg_apple_thief_clue_recipe_shelf` | 3 | 0 | 920 | — |
| 2995 | `trpg_apple_thief_clue_recipe_notice` | 3 | 1 | 921 | 833 |
| 2996 | `trpg_apple_thief_clue_recipe_chair` | 3 | 0 | 921 | — |
| 2997 | `trpg_apple_thief_clue_smoke_notebook` | 3 | 0 | 921 | — |
| 2998 | `trpg_apple_thief_clue_smoke_tree` | 3 | 0 | 921 | — |
| 2999 | `trpg_apple_thief_clue_smoke_portrait` | 3 | 0 | 921 | — |
| 3000 | `trpg_apple_thief_clue_smoke_shelf` | 3 | 0 | 921 | — |
| 3001 | `trpg_apple_thief_clue_smoke_notice` | 3 | 0 | 921 | — |
| 3002 | `trpg_apple_thief_clue_smoke_chair` | 3 | 0 | 921 | — |
| 3003 | `trpg_apple_thief_clue_letter_notebook` | 3 | 1 | 922 | 834 |
| 3004 | `trpg_apple_thief_clue_letter_tree` | 3 | 0 | 922 | — |
| 3005 | `trpg_apple_thief_clue_letter_portrait` | 3 | 0 | 922 | — |
| 3006 | `trpg_apple_thief_clue_letter_shelf` | 3 | 1 | 923 | 835 |
| 3007 | `trpg_apple_thief_clue_letter_notice` | 3 | 0 | 923 | — |
| 3008 | `trpg_apple_thief_clue_letter_chair` | 3 | 0 | 923 | — |
| 3009 | `trpg_apple_thief_choice_trap_bell` | 3 | 0 | 923 | — |
| 3010 | `trpg_apple_thief_choice_trap_fake` | 3 | 0 | 923 | — |
| 3011 | `trpg_apple_thief_choice_trap_trail` | 3 | 0 | 923 | — |
| 3012 | `trpg_apple_thief_choice_post_study` | 3 | 2 | 925 | 836、837 |
| 3013 | `trpg_apple_thief_choice_post_greenhouse` | 3 | 0 | 925 | — |
| 3014 | `trpg_apple_thief_choice_post_hall` | 3 | 0 | 925 | — |
| 3015 | `trpg_apple_thief_choice_confront_catch` | 3 | 0 | 925 | — |
| 3016 | `trpg_apple_thief_choice_confront_listen` | 3 | 0 | 925 | — |
| 3017 | `trpg_apple_thief_choice_confront_offer` | 3 | 0 | 925 | — |
| 3018 | `trpg_apple_thief_ending_notebook-home` | 3 | 1 | 926 | 838 |
| 3019 | `trpg_apple_thief_ending_one-more` | 3 | 0 | 926 | — |
| 3020 | `trpg_apple_thief_ending_apple-letter` | 3 | 0 | 926 | — |
| 3021 | `trpg_apple_thief_ending_encore` | 3 | 0 | 926 | — |
| 3022 | `trpg_apple_thief_debrief_smooth` | 3 | 0 | 926 | — |
| 3023 | `trpg_apple_thief_debrief_with_detour` | 3 | 0 | 926 | — |
| 3024 | `trpg_apple_thief_declare_listen_door` | 3 | 0 | 926 | — |
| 3025 | `trpg_apple_thief_declare_listen_guests` | 3 | 0 | 926 | — |
| 3026 | `trpg_apple_thief_declare_listen_sketch` | 3 | 0 | 926 | — |
| 3027 | `trpg_apple_thief_declare_twist_voice` | 3 | 0 | 926 | — |
| 3028 | `trpg_apple_thief_declare_twist_tray` | 3 | 0 | 926 | — |
| 3029 | `trpg_apple_thief_declare_twist_watch` | 3 | 0 | 926 | — |
| 3030 | `trpg_apple_thief_declare_prepare_carry` | 3 | 0 | 926 | — |
| 3031 | `trpg_apple_thief_declare_prepare_set` | 3 | 0 | 926 | — |
| 3032 | `trpg_apple_thief_declare_prepare_map` | 3 | 0 | 926 | — |
| 3033 | `trpg_apple_thief_declare_serve_front` | 3 | 0 | 926 | — |
| 3034 | `trpg_apple_thief_declare_serve_sketch` | 3 | 0 | 926 | — |
| 3035 | `trpg_apple_thief_declare_serve_words` | 3 | 0 | 926 | — |
| 3036 | `trpg_apple_thief_make_hiyori_hiyori_rosa` | 3 | 0 | 926 | — |
| 3037 | `trpg_apple_thief_aside_hiyori_hiyori_rosa` | 3 | 0 | 926 | — |
| 3038 | `trpg_apple_thief_after_hiyori_hiyori_rosa` | 3 | 0 | 926 | — |
| 3039 | `trpg_apple_thief_make_hiyori_hiyori_marta` | 3 | 0 | 926 | — |
| 3040 | `trpg_apple_thief_make_tsumugi_tsumugi_shion` | 3 | 0 | 926 | — |
| 3041 | `trpg_apple_thief_make_tsumugi_tsumugi_nocto` | 3 | 0 | 926 | — |
| 3042 | `trpg_apple_thief_session_zero_open` | 3 | 0 | 926 | — |
| 3043 | `trpg_apple_thief_session_zero_close` | 3 | 0 | 926 | — |
| 3044 | `trpg_apple_thief_ask_recipe_rumor` | 3 | 0 | 926 | — |
| 3045 | `trpg_apple_thief_ask_recipe_master` | 3 | 0 | 926 | — |
| 3046 | `trpg_apple_thief_ask_recipe_origin` | 3 | 0 | 926 | — |
| 3047 | `trpg_apple_thief_ask_recipe_guests` | 3 | 0 | 926 | — |
| 3048 | `trpg_apple_thief_ask_smoke_rumor` | 3 | 0 | 926 | — |
| 3049 | `trpg_apple_thief_ask_smoke_master` | 3 | 0 | 926 | — |
| 3050 | `trpg_apple_thief_ask_smoke_origin` | 3 | 0 | 926 | — |
| 3051 | `trpg_apple_thief_ask_smoke_guests` | 3 | 0 | 926 | — |
| 3052 | `trpg_apple_thief_ask_letter_rumor` | 3 | 0 | 926 | — |
| 3053 | `trpg_apple_thief_ask_letter_master` | 3 | 0 | 926 | — |
| 3054 | `trpg_apple_thief_ask_letter_origin` | 3 | 0 | 926 | — |
| 3055 | `trpg_apple_thief_ask_letter_guests` | 3 | 0 | 926 | — |
| 3056 | `trpg_apple_thief_discuss_recipe` | 3 | 0 | 926 | — |
| 3057 | `trpg_apple_thief_discuss_smoke` | 3 | 0 | 926 | — |
| 3058 | `trpg_apple_thief_discuss_letter` | 3 | 0 | 926 | — |
| 3059 | `trpg_apple_thief_twist_intro` | 3 | 0 | 926 | — |
| 3060 | `trpg_apple_thief_choice_tactic_calm` | 3 | 0 | 926 | — |
| 3061 | `trpg_apple_thief_choice_tactic_use` | 3 | 0 | 926 | — |
| 3062 | `trpg_apple_thief_choice_tactic_inspect` | 3 | 0 | 926 | — |
| 3063 | `trpg_apple_thief_twist_success` | 3 | 0 | 926 | — |
| 3064 | `trpg_apple_thief_twist_mixed` | 3 | 1 | 927 | 839 |
| 3065 | `trpg_apple_thief_twist_trouble` | 3 | 0 | 927 | — |
| 3066 | `trpg_apple_thief_make_hiyori_hiyori_rosa_regulara` | 3 | 0 | 927 | — |
| 3067 | `trpg_apple_thief_make_hiyori_hiyori_marta_regulara` | 3 | 0 | 927 | — |
| 3068 | `trpg_apple_thief_make_tsumugi_tsumugi_shion_regularb` | 3 | 0 | 927 | — |
| 3069 | `trpg_apple_thief_make_tsumugi_tsumugi_nocto_regularb` | 3 | 1 | 928 | 840 |

### `data/dialogue/trpg_club.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3070 | `trpg_club` | 3 | 0 | 928 | — |

### `data/dialogue/trpg_doll_requiem.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3071 | `doll-requiem.book` | 3 | 3 | 931 | 841、842、843 |
| 3072 | `trpg_doll_requiem_session_zero_open` | 3 | 0 | 931 | — |
| 3073 | `trpg_doll_requiem_session_zero_close` | 3 | 0 | 931 | — |
| 3074 | `trpg_doll_requiem_make_ageha_ageha_kirara` | 3 | 0 | 931 | — |
| 3075 | `trpg_doll_requiem_make_ageha_ageha_marie` | 3 | 0 | 931 | — |
| 3076 | `trpg_doll_requiem_make_hiyori_hiyori_cecilia` | 3 | 0 | 931 | — |
| 3077 | `trpg_doll_requiem_make_hiyori_hiyori_chloe` | 3 | 0 | 931 | — |
| 3078 | `trpg_doll_requiem_aside_hiyori_hiyori_chloe` | 3 | 0 | 931 | — |
| 3079 | `trpg_doll_requiem_after_hiyori_hiyori_chloe` | 3 | 0 | 931 | — |
| 3080 | `trpg_doll_requiem_intro` | 3 | 0 | 931 | — |
| 3081 | `trpg_doll_requiem_listen` | 3 | 0 | 931 | — |
| 3082 | `trpg_doll_requiem_listen_success` | 3 | 1 | 932 | 844 |
| 3083 | `trpg_doll_requiem_listen_mixed` | 3 | 0 | 932 | — |
| 3084 | `trpg_doll_requiem_listen_trouble` | 3 | 0 | 932 | — |
| 3085 | `trpg_doll_requiem_declare_listen_hearth` | 3 | 0 | 932 | — |
| 3086 | `trpg_doll_requiem_declare_listen_ribbon` | 3 | 0 | 932 | — |
| 3087 | `trpg_doll_requiem_declare_listen_dolls` | 3 | 0 | 932 | — |
| 3088 | `trpg_doll_requiem_declare_twist_lantern` | 3 | 0 | 932 | — |
| 3089 | `trpg_doll_requiem_declare_twist_hands` | 3 | 0 | 932 | — |
| 3090 | `trpg_doll_requiem_declare_twist_ear` | 3 | 0 | 932 | — |
| 3091 | `trpg_doll_requiem_declare_prepare_room` | 3 | 0 | 932 | — |
| 3092 | `trpg_doll_requiem_declare_prepare_dress` | 3 | 0 | 932 | — |
| 3093 | `trpg_doll_requiem_declare_prepare_tea` | 3 | 0 | 932 | — |
| 3094 | `trpg_doll_requiem_declare_serve_step` | 3 | 0 | 932 | — |
| 3095 | `trpg_doll_requiem_declare_serve_voice` | 3 | 0 | 932 | — |
| 3096 | `trpg_doll_requiem_declare_serve_sign` | 3 | 0 | 932 | — |
| 3097 | `trpg_doll_requiem_consult_ageha` | 3 | 0 | 932 | — |
| 3098 | `trpg_doll_requiem_consult_hiyori` | 3 | 0 | 932 | — |
| 3099 | `trpg_doll_requiem_twist_intro` | 3 | 0 | 932 | — |
| 3100 | `trpg_doll_requiem_twist_success` | 3 | 0 | 932 | — |
| 3101 | `trpg_doll_requiem_twist_mixed` | 3 | 0 | 932 | — |
| 3102 | `trpg_doll_requiem_twist_trouble` | 3 | 0 | 932 | — |
| 3103 | `trpg_doll_requiem_preparation` | 3 | 0 | 932 | — |
| 3104 | `trpg_doll_requiem_prepare_success` | 3 | 0 | 932 | — |
| 3105 | `trpg_doll_requiem_prepare_mixed` | 3 | 0 | 932 | — |
| 3106 | `trpg_doll_requiem_prepare_trouble` | 3 | 1 | 933 | 845 |
| 3107 | `trpg_doll_requiem_serving` | 3 | 0 | 933 | — |
| 3108 | `trpg_doll_requiem_serve_success` | 3 | 0 | 933 | — |
| 3109 | `trpg_doll_requiem_serve_mixed` | 3 | 0 | 933 | — |
| 3110 | `trpg_doll_requiem_serve_trouble` | 3 | 0 | 933 | — |
| 3111 | `trpg_doll_requiem_ending_last-act` | 3 | 1 | 934 | 846 |
| 3112 | `trpg_doll_requiem_ending_new-mistress` | 3 | 1 | 935 | 847 |
| 3113 | `trpg_doll_requiem_ending_snow-window` | 3 | 0 | 935 | — |
| 3114 | `trpg_doll_requiem_ending_tea` | 3 | 0 | 935 | — |
| 3115 | `trpg_doll_requiem_debrief_smooth` | 3 | 0 | 935 | — |
| 3116 | `trpg_doll_requiem_debrief_with_detour` | 3 | 0 | 935 | — |
| 3117 | `trpg_doll_requiem_epilogue` | 3 | 1 | 936 | 848 |
| 3118 | `trpg_doll_requiem_ask_play_aunt` | 3 | 0 | 936 | — |
| 3119 | `trpg_doll_requiem_ask_play_dolls` | 3 | 0 | 936 | — |
| 3120 | `trpg_doll_requiem_ask_play_nightly` | 3 | 0 | 936 | — |
| 3121 | `trpg_doll_requiem_ask_play_lila` | 3 | 0 | 936 | — |
| 3122 | `trpg_doll_requiem_ask_owner_aunt` | 3 | 0 | 936 | — |
| 3123 | `trpg_doll_requiem_ask_owner_dolls` | 3 | 0 | 936 | — |
| 3124 | `trpg_doll_requiem_ask_owner_nightly` | 3 | 0 | 936 | — |
| 3125 | `trpg_doll_requiem_ask_owner_lila` | 3 | 0 | 936 | — |
| 3126 | `trpg_doll_requiem_ask_window_aunt` | 3 | 0 | 936 | — |
| 3127 | `trpg_doll_requiem_ask_window_dolls` | 3 | 0 | 936 | — |
| 3128 | `trpg_doll_requiem_ask_window_nightly` | 3 | 0 | 936 | — |
| 3129 | `trpg_doll_requiem_ask_window_lila` | 3 | 0 | 936 | — |
| 3130 | `trpg_doll_requiem_clue_play_shelf` | 3 | 0 | 936 | — |
| 3131 | `trpg_doll_requiem_clue_play_stage` | 3 | 0 | 936 | — |
| 3132 | `trpg_doll_requiem_clue_play_diary` | 3 | 0 | 936 | — |
| 3133 | `trpg_doll_requiem_clue_play_pane` | 3 | 0 | 936 | — |
| 3134 | `trpg_doll_requiem_clue_play_clock` | 3 | 0 | 936 | — |
| 3135 | `trpg_doll_requiem_clue_play_musicbox` | 3 | 0 | 936 | — |
| 3136 | `trpg_doll_requiem_clue_owner_shelf` | 3 | 0 | 936 | — |
| 3137 | `trpg_doll_requiem_clue_owner_stage` | 3 | 0 | 936 | — |
| 3138 | `trpg_doll_requiem_clue_owner_diary` | 3 | 0 | 936 | — |
| 3139 | `trpg_doll_requiem_clue_owner_pane` | 3 | 0 | 936 | — |
| 3140 | `trpg_doll_requiem_clue_owner_clock` | 3 | 0 | 936 | — |
| 3141 | `trpg_doll_requiem_clue_owner_musicbox` | 3 | 0 | 936 | — |
| 3142 | `trpg_doll_requiem_clue_window_shelf` | 3 | 0 | 936 | — |
| 3143 | `trpg_doll_requiem_clue_window_stage` | 3 | 0 | 936 | — |
| 3144 | `trpg_doll_requiem_clue_window_diary` | 3 | 0 | 936 | — |
| 3145 | `trpg_doll_requiem_clue_window_pane` | 3 | 0 | 936 | — |
| 3146 | `trpg_doll_requiem_clue_window_clock` | 3 | 0 | 936 | — |
| 3147 | `trpg_doll_requiem_clue_window_musicbox` | 3 | 0 | 936 | — |
| 3148 | `trpg_doll_requiem_discuss_play` | 3 | 1 | 937 | 849 |
| 3149 | `trpg_doll_requiem_discuss_owner` | 3 | 0 | 937 | — |
| 3150 | `trpg_doll_requiem_discuss_window` | 3 | 0 | 937 | — |
| 3151 | `trpg_doll_requiem_choice_mend_thread` | 3 | 0 | 937 | — |
| 3152 | `trpg_doll_requiem_choice_mend_ribbon` | 3 | 0 | 937 | — |
| 3153 | `trpg_doll_requiem_choice_mend_cloth` | 3 | 0 | 937 | — |
| 3154 | `trpg_doll_requiem_choice_tea_lavender` | 3 | 0 | 937 | — |
| 3155 | `trpg_doll_requiem_choice_tea_white` | 3 | 0 | 937 | — |
| 3156 | `trpg_doll_requiem_choice_tea_milk` | 3 | 0 | 937 | — |
| 3157 | `trpg_doll_requiem_choice_call_script` | 3 | 0 | 937 | — |
| 3158 | `trpg_doll_requiem_choice_call_introduce` | 3 | 0 | 937 | — |
| 3159 | `trpg_doll_requiem_choice_call_curtain` | 3 | 0 | 937 | — |
| 3160 | `trpg_doll_requiem_choice_tactic_stop` | 3 | 0 | 937 | — |
| 3161 | `trpg_doll_requiem_choice_tactic_candle` | 3 | 0 | 937 | — |
| 3162 | `trpg_doll_requiem_choice_tactic_sing` | 3 | 0 | 937 | — |

### `data/dialogue/trpg_fading_familiar.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3163 | `fading-familiar.book` | 3 | 8 | 945 | 850、851、852、853、854、855、856、857 |
| 3164 | `trpg_fading_familiar_session_zero_open` | 3 | 0 | 945 | — |
| 3165 | `trpg_fading_familiar_session_zero_close` | 3 | 0 | 945 | — |
| 3166 | `trpg_fading_familiar_make_samechan_samechan_hirena` | 3 | 0 | 945 | — |
| 3167 | `trpg_fading_familiar_make_samechan_samechan_fukami` | 3 | 0 | 945 | — |
| 3168 | `trpg_fading_familiar_make_adam_adam_mars` | 3 | 0 | 945 | — |
| 3169 | `trpg_fading_familiar_make_adam_adam_nox` | 3 | 0 | 945 | — |
| 3170 | `trpg_fading_familiar_aside_adam_adam_nox` | 3 | 0 | 945 | — |
| 3171 | `trpg_fading_familiar_after_adam_adam_nox` | 3 | 0 | 945 | — |
| 3172 | `trpg_fading_familiar_intro` | 3 | 0 | 945 | — |
| 3173 | `trpg_fading_familiar_listen` | 3 | 0 | 945 | — |
| 3174 | `trpg_fading_familiar_listen_success` | 3 | 0 | 945 | — |
| 3175 | `trpg_fading_familiar_listen_mixed` | 3 | 0 | 945 | — |
| 3176 | `trpg_fading_familiar_listen_trouble` | 3 | 1 | 946 | 858 |
| 3177 | `trpg_fading_familiar_twist_success` | 3 | 0 | 946 | — |
| 3178 | `trpg_fading_familiar_twist_mixed` | 3 | 0 | 946 | — |
| 3179 | `trpg_fading_familiar_twist_trouble` | 3 | 0 | 946 | — |
| 3180 | `trpg_fading_familiar_prepare_success` | 3 | 0 | 946 | — |
| 3181 | `trpg_fading_familiar_prepare_mixed` | 3 | 0 | 946 | — |
| 3182 | `trpg_fading_familiar_prepare_trouble` | 3 | 0 | 946 | — |
| 3183 | `trpg_fading_familiar_serve_success` | 3 | 0 | 946 | — |
| 3184 | `trpg_fading_familiar_serve_mixed` | 3 | 0 | 946 | — |
| 3185 | `trpg_fading_familiar_serve_trouble` | 3 | 0 | 946 | — |
| 3186 | `trpg_fading_familiar_declare_listen_talk` | 3 | 0 | 946 | — |
| 3187 | `trpg_fading_familiar_declare_listen_shark` | 3 | 0 | 946 | — |
| 3188 | `trpg_fading_familiar_declare_listen_apple` | 3 | 0 | 946 | — |
| 3189 | `trpg_fading_familiar_declare_twist_call` | 3 | 0 | 946 | — |
| 3190 | `trpg_fading_familiar_declare_twist_shark` | 3 | 0 | 946 | — |
| 3191 | `trpg_fading_familiar_declare_twist_apple` | 3 | 0 | 946 | — |
| 3192 | `trpg_fading_familiar_declare_prepare_book` | 3 | 0 | 946 | — |
| 3193 | `trpg_fading_familiar_declare_prepare_shark` | 3 | 0 | 946 | — |
| 3194 | `trpg_fading_familiar_declare_prepare_borrow` | 3 | 1 | 947 | 859 |
| 3195 | `trpg_fading_familiar_declare_serve_word` | 3 | 0 | 947 | — |
| 3196 | `trpg_fading_familiar_declare_serve_fly` | 3 | 0 | 947 | — |
| 3197 | `trpg_fading_familiar_declare_serve_apple` | 3 | 0 | 947 | — |
| 3198 | `trpg_fading_familiar_consult_samechan` | 3 | 0 | 947 | — |
| 3199 | `trpg_fading_familiar_consult_adam` | 3 | 0 | 947 | — |
| 3200 | `trpg_fading_familiar_discuss_fear` | 3 | 0 | 947 | — |
| 3201 | `trpg_fading_familiar_discuss_wand` | 3 | 1 | 948 | 860 |
| 3202 | `trpg_fading_familiar_discuss_name` | 3 | 0 | 948 | — |
| 3203 | `trpg_fading_familiar_twist_intro` | 3 | 0 | 948 | — |
| 3204 | `trpg_fading_familiar_preparation` | 3 | 0 | 948 | — |
| 3205 | `trpg_fading_familiar_serving` | 3 | 1 | 949 | 861 |
| 3206 | `trpg_fading_familiar_choice_spell_light` | 3 | 0 | 949 | — |
| 3207 | `trpg_fading_familiar_choice_spell_quiet` | 3 | 0 | 949 | — |
| 3208 | `trpg_fading_familiar_choice_spell_summon` | 3 | 0 | 949 | — |
| 3209 | `trpg_fading_familiar_choice_item_candy` | 3 | 0 | 949 | — |
| 3210 | `trpg_fading_familiar_choice_item_compass` | 3 | 0 | 949 | — |
| 3211 | `trpg_fading_familiar_choice_item_letter` | 3 | 0 | 949 | — |
| 3212 | `trpg_fading_familiar_choice_call_name` | 3 | 0 | 949 | — |
| 3213 | `trpg_fading_familiar_choice_call_practice` | 3 | 0 | 949 | — |
| 3214 | `trpg_fading_familiar_choice_call_wand` | 3 | 0 | 949 | — |
| 3215 | `trpg_fading_familiar_choice_tactic_shelve` | 3 | 0 | 949 | — |
| 3216 | `trpg_fading_familiar_choice_tactic_dash` | 3 | 0 | 949 | — |
| 3217 | `trpg_fading_familiar_choice_tactic_ghost` | 3 | 0 | 949 | — |
| 3218 | `trpg_fading_familiar_ending_together` | 3 | 0 | 949 | — |
| 3219 | `trpg_fading_familiar_ending_wand` | 3 | 0 | 949 | — |
| 3220 | `trpg_fading_familiar_ending_name` | 3 | 0 | 949 | — |
| 3221 | `trpg_fading_familiar_ending_study` | 3 | 0 | 949 | — |
| 3222 | `trpg_fading_familiar_debrief_smooth` | 3 | 1 | 950 | 862 |
| 3223 | `trpg_fading_familiar_debrief_with_detour` | 3 | 1 | 951 | 863 |
| 3224 | `trpg_fading_familiar_epilogue` | 3 | 0 | 951 | — |
| 3225 | `trpg_fading_familiar_fear_bed` | 3 | 0 | 951 | — |
| 3226 | `trpg_fading_familiar_fear_library` | 3 | 0 | 951 | — |
| 3227 | `trpg_fading_familiar_fear_garden` | 3 | 0 | 951 | — |
| 3228 | `trpg_fading_familiar_fear_stairs` | 3 | 0 | 951 | — |
| 3229 | `trpg_fading_familiar_fear_board` | 3 | 0 | 951 | — |
| 3230 | `trpg_fading_familiar_fear_trail` | 3 | 0 | 951 | — |
| 3231 | `trpg_fading_familiar_ask_fear_when` | 3 | 0 | 951 | — |
| 3232 | `trpg_fading_familiar_ask_fear_master` | 3 | 0 | 951 | — |
| 3233 | `trpg_fading_familiar_ask_fear_exam` | 3 | 1 | 952 | 864 |
| 3234 | `trpg_fading_familiar_ask_fear_smoke` | 3 | 0 | 952 | — |
| 3235 | `trpg_fading_familiar_wand_bed` | 3 | 0 | 952 | — |
| 3236 | `trpg_fading_familiar_wand_library` | 3 | 0 | 952 | — |
| 3237 | `trpg_fading_familiar_wand_garden` | 3 | 1 | 953 | 865 |
| 3238 | `trpg_fading_familiar_wand_stairs` | 3 | 0 | 953 | — |
| 3239 | `trpg_fading_familiar_wand_board` | 3 | 0 | 953 | — |
| 3240 | `trpg_fading_familiar_wand_trail` | 3 | 0 | 953 | — |
| 3241 | `trpg_fading_familiar_ask_wand_when` | 3 | 0 | 953 | — |
| 3242 | `trpg_fading_familiar_ask_wand_master` | 3 | 0 | 953 | — |
| 3243 | `trpg_fading_familiar_ask_wand_exam` | 3 | 0 | 953 | — |
| 3244 | `trpg_fading_familiar_ask_wand_smoke` | 3 | 0 | 953 | — |
| 3245 | `trpg_fading_familiar_name_bed` | 3 | 0 | 953 | — |
| 3246 | `trpg_fading_familiar_name_library` | 3 | 0 | 953 | — |
| 3247 | `trpg_fading_familiar_name_garden` | 3 | 0 | 953 | — |
| 3248 | `trpg_fading_familiar_name_stairs` | 3 | 0 | 953 | — |
| 3249 | `trpg_fading_familiar_name_board` | 3 | 0 | 953 | — |
| 3250 | `trpg_fading_familiar_name_trail` | 3 | 0 | 953 | — |
| 3251 | `trpg_fading_familiar_ask_name_when` | 3 | 0 | 953 | — |
| 3252 | `trpg_fading_familiar_ask_name_master` | 3 | 0 | 953 | — |
| 3253 | `trpg_fading_familiar_ask_name_exam` | 3 | 1 | 954 | 866 |
| 3254 | `trpg_fading_familiar_ask_name_smoke` | 3 | 0 | 954 | — |

### `data/dialogue/trpg_fox_market.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3255 | `fox-market.book` | 3 | 3 | 957 | 867、868、869 |
| 3256 | `trpg_fox_market_session_zero_open` | 3 | 0 | 957 | — |
| 3257 | `trpg_fox_market_session_zero_close` | 3 | 0 | 957 | — |
| 3258 | `trpg_fox_market_make_hiyori_hiyori_kasumi` | 3 | 0 | 957 | — |
| 3259 | `trpg_fox_market_aside_hiyori_hiyori_kasumi` | 3 | 0 | 957 | — |
| 3260 | `trpg_fox_market_after_hiyori_hiyori_kasumi` | 3 | 0 | 957 | — |
| 3261 | `trpg_fox_market_make_hiyori_hiyori_shizuku` | 3 | 0 | 957 | — |
| 3262 | `trpg_fox_market_make_samechan_samechan_namimaru` | 3 | 0 | 957 | — |
| 3263 | `trpg_fox_market_make_samechan_samechan_fukajiro` | 3 | 0 | 957 | — |
| 3264 | `trpg_fox_market_intro` | 3 | 0 | 957 | — |
| 3265 | `trpg_fox_market_listen` | 3 | 0 | 957 | — |
| 3266 | `trpg_fox_market_declare_listen_kneel` | 3 | 0 | 957 | — |
| 3267 | `trpg_fox_market_declare_listen_lantern` | 3 | 0 | 957 | — |
| 3268 | `trpg_fox_market_declare_listen_shadow` | 3 | 0 | 957 | — |
| 3269 | `trpg_fox_market_declare_twist_call` | 3 | 0 | 957 | — |
| 3270 | `trpg_fox_market_declare_twist_flint` | 3 | 0 | 957 | — |
| 3271 | `trpg_fox_market_declare_twist_shoulder` | 3 | 0 | 957 | — |
| 3272 | `trpg_fox_market_declare_prepare_self` | 3 | 0 | 957 | — |
| 3273 | `trpg_fox_market_declare_prepare_craft` | 3 | 0 | 957 | — |
| 3274 | `trpg_fox_market_declare_prepare_route` | 3 | 0 | 957 | — |
| 3275 | `trpg_fox_market_declare_serve_word` | 3 | 0 | 957 | — |
| 3276 | `trpg_fox_market_declare_serve_guard` | 3 | 0 | 957 | — |
| 3277 | `trpg_fox_market_declare_serve_wave` | 3 | 0 | 957 | — |
| 3278 | `trpg_fox_market_listen_success` | 3 | 0 | 957 | — |
| 3279 | `trpg_fox_market_listen_mixed` | 3 | 0 | 957 | — |
| 3280 | `trpg_fox_market_listen_trouble` | 3 | 0 | 957 | — |
| 3281 | `trpg_fox_market_twist_success` | 3 | 0 | 957 | — |
| 3282 | `trpg_fox_market_twist_mixed` | 3 | 0 | 957 | — |
| 3283 | `trpg_fox_market_twist_trouble` | 3 | 0 | 957 | — |
| 3284 | `trpg_fox_market_prepare_success` | 3 | 1 | 958 | 870 |
| 3285 | `trpg_fox_market_prepare_mixed` | 3 | 1 | 959 | 871 |
| 3286 | `trpg_fox_market_prepare_trouble` | 3 | 2 | 961 | 872、873 |
| 3287 | `trpg_fox_market_serve_success` | 3 | 0 | 961 | — |
| 3288 | `trpg_fox_market_serve_mixed` | 3 | 0 | 961 | — |
| 3289 | `trpg_fox_market_serve_trouble` | 3 | 0 | 961 | — |
| 3290 | `trpg_fox_market_consult_hiyori` | 3 | 0 | 961 | — |
| 3291 | `trpg_fox_market_consult_samechan` | 3 | 0 | 961 | — |
| 3292 | `trpg_fox_market_discuss_lost` | 3 | 1 | 962 | 874 |
| 3293 | `trpg_fox_market_discuss_taste` | 3 | 0 | 962 | — |
| 3294 | `trpg_fox_market_discuss_return` | 3 | 0 | 962 | — |
| 3295 | `trpg_fox_market_ask_lost_when` | 3 | 1 | 963 | 875 |
| 3296 | `trpg_fox_market_ask_lost_mask` | 3 | 0 | 963 | — |
| 3297 | `trpg_fox_market_ask_lost_gaze` | 3 | 0 | 963 | — |
| 3298 | `trpg_fox_market_ask_lost_lore` | 3 | 0 | 963 | — |
| 3299 | `trpg_fox_market_ask_taste_when` | 3 | 0 | 963 | — |
| 3300 | `trpg_fox_market_ask_taste_mask` | 3 | 0 | 963 | — |
| 3301 | `trpg_fox_market_ask_taste_gaze` | 3 | 0 | 963 | — |
| 3302 | `trpg_fox_market_ask_taste_lore` | 3 | 0 | 963 | — |
| 3303 | `trpg_fox_market_ask_return_when` | 3 | 0 | 963 | — |
| 3304 | `trpg_fox_market_ask_return_mask` | 3 | 0 | 963 | — |
| 3305 | `trpg_fox_market_ask_return_gaze` | 3 | 0 | 963 | — |
| 3306 | `trpg_fox_market_ask_return_lore` | 3 | 0 | 963 | — |
| 3307 | `trpg_fox_market_lost_mask` | 3 | 0 | 963 | — |
| 3308 | `trpg_fox_market_lost_goldfish` | 3 | 0 | 963 | — |
| 3309 | `trpg_fox_market_lost_torii` | 3 | 0 | 963 | — |
| 3310 | `trpg_fox_market_lost_cotton` | 3 | 0 | 963 | — |
| 3311 | `trpg_fox_market_lost_bell` | 3 | 0 | 963 | — |
| 3312 | `trpg_fox_market_lost_board` | 3 | 0 | 963 | — |
| 3313 | `trpg_fox_market_taste_mask` | 3 | 0 | 963 | — |
| 3314 | `trpg_fox_market_taste_goldfish` | 3 | 0 | 963 | — |
| 3315 | `trpg_fox_market_taste_torii` | 3 | 0 | 963 | — |
| 3316 | `trpg_fox_market_taste_cotton` | 3 | 0 | 963 | — |
| 3317 | `trpg_fox_market_taste_bell` | 3 | 0 | 963 | — |
| 3318 | `trpg_fox_market_taste_board` | 3 | 0 | 963 | — |
| 3319 | `trpg_fox_market_return_mask` | 3 | 0 | 963 | — |
| 3320 | `trpg_fox_market_return_goldfish` | 3 | 0 | 963 | — |
| 3321 | `trpg_fox_market_return_torii` | 3 | 0 | 963 | — |
| 3322 | `trpg_fox_market_return_cotton` | 3 | 0 | 963 | — |
| 3323 | `trpg_fox_market_return_bell` | 3 | 0 | 963 | — |
| 3324 | `trpg_fox_market_return_board` | 3 | 0 | 963 | — |
| 3325 | `trpg_fox_market_twist_intro` | 3 | 0 | 963 | — |
| 3326 | `trpg_fox_market_preparation` | 3 | 1 | 964 | 876 |
| 3327 | `trpg_fox_market_serving` | 3 | 0 | 964 | — |
| 3328 | `trpg_fox_market_choice_light_lantern` | 3 | 0 | 964 | — |
| 3329 | `trpg_fox_market_choice_light_firefly` | 3 | 0 | 964 | — |
| 3330 | `trpg_fox_market_choice_light_chime` | 3 | 0 | 964 | — |
| 3331 | `trpg_fox_market_choice_stall_cotton` | 3 | 0 | 964 | — |
| 3332 | `trpg_fox_market_choice_stall_goldfish` | 3 | 0 | 964 | — |
| 3333 | `trpg_fox_market_choice_stall_mask` | 3 | 0 | 964 | — |
| 3334 | `trpg_fox_market_choice_farewell_hand` | 3 | 0 | 964 | — |
| 3335 | `trpg_fox_market_choice_farewell_gift` | 3 | 0 | 964 | — |
| 3336 | `trpg_fox_market_choice_farewell_bell` | 3 | 0 | 964 | — |
| 3337 | `trpg_fox_market_choice_tactic_relight` | 3 | 0 | 964 | — |
| 3338 | `trpg_fox_market_choice_tactic_fireworks` | 3 | 0 | 964 | — |
| 3339 | `trpg_fox_market_choice_tactic_guide` | 3 | 0 | 964 | — |
| 3340 | `trpg_fox_market_ending_lantern` | 3 | 0 | 964 | — |
| 3341 | `trpg_fox_market_ending_cotton` | 3 | 0 | 964 | — |
| 3342 | `trpg_fox_market_ending_bell` | 3 | 1 | 965 | 877 |
| 3343 | `trpg_fox_market_ending_festival` | 3 | 0 | 965 | — |
| 3344 | `trpg_fox_market_debrief_smooth` | 3 | 0 | 965 | — |
| 3345 | `trpg_fox_market_debrief_with_detour` | 3 | 0 | 965 | — |
| 3346 | `trpg_fox_market_epilogue` | 3 | 0 | 965 | — |

### `data/dialogue/trpg_leaf_mail.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3347 | `leaf-mail.book` | 3 | 3 | 968 | 878、879、880 |
| 3348 | `trpg_leaf_mail_session_zero_open` | 3 | 0 | 968 | — |
| 3349 | `trpg_leaf_mail_session_zero_close` | 3 | 0 | 968 | — |
| 3350 | `trpg_leaf_mail_make_hiyori_hiyori_yura` | 3 | 0 | 968 | — |
| 3351 | `trpg_leaf_mail_aside_hiyori_hiyori_yura` | 3 | 1 | 969 | 881 |
| 3352 | `trpg_leaf_mail_after_hiyori_hiyori_yura` | 3 | 0 | 969 | — |
| 3353 | `trpg_leaf_mail_make_hiyori_hiyori_neri` | 3 | 0 | 969 | — |
| 3354 | `trpg_leaf_mail_make_adam_adam_leon` | 3 | 0 | 969 | — |
| 3355 | `trpg_leaf_mail_aside_adam_adam_leon` | 3 | 0 | 969 | — |
| 3356 | `trpg_leaf_mail_after_adam_adam_leon` | 3 | 0 | 969 | — |
| 3357 | `trpg_leaf_mail_make_adam_adam_gran` | 3 | 0 | 969 | — |
| 3358 | `trpg_leaf_mail_intro` | 3 | 0 | 969 | — |
| 3359 | `trpg_leaf_mail_listen` | 3 | 0 | 969 | — |
| 3360 | `trpg_leaf_mail_listen_success` | 3 | 0 | 969 | — |
| 3361 | `trpg_leaf_mail_listen_mixed` | 3 | 0 | 969 | — |
| 3362 | `trpg_leaf_mail_listen_trouble` | 3 | 0 | 969 | — |
| 3363 | `trpg_leaf_mail_declare_listen_talk` | 3 | 0 | 969 | — |
| 3364 | `trpg_leaf_mail_declare_listen_look` | 3 | 0 | 969 | — |
| 3365 | `trpg_leaf_mail_declare_listen_greet` | 3 | 0 | 969 | — |
| 3366 | `trpg_leaf_mail_twist_success` | 3 | 0 | 969 | — |
| 3367 | `trpg_leaf_mail_twist_mixed` | 3 | 0 | 969 | — |
| 3368 | `trpg_leaf_mail_twist_trouble` | 3 | 1 | 970 | 882 |
| 3369 | `trpg_leaf_mail_declare_twist_dash` | 3 | 0 | 970 | — |
| 3370 | `trpg_leaf_mail_declare_twist_tools` | 3 | 0 | 970 | — |
| 3371 | `trpg_leaf_mail_declare_twist_call` | 3 | 0 | 970 | — |
| 3372 | `trpg_leaf_mail_prepare_success` | 3 | 0 | 970 | — |
| 3373 | `trpg_leaf_mail_prepare_mixed` | 3 | 0 | 970 | — |
| 3374 | `trpg_leaf_mail_prepare_trouble` | 3 | 0 | 970 | — |
| 3375 | `trpg_leaf_mail_declare_prepare_self` | 3 | 0 | 970 | — |
| 3376 | `trpg_leaf_mail_declare_prepare_plan` | 3 | 0 | 970 | — |
| 3377 | `trpg_leaf_mail_declare_prepare_scout` | 3 | 0 | 970 | — |
| 3378 | `trpg_leaf_mail_serve_success` | 3 | 0 | 970 | — |
| 3379 | `trpg_leaf_mail_serve_mixed` | 3 | 0 | 970 | — |
| 3380 | `trpg_leaf_mail_serve_trouble` | 3 | 0 | 970 | — |
| 3381 | `trpg_leaf_mail_declare_serve_word` | 3 | 0 | 970 | — |
| 3382 | `trpg_leaf_mail_declare_serve_wait` | 3 | 0 | 970 | — |
| 3383 | `trpg_leaf_mail_declare_serve_speech` | 3 | 0 | 970 | — |
| 3384 | `trpg_leaf_mail_consult_hiyori` | 3 | 2 | 972 | 883、884 |
| 3385 | `trpg_leaf_mail_consult_adam` | 3 | 0 | 972 | — |
| 3386 | `trpg_leaf_mail_discuss_keeper` | 3 | 0 | 972 | — |
| 3387 | `trpg_leaf_mail_discuss_child` | 3 | 1 | 973 | 885 |
| 3388 | `trpg_leaf_mail_discuss_painter` | 3 | 0 | 973 | — |
| 3389 | `trpg_leaf_mail_twist_intro` | 3 | 0 | 973 | — |
| 3390 | `trpg_leaf_mail_choice_tactic_run` | 3 | 0 | 973 | — |
| 3391 | `trpg_leaf_mail_choice_tactic_kite` | 3 | 0 | 973 | — |
| 3392 | `trpg_leaf_mail_choice_tactic_bird` | 3 | 0 | 973 | — |
| 3393 | `trpg_leaf_mail_preparation` | 3 | 0 | 973 | — |
| 3394 | `trpg_leaf_mail_serving` | 3 | 0 | 973 | — |
| 3395 | `trpg_leaf_mail_choice_route_roof` | 3 | 0 | 973 | — |
| 3396 | `trpg_leaf_mail_choice_route_river` | 3 | 0 | 973 | — |
| 3397 | `trpg_leaf_mail_choice_route_stairs` | 3 | 0 | 973 | — |
| 3398 | `trpg_leaf_mail_choice_wrap_wax` | 3 | 0 | 973 | — |
| 3399 | `trpg_leaf_mail_choice_wrap_flower` | 3 | 1 | 974 | 886 |
| 3400 | `trpg_leaf_mail_choice_wrap_bell` | 3 | 0 | 974 | — |
| 3401 | `trpg_leaf_mail_choice_handover_hand` | 3 | 0 | 974 | — |
| 3402 | `trpg_leaf_mail_choice_handover_window` | 3 | 0 | 974 | — |
| 3403 | `trpg_leaf_mail_choice_handover_song` | 3 | 1 | 975 | 887 |
| 3404 | `trpg_leaf_mail_ask_keeper_where` | 3 | 0 | 975 | — |
| 3405 | `trpg_leaf_mail_ask_keeper_moon` | 3 | 0 | 975 | — |
| 3406 | `trpg_leaf_mail_ask_keeper_smudge` | 3 | 2 | 977 | 888、889 |
| 3407 | `trpg_leaf_mail_ask_keeper_mitten` | 3 | 0 | 977 | — |
| 3408 | `trpg_leaf_mail_ask_child_where` | 3 | 0 | 977 | — |
| 3409 | `trpg_leaf_mail_ask_child_moon` | 3 | 0 | 977 | — |
| 3410 | `trpg_leaf_mail_ask_child_smudge` | 3 | 1 | 978 | 890 |
| 3411 | `trpg_leaf_mail_ask_child_mitten` | 3 | 1 | 979 | 891 |
| 3412 | `trpg_leaf_mail_ask_painter_where` | 3 | 0 | 979 | — |
| 3413 | `trpg_leaf_mail_ask_painter_moon` | 3 | 0 | 979 | — |
| 3414 | `trpg_leaf_mail_ask_painter_smudge` | 3 | 0 | 979 | — |
| 3415 | `trpg_leaf_mail_ask_painter_mitten` | 3 | 0 | 979 | — |
| 3416 | `trpg_leaf_mail_ending_lamp` | 3 | 0 | 979 | — |
| 3417 | `trpg_leaf_mail_ending_far_window` | 3 | 0 | 979 | — |
| 3418 | `trpg_leaf_mail_ending_painter` | 3 | 0 | 979 | — |
| 3419 | `trpg_leaf_mail_ending_together` | 3 | 0 | 979 | — |
| 3420 | `trpg_leaf_mail_debrief_smooth` | 3 | 0 | 979 | — |
| 3421 | `trpg_leaf_mail_debrief_with_detour` | 3 | 1 | 980 | 892 |
| 3422 | `trpg_leaf_mail_epilogue` | 3 | 0 | 980 | — |
| 3423 | `trpg_leaf_mail_keeper_bag` | 3 | 0 | 980 | — |
| 3424 | `trpg_leaf_mail_keeper_clock` | 3 | 0 | 980 | — |
| 3425 | `trpg_leaf_mail_keeper_roof` | 3 | 0 | 980 | — |
| 3426 | `trpg_leaf_mail_keeper_bridge` | 3 | 0 | 980 | — |
| 3427 | `trpg_leaf_mail_keeper_bakery` | 3 | 0 | 980 | — |
| 3428 | `trpg_leaf_mail_keeper_board` | 3 | 0 | 980 | — |
| 3429 | `trpg_leaf_mail_child_bag` | 3 | 0 | 980 | — |
| 3430 | `trpg_leaf_mail_child_clock` | 3 | 0 | 980 | — |
| 3431 | `trpg_leaf_mail_child_roof` | 3 | 0 | 980 | — |
| 3432 | `trpg_leaf_mail_child_bridge` | 3 | 0 | 980 | — |
| 3433 | `trpg_leaf_mail_child_bakery` | 3 | 1 | 981 | 893 |
| 3434 | `trpg_leaf_mail_child_board` | 3 | 0 | 981 | — |
| 3435 | `trpg_leaf_mail_painter_bag` | 3 | 0 | 981 | — |
| 3436 | `trpg_leaf_mail_painter_clock` | 3 | 0 | 981 | — |
| 3437 | `trpg_leaf_mail_painter_roof` | 3 | 0 | 981 | — |
| 3438 | `trpg_leaf_mail_painter_bridge` | 3 | 0 | 981 | — |
| 3439 | `trpg_leaf_mail_painter_bakery` | 3 | 0 | 981 | — |
| 3440 | `trpg_leaf_mail_painter_board` | 3 | 0 | 981 | — |
| 3441 | `trpg_leaf_mail_make_hiyori_hiyori_yura_regulara` | 3 | 0 | 981 | — |
| 3442 | `trpg_leaf_mail_make_hiyori_hiyori_neri_regulara` | 3 | 0 | 981 | — |
| 3443 | `trpg_leaf_mail_make_adam_adam_leon_regularb` | 3 | 0 | 981 | — |
| 3444 | `trpg_leaf_mail_make_adam_adam_gran_regularb` | 3 | 0 | 981 | — |

### `data/dialogue/trpg_mist_kingdom.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3445 | `mist-kingdom.book` | 3 | 3 | 984 | 894、895、896 |
| 3446 | `trpg_mist_kingdom_session_zero_open` | 3 | 0 | 984 | — |
| 3447 | `trpg_mist_kingdom_session_zero_close` | 3 | 0 | 984 | — |
| 3448 | `trpg_mist_kingdom_intro` | 3 | 0 | 984 | — |
| 3449 | `trpg_mist_kingdom_listen` | 3 | 0 | 984 | — |
| 3450 | `trpg_mist_kingdom_listen_success` | 3 | 0 | 984 | — |
| 3451 | `trpg_mist_kingdom_listen_mixed` | 3 | 0 | 984 | — |
| 3452 | `trpg_mist_kingdom_listen_trouble` | 3 | 0 | 984 | — |
| 3453 | `trpg_mist_kingdom_twist_success` | 3 | 0 | 984 | — |
| 3454 | `trpg_mist_kingdom_twist_mixed` | 3 | 0 | 984 | — |
| 3455 | `trpg_mist_kingdom_twist_trouble` | 3 | 0 | 984 | — |
| 3456 | `trpg_mist_kingdom_prepare_success` | 3 | 0 | 984 | — |
| 3457 | `trpg_mist_kingdom_prepare_mixed` | 3 | 0 | 984 | — |
| 3458 | `trpg_mist_kingdom_prepare_trouble` | 3 | 0 | 984 | — |
| 3459 | `trpg_mist_kingdom_serve_success` | 3 | 0 | 984 | — |
| 3460 | `trpg_mist_kingdom_serve_mixed` | 3 | 0 | 984 | — |
| 3461 | `trpg_mist_kingdom_serve_trouble` | 3 | 0 | 984 | — |
| 3462 | `trpg_mist_kingdom_number_intro` | 3 | 0 | 984 | — |
| 3463 | `trpg_mist_kingdom_number_side` | 3 | 0 | 984 | — |
| 3464 | `trpg_mist_kingdom_number_tilt` | 3 | 0 | 984 | — |
| 3465 | `trpg_mist_kingdom_cloud_intro` | 3 | 1 | 985 | 897 |
| 3466 | `trpg_mist_kingdom_cloud_palm` | 3 | 0 | 985 | — |
| 3467 | `trpg_mist_kingdom_cloud_breath` | 3 | 0 | 985 | — |
| 3468 | `trpg_mist_kingdom_consult_adam` | 3 | 0 | 985 | — |
| 3469 | `trpg_mist_kingdom_consult_adam_review` | 3 | 0 | 985 | — |
| 3470 | `trpg_mist_kingdom_consult_samechan` | 3 | 0 | 985 | — |
| 3471 | `trpg_mist_kingdom_consult_samechan_review` | 3 | 0 | 985 | — |
| 3472 | `trpg_mist_kingdom_preparation` | 3 | 0 | 985 | — |
| 3473 | `trpg_mist_kingdom_serving` | 3 | 0 | 985 | — |
| 3474 | `trpg_mist_kingdom_twist_intro` | 3 | 0 | 985 | — |
| 3475 | `trpg_mist_kingdom_epilogue` | 3 | 0 | 985 | — |
| 3476 | `trpg_mist_kingdom_debrief_smooth` | 3 | 0 | 985 | — |
| 3477 | `trpg_mist_kingdom_debrief_with_detour` | 3 | 0 | 985 | — |
| 3478 | `trpg_mist_kingdom_discuss_garden` | 3 | 0 | 985 | — |
| 3479 | `trpg_mist_kingdom_discuss_dawn` | 3 | 0 | 985 | — |
| 3480 | `trpg_mist_kingdom_discuss_remember` | 3 | 0 | 985 | — |
| 3481 | `trpg_mist_kingdom_choice_flavor_flower` | 3 | 0 | 985 | — |
| 3482 | `trpg_mist_kingdom_choice_flavor_mistfruit` | 3 | 0 | 985 | — |
| 3483 | `trpg_mist_kingdom_choice_flavor_tea` | 3 | 0 | 985 | — |
| 3484 | `trpg_mist_kingdom_choice_place_garden` | 3 | 0 | 985 | — |
| 3485 | `trpg_mist_kingdom_choice_place_balcony` | 3 | 0 | 985 | — |
| 3486 | `trpg_mist_kingdom_choice_place_stage` | 3 | 0 | 985 | — |
| 3487 | `trpg_mist_kingdom_choice_words_memory` | 3 | 0 | 985 | — |
| 3488 | `trpg_mist_kingdom_choice_words_stay` | 3 | 0 | 985 | — |
| 3489 | `trpg_mist_kingdom_choice_words_learn` | 3 | 0 | 985 | — |
| 3490 | `trpg_mist_kingdom_choice_tactic_bell` | 3 | 0 | 985 | — |
| 3491 | `trpg_mist_kingdom_choice_tactic_hurry` | 3 | 1 | 986 | 898 |
| 3492 | `trpg_mist_kingdom_choice_tactic_guide` | 3 | 0 | 986 | — |
| 3493 | `trpg_mist_kingdom_ending_garden-scent` | 3 | 0 | 986 | — |
| 3494 | `trpg_mist_kingdom_ending_until-dawn` | 3 | 0 | 986 | — |
| 3495 | `trpg_mist_kingdom_ending_named-blend` | 3 | 0 | 986 | — |
| 3496 | `trpg_mist_kingdom_ending_together` | 3 | 0 | 986 | — |
| 3497 | `trpg_mist_kingdom_declare_listen_ask` | 3 | 0 | 986 | — |
| 3498 | `trpg_mist_kingdom_declare_listen_herald` | 3 | 0 | 986 | — |
| 3499 | `trpg_mist_kingdom_declare_listen_chairs` | 3 | 0 | 986 | — |
| 3500 | `trpg_mist_kingdom_declare_twist_run` | 3 | 0 | 986 | — |
| 3501 | `trpg_mist_kingdom_declare_twist_steps` | 3 | 0 | 986 | — |
| 3502 | `trpg_mist_kingdom_declare_twist_mist` | 3 | 0 | 986 | — |
| 3503 | `trpg_mist_kingdom_declare_prepare_self` | 3 | 0 | 986 | — |
| 3504 | `trpg_mist_kingdom_declare_prepare_champion` | 3 | 0 | 986 | — |
| 3505 | `trpg_mist_kingdom_declare_prepare_seat` | 3 | 0 | 986 | — |
| 3506 | `trpg_mist_kingdom_declare_serve_word` | 3 | 0 | 986 | — |
| 3507 | `trpg_mist_kingdom_declare_serve_seat` | 3 | 0 | 986 | — |
| 3508 | `trpg_mist_kingdom_declare_serve_offer` | 3 | 0 | 986 | — |
| 3509 | `trpg_mist_kingdom_make_adam_adam_orchard` | 3 | 0 | 986 | — |
| 3510 | `trpg_mist_kingdom_make_adam_adam_grants` | 3 | 0 | 986 | — |
| 3511 | `trpg_mist_kingdom_aside_adam_adam_grants` | 3 | 0 | 986 | — |
| 3512 | `trpg_mist_kingdom_after_adam_adam_grants` | 3 | 0 | 986 | — |
| 3513 | `trpg_mist_kingdom_make_samechan_samechan_koban` | 3 | 0 | 986 | — |
| 3514 | `trpg_mist_kingdom_make_samechan_samechan_sharuku` | 3 | 0 | 986 | — |
| 3515 | `trpg_mist_kingdom_clue_garden_throne` | 3 | 1 | 987 | 899 |
| 3516 | `trpg_mist_kingdom_clue_garden_portrait` | 3 | 0 | 987 | — |
| 3517 | `trpg_mist_kingdom_clue_garden_window` | 3 | 0 | 987 | — |
| 3518 | `trpg_mist_kingdom_clue_garden_judges` | 3 | 0 | 987 | — |
| 3519 | `trpg_mist_kingdom_clue_garden_shelf` | 3 | 0 | 987 | — |
| 3520 | `trpg_mist_kingdom_clue_garden_corridor` | 3 | 0 | 987 | — |
| 3521 | `trpg_mist_kingdom_ask_garden_reason` | 3 | 0 | 987 | — |
| 3522 | `trpg_mist_kingdom_ask_garden_princess` | 3 | 0 | 987 | — |
| 3523 | `trpg_mist_kingdom_ask_garden_mist` | 3 | 0 | 987 | — |
| 3524 | `trpg_mist_kingdom_ask_garden_favorite` | 3 | 0 | 987 | — |
| 3525 | `trpg_mist_kingdom_clue_dawn_throne` | 3 | 0 | 987 | — |
| 3526 | `trpg_mist_kingdom_clue_dawn_portrait` | 3 | 0 | 987 | — |
| 3527 | `trpg_mist_kingdom_clue_dawn_window` | 3 | 0 | 987 | — |
| 3528 | `trpg_mist_kingdom_clue_dawn_judges` | 3 | 0 | 987 | — |
| 3529 | `trpg_mist_kingdom_clue_dawn_shelf` | 3 | 0 | 987 | — |
| 3530 | `trpg_mist_kingdom_clue_dawn_corridor` | 3 | 0 | 987 | — |
| 3531 | `trpg_mist_kingdom_ask_dawn_reason` | 3 | 0 | 987 | — |
| 3532 | `trpg_mist_kingdom_ask_dawn_princess` | 3 | 0 | 987 | — |
| 3533 | `trpg_mist_kingdom_ask_dawn_mist` | 3 | 0 | 987 | — |
| 3534 | `trpg_mist_kingdom_ask_dawn_favorite` | 3 | 0 | 987 | — |
| 3535 | `trpg_mist_kingdom_clue_remember_throne` | 3 | 1 | 988 | 900 |
| 3536 | `trpg_mist_kingdom_clue_remember_portrait` | 3 | 0 | 988 | — |
| 3537 | `trpg_mist_kingdom_clue_remember_window` | 3 | 0 | 988 | — |
| 3538 | `trpg_mist_kingdom_clue_remember_judges` | 3 | 0 | 988 | — |
| 3539 | `trpg_mist_kingdom_clue_remember_shelf` | 3 | 1 | 989 | 901 |
| 3540 | `trpg_mist_kingdom_clue_remember_corridor` | 3 | 0 | 989 | — |
| 3541 | `trpg_mist_kingdom_ask_remember_reason` | 3 | 0 | 989 | — |
| 3542 | `trpg_mist_kingdom_ask_remember_princess` | 3 | 0 | 989 | — |
| 3543 | `trpg_mist_kingdom_ask_remember_mist` | 3 | 0 | 989 | — |
| 3544 | `trpg_mist_kingdom_ask_remember_favorite` | 3 | 0 | 989 | — |
| 3545 | `trpg_mist_kingdom_make_adam_adam_orchard_regulara` | 3 | 0 | 989 | — |
| 3546 | `trpg_mist_kingdom_make_adam_adam_grants_regulara` | 3 | 0 | 989 | — |
| 3547 | `trpg_mist_kingdom_make_samechan_samechan_koban_regularb` | 3 | 0 | 989 | — |
| 3548 | `trpg_mist_kingdom_make_samechan_samechan_sharuku_regularb` | 3 | 0 | 989 | — |

### `data/dialogue/trpg_moonflower_encore.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3549 | `moonflower-encore.book` | 3 | 4 | 993 | 902、903、904、905 |
| 3550 | `trpg_moonflower_encore_intro` | 3 | 1 | 994 | 906 |
| 3551 | `trpg_moonflower_encore_listen` | 3 | 0 | 994 | — |
| 3552 | `trpg_moonflower_encore_listen_success` | 3 | 0 | 994 | — |
| 3553 | `trpg_moonflower_encore_listen_mixed` | 3 | 0 | 994 | — |
| 3554 | `trpg_moonflower_encore_listen_trouble` | 3 | 0 | 994 | — |
| 3555 | `trpg_moonflower_encore_prepare_success` | 3 | 0 | 994 | — |
| 3556 | `trpg_moonflower_encore_prepare_mixed` | 3 | 0 | 994 | — |
| 3557 | `trpg_moonflower_encore_prepare_trouble` | 3 | 0 | 994 | — |
| 3558 | `trpg_moonflower_encore_serve_success` | 3 | 0 | 994 | — |
| 3559 | `trpg_moonflower_encore_serve_mixed` | 3 | 0 | 994 | — |
| 3560 | `trpg_moonflower_encore_serve_trouble` | 3 | 0 | 994 | — |
| 3561 | `trpg_moonflower_encore_highfive_intro` | 3 | 0 | 994 | — |
| 3562 | `trpg_moonflower_encore_highfive_shadow` | 3 | 0 | 994 | — |
| 3563 | `trpg_moonflower_encore_highfive_eyes` | 3 | 0 | 994 | — |
| 3564 | `trpg_moonflower_encore_fan_intro` | 3 | 0 | 994 | — |
| 3565 | `trpg_moonflower_encore_fan_breeze` | 3 | 0 | 994 | — |
| 3566 | `trpg_moonflower_encore_fan_chair` | 3 | 0 | 994 | — |
| 3567 | `trpg_moonflower_encore_consult_ageha` | 3 | 0 | 994 | — |
| 3568 | `trpg_moonflower_encore_consult_ageha_review` | 3 | 0 | 994 | — |
| 3569 | `trpg_moonflower_encore_consult_adam` | 3 | 0 | 994 | — |
| 3570 | `trpg_moonflower_encore_consult_adam_review` | 3 | 0 | 994 | — |
| 3571 | `trpg_moonflower_encore_preparation` | 3 | 0 | 994 | — |
| 3572 | `trpg_moonflower_encore_serving` | 3 | 0 | 994 | — |
| 3573 | `trpg_moonflower_encore_epilogue` | 3 | 0 | 994 | — |
| 3574 | `trpg_moonflower_encore_clue_promise_stage` | 3 | 1 | 995 | 907 |
| 3575 | `trpg_moonflower_encore_clue_promise_nameplates` | 3 | 0 | 995 | — |
| 3576 | `trpg_moonflower_encore_clue_promise_score` | 3 | 0 | 995 | — |
| 3577 | `trpg_moonflower_encore_clue_promise_garden` | 3 | 0 | 995 | — |
| 3578 | `trpg_moonflower_encore_clue_promise_portrait` | 3 | 1 | 996 | 908 |
| 3579 | `trpg_moonflower_encore_clue_promise_keys` | 3 | 0 | 996 | — |
| 3580 | `trpg_moonflower_encore_clue_names_stage` | 3 | 0 | 996 | — |
| 3581 | `trpg_moonflower_encore_clue_names_nameplates` | 3 | 0 | 996 | — |
| 3582 | `trpg_moonflower_encore_clue_names_score` | 3 | 0 | 996 | — |
| 3583 | `trpg_moonflower_encore_clue_names_garden` | 3 | 0 | 996 | — |
| 3584 | `trpg_moonflower_encore_clue_names_portrait` | 3 | 0 | 996 | — |
| 3585 | `trpg_moonflower_encore_clue_names_keys` | 3 | 0 | 996 | — |
| 3586 | `trpg_moonflower_encore_clue_garden_stage` | 3 | 0 | 996 | — |
| 3587 | `trpg_moonflower_encore_clue_garden_nameplates` | 3 | 0 | 996 | — |
| 3588 | `trpg_moonflower_encore_clue_garden_score` | 3 | 0 | 996 | — |
| 3589 | `trpg_moonflower_encore_clue_garden_garden` | 3 | 0 | 996 | — |
| 3590 | `trpg_moonflower_encore_clue_garden_portrait` | 3 | 0 | 996 | — |
| 3591 | `trpg_moonflower_encore_clue_garden_keys` | 3 | 0 | 996 | — |
| 3592 | `trpg_moonflower_encore_choice_stage_petals` | 3 | 0 | 996 | — |
| 3593 | `trpg_moonflower_encore_choice_stage_candles` | 3 | 0 | 996 | — |
| 3594 | `trpg_moonflower_encore_choice_stage_mist` | 3 | 0 | 996 | — |
| 3595 | `trpg_moonflower_encore_choice_scent_moonflower` | 3 | 0 | 996 | — |
| 3596 | `trpg_moonflower_encore_choice_scent_rosetea` | 3 | 0 | 996 | — |
| 3597 | `trpg_moonflower_encore_choice_scent_forest` | 3 | 0 | 996 | — |
| 3598 | `trpg_moonflower_encore_choice_finale_call` | 3 | 0 | 996 | — |
| 3599 | `trpg_moonflower_encore_choice_finale_score` | 3 | 0 | 996 | — |
| 3600 | `trpg_moonflower_encore_choice_finale_lead` | 3 | 0 | 996 | — |
| 3601 | `trpg_moonflower_encore_ending_promise-song` | 3 | 1 | 997 | 909 |
| 3602 | `trpg_moonflower_encore_ending_name-encore` | 3 | 0 | 997 | — |
| 3603 | `trpg_moonflower_encore_ending_moonflower-garden` | 3 | 0 | 997 | — |
| 3604 | `trpg_moonflower_encore_ending_together` | 3 | 0 | 997 | — |
| 3605 | `trpg_moonflower_encore_debrief_smooth` | 3 | 0 | 997 | — |
| 3606 | `trpg_moonflower_encore_debrief_with_detour` | 3 | 0 | 997 | — |
| 3607 | `trpg_moonflower_encore_declare_listen_wings` | 3 | 0 | 997 | — |
| 3608 | `trpg_moonflower_encore_declare_listen_fans` | 3 | 0 | 997 | — |
| 3609 | `trpg_moonflower_encore_declare_listen_watch` | 3 | 0 | 997 | — |
| 3610 | `trpg_moonflower_encore_declare_twist_voice` | 3 | 0 | 997 | — |
| 3611 | `trpg_moonflower_encore_declare_twist_light` | 3 | 0 | 997 | — |
| 3612 | `trpg_moonflower_encore_declare_twist_stand` | 3 | 0 | 997 | — |
| 3613 | `trpg_moonflower_encore_declare_prepare_run` | 3 | 0 | 997 | — |
| 3614 | `trpg_moonflower_encore_declare_prepare_deco` | 3 | 0 | 997 | — |
| 3615 | `trpg_moonflower_encore_declare_prepare_plan` | 3 | 0 | 997 | — |
| 3616 | `trpg_moonflower_encore_declare_serve_front` | 3 | 0 | 997 | — |
| 3617 | `trpg_moonflower_encore_declare_serve_words` | 3 | 0 | 997 | — |
| 3618 | `trpg_moonflower_encore_declare_serve_cheer` | 3 | 0 | 997 | — |
| 3619 | `trpg_moonflower_encore_make_ageha_ageha_kirara` | 3 | 0 | 997 | — |
| 3620 | `trpg_moonflower_encore_make_ageha_ageha_moka` | 3 | 0 | 997 | — |
| 3621 | `trpg_moonflower_encore_make_adam_adam_leon` | 3 | 0 | 997 | — |
| 3622 | `trpg_moonflower_encore_make_adam_adam_ziek` | 3 | 0 | 997 | — |
| 3623 | `trpg_moonflower_encore_aside_adam_adam_ziek` | 3 | 0 | 997 | — |
| 3624 | `trpg_moonflower_encore_after_adam_adam_ziek` | 3 | 0 | 997 | — |
| 3625 | `trpg_moonflower_encore_session_zero_open` | 3 | 0 | 997 | — |
| 3626 | `trpg_moonflower_encore_session_zero_close` | 3 | 0 | 997 | — |
| 3627 | `trpg_moonflower_encore_ask_promise_band` | 3 | 1 | 998 | 910 |
| 3628 | `trpg_moonflower_encore_ask_promise_count` | 3 | 1 | 999 | 911 |
| 3629 | `trpg_moonflower_encore_ask_promise_audience` | 3 | 0 | 999 | — |
| 3630 | `trpg_moonflower_encore_ask_promise_flower` | 3 | 0 | 999 | — |
| 3631 | `trpg_moonflower_encore_ask_names_band` | 3 | 0 | 999 | — |
| 3632 | `trpg_moonflower_encore_ask_names_count` | 3 | 0 | 999 | — |
| 3633 | `trpg_moonflower_encore_ask_names_audience` | 3 | 0 | 999 | — |
| 3634 | `trpg_moonflower_encore_ask_names_flower` | 3 | 0 | 999 | — |
| 3635 | `trpg_moonflower_encore_ask_garden_band` | 3 | 0 | 999 | — |
| 3636 | `trpg_moonflower_encore_ask_garden_count` | 3 | 0 | 999 | — |
| 3637 | `trpg_moonflower_encore_ask_garden_audience` | 3 | 0 | 999 | — |
| 3638 | `trpg_moonflower_encore_ask_garden_flower` | 3 | 0 | 999 | — |
| 3639 | `trpg_moonflower_encore_discuss_promise` | 3 | 0 | 999 | — |
| 3640 | `trpg_moonflower_encore_discuss_names` | 3 | 0 | 999 | — |
| 3641 | `trpg_moonflower_encore_discuss_garden` | 3 | 1 | 1000 | 912 |
| 3642 | `trpg_moonflower_encore_twist_intro` | 3 | 1 | 1001 | 913 |
| 3643 | `trpg_moonflower_encore_choice_tactic_clap` | 3 | 0 | 1001 | — |
| 3644 | `trpg_moonflower_encore_choice_tactic_relight` | 3 | 0 | 1001 | — |
| 3645 | `trpg_moonflower_encore_choice_tactic_sing` | 3 | 0 | 1001 | — |
| 3646 | `trpg_moonflower_encore_twist_success` | 3 | 0 | 1001 | — |
| 3647 | `trpg_moonflower_encore_twist_mixed` | 3 | 0 | 1001 | — |
| 3648 | `trpg_moonflower_encore_twist_trouble` | 3 | 0 | 1001 | — |
| 3649 | `trpg_moonflower_encore_make_ageha_ageha_kirara_regulara` | 3 | 0 | 1001 | — |
| 3650 | `trpg_moonflower_encore_make_ageha_ageha_moka_regulara` | 3 | 0 | 1001 | — |
| 3651 | `trpg_moonflower_encore_make_adam_adam_leon_regularb` | 3 | 0 | 1001 | — |
| 3652 | `trpg_moonflower_encore_make_adam_adam_ziek_regularb` | 3 | 0 | 1001 | — |

### `data/dialogue/trpg_ordinary.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3653 | `ordinary-cup.book` | 3 | 3 | 1004 | 914、915、916 |
| 3654 | `trpg_ordinary_intro` | 3 | 0 | 1004 | — |
| 3655 | `trpg_ordinary_listen` | 3 | 0 | 1004 | — |
| 3656 | `trpg_ordinary_preparation` | 3 | 0 | 1004 | — |
| 3657 | `trpg_ordinary_serving` | 3 | 0 | 1004 | — |
| 3658 | `trpg_ordinary_epilogue` | 3 | 0 | 1004 | — |
| 3659 | `trpg_ordinary_listen_success` | 3 | 0 | 1004 | — |
| 3660 | `trpg_ordinary_listen_mixed` | 3 | 0 | 1004 | — |
| 3661 | `trpg_ordinary_listen_trouble` | 3 | 0 | 1004 | — |
| 3662 | `trpg_ordinary_prepare_success` | 3 | 0 | 1004 | — |
| 3663 | `trpg_ordinary_prepare_mixed` | 3 | 0 | 1004 | — |
| 3664 | `trpg_ordinary_prepare_trouble` | 3 | 0 | 1004 | — |
| 3665 | `trpg_ordinary_serve_success` | 3 | 0 | 1004 | — |
| 3666 | `trpg_ordinary_serve_mixed` | 3 | 0 | 1004 | — |
| 3667 | `trpg_ordinary_serve_trouble` | 3 | 0 | 1004 | — |
| 3668 | `trpg_ordinary_steam_intro` | 3 | 0 | 1004 | — |
| 3669 | `trpg_ordinary_steam_mirror` | 3 | 0 | 1004 | — |
| 3670 | `trpg_ordinary_steam_bow` | 3 | 0 | 1004 | — |
| 3671 | `trpg_ordinary_clock_intro` | 3 | 0 | 1004 | — |
| 3672 | `trpg_ordinary_clock_listen` | 3 | 0 | 1004 | — |
| 3673 | `trpg_ordinary_clock_sway` | 3 | 0 | 1004 | — |
| 3674 | `trpg_ordinary_consult_adam` | 3 | 0 | 1004 | — |
| 3675 | `trpg_ordinary_consult_adam_review` | 3 | 0 | 1004 | — |
| 3676 | `trpg_ordinary_consult_tsumugi` | 3 | 0 | 1004 | — |
| 3677 | `trpg_ordinary_consult_tsumugi_review` | 3 | 0 | 1004 | — |
| 3678 | `trpg_ordinary_quiet_menu` | 3 | 0 | 1004 | — |
| 3679 | `trpg_ordinary_quiet_window` | 3 | 0 | 1004 | — |
| 3680 | `trpg_ordinary_quiet_bag` | 3 | 1 | 1005 | 917 |
| 3681 | `trpg_ordinary_quiet_counter` | 3 | 0 | 1005 | — |
| 3682 | `trpg_ordinary_quiet_cup` | 3 | 0 | 1005 | — |
| 3683 | `trpg_ordinary_quiet_notebook` | 3 | 0 | 1005 | — |
| 3684 | `trpg_ordinary_home_menu` | 3 | 0 | 1005 | — |
| 3685 | `trpg_ordinary_home_window` | 3 | 0 | 1005 | — |
| 3686 | `trpg_ordinary_home_bag` | 3 | 0 | 1005 | — |
| 3687 | `trpg_ordinary_home_counter` | 3 | 0 | 1005 | — |
| 3688 | `trpg_ordinary_home_cup` | 3 | 0 | 1005 | — |
| 3689 | `trpg_ordinary_home_notebook` | 3 | 1 | 1006 | 918 |
| 3690 | `trpg_ordinary_company_menu` | 3 | 0 | 1006 | — |
| 3691 | `trpg_ordinary_company_window` | 3 | 0 | 1006 | — |
| 3692 | `trpg_ordinary_company_bag` | 3 | 0 | 1006 | — |
| 3693 | `trpg_ordinary_company_counter` | 3 | 0 | 1006 | — |
| 3694 | `trpg_ordinary_company_cup` | 3 | 0 | 1006 | — |
| 3695 | `trpg_ordinary_company_notebook` | 3 | 0 | 1006 | — |
| 3696 | `trpg_ordinary_ending_rain` | 3 | 0 | 1006 | — |
| 3697 | `trpg_ordinary_ending_home` | 3 | 0 | 1006 | — |
| 3698 | `trpg_ordinary_ending_company` | 3 | 0 | 1006 | — |
| 3699 | `trpg_ordinary_ending_discovery` | 3 | 0 | 1006 | — |
| 3700 | `trpg_ordinary_choice_aroma_tea` | 3 | 0 | 1006 | — |
| 3701 | `trpg_ordinary_choice_aroma_fruit` | 3 | 0 | 1006 | — |
| 3702 | `trpg_ordinary_choice_aroma_spice` | 3 | 0 | 1006 | — |
| 3703 | `trpg_ordinary_choice_seat_window` | 3 | 0 | 1006 | — |
| 3704 | `trpg_ordinary_choice_seat_counter` | 3 | 0 | 1006 | — |
| 3705 | `trpg_ordinary_choice_seat_shelf` | 3 | 0 | 1006 | — |
| 3706 | `trpg_ordinary_choice_approach_quiet` | 3 | 0 | 1006 | — |
| 3707 | `trpg_ordinary_choice_approach_memory` | 3 | 0 | 1006 | — |
| 3708 | `trpg_ordinary_choice_approach_company` | 3 | 0 | 1006 | — |
| 3709 | `trpg_ordinary_debrief_smooth` | 3 | 0 | 1006 | — |
| 3710 | `trpg_ordinary_debrief_with_detour` | 3 | 0 | 1006 | — |
| 3711 | `trpg_ordinary_declare_listen_talk` | 3 | 0 | 1006 | — |
| 3712 | `trpg_ordinary_declare_listen_watch` | 3 | 0 | 1006 | — |
| 3713 | `trpg_ordinary_declare_listen_serve` | 3 | 0 | 1006 | — |
| 3714 | `trpg_ordinary_declare_prepare_self` | 3 | 0 | 1006 | — |
| 3715 | `trpg_ordinary_declare_prepare_craft` | 3 | 0 | 1006 | — |
| 3716 | `trpg_ordinary_declare_prepare_light` | 3 | 0 | 1006 | — |
| 3717 | `trpg_ordinary_declare_serve_word` | 3 | 0 | 1006 | — |
| 3718 | `trpg_ordinary_declare_serve_sketch` | 3 | 0 | 1006 | — |
| 3719 | `trpg_ordinary_declare_serve_host` | 3 | 0 | 1006 | — |
| 3720 | `trpg_ordinary_make_adam_adam_nico` | 3 | 0 | 1006 | — |
| 3721 | `trpg_ordinary_aside_adam_adam_nico` | 3 | 0 | 1006 | — |
| 3722 | `trpg_ordinary_after_adam_adam_nico` | 3 | 0 | 1006 | — |
| 3723 | `trpg_ordinary_make_adam_adam_pippin` | 3 | 0 | 1006 | — |
| 3724 | `trpg_ordinary_make_tsumugi_tsumugi_luca` | 3 | 0 | 1006 | — |
| 3725 | `trpg_ordinary_make_tsumugi_tsumugi_nel` | 3 | 0 | 1006 | — |
| 3726 | `trpg_ordinary_session_zero_open` | 3 | 0 | 1006 | — |
| 3727 | `trpg_ordinary_session_zero_close` | 3 | 0 | 1006 | — |
| 3728 | `trpg_ordinary_ask_quiet_journey` | 3 | 0 | 1006 | — |
| 3729 | `trpg_ordinary_ask_quiet_usual` | 3 | 0 | 1006 | — |
| 3730 | `trpg_ordinary_ask_quiet_today` | 3 | 0 | 1006 | — |
| 3731 | `trpg_ordinary_ask_quiet_shop` | 3 | 0 | 1006 | — |
| 3732 | `trpg_ordinary_ask_home_journey` | 3 | 0 | 1006 | — |
| 3733 | `trpg_ordinary_ask_home_usual` | 3 | 0 | 1006 | — |
| 3734 | `trpg_ordinary_ask_home_today` | 3 | 0 | 1006 | — |
| 3735 | `trpg_ordinary_ask_home_shop` | 3 | 1 | 1007 | 919 |
| 3736 | `trpg_ordinary_ask_company_journey` | 3 | 0 | 1007 | — |
| 3737 | `trpg_ordinary_ask_company_usual` | 3 | 0 | 1007 | — |
| 3738 | `trpg_ordinary_ask_company_today` | 3 | 0 | 1007 | — |
| 3739 | `trpg_ordinary_ask_company_shop` | 3 | 0 | 1007 | — |
| 3740 | `trpg_ordinary_discuss_quiet` | 3 | 0 | 1007 | — |
| 3741 | `trpg_ordinary_discuss_home` | 3 | 0 | 1007 | — |
| 3742 | `trpg_ordinary_discuss_company` | 3 | 0 | 1007 | — |
| 3743 | `trpg_ordinary_twist_intro` | 3 | 0 | 1007 | — |
| 3744 | `trpg_ordinary_choice_tactic_back` | 3 | 0 | 1007 | — |
| 3745 | `trpg_ordinary_choice_tactic_mix` | 3 | 0 | 1007 | — |
| 3746 | `trpg_ordinary_choice_tactic_dim` | 3 | 0 | 1007 | — |
| 3747 | `trpg_ordinary_twist_success` | 3 | 0 | 1007 | — |
| 3748 | `trpg_ordinary_twist_mixed` | 3 | 0 | 1007 | — |
| 3749 | `trpg_ordinary_twist_back_mixed` | 3 | 0 | 1007 | — |
| 3750 | `trpg_ordinary_twist_back_trouble` | 3 | 1 | 1008 | 920 |
| 3751 | `trpg_ordinary_twist_mix_mixed` | 3 | 0 | 1008 | — |
| 3752 | `trpg_ordinary_twist_mix_trouble` | 3 | 0 | 1008 | — |
| 3753 | `trpg_ordinary_twist_trouble` | 3 | 0 | 1008 | — |
| 3754 | `trpg_ordinary_declare_twist_talk` | 3 | 0 | 1008 | — |
| 3755 | `trpg_ordinary_declare_twist_craft` | 3 | 0 | 1008 | — |
| 3756 | `trpg_ordinary_declare_twist_watch` | 3 | 0 | 1008 | — |
| 3757 | `trpg_ordinary_make_adam_adam_nico_regulara` | 3 | 0 | 1008 | — |
| 3758 | `trpg_ordinary_make_adam_adam_pippin_regulara` | 3 | 0 | 1008 | — |
| 3759 | `trpg_ordinary_make_tsumugi_tsumugi_luca_regularb` | 3 | 0 | 1008 | — |
| 3760 | `trpg_ordinary_make_tsumugi_tsumugi_leaf_regularb` | 3 | 0 | 1008 | — |

### `data/dialogue/trpg_purikura_hero.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3761 | `purikura-hero.book` | 3 | 4 | 1012 | 921、922、923、924 |
| 3762 | `trpg_purikura_hero_session_zero_open` | 3 | 0 | 1012 | — |
| 3763 | `trpg_purikura_hero_session_zero_close` | 3 | 0 | 1012 | — |
| 3764 | `trpg_purikura_hero_make_ageha_ageha_lovely` | 3 | 0 | 1012 | — |
| 3765 | `trpg_purikura_hero_make_ageha_ageha_beatrice` | 3 | 0 | 1012 | — |
| 3766 | `trpg_purikura_hero_make_kuraudo_kuraudo_nocturne` | 3 | 0 | 1012 | — |
| 3767 | `trpg_purikura_hero_make_kuraudo_kuraudo_shion` | 3 | 0 | 1012 | — |
| 3768 | `trpg_purikura_hero_intro` | 3 | 0 | 1012 | — |
| 3769 | `trpg_purikura_hero_listen` | 3 | 0 | 1012 | — |
| 3770 | `trpg_purikura_hero_listen_success` | 3 | 0 | 1012 | — |
| 3771 | `trpg_purikura_hero_listen_mixed` | 3 | 0 | 1012 | — |
| 3772 | `trpg_purikura_hero_listen_trouble` | 3 | 0 | 1012 | — |
| 3773 | `trpg_purikura_hero_declare_listen_talk` | 3 | 0 | 1012 | — |
| 3774 | `trpg_purikura_hero_declare_listen_gummy` | 3 | 0 | 1012 | — |
| 3775 | `trpg_purikura_hero_declare_listen_watch` | 3 | 0 | 1012 | — |
| 3776 | `trpg_purikura_hero_declare_twist_face` | 3 | 0 | 1012 | — |
| 3777 | `trpg_purikura_hero_declare_twist_cheer` | 3 | 0 | 1012 | — |
| 3778 | `trpg_purikura_hero_declare_twist_petal` | 3 | 0 | 1012 | — |
| 3779 | `trpg_purikura_hero_declare_prepare_light` | 3 | 0 | 1012 | — |
| 3780 | `trpg_purikura_hero_declare_prepare_deco` | 3 | 0 | 1012 | — |
| 3781 | `trpg_purikura_hero_declare_prepare_angle` | 3 | 0 | 1012 | — |
| 3782 | `trpg_purikura_hero_declare_serve_call` | 3 | 0 | 1012 | — |
| 3783 | `trpg_purikura_hero_declare_serve_hero` | 3 | 0 | 1012 | — |
| 3784 | `trpg_purikura_hero_declare_serve_rose` | 3 | 0 | 1012 | — |
| 3785 | `trpg_purikura_hero_twist_success` | 3 | 0 | 1012 | — |
| 3786 | `trpg_purikura_hero_twist_mixed` | 3 | 0 | 1012 | — |
| 3787 | `trpg_purikura_hero_twist_trouble` | 3 | 0 | 1012 | — |
| 3788 | `trpg_purikura_hero_prepare_success` | 3 | 0 | 1012 | — |
| 3789 | `trpg_purikura_hero_prepare_mixed` | 3 | 0 | 1012 | — |
| 3790 | `trpg_purikura_hero_prepare_trouble` | 3 | 0 | 1012 | — |
| 3791 | `trpg_purikura_hero_serve_success` | 3 | 0 | 1012 | — |
| 3792 | `trpg_purikura_hero_serve_mixed` | 3 | 0 | 1012 | — |
| 3793 | `trpg_purikura_hero_serve_trouble` | 3 | 0 | 1012 | — |
| 3794 | `trpg_purikura_hero_pose_intro` | 3 | 0 | 1012 | — |
| 3795 | `trpg_purikura_hero_pose_heart` | 3 | 0 | 1012 | — |
| 3796 | `trpg_purikura_hero_pose_cross` | 3 | 0 | 1012 | — |
| 3797 | `trpg_purikura_hero_runner_intro` | 3 | 0 | 1012 | — |
| 3798 | `trpg_purikura_hero_runner_bench` | 3 | 0 | 1012 | — |
| 3799 | `trpg_purikura_hero_runner_goal` | 3 | 0 | 1012 | — |
| 3800 | `trpg_purikura_hero_consult_ageha` | 3 | 0 | 1012 | — |
| 3801 | `trpg_purikura_hero_consult_ageha_review` | 3 | 0 | 1012 | — |
| 3802 | `trpg_purikura_hero_consult_kuraudo` | 3 | 0 | 1012 | — |
| 3803 | `trpg_purikura_hero_consult_kuraudo_review` | 3 | 0 | 1012 | — |
| 3804 | `trpg_purikura_hero_discuss_friend` | 3 | 0 | 1012 | — |
| 3805 | `trpg_purikura_hero_discuss_pose` | 3 | 0 | 1012 | — |
| 3806 | `trpg_purikura_hero_discuss_album` | 3 | 0 | 1012 | — |
| 3807 | `trpg_purikura_hero_twist_intro` | 3 | 0 | 1012 | — |
| 3808 | `trpg_purikura_hero_preparation` | 3 | 0 | 1012 | — |
| 3809 | `trpg_purikura_hero_serving` | 3 | 0 | 1012 | — |
| 3810 | `trpg_purikura_hero_choice_deco_stamp` | 3 | 0 | 1012 | — |
| 3811 | `trpg_purikura_hero_choice_deco_pen` | 3 | 0 | 1012 | — |
| 3812 | `trpg_purikura_hero_choice_deco_sticker` | 3 | 0 | 1012 | — |
| 3813 | `trpg_purikura_hero_choice_light_ring` | 3 | 0 | 1012 | — |
| 3814 | `trpg_purikura_hero_choice_light_moon` | 3 | 0 | 1012 | — |
| 3815 | `trpg_purikura_hero_choice_light_fireworks` | 3 | 0 | 1012 | — |
| 3816 | `trpg_purikura_hero_choice_pose_heart` | 3 | 0 | 1012 | — |
| 3817 | `trpg_purikura_hero_choice_pose_peace` | 3 | 0 | 1012 | — |
| 3818 | `trpg_purikura_hero_choice_pose_shark` | 3 | 0 | 1012 | — |
| 3819 | `trpg_purikura_hero_choice_tactic_laugh` | 3 | 0 | 1012 | — |
| 3820 | `trpg_purikura_hero_choice_tactic_photo` | 3 | 0 | 1012 | — |
| 3821 | `trpg_purikura_hero_choice_tactic_sneak` | 3 | 0 | 1012 | — |
| 3822 | `trpg_purikura_hero_ending_one-shot` | 3 | 0 | 1012 | — |
| 3823 | `trpg_purikura_hero_ending_own-sparkle` | 3 | 0 | 1012 | — |
| 3824 | `trpg_purikura_hero_ending_album-home` | 3 | 0 | 1012 | — |
| 3825 | `trpg_purikura_hero_ending_party` | 3 | 0 | 1012 | — |
| 3826 | `trpg_purikura_hero_debrief_smooth` | 3 | 0 | 1012 | — |
| 3827 | `trpg_purikura_hero_debrief_with_detour` | 3 | 0 | 1012 | — |
| 3828 | `trpg_purikura_hero_epilogue` | 3 | 0 | 1012 | — |
| 3829 | `trpg_purikura_hero_friend_plaza` | 3 | 0 | 1012 | — |
| 3830 | `trpg_purikura_hero_friend_showcase` | 3 | 0 | 1012 | — |
| 3831 | `trpg_purikura_hero_friend_sign` | 3 | 0 | 1012 | — |
| 3832 | `trpg_purikura_hero_friend_mirror` | 3 | 0 | 1012 | — |
| 3833 | `trpg_purikura_hero_friend_purikura` | 3 | 0 | 1012 | — |
| 3834 | `trpg_purikura_hero_friend_throne` | 3 | 0 | 1012 | — |
| 3835 | `trpg_purikura_hero_ask_friend_when` | 3 | 0 | 1012 | — |
| 3836 | `trpg_purikura_hero_ask_friend_prisma` | 3 | 0 | 1012 | — |
| 3837 | `trpg_purikura_hero_ask_friend_camera` | 3 | 1 | 1013 | 925 |
| 3838 | `trpg_purikura_hero_ask_friend_shop` | 3 | 0 | 1013 | — |
| 3839 | `trpg_purikura_hero_pose_plaza` | 3 | 0 | 1013 | — |
| 3840 | `trpg_purikura_hero_pose_showcase` | 3 | 0 | 1013 | — |
| 3841 | `trpg_purikura_hero_pose_sign` | 3 | 0 | 1013 | — |
| 3842 | `trpg_purikura_hero_pose_mirror` | 3 | 1 | 1014 | 926 |
| 3843 | `trpg_purikura_hero_pose_purikura` | 3 | 1 | 1015 | 927 |
| 3844 | `trpg_purikura_hero_pose_throne` | 3 | 0 | 1015 | — |
| 3845 | `trpg_purikura_hero_ask_pose_when` | 3 | 0 | 1015 | — |
| 3846 | `trpg_purikura_hero_ask_pose_prisma` | 3 | 0 | 1015 | — |
| 3847 | `trpg_purikura_hero_ask_pose_camera` | 3 | 0 | 1015 | — |
| 3848 | `trpg_purikura_hero_ask_pose_shop` | 3 | 0 | 1015 | — |
| 3849 | `trpg_purikura_hero_album_plaza` | 3 | 0 | 1015 | — |
| 3850 | `trpg_purikura_hero_album_showcase` | 3 | 0 | 1015 | — |
| 3851 | `trpg_purikura_hero_album_sign` | 3 | 0 | 1015 | — |
| 3852 | `trpg_purikura_hero_album_mirror` | 3 | 0 | 1015 | — |
| 3853 | `trpg_purikura_hero_album_purikura` | 3 | 1 | 1016 | 928 |
| 3854 | `trpg_purikura_hero_album_throne` | 3 | 0 | 1016 | — |
| 3855 | `trpg_purikura_hero_ask_album_when` | 3 | 0 | 1016 | — |
| 3856 | `trpg_purikura_hero_ask_album_prisma` | 3 | 0 | 1016 | — |
| 3857 | `trpg_purikura_hero_ask_album_camera` | 3 | 0 | 1016 | — |
| 3858 | `trpg_purikura_hero_ask_album_shop` | 3 | 0 | 1016 | — |
| 3859 | `trpg_purikura_hero_make_kuraudo_kuraudo_nocturne_regularb` | 3 | 0 | 1016 | — |
| 3860 | `trpg_purikura_hero_make_kuraudo_kuraudo_shion_regularb` | 3 | 0 | 1016 | — |

### `data/dialogue/trpg_regular_harbor.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3861 | `regular-harbor.book` | 3 | 4 | 1020 | 929、930、931、932 |
| 3862 | `trpg_regular_harbor_intro` | 3 | 0 | 1020 | — |
| 3863 | `trpg_regular_harbor_listen` | 3 | 0 | 1020 | — |
| 3864 | `trpg_regular_harbor_preparation` | 3 | 0 | 1020 | — |
| 3865 | `trpg_regular_harbor_serving` | 3 | 0 | 1020 | — |
| 3866 | `trpg_regular_harbor_epilogue` | 3 | 0 | 1020 | — |
| 3867 | `trpg_regular_harbor_listen_success` | 3 | 1 | 1021 | 933 |
| 3868 | `trpg_regular_harbor_listen_mixed` | 3 | 0 | 1021 | — |
| 3869 | `trpg_regular_harbor_listen_trouble` | 3 | 0 | 1021 | — |
| 3870 | `trpg_regular_harbor_prepare_success` | 3 | 0 | 1021 | — |
| 3871 | `trpg_regular_harbor_prepare_mixed` | 3 | 0 | 1021 | — |
| 3872 | `trpg_regular_harbor_prepare_trouble` | 3 | 0 | 1021 | — |
| 3873 | `trpg_regular_harbor_serve_success` | 3 | 0 | 1021 | — |
| 3874 | `trpg_regular_harbor_serve_mixed` | 3 | 0 | 1021 | — |
| 3875 | `trpg_regular_harbor_serve_trouble` | 3 | 0 | 1021 | — |
| 3876 | `trpg_regular_harbor_sugar_intro` | 3 | 0 | 1021 | — |
| 3877 | `trpg_regular_harbor_sugar_catch` | 3 | 0 | 1021 | — |
| 3878 | `trpg_regular_harbor_sugar_tilt` | 3 | 0 | 1021 | — |
| 3879 | `trpg_regular_harbor_race_intro` | 3 | 0 | 1021 | — |
| 3880 | `trpg_regular_harbor_race_cheer` | 3 | 0 | 1021 | — |
| 3881 | `trpg_regular_harbor_race_finish` | 3 | 0 | 1021 | — |
| 3882 | `trpg_regular_harbor_consult_adam` | 3 | 0 | 1021 | — |
| 3883 | `trpg_regular_harbor_consult_adam_review` | 3 | 0 | 1021 | — |
| 3884 | `trpg_regular_harbor_consult_tsumugi` | 3 | 0 | 1021 | — |
| 3885 | `trpg_regular_harbor_consult_tsumugi_review` | 3 | 0 | 1021 | — |
| 3886 | `trpg_regular_harbor_quiet_menu` | 3 | 0 | 1021 | — |
| 3887 | `trpg_regular_harbor_quiet_window` | 3 | 1 | 1022 | 934 |
| 3888 | `trpg_regular_harbor_quiet_bag` | 3 | 0 | 1022 | — |
| 3889 | `trpg_regular_harbor_quiet_counter` | 3 | 0 | 1022 | — |
| 3890 | `trpg_regular_harbor_quiet_cup` | 3 | 0 | 1022 | — |
| 3891 | `trpg_regular_harbor_quiet_notebook` | 3 | 1 | 1023 | 935 |
| 3892 | `trpg_regular_harbor_home_menu` | 3 | 0 | 1023 | — |
| 3893 | `trpg_regular_harbor_home_window` | 3 | 0 | 1023 | — |
| 3894 | `trpg_regular_harbor_home_bag` | 3 | 0 | 1023 | — |
| 3895 | `trpg_regular_harbor_home_counter` | 3 | 0 | 1023 | — |
| 3896 | `trpg_regular_harbor_home_cup` | 3 | 0 | 1023 | — |
| 3897 | `trpg_regular_harbor_home_notebook` | 3 | 0 | 1023 | — |
| 3898 | `trpg_regular_harbor_company_menu` | 3 | 0 | 1023 | — |
| 3899 | `trpg_regular_harbor_company_window` | 3 | 0 | 1023 | — |
| 3900 | `trpg_regular_harbor_company_bag` | 3 | 0 | 1023 | — |
| 3901 | `trpg_regular_harbor_company_counter` | 3 | 0 | 1023 | — |
| 3902 | `trpg_regular_harbor_company_cup` | 3 | 1 | 1024 | 936 |
| 3903 | `trpg_regular_harbor_company_notebook` | 3 | 0 | 1024 | — |
| 3904 | `trpg_regular_harbor_ending_rain` | 3 | 0 | 1024 | — |
| 3905 | `trpg_regular_harbor_ending_home` | 3 | 0 | 1024 | — |
| 3906 | `trpg_regular_harbor_ending_company` | 3 | 0 | 1024 | — |
| 3907 | `trpg_regular_harbor_ending_discovery` | 3 | 1 | 1025 | 937 |
| 3908 | `trpg_regular_harbor_choice_aroma_tea` | 3 | 0 | 1025 | — |
| 3909 | `trpg_regular_harbor_choice_aroma_fruit` | 3 | 0 | 1025 | — |
| 3910 | `trpg_regular_harbor_choice_aroma_spice` | 3 | 0 | 1025 | — |
| 3911 | `trpg_regular_harbor_choice_seat_window` | 3 | 0 | 1025 | — |
| 3912 | `trpg_regular_harbor_choice_seat_counter` | 3 | 0 | 1025 | — |
| 3913 | `trpg_regular_harbor_choice_seat_shelf` | 3 | 0 | 1025 | — |
| 3914 | `trpg_regular_harbor_choice_approach_quiet` | 3 | 0 | 1025 | — |
| 3915 | `trpg_regular_harbor_choice_approach_memory` | 3 | 0 | 1025 | — |
| 3916 | `trpg_regular_harbor_choice_approach_company` | 3 | 0 | 1025 | — |
| 3917 | `trpg_regular_harbor_debrief_smooth` | 3 | 0 | 1025 | — |
| 3918 | `trpg_regular_harbor_debrief_with_detour` | 3 | 0 | 1025 | — |
| 3919 | `trpg_regular_harbor_declare_listen_talk` | 3 | 0 | 1025 | — |
| 3920 | `trpg_regular_harbor_declare_listen_watch` | 3 | 0 | 1025 | — |
| 3921 | `trpg_regular_harbor_declare_listen_serve` | 3 | 0 | 1025 | — |
| 3922 | `trpg_regular_harbor_declare_prepare_self` | 3 | 0 | 1025 | — |
| 3923 | `trpg_regular_harbor_declare_prepare_craft` | 3 | 0 | 1025 | — |
| 3924 | `trpg_regular_harbor_declare_prepare_light` | 3 | 0 | 1025 | — |
| 3925 | `trpg_regular_harbor_declare_serve_word` | 3 | 0 | 1025 | — |
| 3926 | `trpg_regular_harbor_declare_serve_sketch` | 3 | 0 | 1025 | — |
| 3927 | `trpg_regular_harbor_declare_serve_host` | 3 | 0 | 1025 | — |
| 3928 | `trpg_regular_harbor_make_adam_adam_nico` | 3 | 0 | 1025 | — |
| 3929 | `trpg_regular_harbor_make_adam_adam_pippin` | 3 | 0 | 1025 | — |
| 3930 | `trpg_regular_harbor_make_tsumugi_tsumugi_luca` | 3 | 0 | 1025 | — |
| 3931 | `trpg_regular_harbor_make_tsumugi_tsumugi_leaf` | 3 | 0 | 1025 | — |
| 3932 | `trpg_regular_harbor_session_zero_open` | 3 | 0 | 1025 | — |
| 3933 | `trpg_regular_harbor_session_zero_close` | 3 | 0 | 1025 | — |
| 3934 | `trpg_regular_harbor_ask_quiet_journey` | 3 | 0 | 1025 | — |
| 3935 | `trpg_regular_harbor_ask_quiet_usual` | 3 | 0 | 1025 | — |
| 3936 | `trpg_regular_harbor_ask_quiet_today` | 3 | 0 | 1025 | — |
| 3937 | `trpg_regular_harbor_ask_quiet_shop` | 3 | 0 | 1025 | — |
| 3938 | `trpg_regular_harbor_ask_home_journey` | 3 | 0 | 1025 | — |
| 3939 | `trpg_regular_harbor_ask_home_usual` | 3 | 0 | 1025 | — |
| 3940 | `trpg_regular_harbor_ask_home_today` | 3 | 0 | 1025 | — |
| 3941 | `trpg_regular_harbor_ask_home_shop` | 3 | 0 | 1025 | — |
| 3942 | `trpg_regular_harbor_ask_company_journey` | 3 | 0 | 1025 | — |
| 3943 | `trpg_regular_harbor_ask_company_usual` | 3 | 0 | 1025 | — |
| 3944 | `trpg_regular_harbor_ask_company_today` | 3 | 0 | 1025 | — |
| 3945 | `trpg_regular_harbor_ask_company_shop` | 3 | 0 | 1025 | — |
| 3946 | `trpg_regular_harbor_discuss_quiet` | 3 | 0 | 1025 | — |
| 3947 | `trpg_regular_harbor_discuss_home` | 3 | 1 | 1026 | 938 |
| 3948 | `trpg_regular_harbor_discuss_company` | 3 | 0 | 1026 | — |
| 3949 | `trpg_regular_harbor_twist_intro` | 3 | 0 | 1026 | — |
| 3950 | `trpg_regular_harbor_choice_tactic_back` | 3 | 0 | 1026 | — |
| 3951 | `trpg_regular_harbor_choice_tactic_mix` | 3 | 0 | 1026 | — |
| 3952 | `trpg_regular_harbor_choice_tactic_dim` | 3 | 0 | 1026 | — |
| 3953 | `trpg_regular_harbor_twist_success` | 3 | 0 | 1026 | — |
| 3954 | `trpg_regular_harbor_twist_mixed` | 3 | 0 | 1026 | — |
| 3955 | `trpg_regular_harbor_twist_trouble` | 3 | 0 | 1026 | — |
| 3956 | `trpg_regular_harbor_declare_twist_talk` | 3 | 0 | 1026 | — |
| 3957 | `trpg_regular_harbor_declare_twist_craft` | 3 | 0 | 1026 | — |
| 3958 | `trpg_regular_harbor_declare_twist_watch` | 3 | 0 | 1026 | — |

### `data/dialogue/trpg_regular_mail.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 3959 | `regular-mail.book` | 3 | 6 | 1032 | 939、940、941、942、943、944 |
| 3960 | `trpg_regular_mail_session_zero_open` | 3 | 0 | 1032 | — |
| 3961 | `trpg_regular_mail_session_zero_close` | 3 | 0 | 1032 | — |
| 3962 | `trpg_regular_mail_intro` | 3 | 0 | 1032 | — |
| 3963 | `trpg_regular_mail_listen` | 3 | 0 | 1032 | — |
| 3964 | `trpg_regular_mail_listen_success` | 3 | 0 | 1032 | — |
| 3965 | `trpg_regular_mail_listen_mixed` | 3 | 1 | 1033 | 945 |
| 3966 | `trpg_regular_mail_listen_trouble` | 3 | 0 | 1033 | — |
| 3967 | `trpg_regular_mail_declare_listen_talk` | 3 | 0 | 1033 | — |
| 3968 | `trpg_regular_mail_declare_listen_look` | 3 | 0 | 1033 | — |
| 3969 | `trpg_regular_mail_declare_listen_greet` | 3 | 1 | 1034 | 946 |
| 3970 | `trpg_regular_mail_twist_intro` | 3 | 0 | 1034 | — |
| 3971 | `trpg_regular_mail_twist_success` | 3 | 0 | 1034 | — |
| 3972 | `trpg_regular_mail_twist_mixed` | 3 | 0 | 1034 | — |
| 3973 | `trpg_regular_mail_twist_trouble` | 3 | 0 | 1034 | — |
| 3974 | `trpg_regular_mail_declare_twist_dash` | 3 | 0 | 1034 | — |
| 3975 | `trpg_regular_mail_declare_twist_tools` | 3 | 0 | 1034 | — |
| 3976 | `trpg_regular_mail_declare_twist_speech` | 3 | 0 | 1034 | — |
| 3977 | `trpg_regular_mail_choice_tactic_smoke` | 3 | 0 | 1034 | — |
| 3978 | `trpg_regular_mail_choice_tactic_gardener` | 3 | 0 | 1034 | — |
| 3979 | `trpg_regular_mail_choice_tactic_ask` | 3 | 0 | 1034 | — |
| 3980 | `trpg_regular_mail_prepare_success` | 3 | 0 | 1034 | — |
| 3981 | `trpg_regular_mail_prepare_mixed` | 3 | 0 | 1034 | — |
| 3982 | `trpg_regular_mail_prepare_trouble` | 3 | 0 | 1034 | — |
| 3983 | `trpg_regular_mail_declare_prepare_self` | 3 | 0 | 1034 | — |
| 3984 | `trpg_regular_mail_declare_prepare_plan` | 3 | 0 | 1034 | — |
| 3985 | `trpg_regular_mail_declare_prepare_scout` | 3 | 0 | 1034 | — |
| 3986 | `trpg_regular_mail_serve_success` | 3 | 0 | 1034 | — |
| 3987 | `trpg_regular_mail_serve_mixed` | 3 | 0 | 1034 | — |
| 3988 | `trpg_regular_mail_serve_trouble` | 3 | 0 | 1034 | — |
| 3989 | `trpg_regular_mail_declare_serve_word` | 3 | 0 | 1034 | — |
| 3990 | `trpg_regular_mail_declare_serve_wait` | 3 | 0 | 1034 | — |
| 3991 | `trpg_regular_mail_declare_serve_speech` | 3 | 1 | 1035 | 947 |
| 3992 | `trpg_regular_mail_echo_intro` | 3 | 0 | 1035 | — |
| 3993 | `trpg_regular_mail_echo_night` | 3 | 0 | 1035 | — |
| 3994 | `trpg_regular_mail_echo_march` | 3 | 0 | 1035 | — |
| 3995 | `trpg_regular_mail_guard_intro` | 3 | 0 | 1035 | — |
| 3996 | `trpg_regular_mail_guard_salute` | 3 | 0 | 1035 | — |
| 3997 | `trpg_regular_mail_guard_password` | 3 | 0 | 1035 | — |
| 3998 | `trpg_regular_mail_consult_hiyori` | 3 | 0 | 1035 | — |
| 3999 | `trpg_regular_mail_consult_hiyori_review` | 3 | 0 | 1035 | — |
| 4000 | `trpg_regular_mail_consult_adam` | 3 | 0 | 1035 | — |
| 4001 | `trpg_regular_mail_consult_adam_review` | 3 | 0 | 1035 | — |
| 4002 | `trpg_regular_mail_discuss_stay` | 3 | 1 | 1036 | 948 |
| 4003 | `trpg_regular_mail_discuss_dream` | 3 | 1 | 1037 | 949 |
| 4004 | `trpg_regular_mail_discuss_name` | 3 | 0 | 1037 | — |
| 4005 | `trpg_regular_mail_preparation` | 3 | 0 | 1037 | — |
| 4006 | `trpg_regular_mail_serving` | 3 | 0 | 1037 | — |
| 4007 | `trpg_regular_mail_choice_aroma_rose` | 3 | 0 | 1037 | — |
| 4008 | `trpg_regular_mail_choice_aroma_lavender` | 3 | 0 | 1037 | — |
| 4009 | `trpg_regular_mail_choice_aroma_honey` | 3 | 0 | 1037 | — |
| 4010 | `trpg_regular_mail_choice_place_pillow` | 3 | 0 | 1037 | — |
| 4011 | `trpg_regular_mail_choice_place_window` | 3 | 0 | 1037 | — |
| 4012 | `trpg_regular_mail_choice_place_hall` | 3 | 0 | 1037 | — |
| 4013 | `trpg_regular_mail_choice_call_name` | 3 | 0 | 1037 | — |
| 4014 | `trpg_regular_mail_choice_call_morning` | 3 | 0 | 1037 | — |
| 4015 | `trpg_regular_mail_choice_call_wait` | 3 | 0 | 1037 | — |
| 4016 | `trpg_regular_mail_ask_stay_night` | 3 | 0 | 1037 | — |
| 4017 | `trpg_regular_mail_ask_stay_princess` | 3 | 0 | 1037 | — |
| 4018 | `trpg_regular_mail_ask_stay_thorns` | 3 | 0 | 1037 | — |
| 4019 | `trpg_regular_mail_ask_stay_rose` | 3 | 1 | 1038 | 950 |
| 4020 | `trpg_regular_mail_ask_dream_night` | 3 | 0 | 1038 | — |
| 4021 | `trpg_regular_mail_ask_dream_princess` | 3 | 0 | 1038 | — |
| 4022 | `trpg_regular_mail_ask_dream_thorns` | 3 | 0 | 1038 | — |
| 4023 | `trpg_regular_mail_ask_dream_rose` | 3 | 0 | 1038 | — |
| 4024 | `trpg_regular_mail_ask_name_night` | 3 | 2 | 1040 | 951、952 |
| 4025 | `trpg_regular_mail_ask_name_princess` | 3 | 0 | 1040 | — |
| 4026 | `trpg_regular_mail_ask_name_thorns` | 3 | 0 | 1040 | — |
| 4027 | `trpg_regular_mail_ask_name_rose` | 3 | 0 | 1040 | — |
| 4028 | `trpg_regular_mail_stay_gate` | 3 | 0 | 1040 | — |
| 4029 | `trpg_regular_mail_stay_hall` | 3 | 0 | 1040 | — |
| 4030 | `trpg_regular_mail_stay_tower` | 3 | 0 | 1040 | — |
| 4031 | `trpg_regular_mail_stay_garden` | 3 | 0 | 1040 | — |
| 4032 | `trpg_regular_mail_stay_kitchen` | 3 | 0 | 1040 | — |
| 4033 | `trpg_regular_mail_stay_bedroom` | 3 | 0 | 1040 | — |
| 4034 | `trpg_regular_mail_dream_gate` | 3 | 1 | 1041 | 953 |
| 4035 | `trpg_regular_mail_dream_hall` | 3 | 1 | 1042 | 954 |
| 4036 | `trpg_regular_mail_dream_tower` | 3 | 0 | 1042 | — |
| 4037 | `trpg_regular_mail_dream_garden` | 3 | 0 | 1042 | — |
| 4038 | `trpg_regular_mail_dream_kitchen` | 3 | 1 | 1043 | 955 |
| 4039 | `trpg_regular_mail_dream_bedroom` | 3 | 0 | 1043 | — |
| 4040 | `trpg_regular_mail_name_gate` | 3 | 0 | 1043 | — |
| 4041 | `trpg_regular_mail_name_hall` | 3 | 0 | 1043 | — |
| 4042 | `trpg_regular_mail_name_tower` | 3 | 0 | 1043 | — |
| 4043 | `trpg_regular_mail_name_garden` | 3 | 0 | 1043 | — |
| 4044 | `trpg_regular_mail_name_kitchen` | 3 | 0 | 1043 | — |
| 4045 | `trpg_regular_mail_name_bedroom` | 3 | 0 | 1043 | — |
| 4046 | `trpg_regular_mail_ending_morning` | 3 | 0 | 1043 | — |
| 4047 | `trpg_regular_mail_ending_garden` | 3 | 2 | 1045 | 956、957 |
| 4048 | `trpg_regular_mail_ending_name` | 3 | 2 | 1047 | 958、959 |
| 4049 | `trpg_regular_mail_ending_together` | 3 | 0 | 1047 | — |
| 4050 | `trpg_regular_mail_debrief_smooth` | 3 | 0 | 1047 | — |
| 4051 | `trpg_regular_mail_debrief_with_detour` | 3 | 0 | 1047 | — |
| 4052 | `trpg_regular_mail_epilogue` | 3 | 0 | 1047 | — |
| 4053 | `trpg_regular_mail_make_regulara_regulara_mira` | 3 | 0 | 1047 | — |
| 4054 | `trpg_regular_mail_make_regulara_regulara_dahlia` | 3 | 0 | 1047 | — |
| 4055 | `trpg_regular_mail_make_regularb_regularb_lucien` | 3 | 0 | 1047 | — |
| 4056 | `trpg_regular_mail_make_regularb_regularb_galahad` | 3 | 0 | 1047 | — |

### `data/dialogue/trpg_shark.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4057 | `shark-last-order.book` | 3 | 3 | 1050 | 960、961、962 |
| 4058 | `trpg_shark_intro` | 3 | 0 | 1050 | — |
| 4059 | `trpg_shark_listen` | 3 | 0 | 1050 | — |
| 4060 | `trpg_shark_listen_success` | 3 | 0 | 1050 | — |
| 4061 | `trpg_shark_listen_mixed` | 3 | 0 | 1050 | — |
| 4062 | `trpg_shark_listen_trouble` | 3 | 0 | 1050 | — |
| 4063 | `trpg_shark_prepare_success` | 3 | 0 | 1050 | — |
| 4064 | `trpg_shark_prepare_mixed` | 3 | 0 | 1050 | — |
| 4065 | `trpg_shark_prepare_trouble` | 3 | 0 | 1050 | — |
| 4066 | `trpg_shark_serve_success` | 3 | 0 | 1050 | — |
| 4067 | `trpg_shark_serve_mixed` | 3 | 0 | 1050 | — |
| 4068 | `trpg_shark_serve_trouble` | 3 | 0 | 1050 | — |
| 4069 | `trpg_shark_bill_intro` | 3 | 0 | 1050 | — |
| 4070 | `trpg_shark_bill_count` | 3 | 0 | 1050 | — |
| 4071 | `trpg_shark_bill_order` | 3 | 0 | 1050 | — |
| 4072 | `trpg_shark_trailer_intro` | 4 | 1 | 1051 | 963 |
| 4073 | `trpg_shark_trailer_wave` | 3 | 0 | 1051 | — |
| 4074 | `trpg_shark_trailer_line` | 3 | 0 | 1051 | — |
| 4075 | `trpg_shark_consult_hiyori` | 3 | 0 | 1051 | — |
| 4076 | `trpg_shark_consult_hiyori_review` | 3 | 0 | 1051 | — |
| 4077 | `trpg_shark_consult_tsumugi` | 3 | 0 | 1051 | — |
| 4078 | `trpg_shark_consult_tsumugi_review` | 3 | 0 | 1051 | — |
| 4079 | `trpg_shark_preparation` | 3 | 0 | 1051 | — |
| 4080 | `trpg_shark_serving` | 3 | 0 | 1051 | — |
| 4081 | `trpg_shark_epilogue` | 3 | 0 | 1051 | — |
| 4082 | `trpg_shark_clue_scent_radio` | 3 | 1 | 1052 | 964 |
| 4083 | `trpg_shark_clue_scent_leaves` | 3 | 0 | 1052 | — |
| 4084 | `trpg_shark_clue_scent_fan` | 3 | 0 | 1052 | — |
| 4085 | `trpg_shark_clue_scent_lamp` | 3 | 0 | 1052 | — |
| 4086 | `trpg_shark_clue_scent_rope` | 3 | 0 | 1052 | — |
| 4087 | `trpg_shark_clue_scent_chart` | 3 | 1 | 1053 | 965 |
| 4088 | `trpg_shark_clue_vibration_radio` | 3 | 1 | 1054 | 966 |
| 4089 | `trpg_shark_clue_vibration_leaves` | 3 | 0 | 1054 | — |
| 4090 | `trpg_shark_clue_vibration_fan` | 3 | 0 | 1054 | — |
| 4091 | `trpg_shark_clue_vibration_lamp` | 3 | 0 | 1054 | — |
| 4092 | `trpg_shark_clue_vibration_rope` | 3 | 1 | 1055 | 967 |
| 4093 | `trpg_shark_clue_vibration_chart` | 3 | 0 | 1055 | — |
| 4094 | `trpg_shark_clue_light_radio` | 3 | 0 | 1055 | — |
| 4095 | `trpg_shark_clue_light_leaves` | 3 | 0 | 1055 | — |
| 4096 | `trpg_shark_clue_light_fan` | 3 | 1 | 1056 | 968 |
| 4097 | `trpg_shark_clue_light_lamp` | 3 | 0 | 1056 | — |
| 4098 | `trpg_shark_clue_light_rope` | 3 | 0 | 1056 | — |
| 4099 | `trpg_shark_clue_light_chart` | 3 | 0 | 1056 | — |
| 4100 | `trpg_shark_choice_tool_citrus` | 3 | 0 | 1056 | — |
| 4101 | `trpg_shark_choice_tool_sealed` | 3 | 0 | 1056 | — |
| 4102 | `trpg_shark_choice_tool_beacon` | 3 | 0 | 1056 | — |
| 4103 | `trpg_shark_choice_route_pier` | 3 | 0 | 1056 | — |
| 4104 | `trpg_shark_choice_route_roof` | 3 | 0 | 1056 | — |
| 4105 | `trpg_shark_choice_route_channel` | 3 | 0 | 1056 | — |
| 4106 | `trpg_shark_choice_finale_lure` | 3 | 0 | 1056 | — |
| 4107 | `trpg_shark_choice_finale_silence` | 3 | 0 | 1056 | — |
| 4108 | `trpg_shark_choice_finale_signal` | 3 | 0 | 1056 | — |
| 4109 | `trpg_shark_ending_last-order` | 3 | 0 | 1056 | — |
| 4110 | `trpg_shark_ending_quiet-escape` | 3 | 0 | 1056 | — |
| 4111 | `trpg_shark_ending_premiere` | 3 | 1 | 1057 | 969 |
| 4112 | `trpg_shark_ending_sequel` | 3 | 0 | 1057 | — |
| 4113 | `trpg_shark_debrief_smooth` | 3 | 0 | 1057 | — |
| 4114 | `trpg_shark_debrief_with_detour` | 3 | 0 | 1057 | — |
| 4115 | `trpg_shark_declare_listen_window` | 3 | 0 | 1057 | — |
| 4116 | `trpg_shark_declare_listen_scan` | 3 | 0 | 1057 | — |
| 4117 | `trpg_shark_declare_listen_lamp` | 3 | 0 | 1057 | — |
| 4118 | `trpg_shark_declare_prepare_rig` | 3 | 0 | 1057 | — |
| 4119 | `trpg_shark_declare_prepare_kit` | 3 | 0 | 1057 | — |
| 4120 | `trpg_shark_declare_prepare_wire` | 3 | 0 | 1057 | — |
| 4121 | `trpg_shark_declare_serve_dash` | 3 | 0 | 1057 | — |
| 4122 | `trpg_shark_declare_serve_lead` | 3 | 0 | 1057 | — |
| 4123 | `trpg_shark_declare_serve_read` | 3 | 0 | 1057 | — |
| 4124 | `trpg_shark_make_hiyori_hiyori_otto` | 3 | 0 | 1057 | — |
| 4125 | `trpg_shark_aside_hiyori_hiyori_otto` | 3 | 0 | 1057 | — |
| 4126 | `trpg_shark_after_hiyori_hiyori_otto` | 3 | 0 | 1057 | — |
| 4127 | `trpg_shark_make_hiyori_hiyori_midori` | 3 | 0 | 1057 | — |
| 4128 | `trpg_shark_make_hiyori_adam_otto` | 3 | 0 | 1057 | — |
| 4129 | `trpg_shark_aside_hiyori_adam_otto` | 3 | 0 | 1057 | — |
| 4130 | `trpg_shark_after_hiyori_adam_otto` | 3 | 0 | 1057 | — |
| 4131 | `trpg_shark_make_hiyori_adam_mackin` | 3 | 0 | 1057 | — |
| 4132 | `trpg_shark_make_tsumugi_tsumugi_sera` | 3 | 0 | 1057 | — |
| 4133 | `trpg_shark_make_tsumugi_tsumugi_noa` | 3 | 0 | 1057 | — |
| 4134 | `trpg_shark_session_zero_open` | 3 | 0 | 1057 | — |
| 4135 | `trpg_shark_session_zero_close` | 3 | 0 | 1057 | — |
| 4136 | `trpg_shark_ask_scent_sighting` | 3 | 0 | 1057 | — |
| 4137 | `trpg_shark_ask_scent_before` | 3 | 1 | 1058 | 970 |
| 4138 | `trpg_shark_ask_scent_rumor` | 3 | 0 | 1058 | — |
| 4139 | `trpg_shark_ask_scent_rescue` | 3 | 0 | 1058 | — |
| 4140 | `trpg_shark_ask_vibration_sighting` | 3 | 0 | 1058 | — |
| 4141 | `trpg_shark_ask_vibration_before` | 3 | 0 | 1058 | — |
| 4142 | `trpg_shark_ask_vibration_rumor` | 3 | 0 | 1058 | — |
| 4143 | `trpg_shark_ask_vibration_rescue` | 3 | 0 | 1058 | — |
| 4144 | `trpg_shark_ask_light_sighting` | 3 | 0 | 1058 | — |
| 4145 | `trpg_shark_ask_light_before` | 3 | 3 | 1061 | 971、972、973 |
| 4146 | `trpg_shark_ask_light_rumor` | 3 | 0 | 1061 | — |
| 4147 | `trpg_shark_ask_light_rescue` | 3 | 0 | 1061 | — |
| 4148 | `trpg_shark_discuss_scent` | 3 | 1 | 1062 | 974 |
| 4149 | `trpg_shark_discuss_vibration` | 3 | 0 | 1062 | — |
| 4150 | `trpg_shark_discuss_light` | 3 | 0 | 1062 | — |
| 4151 | `trpg_shark_twist_intro` | 3 | 0 | 1062 | — |
| 4152 | `trpg_shark_choice_tactic_bucket` | 3 | 1 | 1063 | 975 |
| 4153 | `trpg_shark_choice_tactic_furniture` | 3 | 0 | 1063 | — |
| 4154 | `trpg_shark_choice_tactic_radio` | 3 | 0 | 1063 | — |
| 4155 | `trpg_shark_twist_success` | 3 | 0 | 1063 | — |
| 4156 | `trpg_shark_twist_mixed` | 3 | 0 | 1063 | — |
| 4157 | `trpg_shark_twist_trouble` | 3 | 0 | 1063 | — |
| 4158 | `trpg_shark_declare_twist_lead` | 3 | 0 | 1063 | — |
| 4159 | `trpg_shark_declare_twist_patch` | 3 | 0 | 1063 | — |
| 4160 | `trpg_shark_declare_twist_listen` | 3 | 0 | 1063 | — |
| 4161 | `trpg_shark_make_hiyori_hiyori_otto_regulara` | 3 | 0 | 1063 | — |
| 4162 | `trpg_shark_make_hiyori_hiyori_midori_regulara` | 3 | 0 | 1063 | — |
| 4163 | `trpg_shark_make_tsumugi_tsumugi_sera_regularb` | 3 | 0 | 1063 | — |
| 4164 | `trpg_shark_make_tsumugi_tsumugi_noa_regularb` | 3 | 0 | 1063 | — |
| 4165 | `trpg_shark_setup_bucket` | 3 | 0 | 1063 | — |
| 4166 | `trpg_shark_setup_furniture` | 3 | 0 | 1063 | — |
| 4167 | `trpg_shark_setup_radio` | 3 | 0 | 1063 | — |

### `data/dialogue/trpg_shark_island.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4168 | `shark-island.book` | 3 | 2 | 1065 | 976、977 |
| 4169 | `trpg_shark_island_intro` | 3 | 0 | 1065 | — |
| 4170 | `trpg_shark_island_listen` | 3 | 0 | 1065 | — |
| 4171 | `trpg_shark_island_listen_success` | 3 | 0 | 1065 | — |
| 4172 | `trpg_shark_island_listen_mixed` | 3 | 0 | 1065 | — |
| 4173 | `trpg_shark_island_listen_trouble` | 3 | 0 | 1065 | — |
| 4174 | `trpg_shark_island_twist_intro` | 3 | 0 | 1065 | — |
| 4175 | `trpg_shark_island_twist_success` | 3 | 0 | 1065 | — |
| 4176 | `trpg_shark_island_twist_mixed` | 3 | 0 | 1065 | — |
| 4177 | `trpg_shark_island_twist_trouble` | 3 | 1 | 1066 | 978 |
| 4178 | `trpg_shark_island_prepare_success` | 3 | 0 | 1066 | — |
| 4179 | `trpg_shark_island_prepare_mixed` | 3 | 0 | 1066 | — |
| 4180 | `trpg_shark_island_prepare_trouble` | 3 | 0 | 1066 | — |
| 4181 | `trpg_shark_island_serve_success` | 3 | 0 | 1066 | — |
| 4182 | `trpg_shark_island_serve_mixed` | 3 | 0 | 1066 | — |
| 4183 | `trpg_shark_island_serve_trouble` | 3 | 0 | 1066 | — |
| 4184 | `trpg_shark_island_consult_hiyori` | 3 | 0 | 1066 | — |
| 4185 | `trpg_shark_island_consult_adam` | 3 | 0 | 1066 | — |
| 4186 | `trpg_shark_island_preparation` | 3 | 0 | 1066 | — |
| 4187 | `trpg_shark_island_serving` | 3 | 0 | 1066 | — |
| 4188 | `trpg_shark_island_epilogue` | 3 | 1 | 1067 | 979 |
| 4189 | `trpg_shark_island_debrief_smooth` | 3 | 0 | 1067 | — |
| 4190 | `trpg_shark_island_debrief_with_detour` | 3 | 0 | 1067 | — |
| 4191 | `trpg_shark_island_declare_listen_lamp` | 3 | 0 | 1067 | — |
| 4192 | `trpg_shark_island_declare_listen_back` | 3 | 0 | 1067 | — |
| 4193 | `trpg_shark_island_declare_listen_toast` | 3 | 0 | 1067 | — |
| 4194 | `trpg_shark_island_declare_twist_helm` | 3 | 0 | 1067 | — |
| 4195 | `trpg_shark_island_declare_twist_knot` | 3 | 0 | 1067 | — |
| 4196 | `trpg_shark_island_declare_twist_call` | 3 | 0 | 1067 | — |
| 4197 | `trpg_shark_island_declare_prepare_haul` | 3 | 0 | 1067 | — |
| 4198 | `trpg_shark_island_declare_prepare_pack` | 3 | 0 | 1067 | — |
| 4199 | `trpg_shark_island_declare_prepare_pulley` | 3 | 0 | 1067 | — |
| 4200 | `trpg_shark_island_declare_serve_step` | 3 | 1 | 1068 | 980 |
| 4201 | `trpg_shark_island_declare_serve_speech` | 3 | 1 | 1069 | 981 |
| 4202 | `trpg_shark_island_declare_serve_watch` | 3 | 0 | 1069 | — |
| 4203 | `trpg_shark_island_make_hiyori_hiyori_ruri` | 3 | 0 | 1069 | — |
| 4204 | `trpg_shark_island_aside_hiyori_hiyori_ruri` | 3 | 0 | 1069 | — |
| 4205 | `trpg_shark_island_after_hiyori_hiyori_ruri` | 3 | 0 | 1069 | — |
| 4206 | `trpg_shark_island_make_hiyori_hiyori_nerine` | 3 | 0 | 1069 | — |
| 4207 | `trpg_shark_island_make_adam_adam_doran` | 3 | 0 | 1069 | — |
| 4208 | `trpg_shark_island_aside_adam_adam_doran` | 3 | 1 | 1070 | 982 |
| 4209 | `trpg_shark_island_after_adam_adam_doran` | 3 | 0 | 1070 | — |
| 4210 | `trpg_shark_island_make_adam_adam_jiruba` | 3 | 0 | 1070 | — |
| 4211 | `trpg_shark_island_session_zero_open` | 3 | 1 | 1071 | 983 |
| 4212 | `trpg_shark_island_session_zero_close` | 3 | 0 | 1071 | — |
| 4213 | `trpg_shark_island_clue_crown_map` | 3 | 1 | 1072 | 984 |
| 4214 | `trpg_shark_island_clue_crown_pedestal` | 3 | 1 | 1073 | 985 |
| 4215 | `trpg_shark_island_clue_crown_graffiti` | 3 | 0 | 1073 | — |
| 4216 | `trpg_shark_island_clue_crown_water` | 3 | 0 | 1073 | — |
| 4217 | `trpg_shark_island_clue_crown_anchor` | 3 | 0 | 1073 | — |
| 4218 | `trpg_shark_island_clue_crown_footprints` | 3 | 1 | 1074 | 986 |
| 4219 | `trpg_shark_island_ask_crown_voyage` | 3 | 0 | 1074 | — |
| 4220 | `trpg_shark_island_ask_crown_king` | 3 | 0 | 1074 | — |
| 4221 | `trpg_shark_island_ask_crown_chest` | 3 | 0 | 1074 | — |
| 4222 | `trpg_shark_island_ask_crown_landing` | 3 | 0 | 1074 | — |
| 4223 | `trpg_shark_island_clue_song_map` | 3 | 0 | 1074 | — |
| 4224 | `trpg_shark_island_clue_song_pedestal` | 3 | 0 | 1074 | — |
| 4225 | `trpg_shark_island_clue_song_graffiti` | 3 | 1 | 1075 | 987 |
| 4226 | `trpg_shark_island_clue_song_water` | 3 | 0 | 1075 | — |
| 4227 | `trpg_shark_island_clue_song_anchor` | 3 | 0 | 1075 | — |
| 4228 | `trpg_shark_island_clue_song_footprints` | 3 | 0 | 1075 | — |
| 4229 | `trpg_shark_island_ask_song_voyage` | 3 | 0 | 1075 | — |
| 4230 | `trpg_shark_island_ask_song_king` | 3 | 0 | 1075 | — |
| 4231 | `trpg_shark_island_ask_song_chest` | 3 | 0 | 1075 | — |
| 4232 | `trpg_shark_island_ask_song_landing` | 3 | 0 | 1075 | — |
| 4233 | `trpg_shark_island_clue_nap_map` | 3 | 0 | 1075 | — |
| 4234 | `trpg_shark_island_clue_nap_pedestal` | 3 | 0 | 1075 | — |
| 4235 | `trpg_shark_island_clue_nap_graffiti` | 3 | 0 | 1075 | — |
| 4236 | `trpg_shark_island_clue_nap_water` | 3 | 0 | 1075 | — |
| 4237 | `trpg_shark_island_clue_nap_anchor` | 3 | 0 | 1075 | — |
| 4238 | `trpg_shark_island_clue_nap_footprints` | 3 | 0 | 1075 | — |
| 4239 | `trpg_shark_island_ask_nap_voyage` | 3 | 0 | 1075 | — |
| 4240 | `trpg_shark_island_ask_nap_king` | 3 | 0 | 1075 | — |
| 4241 | `trpg_shark_island_ask_nap_chest` | 3 | 0 | 1075 | — |
| 4242 | `trpg_shark_island_ask_nap_landing` | 3 | 0 | 1075 | — |
| 4243 | `trpg_shark_island_choice_gear_anchor_net` | 3 | 0 | 1075 | — |
| 4244 | `trpg_shark_island_choice_gear_drum_flute` | 3 | 1 | 1076 | 988 |
| 4245 | `trpg_shark_island_choice_gear_canvas` | 3 | 0 | 1076 | — |
| 4246 | `trpg_shark_island_choice_landing_north_rocks` | 3 | 0 | 1076 | — |
| 4247 | `trpg_shark_island_choice_landing_beach` | 3 | 0 | 1076 | — |
| 4248 | `trpg_shark_island_choice_landing_cave` | 3 | 0 | 1076 | — |
| 4249 | `trpg_shark_island_choice_offer_return` | 3 | 0 | 1076 | — |
| 4250 | `trpg_shark_island_choice_offer_sing` | 3 | 0 | 1076 | — |
| 4251 | `trpg_shark_island_choice_offer_leave` | 3 | 0 | 1076 | — |
| 4252 | `trpg_shark_island_choice_tactic_furl` | 3 | 0 | 1076 | — |
| 4253 | `trpg_shark_island_choice_tactic_shelter` | 3 | 0 | 1076 | — |
| 4254 | `trpg_shark_island_choice_tactic_moor` | 3 | 0 | 1076 | — |
| 4255 | `trpg_shark_island_discuss_crown` | 3 | 0 | 1076 | — |
| 4256 | `trpg_shark_island_discuss_song` | 3 | 0 | 1076 | — |
| 4257 | `trpg_shark_island_discuss_nap` | 3 | 0 | 1076 | — |
| 4258 | `trpg_shark_island_ending_crown-breeze` | 3 | 0 | 1076 | — |
| 4259 | `trpg_shark_island_ending_cove-song` | 3 | 0 | 1076 | — |
| 4260 | `trpg_shark_island_ending_quiet-cove` | 3 | 0 | 1076 | — |
| 4261 | `trpg_shark_island_ending_voyage` | 3 | 0 | 1076 | — |

### `data/dialogue/trpg_smoke_robot.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4262 | `smoke-robot.book` | 3 | 8 | 1084 | 989、990、991、992、993、994、995、996 |
| 4263 | `trpg_smoke_robot_intro` | 3 | 0 | 1084 | — |
| 4264 | `trpg_smoke_robot_listen` | 3 | 1 | 1085 | 997 |
| 4265 | `trpg_smoke_robot_listen_success` | 3 | 0 | 1085 | — |
| 4266 | `trpg_smoke_robot_listen_mixed` | 3 | 0 | 1085 | — |
| 4267 | `trpg_smoke_robot_listen_trouble` | 3 | 0 | 1085 | — |
| 4268 | `trpg_smoke_robot_prepare_success` | 3 | 0 | 1085 | — |
| 4269 | `trpg_smoke_robot_prepare_mixed` | 3 | 0 | 1085 | — |
| 4270 | `trpg_smoke_robot_prepare_trouble` | 3 | 0 | 1085 | — |
| 4271 | `trpg_smoke_robot_serve_success` | 3 | 0 | 1085 | — |
| 4272 | `trpg_smoke_robot_serve_mixed` | 3 | 0 | 1085 | — |
| 4273 | `trpg_smoke_robot_serve_trouble` | 3 | 0 | 1085 | — |
| 4274 | `trpg_smoke_robot_consult_adam` | 3 | 0 | 1085 | — |
| 4275 | `trpg_smoke_robot_consult_tsumugi` | 3 | 0 | 1085 | — |
| 4276 | `trpg_smoke_robot_preparation` | 3 | 0 | 1085 | — |
| 4277 | `trpg_smoke_robot_serving` | 3 | 0 | 1085 | — |
| 4278 | `trpg_smoke_robot_epilogue` | 3 | 1 | 1086 | 998 |
| 4279 | `trpg_smoke_robot_debrief_smooth` | 3 | 0 | 1086 | — |
| 4280 | `trpg_smoke_robot_debrief_with_detour` | 3 | 0 | 1086 | — |
| 4281 | `trpg_smoke_robot_clue_maker_bench` | 3 | 0 | 1086 | — |
| 4282 | `trpg_smoke_robot_clue_maker_window` | 3 | 0 | 1086 | — |
| 4283 | `trpg_smoke_robot_clue_maker_storage` | 3 | 0 | 1086 | — |
| 4284 | `trpg_smoke_robot_clue_maker_comms` | 3 | 0 | 1086 | — |
| 4285 | `trpg_smoke_robot_clue_maker_memo` | 3 | 0 | 1086 | — |
| 4286 | `trpg_smoke_robot_clue_maker_pile` | 3 | 0 | 1086 | — |
| 4287 | `trpg_smoke_robot_ask_maker_since` | 3 | 0 | 1086 | — |
| 4288 | `trpg_smoke_robot_ask_maker_route` | 3 | 0 | 1086 | — |
| 4289 | `trpg_smoke_robot_ask_maker_origin` | 3 | 0 | 1086 | — |
| 4290 | `trpg_smoke_robot_ask_maker_beep` | 3 | 0 | 1086 | — |
| 4291 | `trpg_smoke_robot_clue_earth_bench` | 3 | 2 | 1088 | 999、1000 |
| 4292 | `trpg_smoke_robot_clue_earth_window` | 3 | 0 | 1088 | — |
| 4293 | `trpg_smoke_robot_clue_earth_storage` | 3 | 0 | 1088 | — |
| 4294 | `trpg_smoke_robot_clue_earth_comms` | 3 | 1 | 1089 | 1001 |
| 4295 | `trpg_smoke_robot_clue_earth_memo` | 3 | 0 | 1089 | — |
| 4296 | `trpg_smoke_robot_clue_earth_pile` | 3 | 0 | 1089 | — |
| 4297 | `trpg_smoke_robot_ask_earth_since` | 3 | 0 | 1089 | — |
| 4298 | `trpg_smoke_robot_ask_earth_route` | 3 | 0 | 1089 | — |
| 4299 | `trpg_smoke_robot_ask_earth_origin` | 3 | 0 | 1089 | — |
| 4300 | `trpg_smoke_robot_ask_earth_beep` | 3 | 0 | 1089 | — |
| 4301 | `trpg_smoke_robot_clue_friend_bench` | 3 | 0 | 1089 | — |
| 4302 | `trpg_smoke_robot_clue_friend_window` | 3 | 0 | 1089 | — |
| 4303 | `trpg_smoke_robot_clue_friend_storage` | 3 | 0 | 1089 | — |
| 4304 | `trpg_smoke_robot_clue_friend_comms` | 3 | 0 | 1089 | — |
| 4305 | `trpg_smoke_robot_clue_friend_memo` | 3 | 0 | 1089 | — |
| 4306 | `trpg_smoke_robot_clue_friend_pile` | 3 | 0 | 1089 | — |
| 4307 | `trpg_smoke_robot_ask_friend_since` | 3 | 1 | 1090 | 1002 |
| 4308 | `trpg_smoke_robot_ask_friend_route` | 3 | 0 | 1090 | — |
| 4309 | `trpg_smoke_robot_ask_friend_origin` | 3 | 0 | 1090 | — |
| 4310 | `trpg_smoke_robot_ask_friend_beep` | 3 | 0 | 1090 | — |
| 4311 | `trpg_smoke_robot_choice_part_wheel` | 3 | 0 | 1090 | — |
| 4312 | `trpg_smoke_robot_choice_part_chip` | 3 | 0 | 1090 | — |
| 4313 | `trpg_smoke_robot_choice_part_light` | 3 | 0 | 1090 | — |
| 4314 | `trpg_smoke_robot_choice_flavor_citrus` | 3 | 0 | 1090 | — |
| 4315 | `trpg_smoke_robot_choice_flavor_forest` | 3 | 0 | 1090 | — |
| 4316 | `trpg_smoke_robot_choice_flavor_tea` | 3 | 0 | 1090 | — |
| 4317 | `trpg_smoke_robot_choice_gift_voice` | 3 | 0 | 1090 | — |
| 4318 | `trpg_smoke_robot_choice_gift_photo` | 3 | 0 | 1090 | — |
| 4319 | `trpg_smoke_robot_choice_gift_key` | 3 | 0 | 1090 | — |
| 4320 | `trpg_smoke_robot_choice_tactic_bulkhead` | 3 | 0 | 1090 | — |
| 4321 | `trpg_smoke_robot_choice_tactic_carry` | 3 | 0 | 1090 | — |
| 4322 | `trpg_smoke_robot_choice_tactic_course` | 3 | 0 | 1090 | — |
| 4323 | `trpg_smoke_robot_ending_engineer` | 3 | 2 | 1092 | 1003、1004 |
| 4324 | `trpg_smoke_robot_ending_blue-window` | 3 | 1 | 1093 | 1005 |
| 4325 | `trpg_smoke_robot_ending_two-beeps` | 3 | 1 | 1094 | 1006 |
| 4326 | `trpg_smoke_robot_ending_new-crew` | 3 | 0 | 1094 | — |
| 4327 | `trpg_smoke_robot_discuss_maker` | 3 | 0 | 1094 | — |
| 4328 | `trpg_smoke_robot_discuss_earth` | 3 | 0 | 1094 | — |
| 4329 | `trpg_smoke_robot_discuss_friend` | 3 | 0 | 1094 | — |
| 4330 | `trpg_smoke_robot_twist_intro` | 3 | 0 | 1094 | — |
| 4331 | `trpg_smoke_robot_twist_success` | 3 | 0 | 1094 | — |
| 4332 | `trpg_smoke_robot_twist_mixed` | 3 | 0 | 1094 | — |
| 4333 | `trpg_smoke_robot_twist_trouble` | 3 | 0 | 1094 | — |
| 4334 | `trpg_smoke_robot_declare_listen_talk` | 3 | 0 | 1094 | — |
| 4335 | `trpg_smoke_robot_declare_listen_cheer` | 3 | 0 | 1094 | — |
| 4336 | `trpg_smoke_robot_declare_listen_sketch` | 3 | 0 | 1094 | — |
| 4337 | `trpg_smoke_robot_declare_twist_lead` | 3 | 1 | 1095 | 1007 |
| 4338 | `trpg_smoke_robot_declare_twist_panel` | 3 | 0 | 1095 | — |
| 4339 | `trpg_smoke_robot_declare_twist_read` | 3 | 0 | 1095 | — |
| 4340 | `trpg_smoke_robot_declare_prepare_fix` | 3 | 0 | 1095 | — |
| 4341 | `trpg_smoke_robot_declare_prepare_blend` | 3 | 0 | 1095 | — |
| 4342 | `trpg_smoke_robot_declare_prepare_watch` | 3 | 0 | 1095 | — |
| 4343 | `trpg_smoke_robot_declare_serve_word` | 3 | 0 | 1095 | — |
| 4344 | `trpg_smoke_robot_declare_serve_picture` | 3 | 0 | 1095 | — |
| 4345 | `trpg_smoke_robot_declare_serve_speech` | 3 | 0 | 1095 | — |
| 4346 | `trpg_smoke_robot_make_adam_adam_nova` | 3 | 0 | 1095 | — |
| 4347 | `trpg_smoke_robot_aside_adam_adam_nova` | 3 | 0 | 1095 | — |
| 4348 | `trpg_smoke_robot_after_adam_adam_nova` | 3 | 0 | 1095 | — |
| 4349 | `trpg_smoke_robot_make_adam_adam_cosmo` | 3 | 0 | 1095 | — |
| 4350 | `trpg_smoke_robot_make_tsumugi_tsumugi_luna` | 3 | 0 | 1095 | — |
| 4351 | `trpg_smoke_robot_make_tsumugi_tsumugi_ivy` | 3 | 0 | 1095 | — |
| 4352 | `trpg_smoke_robot_session_zero_open` | 3 | 0 | 1095 | — |
| 4353 | `trpg_smoke_robot_session_zero_close` | 3 | 0 | 1095 | — |

### `data/dialogue/trpg_stage_ghost.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4354 | `stage-ghost.book` | 3 | 5 | 1100 | 1008、1009、1010、1011、1012 |
| 4355 | `trpg_stage_ghost_session_zero_open` | 3 | 0 | 1100 | — |
| 4356 | `trpg_stage_ghost_session_zero_close` | 3 | 0 | 1100 | — |
| 4357 | `trpg_stage_ghost_make_hiyori_hiyori_mirei` | 3 | 0 | 1100 | — |
| 4358 | `trpg_stage_ghost_aside_hiyori_hiyori_mirei` | 3 | 0 | 1100 | — |
| 4359 | `trpg_stage_ghost_after_hiyori_hiyori_mirei` | 3 | 0 | 1100 | — |
| 4360 | `trpg_stage_ghost_make_hiyori_hiyori_serena` | 3 | 0 | 1100 | — |
| 4361 | `trpg_stage_ghost_make_samechan_samechan_minamo` | 3 | 0 | 1100 | — |
| 4362 | `trpg_stage_ghost_make_samechan_samechan_hiremaru` | 3 | 0 | 1100 | — |
| 4363 | `trpg_stage_ghost_intro` | 3 | 0 | 1100 | — |
| 4364 | `trpg_stage_ghost_listen` | 3 | 0 | 1100 | — |
| 4365 | `trpg_stage_ghost_listen_success` | 3 | 0 | 1100 | — |
| 4366 | `trpg_stage_ghost_listen_mixed` | 3 | 0 | 1100 | — |
| 4367 | `trpg_stage_ghost_listen_trouble` | 3 | 0 | 1100 | — |
| 4368 | `trpg_stage_ghost_declare_listen_sit` | 3 | 0 | 1100 | — |
| 4369 | `trpg_stage_ghost_declare_listen_costume` | 3 | 0 | 1100 | — |
| 4370 | `trpg_stage_ghost_declare_listen_near` | 3 | 0 | 1100 | — |
| 4371 | `trpg_stage_ghost_declare_twist_rope` | 3 | 0 | 1100 | — |
| 4372 | `trpg_stage_ghost_declare_twist_usher` | 3 | 0 | 1100 | — |
| 4373 | `trpg_stage_ghost_declare_twist_center` | 3 | 0 | 1100 | — |
| 4374 | `trpg_stage_ghost_declare_prepare_rig` | 3 | 0 | 1100 | — |
| 4375 | `trpg_stage_ghost_declare_prepare_sew` | 3 | 0 | 1100 | — |
| 4376 | `trpg_stage_ghost_declare_prepare_seat` | 3 | 0 | 1100 | — |
| 4377 | `trpg_stage_ghost_declare_serve_stand` | 3 | 0 | 1100 | — |
| 4378 | `trpg_stage_ghost_declare_serve_voice` | 3 | 0 | 1100 | — |
| 4379 | `trpg_stage_ghost_declare_serve_cue` | 3 | 0 | 1100 | — |
| 4380 | `trpg_stage_ghost_consult_hiyori` | 3 | 0 | 1100 | — |
| 4381 | `trpg_stage_ghost_consult_samechan` | 3 | 0 | 1100 | — |
| 4382 | `trpg_stage_ghost_twist_intro` | 3 | 0 | 1100 | — |
| 4383 | `trpg_stage_ghost_twist_success` | 3 | 0 | 1100 | — |
| 4384 | `trpg_stage_ghost_twist_mixed` | 3 | 0 | 1100 | — |
| 4385 | `trpg_stage_ghost_twist_trouble` | 3 | 0 | 1100 | — |
| 4386 | `trpg_stage_ghost_preparation` | 3 | 0 | 1100 | — |
| 4387 | `trpg_stage_ghost_prepare_success` | 3 | 0 | 1100 | — |
| 4388 | `trpg_stage_ghost_prepare_mixed` | 3 | 0 | 1100 | — |
| 4389 | `trpg_stage_ghost_prepare_trouble` | 3 | 0 | 1100 | — |
| 4390 | `trpg_stage_ghost_serving` | 3 | 0 | 1100 | — |
| 4391 | `trpg_stage_ghost_serve_success` | 3 | 0 | 1100 | — |
| 4392 | `trpg_stage_ghost_serve_mixed` | 3 | 0 | 1100 | — |
| 4393 | `trpg_stage_ghost_serve_trouble` | 3 | 0 | 1100 | — |
| 4394 | `trpg_stage_ghost_ending_last-scene` | 3 | 0 | 1100 | — |
| 4395 | `trpg_stage_ghost_ending_last-page` | 3 | 1 | 1101 | 1013 |
| 4396 | `trpg_stage_ghost_ending_full-house` | 3 | 0 | 1101 | — |
| 4397 | `trpg_stage_ghost_ending_matinee` | 3 | 0 | 1101 | — |
| 4398 | `trpg_stage_ghost_debrief_smooth` | 3 | 1 | 1102 | 1014 |
| 4399 | `trpg_stage_ghost_debrief_with_detour` | 3 | 1 | 1103 | 1015 |
| 4400 | `trpg_stage_ghost_epilogue` | 3 | 0 | 1103 | — |
| 4401 | `trpg_stage_ghost_ask_finale_closing` | 3 | 0 | 1103 | — |
| 4402 | `trpg_stage_ghost_ask_finale_elle` | 3 | 0 | 1103 | — |
| 4403 | `trpg_stage_ghost_ask_finale_nightly` | 3 | 0 | 1103 | — |
| 4404 | `trpg_stage_ghost_ask_finale_keepsake` | 3 | 0 | 1103 | — |
| 4405 | `trpg_stage_ghost_ask_page_closing` | 3 | 0 | 1103 | — |
| 4406 | `trpg_stage_ghost_ask_page_elle` | 3 | 0 | 1103 | — |
| 4407 | `trpg_stage_ghost_ask_page_nightly` | 3 | 0 | 1103 | — |
| 4408 | `trpg_stage_ghost_ask_page_keepsake` | 3 | 0 | 1103 | — |
| 4409 | `trpg_stage_ghost_ask_applause_closing` | 3 | 0 | 1103 | — |
| 4410 | `trpg_stage_ghost_ask_applause_elle` | 3 | 0 | 1103 | — |
| 4411 | `trpg_stage_ghost_ask_applause_nightly` | 3 | 0 | 1103 | — |
| 4412 | `trpg_stage_ghost_ask_applause_keepsake` | 3 | 0 | 1103 | — |
| 4413 | `trpg_stage_ghost_clue_finale_curtain` | 3 | 0 | 1103 | — |
| 4414 | `trpg_stage_ghost_clue_finale_mirror` | 3 | 0 | 1103 | — |
| 4415 | `trpg_stage_ghost_clue_finale_lights` | 3 | 1 | 1104 | 1016 |
| 4416 | `trpg_stage_ghost_clue_finale_frontrow` | 3 | 0 | 1104 | — |
| 4417 | `trpg_stage_ghost_clue_finale_shelf` | 3 | 1 | 1105 | 1017 |
| 4418 | `trpg_stage_ghost_clue_finale_board` | 3 | 0 | 1105 | — |
| 4419 | `trpg_stage_ghost_clue_page_curtain` | 3 | 0 | 1105 | — |
| 4420 | `trpg_stage_ghost_clue_page_mirror` | 3 | 0 | 1105 | — |
| 4421 | `trpg_stage_ghost_clue_page_lights` | 3 | 0 | 1105 | — |
| 4422 | `trpg_stage_ghost_clue_page_frontrow` | 3 | 0 | 1105 | — |
| 4423 | `trpg_stage_ghost_clue_page_shelf` | 3 | 0 | 1105 | — |
| 4424 | `trpg_stage_ghost_clue_page_board` | 3 | 1 | 1106 | 1018 |
| 4425 | `trpg_stage_ghost_clue_applause_curtain` | 3 | 0 | 1106 | — |
| 4426 | `trpg_stage_ghost_clue_applause_mirror` | 3 | 0 | 1106 | — |
| 4427 | `trpg_stage_ghost_clue_applause_lights` | 3 | 1 | 1107 | 1019 |
| 4428 | `trpg_stage_ghost_clue_applause_frontrow` | 3 | 0 | 1107 | — |
| 4429 | `trpg_stage_ghost_clue_applause_shelf` | 3 | 0 | 1107 | — |
| 4430 | `trpg_stage_ghost_clue_applause_board` | 3 | 0 | 1107 | — |
| 4431 | `trpg_stage_ghost_discuss_finale` | 3 | 0 | 1107 | — |
| 4432 | `trpg_stage_ghost_discuss_page` | 3 | 0 | 1107 | — |
| 4433 | `trpg_stage_ghost_discuss_applause` | 3 | 0 | 1107 | — |
| 4434 | `trpg_stage_ghost_choice_staging_spotlight` | 3 | 0 | 1107 | — |
| 4435 | `trpg_stage_ghost_choice_staging_confetti` | 3 | 0 | 1107 | — |
| 4436 | `trpg_stage_ghost_choice_staging_moon` | 3 | 0 | 1107 | — |
| 4437 | `trpg_stage_ghost_choice_prop_script` | 3 | 0 | 1107 | — |
| 4438 | `trpg_stage_ghost_choice_prop_bouquet` | 3 | 0 | 1107 | — |
| 4439 | `trpg_stage_ghost_choice_prop_seatcards` | 3 | 0 | 1107 | — |
| 4440 | `trpg_stage_ghost_choice_curtain_together` | 3 | 0 | 1107 | — |
| 4441 | `trpg_stage_ghost_choice_curtain_read` | 3 | 0 | 1107 | — |
| 4442 | `trpg_stage_ghost_choice_curtain_clap` | 3 | 0 | 1107 | — |
| 4443 | `trpg_stage_ghost_choice_tactic_guide` | 3 | 0 | 1107 | — |
| 4444 | `trpg_stage_ghost_choice_tactic_booth` | 3 | 0 | 1107 | — |
| 4445 | `trpg_stage_ghost_choice_tactic_improv` | 3 | 0 | 1107 | — |

### `data/dialogue/trpg_table_talk.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4446 | `trpg_talk_hiyori_critical` | 3 | 0 | 1107 | — |
| 4447 | `trpg_talk_hiyori_critical_full` | 3 | 0 | 1107 | — |
| 4448 | `trpg_talk_hiyori_fumble` | 3 | 0 | 1107 | — |
| 4449 | `trpg_talk_hiyori_double` | 3 | 0 | 1107 | — |
| 4450 | `trpg_talk_samechan_critical` | 3 | 0 | 1107 | — |
| 4451 | `trpg_talk_samechan_critical_full` | 3 | 0 | 1107 | — |
| 4452 | `trpg_talk_samechan_fumble` | 3 | 0 | 1107 | — |
| 4453 | `trpg_talk_samechan_double` | 3 | 0 | 1107 | — |
| 4454 | `trpg_talk_hiyori_heat_up` | 3 | 0 | 1107 | — |
| 4455 | `trpg_talk_hiyori_heat_max` | 3 | 0 | 1107 | — |
| 4456 | `trpg_talk_samechan_heat_up` | 3 | 0 | 1107 | — |
| 4457 | `trpg_talk_samechan_heat_max` | 3 | 0 | 1107 | — |
| 4458 | `trpg_talk_adam_critical` | 3 | 0 | 1107 | — |
| 4459 | `trpg_talk_adam_critical_full` | 3 | 0 | 1107 | — |
| 4460 | `trpg_talk_adam_fumble` | 3 | 1 | 1108 | 1020 |
| 4461 | `trpg_talk_adam_double` | 3 | 0 | 1108 | — |
| 4462 | `trpg_talk_adam_heat_up` | 3 | 0 | 1108 | — |
| 4463 | `trpg_talk_adam_heat_max` | 3 | 0 | 1108 | — |
| 4464 | `trpg_talk_tsumugi_critical` | 3 | 0 | 1108 | — |
| 4465 | `trpg_talk_tsumugi_critical_full` | 3 | 0 | 1108 | — |
| 4466 | `trpg_talk_tsumugi_fumble` | 3 | 0 | 1108 | — |
| 4467 | `trpg_talk_tsumugi_double` | 3 | 0 | 1108 | — |
| 4468 | `trpg_talk_tsumugi_heat_up` | 3 | 0 | 1108 | — |
| 4469 | `trpg_talk_tsumugi_heat_max` | 3 | 0 | 1108 | — |
| 4470 | `trpg_talk_kuraudo_critical` | 3 | 0 | 1108 | — |
| 4471 | `trpg_talk_kuraudo_critical_full` | 3 | 0 | 1108 | — |
| 4472 | `trpg_talk_kuraudo_fumble` | 3 | 0 | 1108 | — |
| 4473 | `trpg_talk_kuraudo_double` | 3 | 0 | 1108 | — |
| 4474 | `trpg_talk_kuraudo_heat_up` | 3 | 0 | 1108 | — |
| 4475 | `trpg_talk_kuraudo_heat_max` | 3 | 0 | 1108 | — |
| 4476 | `trpg_talk_sumi_critical` | 3 | 0 | 1108 | — |
| 4477 | `trpg_talk_sumi_critical_full` | 3 | 0 | 1108 | — |
| 4478 | `trpg_talk_sumi_fumble` | 3 | 0 | 1108 | — |
| 4479 | `trpg_talk_sumi_double` | 3 | 0 | 1108 | — |
| 4480 | `trpg_talk_sumi_heat_up` | 3 | 0 | 1108 | — |
| 4481 | `trpg_talk_sumi_heat_max` | 3 | 0 | 1108 | — |
| 4482 | `trpg_talk_hiyori_near1` | 3 | 0 | 1108 | — |
| 4483 | `trpg_talk_hiyori_near2` | 3 | 0 | 1108 | — |
| 4484 | `trpg_talk_samechan_near1` | 3 | 0 | 1108 | — |
| 4485 | `trpg_talk_samechan_near2` | 3 | 0 | 1108 | — |
| 4486 | `trpg_talk_adam_near1` | 3 | 0 | 1108 | — |
| 4487 | `trpg_talk_adam_near2` | 3 | 0 | 1108 | — |
| 4488 | `trpg_talk_tsumugi_near1` | 3 | 0 | 1108 | — |
| 4489 | `trpg_talk_tsumugi_near2` | 3 | 1 | 1109 | 1021 |
| 4490 | `trpg_talk_kuraudo_near1` | 3 | 0 | 1109 | — |
| 4491 | `trpg_talk_kuraudo_near2` | 3 | 0 | 1109 | — |
| 4492 | `trpg_talk_sumi_near1` | 3 | 0 | 1109 | — |
| 4493 | `trpg_talk_sumi_near2` | 3 | 0 | 1109 | — |
| 4494 | `trpg_talk_hiyori_reward_question` | 3 | 0 | 1109 | — |
| 4495 | `trpg_talk_hiyori_reward_hint` | 3 | 0 | 1109 | — |
| 4496 | `trpg_talk_hiyori_reward_finale` | 3 | 0 | 1109 | — |
| 4497 | `trpg_talk_samechan_reward_question` | 3 | 0 | 1109 | — |
| 4498 | `trpg_talk_samechan_reward_hint` | 3 | 0 | 1109 | — |
| 4499 | `trpg_talk_samechan_reward_finale` | 3 | 0 | 1109 | — |
| 4500 | `trpg_talk_adam_reward_question` | 3 | 0 | 1109 | — |
| 4501 | `trpg_talk_adam_reward_hint` | 3 | 0 | 1109 | — |
| 4502 | `trpg_talk_adam_reward_finale` | 3 | 0 | 1109 | — |
| 4503 | `trpg_talk_tsumugi_reward_question` | 3 | 0 | 1109 | — |
| 4504 | `trpg_talk_tsumugi_reward_hint` | 3 | 0 | 1109 | — |
| 4505 | `trpg_talk_tsumugi_reward_finale` | 3 | 0 | 1109 | — |
| 4506 | `trpg_talk_kuraudo_reward_question` | 3 | 0 | 1109 | — |
| 4507 | `trpg_talk_kuraudo_reward_hint` | 3 | 0 | 1109 | — |
| 4508 | `trpg_talk_kuraudo_reward_finale` | 3 | 0 | 1109 | — |
| 4509 | `trpg_talk_sumi_reward_question` | 3 | 0 | 1109 | — |
| 4510 | `trpg_talk_sumi_reward_hint` | 3 | 0 | 1109 | — |
| 4511 | `trpg_talk_sumi_reward_finale` | 3 | 0 | 1109 | — |
| 4512 | `trpg_talk_sai_critical` | 3 | 0 | 1109 | — |
| 4513 | `trpg_talk_sai_critical_full` | 3 | 0 | 1109 | — |
| 4514 | `trpg_talk_sai_fumble` | 3 | 0 | 1109 | — |
| 4515 | `trpg_talk_sai_double` | 3 | 0 | 1109 | — |
| 4516 | `trpg_talk_sai_heat_up` | 3 | 0 | 1109 | — |
| 4517 | `trpg_talk_sai_heat_max` | 3 | 0 | 1109 | — |
| 4518 | `trpg_talk_sai_near1` | 3 | 0 | 1109 | — |
| 4519 | `trpg_talk_sai_near2` | 3 | 0 | 1109 | — |
| 4520 | `trpg_talk_sai_reward_question` | 3 | 0 | 1109 | — |
| 4521 | `trpg_talk_sai_reward_hint` | 3 | 0 | 1109 | — |
| 4522 | `trpg_talk_sai_reward_finale` | 3 | 0 | 1109 | — |
| 4523 | `trpg_talk_hiyori_reroll_success` | 3 | 0 | 1109 | — |
| 4524 | `trpg_talk_hiyori_reroll_mixed` | 3 | 0 | 1109 | — |
| 4525 | `trpg_talk_hiyori_reroll_trouble` | 3 | 0 | 1109 | — |
| 4526 | `trpg_talk_samechan_reroll_success` | 3 | 0 | 1109 | — |
| 4527 | `trpg_talk_samechan_reroll_mixed` | 3 | 0 | 1109 | — |
| 4528 | `trpg_talk_samechan_reroll_trouble` | 3 | 1 | 1110 | 1022 |
| 4529 | `trpg_talk_adam_reroll_success` | 3 | 0 | 1110 | — |
| 4530 | `trpg_talk_adam_reroll_mixed` | 3 | 0 | 1110 | — |
| 4531 | `trpg_talk_adam_reroll_trouble` | 3 | 0 | 1110 | — |
| 4532 | `trpg_talk_tsumugi_reroll_success` | 3 | 0 | 1110 | — |
| 4533 | `trpg_talk_tsumugi_reroll_mixed` | 3 | 0 | 1110 | — |
| 4534 | `trpg_talk_tsumugi_reroll_trouble` | 3 | 0 | 1110 | — |
| 4535 | `trpg_talk_kuraudo_reroll_success` | 3 | 0 | 1110 | — |
| 4536 | `trpg_talk_kuraudo_reroll_mixed` | 3 | 0 | 1110 | — |
| 4537 | `trpg_talk_kuraudo_reroll_trouble` | 3 | 0 | 1110 | — |
| 4538 | `trpg_talk_sumi_reroll_success` | 3 | 0 | 1110 | — |
| 4539 | `trpg_talk_sumi_reroll_mixed` | 3 | 0 | 1110 | — |
| 4540 | `trpg_talk_sumi_reroll_trouble` | 3 | 0 | 1110 | — |
| 4541 | `trpg_talk_sai_reroll_success` | 3 | 0 | 1110 | — |
| 4542 | `trpg_talk_sai_reroll_mixed` | 3 | 0 | 1110 | — |
| 4543 | `trpg_talk_sai_reroll_trouble` | 3 | 0 | 1110 | — |
| 4544 | `trpg_talk_hiyori_reroll_same` | 4 | 1 | 1111 | 1023 |
| 4545 | `trpg_talk_samechan_reroll_same` | 3 | 1 | 1112 | 1024 |
| 4546 | `trpg_talk_adam_reroll_same` | 3 | 0 | 1112 | — |
| 4547 | `trpg_talk_tsumugi_reroll_same` | 3 | 0 | 1112 | — |
| 4548 | `trpg_talk_kuraudo_reroll_same` | 3 | 0 | 1112 | — |
| 4549 | `trpg_talk_sumi_reroll_same` | 3 | 0 | 1112 | — |
| 4550 | `trpg_talk_sai_reroll_same` | 3 | 0 | 1112 | — |

### `data/dialogue/trpg_thorn_princess.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4551 | `thorn-princess.book` | 3 | 8 | 1120 | 1025、1026、1027、1028、1029、1030、1031、1032 |
| 4552 | `trpg_thorn_princess_session_zero_open` | 3 | 0 | 1120 | — |
| 4553 | `trpg_thorn_princess_session_zero_close` | 3 | 0 | 1120 | — |
| 4554 | `trpg_thorn_princess_make_hiyori_hiyori_mira` | 3 | 0 | 1120 | — |
| 4555 | `trpg_thorn_princess_aside_hiyori_hiyori_mira` | 3 | 0 | 1120 | — |
| 4556 | `trpg_thorn_princess_after_hiyori_hiyori_mira` | 3 | 0 | 1120 | — |
| 4557 | `trpg_thorn_princess_make_hiyori_hiyori_dahlia` | 3 | 0 | 1120 | — |
| 4558 | `trpg_thorn_princess_make_adam_adam_lucien` | 3 | 0 | 1120 | — |
| 4559 | `trpg_thorn_princess_aside_adam_adam_lucien` | 3 | 0 | 1120 | — |
| 4560 | `trpg_thorn_princess_after_adam_adam_lucien` | 3 | 0 | 1120 | — |
| 4561 | `trpg_thorn_princess_make_adam_adam_galahad` | 3 | 0 | 1120 | — |
| 4562 | `trpg_thorn_princess_make_hiyori_hiyori_mira_regulara` | 3 | 0 | 1120 | — |
| 4563 | `trpg_thorn_princess_make_hiyori_hiyori_dahlia_regulara` | 3 | 0 | 1120 | — |
| 4564 | `trpg_thorn_princess_make_adam_adam_lucien_regularb` | 3 | 0 | 1120 | — |
| 4565 | `trpg_thorn_princess_make_adam_adam_galahad_regularb` | 3 | 0 | 1120 | — |
| 4566 | `trpg_thorn_princess_intro` | 3 | 3 | 1123 | 1033、1034、1035 |
| 4567 | `trpg_thorn_princess_listen` | 3 | 0 | 1123 | — |
| 4568 | `trpg_thorn_princess_listen_success` | 3 | 0 | 1123 | — |
| 4569 | `trpg_thorn_princess_listen_mixed` | 3 | 1 | 1124 | 1036 |
| 4570 | `trpg_thorn_princess_listen_trouble` | 3 | 0 | 1124 | — |
| 4571 | `trpg_thorn_princess_declare_listen_talk` | 3 | 0 | 1124 | — |
| 4572 | `trpg_thorn_princess_declare_listen_look` | 3 | 0 | 1124 | — |
| 4573 | `trpg_thorn_princess_declare_listen_greet` | 3 | 0 | 1124 | — |
| 4574 | `trpg_thorn_princess_twist_intro` | 3 | 0 | 1124 | — |
| 4575 | `trpg_thorn_princess_twist_success` | 3 | 0 | 1124 | — |
| 4576 | `trpg_thorn_princess_twist_mixed` | 3 | 0 | 1124 | — |
| 4577 | `trpg_thorn_princess_twist_trouble` | 3 | 0 | 1124 | — |
| 4578 | `trpg_thorn_princess_declare_twist_dash` | 3 | 0 | 1124 | — |
| 4579 | `trpg_thorn_princess_declare_twist_tools` | 3 | 0 | 1124 | — |
| 4580 | `trpg_thorn_princess_declare_twist_speech` | 3 | 0 | 1124 | — |
| 4581 | `trpg_thorn_princess_choice_tactic_smoke` | 3 | 0 | 1124 | — |
| 4582 | `trpg_thorn_princess_choice_tactic_gardener` | 3 | 0 | 1124 | — |
| 4583 | `trpg_thorn_princess_choice_tactic_ask` | 3 | 0 | 1124 | — |
| 4584 | `trpg_thorn_princess_prepare_success` | 3 | 0 | 1124 | — |
| 4585 | `trpg_thorn_princess_prepare_mixed` | 3 | 0 | 1124 | — |
| 4586 | `trpg_thorn_princess_prepare_trouble` | 3 | 0 | 1124 | — |
| 4587 | `trpg_thorn_princess_declare_prepare_self` | 3 | 0 | 1124 | — |
| 4588 | `trpg_thorn_princess_declare_prepare_plan` | 3 | 0 | 1124 | — |
| 4589 | `trpg_thorn_princess_declare_prepare_scout` | 3 | 0 | 1124 | — |
| 4590 | `trpg_thorn_princess_serve_success` | 3 | 0 | 1124 | — |
| 4591 | `trpg_thorn_princess_serve_mixed` | 3 | 0 | 1124 | — |
| 4592 | `trpg_thorn_princess_serve_trouble` | 3 | 0 | 1124 | — |
| 4593 | `trpg_thorn_princess_declare_serve_word` | 3 | 0 | 1124 | — |
| 4594 | `trpg_thorn_princess_declare_serve_wait` | 3 | 0 | 1124 | — |
| 4595 | `trpg_thorn_princess_declare_serve_speech` | 3 | 2 | 1126 | 1037、1038 |
| 4596 | `trpg_thorn_princess_pillow_intro` | 4 | 1 | 1127 | 1039 |
| 4597 | `trpg_thorn_princess_pillow_blanket` | 3 | 0 | 1127 | — |
| 4598 | `trpg_thorn_princess_pillow_yield` | 3 | 0 | 1127 | — |
| 4599 | `trpg_thorn_princess_yawn_intro` | 3 | 0 | 1127 | — |
| 4600 | `trpg_thorn_princess_yawn_hold` | 3 | 0 | 1127 | — |
| 4601 | `trpg_thorn_princess_yawn_answer` | 3 | 0 | 1127 | — |
| 4602 | `trpg_thorn_princess_consult_hiyori` | 3 | 0 | 1127 | — |
| 4603 | `trpg_thorn_princess_consult_hiyori_review` | 3 | 0 | 1127 | — |
| 4604 | `trpg_thorn_princess_consult_adam` | 3 | 0 | 1127 | — |
| 4605 | `trpg_thorn_princess_consult_adam_review` | 3 | 0 | 1127 | — |
| 4606 | `trpg_thorn_princess_discuss_stay` | 3 | 1 | 1128 | 1040 |
| 4607 | `trpg_thorn_princess_discuss_dream` | 3 | 1 | 1129 | 1041 |
| 4608 | `trpg_thorn_princess_discuss_name` | 3 | 0 | 1129 | — |
| 4609 | `trpg_thorn_princess_preparation` | 3 | 0 | 1129 | — |
| 4610 | `trpg_thorn_princess_serving` | 3 | 1 | 1130 | 1042 |
| 4611 | `trpg_thorn_princess_choice_aroma_rose` | 3 | 0 | 1130 | — |
| 4612 | `trpg_thorn_princess_choice_aroma_lavender` | 3 | 0 | 1130 | — |
| 4613 | `trpg_thorn_princess_choice_aroma_honey` | 3 | 0 | 1130 | — |
| 4614 | `trpg_thorn_princess_choice_place_pillow` | 3 | 0 | 1130 | — |
| 4615 | `trpg_thorn_princess_choice_place_window` | 3 | 0 | 1130 | — |
| 4616 | `trpg_thorn_princess_choice_place_hall` | 3 | 0 | 1130 | — |
| 4617 | `trpg_thorn_princess_choice_call_name` | 3 | 0 | 1130 | — |
| 4618 | `trpg_thorn_princess_choice_call_morning` | 3 | 0 | 1130 | — |
| 4619 | `trpg_thorn_princess_choice_call_wait` | 3 | 0 | 1130 | — |
| 4620 | `trpg_thorn_princess_ask_stay_night` | 3 | 0 | 1130 | — |
| 4621 | `trpg_thorn_princess_ask_stay_princess` | 3 | 0 | 1130 | — |
| 4622 | `trpg_thorn_princess_ask_stay_thorns` | 3 | 0 | 1130 | — |
| 4623 | `trpg_thorn_princess_ask_stay_rose` | 3 | 1 | 1131 | 1043 |
| 4624 | `trpg_thorn_princess_ask_dream_night` | 3 | 0 | 1131 | — |
| 4625 | `trpg_thorn_princess_ask_dream_princess` | 3 | 0 | 1131 | — |
| 4626 | `trpg_thorn_princess_ask_dream_thorns` | 3 | 0 | 1131 | — |
| 4627 | `trpg_thorn_princess_ask_dream_rose` | 3 | 0 | 1131 | — |
| 4628 | `trpg_thorn_princess_ask_name_night` | 3 | 2 | 1133 | 1044、1045 |
| 4629 | `trpg_thorn_princess_ask_name_princess` | 3 | 0 | 1133 | — |
| 4630 | `trpg_thorn_princess_ask_name_thorns` | 3 | 0 | 1133 | — |
| 4631 | `trpg_thorn_princess_ask_name_rose` | 3 | 0 | 1133 | — |
| 4632 | `trpg_thorn_princess_stay_gate` | 3 | 0 | 1133 | — |
| 4633 | `trpg_thorn_princess_stay_hall` | 3 | 0 | 1133 | — |
| 4634 | `trpg_thorn_princess_stay_tower` | 3 | 0 | 1133 | — |
| 4635 | `trpg_thorn_princess_stay_garden` | 3 | 0 | 1133 | — |
| 4636 | `trpg_thorn_princess_stay_kitchen` | 3 | 0 | 1133 | — |
| 4637 | `trpg_thorn_princess_stay_bedroom` | 3 | 0 | 1133 | — |
| 4638 | `trpg_thorn_princess_dream_gate` | 3 | 1 | 1134 | 1046 |
| 4639 | `trpg_thorn_princess_dream_hall` | 3 | 1 | 1135 | 1047 |
| 4640 | `trpg_thorn_princess_dream_tower` | 3 | 0 | 1135 | — |
| 4641 | `trpg_thorn_princess_dream_garden` | 3 | 0 | 1135 | — |
| 4642 | `trpg_thorn_princess_dream_kitchen` | 3 | 1 | 1136 | 1048 |
| 4643 | `trpg_thorn_princess_dream_bedroom` | 3 | 0 | 1136 | — |
| 4644 | `trpg_thorn_princess_name_gate` | 3 | 0 | 1136 | — |
| 4645 | `trpg_thorn_princess_name_hall` | 3 | 0 | 1136 | — |
| 4646 | `trpg_thorn_princess_name_tower` | 3 | 0 | 1136 | — |
| 4647 | `trpg_thorn_princess_name_garden` | 3 | 0 | 1136 | — |
| 4648 | `trpg_thorn_princess_name_kitchen` | 3 | 0 | 1136 | — |
| 4649 | `trpg_thorn_princess_name_bedroom` | 3 | 0 | 1136 | — |
| 4650 | `trpg_thorn_princess_ending_morning` | 3 | 0 | 1136 | — |
| 4651 | `trpg_thorn_princess_ending_garden` | 3 | 2 | 1138 | 1049、1050 |
| 4652 | `trpg_thorn_princess_ending_name` | 3 | 1 | 1139 | 1051 |
| 4653 | `trpg_thorn_princess_ending_together` | 3 | 0 | 1139 | — |
| 4654 | `trpg_thorn_princess_debrief_smooth` | 3 | 0 | 1139 | — |
| 4655 | `trpg_thorn_princess_debrief_with_detour` | 3 | 0 | 1139 | — |
| 4656 | `trpg_thorn_princess_epilogue` | 3 | 0 | 1139 | — |

### `data/dialogue/trpg_tutorial.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4657 | `trpg_tutorial_first_table` | 3 | 1 | 1140 | 1052 |

## [LIME・交流記録・人物・所持品など](coverage/05.md)

### `data/characters.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4658 | `hajime` | 4 | 0 | 1140 | — |
| 4659 | `sumi` | 4 | 0 | 1140 | — |
| 4660 | `naru` | 4 | 0 | 1140 | — |
| 4661 | `adam` | 4 | 0 | 1140 | — |
| 4662 | `minto` | 4 | 0 | 1140 | — |
| 4663 | `shisha_9000` | 4 | 0 | 1140 | — |
| 4664 | `ayatori` | 4 | 0 | 1140 | — |
| 4665 | `steve` | 4 | 0 | 1140 | — |
| 4666 | `volk` | 4 | 0 | 1140 | — |
| 4667 | `kuraudo` | 4 | 0 | 1140 | — |
| 4668 | `master_hookah` | 4 | 0 | 1140 | — |
| 4669 | `tsumugi` | 4 | 0 | 1140 | — |
| 4670 | `rio` | 4 | 0 | 1140 | — |
| 4671 | `ageha` | 4 | 0 | 1140 | — |
| 4672 | `salaryman` | 4 | 0 | 1140 | — |
| 4673 | `kumicho` | 4 | 0 | 1140 | — |
| 4674 | `dr_charcoal` | 4 | 0 | 1140 | — |
| 4675 | `pakki` | 4 | 0 | 1140 | — |
| 4676 | `sensu` | 4 | 0 | 1140 | — |
| 4677 | `emil` | 4 | 0 | 1140 | — |
| 4678 | `sheikh` | 4 | 0 | 1140 | — |
| 4679 | `da_silva` | 4 | 0 | 1140 | — |
| 4680 | `mashiro` | 4 | 0 | 1140 | — |
| 4681 | `tetsuko` | 4 | 0 | 1140 | — |
| 4682 | `mukai_master` | 4 | 0 | 1140 | — |
| 4683 | `uezono` | 4 | 0 | 1140 | — |
| 4684 | `oneesan` | 4 | 0 | 1140 | — |
| 4685 | `customer` | 4 | 0 | 1140 | — |
| 4686 | `old_man` | 4 | 0 | 1140 | — |
| 4687 | `traveler` | 4 | 0 | 1140 | — |
| 4688 | `shop_clerk` | 4 | 0 | 1140 | — |
| 4689 | `master_cafe` | 4 | 0 | 1140 | — |
| 4690 | `spice_merchant` | 4 | 0 | 1140 | — |
| 4691 | `cafe_staff` | 4 | 0 | 1140 | — |
| 4692 | `everyone` | 4 | 0 | 1140 | — |
| 4693 | `staff_choizap` | 4 | 0 | 1140 | — |
| 4694 | `hiyori` | 4 | 0 | 1140 | — |
| 4695 | `maki` | 4 | 0 | 1140 | — |
| 4696 | `sai` | 4 | 0 | 1140 | — |
| 4697 | `yoru` | 4 | 0 | 1140 | — |
| 4698 | `meguru` | 4 | 0 | 1140 | — |
| 4699 | `faris` | 4 | 0 | 1140 | — |
| 4700 | `khalil` | 4 | 0 | 1140 | — |
| 4701 | `noor` | 4 | 1 | 1141 | 1135 |
| 4702 | `samechan` | 4 | 0 | 1141 | — |
| 4703 | `regulara` | 4 | 0 | 1141 | — |
| 4704 | `regularb` | 4 | 0 | 1141 | — |

### `data/equipment.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4705 | `equipment` | 4 | 6 | 1147 | 1136、1137、1138、1139、1140、1141 |

### `data/flavors.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4706 | `flavors` | 4 | 1 | 1148 | 1142 |

### `data/kuji.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4707 | `grades` | 4 | 1 | 1149 | 1143 |
| 4708 | `legacyGrades` | 4 | 0 | 1149 | — |

### `data/lime_messages.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4709 | `templates.temporary_closure_preface` | 4 | 0 | 1149 | — |
| 4710 | `templates.sumi_baito` | 4 | 0 | 1149 | — |
| 4711 | `templates.mukai_baito` | 4 | 1 | 1150 | 1144 |
| 4712 | `templates.hiyori_shop` | 4 | 0 | 1150 | — |
| 4713 | `lime_naru_day3` | 4 | 0 | 1150 | — |
| 4714 | `lime_minto_day4` | 4 | 0 | 1150 | — |
| 4715 | `lime_outing_naru_1` | 4 | 0 | 1150 | — |
| 4716 | `lime_adam_arcade_after_close` | 4 | 0 | 1150 | — |
| 4717 | `lime_outing_adam_1` | 4 | 0 | 1150 | — |
| 4718 | `lime_outing_minto_1` | 4 | 0 | 1150 | — |
| 4719 | `lime_minto_first_holiday` | 4 | 0 | 1150 | — |
| 4720 | `lime_outing_minto_2` | 4 | 0 | 1150 | — |
| 4721 | `lime_minto_bond_finale` | 4 | 0 | 1150 | — |
| 4722 | `lime_naru_day5` | 4 | 0 | 1150 | — |
| 4723 | `lime_naru_day6` | 4 | 0 | 1150 | — |
| 4724 | `lime_minto_day5` | 4 | 0 | 1150 | — |
| 4725 | `encourage_minto` | 4 | 0 | 1150 | — |
| 4726 | `encourage_ch2_minto` | 4 | 0 | 1150 | — |
| 4727 | `encourage_tsumugi` | 4 | 0 | 1150 | — |
| 4728 | `encourage_ch2_tsumugi_alone` | 4 | 0 | 1150 | — |
| 4729 | `encourage_ch2_tsumugi_welcome` | 4 | 0 | 1150 | — |
| 4730 | `ch2_congrats_tsumugi_alone` | 4 | 0 | 1150 | — |
| 4731 | `ch2_congrats_tsumugi_welcome` | 4 | 0 | 1150 | — |
| 4732 | `ch2_congrats_minto` | 4 | 0 | 1150 | — |
| 4733 | `ch2_congrats_adam` | 4 | 0 | 1150 | — |
| 4734 | `encourage_rio` | 4 | 0 | 1150 | — |
| 4735 | `encourage_hiyori` | 4 | 0 | 1150 | — |
| 4736 | `encourage_ch2_samechan` | 4 | 0 | 1150 | — |
| 4737 | `encourage_ch3_samechan_stream` | 4 | 0 | 1150 | — |
| 4738 | `ch3_congrats_samechan_stream` | 4 | 0 | 1150 | — |
| 4739 | `lime_ageha_day3` | 4 | 0 | 1150 | — |
| 4740 | `lime_ageha_model_reveal` | 4 | 0 | 1150 | — |
| 4741 | `lime_outing_ageha_1` | 4 | 0 | 1150 | — |
| 4742 | `lime_ageha_day5` | 4 | 0 | 1150 | — |
| 4743 | `encourage_ageha` | 4 | 0 | 1150 | — |
| 4744 | `lime_adam_day5` | 4 | 0 | 1150 | — |
| 4745 | `rumor_kumicho_cigarman` | 4 | 0 | 1150 | — |
| 4746 | `lime_kumicho_first` | 4 | 0 | 1150 | — |
| 4747 | `lime_kumicho_tools` | 4 | 0 | 1150 | — |
| 4748 | `lime_kumicho_holiday` | 4 | 0 | 1150 | — |
| 4749 | `lime_kumicho_day9` | 4 | 0 | 1150 | — |
| 4750 | `lime_kumicho_young` | 4 | 0 | 1150 | — |
| 4751 | `lime_kumicho_cup` | 4 | 1 | 1151 | 1145 |
| 4752 | `lime_kumicho_day12` | 4 | 1 | 1152 | 1146 |
| 4753 | `lime_outing_kumicho_1` | 4 | 0 | 1152 | — |
| 4754 | `lime_after_outing_kumicho` | 4 | 0 | 1152 | — |
| 4755 | `lime_kuraudo_first` | 4 | 0 | 1152 | — |
| 4756 | `lime_kuraudo_day5` | 4 | 0 | 1152 | — |
| 4757 | `lime_kuraudo_smile` | 4 | 0 | 1152 | — |
| 4758 | `lime_kuraudo_holiday` | 4 | 0 | 1152 | — |
| 4759 | `lime_kuraudo_mix` | 4 | 0 | 1152 | — |
| 4760 | `lime_kuraudo_lie` | 4 | 0 | 1152 | — |
| 4761 | `lime_kuraudo_day11` | 4 | 0 | 1152 | — |
| 4762 | `lime_kuraudo_bond_a` | 4 | 0 | 1152 | — |
| 4763 | `lime_kuraudo_bond_b` | 4 | 0 | 1152 | — |
| 4764 | `lime_outing_kuraudo_1` | 4 | 0 | 1152 | — |
| 4765 | `lime_after_outing_kuraudo` | 4 | 0 | 1152 | — |
| 4766 | `lime_outing_ayatori_1` | 4 | 0 | 1152 | — |
| 4767 | `lime_after_outing_ayatori` | 4 | 0 | 1152 | — |
| 4768 | `lime_outing_steve_1` | 4 | 0 | 1152 | — |
| 4769 | `lime_after_outing_steve` | 4 | 0 | 1152 | — |
| 4770 | `lime_outing_volk_1` | 4 | 0 | 1152 | — |
| 4771 | `lime_after_outing_volk` | 4 | 1 | 1153 | 1147 |
| 4772 | `rumor_kemuri_experiments` | 4 | 0 | 1153 | — |
| 4773 | `rumor_minto_late_night` | 4 | 0 | 1153 | — |
| 4774 | `rumor_ageha_mashiro` | 4 | 0 | 1153 | — |
| 4775 | `lime_after_outing_minto` | 4 | 0 | 1153 | — |
| 4776 | `lime_after_outing_naru` | 4 | 0 | 1153 | — |
| 4777 | `lime_after_outing_adam` | 4 | 0 | 1153 | — |
| 4778 | `lime_adam_bond_a` | 4 | 0 | 1153 | — |
| 4779 | `lime_adam_bond_b` | 4 | 0 | 1153 | — |
| 4780 | `lime_after_outing_ageha` | 4 | 0 | 1153 | — |
| 4781 | `lime_outing_tsumugi_1` | 4 | 0 | 1153 | — |
| 4782 | `lime_after_outing_tsumugi` | 4 | 0 | 1153 | — |
| 4783 | `lime_rio_report` | 4 | 0 | 1153 | — |
| 4784 | `lime_tsumugi_day8` | 4 | 0 | 1153 | — |
| 4785 | `lime_tsumugi_low_water` | 4 | 0 | 1153 | — |
| 4786 | `lime_naru_day10` | 4 | 0 | 1153 | — |
| 4787 | `lime_minto_day12` | 4 | 0 | 1153 | — |
| 4788 | `rumor_cigarman_urban_legend` | 4 | 0 | 1153 | — |
| 4789 | `lime_fookah_promo_1` | 4 | 0 | 1153 | — |
| 4790 | `lime_fookah_promo_2` | 4 | 0 | 1153 | — |
| 4791 | `hiyori_sumi_tonari_report` | 4 | 0 | 1153 | — |
| 4792 | `lime_ch2_ageha_after_visit` | 4 | 1 | 1154 | 1148 |
| 4793 | `lime_ageha_bear_seat` | 4 | 0 | 1154 | — |
| 4794 | `lime_ch2_sumi_commute_tonari` | 4 | 0 | 1154 | — |
| 4795 | `lime_ch2_tsumugi_train_window` | 4 | 0 | 1154 | — |
| 4796 | `lime_ageha_ch2_goodday` | 4 | 0 | 1154 | — |
| 4797 | `lime_ageha_ch2_badday` | 4 | 0 | 1154 | — |
| 4798 | `lime_ch5_prep_mashiro` | 4 | 0 | 1154 | — |
| 4799 | `lime_ch5_prep_adam` | 4 | 0 | 1154 | — |
| 4800 | `lime_ch5_after_mashiro` | 4 | 0 | 1154 | — |
| 4801 | `lime_ch5_after_adam` | 4 | 0 | 1154 | — |
| 4802 | `lime_samechan_after_seat` | 4 | 2 | 1156 | 1149、1150 |
| 4803 | `lime_naru_samechan_nickname` | 4 | 0 | 1156 | — |
| 4804 | `lime_samechan_preparing_thanks` | 4 | 0 | 1156 | — |
| 4805 | `lime_ch2_samechan_resting_shark` | 4 | 0 | 1156 | — |
| 4806 | `lime_ch2_sumi_salaryman` | 4 | 0 | 1156 | — |
| 4807 | `lime_samechan_opening` | 4 | 1 | 1157 | 1151 |
| 4808 | `lime_outing_samechan_1` | 4 | 1 | 1158 | 1152 |
| 4809 | `lime_after_outing_samechan` | 4 | 0 | 1158 | — |
| 4810 | `lime_outing_rio_1` | 4 | 0 | 1158 | — |
| 4811 | `lime_after_outing_rio` | 4 | 0 | 1158 | — |
| 4812 | `lime_outing_hiyori_1` | 4 | 0 | 1158 | — |
| 4813 | `lime_after_outing_hiyori` | 4 | 0 | 1158 | — |
| 4814 | `lime_hiyori_charm` | 4 | 0 | 1158 | — |
| 4815 | `lime_hiyori_peach` | 4 | 0 | 1158 | — |
| 4816 | `lime_hiyori_dream` | 4 | 0 | 1158 | — |
| 4817 | `lime_ch3_sumi_tokyo_settle` | 4 | 0 | 1158 | — |
| 4818 | `lime_ch4_sumi_settle` | 4 | 0 | 1158 | — |
| 4819 | `lime_ch4_tsumugi_counter` | 4 | 0 | 1158 | — |
| 4820 | `lime_ch4_mashiro_mukai` | 4 | 0 | 1158 | — |
| 4821 | `lime_ch4_ageha_melty` | 4 | 2 | 1160 | 1153、1154 |
| 4822 | `lime_ch4_ayatori_stream` | 4 | 0 | 1160 | — |
| 4823 | `lime_ch4_ayatori_steve_note` | 4 | 0 | 1160 | — |
| 4824 | `lime_ch4_sumi_eve` | 4 | 0 | 1160 | — |
| 4825 | `lime_ch5_ayatori_title` | 4 | 0 | 1160 | — |
| 4826 | `lime_ch5_ayatori_title_guest` | 4 | 0 | 1160 | — |
| 4827 | `lime_ch5_kumicho_title` | 4 | 0 | 1160 | — |
| 4828 | `lime_ch5_kumicho_title_guest` | 4 | 0 | 1160 | — |
| 4829 | `lime_ch5_kuraudo_title` | 4 | 0 | 1160 | — |
| 4830 | `lime_ch5_kuraudo_title_guest` | 4 | 0 | 1160 | — |
| 4831 | `lime_wang_01` | 4 | 0 | 1160 | — |
| 4832 | `lime_wang_02` | 4 | 0 | 1160 | — |
| 4833 | `lime_wang_03` | 4 | 0 | 1160 | — |
| 4834 | `lime_wang_04` | 4 | 0 | 1160 | — |
| 4835 | `lime_wang_05` | 4 | 1 | 1161 | 1155 |
| 4836 | `lime_wang_06` | 4 | 0 | 1161 | — |
| 4837 | `lime_wang_07` | 4 | 2 | 1163 | 1156、1157 |
| 4838 | `lime_wang_08` | 4 | 0 | 1163 | — |
| 4839 | `lime_wang_09` | 4 | 0 | 1163 | — |
| 4840 | `lime_wang_tonari_visit` | 4 | 0 | 1163 | — |
| 4841 | `lime_taiyo_01` | 4 | 0 | 1163 | — |
| 4842 | `lime_taiyo_02` | 4 | 0 | 1163 | — |
| 4843 | `lime_taiyo_03` | 4 | 0 | 1163 | — |
| 4844 | `lime_taiyo_04` | 4 | 0 | 1163 | — |
| 4845 | `lime_taiyo_05` | 4 | 0 | 1163 | — |
| 4846 | `lime_taiyo_06` | 4 | 0 | 1163 | — |
| 4847 | `lime_noor_after_sunset` | 4 | 0 | 1163 | — |
| 4848 | `lime_noor_missed_call` | 4 | 0 | 1163 | — |
| 4849 | `lime_noor_noon_call` | 4 | 0 | 1163 | — |
| 4850 | `lime_mashiro_glass_cloth` | 4 | 0 | 1163 | — |
| 4851 | `L01` | 4 | 0 | 1163 | — |
| 4852 | `L02` | 4 | 0 | 1163 | — |
| 4853 | `L03` | 4 | 1 | 1164 | 1158 |
| 4854 | `L04` | 4 | 0 | 1164 | — |
| 4855 | `L05` | 6 | 2 | 1166 | 1159、1160 |
| 4856 | `L06` | 4 | 0 | 1166 | — |
| 4857 | `L07` | 4 | 0 | 1166 | — |
| 4858 | `L08` | 4 | 0 | 1166 | — |
| 4859 | `L09` | 4 | 0 | 1166 | — |
| 4860 | `L10` | 4 | 3 | 1169 | 1161、1162、1163 |
| 4861 | `L11` | 4 | 1 | 1170 | 1164 |
| 4862 | `L12` | 4 | 0 | 1170 | — |
| 4863 | `L13` | 4 | 0 | 1170 | — |
| 4864 | `L14` | 4 | 0 | 1170 | — |
| 4865 | `L15` | 4 | 0 | 1170 | — |
| 4866 | `L16` | 4 | 1 | 1171 | 1165 |
| 4867 | `L17` | 4 | 0 | 1171 | — |
| 4868 | `L18` | 4 | 0 | 1171 | — |
| 4869 | `L19` | 4 | 0 | 1171 | — |
| 4870 | `L20` | 4 | 0 | 1171 | — |
| 4871 | `L22` | 4 | 0 | 1171 | — |
| 4872 | `L23` | 4 | 0 | 1171 | — |
| 4873 | `L24` | 4 | 0 | 1171 | — |
| 4874 | `L25` | 4 | 0 | 1171 | — |
| 4875 | `L26` | 4 | 1 | 1172 | 1166 |
| 4876 | `L27` | 4 | 0 | 1172 | — |
| 4877 | `L28` | 4 | 0 | 1172 | — |
| 4878 | `L29` | 4 | 0 | 1172 | — |
| 4879 | `L30` | 4 | 1 | 1173 | 1167 |
| 4880 | `L31` | 4 | 0 | 1173 | — |
| 4881 | `L32` | 4 | 1 | 1174 | 1168 |
| 4882 | `L33` | 4 | 3 | 1177 | 1169、1170、1171 |
| 4883 | `L34` | 4 | 0 | 1177 | — |
| 4884 | `L35` | 4 | 1 | 1178 | 1172 |
| 4885 | `L36` | 4 | 0 | 1178 | — |
| 4886 | `L37` | 4 | 0 | 1178 | — |
| 4887 | `L38` | 4 | 0 | 1178 | — |
| 4888 | `L39` | 4 | 0 | 1178 | — |
| 4889 | `L40` | 4 | 0 | 1178 | — |
| 4890 | `L41` | 4 | 0 | 1178 | — |
| 4891 | `L42` | 4 | 0 | 1178 | — |
| 4892 | `L43` | 6 | 0 | 1178 | — |
| 4893 | `lime_ch2_sumi_cup_cloth` | 4 | 0 | 1178 | — |
| 4894 | `lime_ch2_rio_packing_tape` | 4 | 0 | 1178 | — |
| 4895 | `lime_ch2_hiyori_blank_badge` | 4 | 0 | 1178 | — |
| 4896 | `lime_ch2_adam_apple_label` | 4 | 0 | 1178 | — |
| 4897 | `lime_ch2_minto_empty_tray` | 4 | 0 | 1178 | — |
| 4898 | `lime_ch2_tsumugi_eraser_dust` | 4 | 0 | 1178 | — |
| 4899 | `lime_ch3_mukai_drawer` | 4 | 0 | 1178 | — |
| 4900 | `lime_ch3_mukai_tray` | 4 | 0 | 1178 | — |
| 4901 | `lime_ch3_mukai_foam_tail` | 4 | 0 | 1178 | — |
| 4902 | `lime_ch3_mukai_hat_hook` | 4 | 0 | 1178 | — |
| 4903 | `lime_ch3_mashiro_water_pitcher` | 4 | 0 | 1178 | — |
| 4904 | `lime_ch3_mashiro_timer_cloth` | 4 | 0 | 1178 | — |
| 4905 | `lime_ch3_mashiro_cup_handles` | 4 | 0 | 1178 | — |
| 4906 | `lime_ch3_mashiro_bookmark` | 4 | 0 | 1178 | — |
| 4907 | `lime_ch3_ayatori_yellow_sign` | 4 | 1 | 1179 | 1173 |
| 4908 | `lime_ch3_ayatori_blank_card` | 4 | 0 | 1179 | — |
| 4909 | `lime_ch3_steve_corner_mark` | 4 | 0 | 1179 | — |
| 4910 | `lime_ch3_steve_pizza_crust` | 4 | 0 | 1179 | — |
| 4911 | `lime_ch3_sumi_delivery_stamp` | 4 | 0 | 1179 | — |
| 4912 | `lime_ch3_tsumugi_pencil_stub` | 4 | 0 | 1179 | — |
| 4913 | `lime_ch3_ageha_pouch_pin` | 4 | 0 | 1179 | — |
| 4914 | `lime_ch3_minto_door_closes` | 4 | 0 | 1179 | — |
| 4915 | `lime_ch3_rio_sample_date` | 4 | 0 | 1179 | — |
| 4916 | `lime_ch3_hiyori_person_at_window` | 4 | 1 | 1180 | 1174 |
| 4917 | `lime_ch3_samechan_counter_wave` | 4 | 0 | 1180 | — |
| 4918 | `lime_ch4_home_sumi_door_bell` | 4 | 0 | 1180 | — |
| 4919 | `lime_ch4_home_mukai_corner` | 4 | 0 | 1180 | — |
| 4920 | `lime_ch4_home_adam_candle` | 4 | 0 | 1180 | — |
| 4921 | `lime_ch4_home_kumicho_new_hello` | 4 | 0 | 1180 | — |
| 4922 | `lime_ch4_home_kuraudo_dice_pouch` | 4 | 0 | 1180 | — |
| 4923 | `lime_ch4_home_minto_window_star` | 4 | 0 | 1180 | — |
| 4924 | `lime_ch4_home_rio_cup_position` | 4 | 0 | 1180 | — |
| 4925 | `lime_ch4_home_hiyori_meeting` | 4 | 0 | 1180 | — |
| 4926 | `lime_ch4_home_samechan_mug` | 4 | 0 | 1180 | — |
| 4927 | `lime_ch4_home_ageha_laces` | 4 | 0 | 1180 | — |
| 4928 | `lime_ch4_home_tsumugi_floor_light` | 4 | 0 | 1180 | — |
| 4929 | `lime_ch4_home_volk_jam_lid` | 4 | 0 | 1180 | — |
| 4930 | `lime_ch4_noor_map_rest_mark` | 4 | 0 | 1180 | — |
| 4931 | `lime_ch5_sumi_reservation_card` | 4 | 0 | 1180 | — |
| 4932 | `lime_ch5_adam_sign_arrow` | 4 | 0 | 1180 | — |
| 4933 | `lime_ch5_kuraudo_quiet_chorus` | 4 | 0 | 1180 | — |
| 4934 | `lime_ch5_kumicho_low_seat` | 4 | 1 | 1181 | 1175 |
| 4935 | `lime_ch5_rio_order_copy` | 4 | 0 | 1181 | — |
| 4936 | `lime_ch5_hiyori_clock_out` | 4 | 0 | 1181 | — |
| 4937 | `lime_ch5_samechan_water_jug` | 4 | 0 | 1181 | — |
| 4938 | `lime_ch5_minto_menu_hearts` | 4 | 0 | 1181 | — |
| 4939 | `lime_ch5_ageha_new_shoes` | 4 | 0 | 1181 | — |
| 4940 | `lime_ch5_mukai_master_stairs_lamp` | 4 | 0 | 1181 | — |
| 4941 | `lime_ch5_mashiro_tetsuko_sleep_talk` | 4 | 0 | 1181 | — |
| 4942 | `lime_ch5_ayatori_borrowed_pencil` | 4 | 0 | 1181 | — |
| 4943 | `lime_ch5_steve_chair_felt` | 4 | 0 | 1181 | — |
| 4944 | `lime_ch5_volk_gauge_fingerprint` | 4 | 0 | 1181 | — |
| 4945 | `lime_ch5_noor_map_weight` | 4 | 0 | 1181 | — |
| 4946 | `lime_ch5_da_silva_garden_rainbow` | 4 | 0 | 1181 | — |
| 4947 | `lime_ch5_tsumugi_door_paper` | 4 | 0 | 1181 | — |
| 4948 | `lime_ch5_minto_street_menu` | 4 | 0 | 1181 | — |
| 4949 | `lime_ch5_rio_bare_shelf` | 4 | 0 | 1181 | — |
| 4950 | `lime_ch5_sumi_bent_key` | 4 | 0 | 1181 | — |
| 4951 | `lime_ch5_hiyori_reception_pen` | 4 | 0 | 1181 | — |
| 4952 | `lime_ch5_ageha_small_plate` | 4 | 0 | 1181 | — |
| 4953 | `lime_tsumugi_first` | 4 | 0 | 1181 | — |
| 4954 | `lime_tsumugi_note_day5` | 4 | 0 | 1181 | — |
| 4955 | `lime_tsumugi_note_day10` | 4 | 0 | 1181 | — |

### `data/recipes.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4956 | `recipes` | 4 | 2 | 1183 | 1176、1177 |

### `data/relationship_digests.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 4957 | `ch1_sumi_tutorial` | 4 | 0 | 1183 | — |
| 4958 | `ch1_sumi_basics` | 4 | 0 | 1183 | — |
| 4959 | `ch1_sumi_training` | 4 | 1 | 1184 | 1178 |
| 4960 | `ch1_sumi_secret_before` | 4 | 0 | 1184 | — |
| 4961 | `ch1_sumi_secret_after` | 4 | 0 | 1184 | — |
| 4962 | `ch1_sumi_closing` | 4 | 0 | 1184 | — |
| 4963 | `ch1_sumi_final` | 4 | 0 | 1184 | — |
| 4964 | `ch1_sumi_basics_followup` | 4 | 0 | 1184 | — |
| 4965 | `ch1_sumi_bond_finale` | 4 | 0 | 1184 | — |
| 4966 | `ch1_tsumugi_first_before` | 4 | 0 | 1184 | — |
| 4967 | `ch1_tsumugi_first_after` | 4 | 0 | 1184 | — |
| 4968 | `ch1_tsumugi_second_cat` | 4 | 0 | 1184 | — |
| 4969 | `ch1_tsumugi_second_lime` | 4 | 0 | 1184 | — |
| 4970 | `ch1_tsumugi_second_sketch` | 4 | 0 | 1184 | — |
| 4971 | `ch1_tsumugi_third` | 4 | 0 | 1184 | — |
| 4972 | `ch1_tsumugi_fourth` | 4 | 0 | 1184 | — |
| 4973 | `ch1_tsumugi_fifth_before` | 4 | 0 | 1184 | — |
| 4974 | `ch1_tsumugi_fifth_after` | 4 | 0 | 1184 | — |
| 4975 | `ch1_tsumugi_smoke_color_before` | 4 | 0 | 1184 | — |
| 4976 | `ch1_tsumugi_smoke_color_after` | 4 | 0 | 1184 | — |
| 4977 | `ch1_tsumugi_bond_question_meet` | 4 | 0 | 1184 | — |
| 4978 | `ch1_tsumugi_bond_question_seat` | 4 | 0 | 1184 | — |
| 4979 | `ch1_tsumugi_bond_finale_lover` | 4 | 0 | 1184 | — |
| 4980 | `ch1_tsumugi_bond_finale_close` | 4 | 0 | 1184 | — |
| 4981 | `ch1_tsumugi_bond_finale_ask_friend` | 4 | 0 | 1184 | — |
| 4982 | `ch1_tsumugi_bond_finale_friend` | 4 | 0 | 1184 | — |
| 4983 | `ch1_naru_first_before` | 4 | 0 | 1184 | — |
| 4984 | `ch1_naru_first_after` | 4 | 0 | 1184 | — |
| 4985 | `ch1_naru_second` | 4 | 0 | 1184 | — |
| 4986 | `ch1_naru_second_lime` | 4 | 0 | 1184 | — |
| 4987 | `ch1_naru_third` | 4 | 0 | 1184 | — |
| 4988 | `ch1_naru_group_regulars` | 4 | 0 | 1184 | — |
| 4989 | `ch1_naru_fourth` | 4 | 0 | 1184 | — |
| 4990 | `ch1_naru_fifth_before` | 4 | 0 | 1184 | — |
| 4991 | `ch1_naru_fifth_after` | 4 | 0 | 1184 | — |
| 4992 | `ch1_naru_bond_finale` | 4 | 0 | 1184 | — |
| 4993 | `ch5_naru_bond_finale` | 4 | 0 | 1184 | — |
| 4994 | `ch1_adam_first` | 4 | 0 | 1184 | — |
| 4995 | `ch1_adam_second` | 4 | 0 | 1184 | — |
| 4996 | `ch1_adam_group_soutoku` | 4 | 0 | 1184 | — |
| 4997 | `ch1_adam_third` | 4 | 0 | 1184 | — |
| 4998 | `ch1_adam_fourth` | 4 | 0 | 1184 | — |
| 4999 | `ch1_adam_fifth_before` | 4 | 0 | 1184 | — |
| 5000 | `ch1_adam_fifth_after` | 4 | 0 | 1184 | — |
| 5001 | `ch1_adam_bond_finale` | 4 | 0 | 1184 | — |
| 5002 | `ch1_minto_first` | 4 | 0 | 1184 | — |
| 5003 | `ch1_minto_second` | 4 | 1 | 1185 | 1179 |
| 5004 | `ch1_minto_third` | 4 | 0 | 1185 | — |
| 5005 | `ch1_minto_group_regulars` | 4 | 0 | 1185 | — |
| 5006 | `ch1_minto_fourth` | 4 | 1 | 1186 | 1180 |
| 5007 | `ch1_minto_phantom_smell` | 4 | 0 | 1186 | — |
| 5008 | `ch1_minto_bond_question_close` | 4 | 0 | 1186 | — |
| 5009 | `ch1_minto_bond_question_friend` | 4 | 0 | 1186 | — |
| 5010 | `ch1_minto_bond_finale_lover` | 4 | 0 | 1186 | — |
| 5011 | `ch1_minto_bond_finale_close` | 4 | 0 | 1186 | — |
| 5012 | `ch1_minto_bond_finale_ask_friend` | 4 | 0 | 1186 | — |
| 5013 | `ch1_minto_bond_finale_friend` | 4 | 0 | 1186 | — |
| 5014 | `ch1_rio_first` | 4 | 0 | 1186 | — |
| 5015 | `ch1_rio_second` | 4 | 0 | 1186 | — |
| 5016 | `ch1_rio_third_before` | 4 | 0 | 1186 | — |
| 5017 | `ch1_rio_third_after` | 4 | 0 | 1186 | — |
| 5018 | `ch1_rio_fourth` | 4 | 1 | 1187 | 1181 |
| 5019 | `ch1_rio_fifth` | 4 | 0 | 1187 | — |
| 5020 | `ch1_rio_sixth` | 4 | 0 | 1187 | — |
| 5021 | `ch1_rio_bond_question_personal` | 4 | 0 | 1187 | — |
| 5022 | `ch1_rio_bond_question_work` | 4 | 0 | 1187 | — |
| 5023 | `ch1_rio_bond_finale_lover` | 4 | 0 | 1187 | — |
| 5024 | `ch1_rio_bond_finale_close` | 4 | 0 | 1187 | — |
| 5025 | `ch1_rio_bond_finale_ask_friend` | 4 | 0 | 1187 | — |
| 5026 | `ch1_rio_bond_finale_friend` | 4 | 0 | 1187 | — |
| 5027 | `hiyori_meeting` | 4 | 0 | 1187 | — |
| 5028 | `hiyori_cracks` | 4 | 1 | 1188 | 1182 |
| 5029 | `hiyori_shop_message` | 4 | 0 | 1188 | — |
| 5030 | `hiyori_sumi_message` | 4 | 0 | 1188 | — |
| 5031 | `hiyori_clockout` | 4 | 0 | 1188 | — |
| 5032 | `hiyori_axe_reveal` | 4 | 0 | 1188 | — |
| 5033 | `hiyori_tonari_return` | 4 | 0 | 1188 | — |
| 5034 | `hiyori_tonari_followup` | 4 | 0 | 1188 | — |
| 5035 | `hiyori_tonari_afterwork` | 4 | 0 | 1188 | — |
| 5036 | `hiyori_work_talk` | 4 | 0 | 1188 | — |
| 5037 | `hiyori_peach_talk` | 4 | 0 | 1188 | — |
| 5038 | `hiyori_promise` | 4 | 0 | 1188 | — |
| 5039 | `hiyori_bond_question_romance` | 4 | 0 | 1188 | — |
| 5040 | `hiyori_bond_question_friend` | 4 | 0 | 1188 | — |
| 5041 | `hiyori_bond_finale_lover` | 4 | 0 | 1188 | — |
| 5042 | `hiyori_bond_finale_romance` | 4 | 0 | 1188 | — |
| 5043 | `hiyori_bond_finale_friend` | 4 | 0 | 1188 | — |
| 5044 | `samechan_shop_heart4_romance` | 4 | 0 | 1188 | — |
| 5045 | `samechan_shop_heart4_friend` | 4 | 0 | 1188 | — |
| 5046 | `samechan_shop_heart5_romance` | 4 | 0 | 1188 | — |
| 5047 | `samechan_shop_heart5_friend` | 4 | 0 | 1188 | — |
| 5048 | `samechan_first_encounter` | 4 | 0 | 1188 | — |
| 5049 | `samechan_shop_first_return` | 4 | 0 | 1188 | — |
| 5050 | `samechan_shop_first` | 4 | 0 | 1188 | — |
| 5051 | `samechan_shop_quiet_seat` | 4 | 0 | 1188 | — |
| 5052 | `samechan_shop_closing_check` | 4 | 1 | 1189 | 1183 |
| 5053 | `samechan_shop_bond_question_romance` | 4 | 0 | 1189 | — |
| 5054 | `samechan_shop_bond_question_friend` | 4 | 0 | 1189 | — |
| 5055 | `samechan_bond_finale_lover` | 4 | 0 | 1189 | — |
| 5056 | `samechan_bond_finale_romance` | 4 | 0 | 1189 | — |
| 5057 | `samechan_bond_finale_friend` | 4 | 0 | 1189 | — |
| 5058 | `remake_ch2_ageha_gyaru` | 4 | 0 | 1189 | — |
| 5059 | `remake_ch2_ageha_newcomer` | 4 | 0 | 1189 | — |
| 5060 | `remake_ch2_ageha_magazine` | 4 | 0 | 1189 | — |
| 5061 | `remake_ch2_ageha_gummy` | 4 | 0 | 1189 | — |
| 5062 | `remake_ch2_ageha_chat` | 4 | 0 | 1189 | — |
| 5063 | `remake_ch2_ageha_followup` | 4 | 0 | 1189 | — |
| 5064 | `ch2_ageha_bond_question_romance` | 4 | 0 | 1189 | — |
| 5065 | `ch2_ageha_bond_question_friend` | 4 | 0 | 1189 | — |
| 5066 | `ch5_ageha_bond_question_romance` | 4 | 0 | 1189 | — |
| 5067 | `ch5_ageha_bond_question_friend` | 4 | 0 | 1189 | — |
| 5068 | `ch2_ageha_bond_finale_lover` | 4 | 0 | 1189 | — |
| 5069 | `ch2_ageha_bond_finale_romance` | 4 | 0 | 1189 | — |
| 5070 | `ch2_ageha_bond_finale_friend` | 4 | 0 | 1189 | — |
| 5071 | `remake_ch2_kumicho_followup` | 4 | 0 | 1189 | — |
| 5072 | `ch2_kumicho_first` | 4 | 0 | 1189 | — |
| 5073 | `ch2_kumicho_second` | 4 | 0 | 1189 | — |
| 5074 | `remake_ch2_kumicho_revisit` | 4 | 0 | 1189 | — |
| 5075 | `ch2_kumicho_third` | 4 | 0 | 1189 | — |
| 5076 | `ch2_kumicho_fourth` | 4 | 0 | 1189 | — |
| 5077 | `ch2_kumicho_fifth` | 4 | 0 | 1189 | — |
| 5078 | `ch2_kumicho_sixth` | 4 | 0 | 1189 | — |
| 5079 | `remake_ch2_kumicho_chat` | 4 | 0 | 1189 | — |
| 5080 | `ch2_kumicho_bond_finale` | 4 | 0 | 1189 | — |
| 5081 | `ch5_kumicho_bond_finale` | 4 | 0 | 1189 | — |
| 5082 | `remake_ch2_kuraudo_followup` | 4 | 0 | 1189 | — |
| 5083 | `ch2_kuraudo_first` | 4 | 0 | 1189 | — |
| 5084 | `ch2_kuraudo_second` | 4 | 0 | 1189 | — |
| 5085 | `remake_ch2_kuraudo_revisit` | 4 | 0 | 1189 | — |
| 5086 | `ch2_kuraudo_third` | 4 | 0 | 1189 | — |
| 5087 | `ch2_kuraudo_group_concert_prep` | 4 | 0 | 1189 | — |
| 5088 | `ch2_kuraudo_fourth` | 4 | 0 | 1189 | — |
| 5089 | `ch2_kuraudo_fifth` | 4 | 0 | 1189 | — |
| 5090 | `ch2_kuraudo_sixth` | 4 | 0 | 1189 | — |
| 5091 | `remake_ch2_kuraudo_chat` | 4 | 0 | 1189 | — |
| 5092 | `ch2_kuraudo_bond_finale` | 4 | 0 | 1189 | — |
| 5093 | `ch5_kuraudo_bond_finale` | 4 | 0 | 1189 | — |
| 5094 | `ch3_mashiro_play_1` | 4 | 0 | 1189 | — |
| 5095 | `ch3_mashiro_play_2` | 4 | 0 | 1189 | — |
| 5096 | `ch3_mashiro_practice` | 4 | 0 | 1189 | — |
| 5097 | `ch3_mashiro_play_3` | 4 | 0 | 1189 | — |
| 5098 | `ch3_mashiro_black_tea` | 4 | 0 | 1189 | — |
| 5099 | `ch3_mashiro_bond_question_personal` | 4 | 0 | 1189 | — |
| 5100 | `ch3_mashiro_bond_question_work` | 4 | 0 | 1189 | — |
| 5101 | `ch3_mashiro_bond_finale_lover` | 4 | 0 | 1189 | — |
| 5102 | `ch3_mashiro_bond_finale_close` | 4 | 0 | 1189 | — |
| 5103 | `ch3_mashiro_bond_finale_ask_friend` | 4 | 0 | 1189 | — |
| 5104 | `ch3_mashiro_bond_finale_friend` | 4 | 0 | 1189 | — |
| 5105 | `ch3_ayatori_first` | 4 | 0 | 1189 | — |
| 5106 | `ch3_ayatori_bakery` | 4 | 0 | 1189 | — |
| 5107 | `ch3_ayatori_parcel` | 4 | 0 | 1189 | — |
| 5108 | `ch3_ayatori_owner_visit` | 4 | 0 | 1189 | — |
| 5109 | `ch3_ayatori_hoarse` | 4 | 0 | 1189 | — |
| 5110 | `ch3_ayatori_missed` | 4 | 1 | 1190 | 1184 |
| 5111 | `ch3_ayatori_cleanup` | 4 | 0 | 1190 | — |
| 5112 | `ch3_ayatori_liar` | 4 | 0 | 1190 | — |
| 5113 | `ch3_ayatori_first_reply` | 4 | 1 | 1191 | 1185 |
| 5114 | `ch3_ayatori_bond_finale` | 4 | 0 | 1191 | — |
| 5115 | `ch5_ayatori_bond_finale` | 4 | 1 | 1192 | 1186 |
| 5116 | `ch3_steve_two_timers` | 4 | 0 | 1192 | — |
| 5117 | `ch3_steve_empty_seat` | 4 | 0 | 1192 | — |
| 5118 | `ch3_steve_smokehouse` | 4 | 1 | 1193 | 1187 |
| 5119 | `ch3_steve_tongs` | 4 | 0 | 1193 | — |
| 5120 | `ch3_steve_watch` | 4 | 0 | 1193 | — |
| 5121 | `ch3_steve_bond_finale` | 4 | 0 | 1193 | — |
| 5122 | `ch5_steve_bond_finale` | 4 | 0 | 1193 | — |
| 5123 | `ch3_volk_first` | 4 | 1 | 1194 | 1188 |
| 5124 | `ch3_volk_second` | 4 | 0 | 1194 | — |
| 5125 | `ch3_volk_third` | 4 | 1 | 1195 | 1189 |
| 5126 | `ch3_volk_fourth` | 4 | 0 | 1195 | — |
| 5127 | `ch3_volk_nightside` | 4 | 1 | 1196 | 1190 |
| 5128 | `ch3_volk_fifth` | 4 | 0 | 1196 | — |
| 5129 | `ch3_volk_revisit` | 4 | 0 | 1196 | — |
| 5130 | `ch3_volk_bond_finale` | 4 | 0 | 1196 | — |
| 5131 | `ch5_volk_bond_finale` | 4 | 0 | 1196 | — |
| 5132 | `ch4_festa_bond_1` | 4 | 1 | 1197 | 1191 |
| 5133 | `ch4_festa_bond_2` | 4 | 0 | 1197 | — |
| 5134 | `ch4_festa_bond_3` | 4 | 0 | 1197 | — |
| 5135 | `ch5_taiyo_bond_4` | 4 | 0 | 1197 | — |
| 5136 | `ch5_taiyo_bond_5` | 4 | 0 | 1197 | — |
| 5137 | `ch5_taiyo_bond_6` | 4 | 0 | 1197 | — |
| 5138 | `ch5_taiyo_bond_finale` | 4 | 0 | 1197 | — |
| 5139 | `ch4_longlong_first` | 4 | 0 | 1197 | — |
| 5140 | `ch4_longlong_second` | 4 | 0 | 1197 | — |
| 5141 | `ch4_longlong_third` | 4 | 0 | 1197 | — |
| 5142 | `ch4_longlong_fourth` | 4 | 0 | 1197 | — |
| 5143 | `ch4_longlong_fifth` | 4 | 0 | 1197 | — |
| 5144 | `ch4_longlong_bond_finale` | 4 | 0 | 1197 | — |
| 5145 | `ch5_sheikh_bond_1` | 4 | 0 | 1197 | — |
| 5146 | `ch5_sheikh_bond_2` | 4 | 0 | 1197 | — |
| 5147 | `ch5_sheikh_bond_3` | 4 | 0 | 1197 | — |
| 5148 | `ch5_sheikh_bond_4` | 4 | 0 | 1197 | — |
| 5149 | `ch5_sheikh_bond_5` | 4 | 0 | 1197 | — |
| 5150 | `ch5_sheikh_bond_finale` | 4 | 0 | 1197 | — |
| 5151 | `ch4_noor_meet` | 4 | 0 | 1197 | — |
| 5152 | `ch5_noor_meet` | 4 | 0 | 1197 | — |
| 5153 | `ch4_noor_talk2` | 4 | 0 | 1197 | — |
| 5154 | `ch4_noor_cafe_3` | 4 | 0 | 1197 | — |
| 5155 | `ch4_noor_invite` | 4 | 0 | 1197 | — |
| 5156 | `ch4_noor_cafe_4` | 4 | 0 | 1197 | — |
| 5157 | `ch5_noor_cafe_4` | 4 | 0 | 1197 | — |
| 5158 | `ch4_noor_bond_question_personal` | 4 | 0 | 1197 | — |
| 5159 | `ch4_noor_bond_question_friend` | 4 | 0 | 1197 | — |
| 5160 | `ch4_noor_bond_finale_lover` | 4 | 0 | 1197 | — |
| 5161 | `ch4_noor_bond_finale_close` | 4 | 0 | 1197 | — |
| 5162 | `ch4_noor_bond_finale_ask_friend` | 4 | 0 | 1197 | — |
| 5163 | `ch4_noor_bond_finale_friend` | 4 | 0 | 1197 | — |
| 5164 | `bond_after_adam_1` | 4 | 0 | 1197 | — |
| 5165 | `bond_after_adam_2` | 4 | 0 | 1197 | — |
| 5166 | `bond_after_adam_3` | 4 | 0 | 1197 | — |
| 5167 | `bond_after_adam_4` | 4 | 0 | 1197 | — |
| 5168 | `bond_after_adam_5` | 4 | 0 | 1197 | — |
| 5169 | `bond_after_adam_short_a` | 4 | 0 | 1197 | — |
| 5170 | `bond_after_adam_short_b` | 4 | 0 | 1197 | — |
| 5171 | `bond_after_adam_short_c` | 4 | 0 | 1197 | — |
| 5172 | `bond_after_adam_short_d` | 4 | 0 | 1197 | — |
| 5173 | `bond_after_ageha_1` | 4 | 0 | 1197 | — |
| 5174 | `bond_after_ageha_2` | 4 | 0 | 1197 | — |
| 5175 | `bond_after_ageha_3` | 4 | 0 | 1197 | — |
| 5176 | `bond_after_ageha_4` | 4 | 0 | 1197 | — |
| 5177 | `bond_after_ageha_5` | 4 | 0 | 1197 | — |
| 5178 | `bond_after_ageha_short_a` | 4 | 0 | 1197 | — |
| 5179 | `bond_after_ageha_short_b` | 4 | 0 | 1197 | — |
| 5180 | `bond_after_ageha_short_c` | 4 | 0 | 1197 | — |
| 5181 | `bond_after_ageha_short_d` | 4 | 0 | 1197 | — |
| 5182 | `bond_after_ayatori_1` | 4 | 0 | 1197 | — |
| 5183 | `bond_after_ayatori_2` | 4 | 0 | 1197 | — |
| 5184 | `bond_after_ayatori_3` | 4 | 0 | 1197 | — |
| 5185 | `bond_after_ayatori_4` | 4 | 0 | 1197 | — |
| 5186 | `bond_after_ayatori_5` | 4 | 0 | 1197 | — |
| 5187 | `bond_after_ayatori_short_a` | 4 | 0 | 1197 | — |
| 5188 | `bond_after_ayatori_short_b` | 4 | 0 | 1197 | — |
| 5189 | `bond_after_ayatori_short_c` | 4 | 0 | 1197 | — |
| 5190 | `bond_after_ayatori_short_d` | 4 | 0 | 1197 | — |
| 5191 | `bond_after_da_silva_1` | 4 | 0 | 1197 | — |
| 5192 | `bond_after_da_silva_2` | 4 | 0 | 1197 | — |
| 5193 | `bond_after_da_silva_3` | 4 | 0 | 1197 | — |
| 5194 | `bond_after_da_silva_4` | 4 | 0 | 1197 | — |
| 5195 | `bond_after_da_silva_5` | 4 | 0 | 1197 | — |
| 5196 | `bond_after_da_silva_short_a` | 4 | 0 | 1197 | — |
| 5197 | `bond_after_da_silva_short_b` | 4 | 0 | 1197 | — |
| 5198 | `bond_after_da_silva_short_c` | 4 | 0 | 1197 | — |
| 5199 | `bond_after_da_silva_short_d` | 4 | 0 | 1197 | — |
| 5200 | `bond_after_hiyori_1` | 4 | 0 | 1197 | — |
| 5201 | `bond_after_hiyori_2_tonari` | 4 | 0 | 1197 | — |
| 5202 | `bond_after_hiyori_2_other` | 4 | 0 | 1197 | — |
| 5203 | `bond_after_hiyori_3` | 4 | 0 | 1197 | — |
| 5204 | `bond_after_hiyori_4` | 4 | 0 | 1197 | — |
| 5205 | `bond_after_hiyori_5` | 4 | 0 | 1197 | — |
| 5206 | `bond_after_hiyori_short_a` | 4 | 0 | 1197 | — |
| 5207 | `bond_after_hiyori_short_b` | 4 | 0 | 1197 | — |
| 5208 | `bond_after_hiyori_short_c` | 4 | 0 | 1197 | — |
| 5209 | `bond_after_hiyori_short_d` | 4 | 0 | 1197 | — |
| 5210 | `bond_after_kumicho_1` | 4 | 0 | 1197 | — |
| 5211 | `bond_after_kumicho_2` | 4 | 0 | 1197 | — |
| 5212 | `bond_after_kumicho_3` | 4 | 0 | 1197 | — |
| 5213 | `bond_after_kumicho_4` | 4 | 0 | 1197 | — |
| 5214 | `bond_after_kumicho_5` | 4 | 0 | 1197 | — |
| 5215 | `bond_after_kumicho_short_a` | 4 | 0 | 1197 | — |
| 5216 | `bond_after_kumicho_short_b` | 4 | 0 | 1197 | — |
| 5217 | `bond_after_kumicho_short_c` | 4 | 0 | 1197 | — |
| 5218 | `bond_after_kumicho_short_d` | 4 | 0 | 1197 | — |
| 5219 | `bond_after_kuraudo_1` | 4 | 0 | 1197 | — |
| 5220 | `bond_after_kuraudo_2` | 4 | 0 | 1197 | — |
| 5221 | `bond_after_kuraudo_3` | 4 | 0 | 1197 | — |
| 5222 | `bond_after_kuraudo_4` | 4 | 0 | 1197 | — |
| 5223 | `bond_after_kuraudo_5` | 4 | 0 | 1197 | — |
| 5224 | `bond_after_kuraudo_short_a` | 4 | 0 | 1197 | — |
| 5225 | `bond_after_kuraudo_short_b` | 4 | 0 | 1197 | — |
| 5226 | `bond_after_kuraudo_short_c` | 4 | 0 | 1197 | — |
| 5227 | `bond_after_kuraudo_short_d` | 4 | 0 | 1197 | — |
| 5228 | `bond_after_mashiro_1` | 4 | 0 | 1197 | — |
| 5229 | `bond_after_mashiro_2` | 4 | 0 | 1197 | — |
| 5230 | `bond_after_mashiro_3` | 4 | 0 | 1197 | — |
| 5231 | `bond_after_mashiro_4` | 4 | 0 | 1197 | — |
| 5232 | `bond_after_mashiro_5` | 4 | 1 | 1198 | 1192 |
| 5233 | `bond_after_mashiro_short_a` | 4 | 0 | 1198 | — |
| 5234 | `bond_after_mashiro_short_b` | 4 | 0 | 1198 | — |
| 5235 | `bond_after_mashiro_short_c` | 4 | 1 | 1199 | 1193 |
| 5236 | `bond_after_mashiro_short_d` | 4 | 0 | 1199 | — |
| 5237 | `bond_after_master_hookah_1` | 4 | 0 | 1199 | — |
| 5238 | `bond_after_master_hookah_2` | 4 | 0 | 1199 | — |
| 5239 | `bond_after_master_hookah_3` | 4 | 0 | 1199 | — |
| 5240 | `bond_after_master_hookah_4` | 4 | 0 | 1199 | — |
| 5241 | `bond_after_master_hookah_5` | 4 | 0 | 1199 | — |
| 5242 | `bond_after_master_hookah_short_a` | 4 | 0 | 1199 | — |
| 5243 | `bond_after_master_hookah_short_b` | 4 | 0 | 1199 | — |
| 5244 | `bond_after_master_hookah_short_c` | 4 | 0 | 1199 | — |
| 5245 | `bond_after_master_hookah_short_d` | 4 | 0 | 1199 | — |
| 5246 | `bond_after_minto_1` | 4 | 0 | 1199 | — |
| 5247 | `bond_after_minto_2` | 4 | 0 | 1199 | — |
| 5248 | `bond_after_minto_3` | 4 | 0 | 1199 | — |
| 5249 | `bond_after_minto_4` | 4 | 0 | 1199 | — |
| 5250 | `bond_after_minto_5` | 4 | 0 | 1199 | — |
| 5251 | `bond_after_minto_short_a` | 4 | 0 | 1199 | — |
| 5252 | `bond_after_minto_short_b` | 4 | 0 | 1199 | — |
| 5253 | `bond_after_minto_short_c` | 4 | 0 | 1199 | — |
| 5254 | `bond_after_minto_short_d` | 4 | 0 | 1199 | — |
| 5255 | `bond_after_naru_1` | 4 | 0 | 1199 | — |
| 5256 | `bond_after_naru_2` | 4 | 0 | 1199 | — |
| 5257 | `bond_after_naru_3` | 4 | 0 | 1199 | — |
| 5258 | `bond_after_naru_4` | 4 | 0 | 1199 | — |
| 5259 | `bond_after_naru_5` | 4 | 0 | 1199 | — |
| 5260 | `bond_after_naru_short_a` | 4 | 0 | 1199 | — |
| 5261 | `bond_after_naru_short_b` | 4 | 0 | 1199 | — |
| 5262 | `bond_after_naru_short_c` | 4 | 0 | 1199 | — |
| 5263 | `bond_after_naru_short_d` | 4 | 0 | 1199 | — |
| 5264 | `bond_after_noor_1` | 4 | 0 | 1199 | — |
| 5265 | `bond_after_noor_2` | 4 | 1 | 1200 | 1194 |
| 5266 | `bond_after_noor_3` | 4 | 0 | 1200 | — |
| 5267 | `bond_after_noor_4` | 4 | 0 | 1200 | — |
| 5268 | `bond_after_noor_5` | 4 | 0 | 1200 | — |
| 5269 | `bond_after_noor_short_a` | 4 | 0 | 1200 | — |
| 5270 | `bond_after_noor_short_b` | 4 | 0 | 1200 | — |
| 5271 | `bond_after_noor_short_c` | 4 | 0 | 1200 | — |
| 5272 | `bond_after_noor_short_d` | 4 | 0 | 1200 | — |
| 5273 | `bond_after_rio_1` | 4 | 0 | 1200 | — |
| 5274 | `bond_after_rio_2` | 4 | 0 | 1200 | — |
| 5275 | `bond_after_rio_3` | 4 | 0 | 1200 | — |
| 5276 | `bond_after_rio_4` | 4 | 0 | 1200 | — |
| 5277 | `bond_after_rio_5` | 4 | 0 | 1200 | — |
| 5278 | `bond_after_rio_short_a` | 4 | 0 | 1200 | — |
| 5279 | `bond_after_rio_short_b` | 4 | 0 | 1200 | — |
| 5280 | `bond_after_rio_short_c` | 4 | 0 | 1200 | — |
| 5281 | `bond_after_rio_short_d` | 4 | 0 | 1200 | — |
| 5282 | `bond_after_samechan_1` | 4 | 0 | 1200 | — |
| 5283 | `bond_after_samechan_2` | 4 | 0 | 1200 | — |
| 5284 | `bond_after_samechan_3` | 4 | 0 | 1200 | — |
| 5285 | `bond_after_samechan_4` | 4 | 0 | 1200 | — |
| 5286 | `bond_after_samechan_5` | 4 | 0 | 1200 | — |
| 5287 | `bond_after_samechan_short_a` | 4 | 0 | 1200 | — |
| 5288 | `bond_after_samechan_short_b` | 4 | 0 | 1200 | — |
| 5289 | `bond_after_samechan_short_c` | 4 | 0 | 1200 | — |
| 5290 | `bond_after_samechan_short_d` | 4 | 0 | 1200 | — |
| 5291 | `bond_after_sheikh_1` | 4 | 0 | 1200 | — |
| 5292 | `bond_after_sheikh_2` | 4 | 0 | 1200 | — |
| 5293 | `bond_after_sheikh_3` | 4 | 0 | 1200 | — |
| 5294 | `bond_after_sheikh_4` | 4 | 0 | 1200 | — |
| 5295 | `bond_after_sheikh_5` | 4 | 0 | 1200 | — |
| 5296 | `bond_after_sheikh_short_a` | 4 | 0 | 1200 | — |
| 5297 | `bond_after_sheikh_short_b` | 4 | 0 | 1200 | — |
| 5298 | `bond_after_sheikh_short_c` | 4 | 0 | 1200 | — |
| 5299 | `bond_after_sheikh_short_d` | 4 | 0 | 1200 | — |
| 5300 | `bond_after_steve_1` | 4 | 1 | 1201 | 1195 |
| 5301 | `bond_after_steve_2` | 4 | 0 | 1201 | — |
| 5302 | `bond_after_steve_3` | 4 | 0 | 1201 | — |
| 5303 | `bond_after_steve_4` | 4 | 0 | 1201 | — |
| 5304 | `bond_after_steve_5` | 4 | 0 | 1201 | — |
| 5305 | `bond_after_steve_short_a` | 4 | 0 | 1201 | — |
| 5306 | `bond_after_steve_short_b` | 4 | 0 | 1201 | — |
| 5307 | `bond_after_steve_short_c` | 4 | 0 | 1201 | — |
| 5308 | `bond_after_steve_short_d` | 4 | 0 | 1201 | — |
| 5309 | `bond_after_sumi_1` | 4 | 0 | 1201 | — |
| 5310 | `bond_after_sumi_2` | 4 | 0 | 1201 | — |
| 5311 | `bond_after_sumi_3` | 4 | 0 | 1201 | — |
| 5312 | `bond_after_sumi_4` | 4 | 0 | 1201 | — |
| 5313 | `bond_after_sumi_5` | 4 | 0 | 1201 | — |
| 5314 | `bond_after_sumi_short_a` | 4 | 0 | 1201 | — |
| 5315 | `bond_after_sumi_short_b` | 4 | 0 | 1201 | — |
| 5316 | `bond_after_sumi_short_c` | 4 | 0 | 1201 | — |
| 5317 | `bond_after_sumi_short_d` | 4 | 0 | 1201 | — |
| 5318 | `bond_after_tsumugi_1` | 4 | 1 | 1202 | 1196 |
| 5319 | `bond_after_tsumugi_2` | 4 | 0 | 1202 | — |
| 5320 | `bond_after_tsumugi_3` | 4 | 0 | 1202 | — |
| 5321 | `bond_after_tsumugi_4` | 4 | 0 | 1202 | — |
| 5322 | `bond_after_tsumugi_5` | 4 | 0 | 1202 | — |
| 5323 | `bond_after_tsumugi_short_a` | 4 | 0 | 1202 | — |
| 5324 | `bond_after_tsumugi_short_b` | 4 | 0 | 1202 | — |
| 5325 | `bond_after_tsumugi_short_c` | 4 | 0 | 1202 | — |
| 5326 | `bond_after_tsumugi_short_d` | 4 | 0 | 1202 | — |
| 5327 | `bond_after_volk_1` | 4 | 0 | 1202 | — |
| 5328 | `bond_after_volk_2` | 4 | 0 | 1202 | — |
| 5329 | `bond_after_volk_3` | 4 | 0 | 1202 | — |
| 5330 | `bond_after_volk_4` | 4 | 0 | 1202 | — |
| 5331 | `bond_after_volk_5` | 4 | 0 | 1202 | — |
| 5332 | `bond_after_volk_short_a` | 4 | 0 | 1202 | — |
| 5333 | `bond_after_volk_short_b` | 4 | 0 | 1202 | — |
| 5334 | `bond_after_volk_short_c` | 4 | 0 | 1202 | — |
| 5335 | `bond_after_volk_short_d` | 4 | 0 | 1202 | — |
| 5336 | `remake_friend_adam_1` | 4 | 3 | 1205 | 1197、1198、1199 |
| 5337 | `remake_friend_adam_2` | 4 | 0 | 1205 | — |
| 5338 | `remake_friend_adam_3` | 4 | 0 | 1205 | — |
| 5339 | `remake_friend_adam_4` | 4 | 0 | 1205 | — |
| 5340 | `remake_friend_ageha_1` | 4 | 0 | 1205 | — |
| 5341 | `remake_friend_ageha_2` | 4 | 0 | 1205 | — |
| 5342 | `remake_friend_ageha_3` | 4 | 0 | 1205 | — |
| 5343 | `remake_friend_ageha_4` | 4 | 0 | 1205 | — |
| 5344 | `remake_friend_ayatori_1` | 4 | 0 | 1205 | — |
| 5345 | `remake_friend_ayatori_2` | 4 | 0 | 1205 | — |
| 5346 | `remake_friend_ayatori_3` | 4 | 0 | 1205 | — |
| 5347 | `remake_friend_ayatori_4` | 4 | 0 | 1205 | — |
| 5348 | `remake_friend_da_silva_1` | 4 | 0 | 1205 | — |
| 5349 | `remake_friend_da_silva_2` | 4 | 0 | 1205 | — |
| 5350 | `remake_friend_da_silva_3` | 4 | 0 | 1205 | — |
| 5351 | `remake_friend_da_silva_4` | 4 | 0 | 1205 | — |
| 5352 | `remake_friend_hiyori_1` | 4 | 1 | 1206 | 1200 |
| 5353 | `remake_friend_hiyori_2` | 4 | 0 | 1206 | — |
| 5354 | `remake_friend_hiyori_3` | 4 | 0 | 1206 | — |
| 5355 | `remake_friend_hiyori_4` | 4 | 0 | 1206 | — |
| 5356 | `remake_friend_kumicho_1` | 4 | 0 | 1206 | — |
| 5357 | `remake_friend_kumicho_2` | 4 | 0 | 1206 | — |
| 5358 | `remake_friend_kumicho_3` | 4 | 0 | 1206 | — |
| 5359 | `remake_friend_kumicho_4` | 4 | 0 | 1206 | — |
| 5360 | `remake_friend_kuraudo_1` | 4 | 0 | 1206 | — |
| 5361 | `remake_friend_kuraudo_2` | 4 | 0 | 1206 | — |
| 5362 | `remake_friend_kuraudo_3` | 4 | 1 | 1207 | 1201 |
| 5363 | `remake_friend_kuraudo_4` | 4 | 0 | 1207 | — |
| 5364 | `remake_friend_mashiro_1` | 4 | 0 | 1207 | — |
| 5365 | `remake_friend_mashiro_2` | 4 | 0 | 1207 | — |
| 5366 | `remake_friend_mashiro_3` | 4 | 0 | 1207 | — |
| 5367 | `remake_friend_mashiro_4` | 4 | 0 | 1207 | — |
| 5368 | `remake_friend_minto_1` | 4 | 3 | 1210 | 1202、1203、1204 |
| 5369 | `remake_friend_minto_2` | 4 | 2 | 1212 | 1205、1206 |
| 5370 | `remake_friend_minto_3` | 4 | 2 | 1214 | 1207、1208 |
| 5371 | `remake_friend_minto_4` | 4 | 2 | 1216 | 1209、1210 |
| 5372 | `remake_friend_naru_1` | 4 | 2 | 1218 | 1211、1212 |
| 5373 | `remake_friend_naru_2` | 4 | 0 | 1218 | — |
| 5374 | `remake_friend_naru_3` | 4 | 0 | 1218 | — |
| 5375 | `remake_friend_naru_4` | 4 | 1 | 1219 | 1213 |
| 5376 | `remake_friend_rio_1` | 4 | 0 | 1219 | — |
| 5377 | `remake_friend_rio_2` | 4 | 0 | 1219 | — |
| 5378 | `remake_friend_rio_3` | 4 | 0 | 1219 | — |
| 5379 | `remake_friend_rio_4` | 4 | 0 | 1219 | — |
| 5380 | `remake_friend_samechan_1` | 4 | 0 | 1219 | — |
| 5381 | `remake_friend_samechan_2` | 4 | 0 | 1219 | — |
| 5382 | `remake_friend_samechan_3` | 4 | 0 | 1219 | — |
| 5383 | `remake_friend_samechan_4` | 4 | 0 | 1219 | — |
| 5384 | `remake_friend_steve_1` | 4 | 0 | 1219 | — |
| 5385 | `remake_friend_steve_2` | 4 | 0 | 1219 | — |
| 5386 | `remake_friend_steve_3` | 4 | 0 | 1219 | — |
| 5387 | `remake_friend_steve_4` | 4 | 0 | 1219 | — |
| 5388 | `remake_friend_sumi_1` | 4 | 0 | 1219 | — |
| 5389 | `remake_friend_sumi_2` | 4 | 0 | 1219 | — |
| 5390 | `remake_friend_sumi_3` | 4 | 0 | 1219 | — |
| 5391 | `remake_friend_sumi_4` | 4 | 0 | 1219 | — |
| 5392 | `remake_friend_tsumugi_1` | 4 | 0 | 1219 | — |
| 5393 | `remake_friend_tsumugi_2` | 4 | 0 | 1219 | — |
| 5394 | `remake_friend_tsumugi_3` | 4 | 0 | 1219 | — |
| 5395 | `remake_friend_tsumugi_4` | 4 | 0 | 1219 | — |
| 5396 | `remake_friend_volk_1` | 4 | 0 | 1219 | — |
| 5397 | `remake_friend_volk_2` | 4 | 0 | 1219 | — |
| 5398 | `remake_friend_volk_3` | 4 | 0 | 1219 | — |
| 5399 | `remake_friend_volk_4` | 4 | 0 | 1219 | — |
| 5400 | `lover_ageha_lv1` | 4 | 0 | 1219 | — |
| 5401 | `lover_ageha_lv2` | 4 | 0 | 1219 | — |
| 5402 | `lover_ageha_lv2_b` | 4 | 0 | 1219 | — |
| 5403 | `lover_ageha_lv3` | 4 | 0 | 1219 | — |
| 5404 | `lover_ageha_lv3_b` | 4 | 0 | 1219 | — |
| 5405 | `lover_ageha_lv4` | 4 | 0 | 1219 | — |
| 5406 | `lover_ageha_lv4_b` | 4 | 0 | 1219 | — |
| 5407 | `lover_ageha_lv5` | 4 | 0 | 1219 | — |
| 5408 | `lover_ageha_lv5_b` | 4 | 0 | 1219 | — |
| 5409 | `lover_hiyori_lv1` | 4 | 0 | 1219 | — |
| 5410 | `lover_hiyori_lv1_b` | 4 | 0 | 1219 | — |
| 5411 | `lover_hiyori_lv2` | 4 | 0 | 1219 | — |
| 5412 | `lover_hiyori_lv2_b` | 4 | 0 | 1219 | — |
| 5413 | `lover_hiyori_lv3` | 4 | 0 | 1219 | — |
| 5414 | `lover_hiyori_lv3_b` | 4 | 1 | 1220 | 1214 |
| 5415 | `lover_hiyori_lv4` | 4 | 0 | 1220 | — |
| 5416 | `lover_hiyori_lv4_b` | 4 | 0 | 1220 | — |
| 5417 | `lover_hiyori_lv5` | 4 | 0 | 1220 | — |
| 5418 | `lover_mashiro_lv1` | 4 | 0 | 1220 | — |
| 5419 | `lover_mashiro_lv2` | 4 | 0 | 1220 | — |
| 5420 | `lover_mashiro_lv2_b` | 4 | 0 | 1220 | — |
| 5421 | `lover_mashiro_lv3` | 4 | 0 | 1220 | — |
| 5422 | `lover_mashiro_lv3_b` | 4 | 1 | 1221 | 1215 |
| 5423 | `lover_mashiro_lv4` | 4 | 0 | 1221 | — |
| 5424 | `lover_mashiro_lv4_b` | 4 | 0 | 1221 | — |
| 5425 | `lover_mashiro_lv5` | 4 | 0 | 1221 | — |
| 5426 | `lover_minto_lv1` | 4 | 0 | 1221 | — |
| 5427 | `lover_minto_lv2` | 4 | 0 | 1221 | — |
| 5428 | `lover_minto_lv3` | 4 | 0 | 1221 | — |
| 5429 | `lover_minto_lv3_b` | 4 | 0 | 1221 | — |
| 5430 | `lover_minto_lv4` | 4 | 0 | 1221 | — |
| 5431 | `lover_minto_lv4_b` | 4 | 0 | 1221 | — |
| 5432 | `lover_minto_lv5` | 4 | 0 | 1221 | — |
| 5433 | `lover_minto_lv5_b` | 6 | 1 | 1222 | 1216 |
| 5434 | `lover_noor_lv1` | 4 | 0 | 1222 | — |
| 5435 | `lover_noor_lv2` | 4 | 0 | 1222 | — |
| 5436 | `lover_noor_lv3` | 4 | 0 | 1222 | — |
| 5437 | `lover_noor_lv3_b` | 4 | 0 | 1222 | — |
| 5438 | `lover_noor_lv4` | 4 | 0 | 1222 | — |
| 5439 | `lover_noor_lv4_b` | 4 | 0 | 1222 | — |
| 5440 | `lover_noor_lv5` | 4 | 0 | 1222 | — |
| 5441 | `lover_noor_lv5_b` | 4 | 0 | 1222 | — |
| 5442 | `lover_rio_lv1` | 4 | 0 | 1222 | — |
| 5443 | `lover_rio_lv2` | 4 | 0 | 1222 | — |
| 5444 | `lover_rio_lv2_b` | 4 | 0 | 1222 | — |
| 5445 | `lover_rio_lv3` | 4 | 0 | 1222 | — |
| 5446 | `lover_rio_lv3_b` | 4 | 0 | 1222 | — |
| 5447 | `lover_rio_lv4` | 4 | 0 | 1222 | — |
| 5448 | `lover_rio_lv4_b` | 4 | 0 | 1222 | — |
| 5449 | `lover_rio_lv5` | 4 | 0 | 1222 | — |
| 5450 | `lover_rio_lv5_b` | 4 | 0 | 1222 | — |
| 5451 | `lover_samechan_lv1` | 4 | 0 | 1222 | — |
| 5452 | `lover_samechan_lv2` | 4 | 0 | 1222 | — |
| 5453 | `lover_samechan_lv2_b` | 4 | 0 | 1222 | — |
| 5454 | `lover_samechan_lv3_known` | 4 | 0 | 1222 | — |
| 5455 | `lover_samechan_lv3_reveal` | 4 | 0 | 1222 | — |
| 5456 | `lover_samechan_lv3_b` | 4 | 0 | 1222 | — |
| 5457 | `lover_samechan_lv4_known` | 4 | 0 | 1222 | — |
| 5458 | `lover_samechan_lv4_reveal` | 4 | 0 | 1222 | — |
| 5459 | `lover_samechan_lv4_b` | 4 | 0 | 1222 | — |
| 5460 | `lover_samechan_lv5` | 4 | 0 | 1222 | — |
| 5461 | `lover_tsumugi_lv1` | 4 | 0 | 1222 | — |
| 5462 | `lover_tsumugi_lv1_b` | 4 | 0 | 1222 | — |
| 5463 | `lover_tsumugi_lv2` | 4 | 0 | 1222 | — |
| 5464 | `lover_tsumugi_lv2_b` | 4 | 0 | 1222 | — |
| 5465 | `lover_tsumugi_lv3` | 4 | 0 | 1222 | — |
| 5466 | `lover_tsumugi_lv3_b` | 4 | 0 | 1222 | — |
| 5467 | `lover_tsumugi_lv4` | 4 | 0 | 1222 | — |
| 5468 | `lover_tsumugi_lv4_b` | 4 | 0 | 1222 | — |
| 5469 | `lover_tsumugi_lv5` | 4 | 0 | 1222 | — |
| 5470 | `lover_tsumugi_lv5_b` | 4 | 0 | 1222 | — |

### `data/relationship_memories.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5471 | `sumi_heat` | 4 | 0 | 1222 | — |
| 5472 | `sumi_quiet` | 4 | 0 | 1222 | — |
| 5473 | `sumi_return` | 4 | 0 | 1222 | — |
| 5474 | `naru_hands` | 4 | 0 | 1222 | — |
| 5475 | `naru_together` | 4 | 0 | 1222 | — |
| 5476 | `naru_inherit` | 4 | 0 | 1222 | — |
| 5477 | `adam_origin` | 4 | 0 | 1222 | — |
| 5478 | `adam_blend` | 4 | 0 | 1222 | — |
| 5479 | `adam_practice` | 4 | 0 | 1222 | — |
| 5480 | `minto_welcome` | 4 | 0 | 1222 | — |
| 5481 | `minto_faces` | 4 | 0 | 1222 | — |
| 5482 | `minto_rest` | 4 | 1 | 1223 | 1217 |
| 5483 | `tsumugi_creature` | 4 | 0 | 1223 | — |
| 5484 | `tsumugi_smoke` | 4 | 0 | 1223 | — |
| 5485 | `tsumugi_shared` | 4 | 0 | 1223 | — |
| 5486 | `tsumugi_unbloomed` | 4 | 0 | 1223 | — |
| 5487 | `tsumugi_change` | 4 | 0 | 1223 | — |
| 5488 | `rio_feedback` | 4 | 0 | 1223 | — |
| 5489 | `rio_sample` | 4 | 0 | 1223 | — |
| 5490 | `rio_face` | 4 | 0 | 1223 | — |
| 5491 | `rio_notebook` | 4 | 1 | 1224 | 1218 |
| 5492 | `rio_window` | 4 | 0 | 1224 | — |
| 5493 | `ageha_today` | 4 | 1 | 1225 | 1219 |
| 5494 | `ageha_words` | 4 | 1 | 1226 | 1220 |
| 5495 | `ageha_roles` | 4 | 1 | 1227 | 1221 |
| 5496 | `kumicho_hands` | 4 | 0 | 1227 | — |
| 5497 | `kumicho_welcome` | 4 | 0 | 1227 | — |
| 5498 | `kumicho_time` | 4 | 0 | 1227 | — |
| 5499 | `kuraudo_listen` | 4 | 0 | 1227 | — |
| 5500 | `kuraudo_smile` | 4 | 0 | 1227 | — |
| 5501 | `kuraudo_voice` | 4 | 0 | 1227 | — |
| 5502 | `kumicho_taste_first` | 4 | 1 | 1228 | 1222 |
| 5503 | `kumicho_cup` | 4 | 0 | 1228 | — |
| 5504 | `kuraudo_reach` | 4 | 0 | 1228 | — |
| 5505 | `volk_measure` | 4 | 0 | 1228 | — |
| 5506 | `volk_conditions` | 4 | 0 | 1228 | — |
| 5507 | `volk_update` | 4 | 0 | 1228 | — |
| 5508 | `mashiro_pace` | 4 | 0 | 1228 | — |
| 5509 | `mashiro_practice` | 4 | 1 | 1229 | 1223 |
| 5510 | `mukai_master_seat` | 4 | 0 | 1229 | — |
| 5511 | `mashiro_living` | 4 | 0 | 1229 | — |
| 5512 | `tsumugi_research` | 4 | 0 | 1229 | — |
| 5513 | `tsumugi_progress` | 4 | 0 | 1229 | — |
| 5514 | `tsumugi_submission` | 4 | 0 | 1229 | — |
| 5515 | `samechan_notes` | 4 | 1 | 1230 | 1224 |
| 5516 | `samechan_hagal` | 4 | 0 | 1230 | — |
| 5517 | `hiyori_boundary` | 4 | 0 | 1230 | — |
| 5518 | `hiyori_shout` | 4 | 0 | 1230 | — |
| 5519 | `ayatori_decide` | 4 | 0 | 1230 | — |
| 5520 | `steve_wait` | 4 | 1 | 1231 | 1225 |
| 5521 | `da_silva_shop` | 4 | 0 | 1231 | — |
| 5522 | `sheikh_asked` | 4 | 0 | 1231 | — |
| 5523 | `master_hookah_wait` | 4 | 1 | 1232 | 1226 |
| 5524 | `noor_sand_line` | 4 | 0 | 1232 | — |
| 5525 | `tofu_regular_throat` | 4 | 0 | 1232 | — |
| 5526 | `dubai_cafe_second_bowl` | 4 | 0 | 1232 | — |

### `data/tokyo_visits.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5527 | `tsumugi` | 4 | 0 | 1232 | — |
| 5528 | `minto` | 4 | 0 | 1232 | — |
| 5529 | `rio` | 4 | 2 | 1234 | 1227、1228 |
| 5530 | `samechan` | 4 | 0 | 1234 | — |
| 5531 | `hiyori` | 4 | 0 | 1234 | — |
| 5532 | `ageha` | 4 | 0 | 1234 | — |

### `data/trpg_catalog.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5533 | `trpg_catalog` | 4 | 0 | 1234 | — |

### `remake/data/broadcast.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5534 | `ballotCategories` | 4 | 0 | 1234 | — |
| 5535 | `judgeBallot` | 4 | 2 | 1236 | 1229、1230 |
| 5536 | `nico` | 4 | 0 | 1236 | — |
| 5537 | `nicoTech` | 4 | 0 | 1236 | — |
| 5538 | `nicoCalm` | 4 | 0 | 1236 | — |
| 5539 | `nicoSpecial` | 4 | 0 | 1236 | — |
| 5540 | `step` | 4 | 0 | 1236 | — |
| 5541 | `mc` | 4 | 0 | 1236 | — |
| 5542 | `rivalFeed` | 4 | 1 | 1237 | 1231 |
| 5543 | `ticker` | 4 | 0 | 1237 | — |
| 5544 | `chapter1` | 4 | 0 | 1237 | — |
| 5545 | `chapter2` | 4 | 1 | 1238 | 1232 |
| 5546 | `chapter3` | 4 | 0 | 1238 | — |
| 5547 | `chapter4` | 4 | 0 | 1238 | — |
| 5548 | `chapter5` | 4 | 2 | 1240 | 1233、1234 |
| 5549 | `completion` | 4 | 0 | 1240 | — |

### `remake/data/casual_lime.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5550 | `naru.chats.1` | 4 | 0 | 1240 | — |
| 5551 | `naru.chats.2` | 4 | 0 | 1240 | — |
| 5552 | `naru.later.1` | 4 | 0 | 1240 | — |
| 5553 | `naru.later.2` | 4 | 0 | 1240 | — |
| 5554 | `naru.later.3` | 4 | 0 | 1240 | — |
| 5555 | `naru.later.4` | 4 | 0 | 1240 | — |
| 5556 | `adam.chats.1` | 4 | 0 | 1240 | — |
| 5557 | `adam.chats.2` | 4 | 0 | 1240 | — |
| 5558 | `adam.later.1` | 4 | 0 | 1240 | — |
| 5559 | `adam.later.2` | 4 | 0 | 1240 | — |
| 5560 | `adam.later.3` | 4 | 0 | 1240 | — |
| 5561 | `adam.later.4` | 4 | 0 | 1240 | — |
| 5562 | `minto.chats.1` | 4 | 0 | 1240 | — |
| 5563 | `minto.chats.2` | 4 | 0 | 1240 | — |
| 5564 | `minto.later.1` | 4 | 0 | 1240 | — |
| 5565 | `minto.later.2` | 4 | 0 | 1240 | — |
| 5566 | `minto.later.3` | 4 | 0 | 1240 | — |
| 5567 | `minto.later.4` | 4 | 0 | 1240 | — |
| 5568 | `tsumugi.chats.1` | 4 | 0 | 1240 | — |
| 5569 | `tsumugi.chats.2` | 4 | 0 | 1240 | — |
| 5570 | `tsumugi.later.1` | 4 | 0 | 1240 | — |
| 5571 | `tsumugi.later.2` | 4 | 0 | 1240 | — |
| 5572 | `tsumugi.later.3` | 4 | 0 | 1240 | — |
| 5573 | `tsumugi.later.4` | 4 | 0 | 1240 | — |
| 5574 | `rio.chats.1` | 4 | 0 | 1240 | — |
| 5575 | `rio.chats.2` | 4 | 0 | 1240 | — |
| 5576 | `rio.later.1` | 4 | 0 | 1240 | — |
| 5577 | `rio.later.2` | 4 | 0 | 1240 | — |
| 5578 | `rio.later.3` | 4 | 0 | 1240 | — |
| 5579 | `rio.later.4` | 4 | 0 | 1240 | — |
| 5580 | `ageha.chats.1` | 4 | 0 | 1240 | — |
| 5581 | `ageha.chats.2` | 4 | 0 | 1240 | — |
| 5582 | `ageha.later.1` | 4 | 0 | 1240 | — |
| 5583 | `ageha.later.2` | 4 | 0 | 1240 | — |
| 5584 | `ageha.later.3` | 4 | 0 | 1240 | — |
| 5585 | `ageha.later.4` | 4 | 0 | 1240 | — |
| 5586 | `kumicho.chats.1` | 4 | 0 | 1240 | — |
| 5587 | `kumicho.chats.2` | 4 | 0 | 1240 | — |
| 5588 | `kumicho.later.1` | 4 | 0 | 1240 | — |
| 5589 | `kumicho.later.2` | 4 | 0 | 1240 | — |
| 5590 | `kumicho.later.3` | 4 | 0 | 1240 | — |
| 5591 | `kumicho.later.4` | 4 | 0 | 1240 | — |
| 5592 | `kuraudo.chats.1` | 4 | 0 | 1240 | — |
| 5593 | `kuraudo.chats.2` | 4 | 0 | 1240 | — |
| 5594 | `kuraudo.later.1` | 4 | 0 | 1240 | — |
| 5595 | `kuraudo.later.2` | 4 | 0 | 1240 | — |
| 5596 | `kuraudo.later.3` | 4 | 0 | 1240 | — |
| 5597 | `kuraudo.later.4` | 4 | 0 | 1240 | — |
| 5598 | `ayatori.chats.1` | 4 | 0 | 1240 | — |
| 5599 | `ayatori.chats.2` | 4 | 0 | 1240 | — |
| 5600 | `ayatori.later.1` | 4 | 0 | 1240 | — |
| 5601 | `ayatori.later.2` | 4 | 0 | 1240 | — |
| 5602 | `ayatori.later.3` | 4 | 0 | 1240 | — |
| 5603 | `ayatori.later.4` | 4 | 0 | 1240 | — |
| 5604 | `steve.chats.1` | 4 | 0 | 1240 | — |
| 5605 | `steve.chats.2` | 4 | 1 | 1241 | 1235 |
| 5606 | `steve.later.1` | 4 | 0 | 1241 | — |
| 5607 | `steve.later.2` | 4 | 0 | 1241 | — |
| 5608 | `steve.later.3` | 4 | 0 | 1241 | — |
| 5609 | `steve.later.4` | 4 | 1 | 1242 | 1236 |
| 5610 | `volk.chats.1` | 4 | 0 | 1242 | — |
| 5611 | `volk.chats.2` | 4 | 0 | 1242 | — |
| 5612 | `volk.later.1` | 4 | 0 | 1242 | — |
| 5613 | `volk.later.2` | 4 | 0 | 1242 | — |
| 5614 | `volk.later.3` | 4 | 0 | 1242 | — |
| 5615 | `volk.later.4` | 4 | 0 | 1242 | — |
| 5616 | `master_hookah.chats.1` | 4 | 0 | 1242 | — |
| 5617 | `master_hookah.chats.2` | 4 | 0 | 1242 | — |
| 5618 | `master_hookah.later.1` | 4 | 0 | 1242 | — |
| 5619 | `master_hookah.later.2` | 4 | 0 | 1242 | — |
| 5620 | `master_hookah.later.3` | 4 | 1 | 1243 | 1237 |
| 5621 | `master_hookah.later.4` | 4 | 1 | 1244 | 1238 |
| 5622 | `da_silva.chats.1` | 4 | 0 | 1244 | — |
| 5623 | `da_silva.chats.2` | 4 | 0 | 1244 | — |
| 5624 | `da_silva.later.1` | 4 | 0 | 1244 | — |
| 5625 | `da_silva.later.2` | 4 | 0 | 1244 | — |
| 5626 | `da_silva.later.3` | 4 | 0 | 1244 | — |
| 5627 | `da_silva.later.4` | 4 | 0 | 1244 | — |
| 5628 | `hiyori.later.1` | 4 | 1 | 1245 | 1239 |
| 5629 | `hiyori.later.2` | 4 | 0 | 1245 | — |
| 5630 | `hiyori.later.3` | 4 | 1 | 1246 | 1240 |
| 5631 | `hiyori.later.4` | 4 | 0 | 1246 | — |
| 5632 | `hiyori.later.5` | 4 | 0 | 1246 | — |
| 5633 | `hiyori.later.6` | 4 | 0 | 1246 | — |
| 5634 | `samechan.later.1` | 4 | 0 | 1246 | — |
| 5635 | `samechan.later.2` | 4 | 0 | 1246 | — |
| 5636 | `samechan.later.3` | 4 | 0 | 1246 | — |
| 5637 | `samechan.later.4` | 4 | 0 | 1246 | — |
| 5638 | `samechan.later.5` | 4 | 0 | 1246 | — |
| 5639 | `samechan.later.6` | 4 | 0 | 1246 | — |
| 5640 | `mashiro.later.1` | 4 | 0 | 1246 | — |
| 5641 | `mashiro.later.2` | 4 | 0 | 1246 | — |
| 5642 | `mashiro.later.3` | 4 | 0 | 1246 | — |
| 5643 | `mashiro.later.4` | 4 | 0 | 1246 | — |
| 5644 | `mashiro.later.5` | 4 | 0 | 1246 | — |
| 5645 | `mashiro.later.6` | 4 | 0 | 1246 | — |
| 5646 | `mukai_master.chats.1` | 4 | 0 | 1246 | — |

### `remake/data/friends.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5647 | `sumi` | 4 | 1 | 1247 | 1241 |
| 5648 | `sumi.hangouts.1` | 4 | 0 | 1247 | — |
| 5649 | `sumi.hangouts.2` | 4 | 0 | 1247 | — |
| 5650 | `sumi.hangouts.3` | 4 | 0 | 1247 | — |
| 5651 | `sumi.hangouts.4` | 4 | 0 | 1247 | — |
| 5652 | `sumi.chats.1` | 4 | 0 | 1247 | — |
| 5653 | `sumi.chats.2` | 4 | 0 | 1247 | — |
| 5654 | `sumi.chats.3` | 4 | 0 | 1247 | — |
| 5655 | `sumi.chats.4` | 4 | 0 | 1247 | — |
| 5656 | `sumi.chats.5` | 4 | 0 | 1247 | — |
| 5657 | `sumi.chats.6` | 4 | 0 | 1247 | — |
| 5658 | `naru` | 4 | 0 | 1247 | — |
| 5659 | `naru.hangouts.1` | 4 | 1 | 1248 | 1242 |
| 5660 | `naru.hangouts.2` | 4 | 0 | 1248 | — |
| 5661 | `naru.hangouts.3` | 4 | 0 | 1248 | — |
| 5662 | `naru.hangouts.4` | 4 | 0 | 1248 | — |
| 5663 | `naru.chats.1` | 4 | 0 | 1248 | — |
| 5664 | `naru.chats.2` | 4 | 0 | 1248 | — |
| 5665 | `naru.chats.3` | 4 | 0 | 1248 | — |
| 5666 | `naru.chats.4` | 4 | 0 | 1248 | — |
| 5667 | `naru.chats.5` | 4 | 0 | 1248 | — |
| 5668 | `naru.chats.6` | 4 | 1 | 1249 | 1243 |
| 5669 | `adam` | 4 | 0 | 1249 | — |
| 5670 | `adam.hangouts.1` | 4 | 1 | 1250 | 1244 |
| 5671 | `adam.hangouts.2` | 4 | 0 | 1250 | — |
| 5672 | `adam.hangouts.3` | 4 | 0 | 1250 | — |
| 5673 | `adam.hangouts.4` | 4 | 0 | 1250 | — |
| 5674 | `adam.chats.1` | 4 | 0 | 1250 | — |
| 5675 | `adam.chats.2` | 4 | 0 | 1250 | — |
| 5676 | `adam.chats.3` | 4 | 0 | 1250 | — |
| 5677 | `adam.chats.4` | 4 | 0 | 1250 | — |
| 5678 | `adam.chats.5` | 4 | 0 | 1250 | — |
| 5679 | `adam.chats.6` | 4 | 0 | 1250 | — |
| 5680 | `tsumugi` | 4 | 1 | 1251 | 1245 |
| 5681 | `tsumugi.hangouts.1` | 4 | 0 | 1251 | — |
| 5682 | `tsumugi.hangouts.2` | 4 | 0 | 1251 | — |
| 5683 | `tsumugi.hangouts.3` | 4 | 0 | 1251 | — |
| 5684 | `tsumugi.hangouts.4` | 4 | 0 | 1251 | — |
| 5685 | `tsumugi.chats.1` | 4 | 0 | 1251 | — |
| 5686 | `tsumugi.chats.2` | 4 | 0 | 1251 | — |
| 5687 | `tsumugi.chats.3` | 4 | 0 | 1251 | — |
| 5688 | `tsumugi.chats.4` | 4 | 1 | 1252 | 1246 |
| 5689 | `tsumugi.chats.5` | 4 | 2 | 1254 | 1247、1248 |
| 5690 | `tsumugi.chats.6` | 4 | 2 | 1256 | 1249、1250 |
| 5691 | `minto` | 4 | 0 | 1256 | — |
| 5692 | `minto.hangouts.1` | 4 | 0 | 1256 | — |
| 5693 | `minto.hangouts.2` | 4 | 0 | 1256 | — |
| 5694 | `minto.hangouts.3` | 4 | 0 | 1256 | — |
| 5695 | `minto.hangouts.4` | 4 | 0 | 1256 | — |
| 5696 | `minto.chats.1` | 4 | 0 | 1256 | — |
| 5697 | `minto.chats.2` | 4 | 0 | 1256 | — |
| 5698 | `minto.chats.3` | 4 | 0 | 1256 | — |
| 5699 | `minto.chats.4` | 4 | 0 | 1256 | — |
| 5700 | `minto.chats.5` | 4 | 0 | 1256 | — |
| 5701 | `minto.chats.6` | 4 | 0 | 1256 | — |
| 5702 | `rio` | 4 | 0 | 1256 | — |
| 5703 | `rio.hangouts.1` | 4 | 1 | 1257 | 1251 |
| 5704 | `rio.hangouts.2` | 4 | 0 | 1257 | — |
| 5705 | `rio.hangouts.3` | 4 | 0 | 1257 | — |
| 5706 | `rio.hangouts.4` | 4 | 0 | 1257 | — |
| 5707 | `rio.chats.1` | 4 | 0 | 1257 | — |
| 5708 | `rio.chats.2` | 4 | 0 | 1257 | — |
| 5709 | `rio.chats.3` | 4 | 0 | 1257 | — |
| 5710 | `rio.chats.4` | 4 | 0 | 1257 | — |
| 5711 | `rio.chats.5` | 4 | 0 | 1257 | — |
| 5712 | `rio.chats.6` | 4 | 0 | 1257 | — |
| 5713 | `kumicho` | 4 | 0 | 1257 | — |
| 5714 | `kumicho.hangouts.1` | 4 | 0 | 1257 | — |
| 5715 | `kumicho.hangouts.2` | 4 | 0 | 1257 | — |
| 5716 | `kumicho.hangouts.3` | 4 | 0 | 1257 | — |
| 5717 | `kumicho.hangouts.4` | 4 | 0 | 1257 | — |
| 5718 | `kumicho.chats.1` | 4 | 0 | 1257 | — |
| 5719 | `kumicho.chats.2` | 4 | 0 | 1257 | — |
| 5720 | `kumicho.chats.3` | 4 | 0 | 1257 | — |
| 5721 | `kumicho.chats.4` | 4 | 0 | 1257 | — |
| 5722 | `kumicho.chats.5` | 4 | 0 | 1257 | — |
| 5723 | `kumicho.chats.6` | 4 | 0 | 1257 | — |
| 5724 | `kuraudo` | 4 | 0 | 1257 | — |
| 5725 | `kuraudo.hangouts.1` | 4 | 0 | 1257 | — |
| 5726 | `kuraudo.hangouts.2` | 4 | 0 | 1257 | — |
| 5727 | `kuraudo.hangouts.3` | 4 | 0 | 1257 | — |
| 5728 | `kuraudo.hangouts.4` | 4 | 0 | 1257 | — |
| 5729 | `kuraudo.chats.1` | 4 | 0 | 1257 | — |
| 5730 | `kuraudo.chats.2` | 4 | 0 | 1257 | — |
| 5731 | `kuraudo.chats.3` | 4 | 0 | 1257 | — |
| 5732 | `kuraudo.chats.4` | 4 | 0 | 1257 | — |
| 5733 | `kuraudo.chats.5` | 4 | 0 | 1257 | — |
| 5734 | `kuraudo.chats.6` | 4 | 0 | 1257 | — |
| 5735 | `hiyori` | 4 | 1 | 1258 | 1252 |
| 5736 | `hiyori.chats.1` | 4 | 0 | 1258 | — |
| 5737 | `hiyori.chats.2` | 4 | 1 | 1259 | 1253 |
| 5738 | `hiyori.chats.3` | 4 | 1 | 1260 | 1254 |
| 5739 | `hiyori.chats.4` | 4 | 0 | 1260 | — |
| 5740 | `hiyori.chats.5` | 4 | 0 | 1260 | — |
| 5741 | `hiyori.chats.6` | 4 | 1 | 1261 | 1255 |
| 5742 | `hiyori.hangouts.1` | 4 | 0 | 1261 | — |
| 5743 | `hiyori.hangouts.2` | 4 | 0 | 1261 | — |
| 5744 | `hiyori.hangouts.3` | 4 | 1 | 1262 | 1256 |
| 5745 | `hiyori.hangouts.4` | 4 | 0 | 1262 | — |
| 5746 | `mashiro` | 4 | 0 | 1262 | — |
| 5747 | `mashiro.hangouts.1` | 4 | 0 | 1262 | — |
| 5748 | `mashiro.hangouts.2` | 4 | 0 | 1262 | — |
| 5749 | `mashiro.hangouts.3` | 4 | 0 | 1262 | — |
| 5750 | `mashiro.hangouts.4` | 4 | 0 | 1262 | — |
| 5751 | `mashiro.chats.1` | 4 | 0 | 1262 | — |
| 5752 | `mashiro.chats.2` | 4 | 0 | 1262 | — |
| 5753 | `mashiro.chats.3` | 4 | 0 | 1262 | — |
| 5754 | `mashiro.chats.4` | 4 | 1 | 1263 | 1257 |
| 5755 | `mashiro.chats.5` | 4 | 1 | 1264 | 1258 |
| 5756 | `mashiro.chats.6` | 4 | 1 | 1265 | 1259 |
| 5757 | `ageha` | 4 | 0 | 1265 | — |
| 5758 | `ageha.hangouts.1` | 4 | 0 | 1265 | — |
| 5759 | `ageha.hangouts.2` | 4 | 0 | 1265 | — |
| 5760 | `ageha.hangouts.3` | 4 | 0 | 1265 | — |
| 5761 | `ageha.hangouts.4` | 4 | 0 | 1265 | — |
| 5762 | `ageha.chats.1` | 4 | 0 | 1265 | — |
| 5763 | `ageha.chats.2` | 4 | 0 | 1265 | — |
| 5764 | `ageha.chats.3` | 4 | 0 | 1265 | — |
| 5765 | `ageha.chats.4` | 4 | 2 | 1267 | 1260、1261 |
| 5766 | `ageha.chats.5` | 4 | 2 | 1269 | 1262、1263 |
| 5767 | `ageha.chats.6` | 4 | 2 | 1271 | 1264、1265 |
| 5768 | `samechan` | 4 | 1 | 1272 | 1266 |
| 5769 | `samechan.hangouts.1` | 4 | 0 | 1272 | — |
| 5770 | `samechan.hangouts.2` | 4 | 0 | 1272 | — |
| 5771 | `samechan.hangouts.3` | 4 | 0 | 1272 | — |
| 5772 | `samechan.hangouts.4` | 4 | 0 | 1272 | — |
| 5773 | `samechan.chats.1` | 4 | 0 | 1272 | — |
| 5774 | `samechan.chats.2` | 4 | 0 | 1272 | — |
| 5775 | `samechan.chats.3` | 4 | 1 | 1273 | 1267 |
| 5776 | `samechan.chats.4` | 4 | 0 | 1273 | — |
| 5777 | `samechan.chats.5` | 4 | 1 | 1274 | 1268 |
| 5778 | `samechan.chats.6` | 4 | 0 | 1274 | — |
| 5779 | `ayatori` | 4 | 1 | 1275 | 1269 |
| 5780 | `ayatori.hangouts.1` | 4 | 0 | 1275 | — |
| 5781 | `ayatori.hangouts.2` | 4 | 0 | 1275 | — |
| 5782 | `ayatori.hangouts.3` | 4 | 0 | 1275 | — |
| 5783 | `ayatori.hangouts.4` | 4 | 0 | 1275 | — |
| 5784 | `ayatori.chats.1` | 4 | 0 | 1275 | — |
| 5785 | `ayatori.chats.2` | 4 | 0 | 1275 | — |
| 5786 | `ayatori.chats.3` | 4 | 1 | 1276 | 1270 |
| 5787 | `ayatori.chats.4` | 4 | 3 | 1279 | 1271、1272、1273 |
| 5788 | `ayatori.chats.5` | 4 | 2 | 1281 | 1274、1275 |
| 5789 | `ayatori.chats.6` | 4 | 2 | 1283 | 1276、1277 |
| 5790 | `steve` | 4 | 0 | 1283 | — |
| 5791 | `steve.hangouts.1` | 4 | 0 | 1283 | — |
| 5792 | `steve.hangouts.2` | 4 | 1 | 1284 | 1278 |
| 5793 | `steve.hangouts.3` | 4 | 0 | 1284 | — |
| 5794 | `steve.hangouts.4` | 4 | 0 | 1284 | — |
| 5795 | `steve.chats.1` | 4 | 0 | 1284 | — |
| 5796 | `steve.chats.2` | 4 | 0 | 1284 | — |
| 5797 | `steve.chats.3` | 4 | 0 | 1284 | — |
| 5798 | `steve.chats.4` | 4 | 0 | 1284 | — |
| 5799 | `steve.chats.5` | 4 | 0 | 1284 | — |
| 5800 | `steve.chats.6` | 4 | 0 | 1284 | — |
| 5801 | `volk` | 4 | 0 | 1284 | — |
| 5802 | `volk.hangouts.1` | 4 | 0 | 1284 | — |
| 5803 | `volk.hangouts.2` | 4 | 0 | 1284 | — |
| 5804 | `volk.hangouts.3` | 4 | 0 | 1284 | — |
| 5805 | `volk.hangouts.4` | 4 | 0 | 1284 | — |
| 5806 | `volk.chats.1` | 4 | 0 | 1284 | — |
| 5807 | `volk.chats.2` | 4 | 0 | 1284 | — |
| 5808 | `volk.chats.3` | 4 | 1 | 1285 | 1279 |
| 5809 | `volk.chats.4` | 4 | 0 | 1285 | — |
| 5810 | `volk.chats.5` | 4 | 0 | 1285 | — |
| 5811 | `volk.chats.6` | 4 | 0 | 1285 | — |
| 5812 | `master_hookah` | 4 | 0 | 1285 | — |
| 5813 | `master_hookah.chats.1` | 4 | 1 | 1286 | 1280 |
| 5814 | `master_hookah.chats.2` | 4 | 0 | 1286 | — |
| 5815 | `master_hookah.chats.3` | 4 | 0 | 1286 | — |
| 5816 | `master_hookah.chats.4` | 4 | 0 | 1286 | — |
| 5817 | `master_hookah.chats.5` | 4 | 0 | 1286 | — |
| 5818 | `master_hookah.chats.6` | 4 | 1 | 1287 | 1281 |
| 5819 | `da_silva` | 4 | 0 | 1287 | — |
| 5820 | `da_silva.hangouts.1` | 4 | 0 | 1287 | — |
| 5821 | `da_silva.hangouts.2` | 4 | 0 | 1287 | — |
| 5822 | `da_silva.hangouts.3` | 4 | 0 | 1287 | — |
| 5823 | `da_silva.hangouts.4` | 4 | 0 | 1287 | — |
| 5824 | `da_silva.chats.1` | 4 | 0 | 1287 | — |
| 5825 | `da_silva.chats.2` | 4 | 0 | 1287 | — |
| 5826 | `da_silva.chats.3` | 4 | 0 | 1287 | — |
| 5827 | `da_silva.chats.4` | 4 | 0 | 1287 | — |
| 5828 | `da_silva.chats.5` | 4 | 0 | 1287 | — |
| 5829 | `da_silva.chats.6` | 4 | 0 | 1287 | — |

### `remake/data/lime_media.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5830 | `lime_media` | 4 | 0 | 1287 | — |

### `remake/data/lover.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5831 | `inviteConfirm` | 4 | 0 | 1287 | — |
| 5832 | `firstDate` | 4 | 0 | 1287 | — |
| 5833 | `anniversaryInvite` | 4 | 0 | 1287 | — |
| 5834 | `postponeLines` | 4 | 1 | 1288 | 1282 |
| 5835 | `inviteLines` | 4 | 0 | 1288 | — |
| 5836 | `inviteLinesMax` | 4 | 1 | 1289 | 1283 |
| 5837 | `declineLines` | 4 | 0 | 1289 | — |
| 5838 | `privateAccount` | 4 | 0 | 1289 | — |
| 5839 | `morning` | 4 | 1 | 1290 | 1284 |
| 5840 | `morning_away` | 4 | 2 | 1292 | 1285、1286 |
| 5841 | `morningStamp` | 4 | 1 | 1293 | 1287 |
| 5842 | `anniversary` | 4 | 1 | 1294 | 1288 |
| 5843 | `anniversary_away` | 4 | 0 | 1294 | — |
| 5844 | `gameday` | 4 | 2 | 1296 | 1289、1290 |
| 5845 | `gameday_rival` | 4 | 0 | 1296 | — |
| 5846 | `gameday_away` | 4 | 0 | 1296 | — |
| 5847 | `venues` | 4 | 0 | 1296 | — |
| 5848 | `dates.tsumugi` | 4 | 2 | 1298 | 1291、1292 |
| 5849 | `dates.tsumugi.topics.1` | 4 | 1 | 1299 | 1293 |
| 5850 | `dates.tsumugi.topics.2` | 4 | 0 | 1299 | — |
| 5851 | `dates.tsumugi.topics.3` | 4 | 0 | 1299 | — |
| 5852 | `dates.tsumugi.topics.4` | 4 | 0 | 1299 | — |
| 5853 | `dates.tsumugi.topics.5` | 4 | 0 | 1299 | — |
| 5854 | `dates.tsumugi.topics.6` | 4 | 0 | 1299 | — |
| 5855 | `dates.minto` | 4 | 1 | 1300 | 1294 |
| 5856 | `dates.minto.topics.1` | 4 | 1 | 1301 | 1295 |
| 5857 | `dates.minto.topics.2` | 4 | 0 | 1301 | — |
| 5858 | `dates.minto.topics.3` | 4 | 0 | 1301 | — |
| 5859 | `dates.minto.topics.4` | 4 | 0 | 1301 | — |
| 5860 | `dates.minto.topics.5` | 4 | 0 | 1301 | — |
| 5861 | `dates.minto.topics.6` | 4 | 0 | 1301 | — |
| 5862 | `dates.rio` | 4 | 1 | 1302 | 1296 |
| 5863 | `dates.rio.topics.1` | 4 | 0 | 1302 | — |
| 5864 | `dates.rio.topics.2` | 4 | 0 | 1302 | — |
| 5865 | `dates.rio.topics.3` | 4 | 1 | 1303 | 1297 |
| 5866 | `dates.rio.topics.4` | 4 | 1 | 1304 | 1298 |
| 5867 | `dates.rio.topics.5` | 4 | 0 | 1304 | — |
| 5868 | `dates.rio.topics.6` | 4 | 0 | 1304 | — |
| 5869 | `dates.ageha` | 4 | 1 | 1305 | 1299 |
| 5870 | `dates.ageha.topics.1` | 4 | 0 | 1305 | — |
| 5871 | `dates.ageha.topics.2` | 4 | 0 | 1305 | — |
| 5872 | `dates.ageha.topics.3` | 4 | 0 | 1305 | — |
| 5873 | `dates.ageha.topics.4` | 4 | 0 | 1305 | — |
| 5874 | `dates.ageha.topics.5` | 4 | 0 | 1305 | — |
| 5875 | `dates.ageha.topics.6` | 4 | 1 | 1306 | 1300 |
| 5876 | `dates.hiyori` | 4 | 1 | 1307 | 1301 |
| 5877 | `dates.hiyori.topics.1` | 4 | 0 | 1307 | — |
| 5878 | `dates.hiyori.topics.2` | 4 | 0 | 1307 | — |
| 5879 | `dates.hiyori.topics.3` | 4 | 1 | 1308 | 1302 |
| 5880 | `dates.hiyori.topics.4` | 4 | 0 | 1308 | — |
| 5881 | `dates.hiyori.topics.5` | 4 | 0 | 1308 | — |
| 5882 | `dates.hiyori.topics.6` | 4 | 1 | 1309 | 1303 |
| 5883 | `dates.samechan` | 4 | 2 | 1311 | 1304、1305 |
| 5884 | `dates.samechan.topics.1` | 4 | 0 | 1311 | — |
| 5885 | `dates.samechan.topics.2` | 4 | 0 | 1311 | — |
| 5886 | `dates.samechan.topics.3` | 4 | 0 | 1311 | — |
| 5887 | `dates.samechan.topics.4` | 4 | 0 | 1311 | — |
| 5888 | `dates.samechan.topics.5` | 4 | 0 | 1311 | — |
| 5889 | `dates.samechan.topics.6` | 4 | 0 | 1311 | — |
| 5890 | `shortDates.tsumugi.kemurikusa` | 4 | 0 | 1311 | — |
| 5891 | `shortDates.tsumugi.eden` | 4 | 0 | 1311 | — |
| 5892 | `shortDates.tsumugi.pepermint` | 4 | 0 | 1311 | — |
| 5893 | `shortDates.tsumugi.hideaway` | 4 | 0 | 1311 | — |
| 5894 | `shortDates.minto.kemurikusa` | 4 | 0 | 1311 | — |
| 5895 | `shortDates.minto.eden` | 4 | 0 | 1311 | — |
| 5896 | `shortDates.minto.hideaway` | 4 | 0 | 1311 | — |
| 5897 | `shortDates.rio.kemurikusa` | 4 | 0 | 1311 | — |
| 5898 | `shortDates.rio.eden` | 4 | 0 | 1311 | — |
| 5899 | `shortDates.rio.pepermint` | 4 | 0 | 1311 | — |
| 5900 | `shortDates.rio.hideaway` | 4 | 0 | 1311 | — |
| 5901 | `shortDates.ageha.kemurikusa` | 4 | 0 | 1311 | — |
| 5902 | `shortDates.ageha.eden` | 4 | 0 | 1311 | — |
| 5903 | `shortDates.ageha.pepermint` | 4 | 0 | 1311 | — |
| 5904 | `shortDates.ageha.hideaway` | 4 | 0 | 1311 | — |
| 5905 | `shortDates.hiyori.kemurikusa` | 4 | 0 | 1311 | — |
| 5906 | `shortDates.hiyori.eden` | 4 | 0 | 1311 | — |
| 5907 | `shortDates.hiyori.pepermint` | 4 | 0 | 1311 | — |
| 5908 | `shortDates.hiyori.hideaway` | 4 | 0 | 1311 | — |
| 5909 | `shortDates.samechan.kemurikusa` | 4 | 0 | 1311 | — |
| 5910 | `shortDates.samechan.eden` | 4 | 0 | 1311 | — |
| 5911 | `shortDates.samechan.pepermint` | 4 | 0 | 1311 | — |
| 5912 | `shortDates.samechan.hideaway` | 4 | 0 | 1311 | — |
| 5913 | `inviteOpening` | 4 | 0 | 1311 | — |
| 5914 | `misfire` | 4 | 0 | 1311 | — |
| 5915 | `strain` | 4 | 1 | 1312 | 1306 |

### `remake/data/status_texts.json`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5916 | `status_texts` | 4 | 0 | 1312 | — |

## [日常・店番・手帳](coverage/06.md)

### `remake/js/daily/axe-bar-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5917 | `axe-bar-data` | 3 | 0 | 1312 | — |

### `remake/js/daily/axe-bar.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5918 | `modes` | 5 | 0 | 1312 | — |
| 5919 | `careerLine` | 5 | 0 | 1312 | — |
| 5920 | `openAxeBar` | 5 | 5 | 1317 | 1439、1440、1441、1442、1443 |

### `remake/js/daily/battle-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5921 | `battle-trial` | 3 | 0 | 1317 | — |

### `remake/js/daily/bonds.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5922 | `bonds` | 3 | 0 | 1317 | — |

### `remake/js/daily/calendar.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5923 | `prepareHiyoriRoute` | 3 | 0 | 1317 | — |
| 5924 | `runDaily` | 3 | 0 | 1317 | — |
| 5925 | `dayTitle` | 3 | 0 | 1317 | — |
| 5926 | `countdownText` | 3 | 0 | 1317 | — |
| 5927 | `phoneButton` | 3 | 1 | 1318 | 1444 |
| 5928 | `confirmLimeReminder` | 3 | 2 | 1320 | 1445、1446 |
| 5929 | `day1Errands` | 3 | 0 | 1320 | — |
| 5930 | `registerTournament` | 3 | 0 | 1320 | — |
| 5931 | `DELIVERIES` | 3 | 0 | 1320 | — |
| 5932 | `regularCustomerStory` | 3 | 0 | 1320 | — |
| 5933 | `deliver` | 3 | 0 | 1320 | — |
| 5934 | `staminaGuard` | 3 | 0 | 1320 | — |
| 5935 | `confirmRespecClose` | 3 | 0 | 1320 | — |
| 5936 | `visitWarning` | 3 | 0 | 1320 | — |
| 5937 | `confirmVisitExp` | 3 | 0 | 1320 | — |
| 5938 | `takeAction` | 3 | 0 | 1320 | — |
| 5939 | `performSpotAction` | 3 | 0 | 1320 | — |
| 5940 | `postponeUnaffordableInvitation` | 3 | 0 | 1320 | — |
| 5941 | `guardInvitation` | 3 | 0 | 1320 | — |
| 5942 | `travelToInvitation` | 3 | 0 | 1320 | — |
| 5943 | `prepareBookedDate` | 3 | 1 | 1321 | 1447 |
| 5944 | `cancelSamechanAppointment` | 3 | 0 | 1321 | — |
| 5945 | `afterAction` | 3 | 0 | 1321 | — |
| 5946 | `endDay` | 3 | 0 | 1321 | — |
| 5947 | `advanceDay` | 3 | 0 | 1321 | — |

### `remake/js/daily/cinema.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5948 | `cinema` | 3 | 0 | 1321 | — |

### `remake/js/daily/city-guests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5949 | `city-guests` | 3 | 0 | 1321 | — |

### `remake/js/daily/date-scene.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5950 | `date-scene` | 3 | 0 | 1321 | — |

### `remake/js/daily/dj-club.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5951 | `dj-club` | 3 | 0 | 1321 | — |

### `remake/js/daily/facility-icons.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5952 | `facility-icons` | 3 | 0 | 1321 | — |

### `remake/js/daily/floor-chats.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 5953 | `CHAT_COMMON.L20` | 3 | 1 | 1322 | 1448 |
| 5954 | `CHAT_COMMON.L21` | 3 | 0 | 1322 | — |
| 5955 | `CHAT_COMMON.L22` | 3 | 1 | 1323 | 1449 |
| 5956 | `CHAT_COMMON.L23` | 3 | 0 | 1323 | — |
| 5957 | `CHAT_COMMON.L24` | 3 | 1 | 1324 | 1450 |
| 5958 | `CHAT_COMMON.L25` | 3 | 0 | 1324 | — |
| 5959 | `CHAT_COMMON.L26` | 3 | 1 | 1325 | 1451 |
| 5960 | `CHAT_COMMON.L27` | 3 | 0 | 1325 | — |
| 5961 | `CHAT_COMMON.L28` | 3 | 0 | 1325 | — |
| 5962 | `CHAT_COMMON.L29` | 3 | 0 | 1325 | — |
| 5963 | `CHAT_COMMON.L30` | 3 | 0 | 1325 | — |
| 5964 | `CHAT_COMMON.L31` | 3 | 0 | 1325 | — |
| 5965 | `CHAT_COMMON.L32` | 3 | 0 | 1325 | — |
| 5966 | `CHAT_COMMON.L33` | 3 | 0 | 1325 | — |
| 5967 | `CHAT_COMMON.L34` | 3 | 0 | 1325 | — |
| 5968 | `CHAT_COMMON.L35` | 3 | 1 | 1326 | 1452 |
| 5969 | `CHAT_COMMON.L36` | 3 | 0 | 1326 | — |
| 5970 | `CHAT_COMMON.L37` | 3 | 0 | 1326 | — |
| 5971 | `CHAT_COMMON.L38` | 3 | 0 | 1326 | — |
| 5972 | `CHAT_COMMON.L39` | 3 | 1 | 1327 | 1453 |
| 5973 | `CHAT_COMMON.L40` | 3 | 1 | 1328 | 1454 |
| 5974 | `CHAT_COMMON.L41` | 3 | 0 | 1328 | — |
| 5975 | `CHAT_COMMON.L42` | 3 | 0 | 1328 | — |
| 5976 | `CHAT_COMMON.L43` | 3 | 1 | 1329 | 1455 |
| 5977 | `CHAT_COMMON.L44` | 3 | 0 | 1329 | — |
| 5978 | `CHAT_COMMON.L45` | 3 | 0 | 1329 | — |
| 5979 | `CHAT_COMMON.L46` | 3 | 0 | 1329 | — |
| 5980 | `CHAT_COMMON.L47` | 3 | 0 | 1329 | — |
| 5981 | `CHAT_COMMON.L48` | 3 | 0 | 1329 | — |
| 5982 | `CHAT_COMMON.L49` | 3 | 1 | 1330 | 1456 |
| 5983 | `CHAT_COMMON.L50` | 3 | 0 | 1330 | — |
| 5984 | `CHAT_COMMON.L51` | 3 | 0 | 1330 | — |
| 5985 | `CHAT_COMMON.L52` | 3 | 0 | 1330 | — |
| 5986 | `CHAT_COMMON.L53` | 3 | 0 | 1330 | — |
| 5987 | `CHAT_COMMON.L54` | 3 | 0 | 1330 | — |
| 5988 | `CHAT_COMMON.L55` | 3 | 0 | 1330 | — |
| 5989 | `CHAT_COMMON.L56` | 3 | 0 | 1330 | — |
| 5990 | `CHAT_COMMON.L57` | 3 | 1 | 1331 | 1457 |
| 5991 | `CHAT_COMMON.L58` | 3 | 0 | 1331 | — |
| 5992 | `CHAT_COMMON.L59` | 3 | 0 | 1331 | — |
| 5993 | `CHAT_COMMON.L60` | 3 | 0 | 1331 | — |
| 5994 | `CHAT_COMMON.L61` | 3 | 0 | 1331 | — |
| 5995 | `CHAT_COMMON.L62` | 3 | 0 | 1331 | — |
| 5996 | `CHAT_COMMON.L63` | 3 | 0 | 1331 | — |
| 5997 | `CHAT_COMMON.L64` | 3 | 0 | 1331 | — |
| 5998 | `CHAT_COMMON.L65` | 3 | 0 | 1331 | — |
| 5999 | `CHAT_COMMON.L66` | 3 | 0 | 1331 | — |
| 6000 | `CHAT_COMMON.L67` | 3 | 0 | 1331 | — |
| 6001 | `CHAT_COMMON.L69` | 3 | 0 | 1331 | — |
| 6002 | `CHAT_COMMON.L70` | 3 | 0 | 1331 | — |
| 6003 | `CHAT_COMMON.L71` | 3 | 0 | 1331 | — |
| 6004 | `CHAT_COMMON.L72` | 3 | 0 | 1331 | — |
| 6005 | `CHAT_COMMON.L73` | 3 | 0 | 1331 | — |
| 6006 | `CHAT_COMMON.L74` | 3 | 0 | 1331 | — |
| 6007 | `CHAT_TONARI.L81` | 3 | 0 | 1331 | — |
| 6008 | `CHAT_TONARI.L82` | 3 | 0 | 1331 | — |
| 6009 | `CHAT_TONARI.L83` | 3 | 0 | 1331 | — |
| 6010 | `CHAT_TONARI.L84` | 3 | 0 | 1331 | — |
| 6011 | `CHAT_TONARI.L85` | 3 | 0 | 1331 | — |
| 6012 | `CHAT_TONARI.L86` | 3 | 0 | 1331 | — |
| 6013 | `CHAT_TONARI.L87` | 3 | 0 | 1331 | — |
| 6014 | `CHAT_TONARI.L88` | 3 | 0 | 1331 | — |
| 6015 | `CHAT_TONARI.L89` | 3 | 1 | 1332 | 1458 |
| 6016 | `CHAT_TONARI.L90` | 3 | 0 | 1332 | — |
| 6017 | `CHAT_TONARI.L91` | 3 | 0 | 1332 | — |
| 6018 | `CHAT_TONARI.L92` | 3 | 0 | 1332 | — |
| 6019 | `CHAT_TONARI.L93` | 3 | 0 | 1332 | — |
| 6020 | `CHAT_TONARI.L94` | 3 | 0 | 1332 | — |
| 6021 | `CHAT_TONARI.L95` | 3 | 0 | 1332 | — |
| 6022 | `CHAT_TONARI.L96` | 3 | 0 | 1332 | — |
| 6023 | `CHAT_TONARI.L97` | 3 | 1 | 1333 | 1459 |
| 6024 | `CHAT_TONARI.L98` | 3 | 0 | 1333 | — |
| 6025 | `CHAT_TONARI.L99` | 3 | 0 | 1333 | — |
| 6026 | `CHAT_TONARI.L100` | 3 | 0 | 1333 | — |
| 6027 | `CHAT_TONARI.L101` | 3 | 0 | 1333 | — |
| 6028 | `CHAT_TONARI.L102` | 3 | 0 | 1333 | — |
| 6029 | `CHAT_TONARI.L103` | 3 | 0 | 1333 | — |
| 6030 | `CHAT_TONARI.L104` | 3 | 1 | 1334 | 1460 |
| 6031 | `CHAT_TONARI.L105` | 3 | 0 | 1334 | — |
| 6032 | `CHAT_TONARI.L106` | 3 | 0 | 1334 | — |
| 6033 | `CHAT_TONARI.L107` | 3 | 0 | 1334 | — |
| 6034 | `CHAT_TONARI.L108` | 3 | 0 | 1334 | — |
| 6035 | `CHAT_TONARI.L109` | 3 | 0 | 1334 | — |
| 6036 | `CHAT_TONARI.L110` | 3 | 0 | 1334 | — |
| 6037 | `CHAT_TONARI.L111` | 3 | 0 | 1334 | — |
| 6038 | `CHAT_TONARI.L112` | 3 | 0 | 1334 | — |
| 6039 | `CHAT_TONARI.L115` | 3 | 1 | 1335 | 1461 |
| 6040 | `CHAT_TONARI.L116` | 3 | 0 | 1335 | — |
| 6041 | `CHAT_TONARI.L117` | 3 | 0 | 1335 | — |
| 6042 | `CHAT_TONARI.L118` | 3 | 1 | 1336 | 1462 |
| 6043 | `CHAT_TONARI.L119` | 3 | 0 | 1336 | — |
| 6044 | `CHAT_TONARI.L120` | 3 | 0 | 1336 | — |
| 6045 | `CHAT_TONARI.L121` | 3 | 0 | 1336 | — |
| 6046 | `CHAT_TONARI.L122` | 3 | 0 | 1336 | — |
| 6047 | `CHAT_TONARI.L123` | 3 | 0 | 1336 | — |
| 6048 | `CHAT_TONARI.L124` | 3 | 0 | 1336 | — |
| 6049 | `CHAT_TONARI.L125` | 3 | 0 | 1336 | — |
| 6050 | `CHAT_TONARI.L126` | 3 | 0 | 1336 | — |
| 6051 | `CHAT_TONARI.L127` | 3 | 0 | 1336 | — |
| 6052 | `CHAT_TONARI.L128` | 3 | 0 | 1336 | — |
| 6053 | `CHAT_TONARI.L129` | 3 | 1 | 1337 | 1463 |
| 6054 | `CHAT_TONARI.L130` | 3 | 0 | 1337 | — |
| 6055 | `CHAT_TONARI.L131` | 3 | 0 | 1337 | — |
| 6056 | `CHAT_TONARI.L132` | 3 | 0 | 1337 | — |
| 6057 | `CHAT_TONARI.L133` | 3 | 0 | 1337 | — |
| 6058 | `CHAT_TONARI.L134` | 3 | 0 | 1337 | — |
| 6059 | `CHAT_TONARI.L135` | 3 | 0 | 1337 | — |
| 6060 | `CHAT_TONARI.L136` | 3 | 1 | 1338 | 1464 |
| 6061 | `CHAT_TONARI.L137` | 3 | 1 | 1339 | 1465 |
| 6062 | `CHAT_TONARI.L138` | 3 | 0 | 1339 | — |
| 6063 | `CHAT_TONARI.L139` | 3 | 0 | 1339 | — |
| 6064 | `CHAT_TONARI.L140` | 3 | 0 | 1339 | — |
| 6065 | `CHAT_TONARI.L141` | 3 | 0 | 1339 | — |
| 6066 | `CHAT_TONARI.L142` | 3 | 0 | 1339 | — |
| 6067 | `CHAT_TONARI.L143` | 3 | 0 | 1339 | — |
| 6068 | `CHAT_TONARI.L144` | 3 | 0 | 1339 | — |
| 6069 | `CHAT_TONARI.L145` | 3 | 0 | 1339 | — |
| 6070 | `CHAT_TONARI.L146` | 3 | 0 | 1339 | — |
| 6071 | `CHAT_TONARI.L149` | 3 | 0 | 1339 | — |
| 6072 | `CHAT_TONARI.L150` | 3 | 0 | 1339 | — |
| 6073 | `CHAT_TONARI.L151` | 3 | 0 | 1339 | — |
| 6074 | `CHAT_TONARI.L152` | 3 | 0 | 1339 | — |
| 6075 | `CHAT_TONARI.L153` | 3 | 1 | 1340 | 1466 |
| 6076 | `CHAT_TONARI.L154` | 3 | 0 | 1340 | — |
| 6077 | `CHAT_TONARI.L155` | 3 | 0 | 1340 | — |
| 6078 | `CHAT_TONARI.L156` | 3 | 0 | 1340 | — |
| 6079 | `CHAT_TONARI.L157` | 3 | 0 | 1340 | — |
| 6080 | `CHAT_TONARI.L158` | 3 | 1 | 1341 | 1467 |
| 6081 | `CHAT_TONARI.L159` | 3 | 0 | 1341 | — |
| 6082 | `CHAT_TONARI.L160` | 3 | 0 | 1341 | — |
| 6083 | `CHAT_TONARI.L161` | 3 | 0 | 1341 | — |
| 6084 | `CHAT_TONARI.L162` | 3 | 0 | 1341 | — |
| 6085 | `CHAT_TONARI.L163` | 3 | 0 | 1341 | — |
| 6086 | `CHAT_TONARI.L164` | 3 | 0 | 1341 | — |
| 6087 | `CHAT_TONARI.L165` | 3 | 0 | 1341 | — |
| 6088 | `CHAT_TONARI.L166` | 3 | 0 | 1341 | — |
| 6089 | `CHAT_TONARI.L167` | 3 | 0 | 1341 | — |
| 6090 | `CHAT_TONARI.L168` | 3 | 1 | 1342 | 1468 |
| 6091 | `CHAT_TONARI.L169` | 3 | 0 | 1342 | — |
| 6092 | `CHAT_TONARI.L170` | 3 | 0 | 1342 | — |
| 6093 | `CHAT_TONARI.L171` | 3 | 0 | 1342 | — |
| 6094 | `CHAT_TONARI.L172` | 3 | 0 | 1342 | — |
| 6095 | `CHAT_TONARI.L173` | 3 | 0 | 1342 | — |
| 6096 | `CHAT_TONARI.L174` | 3 | 0 | 1342 | — |
| 6097 | `CHAT_TONARI.L175` | 3 | 0 | 1342 | — |
| 6098 | `CHAT_TONARI.L176` | 3 | 0 | 1342 | — |
| 6099 | `CHAT_TONARI.L177` | 3 | 0 | 1342 | — |
| 6100 | `CHAT_TONARI.L178` | 3 | 0 | 1342 | — |
| 6101 | `CHAT_TONARI.L179` | 3 | 0 | 1342 | — |
| 6102 | `CHAT_TONARI.L180` | 3 | 0 | 1342 | — |
| 6103 | `CHAT_MUKAI.L187` | 3 | 0 | 1342 | — |
| 6104 | `CHAT_MUKAI.L188` | 3 | 0 | 1342 | — |
| 6105 | `CHAT_MUKAI.L189` | 3 | 0 | 1342 | — |
| 6106 | `CHAT_MUKAI.L190` | 3 | 0 | 1342 | — |
| 6107 | `CHAT_MUKAI.L191` | 3 | 0 | 1342 | — |
| 6108 | `CHAT_MUKAI.L192` | 3 | 0 | 1342 | — |
| 6109 | `CHAT_MUKAI.L193` | 3 | 0 | 1342 | — |
| 6110 | `CHAT_MUKAI.L194` | 3 | 0 | 1342 | — |
| 6111 | `CHAT_MUKAI.L195` | 3 | 0 | 1342 | — |
| 6112 | `CHAT_MUKAI.L196` | 3 | 0 | 1342 | — |
| 6113 | `CHAT_MUKAI.L197` | 3 | 0 | 1342 | — |
| 6114 | `CHAT_MUKAI.L198` | 3 | 0 | 1342 | — |
| 6115 | `CHAT_MUKAI.L199` | 3 | 0 | 1342 | — |
| 6116 | `CHAT_MUKAI.L200` | 3 | 0 | 1342 | — |
| 6117 | `CHAT_MUKAI.L201` | 3 | 0 | 1342 | — |
| 6118 | `CHAT_MUKAI.L202` | 3 | 0 | 1342 | — |
| 6119 | `CHAT_MUKAI.L203` | 3 | 0 | 1342 | — |
| 6120 | `CHAT_MUKAI.L204` | 3 | 0 | 1342 | — |
| 6121 | `CHAT_MUKAI.L205` | 3 | 0 | 1342 | — |
| 6122 | `CHAT_MUKAI.L206` | 3 | 0 | 1342 | — |
| 6123 | `CHAT_MUKAI.L207` | 3 | 0 | 1342 | — |
| 6124 | `CHAT_MUKAI.L208` | 3 | 0 | 1342 | — |
| 6125 | `CHAT_MUKAI.L209` | 3 | 1 | 1343 | 1469 |
| 6126 | `CHAT_MUKAI.L210` | 3 | 0 | 1343 | — |
| 6127 | `CHAT_MUKAI.L211` | 3 | 1 | 1344 | 1470 |
| 6128 | `CHAT_MUKAI.L212` | 3 | 0 | 1344 | — |
| 6129 | `CHAT_MUKAI.L213` | 3 | 0 | 1344 | — |
| 6130 | `CHAT_MUKAI.L214` | 3 | 0 | 1344 | — |
| 6131 | `CHAT_MUKAI.L215` | 3 | 1 | 1345 | 1471 |
| 6132 | `CHAT_MUKAI.L216` | 3 | 1 | 1346 | 1472 |
| 6133 | `CHAT_MUKAI.L217` | 3 | 0 | 1346 | — |
| 6134 | `CHAT_MUKAI.L218` | 3 | 0 | 1346 | — |
| 6135 | `CHAT_MUKAI.L220` | 3 | 0 | 1346 | — |
| 6136 | `CHAT_MUKAI.L221` | 3 | 0 | 1346 | — |
| 6137 | `CHAT_MUKAI.L224` | 3 | 0 | 1346 | — |
| 6138 | `CHAT_MUKAI.L225` | 3 | 0 | 1346 | — |
| 6139 | `CHAT_MUKAI.L226` | 3 | 0 | 1346 | — |
| 6140 | `CHAT_MUKAI.L227` | 3 | 0 | 1346 | — |
| 6141 | `CHAT_MUKAI.L228` | 3 | 0 | 1346 | — |
| 6142 | `CHAT_MUKAI.L229` | 3 | 0 | 1346 | — |
| 6143 | `CHAT_MUKAI.L230` | 3 | 0 | 1346 | — |
| 6144 | `CHAT_MUKAI.L231` | 3 | 0 | 1346 | — |
| 6145 | `CHAT_MUKAI.L232` | 3 | 0 | 1346 | — |
| 6146 | `CHAT_MUKAI.L233` | 3 | 0 | 1346 | — |
| 6147 | `CHAT_MUKAI.L234` | 3 | 0 | 1346 | — |
| 6148 | `CHAT_MUKAI.L235` | 3 | 1 | 1347 | 1473 |
| 6149 | `CHAT_MUKAI.L236` | 3 | 0 | 1347 | — |
| 6150 | `CHAT_MUKAI.L237` | 3 | 0 | 1347 | — |
| 6151 | `CHAT_MUKAI.L238` | 3 | 0 | 1347 | — |
| 6152 | `CHAT_MUKAI.L239` | 3 | 1 | 1348 | 1474 |
| 6153 | `CHAT_MUKAI.L240` | 3 | 0 | 1348 | — |
| 6154 | `CHAT_MUKAI.L241` | 3 | 0 | 1348 | — |
| 6155 | `CHAT_MUKAI.L242` | 3 | 0 | 1348 | — |
| 6156 | `CHAT_MUKAI.L243` | 3 | 0 | 1348 | — |
| 6157 | `CHAT_MUKAI.L244` | 3 | 0 | 1348 | — |
| 6158 | `CHAT_MUKAI.L245` | 3 | 1 | 1349 | 1475 |
| 6159 | `CHAT_MUKAI.L246` | 3 | 0 | 1349 | — |
| 6160 | `CHAT_MUKAI.L247` | 3 | 0 | 1349 | — |
| 6161 | `CHAT_MUKAI.L248` | 3 | 0 | 1349 | — |
| 6162 | `CHAT_MUKAI.L249` | 3 | 0 | 1349 | — |
| 6163 | `CHAT_MUKAI.L250` | 3 | 1 | 1350 | 1476 |
| 6164 | `CHAT_MUKAI.L251` | 3 | 0 | 1350 | — |
| 6165 | `CHAT_MUKAI.L252` | 3 | 0 | 1350 | — |
| 6166 | `CHAT_MUKAI.L253` | 3 | 0 | 1350 | — |
| 6167 | `CHAT_MUKAI.L254` | 3 | 0 | 1350 | — |
| 6168 | `CHAT_MUKAI.L255` | 3 | 0 | 1350 | — |
| 6169 | `CHAT_MUKAI.L258` | 3 | 0 | 1350 | — |
| 6170 | `CHAT_MUKAI.L259` | 3 | 0 | 1350 | — |
| 6171 | `CHAT_MUKAI.L260` | 3 | 0 | 1350 | — |
| 6172 | `CHAT_MUKAI.L261` | 3 | 0 | 1350 | — |
| 6173 | `CHAT_MUKAI.L262` | 3 | 0 | 1350 | — |
| 6174 | `CHAT_MUKAI.L263` | 3 | 0 | 1350 | — |
| 6175 | `CHAT_MUKAI.L264` | 3 | 0 | 1350 | — |
| 6176 | `CHAT_MUKAI.L265` | 3 | 0 | 1350 | — |
| 6177 | `CHAT_MUKAI.L266` | 3 | 0 | 1350 | — |
| 6178 | `CHAT_MUKAI.L267` | 3 | 0 | 1350 | — |
| 6179 | `CHAT_MUKAI.L268` | 3 | 0 | 1350 | — |
| 6180 | `CHAT_MUKAI.L269` | 3 | 0 | 1350 | — |
| 6181 | `CHAT_MUKAI.L270` | 3 | 0 | 1350 | — |
| 6182 | `CHAT_MUKAI.L271` | 3 | 0 | 1350 | — |
| 6183 | `CHAT_MUKAI.L272` | 3 | 0 | 1350 | — |
| 6184 | `CHAT_MUKAI.L273` | 3 | 0 | 1350 | — |
| 6185 | `CHAT_MUKAI.L274` | 3 | 1 | 1351 | 1477 |
| 6186 | `CHAT_MUKAI.L275` | 3 | 0 | 1351 | — |
| 6187 | `CHAT_MUKAI.L276` | 3 | 0 | 1351 | — |
| 6188 | `CHAT_MUKAI.L277` | 3 | 0 | 1351 | — |
| 6189 | `CHAT_MUKAI.L278` | 3 | 1 | 1352 | 1478 |
| 6190 | `CHAT_MUKAI.L279` | 3 | 0 | 1352 | — |
| 6191 | `CHAT_MUKAI.L280` | 3 | 1 | 1353 | 1479 |
| 6192 | `CHAT_MUKAI.L281` | 3 | 0 | 1353 | — |
| 6193 | `CHAT_MUKAI.L282` | 3 | 0 | 1353 | — |
| 6194 | `CHAT_MUKAI.L283` | 3 | 0 | 1353 | — |
| 6195 | `CHAT_MUKAI.L284` | 3 | 1 | 1354 | 1480 |
| 6196 | `CHAT_MUKAI.L285` | 3 | 0 | 1354 | — |
| 6197 | `CHAT_MUKAI.L286` | 3 | 0 | 1354 | — |
| 6198 | `CHAT_MUKAI.L287` | 3 | 1 | 1355 | 1481 |
| 6199 | `CHAT_MUKAI.L288` | 3 | 0 | 1355 | — |
| 6200 | `CHAT_MUKAI.L289` | 3 | 0 | 1355 | — |
| 6201 | `CHAT_DUBAI.L296` | 3 | 0 | 1355 | — |
| 6202 | `CHAT_DUBAI.L297` | 3 | 0 | 1355 | — |
| 6203 | `CHAT_DUBAI.L298` | 3 | 0 | 1355 | — |
| 6204 | `CHAT_DUBAI.L299` | 3 | 0 | 1355 | — |
| 6205 | `CHAT_DUBAI.L300` | 3 | 1 | 1356 | 1482 |
| 6206 | `CHAT_DUBAI.L301` | 3 | 0 | 1356 | — |
| 6207 | `CHAT_DUBAI.L302` | 3 | 0 | 1356 | — |
| 6208 | `CHAT_DUBAI.L303` | 3 | 0 | 1356 | — |
| 6209 | `CHAT_DUBAI.L304` | 3 | 0 | 1356 | — |
| 6210 | `CHAT_DUBAI.L305` | 3 | 0 | 1356 | — |
| 6211 | `CHAT_DUBAI.L306` | 3 | 0 | 1356 | — |
| 6212 | `CHAT_DUBAI.L307` | 3 | 0 | 1356 | — |
| 6213 | `CHAT_DUBAI.L308` | 3 | 0 | 1356 | — |
| 6214 | `CHAT_DUBAI.L309` | 3 | 0 | 1356 | — |
| 6215 | `CHAT_DUBAI.L310` | 3 | 0 | 1356 | — |
| 6216 | `CHAT_DUBAI.L311` | 3 | 0 | 1356 | — |
| 6217 | `CHAT_DUBAI.L312` | 3 | 0 | 1356 | — |
| 6218 | `CHAT_DUBAI.L313` | 3 | 0 | 1356 | — |
| 6219 | `CHAT_DUBAI.L314` | 3 | 1 | 1357 | 1483 |
| 6220 | `CHAT_DUBAI.L315` | 3 | 0 | 1357 | — |
| 6221 | `CHAT_DUBAI.L316` | 3 | 0 | 1357 | — |
| 6222 | `CHAT_DUBAI.L317` | 3 | 0 | 1357 | — |
| 6223 | `CHAT_DUBAI.L318` | 3 | 0 | 1357 | — |
| 6224 | `CHAT_DUBAI.L319` | 3 | 0 | 1357 | — |
| 6225 | `CHAT_DUBAI.L320` | 3 | 0 | 1357 | — |
| 6226 | `CHAT_DUBAI.L321` | 3 | 0 | 1357 | — |
| 6227 | `CHAT_DUBAI.L322` | 3 | 1 | 1358 | 1484 |
| 6228 | `CHAT_DUBAI.L323` | 3 | 1 | 1359 | 1485 |
| 6229 | `CHAT_DUBAI.L324` | 3 | 0 | 1359 | — |
| 6230 | `CHAT_DUBAI.L325` | 3 | 1 | 1360 | 1486 |
| 6231 | `CHAT_DUBAI.L326` | 3 | 0 | 1360 | — |
| 6232 | `CHAT_DUBAI.L327` | 3 | 1 | 1361 | 1487 |
| 6233 | `CHAT_DUBAI.L330` | 3 | 0 | 1361 | — |
| 6234 | `CHAT_DUBAI.L331` | 3 | 1 | 1362 | 1488 |
| 6235 | `CHAT_DUBAI.L332` | 3 | 0 | 1362 | — |
| 6236 | `CHAT_DUBAI.L333` | 3 | 0 | 1362 | — |
| 6237 | `CHAT_DUBAI.L334` | 3 | 0 | 1362 | — |
| 6238 | `CHAT_DUBAI.L335` | 3 | 0 | 1362 | — |
| 6239 | `CHAT_DUBAI.L336` | 3 | 0 | 1362 | — |
| 6240 | `CHAT_DUBAI.L337` | 3 | 0 | 1362 | — |
| 6241 | `CHAT_DUBAI.L338` | 3 | 0 | 1362 | — |
| 6242 | `CHAT_DUBAI.L339` | 3 | 0 | 1362 | — |
| 6243 | `CHAT_DUBAI.L340` | 3 | 0 | 1362 | — |
| 6244 | `CHAT_DUBAI.L341` | 3 | 0 | 1362 | — |
| 6245 | `CHAT_DUBAI.L342` | 3 | 0 | 1362 | — |
| 6246 | `CHAT_DUBAI.L343` | 3 | 0 | 1362 | — |
| 6247 | `CHAT_DUBAI.L344` | 3 | 0 | 1362 | — |
| 6248 | `CHAT_DUBAI.L345` | 3 | 1 | 1363 | 1489 |
| 6249 | `CHAT_DUBAI.L346` | 3 | 0 | 1363 | — |
| 6250 | `CHAT_DUBAI.L347` | 3 | 0 | 1363 | — |
| 6251 | `CHAT_DUBAI.L348` | 3 | 0 | 1363 | — |
| 6252 | `CHAT_DUBAI.L349` | 3 | 0 | 1363 | — |
| 6253 | `CHAT_DUBAI.L350` | 3 | 0 | 1363 | — |
| 6254 | `CHAT_DUBAI.L351` | 3 | 0 | 1363 | — |
| 6255 | `CHAT_DUBAI.L352` | 3 | 0 | 1363 | — |
| 6256 | `CHAT_DUBAI.L353` | 3 | 0 | 1363 | — |
| 6257 | `CHAT_DUBAI.L354` | 3 | 0 | 1363 | — |
| 6258 | `CHAT_DUBAI.L355` | 3 | 0 | 1363 | — |
| 6259 | `CHAT_DUBAI.L356` | 3 | 0 | 1363 | — |
| 6260 | `CHAT_DUBAI.L357` | 3 | 0 | 1363 | — |
| 6261 | `CHAT_DUBAI.L358` | 3 | 0 | 1363 | — |
| 6262 | `CHAT_DUBAI.L359` | 3 | 0 | 1363 | — |
| 6263 | `CHAT_DUBAI.L360` | 3 | 1 | 1364 | 1490 |
| 6264 | `CHAT_DUBAI.L361` | 3 | 0 | 1364 | — |
| 6265 | `CHAT_DUBAI.L364` | 3 | 0 | 1364 | — |
| 6266 | `CHAT_DUBAI.L365` | 3 | 0 | 1364 | — |
| 6267 | `CHAT_DUBAI.L366` | 3 | 0 | 1364 | — |
| 6268 | `CHAT_DUBAI.L367` | 3 | 0 | 1364 | — |
| 6269 | `CHAT_DUBAI.L368` | 3 | 0 | 1364 | — |
| 6270 | `CHAT_DUBAI.L369` | 3 | 0 | 1364 | — |
| 6271 | `CHAT_DUBAI.L370` | 3 | 0 | 1364 | — |
| 6272 | `CHAT_DUBAI.L371` | 3 | 1 | 1365 | 1491 |
| 6273 | `CHAT_DUBAI.L372` | 3 | 0 | 1365 | — |
| 6274 | `CHAT_DUBAI.L373` | 3 | 0 | 1365 | — |
| 6275 | `CHAT_DUBAI.L374` | 3 | 0 | 1365 | — |
| 6276 | `CHAT_DUBAI.L375` | 3 | 1 | 1366 | 1492 |
| 6277 | `CHAT_DUBAI.L376` | 3 | 1 | 1367 | 1493 |
| 6278 | `CHAT_DUBAI.L377` | 3 | 0 | 1367 | — |
| 6279 | `CHAT_DUBAI.L378` | 3 | 1 | 1368 | 1494 |
| 6280 | `CHAT_DUBAI.L379` | 3 | 1 | 1369 | 1495 |
| 6281 | `CHAT_DUBAI.L380` | 3 | 0 | 1369 | — |
| 6282 | `CHAT_DUBAI.L381` | 3 | 0 | 1369 | — |
| 6283 | `CHAT_DUBAI.L382` | 3 | 0 | 1369 | — |
| 6284 | `CHAT_DUBAI.L383` | 3 | 0 | 1369 | — |
| 6285 | `CHAT_DUBAI.L384` | 3 | 0 | 1369 | — |
| 6286 | `CHAT_DUBAI.L385` | 3 | 0 | 1369 | — |
| 6287 | `CHAT_DUBAI.L386` | 3 | 0 | 1369 | — |
| 6288 | `CHAT_DUBAI.L387` | 3 | 0 | 1369 | — |
| 6289 | `CHAT_DUBAI.L388` | 3 | 0 | 1369 | — |
| 6290 | `CHAT_DUBAI.L389` | 3 | 0 | 1369 | — |
| 6291 | `CHAT_DUBAI.L390` | 3 | 0 | 1369 | — |
| 6292 | `CHAT_DUBAI.L391` | 3 | 0 | 1369 | — |
| 6293 | `CHAT_DUBAI.L392` | 3 | 0 | 1369 | — |
| 6294 | `CHAT_DUBAI.L393` | 3 | 0 | 1369 | — |
| 6295 | `CHAT_DUBAI.L394` | 3 | 0 | 1369 | — |
| 6296 | `CHAT_DUBAI.L395` | 3 | 0 | 1369 | — |
| 6297 | `CHAT_STAFF.L407` | 3 | 1 | 1370 | 1496 |
| 6298 | `CHAT_STAFF.L408` | 3 | 1 | 1371 | 1497 |
| 6299 | `CHAT_STAFF.L409` | 3 | 0 | 1371 | — |
| 6300 | `CHAT_STAFF.L410` | 3 | 0 | 1371 | — |
| 6301 | `CHAT_STAFF.L411` | 3 | 0 | 1371 | — |
| 6302 | `CHAT_STAFF.L412` | 3 | 0 | 1371 | — |
| 6303 | `CHAT_STAFF.L413` | 3 | 0 | 1371 | — |
| 6304 | `CHAT_STAFF.L414` | 3 | 1 | 1372 | 1498 |
| 6305 | `CHAT_STAFF.L415` | 3 | 0 | 1372 | — |
| 6306 | `CHAT_STAFF.L416` | 3 | 0 | 1372 | — |
| 6307 | `CHAT_STAFF.L417` | 3 | 0 | 1372 | — |
| 6308 | `CHAT_STAFF.L418` | 3 | 0 | 1372 | — |
| 6309 | `CHAT_STAFF.L419` | 3 | 0 | 1372 | — |
| 6310 | `CHAT_STAFF.L420` | 3 | 0 | 1372 | — |
| 6311 | `CHAT_STAFF.L421` | 3 | 0 | 1372 | — |
| 6312 | `CHAT_STAFF.L422` | 3 | 0 | 1372 | — |
| 6313 | `CHAT_STAFF.L423` | 3 | 1 | 1373 | 1499 |
| 6314 | `CHAT_STAFF.L424` | 3 | 0 | 1373 | — |
| 6315 | `CHAT_STAFF.L425` | 3 | 0 | 1373 | — |
| 6316 | `CHAT_STAFF.L426` | 3 | 0 | 1373 | — |
| 6317 | `CHAT_STAFF.L427` | 3 | 0 | 1373 | — |
| 6318 | `CHAT_STAFF.L428` | 3 | 0 | 1373 | — |
| 6319 | `CHAT_STAFF.L429` | 3 | 0 | 1373 | — |
| 6320 | `CHAT_STAFF.L430` | 3 | 0 | 1373 | — |
| 6321 | `CHAT_STAFF.L431` | 3 | 0 | 1373 | — |
| 6322 | `CHAT_STAFF.L432` | 3 | 0 | 1373 | — |
| 6323 | `CHAT_STAFF.L433` | 3 | 0 | 1373 | — |
| 6324 | `CHAT_STAFF.L434` | 3 | 0 | 1373 | — |
| 6325 | `CHAT_STAFF.L435` | 3 | 0 | 1373 | — |
| 6326 | `CHAT_STAFF.L436` | 3 | 0 | 1373 | — |
| 6327 | `CHAT_STAFF.L437` | 3 | 0 | 1373 | — |
| 6328 | `CHAT_STAFF.L438` | 3 | 0 | 1373 | — |
| 6329 | `VISITOR_CHATS.L456` | 3 | 0 | 1373 | — |
| 6330 | `VISITOR_CHATS.L457` | 3 | 0 | 1373 | — |
| 6331 | `VISITOR_CHATS.L458` | 3 | 0 | 1373 | — |
| 6332 | `VISITOR_CHATS.L459` | 3 | 0 | 1373 | — |
| 6333 | `VISITOR_CHATS.L460` | 3 | 0 | 1373 | — |
| 6334 | `VISITOR_CHATS.L461` | 3 | 0 | 1373 | — |
| 6335 | `VISITOR_CHATS.L462` | 3 | 0 | 1373 | — |
| 6336 | `VISITOR_CHATS.L463` | 3 | 0 | 1373 | — |
| 6337 | `VISITOR_CHATS.L467` | 3 | 0 | 1373 | — |
| 6338 | `VISITOR_CHATS.L468` | 3 | 0 | 1373 | — |
| 6339 | `VISITOR_CHATS.L469` | 3 | 0 | 1373 | — |
| 6340 | `VISITOR_CHATS.L470` | 3 | 0 | 1373 | — |
| 6341 | `VISITOR_CHATS.L471` | 3 | 0 | 1373 | — |
| 6342 | `VISITOR_CHATS.L472` | 3 | 1 | 1374 | 1500 |
| 6343 | `VISITOR_CHATS.L473` | 3 | 0 | 1374 | — |
| 6344 | `VISITOR_CHATS.L474` | 3 | 0 | 1374 | — |
| 6345 | `VISITOR_CHATS.L478` | 3 | 0 | 1374 | — |
| 6346 | `VISITOR_CHATS.L479` | 3 | 1 | 1375 | 1501 |
| 6347 | `VISITOR_CHATS.L480` | 3 | 0 | 1375 | — |
| 6348 | `VISITOR_CHATS.L481` | 3 | 0 | 1375 | — |
| 6349 | `VISITOR_CHATS.L482` | 3 | 0 | 1375 | — |
| 6350 | `VISITOR_CHATS.L483` | 3 | 0 | 1375 | — |
| 6351 | `VISITOR_CHATS.L484` | 3 | 0 | 1375 | — |
| 6352 | `VISITOR_CHATS.L485` | 3 | 0 | 1375 | — |
| 6353 | `VISITOR_CHATS.L489` | 3 | 0 | 1375 | — |
| 6354 | `VISITOR_CHATS.L490` | 3 | 0 | 1375 | — |
| 6355 | `VISITOR_CHATS.L491` | 3 | 0 | 1375 | — |
| 6356 | `VISITOR_CHATS.L492` | 3 | 0 | 1375 | — |
| 6357 | `VISITOR_CHATS.L493` | 3 | 0 | 1375 | — |
| 6358 | `VISITOR_CHATS.L494` | 3 | 0 | 1375 | — |
| 6359 | `VISITOR_CHATS.L495` | 3 | 0 | 1375 | — |
| 6360 | `VISITOR_CHATS.L496` | 3 | 1 | 1376 | 1502 |
| 6361 | `VISITOR_CHATS.L500` | 3 | 0 | 1376 | — |
| 6362 | `VISITOR_CHATS.L501` | 3 | 0 | 1376 | — |
| 6363 | `VISITOR_CHATS.L502` | 3 | 0 | 1376 | — |
| 6364 | `VISITOR_CHATS.L503` | 3 | 0 | 1376 | — |
| 6365 | `VISITOR_CHATS.L504` | 3 | 0 | 1376 | — |
| 6366 | `VISITOR_CHATS.L505` | 3 | 0 | 1376 | — |
| 6367 | `VISITOR_CHATS.L506` | 3 | 0 | 1376 | — |
| 6368 | `VISITOR_CHATS.L507` | 3 | 0 | 1376 | — |
| 6369 | `VISITOR_CHATS.L511` | 3 | 0 | 1376 | — |
| 6370 | `VISITOR_CHATS.L512` | 3 | 0 | 1376 | — |
| 6371 | `VISITOR_CHATS.L513` | 3 | 0 | 1376 | — |
| 6372 | `VISITOR_CHATS.L514` | 3 | 0 | 1376 | — |
| 6373 | `VISITOR_CHATS.L515` | 3 | 0 | 1376 | — |
| 6374 | `VISITOR_CHATS.L516` | 3 | 0 | 1376 | — |
| 6375 | `VISITOR_CHATS.L517` | 3 | 0 | 1376 | — |
| 6376 | `VISITOR_CHATS.L518` | 3 | 0 | 1376 | — |
| 6377 | `VISITOR_CHATS.L522` | 3 | 0 | 1376 | — |
| 6378 | `VISITOR_CHATS.L523` | 3 | 0 | 1376 | — |
| 6379 | `VISITOR_CHATS.L524` | 3 | 0 | 1376 | — |
| 6380 | `VISITOR_CHATS.L525` | 3 | 0 | 1376 | — |
| 6381 | `VISITOR_CHATS.L526` | 3 | 0 | 1376 | — |
| 6382 | `VISITOR_CHATS.L527` | 3 | 0 | 1376 | — |
| 6383 | `VISITOR_CHATS.L528` | 3 | 0 | 1376 | — |
| 6384 | `VISITOR_CHATS.L529` | 3 | 1 | 1377 | 1503 |
| 6385 | `VISITOR_CHATS.L533` | 3 | 0 | 1377 | — |
| 6386 | `VISITOR_CHATS.L534` | 3 | 0 | 1377 | — |
| 6387 | `VISITOR_CHATS.L535` | 3 | 0 | 1377 | — |
| 6388 | `VISITOR_CHATS.L536` | 3 | 0 | 1377 | — |
| 6389 | `VISITOR_CHATS.L537` | 3 | 0 | 1377 | — |
| 6390 | `VISITOR_CHATS.L538` | 3 | 0 | 1377 | — |
| 6391 | `VISITOR_CHATS.L539` | 3 | 0 | 1377 | — |
| 6392 | `VISITOR_CHATS.L540` | 3 | 0 | 1377 | — |
| 6393 | `VISITOR_CHATS.L546` | 3 | 1 | 1378 | 1504 |
| 6394 | `VISITOR_CHATS.L547` | 3 | 0 | 1378 | — |
| 6395 | `VISITOR_CHATS.L548` | 3 | 0 | 1378 | — |
| 6396 | `VISITOR_CHATS.L549` | 3 | 0 | 1378 | — |
| 6397 | `VISITOR_CHATS.L550` | 3 | 1 | 1379 | 1505 |
| 6398 | `VISITOR_CHATS.L551` | 3 | 0 | 1379 | — |
| 6399 | `VISITOR_CHATS.L552` | 3 | 1 | 1380 | 1506 |
| 6400 | `VISITOR_CHATS.L553` | 3 | 1 | 1381 | 1507 |
| 6401 | `VISITOR_CHATS.L557` | 3 | 0 | 1381 | — |
| 6402 | `VISITOR_CHATS.L558` | 3 | 0 | 1381 | — |
| 6403 | `VISITOR_CHATS.L559` | 3 | 0 | 1381 | — |
| 6404 | `VISITOR_CHATS.L560` | 3 | 0 | 1381 | — |
| 6405 | `VISITOR_CHATS.L561` | 3 | 0 | 1381 | — |
| 6406 | `VISITOR_CHATS.L562` | 3 | 0 | 1381 | — |
| 6407 | `VISITOR_CHATS.L563` | 3 | 0 | 1381 | — |
| 6408 | `VISITOR_CHATS.L564` | 3 | 1 | 1382 | 1508 |
| 6409 | `VISITOR_CHATS.L568` | 3 | 0 | 1382 | — |
| 6410 | `VISITOR_CHATS.L569` | 3 | 0 | 1382 | — |
| 6411 | `VISITOR_CHATS.L570` | 3 | 0 | 1382 | — |
| 6412 | `VISITOR_CHATS.L571` | 3 | 0 | 1382 | — |
| 6413 | `VISITOR_CHATS.L572` | 3 | 0 | 1382 | — |
| 6414 | `VISITOR_CHATS.L573` | 3 | 0 | 1382 | — |
| 6415 | `VISITOR_CHATS.L574` | 3 | 1 | 1383 | 1509 |
| 6416 | `VISITOR_CHATS.L575` | 3 | 0 | 1383 | — |
| 6417 | `VISITOR_CHATS.L579` | 3 | 0 | 1383 | — |
| 6418 | `VISITOR_CHATS.L580` | 3 | 0 | 1383 | — |
| 6419 | `VISITOR_CHATS.L581` | 3 | 0 | 1383 | — |
| 6420 | `VISITOR_CHATS.L582` | 3 | 0 | 1383 | — |
| 6421 | `VISITOR_CHATS.L583` | 3 | 0 | 1383 | — |
| 6422 | `VISITOR_CHATS.L584` | 3 | 0 | 1383 | — |
| 6423 | `VISITOR_CHATS.L585` | 3 | 0 | 1383 | — |
| 6424 | `VISITOR_CHATS.L586` | 3 | 0 | 1383 | — |
| 6425 | `VISITOR_CHATS.L590` | 3 | 0 | 1383 | — |
| 6426 | `VISITOR_CHATS.L591` | 3 | 0 | 1383 | — |
| 6427 | `VISITOR_CHATS.L592` | 3 | 0 | 1383 | — |
| 6428 | `VISITOR_CHATS.L593` | 3 | 0 | 1383 | — |
| 6429 | `VISITOR_CHATS.L594` | 3 | 0 | 1383 | — |
| 6430 | `VISITOR_CHATS.L595` | 3 | 0 | 1383 | — |
| 6431 | `VISITOR_CHATS.L596` | 3 | 0 | 1383 | — |
| 6432 | `VISITOR_CHATS.L597` | 3 | 0 | 1383 | — |
| 6433 | `VISITOR_CHATS.L603` | 3 | 0 | 1383 | — |
| 6434 | `VISITOR_CHATS.L604` | 3 | 0 | 1383 | — |
| 6435 | `VISITOR_CHATS.L605` | 3 | 0 | 1383 | — |
| 6436 | `VISITOR_CHATS.L606` | 3 | 0 | 1383 | — |
| 6437 | `VISITOR_CHATS.L607` | 3 | 0 | 1383 | — |
| 6438 | `VISITOR_CHATS.L608` | 3 | 0 | 1383 | — |
| 6439 | `VISITOR_CHATS.L609` | 3 | 0 | 1383 | — |
| 6440 | `VISITOR_CHATS.L610` | 3 | 0 | 1383 | — |
| 6441 | `VISITOR_CHATS.L614` | 3 | 0 | 1383 | — |
| 6442 | `VISITOR_CHATS.L615` | 3 | 0 | 1383 | — |
| 6443 | `VISITOR_CHATS.L616` | 3 | 0 | 1383 | — |
| 6444 | `VISITOR_CHATS.L617` | 3 | 1 | 1384 | 1510 |
| 6445 | `VISITOR_CHATS.L618` | 3 | 0 | 1384 | — |
| 6446 | `VISITOR_CHATS.L619` | 3 | 0 | 1384 | — |
| 6447 | `VISITOR_CHATS.L620` | 3 | 0 | 1384 | — |
| 6448 | `VISITOR_CHATS.L621` | 3 | 0 | 1384 | — |
| 6449 | `VISITOR_CHATS.L625` | 3 | 0 | 1384 | — |
| 6450 | `VISITOR_CHATS.L626` | 3 | 0 | 1384 | — |
| 6451 | `VISITOR_CHATS.L627` | 3 | 0 | 1384 | — |
| 6452 | `VISITOR_CHATS.L628` | 3 | 0 | 1384 | — |
| 6453 | `VISITOR_CHATS.L629` | 3 | 0 | 1384 | — |
| 6454 | `VISITOR_CHATS.L630` | 3 | 0 | 1384 | — |
| 6455 | `VISITOR_CHATS.L631` | 3 | 0 | 1384 | — |
| 6456 | `VISITOR_CHATS.L632` | 3 | 1 | 1385 | 1511 |
| 6457 | `VISITOR_CHATS.L636` | 3 | 0 | 1385 | — |
| 6458 | `VISITOR_CHATS.L637` | 3 | 0 | 1385 | — |
| 6459 | `VISITOR_CHATS.L638` | 3 | 0 | 1385 | — |
| 6460 | `VISITOR_CHATS.L639` | 3 | 0 | 1385 | — |
| 6461 | `VISITOR_CHATS.L640` | 3 | 0 | 1385 | — |
| 6462 | `VISITOR_CHATS.L641` | 3 | 0 | 1385 | — |
| 6463 | `VISITOR_CHATS.L642` | 3 | 0 | 1385 | — |
| 6464 | `VISITOR_CHATS.L643` | 3 | 0 | 1385 | — |
| 6465 | `VISITOR_CHATS.L647` | 3 | 0 | 1385 | — |
| 6466 | `VISITOR_CHATS.L648` | 3 | 0 | 1385 | — |
| 6467 | `VISITOR_CHATS.L649` | 3 | 0 | 1385 | — |
| 6468 | `VISITOR_CHATS.L650` | 3 | 1 | 1386 | 1512 |
| 6469 | `VISITOR_CHATS.L651` | 3 | 0 | 1386 | — |
| 6470 | `VISITOR_CHATS.L652` | 3 | 0 | 1386 | — |
| 6471 | `VISITOR_CHATS.L653` | 3 | 1 | 1387 | 1513 |
| 6472 | `VISITOR_CHATS.L654` | 3 | 1 | 1388 | 1514 |
| 6473 | `VISITOR_CHATS.L658` | 3 | 0 | 1388 | — |
| 6474 | `VISITOR_CHATS.L659` | 3 | 0 | 1388 | — |
| 6475 | `VISITOR_CHATS.L660` | 3 | 0 | 1388 | — |
| 6476 | `VISITOR_CHATS.L661` | 3 | 1 | 1389 | 1515 |
| 6477 | `VISITOR_CHATS.L662` | 3 | 0 | 1389 | — |
| 6478 | `VISITOR_CHATS.L665` | 3 | 0 | 1389 | — |
| 6479 | `VISITOR_CHATS.L666` | 3 | 1 | 1390 | 1516 |
| 6480 | `VISITOR_CHATS.L667` | 3 | 0 | 1390 | — |
| 6481 | `VISITOR_CHATS.L668` | 3 | 0 | 1390 | — |
| 6482 | `VISITOR_CHATS.L669` | 3 | 0 | 1390 | — |
| 6483 | `VISITOR_CHATS.L672` | 3 | 0 | 1390 | — |
| 6484 | `VISITOR_CHATS.L673` | 3 | 0 | 1390 | — |
| 6485 | `VISITOR_CHATS.L674` | 3 | 0 | 1390 | — |
| 6486 | `VISITOR_CHATS.L675` | 3 | 0 | 1390 | — |
| 6487 | `VISITOR_CHATS.L676` | 3 | 0 | 1390 | — |
| 6488 | `VISITOR_CHATS.L679` | 3 | 0 | 1390 | — |
| 6489 | `VISITOR_CHATS.L680` | 3 | 0 | 1390 | — |
| 6490 | `VISITOR_CHATS.L681` | 3 | 0 | 1390 | — |
| 6491 | `VISITOR_CHATS.L682` | 3 | 0 | 1390 | — |
| 6492 | `VISITOR_CHATS.L683` | 3 | 0 | 1390 | — |
| 6493 | `VISITOR_CHATS.L686` | 3 | 0 | 1390 | — |
| 6494 | `VISITOR_CHATS.L687` | 3 | 0 | 1390 | — |
| 6495 | `VISITOR_CHATS.L688` | 3 | 0 | 1390 | — |
| 6496 | `VISITOR_CHATS.L689` | 3 | 1 | 1391 | 1517 |
| 6497 | `VISITOR_CHATS.L690` | 3 | 0 | 1391 | — |
| 6498 | `VISITOR_CHATS.L694` | 4 | 1 | 1392 | 1518 |
| 6499 | `VISITOR_CHATS.L695` | 4 | 1 | 1393 | 1519 |
| 6500 | `VISITOR_CHATS.L696` | 4 | 1 | 1394 | 1520 |
| 6501 | `VISITOR_CHATS.L697` | 4 | 1 | 1395 | 1521 |
| 6502 | `VISITOR_CHATS.L698` | 4 | 1 | 1396 | 1522 |
| 6503 | `VISITOR_CHATS.L702` | 3 | 0 | 1396 | — |
| 6504 | `VISITOR_CHATS.L703` | 3 | 0 | 1396 | — |
| 6505 | `VISITOR_CHATS.L704` | 3 | 0 | 1396 | — |
| 6506 | `VISITOR_CHATS.L705` | 3 | 0 | 1396 | — |
| 6507 | `VISITOR_CHATS.L706` | 3 | 0 | 1396 | — |
| 6508 | `CHAT_SPEAKERS.L712` | 3 | 0 | 1396 | — |

### `remake/js/daily/floor-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6509 | `FULL_NAMES` | 3 | 0 | 1396 | — |
| 6510 | `FLAVORS` | 3 | 0 | 1396 | — |

### `remake/js/daily/floor-guest-draw.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6511 | `floor-guest-draw` | 3 | 0 | 1396 | — |

### `remake/js/daily/floor-shift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6512 | `floor-shift` | 5 | 0 | 1396 | — |

### `remake/js/daily/floor-small-talk.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6513 | `stories.first.L8` | 3 | 0 | 1396 | — |
| 6514 | `stories.first.L9` | 3 | 0 | 1396 | — |
| 6515 | `stories.first.L10` | 3 | 0 | 1396 | — |
| 6516 | `stories.first.L11` | 3 | 0 | 1396 | — |
| 6517 | `stories.worker.L14` | 3 | 0 | 1396 | — |
| 6518 | `stories.worker.L15` | 3 | 0 | 1396 | — |
| 6519 | `stories.worker.L16` | 3 | 0 | 1396 | — |
| 6520 | `stories.worker.L17` | 3 | 0 | 1396 | — |
| 6521 | `stories.train.L20` | 3 | 0 | 1396 | — |
| 6522 | `stories.train.L21` | 3 | 0 | 1396 | — |
| 6523 | `stories.train.L22` | 3 | 0 | 1396 | — |
| 6524 | `stories.train.L23` | 3 | 0 | 1396 | — |
| 6525 | `stories.reader.L26` | 3 | 0 | 1396 | — |
| 6526 | `stories.reader.L27` | 3 | 0 | 1396 | — |
| 6527 | `stories.reader.L28` | 3 | 0 | 1396 | — |
| 6528 | `stories.walkers.L31` | 3 | 0 | 1396 | — |
| 6529 | `stories.walkers.L32` | 3 | 0 | 1396 | — |
| 6530 | `stories.walkers.L33` | 3 | 1 | 1397 | 1523 |
| 6531 | `stories.nose.L36` | 3 | 0 | 1397 | — |
| 6532 | `stories.nose.L37` | 3 | 0 | 1397 | — |
| 6533 | `stories.nose.L38` | 3 | 0 | 1397 | — |
| 6534 | `stories.students.L41` | 3 | 0 | 1397 | — |
| 6535 | `stories.students.L42` | 3 | 0 | 1397 | — |
| 6536 | `stories.students.L43` | 3 | 0 | 1397 | — |
| 6537 | `stories.students.L44` | 3 | 0 | 1397 | — |
| 6538 | `stories.talkers.L47` | 3 | 0 | 1397 | — |
| 6539 | `stories.talkers.L48` | 3 | 0 | 1397 | — |
| 6540 | `stories.talkers.L49` | 3 | 0 | 1397 | — |
| 6541 | `stories.elder.L52` | 3 | 0 | 1397 | — |
| 6542 | `stories.elder.L53` | 3 | 0 | 1397 | — |
| 6543 | `stories.elder.L54` | 3 | 0 | 1397 | — |
| 6544 | `stories.friends.L57` | 3 | 0 | 1397 | — |
| 6545 | `stories.friends.L58` | 3 | 0 | 1397 | — |
| 6546 | `stories.friends.L59` | 3 | 0 | 1397 | — |
| 6547 | `stories.new_tokyo.L64` | 3 | 0 | 1397 | — |
| 6548 | `stories.new_tokyo.L65` | 3 | 0 | 1397 | — |
| 6549 | `stories.new_tokyo.L66` | 3 | 0 | 1397 | — |
| 6550 | `stories.office.L69` | 3 | 0 | 1397 | — |
| 6551 | `stories.office.L70` | 3 | 0 | 1397 | — |
| 6552 | `stories.office.L71` | 3 | 0 | 1397 | — |
| 6553 | `stories.office.L72` | 3 | 0 | 1397 | — |
| 6554 | `stories.office.L73` | 3 | 0 | 1397 | — |
| 6555 | `stories.after_work.L76` | 3 | 0 | 1397 | — |
| 6556 | `stories.after_work.L77` | 3 | 0 | 1397 | — |
| 6557 | `stories.after_work.L78` | 3 | 0 | 1397 | — |
| 6558 | `stories.after_work.L79` | 3 | 0 | 1397 | — |
| 6559 | `stories.coffee_lover.L82` | 3 | 0 | 1397 | — |
| 6560 | `stories.coffee_lover.L83` | 3 | 1 | 1398 | 1524 |
| 6561 | `stories.coffee_lover.L84` | 3 | 0 | 1398 | — |
| 6562 | `stories.coffee_lover.L85` | 3 | 0 | 1398 | — |
| 6563 | `stories.remote.L88` | 3 | 0 | 1398 | — |
| 6564 | `stories.remote.L89` | 3 | 0 | 1398 | — |
| 6565 | `stories.remote.L90` | 3 | 0 | 1398 | — |
| 6566 | `stories.critic.L93` | 3 | 0 | 1398 | — |
| 6567 | `stories.critic.L94` | 3 | 0 | 1398 | — |
| 6568 | `stories.critic.L95` | 3 | 0 | 1398 | — |
| 6569 | `stories.night_pair.L98` | 3 | 0 | 1398 | — |
| 6570 | `stories.night_pair.L99` | 3 | 0 | 1398 | — |
| 6571 | `stories.night_pair.L100` | 3 | 1 | 1399 | 1525 |
| 6572 | `stories.night_pair.L101` | 3 | 0 | 1399 | — |
| 6573 | `stories.traveler.L106` | 3 | 0 | 1399 | — |
| 6574 | `stories.traveler.L107` | 3 | 1 | 1400 | 1526 |
| 6575 | `stories.traveler.L108` | 3 | 0 | 1400 | — |
| 6576 | `stories.souq_shopper.L111` | 3 | 0 | 1400 | — |
| 6577 | `stories.souq_shopper.L112` | 3 | 0 | 1400 | — |
| 6578 | `stories.souq_shopper.L113` | 3 | 0 | 1400 | — |
| 6579 | `stories.souq_shopper.L114` | 3 | 1 | 1401 | 1527 |
| 6580 | `stories.souq_shopper.L115` | 3 | 0 | 1401 | — |
| 6581 | `stories.local_regular.L118` | 3 | 0 | 1401 | — |
| 6582 | `stories.local_regular.L119` | 3 | 1 | 1402 | 1528 |
| 6583 | `stories.local_regular.L120` | 3 | 0 | 1402 | — |
| 6584 | `stories.local_regular.L121` | 3 | 0 | 1402 | — |
| 6585 | `stories.vip.L124` | 3 | 0 | 1402 | — |
| 6586 | `stories.vip.L125` | 3 | 0 | 1402 | — |
| 6587 | `stories.vip.L126` | 3 | 0 | 1402 | — |
| 6588 | `stories.majlis.L129` | 3 | 0 | 1402 | — |
| 6589 | `stories.majlis.L130` | 3 | 0 | 1402 | — |
| 6590 | `stories.majlis.L131` | 3 | 0 | 1402 | — |
| 6591 | `stories.majlis.L132` | 3 | 0 | 1402 | — |
| 6592 | `stories.pair_tour.L135` | 3 | 1 | 1403 | 1529 |
| 6593 | `stories.pair_tour.L136` | 3 | 0 | 1403 | — |
| 6594 | `stories.pair_tour.L137` | 3 | 0 | 1403 | — |
| 6595 | `stories.pair_tour.L138` | 3 | 0 | 1403 | — |
| 6596 | `stories.business.L141` | 3 | 0 | 1403 | — |
| 6597 | `stories.business.L142` | 3 | 0 | 1403 | — |
| 6598 | `stories.business.L143` | 3 | 0 | 1403 | — |

### `remake/js/daily/floor-venues.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6599 | `MUKAI_GUESTS` | 3 | 0 | 1403 | — |
| 6600 | `MUKAI_NIGHTS` | 3 | 1 | 1404 | 1530 |
| 6601 | `MUKAI_VISITORS.ayatori` | 3 | 1 | 1405 | 1531 |
| 6602 | `MUKAI_VISITORS.steve` | 3 | 1 | 1406 | 1532 |
| 6603 | `MUKAI_VISITORS.volk` | 3 | 2 | 1408 | 1533、1534 |
| 6604 | `MUKAI_VISITORS.yoru` | 3 | 0 | 1408 | — |
| 6605 | `MUKAI_RANKS` | 3 | 0 | 1408 | — |
| 6606 | `DUBAI_GUESTS` | 3 | 1 | 1409 | 1535 |
| 6607 | `DUBAI_NIGHTS` | 3 | 1 | 1410 | 1536 |
| 6608 | `DUBAI_VISITORS.naru` | 3 | 1 | 1411 | 1537 |
| 6609 | `DUBAI_VISITORS.noor` | 3 | 1 | 1412 | 1538 |
| 6610 | `DUBAI_VISITORS.da_silva` | 3 | 1 | 1413 | 1539 |
| 6611 | `DUBAI_VISITORS.master_hookah` | 3 | 2 | 1415 | 1540、1541 |
| 6612 | `DUBAI_VISITORS.sheikh` | 3 | 0 | 1415 | — |
| 6613 | `COMPANION_VISITORS.mashiro` | 3 | 1 | 1416 | 1542 |
| 6614 | `COMPANION_VISITORS.hiyori` | 3 | 7 | 1423 | 1543、1544、1545、1546、1547、1548、1549 |
| 6615 | `COMPANION_VISITORS.rio` | 3 | 4 | 1427 | 1550、1551、1552、1553 |
| 6616 | `MASHIRO_MUKAI_VISITOR` | 3 | 0 | 1427 | — |
| 6617 | `DUBAI_RANKS` | 3 | 1 | 1428 | 1554 |
| 6618 | `FLOOR_VENUES` | 3 | 2 | 1430 | 1555、1556 |
| 6619 | `floorVenuePayText` | 3 | 0 | 1430 | — |

### `remake/js/daily/home-rig.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6620 | `home-rig` | 3 | 0 | 1430 | — |

### `remake/js/daily/home-shisha.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6621 | `INTROS` | 5 | 1 | 1431 | 1557 |
| 6622 | `FLAVOR_IMPRESSIONS` | 5 | 0 | 1431 | — |
| 6623 | `homeShishaDialogue` | 5 | 0 | 1431 | — |
| 6624 | `mixTable` | 5 | 0 | 1431 | — |
| 6625 | `chooseMix` | 5 | 0 | 1431 | — |
| 6626 | `homeOptions` | 5 | 0 | 1431 | — |
| 6627 | `chooseRecipe` | 5 | 0 | 1431 | — |
| 6628 | `HOME_CRAFT_STEPS` | 5 | 0 | 1431 | — |
| 6629 | `craftHomeShisha` | 5 | 0 | 1431 | — |
| 6630 | `runHomeShisha` | 5 | 0 | 1431 | — |

### `remake/js/daily/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6631 | `mountHud` | 3 | 0 | 1431 | — |
| 6632 | `updateGrowth` | 3 | 0 | 1431 | — |
| 6633 | `updateHud` | 3 | 0 | 1431 | — |
| 6634 | `updateAwardBadge` | 3 | 0 | 1431 | — |
| 6635 | `setPhoneBadge` | 3 | 0 | 1431 | — |
| 6636 | `sleepRecoveryNote` | 3 | 0 | 1431 | — |
| 6637 | `presentSleepRecovery` | 3 | 0 | 1431 | — |

### `remake/js/daily/invitations.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6638 | `invitations` | 3 | 0 | 1431 | — |

### `remake/js/daily/kuji-prize-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6639 | `kuji-prize-art` | 3 | 0 | 1431 | — |

### `remake/js/daily/kuji-reveal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6640 | `kuji-reveal` | 3 | 0 | 1431 | — |

### `remake/js/daily/kuji.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6641 | `skinPrizeStatus` | 3 | 0 | 1431 | — |
| 6642 | `grantSkinPrize` | 3 | 0 | 1431 | — |
| 6643 | `grant` | 3 | 0 | 1431 | — |
| 6644 | `noted` | 3 | 1 | 1432 | 1558 |
| 6645 | `grantLastOne` | 3 | 0 | 1432 | — |
| 6646 | `nameList` | 3 | 0 | 1432 | — |
| 6647 | `shortPrizes` | 3 | 0 | 1432 | — |
| 6648 | `rankItems` | 3 | 0 | 1432 | — |
| 6649 | `flavorValueText` | 3 | 0 | 1432 | — |
| 6650 | `showLineup` | 5 | 2 | 1434 | 1559、1560 |
| 6651 | `lineupCard` | 3 | 0 | 1434 | — |
| 6652 | `prizeRows` | 3 | 0 | 1434 | — |
| 6653 | `SHOP_LABEL` | 3 | 0 | 1434 | — |
| 6654 | `banner` | 3 | 0 | 1434 | — |
| 6655 | `kujiClerkLine` | 3 | 4 | 1438 | 1561、1562、1563、1564 |
| 6656 | `openKujiGuide` | 3 | 3 | 1441 | 1565、1566、1567 |
| 6657 | `kujiRows` | 3 | 0 | 1441 | — |
| 6658 | `machineOf` | 3 | 0 | 1441 | — |
| 6659 | `goodsSellRows` | 3 | 0 | 1441 | — |

### `remake/js/daily/levelup.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6660 | `levelup` | 3 | 0 | 1441 | — |

### `remake/js/daily/lover-strain.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6661 | `lover-strain` | 3 | 0 | 1441 | — |

### `remake/js/daily/map-reveals.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6662 | `map-reveals` | 3 | 0 | 1441 | — |

### `remake/js/daily/map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6663 | `pinCaption` | 3 | 0 | 1441 | — |
| 6664 | `pinSpeech` | 3 | 0 | 1441 | — |
| 6665 | `CLOSED_TAGS` | 3 | 0 | 1441 | — |
| 6666 | `timeTag` | 3 | 0 | 1441 | — |
| 6667 | `actionPreview` | 3 | 0 | 1441 | — |
| 6668 | `chooseSpot` | 3 | 0 | 1441 | — |
| 6669 | `cueMove` | 3 | 0 | 1441 | — |
| 6670 | `openMap` | 3 | 2 | 1443 | 1568、1569 |

### `remake/js/daily/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6671 | `MENU_AWARDS` | 5 | 0 | 1443 | — |
| 6672 | `MENU_TABS` | 5 | 0 | 1443 | — |
| 6673 | `MENU_CONFIG` | 5 | 0 | 1443 | — |
| 6674 | `tabHeading` | 5 | 0 | 1443 | — |
| 6675 | `openMenu` | 5 | 0 | 1443 | — |
| 6676 | `showMenu` | 5 | 0 | 1443 | — |
| 6677 | `summary` | 5 | 0 | 1443 | — |
| 6678 | `agenda` | 5 | 1 | 1444 | 1570 |
| 6679 | `writingDesk` | 5 | 0 | 1444 | — |
| 6680 | `loadout` | 5 | 0 | 1444 | — |
| 6681 | `levelMeter` | 5 | 0 | 1444 | — |
| 6682 | `growthForecast` | 5 | 0 | 1444 | — |
| 6683 | `levelStatus` | 5 | 0 | 1444 | — |
| 6684 | `lessonRow` | 5 | 0 | 1444 | — |
| 6685 | `statRows` | 5 | 0 | 1444 | — |
| 6686 | `peopleTab` | 5 | 1 | 1445 | 1571 |
| 6687 | `flavorRow` | 5 | 0 | 1445 | — |
| 6688 | `EQUIPMENT_SLOTS` | 5 | 0 | 1445 | — |
| 6689 | `comparisonRow` | 5 | 0 | 1445 | — |
| 6690 | `equipmentContents` | 5 | 0 | 1445 | — |
| 6691 | `recipeBook` | 5 | 1 | 1446 | 1572 |
| 6692 | `itemsTab` | 5 | 0 | 1446 | — |
| 6693 | `leaveRow` | 5 | 0 | 1446 | — |
| 6694 | `calendarPage` | 2 | 0 | 1446 | — |
| 6695 | `effectText` | 2 | 0 | 1446 | — |
| 6696 | `consumableList` | 2 | 1 | 1447 | 1748 |
| 6697 | `consumableDetail` | 2 | 0 | 1447 | — |

### `remake/js/daily/night-events.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6698 | `night-events` | 3 | 1 | 1448 | 1573 |

### `remake/js/daily/own-recipe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6699 | `own-recipe` | 3 | 0 | 1448 | — |

### `remake/js/daily/petit-shuraba.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6700 | `petit-shuraba` | 3 | 0 | 1448 | — |

### `remake/js/daily/phone.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6701 | `scheduledInvitation` | 3 | 0 | 1448 | — |
| 6702 | `rescheduleInvitation` | 3 | 0 | 1448 | — |
| 6703 | `repairLostStoryInvitations` | 3 | 0 | 1448 | — |
| 6704 | `expireInvitations` | 3 | 0 | 1448 | — |
| 6705 | `morningMessages` | 3 | 0 | 1448 | — |
| 6706 | `messageContent` | 3 | 0 | 1448 | — |
| 6707 | `limeName` | 3 | 0 | 1448 | — |
| 6708 | `avatar` | 3 | 0 | 1448 | — |
| 6709 | `nudgeWaitingContacts` | 3 | 0 | 1448 | — |
| 6710 | `renderNotice` | 3 | 0 | 1448 | — |
| 6711 | `dayLabel` | 3 | 0 | 1448 | — |
| 6712 | `MISSED_REPLY_NOTE` | 3 | 0 | 1448 | — |
| 6713 | `clockNow` | 3 | 0 | 1448 | — |
| 6714 | `faceInfo` | 3 | 0 | 1448 | — |
| 6715 | `phoneShell` | 3 | 0 | 1448 | — |
| 6716 | `declineConflictingInvites` | 3 | 1 | 1449 | 1574 |
| 6717 | `runItem` | 3 | 6 | 1455 | 1575、1576、1577、1578、1579、1580 |
| 6718 | `openLime` | 3 | 0 | 1455 | — |
| 6719 | `COACH_TITLE` | 3 | 0 | 1455 | — |
| 6720 | `COACH_LINES` | 3 | 0 | 1455 | — |
| 6721 | `limeCoach` | 3 | 0 | 1455 | — |

### `remake/js/daily/planner.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6722 | `planner` | 5 | 0 | 1455 | — |

### `remake/js/daily/preparation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6723 | `preparation` | 3 | 0 | 1455 | — |

### `remake/js/daily/purikura-attract.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6724 | `purikura-attract` | 3 | 0 | 1455 | — |

### `remake/js/daily/purikura-studio.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6725 | `TABS` | 3 | 0 | 1455 | — |
| 6726 | `TARGETS` | 3 | 0 | 1455 | — |
| 6727 | `VIEWS` | 3 | 0 | 1455 | — |
| 6728 | `ROW_LABELS` | 3 | 0 | 1455 | — |
| 6729 | `openPurikuraStudio` | 3 | 2 | 1457 | 1581、1582 |

### `remake/js/daily/reel-emblem.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6730 | `reel-emblem` | 3 | 0 | 1457 | — |

### `remake/js/daily/reel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6731 | `expAmountWord` | 3 | 0 | 1457 | — |
| 6732 | `showExpGauge` | 3 | 0 | 1457 | — |
| 6733 | `bonusKind` | 3 | 0 | 1457 | — |
| 6734 | `recordPeriod` | 3 | 0 | 1457 | — |
| 6735 | `SETTING_HINTS` | 3 | 0 | 1457 | — |
| 6736 | `pakkiFace` | 3 | 0 | 1457 | — |
| 6737 | `buildWidget` | 3 | 0 | 1457 | — |
| 6738 | `WIN_LINES` | 3 | 0 | 1457 | — |
| 6739 | `REN_LINES` | 3 | 0 | 1457 | — |
| 6740 | `mountReel` | 3 | 0 | 1457 | — |
| 6741 | `presentNow` | 3 | 0 | 1457 | — |
| 6742 | `presentSettingChange` | 3 | 0 | 1457 | — |
| 6743 | `presentSpin` | 3 | 0 | 1457 | — |
| 6744 | `CUE_LINES` | 3 | 0 | 1457 | — |
| 6745 | `CUE_MISS` | 3 | 0 | 1457 | — |
| 6746 | `benefitLine` | 3 | 0 | 1457 | — |
| 6747 | `CEILING_HINTS` | 3 | 0 | 1457 | — |
| 6748 | `FUN_MISS` | 3 | 0 | 1457 | — |
| 6749 | `RARE_MISS` | 3 | 0 | 1457 | — |
| 6750 | `bonusName` | 3 | 0 | 1457 | — |
| 6751 | `afterStop` | 3 | 0 | 1457 | — |
| 6752 | `presentPreAnnounce` | 3 | 0 | 1457 | — |
| 6753 | `presentStopLock` | 3 | 0 | 1457 | — |
| 6754 | `settleBonus` | 3 | 0 | 1457 | — |
| 6755 | `bonusExpBadge` | 3 | 0 | 1457 | — |
| 6756 | `alignBonus` | 3 | 0 | 1457 | — |
| 6757 | `presentReverse` | 3 | 0 | 1457 | — |
| 6758 | `presentFreeze` | 3 | 0 | 1457 | — |
| 6759 | `freezeFilm` | 3 | 0 | 1457 | — |
| 6760 | `announce` | 3 | 0 | 1457 | — |
| 6761 | `counterSummary` | 3 | 0 | 1457 | — |
| 6762 | `EXP_REWARD_GUIDE` | 3 | 0 | 1457 | — |
| 6763 | `GUIDE` | 3 | 1 | 1458 | 1583 |
| 6764 | `DETAIL_GUIDE` | 3 | 0 | 1458 | — |
| 6765 | `CUE_JA` | 3 | 0 | 1458 | — |
| 6766 | `noteDigits` | 3 | 0 | 1458 | — |
| 6767 | `periodDate` | 3 | 0 | 1458 | — |
| 6768 | `noteRecords` | 3 | 1 | 1459 | 1584 |
| 6769 | `noteCounter` | 3 | 0 | 1459 | — |
| 6770 | `settingTable` | 3 | 0 | 1459 | — |
| 6771 | `noteHints` | 3 | 0 | 1459 | — |
| 6772 | `openNote` | 3 | 0 | 1459 | — |
| 6773 | `introIllustration` | 3 | 0 | 1459 | — |
| 6774 | `installReel` | 3 | 0 | 1459 | — |
| 6775 | `showIntro` | 3 | 1 | 1460 | 1585 |

### `remake/js/daily/reflection.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6776 | `reflection` | 3 | 0 | 1460 | — |

### `remake/js/daily/relationship-status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6777 | `meetingPlace` | 3 | 0 | 1460 | — |
| 6778 | `placeName` | 3 | 0 | 1460 | — |
| 6779 | `finaleHint` | 3 | 1 | 1461 | 1586 |
| 6780 | `appointment` | 3 | 0 | 1461 | — |
| 6781 | `loverHint` | 3 | 0 | 1461 | — |
| 6782 | `friendHint` | 3 | 1 | 1462 | 1587 |
| 6783 | `HIYORI_CH5_SEAT` | 3 | 1 | 1463 | 1588 |
| 6784 | `relationshipStatus` | 3 | 7 | 1470 | 1589、1590、1591、1592、1593、1594、1595 |

### `remake/js/daily/rival-ballot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6785 | `rival-ballot` | 3 | 0 | 1470 | — |

### `remake/js/daily/rival-battle.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6786 | `ASIDES` | 3 | 0 | 1470 | — |
| 6787 | `rivalBattleAside` | 3 | 0 | 1470 | — |
| 6788 | `RESULT_LINES` | 3 | 2 | 1472 | 1596、1597 |
| 6789 | `NARU_BEFORE_NOTE` | 3 | 1 | 1473 | 1598 |
| 6790 | `GENERIC_LINES` | 3 | 0 | 1473 | — |
| 6791 | `rivalBattleResultLines` | 3 | 0 | 1473 | — |
| 6792 | `runRivalBattle` | 3 | 0 | 1473 | — |

### `remake/js/daily/rival-vote-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6793 | `rival-vote-show` | 3 | 0 | 1473 | — |

### `remake/js/daily/roamers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6794 | `roamers` | 3 | 0 | 1473 | — |

### `remake/js/daily/rokuro-workshop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6795 | `rokuro-workshop` | 3 | 0 | 1473 | — |

### `remake/js/daily/romance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6796 | `romance` | 3 | 1 | 1474 | 1599 |

### `remake/js/daily/samechan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6797 | `samechan` | 3 | 0 | 1474 | — |

### `remake/js/daily/shop-catalogs.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6798 | `shop-catalogs` | 3 | 0 | 1474 | — |

### `remake/js/daily/shop-display.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6799 | `shop-display` | 3 | 0 | 1474 | — |

### `remake/js/daily/shop-product-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6800 | `shop-product-art` | 3 | 0 | 1474 | — |

### `remake/js/daily/shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6801 | `CAT_LABEL` | 3 | 0 | 1474 | — |
| 6802 | `TYPE_LABEL` | 3 | 0 | 1474 | — |
| 6803 | `productArt` | 3 | 0 | 1474 | — |
| 6804 | `shopLogo` | 3 | 0 | 1474 | — |
| 6805 | `openShop` | 3 | 1 | 1475 | 1600 |
| 6806 | `chooseShopFloor` | 3 | 0 | 1475 | — |
| 6807 | `openCounter` | 3 | 2 | 1477 | 1601、1602 |
| 6808 | `visitRio` | 3 | 0 | 1477 | — |
| 6809 | `receiveRioSample` | 3 | 0 | 1477 | — |

### `remake/js/daily/spot-access.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6810 | `spot-access` | 3 | 0 | 1477 | — |

### `remake/js/daily/spot-hours.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6811 | `spot-hours` | 3 | 1 | 1478 | 1603 |

### `remake/js/daily/spot-people.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6812 | `spot-people` | 3 | 0 | 1478 | — |

### `remake/js/daily/spots.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6813 | `SPOTS` | 3 | 0 | 1478 | — |
| 6814 | `spotDetailLabel` | 3 | 0 | 1478 | — |
| 6815 | `deliverToRival` | 3 | 0 | 1478 | — |

### `remake/js/daily/stamina-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6816 | `stamina-guide` | 5 | 1 | 1479 | 1604 |

### `remake/js/daily/station-rumors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6817 | `station-rumors` | 3 | 0 | 1479 | — |

### `remake/js/daily/status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6818 | `radar` | 3 | 0 | 1479 | — |
| 6819 | `levelChart` | 3 | 0 | 1479 | — |
| 6820 | `openStatus` | 3 | 0 | 1479 | — |
| 6821 | `meTab` | 3 | 0 | 1479 | — |
| 6822 | `peopleTab` | 3 | 0 | 1479 | — |
| 6823 | `giftNote` | 3 | 0 | 1479 | — |
| 6824 | `craftMemoRows` | 3 | 0 | 1479 | — |
| 6825 | `ownRecipeDetails` | 3 | 1 | 1480 | 1605 |
| 6826 | `recipeDetails` | 3 | 1 | 1481 | 1606 |
| 6827 | `itemsTab` | 3 | 1 | 1482 | 1607 |

### `remake/js/daily/story-contact.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6828 | `story-contact` | 3 | 1 | 1483 | 1608 |

### `remake/js/daily/story-date.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6829 | `SEASONS` | 2 | 1 | 1484 | 1749 |
| 6830 | `storyDate` | 2 | 0 | 1484 | — |

### `remake/js/daily/tetsuko-souvenirs.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6831 | `tetsuko_souvenir_double_apple` | 3 | 1 | 1485 | 1609 |
| 6832 | `tetsuko_souvenir_cardamom` | 3 | 1 | 1486 | 1610 |
| 6833 | `tetsuko_souvenir_vanilla` | 3 | 1 | 1487 | 1611 |
| 6834 | `tetsuko_souvenir_mint` | 3 | 1 | 1488 | 1612 |
| 6835 | `tetsuko_souvenir_blueberry` | 3 | 1 | 1489 | 1613 |
| 6836 | `tetsuko_souvenir_lavender` | 3 | 1 | 1490 | 1614 |
| 6837 | `tetsuko_souvenir_peach` | 3 | 1 | 1491 | 1615 |
| 6838 | `tetsuko_souvenir_spring` | 3 | 1 | 1492 | 1616 |

### `remake/js/daily/tonari-floor-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6839 | `WISHES` | 3 | 0 | 1492 | — |
| 6840 | `MIXES` | 3 | 0 | 1492 | — |
| 6841 | `STAY_LABEL` | 3 | 0 | 1492 | — |
| 6842 | `GUESTS` | 3 | 0 | 1492 | — |
| 6843 | `UNUSUAL_GUESTS.tanned-senpai` | 3 | 0 | 1492 | — |
| 6844 | `UNUSUAL_GUESTS.plague-mask` | 3 | 0 | 1492 | — |
| 6845 | `UNUSUAL_GUESTS.convention-fan` | 3 | 0 | 1492 | — |
| 6846 | `UNUSUAL_GUESTS.buzzcut-senpai` | 3 | 0 | 1492 | — |
| 6847 | `UNUSUAL_GUESTS.handsome-junior` | 3 | 0 | 1492 | — |
| 6848 | `UNUSUAL_GUESTS.space-helmet` | 3 | 0 | 1492 | — |
| 6849 | `UNUSUAL_GUESTS.paper-crown` | 3 | 0 | 1492 | — |
| 6850 | `VISITORS.tsumugi` | 3 | 0 | 1492 | — |
| 6851 | `VISITORS.naru` | 3 | 0 | 1492 | — |
| 6852 | `VISITORS.adam` | 3 | 0 | 1492 | — |
| 6853 | `VISITORS.minto` | 3 | 0 | 1492 | — |
| 6854 | `VISITORS.ageha` | 3 | 0 | 1492 | — |
| 6855 | `VISITORS.kumicho` | 3 | 1 | 1493 | 1617 |
| 6856 | `VISITORS.kuraudo` | 3 | 0 | 1493 | — |
| 6857 | `VISITORS.samechan` | 3 | 0 | 1493 | — |
| 6858 | `RANK_LABEL` | 3 | 0 | 1493 | — |
| 6859 | `VERBS` | 3 | 0 | 1493 | — |
| 6860 | `CALLS` | 3 | 1 | 1494 | 1618 |
| 6861 | `CALL_MISS` | 3 | 0 | 1494 | — |
| 6862 | `SERVE_LINES` | 3 | 0 | 1494 | — |
| 6863 | `SEND_LINES` | 3 | 0 | 1494 | — |
| 6864 | `NIGHTS` | 3 | 1 | 1495 | 1619 |
| 6865 | `MOODS` | 3 | 0 | 1495 | — |
| 6866 | `RANKS` | 3 | 2 | 1497 | 1620、1621 |
| 6867 | `TUTORIAL` | 3 | 1 | 1498 | 1622 |

### `remake/js/daily/tonari-floor-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6868 | `tonari-floor-model` | 5 | 0 | 1498 | — |

### `remake/js/daily/tonari-floor-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6869 | `tonari-floor-stage` | 3 | 0 | 1498 | — |

### `remake/js/daily/tonari-floor-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6870 | `POP` | 5 | 0 | 1498 | — |
| 6871 | `quoted` | 5 | 0 | 1498 | — |
| 6872 | `orderLabel` | 5 | 0 | 1498 | — |
| 6873 | `attrBadge` | 5 | 0 | 1498 | — |
| 6874 | `runTonariFloor` | 5 | 3 | 1501 | 1623、1624、1625 |

### `remake/js/daily/tonari.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6875 | `shiftNote` | 5 | 0 | 1501 | — |
| 6876 | `shiftBlock` | 5 | 0 | 1501 | — |
| 6877 | `tonariWorkShift` | 5 | 0 | 1501 | — |
| 6878 | `tonariMenu` | 5 | 2 | 1503 | 1626、1627 |
| 6879 | `baitoShift` | 5 | 0 | 1503 | — |
| 6880 | `afterShiftMenu` | 5 | 1 | 1504 | 1628 |
| 6881 | `makanaiPractice` | 5 | 0 | 1504 | — |
| 6882 | `chooseDrill` | 5 | 0 | 1504 | — |
| 6883 | `serveFloor` | 5 | 0 | 1504 | — |

### `remake/js/daily/trpg-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6884 | `trpg-trial` | 3 | 0 | 1504 | — |

### `remake/js/daily/trpg.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6885 | `trpg` | 3 | 1 | 1505 | 1629 |

### `remake/js/daily/weather.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6886 | `weather` | 5 | 0 | 1505 | — |

### `remake/js/daily/work-ticket.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6887 | `work-ticket` | 3 | 0 | 1505 | — |

## [各章の進行と共通表示](coverage/07.md)

### `remake/js/chapters/battle-versus.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6888 | `LABELS` | 4 | 0 | 1505 | — |
| 6889 | `fighter` | 4 | 0 | 1505 | — |
| 6890 | `versusStage` | 4 | 0 | 1505 | — |
| 6891 | `playDuelResult` | 4 | 0 | 1505 | — |

### `remake/js/chapters/ch1-arrival.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6892 | `playTournamentArrival` | 4 | 0 | 1505 | — |

### `remake/js/chapters/ch1.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6893 | `setupHooks` | 4 | 0 | 1505 | — |
| 6894 | `resumeGame` | 4 | 0 | 1505 | — |
| 6895 | `showResumeError` | 4 | 0 | 1505 | — |
| 6896 | `preparationTip` | 4 | 0 | 1505 | — |
| 6897 | `dailyPart` | 4 | 0 | 1505 | — |
| 6898 | `nightScene` | 4 | 0 | 1505 | — |
| 6899 | `NIGHT_EVENTS` | 4 | 0 | 1505 | — |
| 6900 | `lastNight` | 4 | 0 | 1505 | — |
| 6901 | `NARU_MATCH_ASIDES` | 4 | 0 | 1505 | — |
| 6902 | `naruMatch` | 4 | 0 | 1505 | — |
| 6903 | `enterTournamentDay` | 4 | 0 | 1505 | — |
| 6904 | `openTournamentMenu` | 4 | 0 | 1505 | — |
| 6905 | `venue` | 4 | 0 | 1505 | — |
| 6906 | `interval` | 4 | 0 | 1505 | — |
| 6907 | `waitTournamentResource` | 4 | 0 | 1505 | — |
| 6908 | `tournamentDay` | 4 | 0 | 1505 | — |
| 6909 | `SAKURAI_RULE_LINES` | 4 | 0 | 1505 | — |
| 6910 | `victory` | 4 | 0 | 1505 | — |
| 6911 | `finishAfterTournament` | 4 | 1 | 1506 | 1317 |
| 6912 | `showClear` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-city-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6913 | `STOPS` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-commute.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6914 | `rideToYuzugaya` | 4 | 0 | 1506 | — |
| 6915 | `chooseMorningCity` | 4 | 0 | 1506 | — |
| 6916 | `returnCityHome` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-craft-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6917 | `CH2_CRAFT_PREP` | 4 | 0 | 1506 | — |
| 6918 | `offerCraftPrep` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6919 | `SENT` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-outings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6920 | `CITY_OUTINGS` | 4 | 0 | 1506 | — |
| 6921 | `CITY_SHOP` | 4 | 0 | 1506 | — |
| 6922 | `CITY_HALL` | 4 | 0 | 1506 | — |
| 6923 | `CITY_CHAIN` | 4 | 0 | 1506 | — |
| 6924 | `knownCityOutings` | 4 | 0 | 1506 | — |

### `remake/js/chapters/ch2-preparation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6925 | `descriptions` | 4 | 0 | 1506 | — |
| 6926 | `unknownDescriptions` | 4 | 0 | 1506 | — |
| 6927 | `PREPARATION_SPOTS` | 4 | 0 | 1506 | — |
| 6928 | `visitCityRegular` | 4 | 3 | 1509 | 1318、1319、1320 |
| 6929 | `visitPreparationSpot` | 4 | 3 | 1512 | 1321、1322、1323 |
| 6930 | `morningCityNotices` | 4 | 0 | 1512 | — |
| 6931 | `runChapterTwoPreparation` | 4 | 0 | 1512 | — |

### `remake/js/chapters/ch2-purikura.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6932 | `revisitPurikura` | 4 | 0 | 1512 | — |

### `remake/js/chapters/ch2-story-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6933 | `CH2_NIGHTS` | 4 | 0 | 1512 | — |
| 6934 | `CH2_DAY_SCENES` | 4 | 0 | 1512 | — |

### `remake/js/chapters/ch2-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6935 | `menuButton` | 4 | 0 | 1512 | — |
| 6936 | `openMenu` | 4 | 0 | 1512 | — |
| 6937 | `card` | 4 | 0 | 1512 | — |
| 6938 | `tokyoMessageGuide` | 4 | 0 | 1512 | — |
| 6939 | `commentary` | 4 | 0 | 1512 | — |
| 6940 | `renderEntry` | 4 | 1 | 1513 | 1324 |
| 6941 | `renderReady` | 4 | 0 | 1513 | — |
| 6942 | `PART_LABELS` | 4 | 0 | 1513 | — |
| 6943 | `voteReason` | 4 | 1 | 1514 | 1325 |
| 6944 | `renderVotes` | 4 | 0 | 1514 | — |
| 6945 | `renderComplete` | 4 | 0 | 1514 | — |
| 6946 | `renderError` | 4 | 0 | 1514 | — |
| 6947 | `drive` | 4 | 0 | 1514 | — |

### `remake/js/chapters/ch2.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6948 | `openChapter` | 4 | 0 | 1514 | — |
| 6949 | `renderStop` | 4 | 0 | 1514 | — |
| 6950 | `renderMap` | 4 | 0 | 1514 | — |
| 6951 | `openLimeFromMap` | 4 | 1 | 1515 | 1326 |
| 6952 | `continuePreparation` | 4 | 0 | 1515 | — |
| 6953 | `tournament` | 4 | 0 | 1515 | — |
| 6954 | `renderError` | 4 | 0 | 1515 | — |

### `remake/js/chapters/ch3-activities.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6955 | `visitChapterThreeGym` | 4 | 0 | 1515 | — |

### `remake/js/chapters/ch3-aftermath-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6956 | `CH3_AFTERMATH_SCENES` | 4 | 0 | 1515 | — |
| 6957 | `CH3_AFTERMATH_DETOURS` | 4 | 0 | 1515 | — |
| 6958 | `CH3_AFTERMATH_LESSONS` | 4 | 0 | 1515 | — |
| 6959 | `CH3_AFTERMATH_FINALES` | 4 | 0 | 1515 | — |

### `remake/js/chapters/ch3-aftermath.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6960 | `openMenu` | 4 | 0 | 1515 | — |
| 6961 | `menuButton` | 4 | 0 | 1515 | — |
| 6962 | `footerActions` | 4 | 0 | 1515 | — |
| 6963 | `card` | 4 | 0 | 1515 | — |
| 6964 | `runChapterThreeAftermath` | 4 | 0 | 1515 | — |
| 6965 | `detourActions` | 4 | 0 | 1515 | — |
| 6966 | `renderDetours` | 4 | 0 | 1515 | — |
| 6967 | `readDetour` | 4 | 0 | 1515 | — |
| 6968 | `renderAgehaConfession` | 4 | 0 | 1515 | — |
| 6969 | `renderStage` | 4 | 1 | 1516 | 1327 |
| 6970 | `renderError` | 4 | 0 | 1516 | — |

### `remake/js/chapters/ch3-map-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6971 | `TOKYO_MAP_PLACES` | 4 | 0 | 1516 | — |
| 6972 | `TOKYO_MAP_LANDMARKS` | 4 | 0 | 1516 | — |
| 6973 | `chapterThreeMapModel` | 4 | 0 | 1516 | — |

### `remake/js/chapters/ch3-map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6974 | `openChapterThreeMap` | 4 | 0 | 1516 | — |

### `remake/js/chapters/ch3-outing-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6975 | `TOKYO_OUTINGS` | 4 | 1 | 1517 | 1328 |
| 6976 | `chapterThreeOutings` | 4 | 0 | 1517 | — |

### `remake/js/chapters/ch3-outings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6977 | `visitChapterThreeOuting` | 4 | 0 | 1517 | — |

### `remake/js/chapters/ch3-party.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6978 | `openChapterThreeParty` | 4 | 0 | 1517 | — |

### `remake/js/chapters/ch3-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6979 | `chapterThreePrepEvents` | 4 | 1 | 1518 | 1329 |

### `remake/js/chapters/ch3-scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6980 | `LEGACY_SCENES` | 4 | 0 | 1518 | — |
| 6981 | `CH3_INTRO_SCENES` | 4 | 0 | 1518 | — |

### `remake/js/chapters/ch3-service.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6982 | `adjustChapterThreeService` | 4 | 0 | 1518 | — |

### `remake/js/chapters/ch3-social.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6983 | `timeLabel` | 4 | 0 | 1518 | — |
| 6984 | `wishDateLabel` | 4 | 0 | 1518 | — |
| 6985 | `tokyoVisitReminder` | 4 | 0 | 1518 | — |
| 6986 | `tripLabel` | 4 | 0 | 1518 | — |
| 6987 | `deliverTokyoVisitProposals` | 4 | 0 | 1518 | — |
| 6988 | `body` | 4 | 0 | 1518 | — |
| 6989 | `openTokyoLime` | 4 | 0 | 1518 | — |

### `remake/js/chapters/ch3-story-wiring.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6990 | `CH3_OPTIONAL_SCENES` | 4 | 1 | 1519 | 1330 |

### `remake/js/chapters/ch3-tokyo-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 6991 | `PLACE_OF_LOCATION` | 4 | 0 | 1519 | — |
| 6992 | `CH3_TOKYO_SPOTS` | 4 | 0 | 1519 | — |
| 6993 | `chapterThreeTokyoDefinition` | 4 | 0 | 1519 | — |
| 6994 | `tokyoContactsShortcut` | 4 | 0 | 1519 | — |
| 6995 | `tokyoSlotEvent` | 4 | 0 | 1519 | — |
| 6996 | `tokyoNightEvent` | 4 | 0 | 1519 | — |
| 6997 | `goOuting` | 4 | 0 | 1519 | — |
| 6998 | `RIVAL_FINALES` | 4 | 0 | 1519 | — |
| 6999 | `visitRivalShop` | 4 | 0 | 1519 | — |
| 7000 | `chooseMukai` | 4 | 0 | 1519 | — |
| 7001 | `readChainHere` | 4 | 0 | 1519 | — |
| 7002 | `readMashiroBond` | 4 | 0 | 1519 | — |
| 7003 | `offerTetsuko` | 4 | 0 | 1519 | — |
| 7004 | `settleTetsukoVisit` | 4 | 0 | 1519 | — |

### `remake/js/chapters/ch3-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7005 | `PART_LABELS` | 4 | 0 | 1519 | — |
| 7006 | `menuButton` | 4 | 0 | 1519 | — |
| 7007 | `openMenu` | 4 | 0 | 1519 | — |
| 7008 | `card` | 4 | 0 | 1519 | — |
| 7009 | `matchDialogue` | 4 | 0 | 1519 | — |
| 7010 | `commentary` | 4 | 0 | 1519 | — |
| 7011 | `victoryLime` | 4 | 0 | 1519 | — |
| 7012 | `renderEntry` | 4 | 1 | 1520 | 1331 |
| 7013 | `renderReady` | 4 | 0 | 1520 | — |
| 7014 | `voteReason` | 4 | 2 | 1522 | 1332、1333 |
| 7015 | `renderVotes` | 4 | 0 | 1522 | — |
| 7016 | `renderComplete` | 4 | 1 | 1523 | 1334 |
| 7017 | `renderError` | 4 | 0 | 1523 | — |
| 7018 | `drive` | 4 | 0 | 1523 | — |

### `remake/js/chapters/ch3-trial-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7019 | `CH3_TRIALS` | 4 | 0 | 1523 | — |

### `remake/js/chapters/ch3-verdict.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7020 | `STRATEGY_LINES` | 4 | 0 | 1523 | — |
| 7021 | `SWEET_RESULT_LINES` | 4 | 0 | 1523 | — |
| 7022 | `customerLine` | 4 | 0 | 1523 | — |
| 7023 | `customerAnswer` | 4 | 0 | 1523 | — |
| 7024 | `adjustmentLines` | 4 | 1 | 1524 | 1335 |
| 7025 | `resultLines` | 4 | 0 | 1524 | — |
| 7026 | `defeatLines` | 4 | 0 | 1524 | — |

### `remake/js/chapters/ch3-wayfinding.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7027 | `createChapterThreeWayfinding` | 4 | 0 | 1524 | — |

### `remake/js/chapters/ch3.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7028 | `menuButton` | 4 | 0 | 1524 | — |
| 7029 | `openMenu` | 4 | 0 | 1524 | — |
| 7030 | `footerActions` | 4 | 0 | 1524 | — |
| 7031 | `card` | 4 | 0 | 1524 | — |
| 7032 | `loadTournament` | 4 | 0 | 1524 | — |
| 7033 | `openChapter` | 4 | 0 | 1524 | — |
| 7034 | `renderPrep` | 4 | 0 | 1524 | — |
| 7035 | `readDialogueScene` | 4 | 0 | 1524 | — |
| 7036 | `renderStage` | 4 | 1 | 1525 | 1336 |
| 7037 | `renderTokyoDaily` | 4 | 0 | 1525 | — |
| 7038 | `optionalActions` | 4 | 0 | 1525 | — |
| 7039 | `friendActions` | 4 | 0 | 1525 | — |
| 7040 | `trialActions` | 4 | 0 | 1525 | — |
| 7041 | `bondActions` | 4 | 0 | 1525 | — |
| 7042 | `renderTrials` | 4 | 0 | 1525 | — |
| 7043 | `runTrial` | 4 | 0 | 1525 | — |
| 7044 | `renderOptional` | 4 | 0 | 1525 | — |
| 7045 | `readOptional` | 4 | 0 | 1525 | — |
| 7046 | `renderFreeTime` | 4 | 0 | 1525 | — |
| 7047 | `freeTimeHint` | 4 | 0 | 1525 | — |
| 7048 | `freeTimeChoices` | 4 | 0 | 1525 | — |
| 7049 | `openTokyoMap` | 4 | 0 | 1525 | — |
| 7050 | `visitClub` | 4 | 0 | 1525 | — |
| 7051 | `renderError` | 4 | 0 | 1525 | — |

### `remake/js/chapters/ch4-beach-trial-cast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7052 | `CH4_BEACH_TRIAL_PRESETS` | 4 | 0 | 1525 | — |

### `remake/js/chapters/ch4-beach-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7053 | `openBeachTrial` | 4 | 0 | 1525 | — |

### `remake/js/chapters/ch4-camel-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7054 | `camelRaceDestination` | 4 | 1 | 1526 | 1337 |
| 7055 | `camelDailySpot` | 4 | 0 | 1526 | — |

### `remake/js/chapters/ch4-camel-race.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7056 | `visitCamelRace` | 4 | 0 | 1526 | — |

### `remake/js/chapters/ch4-desert-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7057 | `DESERT_PLACES` | 4 | 0 | 1526 | — |
| 7058 | `desertOutingStatus` | 4 | 0 | 1526 | — |
| 7059 | `desertDestinations` | 4 | 1 | 1527 | 1338 |
| 7060 | `desertDailySpots` | 4 | 0 | 1527 | — |
| 7061 | `CH5_CAFE` | 4 | 0 | 1527 | — |
| 7062 | `CH5_CAFE_FIRST` | 4 | 0 | 1527 | — |
| 7063 | `desertChapterFiveSpots` | 4 | 0 | 1527 | — |

### `remake/js/chapters/ch4-desert.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7064 | `visitDesert` | 4 | 0 | 1527 | — |

### `remake/js/chapters/ch4-dubai-cafe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7065 | `CAFE_MENU` | 4 | 0 | 1527 | — |
| 7066 | `OMAKASE_LINE` | 4 | 0 | 1527 | — |

### `remake/js/chapters/ch4-dubai-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7067 | `dubaiShiftBlock` | 4 | 0 | 1527 | — |
| 7068 | `CH4_DUBAI_SPOTS` | 4 | 0 | 1527 | — |
| 7069 | `spotNow` | 4 | 0 | 1527 | — |
| 7070 | `chapterFourDubaiDefinition` | 4 | 0 | 1527 | — |
| 7071 | `runChapterFourDubai` | 4 | 0 | 1527 | — |
| 7072 | `dueMandatory` | 4 | 0 | 1527 | — |
| 7073 | `dubaiNightEvent` | 4 | 0 | 1527 | — |
| 7074 | `naruTalkNightEvent` | 4 | 0 | 1527 | — |
| 7075 | `storyNightEvent` | 4 | 0 | 1527 | — |
| 7076 | `offerLastNightCall` | 4 | 0 | 1527 | — |
| 7077 | `performDubaiSpot` | 4 | 0 | 1527 | — |
| 7078 | `innDayCallHint` | 4 | 0 | 1527 | — |
| 7079 | `visitInn` | 4 | 0 | 1527 | — |
| 7080 | `visitRehearsal` | 4 | 0 | 1527 | — |
| 7081 | `orderAtCafe` | 4 | 0 | 1527 | — |
| 7082 | `visitInnChain` | 4 | 0 | 1527 | — |
| 7083 | `visitStall` | 4 | 1 | 1528 | 1339 |

### `remake/js/chapters/ch4-dubai-local.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7084 | `dirhamText` | 4 | 0 | 1528 | — |
| 7085 | `priceText` | 4 | 0 | 1528 | — |
| 7086 | `DUBAI_HEAT` | 4 | 0 | 1528 | — |
| 7087 | `STALL_MENU` | 4 | 0 | 1528 | — |

### `remake/js/chapters/ch4-lovers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7088 | `CH4_LOVERS_CALL` | 4 | 1 | 1529 | 1340 |
| 7089 | `chapterFourLoversScript` | 4 | 0 | 1529 | — |

### `remake/js/chapters/ch4-map-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7090 | `DUBAI_MAP_PLACES` | 4 | 0 | 1529 | — |
| 7091 | `chapterFourMapModel` | 4 | 2 | 1531 | 1341、1342 |

### `remake/js/chapters/ch4-morning.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7092 | `CH4_TSUMUGI_GLANCE` | 4 | 0 | 1531 | — |

### `remake/js/chapters/ch4-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7093 | `chapterFourPrepEvents` | 4 | 0 | 1531 | — |

### `remake/js/chapters/ch4-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7094 | `CH4_PROLOGUE` | 4 | 0 | 1531 | — |
| 7095 | `CH4_RESOLUTION` | 4 | 0 | 1531 | — |
| 7096 | `CH4_STORY_NIGHTS` | 4 | 0 | 1531 | — |
| 7097 | `DEPARTURE_MEMORY` | 4 | 1 | 1532 | 1343 |
| 7098 | `chapterFourDepartureMemoryLead` | 4 | 1 | 1533 | 1344 |
| 7099 | `chapterFourDepartureMemoryReturn` | 4 | 1 | 1534 | 1345 |

### `remake/js/chapters/ch4-staff-work-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7100 | `chapterFourStaffNight` | 4 | 0 | 1534 | — |
| 7101 | `chapterFourStaffDialogue` | 4 | 0 | 1534 | — |

### `remake/js/chapters/ch4-staff-work.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7102 | `adjustChapterFourStaffService` | 4 | 1 | 1535 | 1346 |

### `remake/js/chapters/ch4-standings.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7103 | `NAME` | 4 | 0 | 1535 | — |
| 7104 | `chapterFourNameOf` | 4 | 0 | 1535 | — |
| 7105 | `NOTES` | 4 | 0 | 1535 | — |
| 7106 | `chapterFourStandingsView` | 4 | 0 | 1535 | — |
| 7107 | `playChapterFourVotes` | 4 | 0 | 1535 | — |
| 7108 | `showChapterFourStandings` | 4 | 0 | 1535 | — |

### `remake/js/chapters/ch4-story-wiring.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7109 | `CH4_NOOR_STAR` | 4 | 0 | 1535 | — |

### `remake/js/chapters/ch4-tour.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7110 | `chapterFourTourScript` | 4 | 0 | 1535 | — |

### `remake/js/chapters/ch4-tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7111 | `runChapterFourCraft` | 4 | 0 | 1535 | — |

### `remake/js/chapters/ch4-verdict.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7112 | `PLANS` | 4 | 0 | 1535 | — |
| 7113 | `SWEET_TASTE_LINES` | 4 | 0 | 1535 | — |
| 7114 | `HALL_HINTS` | 4 | 1 | 1536 | 1347 |
| 7115 | `CUSTOMER_LAST_WORDS` | 4 | 0 | 1536 | — |
| 7116 | `CUSTOMER_LAST_LINE` | 4 | 0 | 1536 | — |
| 7117 | `chapterFourCraftAdvice` | 4 | 2 | 1538 | 1348、1349 |
| 7118 | `chapterFourCustomerLines` | 4 | 0 | 1538 | — |
| 7119 | `chapterFourPlanReview` | 4 | 0 | 1538 | — |
| 7120 | `chapterFourReviewLines` | 4 | 0 | 1538 | — |
| 7121 | `chapterFourFinalDialogue` | 4 | 0 | 1538 | — |

### `remake/js/chapters/ch4.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7122 | `menuButton` | 4 | 0 | 1538 | — |
| 7123 | `openMenu` | 4 | 0 | 1538 | — |
| 7124 | `renderCard` | 4 | 0 | 1538 | — |
| 7125 | `openChapter` | 4 | 0 | 1538 | — |
| 7126 | `readAndCommit` | 4 | 0 | 1538 | — |
| 7127 | `renderPrep` | 4 | 0 | 1538 | — |
| 7128 | `renderCompanionChoice` | 4 | 0 | 1538 | — |
| 7129 | `renderScene` | 4 | 0 | 1538 | — |
| 7130 | `loverActions` | 4 | 0 | 1538 | — |
| 7131 | `renderFree` | 4 | 0 | 1538 | — |
| 7132 | `renderDubaiDaily` | 4 | 0 | 1538 | — |
| 7133 | `renderEve` | 4 | 1 | 1539 | 1350 |
| 7134 | `renderBeachInvite` | 4 | 0 | 1539 | — |
| 7135 | `renderArrival` | 4 | 0 | 1539 | — |
| 7136 | `renderEvening` | 4 | 0 | 1539 | — |
| 7137 | `renderTournament` | 4 | 0 | 1539 | — |
| 7138 | `showChapterFourCommittedResult` | 4 | 0 | 1539 | — |
| 7139 | `runTournament` | 4 | 0 | 1539 | — |
| 7140 | `RECAP_STRATEGY` | 4 | 0 | 1539 | — |
| 7141 | `chapterFourRecap` | 4 | 0 | 1539 | — |
| 7142 | `renderComplete` | 4 | 0 | 1539 | — |
| 7143 | `renderError` | 4 | 0 | 1539 | — |

### `remake/js/chapters/ch5-catering-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7144 | `CATERING_REQUESTS` | 6 | 8 | 1547 | 1351、1352、1353、1354、1355、1356、1357、1358 |
| 7145 | `cateringSlotBlock` | 4 | 0 | 1547 | — |
| 7146 | `cateringDelegationBlock` | 4 | 0 | 1547 | — |
| 7147 | `cateringShift` | 4 | 0 | 1547 | — |
| 7148 | `CATERING_ADVICE` | 4 | 1 | 1548 | 1359 |

### `remake/js/chapters/ch5-catering-origin.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7149 | `readBusiness` | 4 | 1 | 1549 | 1360 |

### `remake/js/chapters/ch5-catering.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7150 | `slotWord` | 4 | 0 | 1549 | — |
| 7151 | `yen` | 4 | 0 | 1549 | — |
| 7152 | `requestMessage` | 4 | 0 | 1549 | — |
| 7153 | `lapseMessage` | 4 | 0 | 1549 | — |
| 7154 | `deliverCateringMorning` | 4 | 1 | 1550 | 1361 |
| 7155 | `body` | 4 | 0 | 1550 | — |
| 7156 | `dayWord` | 4 | 0 | 1550 | — |
| 7157 | `when` | 4 | 0 | 1550 | — |
| 7158 | `payWord` | 4 | 0 | 1550 | — |
| 7159 | `assignTsumugi` | 4 | 0 | 1550 | — |
| 7160 | `settleCateringWork` | 4 | 1 | 1551 | 1362 |
| 7161 | `suspendCateringInvites` | 4 | 0 | 1551 | — |
| 7162 | `finishCateringSeason` | 4 | 0 | 1551 | — |
| 7163 | `cateringDesk` | 4 | 0 | 1551 | — |
| 7164 | `back` | 4 | 0 | 1551 | — |
| 7165 | `details` | 4 | 0 | 1551 | — |
| 7166 | `delegateOption` | 4 | 0 | 1551 | — |
| 7167 | `askTsumugi` | 4 | 0 | 1551 | — |
| 7168 | `openCateringDesk` | 4 | 0 | 1551 | — |
| 7169 | `chapterFiveCateringSpot` | 4 | 0 | 1551 | — |
| 7170 | `performCateringSpot` | 4 | 0 | 1551 | — |

### `remake/js/chapters/ch5-daily.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7171 | `CH5_CALL_SPOT` | 4 | 0 | 1551 | — |
| 7172 | `CH5_LAB_SPOT` | 4 | 0 | 1551 | — |
| 7173 | `doctorLabDescription` | 4 | 0 | 1551 | — |
| 7174 | `chapterFiveDailyDefinition` | 4 | 0 | 1551 | — |
| 7175 | `CH5_CITY_SHOP` | 4 | 0 | 1551 | — |
| 7176 | `travelGoal` | 4 | 0 | 1551 | — |
| 7177 | `confirmTravelWithDate` | 4 | 0 | 1551 | — |
| 7178 | `performChapterFiveSpot` | 4 | 0 | 1551 | — |
| 7179 | `finishDoctorScheduling` | 4 | 0 | 1551 | — |
| 7180 | `performDoctorLab` | 4 | 1 | 1552 | 1363 |
| 7181 | `offerSumiTrial` | 4 | 1 | 1553 | 1364 |
| 7182 | `runPrep` | 4 | 1 | 1554 | 1365 |

### `remake/js/chapters/ch5-dubai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7183 | `DUBAI_SPOTS` | 4 | 0 | 1554 | — |
| 7184 | `TO_DUBAI_SPOT` | 4 | 0 | 1554 | — |
| 7185 | `chapterFiveDubaiPin` | 4 | 0 | 1554 | — |
| 7186 | `LOAD_FAILED` | 4 | 1 | 1555 | 1366 |
| 7187 | `performDubaiSpot` | 4 | 0 | 1555 | — |
| 7188 | `readDubaiChain` | 4 | 0 | 1555 | — |
| 7189 | `goToDubai` | 4 | 0 | 1555 | — |
| 7190 | `meetFarisAtShop` | 4 | 0 | 1555 | — |
| 7191 | `visitNoorCafe` | 4 | 0 | 1555 | — |
| 7192 | `visitNoorChain` | 4 | 0 | 1555 | — |

### `remake/js/chapters/ch5-invite.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7193 | `when` | 4 | 0 | 1555 | — |
| 7194 | `place` | 4 | 0 | 1555 | — |
| 7195 | `dayBusy` | 4 | 0 | 1555 | — |
| 7196 | `inviteView` | 4 | 2 | 1557 | 1367、1368 |
| 7197 | `inviteShortcut` | 4 | 0 | 1557 | — |

### `remake/js/chapters/ch5-party-plan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7198 | `SEAT_LABELS` | 4 | 0 | 1557 | — |

### `remake/js/chapters/ch5-party.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7199 | `runAfterParty` | 4 | 0 | 1557 | — |

### `remake/js/chapters/ch5-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7200 | `CH5_FREE_SCENES` | 4 | 0 | 1557 | — |
| 7201 | `CH5_PREP_TRIAL_STAMINA_NOTE` | 4 | 0 | 1557 | — |
| 7202 | `CH5_PREP_TRIALS` | 4 | 1 | 1558 | 1369 |
| 7203 | `CH5_AFTERMATH` | 4 | 0 | 1558 | — |
| 7204 | `CH5_CALL_OPEN_NOTE` | 4 | 0 | 1558 | — |

### `remake/js/chapters/ch5-prologue.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7205 | `CH5_PROLOGUE` | 4 | 0 | 1558 | — |
| 7206 | `CH5_LEGACY_PROLOGUE` | 4 | 0 | 1558 | — |

### `remake/js/chapters/ch5-shop-stamps-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7207 | `SHOP_STAMP_REGIONS` | 4 | 0 | 1558 | — |

### `remake/js/chapters/ch5-shop-stamps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7208 | `KUJI_NOTE` | 4 | 0 | 1558 | — |
| 7209 | `noteShopStamp` | 4 | 0 | 1558 | — |
| 7210 | `shopStampsShortcut` | 4 | 0 | 1558 | — |
| 7211 | `bookBody` | 4 | 0 | 1558 | — |
| 7212 | `openShopStampBook` | 4 | 0 | 1558 | — |

### `remake/js/chapters/ch5-shops.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7213 | `CH5_SHOPS` | 4 | 0 | 1558 | — |
| 7214 | `showroom` | 4 | 0 | 1558 | — |
| 7215 | `samechanShop` | 4 | 0 | 1558 | — |
| 7216 | `agehaShop` | 4 | 0 | 1558 | — |
| 7217 | `performChapterFiveShop` | 4 | 1 | 1559 | 1370 |
| 7218 | `agehaRomanceVisit` | 4 | 1 | 1560 | 1371 |
| 7219 | `TONARI_TALKS` | 4 | 0 | 1560 | — |
| 7220 | `hiyoriSeat` | 4 | 1 | 1561 | 1372 |
| 7221 | `hiyoriSumiTalk` | 4 | 0 | 1561 | — |
| 7222 | `performChapterFiveTonariTalk` | 4 | 0 | 1561 | — |

### `remake/js/chapters/ch5-tokyo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7223 | `TOKYO_SPOTS` | 4 | 0 | 1561 | — |
| 7224 | `TO_TOKYO_SPOT` | 4 | 0 | 1561 | — |
| 7225 | `tokyoSpotsNow` | 4 | 0 | 1561 | — |
| 7226 | `readMashiroBond` | 4 | 0 | 1561 | — |
| 7227 | `performTokyoSpot` | 4 | 1 | 1562 | 1373 |
| 7228 | `offerTetsuko` | 4 | 0 | 1562 | — |
| 7229 | `visitTetsuko` | 4 | 0 | 1562 | — |

### `remake/js/chapters/ch5-travel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7230 | `tokyoVanBlock` | 4 | 0 | 1562 | — |

### `remake/js/chapters/ch5.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7231 | `MATCH_CARDS` | 4 | 0 | 1562 | — |
| 7232 | `ADJUST_LINES` | 4 | 0 | 1562 | — |
| 7233 | `FAILED_LINES` | 4 | 0 | 1562 | — |
| 7234 | `menuButton` | 4 | 0 | 1562 | — |
| 7235 | `openMenu` | 4 | 0 | 1562 | — |
| 7236 | `card` | 4 | 0 | 1562 | — |
| 7237 | `openChapter` | 4 | 0 | 1562 | — |
| 7238 | `readScene` | 4 | 0 | 1562 | — |
| 7239 | `LIME_SCREEN` | 4 | 0 | 1562 | — |
| 7240 | `renderScene` | 4 | 0 | 1562 | — |
| 7241 | `SCAN_SCENES` | 4 | 0 | 1562 | — |
| 7242 | `renderDeadlineCard` | 4 | 0 | 1562 | — |
| 7243 | `renderTimeoutCard` | 4 | 0 | 1562 | — |
| 7244 | `renderPrep` | 4 | 1 | 1563 | 1374 |
| 7245 | `renderScheduled` | 4 | 0 | 1563 | — |
| 7246 | `renderMatch` | 4 | 0 | 1563 | — |
| 7247 | `voteNote` | 4 | 0 | 1563 | — |
| 7248 | `renderSecondCupReady` | 4 | 1 | 1564 | 1375 |
| 7249 | `craftSecondCup` | 4 | 0 | 1564 | — |
| 7250 | `renderFinale` | 4 | 0 | 1564 | — |
| 7251 | `showResult` | 4 | 0 | 1564 | — |
| 7252 | `renderPostEnding` | 4 | 0 | 1564 | — |
| 7253 | `renderComplete` | 4 | 1 | 1565 | 1376 |
| 7254 | `reflectionActions` | 4 | 0 | 1565 | — |
| 7255 | `renderError` | 4 | 0 | 1565 | — |

### `remake/js/chapters/continue-looks.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7256 | `decorateEncore` | 4 | 0 | 1565 | — |

### `remake/js/chapters/continue-lovers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7257 | `LOVER_CONTINUE_SCRIPTS` | 4 | 1 | 1566 | 1377 |

### `remake/js/chapters/continue-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7258 | `createContinueView` | 4 | 0 | 1566 | — |

### `remake/js/chapters/departure-prep.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7259 | `departurePrepDefinition` | 4 | 0 | 1566 | — |

### `remake/js/chapters/first-brew.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7260 | `configureFirstBrew` | 4 | 0 | 1566 | — |
| 7261 | `firstBrewOrder` | 4 | 0 | 1566 | — |
| 7262 | `serveInitialFirstBrew` | 4 | 0 | 1566 | — |
| 7263 | `serveFirstBrew` | 4 | 0 | 1566 | — |

### `remake/js/chapters/friend-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7264 | `readFriendLime` | 4 | 0 | 1566 | — |

### `remake/js/chapters/gameover.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7265 | `SUMI_CONTINUE_SCRIPTS` | 4 | 0 | 1566 | — |
| 7266 | `buildGameOver` | 4 | 0 | 1566 | — |

### `remake/js/chapters/lover-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7267 | `readLoverLime` | 4 | 0 | 1566 | — |
| 7268 | `readTournamentCheers` | 4 | 0 | 1566 | — |

### `remake/js/chapters/retry-assist.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7269 | `retryAssistOptions` | 4 | 0 | 1566 | — |
| 7270 | `chooseRetryAssist` | 4 | 0 | 1566 | — |

### `remake/js/chapters/tokyo-mukai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7271 | `MUKAI_SEAT` | 4 | 0 | 1566 | — |
| 7272 | `takeMukaiSeat` | 4 | 0 | 1566 | — |

### `remake/js/chapters/tournament-entrance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7273 | `ENTRANCE_CARDS` | 4 | 5 | 1571 | 1378、1379、1380、1381、1382 |
| 7274 | `NAME` | 4 | 0 | 1571 | — |
| 7275 | `CH1_EVE_NOTES` | 4 | 0 | 1571 | — |
| 7276 | `entryTag` | 4 | 0 | 1571 | — |
| 7277 | `playEntrance` | 4 | 0 | 1571 | — |

### `remake/js/chapters/tournament-title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7278 | `EVENTS` | 4 | 0 | 1571 | — |

### `remake/js/chapters/visit-chains.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7279 | `VISIT_CHAINS` | 4 | 0 | 1571 | — |

### `remake/js/core/activity-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7280 | `activity-tutorial` | 6 | 0 | 1571 | — |

### `remake/js/core/autosave-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7281 | `autosave-notice` | 4 | 0 | 1571 | — |

### `remake/js/core/award-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7282 | `award-art` | 4 | 0 | 1571 | — |

### `remake/js/core/award-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7283 | `award-notice` | 4 | 0 | 1571 | — |

### `remake/js/core/award-rewards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7284 | `award-rewards` | 4 | 0 | 1571 | — |

### `remake/js/core/awards-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7285 | `awards-data` | 4 | 2 | 1573 | 1383、1384 |

### `remake/js/core/backup-status.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7286 | `backup-status` | 4 | 0 | 1573 | — |

### `remake/js/core/chapter-actions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7287 | `chapter-actions` | 4 | 0 | 1573 | — |

### `remake/js/core/chapter-clock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7288 | `chapter-clock` | 4 | 0 | 1573 | — |

### `remake/js/core/chapter-menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7289 | `chapter-menu` | 4 | 0 | 1573 | — |

### `remake/js/core/chapter-recovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7290 | `chapter-recovery` | 4 | 0 | 1573 | — |

### `remake/js/core/chapter-title-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7291 | `chapter-title-art` | 4 | 0 | 1573 | — |

### `remake/js/core/cinema-discovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7292 | `cinema-discovery` | 4 | 0 | 1573 | — |

### `remake/js/core/city-locations.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7293 | `city-locations` | 4 | 0 | 1573 | — |

### `remake/js/core/coal-stock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7294 | `coal-stock` | 4 | 0 | 1573 | — |

### `remake/js/core/condition.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7295 | `condition` | 4 | 0 | 1573 | — |

### `remake/js/core/consumables.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7296 | `consumables` | 2 | 2 | 1575 | 1746、1747 |

### `remake/js/core/craft-version.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7297 | `craft-version` | 4 | 0 | 1575 | — |

### `remake/js/core/cycle-display.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7298 | `cycle-display` | 4 | 0 | 1575 | — |

### `remake/js/core/data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7299 | `data` | 4 | 0 | 1575 | — |

### `remake/js/core/extra-games.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7300 | `extra-games` | 4 | 0 | 1575 | — |

### `remake/js/core/flavor-genres.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7301 | `flavor-genres` | 4 | 0 | 1575 | — |

### `remake/js/core/flavor-mastery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7302 | `flavor-mastery` | 6 | 1 | 1576 | 1385 |

### `remake/js/core/gain-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7303 | `gain-notice` | 4 | 0 | 1576 | — |

### `remake/js/core/gallery-catalog.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7304 | `gallery-catalog` | 4 | 0 | 1576 | — |

### `remake/js/core/gift-code.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7305 | `gift-code` | 4 | 0 | 1576 | — |

### `remake/js/core/growth-board-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7306 | `growth-board-data` | 4 | 0 | 1576 | — |

### `remake/js/core/growth-lessons.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7307 | `growth-lessons` | 4 | 0 | 1576 | — |

### `remake/js/core/growth-memory.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7308 | `growth-memory` | 4 | 0 | 1576 | — |

### `remake/js/core/growth.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7309 | `growth` | 4 | 0 | 1576 | — |

### `remake/js/core/hobby-gear.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7310 | `hobby-gear` | 4 | 0 | 1576 | — |

### `remake/js/core/home-rig-pick.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7311 | `home-rig-pick` | 4 | 0 | 1576 | — |

### `remake/js/core/judge-preferences.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7312 | `judge-preferences` | 4 | 0 | 1576 | — |

### `remake/js/core/keepsakes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7313 | `keepsakes` | 4 | 0 | 1576 | — |

### `remake/js/core/level-skills.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7314 | `level-skills` | 4 | 0 | 1576 | — |

### `remake/js/core/loading-comics.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7315 | `sumi-cold-tea` | 4 | 0 | 1576 | — |
| 7316 | `sumi-cloth-fold` | 4 | 0 | 1576 | — |
| 7317 | `sweet-unit` | 4 | 0 | 1576 | — |
| 7318 | `adam-key-ring` | 4 | 0 | 1576 | — |
| 7319 | `mint-ranking` | 4 | 0 | 1576 | — |
| 7320 | `mint-service` | 4 | 1 | 1577 | 1386 |
| 7321 | `cake-apology` | 4 | 0 | 1577 | — |
| 7322 | `adam-photo-album` | 4 | 0 | 1577 | — |
| 7323 | `restored-01` | 4 | 0 | 1577 | — |
| 7324 | `restored-02` | 4 | 0 | 1577 | — |
| 7325 | `restored-05` | 4 | 0 | 1577 | — |
| 7326 | `restored-08` | 4 | 0 | 1577 | — |
| 7327 | `restored-12` | 4 | 0 | 1577 | — |
| 7328 | `restored-13` | 4 | 0 | 1577 | — |
| 7329 | `restored-15` | 4 | 0 | 1577 | — |
| 7330 | `restored-17` | 4 | 1 | 1578 | 1387 |
| 7331 | `restored-18` | 4 | 0 | 1578 | — |
| 7332 | `restored-19` | 4 | 0 | 1578 | — |
| 7333 | `restored-21` | 4 | 0 | 1578 | — |
| 7334 | `restored-26` | 4 | 0 | 1578 | — |
| 7335 | `restored-29` | 4 | 0 | 1578 | — |
| 7336 | `restored-32` | 4 | 0 | 1578 | — |
| 7337 | `restored-33` | 4 | 0 | 1578 | — |
| 7338 | `restored-38` | 4 | 0 | 1578 | — |
| 7339 | `restored-39` | 4 | 1 | 1579 | 1388 |
| 7340 | `wang-lychee` | 4 | 1 | 1580 | 1389 |
| 7341 | `sui-stamp-card` | 4 | 0 | 1580 | — |
| 7342 | `sheikh-traveler` | 4 | 0 | 1580 | — |
| 7343 | `dasilva-festa-break` | 4 | 0 | 1580 | — |
| 7344 | `sui-long-review` | 4 | 0 | 1580 | — |
| 7345 | `sheikh-camel-gift` | 4 | 0 | 1580 | — |
| 7346 | `samechan-watermelon-bite` | 4 | 0 | 1580 | — |
| 7347 | `saku-every-order` | 4 | 0 | 1580 | — |
| 7348 | `saku-photo-face` | 4 | 0 | 1580 | — |
| 7349 | `ageha-full-coord` | 4 | 0 | 1580 | — |
| 7350 | `ageha-model-job` | 4 | 0 | 1580 | — |
| 7351 | `rei-castle-cake` | 4 | 0 | 1580 | — |
| 7352 | `rei-mamachari` | 4 | 0 | 1580 | — |
| 7353 | `steve-lemon-tree` | 4 | 0 | 1580 | — |
| 7354 | `steve-magnifier` | 4 | 0 | 1580 | — |
| 7355 | `volk-kitten` | 4 | 0 | 1580 | — |
| 7356 | `volk-hammock` | 4 | 0 | 1580 | — |
| 7357 | `salaryman-fast-fingers` | 4 | 0 | 1580 | — |
| 7358 | `salaryman-make-laugh` | 4 | 0 | 1580 | — |
| 7359 | `kemuri-jar-machine` | 4 | 0 | 1580 | — |
| 7360 | `kemuri-snow-sandals` | 4 | 1 | 1581 | 1390 |
| 7361 | `pakki-gum-bubble` | 4 | 0 | 1581 | — |
| 7362 | `pakki-kendama` | 4 | 0 | 1581 | — |
| 7363 | `emil-mustache-smile` | 4 | 0 | 1581 | — |
| 7364 | `emil-evil-eye` | 4 | 0 | 1581 | — |
| 7365 | `maezono-plain-water` | 4 | 0 | 1581 | — |
| 7366 | `maezono-lemon` | 4 | 0 | 1581 | — |
| 7367 | `dasilva-blackout-smile` | 4 | 0 | 1581 | — |
| 7368 | `maki-relax-shoulders` | 4 | 0 | 1581 | — |
| 7369 | `maki-ring-toss` | 4 | 0 | 1581 | — |
| 7370 | `yoru-club-mode` | 4 | 1 | 1582 | 1391 |
| 7371 | `yoru-old-photo` | 4 | 1 | 1583 | 1392 |
| 7372 | `sai-cleaning-game` | 4 | 0 | 1583 | — |
| 7373 | `nine-thousand-pancake` | 4 | 0 | 1583 | — |
| 7374 | `nine-thousand-smile-sign` | 4 | 0 | 1583 | — |
| 7375 | `noor-sand-scarf` | 4 | 0 | 1583 | — |
| 7376 | `noor-small-dune` | 4 | 0 | 1583 | — |
| 7377 | `mukai-hot-coffee` | 4 | 1 | 1584 | 1393 |
| 7378 | `tsumugi-sofa-portraits` | 4 | 0 | 1584 | — |
| 7379 | `hiyori-ramen-gulp` | 4 | 0 | 1584 | — |
| 7380 | `faris-welcome-carpet` | 4 | 0 | 1584 | — |
| 7381 | `faris-listen-cushions` | 4 | 0 | 1584 | — |
| 7382 | `hajime-entered-already` | 4 | 0 | 1584 | — |
| 7383 | `sumi-pudding-permission` | 4 | 0 | 1584 | — |
| 7384 | `naru-onion-tears` | 4 | 0 | 1584 | — |
| 7385 | `adam-stolen-catchphrase` | 4 | 0 | 1584 | — |
| 7386 | `minto-signboard-recruit` | 4 | 0 | 1584 | — |
| 7387 | `tsumugi-black-margin` | 4 | 0 | 1584 | — |
| 7388 | `rio-scent-expression` | 4 | 0 | 1584 | — |
| 7389 | `hiyori-fingers-at-work` | 4 | 0 | 1584 | — |
| 7390 | `samechan-kingdom-waterline` | 4 | 0 | 1584 | — |
| 7391 | `ageha-flash-overload` | 4 | 0 | 1584 | — |
| 7392 | `kumicho-standing-face` | 4 | 0 | 1584 | — |
| 7393 | `kuraudo-shadow-rose` | 4 | 0 | 1584 | — |
| 7394 | `salaryman-extra-mint` | 4 | 0 | 1584 | — |
| 7395 | `pakki-droplet-finals` | 4 | 0 | 1584 | — |
| 7396 | `sensu-paper-sumo` | 4 | 0 | 1584 | — |
| 7397 | `charcoal-repeatable-stain` | 4 | 0 | 1584 | — |
| 7398 | `emil-one-year-part` | 4 | 0 | 1584 | — |
| 7399 | `uezono-wood-aroma` | 4 | 0 | 1584 | — |
| 7400 | `sai-three-squares` | 4 | 0 | 1584 | — |
| 7401 | `maki-bigger-name` | 4 | 0 | 1584 | — |
| 7402 | `ayatori-raffle-box` | 4 | 0 | 1584 | — |
| 7403 | `steve-sour-meter` | 4 | 0 | 1584 | — |
| 7404 | `volk-smile-proof` | 4 | 0 | 1584 | — |
| 7405 | `mashiro-sleeping-shift` | 4 | 1 | 1585 | 1394 |
| 7406 | `mashiro-tetsuko-seat` | 4 | 0 | 1585 | — |
| 7407 | `mukai-dancing-floor` | 4 | 0 | 1585 | — |
| 7408 | `yoru-stylus-break` | 4 | 0 | 1585 | — |
| 7409 | `tetsuko-flattened-box` | 4 | 0 | 1585 | — |
| 7410 | `wang-dragon-hide-and-seek` | 4 | 0 | 1585 | — |
| 7411 | `sheikh-fourth-cup` | 4 | 0 | 1585 | — |
| 7412 | `taiyo-dancing-directions` | 4 | 0 | 1585 | — |
| 7413 | `faris-shadow-finish` | 4 | 0 | 1585 | — |
| 7414 | `khalil-back-seat-coach` | 4 | 0 | 1585 | — |
| 7415 | `noor-shoe-downhill` | 4 | 0 | 1585 | — |
| 7416 | `shisha-9000-place-a-pause` | 4 | 0 | 1585 | — |

### `remake/js/core/loading-flavor-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7417 | `loading-flavor-view` | 4 | 0 | 1585 | — |

### `remake/js/core/loading-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7418 | `loading-flavors` | 4 | 1 | 1586 | 1395 |

### `remake/js/core/loading.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7419 | `loading` | 4 | 0 | 1586 | — |

### `remake/js/core/look.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7420 | `look` | 4 | 0 | 1586 | — |

### `remake/js/core/lover-rewards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7421 | `lover-rewards` | 4 | 0 | 1586 | — |

### `remake/js/core/mastery-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7422 | `mastery-notice` | 4 | 0 | 1586 | — |

### `remake/js/core/minto-cheki-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7423 | `minto-cheki-data` | 4 | 1 | 1587 | 1396 |

### `remake/js/core/participation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7424 | `participation` | 4 | 0 | 1587 | — |

### `remake/js/core/play-mastery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7425 | `play-mastery` | 4 | 2 | 1589 | 1397、1398 |

### `remake/js/core/play-tiers.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7426 | `play-tiers` | 4 | 0 | 1589 | — |

### `remake/js/core/purikura-character-stamps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7427 | `purikura-character-stamps` | 4 | 0 | 1589 | — |

### `remake/js/core/purikura-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7428 | `purikura-data` | 4 | 1 | 1590 | 1399 |

### `remake/js/core/purikura-doodle.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7429 | `purikura-doodle` | 4 | 0 | 1590 | — |

### `remake/js/core/purikura-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7430 | `purikura-photo` | 4 | 0 | 1590 | — |

### `remake/js/core/ramune.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7431 | `ramune` | 4 | 1 | 1591 | 1400 |

### `remake/js/core/recipe-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7432 | `recipe-book` | 4 | 0 | 1591 | — |

### `remake/js/core/reel-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7433 | `reel-progress` | 4 | 0 | 1591 | — |

### `remake/js/core/relationships.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7434 | `relationships` | 4 | 0 | 1591 | — |

### `remake/js/core/rokuro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7435 | `rokuro` | 4 | 0 | 1591 | — |

### `remake/js/core/romance-hesitation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7436 | `romance-hesitation` | 4 | 0 | 1591 | — |

### `remake/js/core/save-failed-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7437 | `save-failed-notice` | 4 | 0 | 1591 | — |

### `remake/js/core/scene-motions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7438 | `scene-motions` | 4 | 0 | 1591 | — |

### `remake/js/core/share-image.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7439 | `share-image` | 4 | 0 | 1591 | — |

### `remake/js/core/shift-pay.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7440 | `shift-pay` | 4 | 0 | 1591 | — |

### `remake/js/core/side-area.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7441 | `side-area` | 4 | 0 | 1591 | — |

### `remake/js/core/stale-module-recovery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7442 | `stale-module-recovery` | 4 | 0 | 1591 | — |

### `remake/js/core/stat-progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7443 | `stat-progress` | 4 | 0 | 1591 | — |

### `remake/js/core/stat-step-tables.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7444 | `stat-step-tables` | 4 | 0 | 1591 | — |

### `remake/js/core/state.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7445 | `state` | 6 | 0 | 1591 | — |

### `remake/js/core/stats.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7446 | `stats` | 6 | 1 | 1592 | 1401 |

### `remake/js/core/store-logos.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7447 | `store-logos` | 4 | 0 | 1592 | — |

### `remake/js/core/tool-skins.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7448 | `tool-skins` | 4 | 0 | 1592 | — |

### `remake/js/core/transition-moves.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7449 | `transition-moves` | 4 | 0 | 1592 | — |

### `remake/js/core/transitions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7450 | `transitions` | 4 | 0 | 1592 | — |

### `remake/js/core/ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7451 | `ui` | 4 | 0 | 1592 | — |

### `remake/js/core/util.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7452 | `util` | 4 | 0 | 1592 | — |

### `remake/js/core/versus-gift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7453 | `versus-gift` | 4 | 0 | 1592 | — |

### `remake/js/core/vote-style.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7454 | `vote-style` | 4 | 0 | 1592 | — |

## [制作・ミニゲーム・縦画面・試遊など](coverage/08.md)

### `remake/astra.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7455 | `astra` | 3 | 0 | 1592 | — |

### `remake/axe-throw.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7456 | `axe-throw` | 3 | 0 | 1592 | — |

### `remake/camel-astra/bond.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7457 | `bond` | 4 | 1 | 1593 | 1307 |

### `remake/camel-astra/game.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7458 | `game` | 4 | 0 | 1593 | — |

### `remake/camel-astra/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7459 | `index` | 3 | 0 | 1593 | — |

### `remake/camel-astra/meeting.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7460 | `meeting` | 4 | 0 | 1593 | — |

### `remake/camel-astra/model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7461 | `model` | 4 | 0 | 1593 | — |

### `remake/camel-astra/rivals.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7462 | `rivals` | 4 | 0 | 1593 | — |

### `remake/camel-astra/stable.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7463 | `stable` | 4 | 0 | 1593 | — |

### `remake/camel-astra/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7464 | `style` | 3 | 0 | 1593 | — |

### `remake/camel-astra/track.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7465 | `track` | 4 | 0 | 1593 | — |

### `remake/camel-astra/training.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7466 | `training` | 4 | 1 | 1594 | 1308 |

### `remake/camel-astra/view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7467 | `view` | 4 | 1 | 1595 | 1309 |

### `remake/camel-race.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7468 | `camel-race` | 3 | 0 | 1595 | — |

### `remake/css/astra-pull.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7469 | `astra-pull` | 3 | 0 | 1595 | — |

### `remake/css/continue-manga.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7470 | `continue-manga` | 3 | 0 | 1595 | — |

### `remake/css/craft-phone.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7471 | `craft-phone` | 3 | 0 | 1595 | — |

### `remake/css/craft-stage.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7472 | `craft-stage` | 3 | 0 | 1595 | — |

### `remake/css/craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7473 | `craft` | 3 | 0 | 1595 | — |

### `remake/css/daily-menu.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7474 | `daily-menu` | 3 | 0 | 1595 | — |

### `remake/css/daily.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7475 | `daily` | 3 | 0 | 1595 | — |

### `remake/css/desert-ride.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7476 | `desert-ride` | 3 | 0 | 1595 | — |

### `remake/css/flavor-guide.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7477 | `flavor-guide` | 3 | 0 | 1595 | — |

### `remake/css/look-vertical-craft.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7478 | `look-vertical-craft` | 3 | 0 | 1595 | — |

### `remake/css/look-vertical-result.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7479 | `look-vertical-result` | 3 | 0 | 1595 | — |

### `remake/css/look-vertical-sheet.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7480 | `look-vertical-sheet` | 3 | 0 | 1595 | — |

### `remake/css/look-vertical-tournament.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7481 | `look-vertical-tournament` | 3 | 0 | 1595 | — |

### `remake/css/look-vertical.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7482 | `look-vertical` | 5 | 0 | 1595 | — |

### `remake/css/steam.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7483 | `steam` | 3 | 0 | 1595 | — |

### `remake/css/tetsuko-portrait.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7484 | `tetsuko-portrait` | 3 | 0 | 1595 | — |

### `remake/css/tetsuko-time.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7485 | `tetsuko-time` | 3 | 0 | 1595 | — |

### `remake/css/trpg-cafe.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7486 | `trpg-cafe` | 3 | 0 | 1595 | — |

### `remake/css/trpg-check.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7487 | `trpg-check` | 3 | 0 | 1595 | — |

### `remake/css/trpg-roll-show.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7488 | `trpg-roll-show` | 3 | 0 | 1595 | — |

### `remake/css/trpg-session.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7489 | `trpg-session` | 3 | 0 | 1595 | — |

### `remake/css/trpg-stage.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7490 | `trpg-stage` | 3 | 0 | 1595 | — |

### `remake/css/vn.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7491 | `vn` | 3 | 0 | 1595 | — |

### `remake/desert-ride.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7492 | `desert-ride` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7493 | `flavor-quiz` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/banana.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7494 | `banana` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/bergamot-tea.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7495 | `bergamot-tea` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/blackcurrant.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7496 | `blackcurrant` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/blueberry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7497 | `blueberry` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/cappuccino.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7498 | `cappuccino` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/cardamom.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7499 | `cardamom` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/cherry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7500 | `cherry` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/chocolate.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7501 | `chocolate` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/cinnamon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7502 | `cinnamon` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/coconut.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7503 | `coconut` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/grape.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7504 | `grape` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/grapefruit.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7505 | `grapefruit` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/honey.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7506 | `honey` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/jasmine.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7507 | `jasmine` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/kiwi.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7508 | `kiwi` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/lemon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7509 | `lemon` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/lychee.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7510 | `lychee` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/mango.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7511 | `mango` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/melon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7512 | `melon` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/mint.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7513 | `mint` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/orange.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7514 | `orange` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/passion-fruit.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7515 | `passion-fruit` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/peach.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7516 | `peach` | 3 | 0 | 1595 | — |

### `remake/flavor-quiz/pineapple.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7517 | `pineapple` | 3 | 1 | 1596 | 1732 |

### `remake/flavor-quiz/pistachio.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7518 | `pistachio` | 3 | 0 | 1596 | — |

### `remake/flavor-quiz/rose.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7519 | `rose` | 3 | 0 | 1596 | — |

### `remake/flavor-quiz/strawberry.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7520 | `strawberry` | 3 | 0 | 1596 | — |

### `remake/flavor-quiz/two-apples.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7521 | `two-apples` | 3 | 0 | 1596 | — |

### `remake/flavor-quiz/vanilla.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7522 | `vanilla` | 3 | 1 | 1597 | 1733 |

### `remake/flavor-quiz/watermelon.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7523 | `watermelon` | 3 | 0 | 1597 | — |

### `remake/ichidai.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7524 | `ichidai` | 3 | 0 | 1597 | — |

### `remake/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7525 | `index` | 3 | 0 | 1597 | — |

### `remake/js/appearance/bench.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7526 | `bench` | 4 | 0 | 1597 | — |

### `remake/js/appearance/select.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7527 | `select` | 4 | 0 | 1597 | — |

### `remake/js/astra/arena.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7528 | `arena` | 4 | 0 | 1597 | — |

### `remake/js/astra/blend.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7529 | `blend` | 4 | 0 | 1597 | — |

### `remake/js/astra/duel-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7530 | `duel-model` | 4 | 0 | 1597 | — |

### `remake/js/astra/duel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7531 | `duel` | 4 | 0 | 1597 | — |

### `remake/js/astra/entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7532 | `entry` | 4 | 0 | 1597 | — |

### `remake/js/astra/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7533 | `main` | 4 | 0 | 1597 | — |

### `remake/js/astra/opening.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7534 | `opening` | 4 | 0 | 1597 | — |

### `remake/js/astra/promotion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7535 | `promotion` | 4 | 0 | 1597 | — |

### `remake/js/astra/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7536 | `pull` | 4 | 0 | 1597 | — |

### `remake/js/astra/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7537 | `result` | 4 | 0 | 1597 | — |

### `remake/js/astra/steam.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7538 | `steam` | 4 | 0 | 1597 | — |

### `remake/js/astra/time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7539 | `time` | 4 | 0 | 1597 | — |

### `remake/js/astra/tournament-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7540 | `tournament-model` | 4 | 0 | 1597 | — |

### `remake/js/astra/tournament-sample.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7541 | `tournament-sample` | 4 | 0 | 1597 | — |

### `remake/js/astra/tournament.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7542 | `tournament` | 4 | 0 | 1597 | — |

### `remake/js/axe-rush/celebrate.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7543 | `celebrate` | 6 | 1 | 1598 | 1310 |

### `remake/js/axe-rush/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7544 | `main` | 6 | 0 | 1598 | — |

### `remake/js/axe-rush/play.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7545 | `play` | 6 | 3 | 1601 | 1311、1312、1313 |

### `remake/js/axe-rush/review.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7546 | `review` | 2 | 2 | 1603 | 1738、1739 |

### `remake/js/axe-rush/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7547 | `title` | 4 | 0 | 1603 | — |

### `remake/js/axe-rush/ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7548 | `ui` | 6 | 1 | 1604 | 1314 |

### `remake/js/axe-throw-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7549 | `axe-throw-page` | 4 | 2 | 1606 | 1315、1316 |

### `remake/js/camel-race-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7550 | `camel-race-page` | 4 | 0 | 1606 | — |

### `remake/js/craft/advice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7551 | `advice` | 3 | 3 | 1609 | 1402、1403、1404 |

### `remake/js/craft/attack-training.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7552 | `attack-training` | 3 | 0 | 1609 | — |

### `remake/js/craft/audience.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7553 | `audience` | 3 | 0 | 1609 | — |

### `remake/js/craft/bench-ui.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7554 | `bench-ui` | 3 | 6 | 1615 | 1405、1406、1407、1408、1409、1410 |

### `remake/js/craft/broadcast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7555 | `broadcast` | 3 | 0 | 1615 | — |

### `remake/js/craft/ch1-votes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7556 | `ch1-votes` | 3 | 0 | 1615 | — |

### `remake/js/craft/common.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7557 | `common` | 3 | 0 | 1615 | — |

### `remake/js/craft/conditions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7558 | `conditions` | 3 | 0 | 1615 | — |

### `remake/js/craft/context.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7559 | `context` | 3 | 0 | 1615 | — |

### `remake/js/craft/demo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7560 | `demo` | 3 | 0 | 1615 | — |

### `remake/js/craft/digital-clock.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7561 | `digital-clock` | 3 | 0 | 1615 | — |

### `remake/js/craft/draw-feel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7562 | `draw-feel` | 3 | 0 | 1615 | — |

### `remake/js/craft/draw-gauge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7563 | `draw-gauge` | 3 | 0 | 1615 | — |

### `remake/js/craft/effect-visual.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7564 | `effect-visual` | 3 | 0 | 1615 | — |

### `remake/js/craft/equipment-preview.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7565 | `equipment-preview` | 3 | 0 | 1615 | — |

### `remake/js/craft/equipment-style.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7566 | `equipment-style` | 3 | 0 | 1615 | — |

### `remake/js/craft/feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7567 | `feedback` | 3 | 2 | 1617 | 1411、1412 |

### `remake/js/craft/flavor-card-share.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7568 | `flavor-card-share` | 5 | 1 | 1618 | 1413 |

### `remake/js/craft/flavor-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7569 | `flavor-card` | 3 | 0 | 1618 | — |

### `remake/js/craft/flavor-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7570 | `flavor-guide` | 3 | 2 | 1620 | 1414、1415 |

### `remake/js/craft/flavor-knowledge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7571 | `flavor-knowledge` | 3 | 0 | 1620 | — |

### `remake/js/craft/flavor-life.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7572 | `flavor-life` | 3 | 0 | 1620 | — |

### `remake/js/craft/flavor-profile.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7573 | `flavor-profile` | 3 | 0 | 1620 | — |

### `remake/js/craft/heat.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7574 | `heat` | 3 | 1 | 1621 | 1416 |

### `remake/js/craft/heat_logic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7575 | `heat_logic` | 3 | 0 | 1621 | — |

### `remake/js/craft/heat_view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7576 | `heat_view` | 3 | 0 | 1621 | — |

### `remake/js/craft/holes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7577 | `holes` | 3 | 1 | 1622 | 1417 |

### `remake/js/craft/holes_logic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7578 | `holes_logic` | 3 | 0 | 1622 | — |

### `remake/js/craft/holes_templates.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7579 | `holes_templates` | 3 | 0 | 1622 | — |

### `remake/js/craft/judge-ballot-comment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7580 | `judge-ballot-comment` | 3 | 0 | 1622 | — |

### `remake/js/craft/judge-ballot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7581 | `judge-ballot` | 3 | 0 | 1622 | — |

### `remake/js/craft/judge-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7582 | `judge-guide` | 3 | 0 | 1622 | — |

### `remake/js/craft/judge-liking.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7583 | `judge-liking` | 3 | 0 | 1622 | — |

### `remake/js/craft/loading.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7584 | `loading` | 3 | 0 | 1622 | — |

### `remake/js/craft/mental.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7585 | `mental` | 3 | 0 | 1622 | — |

### `remake/js/craft/mix-impression.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7586 | `mix-impression` | 3 | 0 | 1622 | — |

### `remake/js/craft/mix-taste.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7587 | `mix-taste` | 3 | 0 | 1622 | — |

### `remake/js/craft/naru-tasting.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7588 | `naru-tasting` | 3 | 0 | 1622 | — |

### `remake/js/craft/practice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7589 | `practice` | 5 | 0 | 1622 | — |

### `remake/js/craft/preview.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7590 | `preview` | 3 | 0 | 1622 | — |

### `remake/js/craft/progress.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7591 | `progress` | 3 | 0 | 1622 | — |

### `remake/js/craft/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7592 | `pull` | 3 | 7 | 1629 | 1418、1419、1420、1421、1422、1423、1424 |

### `remake/js/craft/rank-hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7593 | `rank-hud` | 3 | 0 | 1629 | — |

### `remake/js/craft/rank-voice-trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7594 | `rank-voice-trial` | 3 | 0 | 1629 | — |

### `remake/js/craft/result-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7595 | `result-card` | 3 | 0 | 1629 | — |

### `remake/js/craft/result-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7596 | `result-save` | 3 | 0 | 1629 | — |

### `remake/js/craft/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7597 | `result` | 3 | 1 | 1630 | 1425 |

### `remake/js/craft/retry-assist-level.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7598 | `retry-assist-level` | 3 | 0 | 1630 | — |

### `remake/js/craft/rig-performance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7599 | `rig-performance` | 3 | 0 | 1630 | — |

### `remake/js/craft/rig-record.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7600 | `rig-record` | 3 | 0 | 1630 | — |

### `remake/js/craft/score.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7601 | `score` | 3 | 0 | 1630 | — |

### `remake/js/craft/served-eval.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7602 | `served-eval` | 3 | 1 | 1631 | 1426 |

### `remake/js/craft/session.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7603 | `session` | 3 | 0 | 1631 | — |

### `remake/js/craft/steam-forecast.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7604 | `steam-forecast` | 3 | 0 | 1631 | — |

### `remake/js/craft/steam-mind.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7605 | `steam-mind` | 3 | 0 | 1631 | — |

### `remake/js/craft/steam-time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7606 | `steam-time` | 3 | 0 | 1631 | — |

### `remake/js/craft/steam.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7607 | `steam` | 5 | 1 | 1632 | 1427 |

### `remake/js/craft/steps.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7608 | `steps` | 3 | 2 | 1634 | 1428、1429 |

### `remake/js/craft/temperature-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7609 | `temperature-model` | 3 | 2 | 1636 | 1430、1431 |

### `remake/js/craft/thermal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7610 | `thermal` | 3 | 0 | 1636 | — |

### `remake/js/craft/thermometer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7611 | `thermometer` | 3 | 0 | 1636 | — |

### `remake/js/craft/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7612 | `timer` | 3 | 1 | 1637 | 1432 |

### `remake/js/craft/tournament-format.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7613 | `tournament-format` | 3 | 0 | 1637 | — |

### `remake/js/craft/tournament-graphics.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7614 | `tournament-graphics` | 3 | 0 | 1637 | — |

### `remake/js/craft/tournament-result-reason.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7615 | `tournament-result-reason` | 3 | 3 | 1640 | 1433、1434、1435 |

### `remake/js/craft/tournament-show-dev.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7616 | `tournament-show-dev` | 3 | 0 | 1640 | — |

### `remake/js/craft/tournament-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7617 | `tournament-show` | 3 | 0 | 1640 | — |

### `remake/js/craft/tournament-story-data.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7618 | `tournament-story-data` | 3 | 0 | 1640 | — |

### `remake/js/craft/water-pour-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7619 | `water-pour-view` | 3 | 0 | 1640 | — |

### `remake/js/craft/water-pour.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7620 | `water-pour` | 3 | 0 | 1640 | — |

### `remake/js/craft/water-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7621 | `water-view` | 3 | 2 | 1642 | 1436、1437 |

### `remake/js/craft/weight.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7622 | `weight` | 3 | 0 | 1642 | — |

### `remake/js/craft/winner-roulette.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7623 | `winner-roulette` | 3 | 0 | 1642 | — |

### `remake/js/craft/worker-scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7624 | `worker-scenes` | 3 | 1 | 1643 | 1438 |

### `remake/js/craft/worker.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7625 | `worker` | 3 | 0 | 1643 | — |

### `remake/js/desert-ride-page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7626 | `desert-ride-page` | 3 | 0 | 1643 | — |

### `remake/js/flavor-quiz/cards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7627 | `cards` | 3 | 0 | 1643 | — |

### `remake/js/flavor-quiz/flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7628 | `flavors` | 3 | 0 | 1643 | — |

### `remake/js/flavor-quiz/page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7629 | `page` | 3 | 0 | 1643 | — |

### `remake/js/flavor-quiz/quiz.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7630 | `quiz` | 3 | 0 | 1643 | — |

### `remake/js/ichidai-classic.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7631 | `ichidai-classic` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/affinity-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7632 | `affinity-notice` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/award-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7633 | `award-tutorial` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/back-alley.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7634 | `back-alley` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/cover.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7635 | `cover` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/craft.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7636 | `craft` | 5 | 0 | 1643 | — |

### `remake/js/looks/vertical/craft/art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7637 | `art` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/craft/care-swap.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7638 | `care-swap` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/craft/care.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7639 | `care` | 3 | 0 | 1643 | — |

### `remake/js/looks/vertical/craft/coal-plan.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7640 | `coal-plan` | 5 | 1 | 1644 | 1630 |

### `remake/js/looks/vertical/craft/dodge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7641 | `dodge` | 5 | 0 | 1644 | — |

### `remake/js/looks/vertical/craft/draw-wants.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7642 | `draw-wants` | 3 | 0 | 1644 | — |

### `remake/js/looks/vertical/craft/equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7643 | `equipment` | 3 | 4 | 1648 | 1631、1632、1633、1634 |

### `remake/js/looks/vertical/craft/heat-effects.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7644 | `heat-effects` | 5 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/heat.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7645 | `heat` | 5 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/holes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7646 | `holes` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/mix.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7647 | `mix` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/pack.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7648 | `pack` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/pull.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7649 | `pull` | 5 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/rank-badge.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7650 | `rank-badge` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/rank-motion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7651 | `rank-motion` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/serve-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7652 | `serve-flavors` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/serve-gear.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7653 | `serve-gear` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/serve.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7654 | `serve` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/thermo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7655 | `thermo` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/timer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7656 | `timer` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7657 | `tutorial` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/craft/water.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7658 | `water` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/duel-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7659 | `duel-card` | 3 | 0 | 1648 | — |

### `remake/js/looks/vertical/floor-scene.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7660 | `floor-scene` | 5 | 5 | 1653 | 1635、1636、1637、1638、1639 |

### `remake/js/looks/vertical/frame.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7661 | `frame` | 3 | 1 | 1654 | 1640 |

### `remake/js/looks/vertical/home.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7662 | `home` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7663 | `hud` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/intro-quote.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7664 | `intro-quote` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/keepsakes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7665 | `keepsakes` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7666 | `lime` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/live-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7667 | `live-stage` | 3 | 0 | 1654 | — |

### `remake/js/looks/vertical/loadout.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7668 | `loadout` | 3 | 1 | 1655 | 1641 |

### `remake/js/looks/vertical/map-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7669 | `map-save` | 3 | 0 | 1655 | — |

### `remake/js/looks/vertical/map-tutorial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7670 | `map-tutorial` | 3 | 1 | 1656 | 1642 |

### `remake/js/looks/vertical/map.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7671 | `map` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7672 | `menu` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/my-shisha.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7673 | `my-shisha` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/notebook-motion.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7674 | `notebook-motion` | 5 | 0 | 1656 | — |

### `remake/js/looks/vertical/reward-notice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7675 | `reward-notice` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/sheet-mirror.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7676 | `sheet-mirror` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/sheet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7677 | `sheet` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/shisha-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7678 | `shisha-card` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/shisha-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7679 | `shisha-photo` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/talk.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7680 | `talk` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7681 | `title` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/tool-colors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7682 | `tool-colors` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/tool-series.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7683 | `tool-series` | 3 | 0 | 1656 | — |

### `remake/js/looks/vertical/tournament-result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7684 | `tournament-result` | 3 | 0 | 1656 | — |

### `remake/js/main.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7685 | `main` | 3 | 0 | 1656 | — |

### `remake/js/minigames/axe-challenges.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7686 | `axe-challenges` | 3 | 2 | 1658 | 1643、1644 |

### `remake/js/minigames/axe-coach.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7687 | `axe-coach` | 3 | 1 | 1659 | 1645 |

### `remake/js/minigames/axe-companions.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7688 | `axe-companions` | 3 | 2 | 1661 | 1646、1647 |

### `remake/js/minigames/axe-equipment.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7689 | `axe-equipment` | 3 | 0 | 1661 | — |

### `remake/js/minigames/axe-match.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7690 | `axe-match` | 3 | 0 | 1661 | — |

### `remake/js/minigames/axe-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7691 | `axe-model` | 3 | 2 | 1663 | 1648、1649 |

### `remake/js/minigames/axe-presentation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7692 | `axe-presentation` | 3 | 2 | 1665 | 1650、1651 |

### `remake/js/minigames/axe-rules.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7693 | `axe-rules` | 3 | 4 | 1669 | 1652、1653、1654、1655 |

### `remake/js/minigames/axe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7694 | `axe` | 3 | 1 | 1670 | 1656 |

### `remake/js/minigames/camel-chase.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7695 | `camel-chase` | 3 | 0 | 1670 | — |

### `remake/js/minigames/camel-race-feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7696 | `camel-race-feedback` | 3 | 0 | 1670 | — |

### `remake/js/minigames/camel-race-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7697 | `camel-race-model` | 3 | 0 | 1670 | — |

### `remake/js/minigames/camel-race.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7698 | `camel-race` | 5 | 0 | 1670 | — |

### `remake/js/minigames/desert-ride-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7699 | `desert-ride-model` | 3 | 0 | 1670 | — |

### `remake/js/minigames/desert-ride.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7700 | `desert-ride` | 3 | 4 | 1674 | 1657、1658、1659、1660 |

### `remake/js/minigames/dj.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7701 | `dj` | 3 | 0 | 1674 | — |

### `remake/js/minigames/frame-entry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7702 | `frame-entry` | 3 | 0 | 1674 | — |

### `remake/js/minigames/ichidai-arena.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7703 | `ichidai-arena` | 5 | 0 | 1674 | — |

### `remake/js/minigames/ichidai-artwork.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7704 | `ichidai-artwork` | 5 | 1 | 1675 | 1661 |

### `remake/js/minigames/ichidai-cards.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7705 | `ichidai-cards` | 5 | 2 | 1677 | 1662、1663 |

### `remake/js/minigames/ichidai-counter.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7706 | `ichidai-counter` | 5 | 0 | 1677 | — |

### `remake/js/minigames/ichidai-duel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7707 | `ichidai-duel` | 3 | 0 | 1677 | — |

### `remake/js/minigames/ichidai-field.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7708 | `ichidai-field` | 5 | 3 | 1680 | 1664、1665、1666 |

### `remake/js/minigames/ichidai-guidebook.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7709 | `ichidai-guidebook` | 5 | 2 | 1682 | 1667、1668 |

### `remake/js/minigames/ichidai-hand.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7710 | `ichidai-hand` | 3 | 0 | 1682 | — |

### `remake/js/minigames/ichidai-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7711 | `ichidai-help` | 3 | 0 | 1682 | — |

### `remake/js/minigames/ichidai-panel.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7712 | `ichidai-panel` | 5 | 4 | 1686 | 1669、1670、1671、1672 |

### `remake/js/minigames/ichidai-review.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7713 | `ichidai-review` | 3 | 0 | 1686 | — |

### `remake/js/minigames/ichidai-tabletop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7714 | `ichidai-tabletop` | 5 | 2 | 1688 | 1673、1674 |

### `remake/js/minigames/ichidai-versus.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7715 | `ichidai-versus` | 3 | 0 | 1688 | — |

### `remake/js/minigames/ichidai.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7716 | `ichidai` | 3 | 2 | 1690 | 1675、1676 |

### `remake/js/minigames/minigame-pause.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7717 | `minigame-pause` | 3 | 0 | 1690 | — |

### `remake/js/minigames/rokuro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7718 | `rokuro` | 3 | 0 | 1690 | — |

### `remake/js/minigames/sandboard.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7719 | `sandboard` | 3 | 0 | 1690 | — |

### `remake/js/minigames/tetsuko-camera.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7720 | `tetsuko-camera` | 3 | 0 | 1690 | — |

### `remake/js/minigames/tetsuko-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7721 | `tetsuko-help` | 3 | 3 | 1693 | 1677、1678、1679 |

### `remake/js/minigames/tetsuko-high-five.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7722 | `tetsuko-high-five` | 3 | 0 | 1693 | — |

### `remake/js/minigames/tetsuko-model.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7723 | `tetsuko-model` | 3 | 0 | 1693 | — |

### `remake/js/minigames/tetsuko-pantry.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7724 | `tetsuko-pantry` | 3 | 2 | 1695 | 1680、1681 |

### `remake/js/minigames/tetsuko-play-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7725 | `tetsuko-play-card` | 3 | 0 | 1695 | — |

### `remake/js/minigames/tetsuko-shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7726 | `tetsuko-shop` | 3 | 0 | 1695 | — |

### `remake/js/minigames/tetsuko-theme.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7727 | `tetsuko-theme` | 3 | 0 | 1695 | — |

### `remake/js/minigames/tetsuko-time.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7728 | `tetsuko-time` | 3 | 3 | 1698 | 1682、1683、1684 |

### `remake/js/minigames/tetsuko-touch.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7729 | `tetsuko-touch` | 3 | 0 | 1698 | — |

### `remake/js/minigames/tetsuko-visitor-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7730 | `tetsuko-visitor-book` | 3 | 0 | 1698 | — |

### `remake/js/minigames/tetsuko-visitors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7731 | `tetsuko-visitors` | 3 | 2 | 1700 | 1685、1686 |

### `remake/js/minigames/tetsuko-voice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7732 | `tetsuko-voice` | 3 | 5 | 1705 | 1687、1688、1689、1690、1691 |

### `remake/js/mix-quiz/page.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7733 | `page` | 3 | 0 | 1705 | — |

### `remake/js/mix-quiz/quiz.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7734 | `quiz` | 3 | 0 | 1705 | — |

### `remake/js/mix-quiz/scenes.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7735 | `scenes` | 3 | 2 | 1707 | 1692、1693 |

### `remake/js/motions/dawn-weather.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7736 | `dawn-weather` | 2 | 0 | 1707 | — |

### `remake/js/motions/garagara-stage.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7737 | `garagara-stage` | 3 | 0 | 1707 | — |

### `remake/js/motions/garagara.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7738 | `garagara` | 3 | 0 | 1707 | — |

### `remake/js/motions/gift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7739 | `gift` | 3 | 0 | 1707 | — |

### `remake/js/motions/kuji-draw.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7740 | `kuji-draw` | 3 | 0 | 1707 | — |

### `remake/js/motions/kuji-opening.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7741 | `kuji-opening` | 3 | 0 | 1707 | — |

### `remake/js/motions/lime.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7742 | `lime` | 3 | 0 | 1707 | — |

### `remake/js/motions/plane.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7743 | `plane` | 3 | 0 | 1707 | — |

### `remake/js/motions/purikura.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7744 | `purikura` | 3 | 0 | 1707 | — |

### `remake/js/motions/shark.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7745 | `shark` | 3 | 0 | 1707 | — |

### `remake/js/motions/shift.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7746 | `shift` | 3 | 0 | 1707 | — |

### `remake/js/motions/shinkansen.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7747 | `shinkansen` | 3 | 0 | 1707 | — |

### `remake/js/motions/sketch.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7748 | `sketch` | 3 | 0 | 1707 | — |

### `remake/js/page-boot.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7749 | `page-boot` | 3 | 0 | 1707 | — |

### `remake/js/scenes/cat-visitor-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7750 | `openCatVisitorBook` | 3 | 0 | 1707 | — |

### `remake/js/scenes/chapter-poem.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7751 | `waitPoemPanel` | 3 | 0 | 1707 | — |

### `remake/js/scenes/cloud-save.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7752 | `close` | 3 | 0 | 1707 | — |
| 7753 | `failureLabel` | 3 | 0 | 1707 | — |
| 7754 | `uploadNow` | 3 | 0 | 1707 | — |
| 7755 | `errorMessage` | 3 | 1 | 1708 | 1694 |
| 7756 | `summary` | 3 | 1 | 1709 | 1695 |
| 7757 | `showCloudSave` | 3 | 2 | 1711 | 1696、1697 |
| 7758 | `offerInAppBackup` | 3 | 0 | 1711 | — |

### `remake/js/scenes/coldopen.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7759 | `mountColdOpen` | 3 | 0 | 1711 | — |

### `remake/js/scenes/day2-guide.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7760 | `openDay2Guide` | 3 | 1 | 1712 | 1698 |

### `remake/js/scenes/extra.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7761 | `INFO` | 3 | 0 | 1712 | — |
| 7762 | `chipsFor` | 3 | 0 | 1712 | — |
| 7763 | `START` | 3 | 0 | 1712 | — |
| 7764 | `play` | 3 | 0 | 1712 | — |
| 7765 | `extraScreen` | 3 | 0 | 1712 | — |

### `remake/js/scenes/floor-guest-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7766 | `VENUE_NAMES` | 3 | 0 | 1712 | — |
| 7767 | `openFloorGuestBook` | 3 | 1 | 1713 | 1699 |

### `remake/js/scenes/gallery.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7768 | `photoName` | 3 | 0 | 1713 | — |
| 7769 | `awardRewardLine` | 3 | 0 | 1713 | — |
| 7770 | `galleryAwardsPanel` | 3 | 0 | 1713 | — |
| 7771 | `openAwards` | 3 | 0 | 1713 | — |
| 7772 | `lockedGalleryGroups` | 3 | 0 | 1713 | — |
| 7773 | `openGallery` | 3 | 0 | 1713 | — |

### `remake/js/scenes/recovery-card.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7774 | `promptCard` | 3 | 0 | 1713 | — |
| 7775 | `offerRecoveryCard` | 3 | 1 | 1714 | 1700 |
| 7776 | `drawCode` | 3 | 0 | 1714 | — |
| 7777 | `showRecoveryCard` | 3 | 0 | 1714 | — |
| 7778 | `pickRecoveryCard` | 3 | 0 | 1714 | — |

### `remake/js/scenes/recovery-flow.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7779 | `cancel` | 3 | 0 | 1714 | — |
| 7780 | `chooseVersion` | 3 | 0 | 1714 | — |
| 7781 | `runRecovery` | 3 | 2 | 1716 | 1701、1702 |

### `remake/js/scenes/relationship-digests.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7782 | `DIGEST_PARTS` | 3 | 0 | 1716 | — |
| 7783 | `whenLabel` | 3 | 0 | 1716 | — |
| 7784 | `openRelationshipDigests` | 3 | 0 | 1716 | — |

### `remake/js/scenes/result.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7785 | `formatPlayTime` | 3 | 0 | 1716 | — |
| 7786 | `loverText` | 3 | 0 | 1716 | — |
| 7787 | `playResult` | 3 | 0 | 1716 | — |

### `remake/js/scenes/rule-sheet.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7788 | `ruleSheetTree` | 3 | 0 | 1716 | — |
| 7789 | `pacing` | 3 | 0 | 1716 | — |
| 7790 | `formNote` | 3 | 0 | 1716 | — |
| 7791 | `allocationRule` | 3 | 0 | 1716 | — |
| 7792 | `ch1JudgingSummary` | 3 | 0 | 1716 | — |
| 7793 | `ch1Judging` | 3 | 0 | 1716 | — |
| 7794 | `lastAdjustment` | 3 | 0 | 1716 | — |
| 7795 | `finalOnlySummary` | 3 | 0 | 1716 | — |
| 7796 | `finalOnlyAllocation` | 3 | 1 | 1717 | 1703 |
| 7797 | `finalOnlyStandings` | 3 | 0 | 1717 | — |
| 7798 | `allocation` | 3 | 0 | 1717 | — |
| 7799 | `standings` | 3 | 0 | 1717 | — |
| 7800 | `laterJudging` | 3 | 2 | 1719 | 1704、1705 |
| 7801 | `openRuleSheet` | 3 | 0 | 1719 | — |

### `remake/js/scenes/save-transfer.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7802 | `exportSnapshot` | 3 | 0 | 1719 | — |
| 7803 | `HOME_HELP` | 3 | 1 | 1720 | 1706 |
| 7804 | `syncFullscreenButton` | 3 | 0 | 1720 | — |
| 7805 | `fullscreenAction` | 3 | 0 | 1720 | — |
| 7806 | `progressLabel` | 3 | 0 | 1720 | — |
| 7807 | `openExport` | 3 | 0 | 1720 | — |
| 7808 | `openExportDialog` | 3 | 0 | 1720 | — |
| 7809 | `openImport` | 3 | 0 | 1720 | — |
| 7810 | `openImportWith` | 3 | 1 | 1721 | 1707 |
| 7811 | `SAVE_HELP` | 3 | 2 | 1723 | 1708、1709 |
| 7812 | `openSaveTransfer` | 3 | 0 | 1723 | — |

### `remake/js/scenes/saves.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7813 | `saveHeadline` | 3 | 0 | 1723 | — |
| 7814 | `returnToTitle` | 3 | 0 | 1723 | — |
| 7815 | `loadWithRecovery` | 3 | 0 | 1723 | — |

### `remake/js/scenes/staff-roll-memories.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7816 | `printMemory` | 3 | 0 | 1723 | — |
| 7817 | `winningMemory` | 3 | 0 | 1723 | — |

### `remake/js/scenes/staff-roll-photo.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7818 | `staffRollPhoto` | 3 | 0 | 1723 | — |

### `remake/js/scenes/staff-roll-winner.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7819 | `staffRollWinner` | 3 | 0 | 1723 | — |

### `remake/js/scenes/staff-roll.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7820 | `STAFF_ROLL_TITLE` | 3 | 0 | 1723 | — |
| 7821 | `STAFF_CREDITS` | 3 | 0 | 1723 | — |
| 7822 | `STAFF_MUSIC` | 3 | 0 | 1723 | — |
| 7823 | `STAFF_SOUND_TRPG` | 3 | 0 | 1723 | — |
| 7824 | `STAFF_SOUND_CREDIT` | 3 | 0 | 1723 | — |
| 7825 | `STAFF_SOUND_MAIN` | 3 | 0 | 1723 | — |
| 7826 | `STAFF_ROLL_CLOSING` | 3 | 0 | 1723 | — |
| 7827 | `STAFF_SOUND_AXE` | 3 | 0 | 1723 | — |
| 7828 | `STAFF_SOUND_CAMEL` | 3 | 0 | 1723 | — |
| 7829 | `STAFF_SOUND_DESERT` | 3 | 0 | 1723 | — |
| 7830 | `DJ_CREDITS` | 3 | 0 | 1723 | — |
| 7831 | `CRAFT_SOUNDS` | 3 | 0 | 1723 | — |
| 7832 | `VS_SAMPLES` | 3 | 0 | 1723 | — |
| 7833 | `RANK_VOICE` | 3 | 0 | 1723 | — |
| 7834 | `RANK_PRESETS` | 3 | 0 | 1723 | — |
| 7835 | `STAFF_LICENSES` | 3 | 0 | 1723 | — |
| 7836 | `songCredits` | 3 | 0 | 1723 | — |
| 7837 | `extraCredits` | 3 | 0 | 1723 | — |
| 7838 | `sections` | 3 | 0 | 1723 | — |
| 7839 | `playStaffRoll` | 3 | 0 | 1723 | — |

### `remake/js/scenes/ten-years.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7840 | `playTenYears` | 3 | 0 | 1723 | — |

### `remake/js/scenes/title-bonds.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7841 | `titleBondsNote` | 3 | 0 | 1723 | — |
| 7842 | `whenLabel` | 3 | 0 | 1723 | — |
| 7843 | `hearts` | 3 | 0 | 1723 | — |
| 7844 | `lastCard` | 3 | 0 | 1723 | — |
| 7845 | `heartList` | 3 | 0 | 1723 | — |
| 7846 | `showBonds` | 3 | 0 | 1723 | — |

### `remake/js/scenes/title.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7847 | `loadFirstChapter` | 3 | 0 | 1723 | — |
| 7848 | `CYCLE_GROUPS` | 3 | 0 | 1723 | — |
| 7849 | `openNextCycleOptions` | 3 | 1 | 1724 | 1710 |
| 7850 | `galleryLabel` | 3 | 0 | 1724 | — |
| 7851 | `overwriteProgressText` | 3 | 0 | 1724 | — |
| 7852 | `showTitle` | 3 | 1 | 1725 | 1711 |
| 7853 | `openConfig` | 3 | 0 | 1725 | — |

### `remake/js/trpg/afterword.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7854 | `AFTERWORDS.regular-harbor.rain` | 4 | 0 | 1725 | — |
| 7855 | `AFTERWORDS.regular-harbor.home` | 4 | 0 | 1725 | — |
| 7856 | `AFTERWORDS.regular-harbor.company` | 4 | 0 | 1725 | — |
| 7857 | `AFTERWORDS.regular-harbor.discovery` | 4 | 0 | 1725 | — |
| 7858 | `AFTERWORDS.ordinary-cup.rain` | 4 | 0 | 1725 | — |
| 7859 | `AFTERWORDS.ordinary-cup.home` | 4 | 0 | 1725 | — |
| 7860 | `AFTERWORDS.ordinary-cup.company` | 4 | 0 | 1725 | — |
| 7861 | `AFTERWORDS.ordinary-cup.discovery` | 4 | 0 | 1725 | — |
| 7862 | `AFTERWORDS.regular-mail.morning` | 4 | 0 | 1725 | — |
| 7863 | `AFTERWORDS.regular-mail.garden` | 4 | 0 | 1725 | — |
| 7864 | `AFTERWORDS.regular-mail.name` | 4 | 0 | 1725 | — |
| 7865 | `AFTERWORDS.regular-mail.together` | 4 | 0 | 1725 | — |
| 7866 | `AFTERWORDS.thorn-princess.morning` | 4 | 0 | 1725 | — |
| 7867 | `AFTERWORDS.thorn-princess.garden` | 4 | 0 | 1725 | — |
| 7868 | `AFTERWORDS.thorn-princess.name` | 4 | 0 | 1725 | — |
| 7869 | `AFTERWORDS.thorn-princess.together` | 4 | 0 | 1725 | — |
| 7870 | `AFTERWORDS.shark-last-order.last-order` | 4 | 0 | 1725 | — |
| 7871 | `AFTERWORDS.shark-last-order.quiet-escape` | 4 | 1 | 1726 | 1712 |
| 7872 | `AFTERWORDS.shark-last-order.premiere` | 4 | 0 | 1726 | — |
| 7873 | `AFTERWORDS.shark-last-order.sequel` | 4 | 0 | 1726 | — |
| 7874 | `AFTERWORDS.apple-thief.notebook-home` | 4 | 0 | 1726 | — |
| 7875 | `AFTERWORDS.apple-thief.one-more` | 4 | 0 | 1726 | — |
| 7876 | `AFTERWORDS.apple-thief.apple-letter` | 4 | 0 | 1726 | — |
| 7877 | `AFTERWORDS.apple-thief.encore` | 4 | 0 | 1726 | — |
| 7878 | `AFTERWORDS.moonflower-encore.promise-song` | 4 | 1 | 1727 | 1713 |
| 7879 | `AFTERWORDS.moonflower-encore.name-encore` | 4 | 0 | 1727 | — |
| 7880 | `AFTERWORDS.moonflower-encore.moonflower-garden` | 4 | 0 | 1727 | — |
| 7881 | `AFTERWORDS.moonflower-encore.together` | 4 | 0 | 1727 | — |
| 7882 | `AFTERWORDS.purikura-hero.one-shot` | 4 | 0 | 1727 | — |
| 7883 | `AFTERWORDS.purikura-hero.own-sparkle` | 4 | 0 | 1727 | — |
| 7884 | `AFTERWORDS.purikura-hero.album-home` | 4 | 0 | 1727 | — |
| 7885 | `AFTERWORDS.purikura-hero.party` | 4 | 0 | 1727 | — |
| 7886 | `AFTERWORDS.mist-kingdom.garden-scent` | 4 | 0 | 1727 | — |
| 7887 | `AFTERWORDS.mist-kingdom.until-dawn` | 4 | 0 | 1727 | — |
| 7888 | `AFTERWORDS.mist-kingdom.named-blend` | 4 | 0 | 1727 | — |
| 7889 | `AFTERWORDS.mist-kingdom.together` | 4 | 0 | 1727 | — |
| 7890 | `afterwordCard` | 4 | 0 | 1727 | — |

### `remake/js/trpg/campaign-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7891 | `campaign-view` | 4 | 3 | 1730 | 1714、1715、1716 |

### `remake/js/trpg/campaign.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7892 | `campaign` | 4 | 0 | 1730 | — |

### `remake/js/trpg/club-event.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7893 | `club-event` | 4 | 0 | 1730 | — |

### `remake/js/trpg/club-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7894 | `club-view` | 4 | 0 | 1730 | — |

### `remake/js/trpg/collection.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7895 | `collection` | 4 | 1 | 1731 | 1717 |

### `remake/js/trpg/dice-shop.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7896 | `dice-shop` | 4 | 0 | 1731 | — |

### `remake/js/trpg/entrance.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7897 | `entrance` | 4 | 0 | 1731 | — |

### `remake/js/trpg/feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7898 | `feedback` | 4 | 0 | 1731 | — |

### `remake/js/trpg/library.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7899 | `library` | 4 | 0 | 1731 | — |

### `remake/js/trpg/picture-book.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7900 | `picture-book` | 4 | 0 | 1731 | — |

### `remake/js/trpg/play-record-view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7901 | `play-record-view` | 4 | 0 | 1731 | — |

### `remake/js/trpg/play-record.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7902 | `play-record` | 4 | 0 | 1731 | — |

### `remake/js/trpg/portrait-layout.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7903 | `portrait-layout` | 4 | 1 | 1732 | 1718 |

### `remake/js/trpg/practice.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7904 | `practice` | 4 | 0 | 1732 | — |

### `remake/js/trpg/presentation.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7905 | `presentation` | 4 | 0 | 1732 | — |

### `remake/js/trpg/roll-show.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7906 | `roll-show` | 4 | 0 | 1732 | — |

### `remake/js/trpg/session.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7907 | `session` | 4 | 0 | 1732 | — |

### `remake/js/trpg/shelf-help.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7908 | `shelf-help` | 4 | 0 | 1732 | — |

### `remake/js/trpg/stage-fx.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7909 | `stage-fx` | 4 | 0 | 1732 | — |

### `remake/js/trpg/trial-feedback.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7910 | `trial-feedback` | 4 | 0 | 1732 | — |

### `remake/js/trpg/trial-state.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7911 | `trial-state` | 4 | 0 | 1732 | — |

### `remake/js/trpg/trial.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7912 | `trial` | 4 | 0 | 1732 | — |

### `remake/js/trpg/view.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7913 | `view` | 4 | 5 | 1737 | 1719、1720、1721、1722、1723 |

### `remake/js/vn/engine.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7914 | `engine` | 3 | 0 | 1737 | — |

### `remake/js/vn/intro-art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7915 | `intro-art` | 3 | 0 | 1737 | — |

### `remake/js/vn/intro-flavors.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7916 | `intro-flavors` | 3 | 0 | 1737 | — |

### `remake/js/vn/intro.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7917 | `intro` | 3 | 0 | 1737 | — |

### `remake/js/vn/poster-swipe.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7918 | `poster-swipe` | 3 | 0 | 1737 | — |

### `remake/js/vn/shisha-diagram.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7919 | `shisha-diagram` | 3 | 1 | 1738 | 1724 |

### `remake/mix-quiz.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7920 | `mix-quiz` | 3 | 0 | 1738 | — |

### `remake/previews/dj/app.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7921 | `app` | 3 | 1 | 1739 | 1725 |

### `remake/previews/dj/audio.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7922 | `audio` | 3 | 0 | 1739 | — |

### `remake/previews/dj/flyers.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7923 | `flyers` | 3 | 0 | 1739 | — |

### `remake/previews/dj/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7924 | `index` | 3 | 3 | 1742 | 1734、1735、1736 |

### `remake/previews/dj/library.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7925 | `library` | 3 | 0 | 1742 | — |

### `remake/previews/dj/model.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7926 | `model` | 3 | 0 | 1742 | — |

### `remake/previews/dj/pitch.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7927 | `pitch` | 3 | 0 | 1742 | — |

### `remake/previews/dj/records.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7928 | `records` | 3 | 0 | 1742 | — |

### `remake/previews/dj/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7929 | `style` | 3 | 0 | 1742 | — |

### `remake/previews/dj/title-music.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7930 | `title-music` | 3 | 0 | 1742 | — |

### `remake/previews/dj/tracks.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7931 | `tracks` | 3 | 0 | 1742 | — |

### `remake/previews/dj/tutorial.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7932 | `tutorial` | 3 | 1 | 1743 | 1726 |

### `remake/previews/portrait-stage/floor.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7933 | `floor` | 2 | 0 | 1743 | — |

### `remake/previews/portrait-stage/mob-art.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7934 | `mob-art` | 3 | 1 | 1744 | 1727 |

### `remake/previews/rokuro/app.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7935 | `app` | 3 | 3 | 1747 | 1728、1729、1730 |

### `remake/previews/rokuro/finish-drawing.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7936 | `finish-drawing` | 3 | 0 | 1747 | — |

### `remake/previews/rokuro/fired-view.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7937 | `fired-view` | 3 | 0 | 1747 | — |

### `remake/previews/rokuro/guide-diagram.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7938 | `guide-diagram` | 3 | 0 | 1747 | — |

### `remake/previews/rokuro/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7939 | `index` | 3 | 1 | 1748 | 1737 |

### `remake/previews/rokuro/model.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7940 | `model` | 3 | 0 | 1748 | — |

### `remake/previews/rokuro/style.css`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7941 | `style` | 3 | 0 | 1748 | — |

### `remake/previews/rokuro/tutorial.mjs`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7942 | `tutorial` | 3 | 0 | 1748 | — |

### `remake/previews/sandboard-astra/app.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7943 | `app` | 3 | 0 | 1748 | — |

### `remake/previews/sandboard-astra/art.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7944 | `art` | 3 | 0 | 1748 | — |

### `remake/previews/sandboard-astra/chatter.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7945 | `chatter` | 3 | 1 | 1749 | 1731 |

### `remake/previews/sandboard-astra/finish-hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7946 | `finish-hud` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/hud.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7947 | `hud` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/index.html`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7948 | `index` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/menu.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7949 | `menu` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/photo-finish.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7950 | `photo-finish` | 5 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/splits.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7951 | `splits` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/start-signal.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7952 | `start-signal` | 3 | 0 | 1749 | — |

### `remake/previews/sandboard-astra/world.js`

| 既読累計 | 場面ID | 通読 | 案の件数 | 累計案数 | 案番号 |
| --- | --- | --- | --- | --- | --- |
| 7953 | `world` | 3 | 0 | 1749 | — |
