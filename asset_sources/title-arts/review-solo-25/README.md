# 水煙前線　個人タイトル画の選定

**今回の28人で絵の選定が残るのは [サメちゃん](png/samechan.png) のみ。** [てつこ](png/tetsuko.png) は小さな箱の絵を採用。[前回](https://github.com/haseatsu114514-dot/shisha-game/tree/445393b76588a316ee0defcd4bd197acfcc893da/asset_sources/title-arts/review-solo-25)からサメちゃん以外の27人の原画は維持した。本編の抽選と配信画像は未変更。

[スイカの場面の比較](changes.png)　／　[サメちゃん・てつこ・マキ](illustrations.png)　／　[390×844](titles.png)　／　[320×568](small.png)　／　[採用済み9枚](approved.png)　／　[全28人](all.png)　／　[比較ページのZIP](compare.zip)

![スイカの場面の比較](changes.png)

## 選定中のサメちゃん

柚ヶ谷の水族館でサメの水槽を眺めていた[本編のエピソード](../../../data/dialogue/samechan.json#L1192-L1207)と、漫画[「スイカの一口」](../../../remake/img/loading/samechan-watermelon-bite-2.webp)を組み合わせた。大水槽の前にテーブルを置いたのはタイトル画向けの演出。笑ったときの目と口の形は[雨上がりのタイトル画](../../../remake/img/ui/title_arts/title_art_samechan_05_rainy_splash.webp)、王冠のついたコロちゃんは[過去の候補](https://github.com/haseatsu114514-dot/shisha-game/blob/0b1a31418677eecf7486e43d815635a922970ddf/asset_sources/title-arts/issue1243-candidates-20261028/candidates/samechan/title_art_samechan_new03_shy_peek.png)を参照した。コロちゃんを右手にはめ、左手をスイカに添えている。以前の[海辺](variants/samechan-melon.png)・[ノート](variants/samechan-note.png)・[映画館](variants/samechan-cinema.png)は比較用。

## 28人とは別に残る判断

[390×844で比較](pending.png)　／　[320×568で比較](pending-small.png)

| 人物 | 判断すること | 絵 |
| --- | --- | --- |
| ましろ | 夕暮れの屋上で袖であくびを隠す絵をどちらにするか | [本編の現行版](../../../remake/img/ui/title_arts/title_art_mashiro_05_rooftop_dusk_yawn.webp) ／ [第4稿](../review-r4/png/mashiro05.png) |
| はじめ | 主人公を抽選に加えるか。加える場合は帽子と首元を現行立ち絵と照合する | [初出勤](../../epilogue-cgs-20261111/title_art_hajime_01_first_shift.png) |
| ヌール | 出会った後の抽選に加えるか | [夕方の砂丘](../../epilogue-cgs-20261111/title_art_noor_01_dune_sunset.png) |

[本編の表示対象](https://github.com/haseatsu114514-dot/shisha-game/blob/fa441d6b5311bb01d6ac380bda0b1950b965f1ee/remake/js/core/title-art-unlock.js)は現在10人。今回の28人、上記の3人、継続使用のつむぎ・みんと・りお・アダムを合わせ、TRPG常連A・Bを除いた35枠に原画または候補がある。追加する範囲と順番は未決定。

ZIPを展開して compare.html を開くと、上のボタンでサメちゃんと別枠の3人を呼び出せる。人物一覧や左右キーで切り替え、画像を押すと拡大できる。比較用に軽量化している。

## 今回の28人

| 原画 | 場面 | 通常立ち絵 | 背景・参照先 |
| --- | --- | --- | --- |
| [B4 サメちゃん](png/samechan.png) | 水族館でスイカをひと口。サメの歯形を残してコロちゃんと笑う | [samechan](../../../remake/img/sprites/character_variants/new/handdrawn/samechan/chr_samechan_normal.webp) | [柚ヶ谷水族館](../../../assets/backgrounds/bg_yuzugaya_aquarium.webp) |

## 採用済み9枚

| 原画 | 場面 | 通常立ち絵 | 背景・参照先 |
| --- | --- | --- | --- |
| [23 てつこ](png/tetsuko.png) | mukaiの裏口で小さな箱に収まりきらず、あごと前足を縁にのせて横目を送る | [tetsuko](../../../remake/img/sprites/character_variants/new/handdrawn/tetsuko/chr_tetsuko_normal.webp) | [bg_mukai_backdoor_day](../../../remake/img/backgrounds/bg_mukai_backdoor_day.webp) |
| [03 斧崎マキ](png/maki.png) | 大きな的の前で、中心に刺さった斧を背に親指を立てる | [maki](../../../remake/img/sprites/character_variants/new/handdrawn/maki/chr_maki_normal.webp) | [axe-rush/aim.webp](../../../remake/axe-rush/aim.webp) |
| [01 鉄仮面さん](png/salaryman.png) | 大須観音の軒下で雨脚を確かめる | [salaryman](../../../remake/img/sprites/character_variants/new/handdrawn/salaryman/chr_salaryman_normal.webp) | [bg_kannon_rain_night](../../../remake/img/backgrounds/bg_kannon_rain_night.webp) |
| [B5 あげは](png/ageha.png) | ウインクとギャルピを残して、頬を丸く、顎を短く調整 | [ageha](../../../remake/img/sprites/character_variants/new/handdrawn/ageha/chr_ageha_normal.webp) | [プリクラ（第4稿）](../review-r4/png/ageha01.png) |
| [B2 ひより](png/hiyori.png) | 雨上がりに傘を閉じて歩く第4稿。上中央を基準に390幅で110%、320幅で125%に拡大 | [hiyori](../../../remake/img/sprites/character_variants/new/handdrawn/hiyori/chr_hiyori_normal.webp) | [第4稿 03](../review-r4/png/hiyori03.png) |
| [21 ファーリス](png/faris.png) | 夜のドバイの水辺で、星を指してこちらを振り返る | [faris](../../../remake/img/sprites/character_variants/new/handdrawn/faris/chr_faris_normal.webp) | [bg_dubai_street_night](../../../remake/img/backgrounds/bg_dubai_street_night.webp) |
| [22 ハリール](png/khalil.png) | 車を降り、朝のコースでハビーバの首をなでる | [khalil](../../../remake/img/sprites/character_variants/new/handdrawn/khalil/chr_khalil_normal.webp) | [bg_dubai_camel_track_morning](../../../remake/img/backgrounds/bg_dubai_camel_track_morning.webp) |
| [B1 スミさん](png/sumi.png) | 開店前のtonariの窓際で、青いハガルを磨く | [sumi](../../../remake/img/sprites/character_variants/new/handdrawn/sumi/chr_sumi_normal.webp) | [bg_tonari_inside_day](../../../remake/img/backgrounds/bg_tonari_inside_day.webp) |
| [B3 なる](png/naru.png) | カフェで椅子に腰を下ろし、シュークリームをひと口 | [naru](../../../remake/img/sprites/character_variants/new/handdrawn/naru/chr_naru_normal.webp) | [bg_cafe_day](../../../remake/img/backgrounds/bg_cafe_day.webp) |

## その他の確認済み18枚

| 原画 | 場面 | 通常立ち絵 | 背景・参照先 |
| --- | --- | --- | --- |
| [02 神崎竜二](png/kumicho.png) | 階段を上がってきた客に、そっとのれんを上げる | [kumicho](../../../remake/img/sprites/character_variants/new/handdrawn/kumicho/chr_kumicho_normal.webp) | [bg_ch2_kumicho_landing](../../../remake/img/backgrounds/bg_ch2_kumicho_landing.webp) |
| [04 六角サイ](png/sai.png) | 緑の札を扇に開いて、客が一枚選ぶのを待つ | [sai](../../../remake/img/sprites/character_variants/new/handdrawn/sai/chr_sai_normal.webp) | [bg_yuzugaya_trpg](../../../assets/backgrounds/bg_yuzugaya_trpg.webp) |
| [05 †黒羅雨℃†](png/kuraudo.png) | お気に入りのCDを胸に、目を閉じて拍を取る | [rei](../../../remake/img/sprites/character_variants/new/handdrawn/rei/chr_rei_normal.webp) | [bg_ch2_rei_entry](../../../assets/backgrounds/bg_ch2_rei_entry.webp) |
| [06 瀬戸メグル](png/meguru.png) | 雲窯の窓辺で、指の跡が残る湯呑みを光にかざす | [meguru](../../../remake/img/sprites/character_variants/new/handdrawn/meguru/chr_meguru_normal.webp) | [bg_kumogama_studio_day](../../../remake/img/backgrounds/bg_kumogama_studio_day.webp) |
| [07 針間ヨル](png/yoru.png) | ヘッドホンを片耳に当て、SEAMのフロアを見渡す | [yoru](../../../remake/img/sprites/character_variants/new/handdrawn/yoru/chr_yoru_normal.webp) | [bg_club_seam](../../../remake/img/backgrounds/bg_club_seam.webp) |
| [08 ムカイさん](png/mukai_master.png) | 夜のmukaiで窓の外を眺めながら、コーヒーをひと口 | [mukai_master](../../../remake/img/sprites/character_variants/new/handdrawn/mukai_master/chr_mukai_master_normal.webp) | [bg_mukai_shop](../../../remake/img/backgrounds/bg_mukai_shop.webp) |
| [09 洞吹陣](png/ayatori.png) | 二枚の白いカードを差し出し、相手の出方をうかがう | [saku](../../../remake/img/sprites/character_variants/new/handdrawn/saku/chr_saku_normal.webp) | [bg_yohaku_shop](../../../remake/img/backgrounds/bg_yohaku_shop.webp) |
| [10 スティーブ](png/steve.png) | 店の窓辺で、レモンの輪切りを光に透かす | [steve](../../../remake/img/sprites/character_variants/new/handdrawn/steve/chr_steve_normal.webp) | [bg_steve_shop_day](../../../remake/img/backgrounds/bg_steve_shop_day.webp) |
| [11 ヴォルク](png/volk.png) | 祖母のジャムと紅茶でひと休み | [volk](../../../remake/img/sprites/character_variants/new/handdrawn/volk/chr_volk_normal.webp) | [bg_volk_shop](../../../remake/img/backgrounds/bg_volk_shop.webp) |
| [12 パッキー](png/pakki.png) | 大会の幕開けに、マイクを手にステージへ飛び出す | [pakki](../../../remake/img/sprites/character_variants/new/handdrawn/pakki/chr_pakki_normal.webp) | [bg_tournament_stage](../../../remake/img/backgrounds/bg_tournament_stage.webp) |
| [13 上園文太郎](png/uezono.png) | 東京大会の取材中、メモを取る手を止めて顔を上げる | [maezono](../../../remake/img/sprites/character_variants/new/handdrawn/maezono/chr_maezono_normal.webp) | [bg_tournament_tokyo_day](../../../remake/img/backgrounds/bg_tournament_tokyo_day.webp) |
| [14 千翠豪](png/sensu.png) | 開店前のC.STATIONで腕時計を確かめる | [sui](../../../remake/img/sprites/character_variants/new/handdrawn/sui/chr_sui_normal.webp) | [bg_c_station_lobby](../../../remake/img/backgrounds/bg_c_station_lobby.webp) |
| [15 チャコール博士](png/dr_charcoal.png) | 研究室の窓辺で小さなネジを光にかざす | [dr_kemuri](../../../remake/img/sprites/character_variants/new/handdrawn/dr_kemuri/chr_dr_kemuri_normal.webp) | [bg_smoke_lab_duel_day](../../../remake/img/backgrounds/bg_smoke_lab_duel_day.webp) |
| [16 エミル](png/emil.png) | ドバイのカフェでトルコの紅茶を片手に窓の外を眺める | [emil](../../../remake/img/sprites/character_variants/new/handdrawn/emil/chr_emil_normal.webp) | [bg_dubai_cafe_day](../../../remake/img/backgrounds/bg_dubai_cafe_day.webp) |
| [17 SHISHA-9000](png/shisha_9000.png) | 掌にのせた赤いリンゴをじっと観察する | [shisha_9000](../../../remake/img/sprites/character_variants/new/handdrawn/shisha_9000/chr_shisha_9000_normal.webp) | [bg_smoke_lab_duel_day](../../../remake/img/backgrounds/bg_smoke_lab_duel_day.webp) |
| [18 王煙楼](png/master_hookah.png) | 龍々水煙館で顎ひげに手を添え、こちらを振り返る | [master_hookah](../../../remake/img/sprites/character_variants/new/handdrawn/master_hookah/chr_master_hookah_normal.webp) | [bg_longlong_shop](../../../remake/img/backgrounds/bg_longlong_shop.webp) |
| [19 シェイク](png/sheikh.png) | 邸宅で客にアラビックコーヒーを差し出す | [sheikh](../../../remake/img/sprites/character_variants/new/handdrawn/sheikh/chr_sheikh_normal.webp) | [bg_dubai_sheikh_residence](../../../remake/img/backgrounds/bg_dubai_sheikh_residence.webp) |
| [20 ダ・シルヴァ太陽](png/da_silva.png) | 夜のFESTAでマラカスを振り、ウインクする | [da_silva](../../../remake/img/sprites/character_variants/new/handdrawn/da_silva/chr_da_silva_normal.webp) | [bg_dubai_festa](../../../remake/img/backgrounds/bg_dubai_festa.webp) |

## ひよりの倍率

[390×844の比較](hiyori-large.png)　／　[320×568の比較](hiyori-compact.png)

B2は[第4稿の雨上がり](../review-r4/png/hiyori03.png)の原画を使用した。元絵には手を入れず、表示時に上中央を基点に拡大。390×844では傘と鞄の持ち手を残す110%、320×568では顔を大きく見せる125%を採用した。比較用に第4稿は100・125・145%、[第6稿の軒下](../review-r6/png/hiyori.png)は100・115・130%を掲載した。

## 作画と表示確認

- サメちゃんの縦表示は CSS の object-position を 50% 48% に仮設定した。320×568ではフードの上端が画面外になるが、顔、コロちゃんとスイカの歯形がロゴより上に見える。
- てつこは[第3章の裏口](../../../data/dialogue/ch3_outings.json#L1610-L1662)で小さな箱からはみ出したまま動かない場面。画面の縦位置は38%。前回の絵をそのまま採用。
- マキの的は[本編の寸法](../../../remake/js/minigames/axe-model.js)の板幅46.25インチ、外周直径36インチと [LANE 02](../../../remake/axe-rush/aim.webp) を参照。的の外周の直径を画面幅の約28%から約74%に広げ、中央の斧も大きくした。右端は画面の外、左下の青い印はマキの腕の後ろにある。
- スミさんは開店前のtonariで道具を手入れする。[青い80beatハガル](../../../remake/img/ui/served/detail_hagal_80beat.webp)と手に持った機材の実写を参照。日中の窓際で細い脚を握り、口の縁に乾いた布を当てる。口の幅は掌より少し小さい。台、HMD、炭、ホース、吸い口は描いていない。写真は収録していない。
- ファーリスとハリールは[第4章のラクダレース](../../../data/dialogue/ch4_camel_race.json)を参照した。ファーリスを背後から見た構図ではポロシャツの金のワンポイントが袖にある。
- [本編 ff600d23](https://github.com/haseatsu114514-dot/shisha-game/commit/ff600d23b39849dc754031c5da2dc7934b33b798) の /remake/?look=vertical を Chromium 156 で開き、検品時だけ候補PNGに差し替えた。390×844はセーブなしの5項目、320×568は「あそびば」を含む6項目。今回のサメちゃん、ましろ2枚、はじめ、ヌールを両サイズで撮影し、各ボタンが画面内に高さ44px以上で縦1列に並ぶことを確認した。他の27人の画面は同じ本編で撮影した前回のものを使用した。小型画面ではひよりの傘やなるのカップはメニューの下に隠れる。実機と本編の抽選経由での確認は未実施。
- [制作メモ #5867](https://github.com/haseatsu114514-dot/shisha-game/issues/5867) に対応する保管ブランチ。本編に反映するときは採用済みの原画だけを取り出す。
