# 水煙前線　スチルの検品と選別

**保存済みの選別116件を監査済み。** 「直す」112件は修正、比較、仮当てとPR作成まで完了。「直さない」4件は未変更。追加の36件を同じ画面の末尾に掲載した。[追加の提案・拡大](SUPPLEMENT.md) と [背景・つむぎの照合](supplement.json) を参照。[選別画面](https://suien-still-review-c76c8e2.uranai-rokkon.chatgpt.site) で「未選別」に絞ると追加分が表示される。

| 対象 | 確認結果 |
|---|---|
| [カバー表](COVERAGE.md) | 表示142枚、指定はあるが表示未登録1枚、画像欠落1枠。既存の原画全143枚を原寸確認。144枠で実表示を確認 |
| [提案と拡大図](ISSUES.md) | 初回と[追補](SUPPLEMENT.md)の計91枠152件。原画138件、ゲーム表示14件。部分修正139件、作り直し12件、差し替え1件 |
| 選別 | 初回116件は直す112件、直さない4件、保留0件。追補36件は監査時点で未選別 |
| 修正と仮当て | 112件を修正・比較・仮当てしてPR化。採用残り0件。3回の流れによる要検討は0件 |

## 第1段階　原画と使用場面

基準コミットは `c76c8e2cd2796a32591bf78f741a9ea09f1e31e4`。[照合データ](inspection.json) に実ファイル、寸法、SHA-256、台詞・実装上の使用箇所232件と各検品の所見を記録した。再登場を同一スチルとして整理した。収集写真、下描き、タイトルアートなどとの境界はカバー表末尾に記載。

- [正本の立ち絵](../../../remake/img/sprites/character_variants/new/) を服装差分も含めて参照。顔と髪、服、手指と関節、画風、機材、季節と場所、縦での収まりと解像度を確認。帽子と店内は [画像制作資料](../../asset_ai_guidance.md)、水中管やホースは [機材資料](../../shisha_reference.md) も照合した。
- [実画面の確認条件](DISPLAY.md) は `/remake/?look=vertical`、390×844。初出・再掲を区別し、スタッフロールだけで握手が見えない S017 にはその時点の画面を添えた。画面写真は検品用にWebPで保存。表示問題の証拠は可逆圧縮。
- S109 は `remake/img/ending/axe.webp` が存在せず、原画検品はできない。空白と台詞が出る実画面で確認した。S111〜S112 の `cg_ageha_shaky_hand` は画像があるが縦画面に未登録。ファイル内の左右と無表示を別件とした。
- 十年後の現存20枚に人の顔の正面描写はない。遊園地の像は銅像を残す既存指定も踏まえ、顔の陰影だけを提案した。

## 第2段階　選別

### オーナー専用のオンライン版

Sites の「水煙前線　スチル選別」で152件を選べる。オーナー1名に限定し、保存時のJSON添付は不要。初期状態は全件未選別。専用ページは検品用に縮小した全体像と実画面、原寸から切り出した拡大図を1件ずつ読み込む。検品用のサイトからゲーム用のファイルは書き換えない。

- 選別の確認には、同サイトの D1 バインディング `DB` の `still_choices` を全ページ読み取る。対象は `audit` が `2af4d3b42652acbb9083719bf025107f86d7f8771aa19287481e036baa885c0a` に一致する行。`issue_id` をこの検品の項目IDと照合し、`choice` を判定に使う。該当行のない項目は未選別。異なる保存先で判断が食い違う場合は、オーナーの最新の判断を確認する。
- 本番のアクセス範囲、保存テーブル、初期の選別0件を読み取りで確認した。テスト用のメモリ上のデータベースで全152件の選択、再読込による復元、個別の変更を確認した。本番にテストの選択は書き込んでいない。
- 要検討の理由を追加する際は、同じ項目IDでオンライン版の表示にも反映し、選別値は保持する。

### 手元で起動する場合

リポジトリのルートで Python 3.10 以降を使う。画像がLFSのポインタの場合は次の対象を取得する。

```sh
git lfs pull --include="docs/qa/stills/**,remake/img/cgs/**,remake/img/ending/**,remake/img/ui/making/cold_open*,remake/img/ui/versus/victory/**"
python3 docs/qa/stills/review.py
```

同じ端末で `http://127.0.0.1:3000/` を開く。原画全体、縦の実画面、枠内の拡大、説明、案を見て「直す」「直さない」「保留」を選ぶ。スチル、種類、選別結果で絞り込める。「未選別」で絞ると選択後に次の未選別項目へ進む。

- サーバー版は選ぶたびに `~/.local/state/shisha-game/stills.json` に保存。保存先の切り替えは `--state`。編集内容の競合や検品対象の不一致は上書きしない。
- 画像同梱版は下の1行目で書き出せる。ブラウザで開き、選択後に「結果を保存」で取り出したJSONを担当者に返す。端末内の記録はブラウザやファイルの場所に依存する。担当者は2行目で検品データと照合する。

```sh
python3 docs/qa/stills/review.py --export suien-stills.html
python3 docs/qa/stills/review.py --check 水煙前線-選別結果.json
```

初回116件の画像読み込み、切り抜きと対象枠、移動を確認した。1360×864、390×844、320×568で確認。選択変更、フィルター、再読込、書き出しはオーナー用と分離したテストデータで実施。CloudのChromeはローカルHTMLの直接表示を制限するため、同梱版はローカルHTTP配信で動作を確認した。

## 第3段階　選別後

選別を受け取るまで画像の生成、修正、表示設定の変更は行わない。同じ絵の他項目も、一つの採用から一括で採用扱いにしない。

1. 保存済みの「直す」のIDと元画像を照合する。修正前に正本、現行画像、変更対象、維持する顔・画風・服装・背景・他項目をここに記す。
2. 原画と修正候補を並べ、指示範囲外の変化を確認する。機材が写る場合は機材資料の第4節に従う。横版は作らない。
3. 対応する会話や再掲に候補を仮適用し、縦390×844で確認する。承認範囲に収まった項目のみPRにする。マージしない。main、#742、#736、#1103、#1098には変更を加えない。
4. 同じスチルで指示外の変化が3回続いた時は「要検討」にし、理由を下の台帳と選別データの該当項目の `review` に書き、UIにも表示する。再開前と終了前にカバー表、選別、変更ファイルと比較画像、PRを照合する。

| 選別ID | 変更箇所と維持箇所 | 前後比較・仮当て | 試行・要検討の理由 | 修正PR |
|---|---|---|---|---|
| S017・S065・S076・S089・S091・S094・S097・S107・S110・S112 | 画像は維持。縦の表示位置と演出・登録 | 390×844と320×568で56組 | 原画143枚のハッシュ一致 | [#6235](https://github.com/haseatsu114514-dot/shisha-game/pull/6235) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/69f17183e95e423c307b7cd9f7646ab9d2566de2/docs/qa/stills/display/STATE.md) |
| S098・S100・S101・S102・S103・S104・S105・S106・S108・S109 | 十年後7枚。顔出しなし、保護部分は原画を維持 | 390×844で全7場面。雑誌・表彰は320×568も確認 | 部分修正5枚は範囲外の画素差ゼロ | [#6237](https://github.com/haseatsu114514-dot/shisha-game/pull/6237) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/685180d9f2db5b3860be4d988a07e51e308f3231/docs/qa/stills/art/STATE.md) |
| S051・S052・S053・S054・S061・S079・S080 | つむぎの襟、洗濯籠、借りた上着、水着、帽子と距離 | 390×844と320×568で5場面 | 雨は袖が増えた初回を除外し2回目を採用。他4枚は1回 | [#6239](https://github.com/haseatsu114514-dot/shisha-game/pull/6239) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/0d6379b1b1045d29b95deb1147c3a4f856d3a364/docs/qa/stills/tsumugi/STATE.md) |
| S008・S009・S111・S113・S114・S115・S116 | なるの耳、上着と装飾・あげはの撮影画面と爪先 | 390×844で会話と水煙VS・再掲、標準サイズも確認 | 4枚とも保護範囲の画素差ゼロ | [#6242](https://github.com/haseatsu114514-dot/shisha-game/pull/6242) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/828c0abeb5499f02d02d34967ee932a1e9a5ef89/docs/qa/stills/appearance/STATE.md) |
| S007・S012・S014・S018・S019・S020・S021・S030・S031・S033 | 机下の脚、未使用の台、水中管、計器と受け皿 | 390×844で7枚8場面、脚は原画でも確認 | 管の深さはS012のみ水面固定を優先。7枚とも保護範囲の画素差ゼロ | [#6243](https://github.com/haseatsu114514-dot/shisha-game/pull/6243) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/218e6d6ceff2291164a5b08764b0c4bf3954c63f/docs/qa/stills/hardware/STATE.md) |
| S022・S023・S024・S025・S026・S027・S028・S029 | 告白4枚。首飾り、髪をかき混ぜる手、鞄と服、帽子・頬の影 | 縦390×844で4場面 | 部分修正3枚の範囲外の画素差ゼロ。凛想の指と裾は合成範囲を調整 | [#6246](https://github.com/haseatsu114514-dot/shisha-game/pull/6246) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/d11d32ae6e573d3e9c34287ae267a5a892cfc7cf/docs/qa/stills/confession/STATE.md) |
| S066・S067・S068・S069・S070・S071・S077・S078・S092・S093 | 5章と後日談。服の小物・通話と夕空・首と腕の影・最後列・店の壁と休憩札 | 縦390×844で6場面、S094併用時は320×568でも確認 | 6枚の範囲外の画素差ゼロ。端末下部のマイクは原画でも拡大 | [#6247](https://github.com/haseatsu114514-dot/shisha-game/pull/6247) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/fe7fc7a345899897f366dbb5f569c777f4e5e012/docs/qa/stills/reunion/STATE.md) |
| S002・S003・S010・S013・S015・S048・S063・S095・S096 | 首飾り・瓶・グミ・通訳・迂回路・ペン・端末の反射・箸・メモ | 縦390×844で9場面、3場面は2回目も確認 | 全9枚とも変更範囲外の画素差ゼロ | [#6248](https://github.com/haseatsu114514-dot/shisha-game/pull/6248) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/ee8305db305beb22a1b6daaa0fbdc60df69c5384/docs/qa/stills/props/STATE.md) |
| S001・S005・S006・S046・S057・S058・S062・S064・S081・S087 | 録画・袖と濡れ布・EDENの壁と照明・クマの耳・三つ編みの指・素手・砂の線・眼鏡・星空 | 冒頭と会話9場面 390×844、S064は #6235 と併用して320×568でも確認 | 拡大と本編比較。対象範囲外の画素差0。S140の机は未変更 | [#6250](https://github.com/haseatsu114514-dot/shisha-game/pull/6250) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/9704c5e3b8acfc6388d06d82ad752c8c927b4b13/docs/qa/stills/details/STATE.md) |
| S011・S037・S041・S043・S044・S045・S047・S088 | ラテ、5人の贈り物、太陽の給水とましろの紙袋 | 縦390×844の本編と来店2分岐。S041、S045、S047、S088は320×568でも確認 | 指定範囲外の画素差0。S041・S045は会話欄の上に吸い口が見えるよう縮尺も調整。S088とS089の併用を確認 | [#6254](https://github.com/haseatsu114514-dot/shisha-game/pull/6254) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/9f88e56210dc31744261961060b1407af4f977f3/docs/qa/stills/gifts/STATE.md) |
| S050・S055・S056・S059・S060・S072・S073 | ひよりの髪と瓶、栞の左手と四つ葉、はじめの向き、紅茶とコースター | 全5場面の縦390×844、320×568 | S050は192画素移動して照合。5枚の対象外差分0。頭頂の表示調整 S152 は未選別 | [#6255](https://github.com/haseatsu114514-dot/shisha-game/pull/6255) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/3c4ef8486052b9a9d682162a96b10cde81313307/docs/qa/stills/gestures/STATE.md) |
| S034・S035・S082・S083・S084・S085・S086 | なる、ひより、サメちゃん、ましろ。4枚を再構成 | なる2章分を含む5場面で縦390×844と320×568 | 立ち絵と台詞を照合。S085に限って表示を調整。幕S135と席S143の変更は未採用 | [#6258](https://github.com/haseatsu114514-dot/shisha-game/pull/6258) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/3198452cb222e230aa3016f4a286068ab37a6bfc/docs/qa/stills/bonds/STATE.md) |
| S004・S016・S032・S038・S039・S040・S074・S075・S090 | 決勝の4選手と4台、神崎の手と煙、展示用ホース、湯気、つまみ、火皿、試煙台。部分修正では顔と店内を維持 | 再掲を含む8場面を縦390×844と320×568。S076併用も確認 | S040は3案目で袖と煙に隠した。6枚の対象外差分0。S141とS145の配置は維持 | [#6263](https://github.com/haseatsu114514-dot/shisha-game/pull/6263) ・[検証](https://github.com/haseatsu114514-dot/shisha-game/blob/ec0ea7443ba225efcf0f4796b7763db5f7be1448/docs/qa/stills/finals/STATE.md) |

## 初回選別前の自己監査

原画143枚のSHA-256、欠落1枠、カバー表144行と実画面、116個のIDと拡大図を突合した。記録した画面247枚（代表画面144枚、握手の再掲1枚、分岐・追加検証等102枚）と拡大図116枚。初回検品時のゲーム本体と素材の差分はゼロ。

## 追加検品と保存

- 初回の保存IDを維持し、追加分だけS117〜S152で登録した。オーナー専用サイトの更新後に初回116件が保持されていることを確認。別のテスト用DBで152件すべての選択・復元・絞り込みを確認した。
- 初回検品資料の送信時にGitHubがLFS利用枠の超過を返した。その後、PR #6237では原画7点の送信が成功し、検品ブランチの396点も再送に成功した。原画や比較資料を通常のGitへ移す処理は行っていない。
- [進捗と残作業を記録するIssue #5951](https://github.com/haseatsu114514-dot/shisha-game/issues/5951) に段階ごとの進捗と残作業を記録した。

## 第3段階　オーナー保存後の着手記録

選別サイトの保存値を全116件照合。直す112件、直さない4件、保留0件。採用80ファイル。直さない S036・S042・S049・S099 の4点はファイル単位で除外する。背景の追加提案は別IDで管理し、採否の上書きをしない。

基準は検品時の原画と remake/img/sprites/character_variants/new/ の立ち絵。部分修正では次表の対象と、対象を動かす際に露出する直近の下地だけを描き直し、顔・髪型・視線・服装・画風・光源・背景・小物・画角のうち対象外のものは維持する。元絵と比較して意図しない差分がある候補は採用しない。再構成でも同じ人物、場所、季節と時間帯を守り、十年後には顔を描かない。店の構造が見える時は本編の窓、階高、家具と照明、画角の整合を優先し、接写には無理に情報を足さない。選別外の立ち絵、背景素材、会話は変更しない。表示の調整は個々の場面に限定する。

| 選別ID | 保存値 | ファイル | 対象 | 作業開始時 |
| --- | --- | --- | --- | --- |
| S001 | 直す | `cold_open_still.webp` | 同じ録画の大会表示が切り替わる | 部分修正 |
| S002 | 直す | `cg_oneesan_first_smoke.webp` | 私服のクローバーが二つのハートに変わっている | 部分修正 |
| S003 | 直す | `cg_ch1_sumi_training.webp` | 古い瓶の外国語ラベルが模様に見える | 部分修正 |
| S004 | 直す | `cg_ch1_tournament_battle.webp` | なるの指が加熱中の金属製の蓋に触れて見える | 部分修正 |
| S005 | 直す | `cg_ch2_kanzaki_id_check.webp` | 身分証を持つ両手で小指まで見える | 部分修正 |
| S006 | 直す | `cg_ch2_sofa_wet_cloth.webp` | 押し当てた濡れ布が焦げ跡の横にずれている | 部分修正 |
| S007 | 直す | `cg_ch2_ageha_lesson.webp` | 水中管がガラス底のすぐ上まで伸びている | 部分修正 |
| S008 | 直す | `cg_naru_after_hours.webp` | なるの左耳に黒いピアスが増えている | 部分修正 |
| S009 | 直す | `cg_naru_after_hours.webp` | 上着の斜めの切り替えが抜けている | 部分修正 |
| S010 | 直す | `cg_ch2_ageha_white_bear.webp` | しろくまグミの透明な袋が空に見える | 部分修正 |
| S011 | 直す | `cg_ch3_mukai_latte_cat.webp` | 手に取った六つ目のカップが受け皿に並んだまま | 部分修正 |
| S012 | 直す | `cg_ch3_national_ask_customer.webp` | 客の台の水中管がボトル底に接して見える | 部分修正 |
| S013 | 直す | `cg_ch4_traveler_chair.webp` | 通訳アプリを開いたスマホが空白 | 部分修正 |
| S014 | 直す | `cg_ch4_festa_welcome.webp` | 客席の台の水中管が底の反射に重なる | 部分修正 |
| S015 | 直す | `cg_ch4_noor_pencil_x.webp` | 地図に新旧二本の経路が描かれていない | 部分修正 |
| S016 | 直す | `cg_ch4_sheikh_reveal.webp` | 決勝の四台が見えず、審査席に見える | 作り直し |
| S017 | 直す | `cg_ch4_world_handshake.webp` | スタッフロールでは握手だけが暗い字幕帯に入る | 部分修正 |
| S018 | 直す | `cg_ch5_shisha_9000.webp` | 実験机の下で二人の脚が消えている | 部分修正 |
| S019 | 直す | `cg_ch5_shisha_9000.webp` | 起動前の二台に両方ともホースが接続済み | 部分修正 |
| S020 | 直す | `cg_ch5_shisha_9000.webp` | 左右とも水中管が底ぎりぎりまで届く | 部分修正 |
| S021 | 直す | `cg_ch5_cocreation_notes.webp` | 作業台の水中管が深く沈んでいる | 部分修正 |
| S022 | 直す | `cg_minto_confession.webp` | 栞のペンダントが鞄のハートと同じ形 | 部分修正 |
| S023 | 直す | `cg_ageha_confession.webp` | 髪をかき混ぜる場面で二人の手と頭が離れている | 作り直し |
| S024 | 直す | `cg_ageha_confession.webp` | 帽子の煙マークが左側に見える | 部分修正 |
| S025 | 直す | `cg_ageha_confession.webp` | 告白の一枚だけ粒状の陰影と斜線が強い | 作り直し |
| S026 | 直す | `cg_rio_confession.webp` | しまったはずの試香紙をまだ持っている | 部分修正 |
| S027 | 直す | `cg_rio_confession.webp` | 凛想のシャツと装飾が普段着から変わる | 部分修正 |
| S028 | 直す | `cg_hiyori_confession.webp` | 左向きの横顔で帽子の煙マークが見える | 部分修正 |
| S029 | 直す | `cg_hiyori_confession.webp` | 告白の場面で頬と首に粒や斜線が重なる | 部分修正 |
| S030 | 直す | `cg_ch3_volk_jam.webp` | 布で覆ったはずの計器の文字盤が見えている | 部分修正 |
| S031 | 直す | `cg_ch3_volk_jam.webp` | 紅茶の席の奥で無人の台に炭が赤く灯っている | 部分修正 |
| S032 | 直す | `cg_ch4_longlong_pipe.webp` | 手持ちの水煙袋で葉を置く火皿が読めない | 部分修正 |
| S033 | 直す | `cg_bond_sumi.webp` | 左端の使用中の台に受け皿がない | 部分修正 |
| S034 | 直す | `cg_bond_naru.webp` | 拳を合わせる二人がノートを読んでいる | 作り直し |
| S035 | 直す | `cg_bond_naru.webp` | なるの顔や服に粒と斜線が重なっている | 作り直し |
| S036 | 直さない | `cg_bond_tsumugi.webp` | 見せているはずの猫の絵が膝にない | 対象外 |
| S037 | 直す | `cg_bond_minto.webp` | 羽付きの包みを受け取ったはじめが両手とも空いている | 部分修正 |
| S038 | 直す | `cg_bond_rio.webp` | 展示台の側面に取っ手のような輪と途切れた管がある | 部分修正 |
| S039 | 直す | `cg_bond_kumicho.webp` | ホースの受け渡し中に袖を直している | 部分修正 |
| S040 | 直す | `cg_bond_kumicho.webp` | 両手の小指側が隠れていない | 部分修正 |
| S041 | 直す | `cg_bond_ageha.webp` | 手作りの吸い口が袋入りのお菓子になっている | 部分修正 |
| S042 | 直さない | `cg_bond_ayatori.webp` | 「友達」と書いた行が波線で読めない | 対象外 |
| S043 | 直す | `cg_bond_hiyori.webp` | 桃のマウスピースを渡す場面で乾杯している | 部分修正 |
| S044 | 直す | `cg_bond_mashiro.webp` | ティーポットの贈り物が葉の配合練習になっている | 部分修正 |
| S045 | 直す | `cg_bond_noor.webp` | 砂丘の吸い口を贈る場面で卓上の主役が日本の写真 | 部分修正 |
| S046 | 直す | `cg_bond_adam.webp` | EDENの壁に傷だらけの投げ斧の的 | 部分修正 |
| S047 | 直す | `cg_bond_taiyo.webp` | 水を注ぐ人と受け取る人が逆 | 部分修正 |
| S048 | 直す | `cg_rio_lover_desk.webp` | 指から落ちたペンが机上にない | 部分修正 |
| S049 | 直さない | `cg_samechan_lover_pool.webp` | 水に触れるつま先が原画の下端にかかる | 対象外 |
| S050 | 直す | `cg_hiyori_lover_sento.webp` | 原画上端でまとめ髪とヘアバンドが切れる | 部分修正 |
| S051 | 直す | `cg_tsumugi_lover_peek.webp` | つむぎのインナーにシャツの襟がある | 部分修正 |
| S052 | 直す | `cg_tsumugi_lover_bathpeek.webp` | 洗濯籠と床に紫の液体のような跡がある | 部分修正 |
| S053 | 直す | `cg_tsumugi_lover_rain.webp` | パーカーを貸した後もはじめが黒い長袖のまま | 部分修正 |
| S054 | 直す | `cg_tsumugi_lover_rain.webp` | 肩にかけたパーカーが着用済みに見える | 部分修正 |
| S055 | 直す | `cg_minto_lover_wall.webp` | ドアについた手の親指が逆側 | 部分修正 |
| S056 | 直す | `cg_minto_lover_wall.webp` | 私服の首飾りがハートに変わる | 部分修正 |
| S057 | 直す | `cg_ageha_lover_aan.webp` | フォークの一切れと皿のクマの耳が合わない | 部分修正 |
| S058 | 直す | `cg_mashiro_lover_lap.webp` | 三つ編みに触れる人差し指が尖っている | 部分修正 |
| S059 | 直す | `cg_hiyori_lover_shoulder.webp` | はじめの後頭部と上半身の向きが逆に見える | 部分修正 |
| S060 | 直す | `cg_hiyori_lover_stool.webp` | 瓶を死守した手の指が原画の右端で切れる | 部分修正 |
| S061 | 直す | `cg_ch4_beach_lover_tsumugi.webp` | 上着の下で水着のデザインが切り替わる | 部分修正 |
| S062 | 直す | `cg_ch4_beach_lover_minto.webp` | 波にさらわれた手袋がもう一方の手に残る | 部分修正 |
| S063 | 直す | `cg_ch4_beach_lover_ageha.webp` | 夕暮れの砂浜でスマホの画面だけが真っ白 | 部分修正 |
| S064 | 直す | `cg_ch4_beach_lover_noor.webp` | 砂の線が三本に見え、指先の線だけ離れている | 部分修正 |
| S065 | 直す | `cg_ch4_beach_lover_noor.webp` | 砂に描いた線のつながりが台詞で隠れる | 部分修正 |
| S066 | 直す | `cg_ch5_shuraba_samechan.webp` | フード服の袖の飾りが消えている | 部分修正 |
| S067 | 直す | `cg_ch5_shuraba_hiyori.webp` | ひよりの左腕の時計と耳飾りがない | 部分修正 |
| S068 | 直す | `cg_ch5_shuraba_noor.webp` | 会話中のマイクがミュート表示 | 部分修正 |
| S069 | 直す | `cg_ch5_shuraba_noor.webp` | ドバイは『まだ夕方』なのに満天の星空 | 部分修正 |
| S070 | 直す | `cg_ch5_shuraba_noor.webp` | 端末を持つ手が写実的で画面内と塗りが違う | 部分修正 |
| S071 | 直す | `cg_ch5_shuraba_sumi.webp` | 首や腕に漫画の斜線と強い粒状感 | 部分修正 |
| S072 | 直す | `cg_hiyori_minto_seat.webp` | 整えたコースターが丸い受け皿に変わる | 部分修正 |
| S073 | 直す | `cg_hiyori_minto_seat.webp` | みんとの指が客のティーカップの飲み口にかかる | 部分修正 |
| S074 | 直す | `cg_mashiro_tea_epilogue.webp` | 飾ってある青い台にホースが残る | 部分修正 |
| S075 | 直す | `cg_mashiro_tea_epilogue.webp` | つないだ手と湯気の描写が離れている | 部分修正 |
| S076 | 直す | `cg_mashiro_tea_epilogue.webp` | 指を重ねたところがすべて台詞の裏に入る | 部分修正 |
| S077 | 直す | `cg_ch5_samechan_credits.webp` | 最後列の後ろに客席が何列も続く | 部分修正 |
| S078 | 直す | `cg_ch5_samechan_credits.webp` | サメちゃんの袖の白い帯と留め具が抜けている | 部分修正 |
| S079 | 直す | `cg_tsumugi_lover_lv4b.webp` | 屋外のはじめが帽子をかぶっていない | 部分修正 |
| S080 | 直す | `cg_tsumugi_lover_lv4b.webp` | 目と頬の距離が台詞より遠い | 作り直し |
| S081 | 直す | `cg_rio_lover_lv3b.webp` | 風呂上がりの眼鏡が透明なまま | 部分修正 |
| S082 | 直す | `cg_hiyori_lover_lv2b.webp` | 背後から手首を支える場面が正面での握り合い | 作り直し |
| S083 | 直す | `cg_hiyori_lover_lv2b.webp` | 青を狙う場面の的に赤と黒しかない | 部分修正 |
| S084 | 直す | `cg_hiyori_lover_lv2b.webp` | ブラウスの半袖全体が透けたレースになっている | 部分修正 |
| S085 | 直す | `cg_samechan_lover_lv3b.webp` | 顔が近づく場面で視点が腰に落ちている | 作り直し |
| S086 | 直す | `cg_mashiro_lover_lv4b.webp` | 背中を預ける相手が横に離れている | 作り直し |
| S087 | 直す | `cg_noor_lover_lv5b.webp` | 星空だけが写真のように見える | 部分修正 |
| S088 | 直す | `cg_ch5_mashiro_tea_visit.webp` | 来店時にもう紙袋を手渡している | 部分修正 |
| S089 | 直す | `cg_ch5_mashiro_tea_visit.webp` | お茶を受け取る手が台詞の裏に消える | 部分修正 |
| S090 | 直す | `cg_ch2_taste_distant.webp` | 吸い直す台に熱源も水面も見えない | 部分修正 |
| S091 | 直す | `cg_ch5_shop_handoff_notebook.webp` | 引き出しのノートが台詞枠に沈む | 部分修正 |
| S092 | 直す | `cg_samechan_epilogue.webp` | 映画のスクリーンが座席の後ろにある | 部分修正 |
| S093 | 直す | `cg_samechan_epilogue.webp` | 休憩の札がサメの絵だけになっている | 部分修正 |
| S094 | 直す | `cg_samechan_epilogue.webp` | 「手を取った」場面で二人の手が見えない | 部分修正 |
| S095 | 直す | `cg_hiyori_epilogue.webp` | 二人分の夕飯に箸が一膳しかない | 部分修正 |
| S096 | 直す | `cg_rio_epilogue.webp` | 指輪のサイズが数字に読めない | 部分修正 |
| S097 | 直す | `cg_ch4_dragon_smoke.webp` | 龍の頭と、煙を吐く王の顔が画面外 | 作り直し |
| S098 | 直す | `gallery.webp` | 「灯り」の展示が猫の絵に置き換わっている | 部分修正 |
| S099 | 直さない | `park.webp` | 十年後の銅像には顔がはっきり出ている | 対象外 |
| S100 | 直す | `door.webp` | 十年前から残る案内の一行が黒板にない | 部分修正 |
| S101 | 直す | `door.webp` | 黒板に灯りの代わりに猫が残っている | 部分修正 |
| S102 | 直す | `door.webp` | 歩道の黒板のすぐ奥に客席が見える | 部分修正 |
| S103 | 直す | `volk.webp` | ジャムとガラスの反射が写真に近い | 部分修正 |
| S104 | 直す | `sheikh.webp` | tonariの窓際が路面のカウンター席になっている | 作り直し |
| S105 | 直す | `sheikh.webp` | tonariの照明が無地の金属シェード | 部分修正 |
| S106 | 直す | `magazine.webp` | 業界誌の小見出しが読めない | 部分修正 |
| S107 | 直す | `magazine.webp` | 雑誌の見出しが左端で「UEBERRY」から始まる | 部分修正 |
| S108 | 直す | `manual.webp` | 手引書の表紙を見せる場面が開店祝いのまま | 部分修正 |
| S109 | 直す | `axe.webp` | ひよりの表彰台だけ絵が出ない | 差し替え |
| S110 | 直す | `mukai.webp` | 左壁の「mukai」の先頭が欠ける | 部分修正 |
| S111 | 直す | `cg_ageha_shaky_hand.webp` | スマホの写真だけ親指が反対側 | 部分修正 |
| S112 | 直す | `cg_ageha_shaky_hand.webp` | 写真を撮る場面に手のスチルが出ない | 部分修正 |
| S113 | 直す | `naru.webp` | なるの左耳に銀のピアスがある | 部分修正 |
| S114 | 直す | `naru.webp` | なるの胸に二連のネックレスが増えている | 部分修正 |
| S115 | 直す | `naru.webp` | なるの上着の配色と袖ポケットが違う | 部分修正 |
| S116 | 直す | `ageha.webp` | 垂らした手の爪が原画下端ぎりぎり | 部分修正 |

## 第3段階　終了監査

- カバー表144行と使用232箇所を読み直し、原画143枚のハッシュ、欠落時の画面、原寸・実表示の所見、各行の選別IDを再照合した。初回の代表画面145枚と小画面の追加3枚も検品時のハッシュに一致した。
- 初回116件と追補36件の全152件について、選別画面と台帳のID、対象場面、説明、直し方、拡大画像の範囲を確認した。保存先を再読込し、採否116件が検品時に受け取った値と一致した。
- 修正13本のリモートHEAD、各STATE.mdと比較資料へのリンク、対象ファイル、仮当て版を照合した。表示10件と原画76枚102件の合計112件。原画はすべて縦で、採用IDの重複・未対応はともに0件。見送りの S036・S042・S049・S099 は原画のハッシュが一致し、表示も維持。保留0件、3回連続の流れによる要検討0件。
- 縦画面での仮当ては対象の台詞・演出と再掲を直接再生して確認した。全章通しプレイは行っていない。表示を含む #6235・#6237・#6254・#6258 のCSSとJSは、一時インデックスで本編 352396e8b に一緒に適用し、競合と空白エラーがないことを確認した。PRはすべて未マージ。
- 監査時点での修正PRのCI結果は #6235・#6237・#6242・#6243・#6246 が成功、#6239・#6247 は待機中。#6248・#6250・#6254・#6255・#6258・#6263 は result の報告前。CIの最終結果は各PRを参照。
- 未選別は [S117〜S152](SUPPLEMENT.md) の36件。店内の窓・階高・画角・ぼけ、つむぎの追加点検と小画面での表示を含む。使用スチルでは旧紫パーカーそのものは特定できず、雨の日の黒い借り物は台本と一致した。十年後に残る薄紫のニットは S123・S125 で提示し、採否の保存前につき色替えは行っていない。
