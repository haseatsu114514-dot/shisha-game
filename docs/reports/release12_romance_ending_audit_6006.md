# 【リリース12】恋愛・告白・エンディングの台本 最終点検（#6006）

- 点検日: 2026-12-23
- 点検時点の `origin/main`: `f9bb2a547babdbf1bb3e5cdf5e9c8de4abcaec46`
- 対象: `data/dialogue/lover_events.json` / `lover_strain.json` / `confession.json` / `petit_shuraba.json` / `relationship_conflicts.json` / `tournament_dates.json` / `ending.json` / `remake/data/lover.json`
- 今回の範囲: 点検と本レポートの保存のみ。台本ファイルとゲームコードは変更していない（開いている PR #6043 と競合させないため）。
- 確定指摘の基準: 次の4種類だけ。原文と正本（または同じ場面の原文）の両方を引用できるものに限る。
  1. 先へ進めない、操作できない
  2. 設定や時系列の食い違い
  3. 明らかな誤字、脱字、名前の間違い
  4. 絵と文の食い違い

## 結果

**確定指摘: 2件。**

つむぎの確定3件（#5928 タスクA）と、みんと `lover_minto_lv5_b` の「夏の風」（#4622）は、点検時点の `main` にはまだ残っている。PR #6043 で対応済みのため、本レポートの確定指摘には数えない。

| # | 種類 | 場所 | 要点 |
|---|---|---|---|
| 1 | 絵と文 | `tournament_dates.json` `tournament_date_ageha` | `cg_ageha_shaky_hand` が縦表示リストに無く、縦画面ではスチルが出ない |
| 2 | 設定の食い違い | `ending.json` `ending_daily_smoke` | 白衣を置いてきた博士のあとに、「ペンは、白衣に挿したままだ」と続く |

## 2026-12-21以降の差分

比較の起点は、2026-12-21 00:00 UTC より前の `main` 先端 `c70ed395681c8fcadc1afe114b6c3bb98328224c`。点検時点の先端は `f9bb2a547babdbf1bb3e5cdf5e9c8de4abcaec46`。

対象8ファイルの差分は 8 files changed, 126 insertions(+), 125 deletions(-)。

12/21以降に対象ファイルを触った主なコミット:

- `4d32452c9` つむぎ以外のヒロイン恋愛原稿の指摘19件を直す (#5933)
- `44f1cb971` つむぎはひびの入ったタブレットを使い続け、第5章のバイト動機を貯金に直す (#5934)
- `58fc73f39` 好感度5の贈り物をオーナー選定の19本に確定 (#5922 #5931)
- `867e8df99` Grokの新しいスチル21枚へ差し替え、ギャラリーに残っていた旧デザインもなくす
- `2c33eebf3` サンプルレシピを葉ごとに5件にし、イベントでレシピを渡さない形にする（RCE08〜11） #5265

変わった内容の種類:

- つむぎの話し方・タブレット・スケッチブックへの言い換え（`lover_events` / `lover_strain` / `confession` / `petit_shuraba` / `relationship_conflicts` / `tournament_dates` / `ending` / `lover.json`）
- ましろの告白で、素焼きのハガルを星のついたポットのマウスピースへ（`confession.json` / `ending.json`）
- 凛想の後日談スチルに合わせ、バスローブの場面を玄関カーテンへ（`lover_events.json`）
- 背景の差し替え（あげは閉店後、銭湯、SHISHARK）
- 十年後の表記（艘、商店街の魔女、後日談の cue）
- レシピノート行の削除（`lover_events.json`）

12/21以降に変わった行は、差分の新旧を突き合わせて読んだ。変わっていない行も含め、対象8ファイルのプレイヤー向け本文は1回通して読んだ。

## 確認済み範囲

| ファイル | 規模 | 読んだ範囲 |
|---|---|---|
| `lover_events.json` | 69場面 / 6572行 | 8人の Lv1〜Lv5b、分岐、CG、選択肢 |
| `lover_strain.json` | 56場面 / 2186行 | すれ違い理由、引き止め、別れ、復縁 |
| `confession.json` | 24場面 / 1980行 | 告白、受諾・拒否、条件分岐 |
| `petit_shuraba.json` | 34場面 / 611行 | 気づき、着信、誤送信、鉢合わせ |
| `relationship_conflicts.json` | 29場面 / 1879行 | 大会前夜、修羅場、一人ずつの話し直し、スミさんの場面 |
| `tournament_dates.json` | 8場面 / 1603行 | 大会前夜の東京・ドバイ |
| `ending.json` | 22場面 / 2067行 | 通常エンド、返事待ち、後日談、十年後 |
| `remake/data/lover.json` | 113483バイト | 誘い、朝・記念日・大会日のLIME、デート話題、短いデート、すれ違い予兆、誤送信 |

あわせて見たもの:

- `docs/proofreading_recurrence_rules.md`
- 正本: `data/characters.json`、`brand/character_profiles.md`、`docs/gameplay_agent_reference.md` の用語と時系列
- #5928 タスクAの添削コメント（問題あり3件、要確認7件）。つむぎの恋愛台本は二重に洗い直していない
- 対象ファイルが `show_cg` するスチルと、縦表示リスト `remake/js/looks/vertical/stills.js`
- 開いている PR: #6043（台本修正）、#6044（再読レポートのみ）

自動チェック（いずれも終了コード 0。ERROR なし）:

- `python3 tools/lint_dialogue.py` を対象の台詞7ファイルそれぞれに実行。WARN は既存の「。……＋短い続き」と、`ending.json` の `epilogue_noor` の全角50字1件
- `python3 tools/check_dialogue_links.py`
- `python3 tools/check_confession_flags.py`
- `python3 tools/check_legacy_terms.py`（WARN 2件は対象外ファイルの要確認）
- `python3 tools/check_hesitation_fragments.py`
- `python3 tools/check_mashiro_address.py`
- `python3 tools/check_speakers.py`
- `python3 tools/check_char_consistency.py`
- `python3 tools/check_typo_regressions.py`
- `python3 tools/check_story_canon.py`
- `python3 tools/check_active_json.py`
- 対象8ファイルの JSON 構文

## 確定指摘

### 1. あげはの大会前夜で、震える手のスチルが縦画面に出ない

種類: 絵と文の食い違い（指定した絵が縦画面に出ない）

原文 `data/dialogue/tournament_dates.json` 596〜603行:

```
          "type": "show_cg",
          "cg_id": "cg_ageha_shaky_hand",
          "portrait_only": true
        },
        {
          "speaker": "",
          "face": "",
          "text": "差し出された手のひらに、スマホを向けた。シャッターを押す間も、指先は細かく揺れていた。"
```

画像 `remake/img/cgs/portrait/cg_ageha_shaky_hand.webp` はあり、手のひらを差し出し、手前のスマホで撮っている。台詞の動作とは合う。

正本側:

- ゲームUIは縦画面のみ（`docs/current_documentation_guide.md`「本編UIの確認は実機・自動ブラウザとも `remake/` を縦画面」）。
- `remake/js/vn/engine.js` は `portrait_only` のとき `showPortraitCg` を呼ぶ。
- `showPortraitCg` は `portraitStillUrl(id)` が null なら何も出さずに戻る（「未登録・画像未着地の縦スチルは黙って飛ばす」）。
- `remake/js/looks/vertical/stills.js` の `PORTRAIT_STILLS` に `cg_ageha_shaky_hand` は無い。同じファイルの注記どおり、未登録の縦スチルは縦画面に出ない。
- `asset_sources/main-stills-4647/README.md` も、このIDを「縦画像あり・本編の縦表示リストに未登録」と書いている。
- 対象8ファイルで `show_cg` する他の縦スチルは、すべて `PORTRAIT_STILLS` に登録済みだった。未登録はこの1件だけ。

影響: 会話は先へ進む。縦画面では、手を撮る場面のスチルだけが出ない。

### 2. 後日談で、白衣を置いてきた博士のペンが白衣に挿さったまま

種類: 設定の食い違い（同じ場面の原文同士）

原文 `data/dialogue/ending.json` `ending_daily_smoke`:

- 1187行: 「ドアベルがもう一度鳴った。白衣ではない上着の博士が、空いた席に座る。」
- 1227行: 「私も、白衣はラボに置いてきました。来週から、知り合いの店のカウンターに立ちます」
- 1243行: 「博士は胸ポケットへ手をやりかけて、やめた。ペンは、白衣に挿したままだ。」

同じ場面で、博士は白衣ではない上着で来て、白衣はラボに置いてきたと言っている。その直後の地の文が、ペンを白衣に挿したまま、と書いている。

人物の正本 `data/characters.json` の `dr_charcoal.appearance` と `brand/character_profiles.md` は、普段の外見を「白衣（胸ポケットに3色のペン）」としている。この場面は、その普段着から外れて白衣を置いてきた、と本文が先に決めている。

## PR #6043 で対応済み（重複指摘しない）

点検時点の `main` には、次の文言がまだ残っている。PR #6043 が直しているので、確定指摘には入れない。

| 箇所 | `main` 上の原文 | PR #6043 の扱い |
|---|---|---|
| `lover_events.json` 6278行 `lover_tsumugi_lv5_b` | 「まだ？　大丈夫？」（？のあとが全角スペース） | 半角スペースへ |
| 同 6268行 | 「つむぎは、部屋のユニットバスへ流しに行った。」 | 「土を洗い流しに行った」へ |
| `ending.json` 1810行 `ending_ten_years` | 「黒板の猫を、指で一匹ずつ数えてる。」 | 「黒板の絵を、指でひとつずつ数えてる。」へ。TSG51 の十年後の黒板は灯りの絵 |
| `lover_events.json` 1426行 `lover_minto_lv5_b` | 「夜、栞さんの部屋のベランダ。夏の風が、思ったより涼しかった。」 | 「夜風」へ（#4622） |

#5928 タスクAの要確認7件は判断待ちのため、確定指摘にしていない。

## 見て、確定指摘にしなかったもの

- JSON の構文、ジャンプ先、告白フラグ、話者IDは自動チェックで問題なし。リンク切れで先へ進めない箇所は見つからなかった。
- みんと「七つも上」（`lover_minto_lv1`）は、はじめ22歳・みんと実年齢29歳（`data/characters.json`）と合う。
- 告白CG、修羅場スチル、後日談スチルは、対応する場面の動作と大きく食い違っていなかった。`cg_ch5_shuraba_noor` は画面にヌールさんが膝を抱えて映っており、「画面に、ヌールさんが映っていた」と読める。画面内の「VOICE ONLY」表示だけが、テレビ電話の本文とずれる。
- `lover_tsumugi_lv5_b` のスチル左下に、紫の絵の具が付いた布がある。場面の理由は土。#5928 が絵の確認事項として既に書いており、つむぎの二重点検を避ける指定に従い、確定指摘にはしない。
- 「ボウル」は対象ファイルに4件ある（`lover_events.json` のましろ3件、`ending.json` 1件）。用語の正本は「ハガル（ボウル）」。現行の台詞全体にも「ボウル」が残っており、今回の4種類のうち誤字・進行不能・絵の食い違いには当たらないので、確定指摘にはしない。

## 未読範囲

対象8ファイルのプレイヤー向け本文に、未読の場面は残していない。見ていないもの:

- 対象外ファイル（第4章の水着回・同行、第5章の打ち上げなど）。#6006 の対象外
- 横画面・DS風の表示。現行UIの対象外
- 実機での通しプレイ。今回は台本・登録リスト・画像ファイルの照合まで
- #5928 の要確認7件の採否判断

## 公開後の候補

言い回し・テンポ・演出の改善。確定指摘ではない。

- `ending.json` の `epilogue_noor` に、全角50字で改ページしやすい台詞が1件ある（lint WARN）。
- 対象ファイルに、lint が「。……＋短い続き」を「、……」へ直せるとする WARN が残っている。
- `ending.json` 冒頭コメントの「七人」は、ヒロイン8人化のあともコメントに残っている。プレイヤー向け本文ではない。
- 「ボウル」4件を、用語の正本どおり「ハガル」へ揃えるかは、ゲーム全体の残存と一緒に見る。
- `cg_ch5_shuraba_noor` の画面内「VOICE ONLY」は、テレビ電話で顔が映っている本文と揃えるかを絵の側で見る。
- #5928 要確認: つむぎ `lover_tsumugi_lv5_b` の「待ってて」、`lover_tsumugi_lv5` のテーブルと夜の商店街背景、`lover_tsumugi_lv3_b` の雨と店内背景、後日談の猫、炭の置き方。
- PR #6044 の再読提案（サメちゃん・あげは・ヌールの各2場面）は、言い回しの候補として別PRにある。
