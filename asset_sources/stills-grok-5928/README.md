# Grok が描き直したつむぎ・凛想のスチルと十年後の2枚（#5928・2026-12-22 組み込み）

オーナー「この辺はグロックが最近作ったやつで差し替え候補かも　使えそうなのがあれば」「つむぎが目にハイライトあったりタブレットのサイズ大きすぎてスケッチブックに差し替えたやつあったりした気がする」。
受け取った6つの zip（grok_5928_batch1〜6）から、新しいデザイン（つむぎ＝プラム色のカーディガン・光の無い茶色の瞳、凛想＝黒のキャミソールに白シャツ・飾りなし）に合い、台詞とも合う21枚を選んだ。

- `originals/<id>.webp` … 受け取ったままの絵
- ゲームが読む絵 … `remake/img/cgs/portrait/<id>.webp`（十年後の2枚は `remake/img/ending/`）
- ギャラリーに出る6枚（heart_art・smoke_color・serves_hajime・ch5_tsumugi_water・confession・ch2_rio_water）は、横長の絵（`assets/cgs/`・`remake/img/cgs/`）とサムネイルも縦の絵から作り直し、旧デザインを残していない。横長は縦の絵を真ん中に置き、左右をぼかして埋めた
- 凛想のLIMEアイコン（`assets/ui/lime/rio-a.png`）… 旧デザインだったので、`cg_ch2_rio_water` の顔まわり（165,85〜645,565）を切り出して 256×256 にした

| スチル | zip/案 | 選んだ理由・手直し |
|---|---|---|
| `cg_bond_rio` | batch1/A | 台詞「今度は目を閉じて聞いていた」に合う1回目のA。2回目のB（目と口が開いている）は台詞と合わない |
| `cg_bond_tsumugi` | batch1/B |  |
| `cg_ch2_rio_water` | batch1/A |  |
| `cg_tsumugi_lover_rain` | batch2/A |  |
| `cg_rio_lover_desk` | batch2/A |  |
| `cg_tsumugi_confession` | batch2/B |  |
| `cg_tsumugi_lover_lv4b` | batch2/A |  |
| `cg_ch1_tsumugi_heart_art` | batch3/B |  |
| `cg_ch4_beach_lover_rio` | batch4/B |  |
| `cg_ch5_shuraba_rio` | batch4/B |  |
| `cg_rio_epilogue` | batch3/B |  |
| `cg_rio_lover_lv3b` | batch5/A |  |
| `cg_tsumugi_epilogue` | batch3/B |  |
| `cg_tsumugi_smoke_color` | batch3/B | ゲーム用だけ、瞳の光の筋と明るいグラデーションを濃い茶色で平らにした（原画は無加工） |
| `cg_ch4_beach_lover_tsumugi` | batch5/A | 白いページの版。台本は、白いページへめくってから手が重なる流れに直した |
| `cg_tsumugi_lover_bathpeek` | batch4/A |  |
| `cg_ch5_tsumugi_serves_hajime` | batch4/A | 笑顔が台詞「お待たせしました」に合うA |
| `cg_ch5_tsumugi_water` | batch4/A | 胸当てつきの前掛け（立ち絵と同じ）のA |
| `cg_tsumugi_lover_peek` | batch6/B | 大きすぎたタブレットをスケッチブックに替えた版。台本 lover_tsumugi_lv1_b もスケッチブックに直した |
| `park` | batch6/A | 十年後のアップルランド。アダム像の髪もブロンズ色 |
| `sweets` | batch6/A | 十年後の焼き菓子店。お菓子に触れる手に紙ナプキン |

## 使わなかった絵

- つむぎの瞳に光が入った案（batch1/A の bond_tsumugi、batch2/B の lover_lv4b、batch4/B の bathpeek、batch3/A の heart_art）
- タブレットが大きすぎる「のぞき見」の案
- `cg_ch2_naru_score_sheet`・`cg_ch3_half_cake` … 台帳 SCT01 で本編から外したスチル
- `cg_outing_rio_beans`・`cg_ch5_tsumugi_sendoff` … 台本で使っていない
- `cg_ch2_ageha_tournament_lobby` … 手前や太ももの辺りに用途の分からない白い物が写っている。台本にも未接続
