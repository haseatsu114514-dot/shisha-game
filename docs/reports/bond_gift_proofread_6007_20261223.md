# 好感度5・贈り物まわりの台詞添削（#6007 の一部）

点検日: 2026-12-23  
点検時点の `main`: `f9bb2a547babdbf1bb3e5cdf5e9c8de4abcaec46`

Issue #6007「交流・店の客・育成の台本を最終点検する」のうち、好感度5の贈り物まわりだけを対象にした。言い回しの好みは直していない。明らかな表記ゆれだけを最小手で直した。

## 対象の特定

`git log --since="2026-12-21"` で `data/dialogue/` を見た。贈り物の本文が動いた主なコミットは次のとおり。

| コミット | 内容 |
|---|---|
| `58fc73f39` | 好感度5の贈り物をオーナー選定の19本に確定（#5922 #5931）。締めくくりと♥5後の会話を単数のマウスピースへ書き換え |
| `8c607599f` | 台詞 lint 解消。`ch1_bonds.json` の3行 |
| `096b6c972` | PR #5921。マウスピース採用後の台詞追随（19ファイル、台詞は各行の差し替え） |
| `2c33eebf3` | レシピ受け渡しの削除。あげは・クラウド・ひよりの一部行 |

`58fc73f39` 単体の台詞差分は、対象16ファイルでおよそ153行（追加と削除が同数）。その後の #5921 まで含めると、贈り物まわりの台詞差し替えは約180行規模になる。

正本として読んだもの:

- `docs/proofreading_recurrence_rules.md`
- `data/characters.json` の該当キャラ（表示名・一人称・はじめへの呼びかけ）
- `brand/character_profiles.md` の口調（あげは「うち／ハジメっち」、神崎、サメちゃん、太陽、ヌール、王煙楼）
- `docs/gameplay_agent_reference.md` の好感度MAXとマウスピース贈呈
- `remake/js/core/tool-skins.js` の採用スキン名19本

## 確認したファイル

締めくくり（`bond_finale`）と、♥5後の会話 `bond_after.json` を中心に、該当ファイルの贈り物場面を読んだ。

- `data/dialogue/ch1_bonds.json`（スミ・なる・アダム・つむぎ・みんと・凛想）
- `data/dialogue/ch2_ageha_story.json`
- `data/dialogue/ch2_kumicho.json`
- `data/dialogue/ch2_rei.json`
- `data/dialogue/ch3_mashiro.json`
- `data/dialogue/ch3_rivals.json`（洞吹・スティーブ）
- `data/dialogue/ch3_volk.json`
- `data/dialogue/ch4_desert.json`（ヌール）
- `data/dialogue/ch4_longlong.json`（王煙楼）
- `data/dialogue/ch5_shops.json`（なる・神崎・クラウドの第5章受け直し）
- `data/dialogue/ch5_tokyo.json`（スティーブ・ヴォルク・洞吹の第5章受け直し）
- `data/dialogue/samechan.json`
- `data/dialogue/hiyori.json`
- `data/dialogue/sheikh_bond.json`
- `data/dialogue/taiyo_bond.json`
- `data/dialogue/bond_after.json`

採用スキン名との対応も見た。なる「銀の泡立て器」、みんと「小悪魔の翼」、凛想「魔女の小瓶」、あげは「くまグミペア」、神崎「兄弟の盃」、クラウド「月下の十字」、ましろ「星読みポット」、ヌール「砂丘の夕日」、スティーブ「十分の針」、ヴォルク「極夜の温度」、王煙楼「旅の茶壺」、太陽「晴天フェスタ」、シェイク「白金の宮」、ひより「桃のまどろみ」は、現行の締めくくり本文と一致していた。

## 確認した変更箇所

12/21以降に差し替わった贈り物の受け渡し・後日談の一本目を読んだ。見た観点は、誤字・脱字、三点リーダーと空白の表記、名前・呼称、口調、贈り物の単数化の残り。

機械確認:

- 対象ファイルの `lint_dialogue.py` は ERROR 0
- `check_hesitation_fragments.py` / `check_speakers.py` / `check_mashiro_address.py` / `check_legacy_terms.py` / `check_char_consistency.py` / `check_dialogue_links.py` / `check_story_canon.py` は ERROR なし
- 修正後の `check_wrap.mjs` は、変えた27件とも要修正0・要確認0
- アダム締めくくりの会話カットインは、台詞全文で行を指す。`remake/js/vn/conversation-cutin.js` の該当キューも「……また、明日の一台も吸いに来ます。アダムさん、ありがとうございます」へ合わせた

## 修正した内容

**27件。** いずれも、贈り物書き換えで入った一点リーダー「…」を、同じファイル・同じ場面の多数派である「……」へ揃えた。言い回しは変えていない。

| ファイル | 場面 | 修正前 | 修正後 |
|---|---|---|---|
| `bond_after.json` | `bond_after_adam_1` | `…第二問。` | `……第二問。` |
| `bond_after.json` | `bond_after_samechan_1` | `…わしの好きな葉を、家でも覚えておったのか…。` | `……わしの好きな葉を、家でも覚えておったのか……。` |
| `bond_after.json` | `bond_after_ayatori_1` | `。…ノートに書いとく。` | `。……ノートに書いとく。` |
| `bond_after.json` | `bond_after_master_hookah_1` | `…もう持ってきたのか。` | `……もう持ってきたのか。` |
| `bond_after.json` | `bond_after_master_hookah_1` | `。…ゆっくり、茶を淹れたくなる` | `。……ゆっくり、茶を淹れたくなる` |
| `ch1_bonds.json` | `ch1_sumi_bond_finale` | `…俺が疲れてるって、よく分かったな` | `……俺が疲れてるって、よく分かったな` |
| `ch1_bonds.json` | `ch1_adam_bond_finale` | `。…少し待て、` | `。……少し待て、` |
| `ch1_bonds.json` | `ch1_adam_bond_finale` | `。…これ、開店した日から全部か` | `。……これ、開店した日から全部か` |
| `ch1_bonds.json` | `ch1_adam_bond_finale` | `…また、明日の一台も吸いに来ます。` | `……また、明日の一台も吸いに来ます。` |
| `ch1_bonds.json` | `ch1_minto_bond_finale` | `。…羽の先まで、そっくりでしょ` | `。……羽の先まで、そっくりでしょ` |
| `ch1_bonds.json` | `ch1_rio_bond_finale` | `。…やっと、息ができた気がした` | `。……やっと、息ができた気がした` |
| `ch2_ageha_story.json` | `ch2_ageha_bond_finale` | `え…俺のために、` | `え……俺のために、` |
| `ch2_ageha_story.json` | `ch2_ageha_bond_finale` | `。…今日から、俺の相棒ですね` | `。……今日から、俺の相棒ですね` |
| `ch2_rei.json` | `ch2_kuraudo_bond_finale` | `…十字架の真ん中、` | `……十字架の真ん中、` |
| `ch3_mashiro.json` | `ch3_mashiro_bond_finale` | `。…小さな夜空みたいだね` | `。……小さな夜空みたいだね` |
| `ch3_rivals.json` | `ch3_ayatori_bond_finale` | `これ…あの、` | `これ……あの、` |
| `ch3_rivals.json` | `ch3_steve_bond_finale` | `…じゃあ、タイマーはもう少しお借りします` | `……じゃあ、タイマーはもう少しお借りします` |
| `ch3_volk.json` | `ch3_volk_bond_finale` | `。…ヴォルクさんがいつも見てる、あの？` | `。……ヴォルクさんがいつも見てる、あの？` |
| `ch4_desert.json` | `ch4_noor_bond_finale` | `この板…ヌールさんが、` | `この板……ヌールさんが、` |
| `ch4_desert.json` | `ch4_noor_bond_finale` | `…これ、俺に？` | `……これ、俺に？` |
| `ch4_longlong.json` | `ch4_longlong_bond_finale` | `はい。…俺も、` | `はい。……俺も、` |
| `ch5_shops.json` | `ch5_naru_bond_finale` | `…泡立て器だ。` | `……泡立て器だ。` |
| `ch5_shops.json` | `ch5_kuraudo_bond_finale` | `…十字架の真ん中、` | `……十字架の真ん中、` |
| `ch5_tokyo.json` | `ch5_steve_bond_finale` | `[pause]…たまに、` | `[pause]……たまに、` |
| `ch5_tokyo.json` | `ch5_ayatori_bond_finale` | `…今度は俺が当てていいですか。` | `……今度は俺が当てていいですか。` |
| `samechan.json` | `samechan_bond_finale` | `…じゃが、隣に誰かを誘うのは、` | `……じゃが、隣に誰かを誘うのは、` |
| `samechan.json` | `samechan_bond_finale` | `。…隣に座ってくれるかの` | `。……隣に座ってくれるかの` |

誤字・脱字・名前の打ち間違いは、確定できるものが **0件** だった。

## 直さなかった点（要確認・公開後の候補）

言い回しの好み、場面の組み直し、コメント文の追随は対象外とした。引用できる明らかな誤字ではなかったもの、または直すと言い回しが変わるものを残す。

1. **スミさんの締めくくり `ch1_sumi_bond_finale`**  
   箱を開ける直前までに「だが、俺が疲れてるのは見えてたな」「軽くして、熱を抑えた」と一度受けたあと、箱を開けた直後にもう一度「俺が疲れてるって、よく分かったな」「いつもより軽くしただろ」と続く。採用スキン「店の灯り」は本文に出てこない。重複の解消と贈り物の見せ方は、言い回しの組み直しになるので触っていない。

2. **サメちゃんの締めくくり `samechan_bond_finale`**  
   「これは……お主に、持っていてほしいものじゃ」のあと、包みの中身（採用スキン「コロンブレ」）を見せずに席へ誘い、はじめが「大事に使います。ありがとうございます」と返す。文のつながりは要確認。返事の書き換えは好みの範囲に入るので触っていない。

3. **贈り物の本文と採用スキンが一致しない締めくくり**  
   - アダム「双子の林檎」: 本文は手入れ大全の紙束と木箱  
   - つむぎ「棘の薔薇」: 本文は絵と匂い・葉。選択肢に「大事に使うよ」がある  
   - 洞吹「法螺貝の笛」: 本文はノート。コメントは旧「手帖とケーキ」のまま  
   画面の贈呈演出と本文のどちらを正とするかは、台詞の誤字修正では決められない。

4. **つむぎ締めくくりの字数**  
   `描き終わったら、最初にはじめさんに見てほしくて。……絵は画面の中なので、匂いだけでも、持って帰ってほしくて` は lint WARN（全角53字）。分割は言い回しの変更になるので触っていない。

5. **コメントの旧贈り物**  
   神崎「盃とドラゴンフルーツ」、クラウド「十字架とレコード」、ヌール「夕日と林檎の花」、スティーブ第5章「タイマーとグリル」、シェイク後日談コメント「葡萄のマウスピース」、凛想後日談コメント「眼鏡のマウスピース」。プレイヤーには出ない。

6. **クラウドの「同志／同士」**  
   台詞は「同志」、場面コメントは「同士」。台詞側は第2章を通して「同志」で揃っている。コメントの追随は今回の台詞修正に含めない。

7. **神崎の後日談 `bond_after_kumicho_1`**  
   「何分の兄弟かは、あんたの煙を吸ってから決めると」。締めくくり後は「兄弟」呼びだが、この行は以前の約束の引用にも読める。呼びかけの誤りと断定しなかった。

8. **対象ファイルに残る一点リーダー（贈り物場面の外）**  
   - `remake_ch2_ageha_magazine`: `…えっと……なんか、顔見て、ぱっと……いや、これじゃダメだよね`  
   - `remake_ch2_ageha_tasting`: `…すみません。炭、熱を入れすぎました。すぐ替えます……`  
   - `ch4_desert_arrive`: `…日焼けです`  
   今回の贈り物差分の外なので触っていない。

9. **感嘆符・疑問符の直後の半角スペース**  
   対象ファイルでは半角が多数派で、全角スペースとの混在は見つからなかった。再発防止ルール A4 の全角統一は、ファイル多数派に合わせる追補があるため、今回は変えていない。

10. **既存の lint WARN**  
    「。……＋短い続き」、48字超、地の文の句点の多さ。贈り物差分で新たに増えた ERROR ではない。好みの整形はしていない。

## この作業で完了しない範囲

#6007 の対象は、章・TRPG・#6006 を除く残り約25ファイル全体。今回はその一部である好感度5・贈り物まわりに限る。Issue の終了条件（対象を全部1回読む、確定指摘を直してマージする）は未完了。
