# ゲーム内の葉で作るミックス比率集

[#5265](https://github.com/haseatsu114514-dot/shisha-game/issues/5265) の追加調査。2026年12月に確認した公開資料から、全材料が[ゲーム内のフレーバー](../../data/flavors.json)に対応し、配合比の分かる例だけを残した。**49系統を使う337組、比率違いを含む391通り**。45組に複数の比率がある。

- [ミックスの試作帳（単体HTML）](mix_finder_5265.html) を保存してブラウザで開く。「ライチ 2：1」のように検索できる。比率のボタンで配合と出典が切り替わる。
- [配合表（391通り）](mix_candidates_5265.csv) は比率ごとに1行。材料と比率は同じ順。ゲーム向けの `flavors` と `ratio` も収録した。
- [出典表（延べ402件）](mix_sources_5265.csv) から207 URLにたどれる。同じ配合を別の資料でも確認できた場合は、同じ配合IDで出典を分けた。

## 読み方

**M001** のダブルアップル・ライチは [1：1](https://kemuca.com/m/htiTULgj) と [2：1](https://kemuca.com/m/JXukkA9r) の2通り。材料の順を揃え、同じ材料で比率が違うものを分けた。**M021** の[キウイ・チョコレート](https://kemuca.com/m/gxZCE2QK)は **10：1**。総量を決めず、出典の比率を保った。ゲーム内で整数に丸める際、ごく少量の材料まで再現できるかは総量による。

[調査時点の39件](../../data/recipes.json)と材料の組が異なるものは327組。うち326組を新しい組とし、[氷レモネードの没案](../master_spec.md)に関わるレモンとミントの1組は自由枠に分けた。残り10組も既存の組の比較用に収録した。既存IDは材料が一致した場合の参照用で、既存の配合比や入手条件を変更しない。

## ゲームに加えた326組

新しい326組（374通り）にはゲーム用の名前と香りの印象を付けた。たとえば M001 は「白い果肉と黒い飴」。ダブルアップルの甘草の香りを黒い飴に見立てた。調査時の仮名とは別に、ゲームで表示する名前は [recipes.json](../../data/recipes.json) の `mix_001` のように同じ番号で引ける。

どの組も家シーシャや大会で見つかる。うち18組は寄り道で、4組は交流イベントで会話を読み終えても手に入る。先に自分で作った場合は、最初の記録にその場面の思い出が加わる。ミニゲームのクリアは不要。名前の有無や発見数は審査に影響しない。

| きっかけ | 手帳の名前 | 材料と比率 |
|---|---|---|
| 喫茶こはくのカップの底 | カップの底の夕焼け | オレンジ・バニラ・カルダモン 11：6：3 |
| 観音堂で猫を見かける | 石段の白猫 | バニラ・ミント 17：3 |
| 水族館で群れを眺める | 青い群れ | ブルーベリー・ミント 4：1 ほか |
| アダムと観音堂に出かける | 種を包んだ夜 | ダブルアップル・リコリス 2：1 |

## 調査時の仮名とヒント24案

仮名とヒントはゲーム向けの創作。同じ組に別の比率がある場合は、先頭の配合に付けた案。出典は右端のリンクから確認できる。

| 組 | 仮名 | 材料 | 比率 | ヒント案 | 出典 |
|---|---|---|---|---|---|
| M001 | 林檎と白い果肉 | ダブルアップル・ライチ | 1：1 | あの癖のある林檎、半分をライチにしたらどうだろう。 | [KeMuCa](https://kemuca.com/m/htiTULgj) |
| M009 | 桃の花束 | ピーチ・ジャスミン | 3：2 | 桃を主役にして、白い花をもう少しだけ。 | [シーシャ大学](https://kuroneko.bar/shisha-daigaku/articles/peach) |
| M021 | キウイの種 | キウイ・チョコレート | 10：1 | 緑の果肉に、小さな黒い粒くらいのチョコ。 | [KeMuCa](https://kemuca.com/m/gxZCE2QK) |
| M033 | 銀のスプーン | コーラ・バニラ | 3：2 | コーラの上で、白いアイスが溶けだした。 | [CLOUD](https://media.cloud-shisha.com/hookah-mix1/) |
| M035 | ほろ苦コーラ | コーラ・グレープフルーツ | 3：1 | 黒いソーダに、大きな柑橘をひと搾り。 | [SmokeDex](https://smokedex.info/en/community/mixology/p/K8EFpqkSdKk/hgjasdc) |
| M064 | 夜更けのパフェ | ブルーベリー・バニラ・ミント | 3：1：1 | 青いベリーとバニラ。仕上げに緑の葉を一枚。 | [シーシャ大学](https://kuroneko.bar/shisha-daigaku/articles/blueberry) |
| M066 | 花屋の午後 | ジャスミン・ローズ・アールグレイ | 2：1：1 | 白い花をたっぷり。薔薇と紅茶を同じくらい。 | [CLOUD](https://media.cloud-shisha.com/dozaj-jasmin-mix/) |
| M068 | 緑のかき氷 | ミント・カルダモン・キウイ | 1：1：10 | キウイの山に、涼しさとスパイスをひとつまみずつ。 | [KeMuCa](https://kemuca.com/m/fywPeAtU) |
| M080 | 浜辺の三日月 | ココナッツ・ライム・パイナップル | 1：1：2 | パインを半分。残りは白い実と、緑の柑橘で半分こ。 | [KeMuCa](https://kemuca.com/m/u9KEmowj) |
| M081 | 海の家の赤い氷 | スイカ・ミント・グアバ | 5：2：3 | すいかに南国の果物を重ねて、ひんやりさせたい。 | [Fumari](https://www.fumari.com/hookah-tobacco/mix-series/) |
| M083 | ピスタチオジェラート | ピスタチオ・バニラ・ミルク | 5：3：2 | 緑のナッツを主役に、バニラとミルクを合わせて。 | [NEXIA](https://nexia-kichijoji.com/blog/2026-09-17-shisha-mix-osusume-50sen/) |
| M087 | 冬の水筒 | ブラックティー・レモン・ハニー | 6：3：1 | 紅茶にレモン。最後にひとさじだけ、蜂蜜を。 | [NEXIA](https://nexia-kichijoji.com/blog/2026-09-17-shisha-mix-osusume-50sen/) |
| M155 | 縁日の変わり種 | コーラ・ライム・スイカ | 5：2：2 | コーラにライム。赤い果物は、夏に割るあれ。 | [ASLAJ](https://www.aslaj.com/blog/2024/06/15/dozaj-coke/) |
| M193 | 缶の底の一枚 | バニラ・ビスケット・ピスタチオ | 15：52：51 | 緑のナッツとビスケットは同じ量。バニラは少し。 | [KeMuCa](https://kemuca.com/m/iPVGMkpZ) |
| M206 | 星形の焼き菓子 | ビスケット・シナモン・カルダモン | 5：2：3 | 生地が半分。残り半分を二つのスパイスで。 | [ASLAJ](https://www.aslaj.com/blog/2024/03/12/dozaj-cardamon/) |
| M210 | 薔薇色の小瓶 | ピーチ・カシス・ローズ | 2：2：1 | 桃と黒い実を同じだけ。花の香りは最後に残るくらい。 | [ASLAJ](https://www.aslaj.com/blog/2024/10/19/dozaj-peach/) |
| M225 | 読書室のショコラ | ブラックティー・チョコレート・ミルク | 3：4：3 | ミルクチョコの奥で、渋い紅茶が香る。 | [note（le’a craft）](https://note.com/mute_rose6784/n/nfb06fb7637ce) |
| M253 | ホットミルクに浸して | ミルク・バニラ・ビスケット | 1：1：3 | サクサクの生地に、甘いバニラと温かいミルク。 | [ASLAJ](https://www.aslaj.com/blog/2024/03/09/dozaj-biscuit/) |
| M257 | ソーダの泡 | メロン・バニラ・ミント | 4：3：3 | メロンとバニラの甘さに、ひんやりする葉を足してみる。 | [X（note埋込）](https://note.com/leader731/n/nb67ccf295492) |
| M264 | 真っ赤なコーラ | ラズベリー・レッドチェリー・コーラ | 3：2：4 | 赤い実を二種類。片方は、喫茶店でソーダの上にのってる。 | [ASLAJ](https://www.aslaj.com/blog/2024/05/25/khaleej-raspberry/) |
| M281 | 風の通る中庭 | ジャスミン・キウイ・ライチ・ミント | 4：3：2：1 | 白い花と二種類の果実。最後にほんの少しのミント。 | [note（le’a craft）](https://note.com/mute_rose6784/n/na54f6d877e7c) |
| M284 | 薔薇の珈琲店 | カルダモン・ローズ・バニラ・コーヒー | 2：3：3：7 | コーヒーを半分。花とバニラとスパイスを同じだけ。 | [KeMuCa](https://kemuca.com/m/8npaKfGb) |
| M290 | ジンジャーブレッドラテ | ジンジャー・カプチーノ・バニラ・シナモン | 3：2：3：2 | 泡の立った珈琲に、生姜とバニラとシナモン。 | [ASLAJ](https://www.aslaj.com/blog/2024/09/12/lirra-ginger/) |
| M298 | 喫茶店の裏メニュー | メロン・バニラ・コーラ・ミルク | 4：3：3：2 | メロンとバニラに、黒いソーダと少しのミルク。 | [KeMuCa](https://kemuca.com/m/ZUGPX2wW) |

## 収録方法

- 公開資料の3,440件から、材料ごとの数値を確認できない559件と、数値があっても一部の材料をゲーム内の系統に対応付けられない2,479件を除外した。未対応の材料だけを取り除いて比率を作り直すことはしていない。
- 銘柄や葉種が異なる場合もゲームの香味系統で照合。表記違いと他言語の明確な同義語を統合した。例として、ツーアップルはダブルアップル、Sandía と Wassermelone はスイカ、Eis Zitrone はゲーム内のアイスレモンと同じレモン系統。複合商品を複数の材料に分解していない。
- 同じ系統が複数回出る場合はその配合内で先に合算し、全材料の最小整数比に約分した。材料順が違うだけの同じ比率は1通り。小数は有理数として扱い、総量に合わせた丸めを行わない。
- Mは組、末尾の枝番は比率、Rは出典の記録番号。先頭の比率は試作例。既存の組番号・記録番号を維持したためRには欠番がある。CSVの `flavors` は材料順の系統ID配列、`ratio` は系統IDごとの整数比を持つJSONオブジェクト。記録番号や掲載位置にある「抽出」は資料整理用。
- 公開記事や投稿の材料・配合欄を参照。Xはnoteに埋め込まれた投稿を確認した。材料が選択式の場合は先頭の例を採り、下瓶の飲料などは含めていない。掲載件数は人気や得点を示さない。入手時期や在庫はゲーム進行による。

## 出典別の収録例

| 出典 | 記録数 | URL数 |
|---|---:|---:|
| [note（LAGOS）](https://note.com/calm_eel1353/n/n85ecc8f0a1cc) | 134 | 16 |
| [KeMuCa](https://kemuca.com/m/UCyMDROR) | 87 | 87 |
| [ASLAJ](https://www.aslaj.com/blog/2024/01/20/mint-mix/) | 55 | 33 |
| [シーシャ大学](https://kuroneko.bar/shisha-daigaku/articles/black-tea) | 33 | 18 |
| [NEXIA](https://nexia-kichijoji.com/blog/2026-09-17-shisha-mix-osusume-50sen/) | 24 | 2 |
| [CLOUD](https://media.cloud-shisha.com/flower-mix/) | 22 | 15 |
| [note（le’a craft）](https://note.com/mute_rose6784/n/n29f7f1f49a66) | 20 | 19 |
| [SmokeDex](https://smokedex.info/en/community/mixology/p/HJGqN9sMssm/vantra) | 9 | 9 |
| [Hookah Forum](https://www.hookahforum.com/topic/35457-what-are-the-best-mixes-to-do-with-al-fakher-flavours-i-have-about-16-flavours-to-play-with33/#elComment_439265) | 7 | 1 |
| [Hookah.org](https://www.hookah.org/favorite-hookah-tobacco-mix-contest/) | 5 | 2 |
| [note（ミックス集）](https://note.com/hauzen_note/n/na135cdd1141b) | 2 | 1 |
| [Hookah.com](https://hookah.com/p/grapeful-dead-company-al-fakher-custom-shisha-mix-hc) | 2 | 2 |
| [X（note埋込）](https://note.com/leader731/n/nb67ccf295492) | 1 | 1 |
| [Fumari](https://www.fumari.com/hookah-tobacco/mix-series/) | 1 | 1 |
| 合計 | 402 | 207 |
